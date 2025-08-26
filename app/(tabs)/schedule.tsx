import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, Modal, ActivityIndicator, Alert, Platform, Share } from 'react-native';
import { VibraniumTheme } from '../../constants/VibraniumTheme';
import { useAuthContext } from '../../hooks/useAuthContext';
import { Workout, WorkoutService } from '../../services/workoutService';
import { ScheduleService } from '../../services/scheduleService';

interface DayCellProps { date: Date; workouts: Workout[]; assigned: string[]; onPress: (d: Date) => void; isToday: boolean; }
const DayCell = ({ date, workouts, assigned, onPress, isToday }: DayCellProps) => {
  return (
    <TouchableOpacity style={[styles.dayCell, isToday && styles.todayCell]} onPress={()=>onPress(date)}>
      <Text style={styles.dayNumber}>{date.getDate()}</Text>
      {assigned.slice(0,2).map(id => { const w = workouts.find(x=>x.id===id); return (<Text key={id} style={styles.dayWorkout} numberOfLines={1}>{w?.name||''}</Text>); })}
      {assigned.length>2 && <Text style={styles.moreTag}>+{assigned.length-2}</Text>}
    </TouchableOpacity>
  );
};

const fmtDate = (d: Date) => d.toISOString().slice(0,10);
const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(),1);
const endOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth()+1,0);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n);

function buildMonthDays(anchor: Date) {
  const start = startOfMonth(anchor);
  const end = endOfMonth(anchor);
  const days: Date[] = [];
  for (let dt = new Date(start); dt<=end; dt = addDays(dt,1)) days.push(new Date(dt));
  return days;
}

