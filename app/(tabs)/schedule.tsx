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

  useEffect(()=>{ if(!user) return; let active=true; (async()=>{ setLoading(true); setError(undefined); try { const w = await WorkoutService.getUserWorkouts(user); if(!active) return; const sched = await WeeklyScheduleService.get(user); if(!active) return; // validate schedule workouts exist
        const allIds = new Set(w.map(x=>x.id));
        const scheduledIds: string[] = DAYS.flatMap(d=> sched[d]||[]);
        const missing = scheduledIds.filter(id=> !allIds.has(id));
        if(missing.length){ // reset schedule fully
          const empty = { mon:[],tue:[],wed:[],thu:[],fri:[],sat:[],sun:[] } as Record<string,string[]>;
          await WeeklyScheduleService.setAll(user, empty);
          setDays(empty);
          setWorkouts(w);
          Alert.alert('Schedule reset','Some workouts were deleted so the weekly schedule was cleared.');
        } else { setDays(sched); setWorkouts(w); }
      } catch(e:any){ if(!active) return; setError(e?.message||'Failed loading'); } finally { if(active) setLoading(false);} })(); return ()=>{active=false}; },[user]);

  const openAIModal = async () => { if(!user) return; try { const latest = await WorkoutService.getUserWorkouts(user); // detect additions
      if(latest.length !== workouts.length || latest.some(l=> !workouts.find(w=> w.id===l.id))){ setWorkouts(latest); }
    } catch{} finally { setSelectedForAI({}); setAiModal(true); } };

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
    // Metadata for selected workouts
    const meta = selIds.map(id=>{ const w = workouts.find(x=>x.id===id)!; return { id, muscles: detectMuscles(w) }; });
    // Target frequencies per muscle
    const TARGET: Record<string, number> = {}; meta.forEach(m=> m.muscles.forEach(mu=> { TARGET[mu] = Math.max(TARGET[mu]||0, ['chest','back','legs','shoulders','arms','core'].includes(mu) ? 2 : 1); }));
    const counts: Record<string, number> = {}; Object.keys(TARGET).forEach(m=> counts[m]=0);
    const lastMuscle: Record<string, number> = {};
    const usage: Record<string, number> = {}; meta.forEach(m=> usage[m.id]=0);
    const plan: Record<string,string[]> = { mon:[],tue:[],wed:[],thu:[],fri:[],sat:[],sun:[] };
    // Variety-first scheduler: ensure each workout appears at least once before repeats.
    const MAJOR = new Set(['chest','back','legs','shoulders']);
    const restGap = (m:string)=> MAJOR.has(m)?2:1; // 48h major, 24h minor
    // Cycle-based scheduling: schedule each workout once (cycle), then a rest day, repeat.
    // Determine cycle order to reduce consecutive primary muscle overlap.
    const primaryOf = (w:{muscles:string[]}) => w.muscles[0] || 'other';
    const cycleOrder: typeof meta = [];
    const remaining = [...meta];
    while(remaining.length){
      // pick a workout whose primary doesn't match last if possible
      const lastPrimary = cycleOrder.length? primaryOf(cycleOrder[cycleOrder.length-1]) : null;
      let idx = remaining.findIndex(w=> primaryOf(w)!==lastPrimary);
      if(idx===-1) idx=0;
      cycleOrder.push(remaining.splice(idx,1)[0]);
    }
    let day=0; let restCount=0; let cycleIndex=0;
    while(day<7){
      // Schedule cycle
      cycleIndex=0;
      for(; cycleIndex<cycleOrder.length && day<7; cycleIndex++){
        const w = cycleOrder[cycleIndex];
        plan[DAYS[day]]=[w.id];
        w.muscles.forEach(m=> { if(counts[m] < (TARGET[m]||1)) counts[m]++; lastMuscle[m]=day; });
        usage[w.id]++;
        day++;
      }
      if(day>=7) break;
      // Insert rest only after completing full cycle and if days remain
      if(cycleIndex===cycleOrder.length){
        plan[DAYS[day]]=[]; restCount++; day++;
      }
    }
    // Ensure at least two rest days by converting end-of-week workouts to rest if needed (must occur after a completed cycle boundary).
    if(restCount < 2){
      // Identify boundaries: days following the last occurrence of a full cycle sequence.
      // Simplify: convert from the end backwards.
      for(let d=6; d>=0 && restCount<2; d--){
        if(plan[DAYS[d]].length){
          // Only convert if previous days contain all workouts since last rest (approx by ensuring every workout appears at least once earlier in week).
          plan[DAYS[d]]=[]; restCount++;
        }
      }
    }
    await WeeklyScheduleService.setAll(user, plan); setDays(plan); setAiModal(false);
  };

  const exportICS = async () => { const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Vibranium//EN']; const today=new Date(); const mondayOffset=(today.getDay()+6)%7; const monday=new Date(today.getFullYear(), today.getMonth(), today.getDate()-mondayOffset); DAYS.forEach((d,i)=>{ const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate()+i); const ds=date.toISOString().slice(0,10).replace(/-/g,''); (days[d]||[]).forEach(id=>{ const w=workouts.find(x=>x.id===id); if(!w) return; const stamp=new Date(); const uid=`${id}-${d}@vibranium`; lines.push('BEGIN:VEVENT'); lines.push(`UID:${uid}`); lines.push(`DTSTAMP:${stamp.toISOString().replace(/[-:]/g,'').split('.')[0]}Z`); lines.push(`DTSTART;VALUE=DATE:${ds}`); lines.push(`DTEND;VALUE=DATE:${ds}`); lines.push(`SUMMARY:${w.name.replace(/,/g,' ')}`); if(w.description) lines.push(`DESCRIPTION:${w.description.replace(/\n/g,' ').replace(/,/g,' ')}`); lines.push('END:VEVENT'); }); }); lines.push('END:VCALENDAR'); const ics=lines.join('\n'); try { if(Platform.OS==='web'){ const blob=new Blob([ics],{type:'text/calendar'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='vibranium-week.ics'; a.click(); URL.revokeObjectURL(url);} else { await Share.share({ message: ics }); } } catch(e){ Alert.alert('Export failed'); } };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.actionsRow}>
        <TouchableOpacity style={[styles.actionButton, styles.actionPrimary]} onPress={openAIModal}><Text style={styles.actionText}>AI Schedule</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.actionButton, styles.actionSecondary]} onPress={exportICS}><Text style={styles.actionText}>Export ICS</Text></TouchableOpacity>
      </View>
      <View style={styles.statusWrapper}>{loading && <ActivityIndicator style={{margin:12}}/>}{!loading && error && <Text style={styles.errorText}>{error}</Text>}{!loading && !error && workouts.length===0 && <Text style={styles.emptyText}>Create workouts to schedule</Text>}</View>
      <ScrollView contentContainerStyle={styles.weekList}>{DAYS.map((d,i)=>{ const ids=days[d]||[]; return (
        <TouchableOpacity key={d} style={[styles.weekRow, i===0 && styles.weekRowFirst, i===DAYS.length-1 && styles.weekRowLast]} onPress={()=> setSelectDay(d)}>
          <View style={styles.weekDayCol}><Text style={styles.weekDay}>{LABEL[d]}</Text></View>
          <View style={styles.weekRowWorkouts}>{ids.length? ids.slice(0,1).map(id=>{ const w=workouts.find(x=>x.id===id); return <Text key={id} style={styles.weekWorkout} numberOfLines={1}>{w?.name||''}</Text>; }): <Text style={styles.placeholder}>Tap to assign</Text>}</View>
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
  actionsRow: { flexDirection:'row', gap:12, paddingHorizontal: VibraniumTheme.spacing.xl, paddingTop: VibraniumTheme.spacing.lg, paddingBottom: VibraniumTheme.spacing.md },
  actionButton: { flex:1, paddingVertical:12, borderRadius: VibraniumTheme.borderRadius.lg, alignItems:'center' },
  actionPrimary: { backgroundColor: VibraniumTheme.colors.primary },
  actionSecondary: { backgroundColor: VibraniumTheme.colors.surfaceLight },
  actionText: { color:'#fff', fontSize:14, fontWeight:'600' },
  weekList: { paddingHorizontal: VibraniumTheme.spacing.xl, paddingBottom: VibraniumTheme.spacing.xxxxl },
  weekRow: { flexDirection:'row', alignItems:'center', paddingVertical:16, paddingHorizontal:16, backgroundColor: VibraniumTheme.colors.surfaceElevated, borderRadius:16, marginBottom:12 },
  weekRowFirst: { marginTop:4 },
  weekRowLast: { marginBottom: VibraniumTheme.spacing.xxxl },
  weekDayCol: { width:96, paddingRight:8 },
  weekDay: { color: VibraniumTheme.colors.text, fontSize:15, fontWeight:'600' },
  weekRowWorkouts: { flex:1 },
  weekWorkout: { color: VibraniumTheme.colors.textSecondary, fontSize:14 },
  placeholder: { color: VibraniumTheme.colors.textMuted, fontSize:14 },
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
