import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, Modal, ActivityIndicator, Alert, Platform, Share } from 'react-native';
import { VibraniumTheme } from '../../constants/VibraniumTheme';
import { useAuthContext } from '../../hooks/useAuthContext';
import { Workout, WorkoutService } from '../../services/workoutService';
import { WeeklyScheduleService } from '../../services/weeklyScheduleService';

const DAYS = ['mon','tue','wed','thu','fri','sat','sun'];
const LABEL: Record<string,string> = { mon:'Monday', tue:'Tuesday', wed:'Wednesday', thu:'Thursday', fri:'Friday', sat:'Saturday', sun:'Sunday' };

export default function ScheduleScreen(){
  const { user } = useAuthContext();
  const [workouts,setWorkouts] = useState<Workout[]>([]);
  const [days,setDays] = useState<Record<string,string[]>>({ mon:[],tue:[],wed:[],thu:[],fri:[],sat:[],sun:[] });
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState<string|undefined>();
  const [selectDay,setSelectDay] = useState<string|null>(null);
  const [aiModal,setAiModal] = useState(false);
  const [selectedForAI,setSelectedForAI] = useState<Record<string,boolean>>({});

  useEffect(()=>{ if(!user) return; let active=true; (async()=>{ setLoading(true); setError(undefined); try { const w = await WorkoutService.getUserWorkouts(user); if(!active) return; setWorkouts(w); const sched = await WeeklyScheduleService.get(user); if(!active) return; setDays(sched); } catch(e:any){ if(!active) return; setError(e?.message||'Failed loading'); } finally { if(active) setLoading(false);} })(); return ()=>{active=false}; },[user]);

  const toggle = (workoutId: string) => { if(!selectDay || !user) return; const current = days[selectDay]||[]; const next = current[0] === workoutId ? [] : [workoutId]; const newDays={...days,[selectDay]:next}; setDays(newDays); WeeklyScheduleService.setDay(user, selectDay, next).catch(()=>{}); };

  const generateAI = async () => {
    if(!user) return;
    const selIds = Object.entries(selectedForAI).filter(([_,v])=>v).map(([id])=>id);
    if(!selIds.length){ Alert.alert('Select workouts'); return; }
    // Extract muscle groups from exercise names (simple keyword mapping)
    const MUSCLE_KEYWORDS: Record<string,string[]> = {
      chest:['chest','bench','press','pushup','dumbbell fly','pec'],
      back:['back','row','pullup','pulldown','lat','deadlift'],
      legs:['leg','squat','quad','ham','glute','calf','lunge','deadlift'],
      shoulders:['shoulder','overhead','lateral','raise','deltoid'],
      arms:['bicep','tricep','curl','extension','skullcrusher','dip'],
      core:['core','ab','plank','crunch','situp','leg raise','oblique','rotation'],
    };
    const detectMuscles = (w: Workout): string[] => {
      const hit = new Set<string>();
      const allNames = [w.name, ...w.exercises.map(e=>e.name)];
      const lower = allNames.join(' ').toLowerCase();
      Object.entries(MUSCLE_KEYWORDS).forEach(([group, keys])=>{ if(keys.some(k=> lower.includes(k))) hit.add(group); });
      if(!hit.size) hit.add('other');
      return [...hit];
    };
    // Build metadata
    const meta = selIds.map(id=>{ const w = workouts.find(x=>x.id===id)!; return { id, muscles: detectMuscles(w) }; });
    // 48h rest across week => avoid placing same muscle within 2 day distance; treat week cyclically but we have fixed 7 days so greedy forward.
    const plan: Record<string,string[]> = { mon:[],tue:[],wed:[],thu:[],fri:[],sat:[],sun:[] };
    const lastUsed: Record<string, number> = {}; // muscle -> day index
    const dayIndices = [...DAYS.keys()];
    // Sort workouts by number of muscles (bigger first) to place complex sessions earlier
    meta.sort((a,b)=> b.muscles.length - a.muscles.length);
    for(const w of meta){
      let placed=false;
      // Try each day in order, prioritize empty days then those with least conflicts
      for(const di of dayIndices){
        const dayKey = DAYS[di];
        if(plan[dayKey].length) continue; // single workout per day
        const violates = w.muscles.some(m => lastUsed[m] !== undefined && (di - lastUsed[m]) < 2);
        if(!violates){
          plan[dayKey] = [w.id];
          w.muscles.forEach(m=> lastUsed[m]=di);
          placed=true; break;
        }
      }
      if(!placed){
        // If not placed due to rest constraints, place in first empty slot ignoring rest (better to schedule than drop)
        for(const di of dayIndices){
          const dayKey = DAYS[di];
            if(!plan[dayKey].length){ plan[dayKey]=[w.id]; w.muscles.forEach(m=> lastUsed[m]=di); placed=true; break; }
        }
      }
    }
    await WeeklyScheduleService.setAll(user, plan);
    setDays(plan);
    setAiModal(false);
  };

  const exportICS = async () => { const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Vibranium//EN']; const today=new Date(); const mondayOffset=(today.getDay()+6)%7; const monday=new Date(today.getFullYear(), today.getMonth(), today.getDate()-mondayOffset); DAYS.forEach((d,i)=>{ const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate()+i); const ds=date.toISOString().slice(0,10).replace(/-/g,''); (days[d]||[]).forEach(id=>{ const w=workouts.find(x=>x.id===id); if(!w) return; const stamp=new Date(); const uid=`${id}-${d}@vibranium`; lines.push('BEGIN:VEVENT'); lines.push(`UID:${uid}`); lines.push(`DTSTAMP:${stamp.toISOString().replace(/[-:]/g,'').split('.')[0]}Z`); lines.push(`DTSTART;VALUE=DATE:${ds}`); lines.push(`DTEND;VALUE=DATE:${ds}`); lines.push(`SUMMARY:${w.name.replace(/,/g,' ')}`); if(w.description) lines.push(`DESCRIPTION:${w.description.replace(/\n/g,' ').replace(/,/g,' ')}`); lines.push('END:VEVENT'); }); }); lines.push('END:VCALENDAR'); const ics=lines.join('\n'); try { if(Platform.OS==='web'){ const blob=new Blob([ics],{type:'text/calendar'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='vibranium-week.ics'; a.click(); URL.revokeObjectURL(url);} else { await Share.share({ message: ics }); } } catch(e){ Alert.alert('Export failed'); } };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.actionButton} onPress={()=> setAiModal(true)}><Text style={styles.actionText}>AI Schedule</Text></TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={exportICS}><Text style={styles.actionText}>Export ICS</Text></TouchableOpacity>
      </View>
      <View style={styles.statusWrapper}>{loading && <ActivityIndicator style={{margin:12}}/>}{!loading && error && <Text style={styles.errorText}>{error}</Text>}{!loading && !error && workouts.length===0 && <Text style={styles.emptyText}>Create workouts to schedule</Text>}</View>
      <ScrollView contentContainerStyle={styles.weekList}>{DAYS.map(d=>{ const ids=days[d]||[]; return (
        <TouchableOpacity key={d} style={styles.weekRow} onPress={()=> setSelectDay(d)}>
          <Text style={styles.weekDay}>{LABEL[d]}</Text>
          <View style={styles.weekRowWorkouts}>{ids.length? ids.slice(0,1).map(id=>{ const w=workouts.find(x=>x.id===id); return <Text key={id} style={styles.weekWorkout} numberOfLines={1}>{w?.name||''}</Text>; }): <Text style={styles.placeholder}>None</Text>}</View>
        </TouchableOpacity>
      ); })}</ScrollView>
      <Modal visible={!!selectDay} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{selectDay? LABEL[selectDay]:'Day'}</Text>
            <ScrollView style={{maxHeight:300}}>{workouts.map(w=>{ const list = days[selectDay||'mon']||[]; const active=list.includes(w.id!); return (
              <TouchableOpacity key={w.id} style={[styles.workoutRow, active && styles.workoutRowActive]} onPress={()=> toggle(w.id!)}>
                <Text style={styles.workoutRowText}>{w.name}</Text>
              </TouchableOpacity>
            ); })}</ScrollView>
            <View style={styles.modalButtons}><TouchableOpacity onPress={()=> setSelectDay(null)} style={styles.closeBtn}><Text style={styles.closeText}>Close</Text></TouchableOpacity></View>
          </View>
        </View>
      </Modal>
      <Modal visible={aiModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>AI Schedule</Text>
            <ScrollView style={{maxHeight:320}}>{workouts.map(w=>{ const sel=selectedForAI[w.id!]; return (
              <TouchableOpacity key={w.id} style={[styles.workoutRow, sel && styles.workoutRowActive]} onPress={()=> setSelectedForAI(p=> ({...p,[w.id!]: !p[w.id!]}))}>
                <Text style={styles.workoutRowText}>{w.name}</Text>
              </TouchableOpacity>
            ); })}</ScrollView>
            <View style={styles.aiButtonsRow}><TouchableOpacity style={styles.actionButton} onPress={()=> setSelectedForAI({})}><Text style={styles.actionText}>Clear</Text></TouchableOpacity><TouchableOpacity style={styles.actionButton} onPress={generateAI}><Text style={styles.actionText}>Generate</Text></TouchableOpacity><TouchableOpacity style={styles.actionButton} onPress={()=> setAiModal(false)}><Text style={styles.actionText}>Close</Text></TouchableOpacity></View>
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
  header: {},
  navBtn: {},
  headerTitle: {},
  actionsRow: { flexDirection:'row', paddingHorizontal: VibraniumTheme.spacing.xl, paddingBottom:12, paddingTop:4 },
  actionButton: { backgroundColor: VibraniumTheme.colors.primary, paddingHorizontal:14, paddingVertical:8, borderRadius:8 },
  actionText: { color:'#fff', fontSize:12 },
  weekList: { paddingBottom:120 },
  weekRow: { flexDirection:'row', alignItems:'flex-start', paddingHorizontal: VibraniumTheme.spacing.xl, paddingVertical:12, borderBottomWidth:1, borderBottomColor: VibraniumTheme.colors.border },
  weekDay: { width:90, color: VibraniumTheme.colors.text, fontSize:14 },
  weekRowWorkouts: { flex:1 },
  weekWorkout: { color: VibraniumTheme.colors.textSecondary, fontSize:12 },
  placeholder: { color: VibraniumTheme.colors.textMuted, fontSize:12 },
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