export default function ScheduleScreen() {
  const { user } = useAuthContext();
  const [workouts,setWorkouts] = useState<Workout[]>([]);
  const [loading,setLoading] = useState(false);
  const [month,setMonth] = useState(new Date());
  const [assignments,setAssignments] = useState<Record<string,string[]>>({});
  const [selectDay,setSelectDay] = useState<Date|null>(null);
  const [aiModal,setAiModal] = useState(false);
  const [selectedForAI,setSelectedForAI] = useState<Record<string,boolean>>({});
  const [error,setError] = useState<string|undefined>();
  const days = useMemo(()=> buildMonthDays(month),[month]);

  useEffect(()=>{ if(!user) return; let active=true; (async()=>{ setLoading(true); setError(undefined); try { const w = await WorkoutService.getUserWorkouts(user); if(!active) return; setWorkouts(w); const start=fmtDate(startOfMonth(month)); const end=fmtDate(endOfMonth(month)); const sched = await ScheduleService.getRange(user,start,end); const map: Record<string,string[]> = {}; sched.forEach(s=>{ map[s.date]=s.workoutIds; }); setAssignments(map); } catch(e:any){ if(!active) return; setError(e?.message||'Failed loading schedule'); } finally { if(active) setLoading(false);} })(); return ()=>{active=false}; },[user,month]);

  const openDay = (d: Date) => { setSelectDay(d); };
  const toggleWorkoutForDay = (workoutId: string) => {
    if(!selectDay || !user) return;
    const key = fmtDate(selectDay);
    const current = assignments[key] || [];
    const next = current.includes(workoutId) ? current.filter(id=>id!==workoutId) : [...current, workoutId];
    const newAssign = { ...assignments, [key]: next };
    setAssignments(newAssign);
    ScheduleService.setDay(user, key, next).catch(()=>{});
  };

  const generateAI = async () => {
    if(!user) return; const selIds = Object.entries(selectedForAI).filter(([_,v])=>v).map(([id])=>id); if(selIds.length===0){ Alert.alert('Select workouts'); return; }
    // Simple frequency-based distribution: spread across week with at least 48h between same workout primary muscle groups (approx via name heuristic)
    // Fallback simple round-robin across month days excluding already assigned days.
    const monthDays = buildMonthDays(month); const entries: { date: string; workoutIds: string[] }[] = [];
    const muscleTags = (name: string) => { const n = name.toLowerCase(); return ['push','pull','leg','upper','lower','full','arms','back','chest','shoulder','core'].filter(t=> n.includes(t)); };
    const lastTagDay: Record<string,number> = {};
    let dayIndex=0; let iter=0; while(iter<monthDays.length*3 && selIds.length>0){ const d = monthDays[dayIndex]; const key=fmtDate(d); const existing = assignments[key]||[]; if(existing.length<1){ for(const wid of selIds){ const w = workouts.find(x=>x.id===wid); const tags = muscleTags(w?.name||''); const minDiffOk = tags.every(t=> lastTagDay[t]===undefined || (dayIndex - lastTagDay[t])>=2 ); if(minDiffOk){ const newList = [...existing,wid]; entries.push({ date:key, workoutIds:newList }); tags.forEach(t=> lastTagDay[t]=dayIndex); break; } }
    }
    dayIndex=(dayIndex+1)%monthDays.length; iter++; }
    await ScheduleService.bulkSet(user,entries); const newAssign={...assignments}; entries.forEach(e=>{ newAssign[e.date]=e.workoutIds; }); setAssignments(newAssign); setAiModal(false); };

  const exportICS = async () => {
    // Build ICS string
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Vibranium//EN'];
  Object.entries(assignments).forEach(([date,ids])=>{ if(ids.length===0) return; ids.forEach(id=>{ const w = workouts.find(x=>x.id===id); if(!w) return; const dtStamp = new Date(); const uid = `${id}-${date}@vibranium`; const dt = date.replace(/-/g,''); lines.push('BEGIN:VEVENT'); lines.push(`UID:${uid}`); lines.push(`DTSTAMP:${dtStamp.toISOString().replace(/[-:]/g,'').split('.')[0]}Z`); lines.push(`DTSTART;VALUE=DATE:${dt}`); lines.push(`DTEND;VALUE=DATE:${dt}`); lines.push(`SUMMARY:${w.name.replace(/,/g,' ')}`); if(w.description) lines.push(`DESCRIPTION:${w.description.replace(/\n/g,' ').replace(/,/g,' ')}`); lines.push('END:VEVENT'); }); });
    lines.push('END:VCALENDAR');
    const ics = lines.join('\n');
    try { if(Platform.OS==='web'){ const blob = new Blob([ics],{type:'text/calendar'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href=url; a.download='vibranium-schedule.ics'; a.click(); URL.revokeObjectURL(url); } else { await Share.share({ message: ics }); } } catch(e){ Alert.alert('Export failed'); }
  };

  const isToday = (d: Date) => fmtDate(d)===fmtDate(new Date());

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={()=> setMonth(new Date(month.getFullYear(), month.getMonth()-1,1))}><Text style={styles.navBtn}>{'<'}</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>{month.toLocaleString(undefined,{month:'long', year:'numeric'})}</Text>
        <TouchableOpacity onPress={()=> setMonth(new Date(month.getFullYear(), month.getMonth()+1,1))}><Text style={styles.navBtn}>{'>'}</Text></TouchableOpacity>
      </View>
      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.actionButton} onPress={()=> setAiModal(true)}><Text style={styles.actionText}>AI Schedule</Text></TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={exportICS}><Text style={styles.actionText}>Export ICS</Text></TouchableOpacity>
      </View>
      <View style={styles.statusWrapper}>
        {loading && <ActivityIndicator style={{margin:12}}/>}
        {!loading && error && <Text style={styles.errorText}>{error}</Text>}
        {!loading && !error && workouts.length===0 && <Text style={styles.emptyText}>No workouts yet. Create workouts to schedule.</Text>}
      </View>
      <View style={styles.weekHeader}>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=> <Text key={d} style={styles.weekHeaderText}>{d}</Text>)}</View>
      <ScrollView contentContainerStyle={styles.calendarWrapper}>
        <View style={styles.grid}>{(() => { const firstWeekday = (startOfMonth(month).getDay()+6)%7; const blanks = Array.from({length:firstWeekday}).map((_,i)=><View key={'b'+i} style={[styles.dayCell,{backgroundColor:'transparent'}]}/>); const rendered = days.map(d => <DayCell key={fmtDate(d)} date={d} workouts={workouts} assigned={assignments[fmtDate(d)]||[]} onPress={openDay} isToday={isToday(d)} />); return [...blanks, ...rendered]; })()}</View>
      </ScrollView>

      <Modal visible={!!selectDay} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Assign Workouts {selectDay && selectDay.toDateString()}</Text>
            <ScrollView style={{maxHeight:300}}>
              {workouts.map(w=>{ const key = fmtDate(selectDay||new Date()); const list = assignments[key]||[]; const active = list.includes(w.id!); return (
                <TouchableOpacity key={w.id} style={[styles.workoutRow, active && styles.workoutRowActive]} onPress={()=> toggleWorkoutForDay(w.id!)}>
                  <Text style={styles.workoutRowText}>{w.name}</Text>
                </TouchableOpacity>
              ); })}
            </ScrollView>
            <View style={styles.modalButtons}>
              <TouchableOpacity onPress={()=> setSelectDay(null)} style={styles.closeBtn}><Text style={styles.closeText}>Close</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={aiModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>AI Schedule</Text>
            <ScrollView style={{maxHeight:320}}>
              {workouts.map(w=> { const sel = selectedForAI[w.id!]; return (
                <TouchableOpacity key={w.id} style={[styles.workoutRow, sel && styles.workoutRowActive]} onPress={()=> setSelectedForAI(p=> ({...p,[w.id!]: !p[w.id!]}))}>
                  <Text style={styles.workoutRowText}>{w.name}</Text>
                </TouchableOpacity>
              ); })}
            </ScrollView>
            <View style={styles.aiButtonsRow}>
              <TouchableOpacity style={styles.actionButton} onPress={()=> setSelectedForAI({})}><Text style={styles.actionText}>Clear</Text></TouchableOpacity>
              <TouchableOpacity style={styles.actionButton} onPress={generateAI}><Text style={styles.actionText}>Generate</Text></TouchableOpacity>
              <TouchableOpacity style={styles.actionButton} onPress={()=> setAiModal(false)}><Text style={styles.actionText}>Close</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VibraniumTheme.colors.background,
  },
  header: { flexDirection:'row', alignItems:'center', justifyContent:'space-between', paddingHorizontal: VibraniumTheme.spacing.xl, paddingTop: VibraniumTheme.spacing.lg, paddingBottom: VibraniumTheme.spacing.lg, borderBottomWidth:1, borderBottomColor: VibraniumTheme.colors.border },
  navBtn: { color: VibraniumTheme.colors.textSecondary, fontSize:18, padding:4 },
  headerTitle: {
    ...VibraniumTheme.typography.h2,
    color: VibraniumTheme.colors.text,
  },
  actionsRow: { flexDirection:'row', paddingHorizontal: VibraniumTheme.spacing.xl, paddingBottom:12, paddingTop:4 },
  actionButton: { backgroundColor: VibraniumTheme.colors.primary, paddingHorizontal:14, paddingVertical:8, borderRadius:8 },
  actionText: { color:'#fff', fontSize:12 },
  weekHeader: { flexDirection:'row', justifyContent:'space-between', paddingHorizontal: VibraniumTheme.spacing.md, paddingBottom:4 },
  weekHeaderText: { flex:1, textAlign:'center', color: VibraniumTheme.colors.textSecondary, fontSize:12 },
  calendarWrapper: { paddingBottom: 120 },
  grid: { flexDirection:'row', flexWrap:'wrap' },
  dayCell: { width:'14.2857%', borderWidth:0.5, borderColor: VibraniumTheme.colors.border, padding:4, minHeight:70 },
  todayCell: { backgroundColor: VibraniumTheme.colors.surface },
  dayNumber: { fontSize:12, color: VibraniumTheme.colors.text, marginBottom:2 },
  dayWorkout: { fontSize:10, color: VibraniumTheme.colors.textSecondary },
  moreTag: { fontSize:10, color: VibraniumTheme.colors.textMuted },
  modalBackdrop: { flex:1, backgroundColor:'rgba(0,0,0,0.5)', alignItems:'center', justifyContent:'center', padding:16 },
  modalCard: { backgroundColor: VibraniumTheme.colors.background, padding:16, borderRadius:12, width:'90%' },
  modalTitle: { ...VibraniumTheme.typography.h3, color: VibraniumTheme.colors.text, marginBottom:12 },
  workoutRow: { paddingVertical:8, paddingHorizontal:12, borderRadius:8, backgroundColor: VibraniumTheme.colors.surfaceElevated, marginBottom:8 },
  workoutRowActive: { backgroundColor: VibraniumTheme.colors.primary },
  workoutRowText: { color:'#fff', fontSize:14 },
  modalButtons: { flexDirection:'row', justifyContent:'flex-end', marginTop:12 },
  closeBtn: { paddingHorizontal:16, paddingVertical:8 },
  closeText: { color: VibraniumTheme.colors.primary },
  aiButtonsRow: { flexDirection:'row', justifyContent:'space-between', marginTop:12 },
  errorText: { color: VibraniumTheme.colors.error, textAlign:'center', marginBottom:8 },
  emptyText: { color: VibraniumTheme.colors.textSecondary, textAlign:'center', marginBottom:8 },
  statusWrapper: { alignItems:'center', paddingHorizontal:12 },
});
