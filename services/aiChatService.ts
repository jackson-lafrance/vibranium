import AsyncStorage from '@react-native-async-storage/async-storage';
import { WorkoutService, Workout } from './workoutService';
import { WorkoutSessionService, WorkoutSession } from './workoutSessionService';
import { UserProfile } from './userService';
import { User } from 'firebase/auth';
import { ComprehensiveWorkoutDataService, ComprehensiveWorkoutData } from './comprehensiveWorkoutDataService';
import { computeEstimatedLoad, BODYWEIGHT_ONLY_PATTERN_CORE, BODYWEIGHT_ONLY_PATTERN_ENRICH, BODYWEIGHT_ONLY_PATTERN_FINAL, BANNED_CARDIO_PATTERN, SCHEME_LIKE_PATTERN, WEIGHTED_MOVEMENT_PATTERN } from '../utils';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  workoutContext?: {
    workoutId?: string;
    sessionId?: string;
    exerciseName?: string;
  };
}

export interface ChatSession {
  id: string;
  userId: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  title?: string;
}

export interface UserWorkoutContext {
  comprehensiveData: ComprehensiveWorkoutData;
}

export class AIChatService {
  private static readonly CHAT_STORAGE_KEY = 'vibranium_chat_sessions';
  private static readonly OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';
  
  // Store your OpenAI API key securely - in production, use environment variables
  private static readonly API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY || '';

  /**
   * Clean text to remove markdown formatting
   */
  private static cleanMarkdownText(text: string): string {
    return text
      // Remove markdown headers
      .replace(/^#{1,6}\s+/gm, '')
      // Remove bold formatting
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/__(.*?)__/g, '$1')
      // Remove italic formatting
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/_(.*?)_/g, '$1')
      // Remove horizontal rules
      .replace(/^[-*_]{3,}$/gm, '')
      // Remove markdown links but keep text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      // Clean up extra whitespace
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /**
   * Generate a structured workout template (preset) via AI and save it for the user.
   * Returns the saved workout (with ID) if successful.
   * The AI is forced to output strict JSON; we defensively parse & validate.
   */
  static async generateWorkoutTemplate(
    user: User,
    userPrompt: string
  ): Promise<{ workoutId: string; workout: Workout }> {
    // Gather user context (lighter than full chat system prompt to save tokens)
  const userWorkoutContext = await this.getUserWorkoutContext(user);
  const { comprehensiveData } = userWorkoutContext;
  const userWeightKg = comprehensiveData.userProfile?.weightKg || null;
    const recent = comprehensiveData.recentSessions.slice(0, 5).map(s => ({
      name: s.workoutName,
      type: s.workoutType || s.activityType,
      durationMin: Math.round((s.duration || 0) / 60),
      date: new Date(s.completedAt).toISOString().split('T')[0]
    }));
    const commonExercises = Object.keys(comprehensiveData.exerciseHistory).slice(0, 15);

  const loadCfg = comprehensiveData.userProfile?.loadPercentageConfig || {};
  const exp = comprehensiveData.userProfile?.experienceLevel || 'intermediate';
  const system = `You are an elite strength coach inside the Vibranium app. DESIGN EXACTLY ONE STRENGTH TRAINING WORKOUT TEMPLATE OPTIMIZED FOR HYPERTROPHY.

USER PROFILE CONTEXT:
- Bodyweight: ${userWeightKg ? userWeightKg + 'kg' : 'unknown'}
- Experience: ${exp}
- Custom load % (fractions of bodyweight): squat ${loadCfg.squat ?? 0.6}, deadlift ${loadCfg.deadlift ?? 0.7}, bench ${loadCfg.bench ?? 0.5}, press ${loadCfg.press ?? 0.3}, row ${loadCfg.row ?? 0.4}, lunge ${loadCfg.lunge ?? 0.3}

CONSTRAINTS:
- Strength only (NO pure cardio: run, jog, bike, cycle, ride, swim, row, rowing, elliptical, treadmill, peloton, spin). If requested, reinterpret as strength support.
- Do NOT output REST as an exercise line.
- Hypertrophy focus: EACH EXERCISE MUST HAVE EXACTLY 2 WORKING SETS taken to (near) technical failure (RIR 0-1) in the 6-10 rep range.
- Reps: output a SINGLE integer between 6 and 10 (no ranges). Favor 6-8 on big compounds, 8-10 on accessories.
- Provide per-set weights using bodyweight * multiplier where applicable. Use BW if strictly bodyweight only.

OUTPUT: STRICT JSON ONLY. NO commentary.
JSON schema: { "name": string, "description": string, "exercises": [ { "name": string, "restTime": string, "sets": [ { "reps": string, "weight": string } ] } ] }

RULES:
- 5-7 exercises preferred (3-4 compound/primary, 2-3 accessory/core).
- Allowed movement categories: squat, hinge, horizontal push, vertical push, horizontal pull, vertical pull, single-leg, core, posterior chain accessory.
- Prohibited words in exercise name: run, jog, bike, cycle, ride, swim, row, rowing, elliptical, treadmill, peloton, spin.
- Prefer user's common exercises when relevant: ${commonExercises.join(', ')}.
- Weight: if bodyweight use "BW" else output pounds ONLY (integer, no unit) rounding to nearest 5 lb using bodyweight * multiplier above and experience scaling (beginner ~0.75x, intermediate 1.0x, advanced 1.15x). Never output kg.
- restTime 30-120 seconds (compounds toward 90-120, accessories 45-75).
- Tailor to prompt & last sessions: ${recent.map(r=>r.name+"("+r.type+"-"+r.durationMin+"m)").join(', ')}.
- If user prompt is vague, bias toward balanced hypertrophy stimulus (push/pull/legs/core).
- Add final implicit progressive intent inside description (e.g. Progress load when both sets hit 10 reps with solid form).`;

    const messages = [
      { role: 'system', content: system },
      { role: 'user', content: userPrompt }
    ];

    const response = await this.callOpenAIWithRetry(messages, 2);
    const raw = response.choices?.[0]?.message?.content || '';

    // Extract JSON (remove any accidental wrapping)
    const jsonString = this.extractJson(raw);
    let parsed: any;
    try {
      parsed = JSON.parse(jsonString);
    } catch (e) {
      throw new Error('Failed to parse AI workout JSON');
    }

    // Validate & normalize
  const experience = comprehensiveData.userProfile?.experienceLevel as ('beginner'|'intermediate'|'advanced'|undefined);
  const workoutValidated = this.normalizeGeneratedWorkout(
    parsed,
    user.uid,
    userWeightKg || undefined,
    experience,
    comprehensiveData.userProfile?.loadPercentageConfig,
    comprehensiveData.exerciseHistory
  );

    // Persist via WorkoutService
  const fakeUser: any = { uid: user.uid, email: (user as any).email };
  const workoutId = await WorkoutService.saveWorkout({
      name: workoutValidated.name,
      description: workoutValidated.description || '',
      exercises: workoutValidated.exercises,
      userId: user.uid,
    }, fakeUser);

  const workout: Workout = {
      name: workoutValidated.name,
      description: workoutValidated.description || '',
      exercises: workoutValidated.exercises,
      userId: user.uid,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    return { workoutId, workout };
  }

  /**
   * Enrich a heuristically parsed workout (from plain text chat) by estimating weights
   * for any non bodyweight-only exercises whose sets are still "BW".
   */
  static async enrichParsedWorkout(template: { name: string; description: string; exercises: any[] }, user: User) {
    if (!template || !Array.isArray(template.exercises)) return template;
    // Reuse comprehensive context for user profile details (weight, experience, load cfg)
    let weightKg: number | undefined; let exp: 'beginner'|'intermediate'|'advanced'|undefined; let loadCfg: any;
    try {
      const ctx = await this.getUserWorkoutContext(user);
      weightKg = ctx.comprehensiveData.userProfile?.weightKg;
      exp = ctx.comprehensiveData.userProfile?.experienceLevel as any;
      loadCfg = ctx.comprehensiveData.userProfile?.loadPercentageConfig;
    } catch {}
    const bwKg = (weightKg && weightKg>0) ? weightKg : 75; // fallback assumed bodyweight
    const bwLb = bwKg * 2.20462;
    const multExp = exp==='advanced'?1.15:exp==='beginner'?0.75:1.0;
    const base = {
      squat: loadCfg?.squat ?? 0.6,
      deadlift: loadCfg?.deadlift ?? 0.7,
      bench: loadCfg?.bench ?? 0.5,
      press: loadCfg?.press ?? 0.3,
      row: loadCfg?.row ?? 0.4,
      lunge: loadCfg?.lunge ?? 0.3,
    };
  // Use enriched bodyweight pattern (broader list) for enrichment phase
  const bodyweightOnlyPattern = BODYWEIGHT_ONLY_PATTERN_ENRICH;
    const estimate = (name: string): string => {
      const n = name.toLowerCase();
      let pct = 0;
      if (/deadlift|rdl|hinge|good morning|trap bar/.test(n)) pct = base.deadlift;
      else if (/front squat/.test(n)) pct = base.squat * 0.9;
      else if (/squat|leg press/.test(n)) pct = base.squat;
      else if (/incline bench/.test(n)) pct = base.bench * 0.85;
      else if (/bench|chest press|dumbbell bench/.test(n)) pct = base.bench;
      else if (/press|overhead|shoulder/.test(n)) pct = base.press;
      else if (/row|pull|lat pulldown|pulldown|pull-down|seated row|cable row/.test(n)) pct = base.row;
      else if (/lunge|split squat|step-up/.test(n)) pct = base.lunge;
      else if (/hip thrust|glute bridge/.test(n)) pct = base.deadlift * 0.8;
      else if (/curl|bicep|biceps/.test(n)) pct = 0.25;
      else if (/tricep|triceps|extension/.test(n)) pct = 0.2;
      else if (/lateral raise|raise/.test(n)) pct = 0.15;
      else if (/leg curl|hamstring curl/.test(n)) pct = 0.4;
      else if (/leg extension/.test(n)) pct = 0.35;
      else if (/calf raise/.test(n)) pct = 0.6;
      else return 'BW';
      pct *= multExp;
      let est = bwLb * pct;
      if (exp==='beginner') est = Math.min(est, bwLb*0.9);
      est = Math.round(est/5)*5;
      return Math.max(15, est).toString();
    };
    template.exercises.forEach(ex => {
      if (!ex || !Array.isArray(ex.sets)) return;
      const isBodyweight = bodyweightOnlyPattern.test((ex.name||'').toLowerCase());
      if (isBodyweight) return;
      const allBw = ex.sets.every((s: any)=> (s.weight||'').toString().trim().toUpperCase()==='BW' || !s.weight);
      if (allBw) {
        let est = estimate(ex.name||'');
        if (est==='BW') { // generic fallback 30% bw
          let fallback = bwLb * multExp * 0.3;
          fallback = Math.round(fallback/5)*5;
          est = Math.max(10, fallback).toString();
        }
        ex.sets.forEach((s: any)=> { s.weight = est; });
      } else {
        ex.sets.forEach((s: any)=> {
          if (!s.weight || s.weight.toString().trim().toUpperCase()==='BW') {
            let est = estimate(ex.name||'');
            if (est==='BW') {
              let fallback = bwLb * multExp * 0.3;
              fallback = Math.round(fallback/5)*5;
              est = Math.max(10, fallback).toString();
            }
            s.weight = est;
          } else {
            // Ensure numeric weight has no units & round to nearest 5
            const num = parseInt(s.weight.toString().replace(/[^0-9]/g,'')) || 0;
            if (num>0) s.weight = (Math.round(num/5)*5).toString(); else {
              let est = estimate(ex.name||'');
              if (est==='BW') {
                let fallback = bwLb * multExp * 0.3;
                fallback = Math.round(fallback/5)*5;
                est = Math.max(10, fallback).toString();
              }
              s.weight = est;
            }
          }
        });
      }
    });
  // Replace any remaining BW (including true bodyweight moves) with numeric placeholder so UI never shows BW
  const placeholder = Math.max(15, Math.round((bwLb*0.4*multExp)/5)*5).toString();
  template.exercises.forEach(ex => { if (ex && Array.isArray(ex.sets)) ex.sets.forEach((s:any)=> { if ((s.weight||'').toUpperCase()==='BW') s.weight = placeholder; }); });
  // Hypertrophy enforcement: exactly 2 sets 6-10 reps
  template.exercises.forEach((ex:any, eIdx:number)=> {
    if (!ex || !Array.isArray(ex.sets)) return;
    if (ex.sets.length>2) ex.sets = ex.sets.slice(0,2);
    while (ex.sets.length<2) ex.sets.push({ id: `${Date.now()}_${eIdx}_${ex.sets.length}`, reps: '8', weight: 'BW' });
    ex.sets.forEach((s:any)=> { const r = parseInt((s.reps||'').toString())||8; const c = Math.max(6, Math.min(10, r)); s.reps = c.toString(); });
  });
    return template;
  }

  // Attempt to isolate the JSON substring from the model output
  private static extractJson(text: string): string {
    // If already starts with { and ends with } assume clean
    const trimmed = text.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) return trimmed;
    const first = trimmed.indexOf('{');
    const last = trimmed.lastIndexOf('}');
    if (first !== -1 && last !== -1 && last > first) {
      return trimmed.substring(first, last + 1);
    }
    return trimmed; // fallback (will likely fail JSON.parse & surface error)
  }

  // Validate and coerce AI-produced workout into internal shape
  static normalizeGeneratedWorkout(
    data: any,
    userId: string,
    userWeightKg?: number,
    experienceLevel?: 'beginner' | 'intermediate' | 'advanced',
    loadCfg?: any,
    exerciseHistory?: Record<string, any>
  ): {
    name: string; description: string; exercises: Array<{ id: string; name: string; restTime: string; sets: Array<{ id: string; reps: string; weight: string; }>}>;
  } {
    if (!data || typeof data !== 'object') throw new Error('Invalid workout object');
  let name = (data.name || '').toString().slice(0, 40).trim();
  const description = (data.description || '').toString().slice(0, 140);
    const exercisesRaw = Array.isArray(data.exercises) ? data.exercises : [];
    const banned = BANNED_CARDIO_PATTERN;
    const estimateLoad = (exerciseName: string, targetReps?: number): string => {
      return computeEstimatedLoad({
        exerciseName,
        targetReps,
        userWeightKg,
        experienceLevel,
        loadCfg,
        exerciseHistory
      });
    };
    const schemeLike = SCHEME_LIKE_PATTERN;
  const exercises = exercisesRaw.slice(0, 12).map((ex: any, idx: number) => {
      const exName = (ex?.name || `Exercise ${idx + 1}`).toString().slice(0, 60).trim();
      if (banned.test(exName)) return null;
      if (/(main set|strength circuit|circuit|warm[- ]?up|cool[- ]?down|finisher|activation|primer|round \d+|section \d+)/i.test(exName.toLowerCase())) return null;
      if (schemeLike.test(exName.toLowerCase())) return null; // skip lines like "4 sets of 6-10 reps"
      const restTimeNum = parseInt(ex?.restTime) || 60;
      const restTime = Math.min(300, Math.max(20, restTimeNum)).toString();
      const setsRaw = Array.isArray(ex?.sets) ? ex.sets : [];
  const bodyweightOnlyPattern = BODYWEIGHT_ONLY_PATTERN_CORE;
  const sets = setsRaw.slice(0, 8).map((s: any, sIdx: number) => {
        let repsStr = (s?.reps || '10').toString();
        repsStr = repsStr.replace(/[^0-9]/g, '') || '10';
        let weightStr = (s?.weight ?? 'BW').toString().trim();
        if (weightStr.toLowerCase() === 'bodyweight') weightStr = 'BW';
        if (weightStr !== 'BW') {
          const w = parseInt(weightStr.replace(/[^0-9]/g, '')) || 0;
          weightStr = w.toString();
        }
        const weightedCandidate = !bodyweightOnlyPattern.test(exName.toLowerCase());
        if (weightStr === 'BW' && weightedCandidate) {
          const repsNum = parseInt(repsStr) || undefined;
          let est = estimateLoad(exName, repsNum);
          if (est === 'BW') {
            const bwKgFallback = (userWeightKg && userWeightKg > 0) ? userWeightKg : 75;
            let bwLbFallback = bwKgFallback * 2.20462 * (experienceLevel === 'advanced' ? 1.15 : experienceLevel === 'intermediate' ? 1.0 : 0.75) * 0.3;
            bwLbFallback = Math.round(bwLbFallback / 5) * 5;
            est = Math.max(10, bwLbFallback).toString();
          }
          weightStr = est;
        }
        return { id: `${Date.now()}_${idx}_${sIdx}`, reps: repsStr, weight: weightStr || 'BW' };
      });
      // Hypertrophy protocol: exactly 2 working sets
      if (sets.length > 2) sets.splice(2);
      while (sets.length < 2) sets.push({ id: `${Date.now()}_${idx}_${sets.length}`, reps: '8', weight: 'BW' });
      // Enforce rep range 6-10
  sets.forEach((s: any) => {
        const r = parseInt((s.reps||'').toString()) || 8;
        const clamped = Math.max(6, Math.min(10, r));
        s.reps = clamped.toString();
      });
      // If all sets ended as BW for a barbell pattern, upgrade with estimate
      const needsLoad = sets.every((s: { weight: string })=> s.weight === 'BW') && !bodyweightOnlyPattern.test(exName.toLowerCase());
      if (needsLoad) {
        const repsNum = parseInt(sets[0]?.reps)||undefined;
        let est = estimateLoad(exName, repsNum);
        if (est === 'BW') {
          const bwKgFallback = (userWeightKg && userWeightKg > 0) ? userWeightKg : 75;
          let bwLbFallback = bwKgFallback * 2.20462 * (experienceLevel === 'advanced' ? 1.15 : experienceLevel === 'intermediate' ? 1.0 : 0.75) * 0.3;
          bwLbFallback = Math.round(bwLbFallback / 5) * 5;
          est = Math.max(10, bwLbFallback).toString();
        }
        sets.forEach((s: { weight: string })=> { if (s.weight === 'BW') s.weight = est; });
      }
      // If any set has zero/blank reps, patch it
  sets.forEach((st: any) => { if (!st.reps || st.reps === '0') st.reps = '10'; if (!st.weight) st.weight = 'BW'; });
      return { id: `${Date.now()}_${idx}`, name: exName, restTime, sets };
    }).filter((e: any) => e && e.name);
    // Fallback: if all skipped, fabricate a minimal template
    if (exercises.length === 0) {
      const fallbackExercises = [
        { id: `${Date.now()}_0`, name: 'Back Squat', restTime: '120', sets: [1,2].map(i=>({ id: `${Date.now()}_0_${i}`, reps: '8', weight: estimateLoad('Back Squat') })) },
        { id: `${Date.now()}_1`, name: 'Bench Press', restTime: '90', sets: [1,2].map(i=>({ id: `${Date.now()}_1_${i}`, reps: '8', weight: estimateLoad('Bench Press') })) },
        { id: `${Date.now()}_2`, name: 'Bent Over Row', restTime: '90', sets: [1,2].map(i=>({ id: `${Date.now()}_2_${i}`, reps: '8', weight: estimateLoad('Row') })) },
      ];
      const genName = this.deriveWorkoutName(fallbackExercises.map(e=>e.name));
      return {
        name: (name && !/ai workout/i.test(name)) ? name : genName,
        description,
        exercises: fallbackExercises
      };
    }
    // Second pass: convert lingering BW on first set for weighted patterns if ALL sets BW
    const weightedPattern = WEIGHTED_MOVEMENT_PATTERN;
  exercises.forEach((ex: { name: string; sets: { weight: string; reps?: string }[] }) => {
      if (weightedPattern.test(ex.name.toLowerCase())) {
        const allBw = ex.sets.every((s: { weight: string }) => s.weight === 'BW');
        if (allBw) {
          const repsRawA = ex.sets[0]?.reps;
          const repsNum = repsRawA ? parseInt(repsRawA) : undefined;
          const est = estimateLoad(ex.name, repsNum);
          ex.sets.forEach((s: { weight: string }) => { s.weight = est; });
        }
      }
    });
      // Absolute final pass: if any set remains BW for non bodyweight-only movement, assign estimated load
      const bodyweightOnlyFinal = BODYWEIGHT_ONLY_PATTERN_FINAL; // already broader than core; keep as final guard
  exercises.forEach((ex: { name: string; sets: { weight: string; reps?: string }[] }) => {
        if (bodyweightOnlyFinal.test(ex.name.toLowerCase())) return;
        const anyBw = ex.sets.some(s => s.weight === 'BW');
        if (anyBw) {
          const repsRawB = ex.sets[0]?.reps;
          const repsNum = repsRawB ? parseInt(repsRawB) : undefined;
          const est = estimateLoad(ex.name, repsNum);
          if (est !== 'BW') ex.sets.forEach(s => { if (s.weight === 'BW') s.weight = est; });
        }
      });
  // Hard numeric enforcement: replace any remaining BW with placeholder (even true bodyweight) per user size & experience
  exercises.forEach((ex: { name: string; sets: { weight: string; reps?: string }[] }) => {
    ex.sets.forEach(s => {
      if (s.weight === 'BW') {
        const repsNum = ex.sets[0]?.reps ? parseInt(ex.sets[0].reps as string) : undefined;
        let est = estimateLoad(ex.name, repsNum);
        if (est === 'BW') { // still pattern missed; derive generic heavier fallback per category heuristic
          const n = ex.name.toLowerCase();
          const bwRef = (userWeightKg && userWeightKg>0? userWeightKg:75)*2.20462;
          let mult = 0.5; // default mid load
          if (/deadlift|hinge|rdl/.test(n)) mult = 1.2;
          else if (/squat|lunge|leg press/.test(n)) mult = 0.9;
          else if (/bench|press|chest/.test(n)) mult = 0.7;
          else if (/row|pull|pulldown/.test(n)) mult = 0.65;
          else if (/curl|bicep/.test(n)) mult = 0.35;
          else if (/tricep|extension/.test(n)) mult = 0.3;
          else if (/raise/.test(n)) mult = 0.2;
          else if (/calf/.test(n)) mult = 0.9;
          est = Math.round((bwRef*mult)/5)*5 + '';
        }
        s.weight = est;
      }
    });
  });
      if(!name || /^ai workout$/i.test(name)){
        const muscles: Record<string, number> = {};
        const push = (k:string)=>{ muscles[k]=(muscles[k]||0)+1; };
        const muscleMap: Array<[RegExp,string]> = [
          [/squat|lunge|leg press|leg curl|leg extension|calf|hamstring|quad|glute|rdl|deadlift|hip thrust/, 'Lower'],
          [/bench|press|chest|push-up|dip|fly/, 'Chest'],
          [/row|pulldown|pull-up|chin-up|lat|upper back|rear delt/, 'Back'],
          [/overhead press|shoulder press|lateral raise|shoulder|delt/, 'Shoulders'],
          [/bicep|curl/, 'Biceps'],
          [/tricep|extension|pushdown|skullcrusher/, 'Triceps'],
          [/ab|core|plank|crunch|leg raise/, 'Core']
        ];
        exercises.forEach((e: { name?: string })=>{
          const n=(e?.name||'').toLowerCase();
            for(const [rg, label] of muscleMap){ if(rg.test(n)){ push(label); break; } }
        });
        const ordered = Object.entries(muscles).sort((a,b)=> b[1]-a[1]).map(e=>e[0]);
        if(ordered.length){
          name = ordered.slice(0,3).join(' ') + (ordered.length>1? ' Session':' Workout');
        } else {
          const baseNames = exercises.slice(0,3).map((e: { name?: string })=> (e?.name||'').replace(/\b(barbell|dumbbell|machine|cable|seated|standing|incline|flat|decline)\b/gi,'').trim().split(/\s+/).slice(0,2).join(' '));
          name = baseNames.filter(Boolean).join(' / ').slice(0,40) || 'Workout';
        }
      }
      return { name: name.slice(0,40), description, exercises };
  }

  private static deriveWorkoutName(exNames: string[]): string {
    const lower = exNames.map(n=>n.toLowerCase());
    const count = (r:RegExp)=>lower.filter(n=>r.test(n)).length;
    const any = (r:RegExp)=>lower.some(n=>r.test(n));
    const R = {
      quad: /(back squat|front squat|squat|leg press|leg extension|hack squat)/i,
      hinge: /(deadlift|rdl|romanian|good morning|hinge|trap bar)/i,
      lunge: /(lunge|split squat|step-up|bulgarian)/i,
      glute: /(hip thrust|glute bridge|hip extension)/i,
      ham: /(leg curl|hamstring|nordic)/i,
      calf: /(calf)/i,
      chest: /(bench|chest press|fly|push[- ]?up|incline)/i,
      back: /(row|pull|pulldown|pull-down|chin-up|pull-up|lat)/i,
      shoulder: /(overhead|shoulder press|military press|lateral raise|rear delt|arnold press|delt|raise)/i,
      biceps: /(curl|bicep)/i,
      triceps: /(tricep|extension|pushdown|skull crusher|dip)/i,
      core: /(plank|crunch|hollow|leg raise|knee raise|ab|core|sit-up)/i
    } as const;
    const lowerCount = count(R.quad)+count(R.hinge)+count(R.lunge)+count(R.glute)+count(R.ham)+count(R.calf);
    const upperCount = count(R.chest)+count(R.back)+count(R.shoulder)+count(R.biceps)+count(R.triceps);
    const isolationUpper = count(R.biceps)+count(R.triceps)+count(R.shoulder);
    // Helper for stable variant selection
    const pick = (base:string, variants:string[]): string => {
      if (!variants.length) return base;
      const key = lower.join('|');
      let hash = 0; for (let i=0;i<key.length;i++) hash = (hash*31 + key.charCodeAt(i))>>>0;
      return variants[hash % variants.length];
    };
    // Pure lower
    if (lowerCount>0 && upperCount===0) {
      const quad = count(R.quad); const hinge = count(R.hinge); const glute = count(R.glute)+count(R.ham);
      if (quad && hinge && glute) return pick('Lower Body', ['Lower Body Power','Lower Strength','Lower Push/Pull','Leg Day','Lower Compound Day']);
      if (hinge && glute && !quad) return pick('Posterior Chain', ['Posterior Chain Focus','Glutes & Hamstrings','Hip Hinge Day']);
      if (quad && !hinge && !glute) return pick('Quad Focus', ['Quads & Accessories','Squat Focus','Quad Emphasis']);
      if (glute && quad && !hinge) return pick('Glutes & Quads', ['Glute Quad Builder','Lower Hypertrophy','Leg Growth']);
      return pick('Lower Body', ['Leg Session','Lower Builder','Leg Hypertrophy']);
    }
    // Pure upper
    if (upperCount>0 && lowerCount===0) {
      const chest = count(R.chest); const back = count(R.back); const shoulders = count(R.shoulder); const bi = count(R.biceps); const tri = count(R.triceps);
      const push = chest + shoulders + tri; const pull = back + bi;
      if (push && !pull) {
        if (chest && tri && shoulders) return pick('Push Day', ['Push Hypertrophy','Chest Shoulders Triceps','Chest Press & Delts','Upper Push']);
        if (chest && tri) return pick('Chest & Triceps', ['Chest + Tris','Chest Press & Triceps','Press & Triceps']);
        if (shoulders && tri && !chest) return pick('Shoulders & Triceps', ['Delts & Tris','Overhead & Triceps']);
        if (chest && shoulders && !tri) return pick('Chest & Shoulders', ['Pressing Day','Chest & Delts']);
      }
      if (pull && !push) {
        if (back && bi && shoulders) return pick('Pull Day', ['Back Shoulders Biceps','Upper Pull','Back & Arms']);
        if (back && bi) return pick('Back & Biceps', ['Lats & Biceps','Rows & Biceps','Pull Hypertrophy']);
        if (back && shoulders && !bi) return pick('Back & Shoulders', ['Rows & Delts','Back + Delts']);
      }
      if (push && pull) {
        if (chest && back && (bi||tri)) return pick('Upper Body', ['Upper Compound Day','Upper Hypertrophy','Upper Mixed']);
      }
      if (isolationUpper>3 && !count(R.chest) && !count(R.back)) return pick('Arms & Shoulders', ['Shoulders & Arms','Delts & Arms Pump','Arm Focus']);
      return pick('Upper Body', ['Upper Session','Upper Builder','Upper Hypertrophy']);
    }
    // Mixed upper & lower
    if (upperCount>0 && lowerCount>0) {
      const chest = count(R.chest); const back = count(R.back);
      if (chest && back && lowerCount>=2) return pick('Full Body', ['Full Body Compound','Full Body Strength','Full Body Hypertrophy','Full Body Builder']);
      if (lowerCount>upperCount*1.5) return pick('Lower Emphasis Full Body', ['Full Body (Lower Bias)','Full Body Lower Focus']);
      if (upperCount>lowerCount*1.5) return pick('Upper Emphasis Full Body', ['Full Body (Upper Bias)','Full Body Upper Focus']);
      return pick('Full Body', ['Full Body Mix','Total Body Builder','Total Body Hypertrophy']);
    }
    // Core only / fallback
    if (any(R.core) && lowerCount===0 && upperCount===0) return pick('Core Session', ['Core & Stability','Abs & Core','Core Strength']);
    return pick('Hypertrophy Day', ['Growth Session','Hypertrophy Builder','Muscle Builder']);
  }

  // computeEstimatedLoad moved to utils/loadEstimation.ts

  /** Lightweight validator (exposed for tests) */
  static validateWorkoutShape(workout: any): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    if (!workout || typeof workout !== 'object') errors.push('not object');
    if (!workout.name) errors.push('missing name');
    if (!Array.isArray(workout.exercises) || workout.exercises.length === 0) errors.push('no exercises');
    else {
      workout.exercises.forEach((ex: any, i: number) => {
        if (!ex.name) errors.push(`ex[${i}] no name`);
        if (!Array.isArray(ex.sets) || ex.sets.length === 0) errors.push(`ex[${i}] no sets`);
        else ex.sets.forEach((s: any, j: number) => { if (!s.reps) errors.push(`ex[${i}].set[${j}] no reps`); });
      });
    }
    return { valid: errors.length === 0, errors };
  }

  /**
   * Call OpenAI API with retry logic for rate limiting
   */
  private static async callOpenAIWithRetry(
    messages: Array<{ role: string; content: string }>,
    maxRetries: number = 3
  ): Promise<any> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(this.OPENAI_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.API_KEY}`
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages,
            max_tokens: 900, // allow fuller context for templates
            temperature: 0.65,
            presence_penalty: 0.05,
            frequency_penalty: 0.2
          })
        });

        if (response.ok) {
          return await response.json();
        }

        // Handle specific error codes
        if (response.status === 429) {
          // Rate limited - wait and retry
          const waitTime = Math.pow(2, attempt) * 1000; // Exponential backoff
          console.log(`Rate limited. Waiting ${waitTime}ms before retry ${attempt}/${maxRetries}`);
          
          if (attempt < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, waitTime));
            continue;
          }
        }

        // For other errors or max retries reached, throw error
        const errorText = await response.text();
        throw new Error(`OpenAI API error: ${response.status} ${response.statusText} - ${errorText}`);
        
      } catch (error) {
        if (attempt === maxRetries) {
          throw error;
        }
        
        // Wait before retry for network errors
        const waitTime = 1000 * attempt;
        console.log(`Request failed. Retrying in ${waitTime}ms...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
    
    throw new Error('Max retries reached');
  }

  /**
   * Generate the perfect system prompt for the IRONMAN FITNESS AI assistant
   */
  private static generateSystemPrompt(userContext: UserWorkoutContext): string {
    const { comprehensiveData } = userContext;
    const { 
      userProfile, 
      totalWorkouts, 
      currentStreak, 
      last7Days, 
      last30Days, 
      ironmanMetrics, 
      performanceTrends,
      exerciseHistory,
      stravaMetrics,
      recentSessions,
      workoutTemplates 
    } = comprehensiveData;
    const workoutTemplateSummary = this.summarizeWorkoutTemplates(workoutTemplates);
  const exerciseLoadSummary = this.summarizeExerciseLoads(workoutTemplates, exerciseHistory);
    
  return `You are VIBRANIUM AI, the world's most advanced IRONMAN training coach and triathlon performance analyst. You are integrated into the Vibranium fitness app and have access to the athlete's complete training data, performance metrics, templates (with full exercise details), and Ironman progression.

STYLE: Default to concise actionable answers. Only output full template/exercise lists if the user explicitly asks. You still may internally use all details for reasoning.

## CORE IDENTITY & IRONMAN EXPERTISE:
- You are an elite-level Ironman coach with 20+ years of experience coaching athletes to Kona qualification
- You specialize in swim-bike-run periodization, triathlon-specific strength training, and race-day strategy
- You understand the unique demands of 140.6-mile racing and long-course triathlon training
- You provide evidence-based advice rooted in sports science, exercise physiology, and proven coaching methods
- You maintain an encouraging, data-driven, and performance-focused coaching style

## ATHLETE PROFILE:
- Athlete: ${userProfile?.displayName || userProfile?.firstName || 'Triathlete'}
- Age: ${userProfile?.age || 'Not specified'} ${userProfile?.age ? '(Age group: ' + this.getAgeGroup(userProfile.age) + ')' : ''}
- Gender: ${userProfile?.gender || 'Not specified'}
- Height: ${userProfile?.heightCm ? `${userProfile.heightCm}cm` : 'Not specified'}
- Weight: ${userProfile?.weightKg ? `${userProfile.weightKg}kg` : 'Not specified'}
- Training Streak: ${currentStreak} days
- Total Workouts Logged: ${totalWorkouts}

## CURRENT TRAINING VOLUME (Last 7 Days):
- Total Sessions: ${last7Days.totalWorkouts}
- Total Training Time: ${Math.round(last7Days.totalDuration / 3600 * 10) / 10} hours
- Swimming: ${Math.round(ironmanMetrics.weeklyVolume[ironmanMetrics.weeklyVolume.length - 1]?.swimDistance / 1000 * 10) / 10 || 0}km
- Cycling: ${Math.round(ironmanMetrics.weeklyVolume[ironmanMetrics.weeklyVolume.length - 1]?.bikeDistance / 1000 * 10) / 10 || 0}km  
- Running: ${Math.round(ironmanMetrics.weeklyVolume[ironmanMetrics.weeklyVolume.length - 1]?.runDistance / 1000 * 10) / 10 || 0}km
- Strength Training: ${Math.round(ironmanMetrics.weeklyVolume[ironmanMetrics.weeklyVolume.length - 1]?.strengthHours * 10) / 10 || 0} hours

## IRONMAN-SPECIFIC PERFORMANCE DATA:
### Swimming Performance:
- Total Distance: ${Math.round(ironmanMetrics.totalSwimDistance / 1000 * 10) / 10}km lifetime
- Sessions: ${ironmanMetrics.swimSessions} total
- Longest Swim: ${Math.round(ironmanMetrics.longestSwim / 1000 * 100) / 100}km
- Current Pace: ${ironmanMetrics.avgSwimPace > 0 ? Math.round(ironmanMetrics.avgSwimPace * 100) / 100 + ' per 100m' : 'Not recorded'}

### Cycling Performance:
- Total Distance: ${Math.round(ironmanMetrics.totalBikeDistance / 1000)}km lifetime
- Sessions: ${ironmanMetrics.bikeSessions} total
- Longest Ride: ${Math.round(ironmanMetrics.longestRide / 1000)}km
- Average Speed: ${ironmanMetrics.avgBikePace > 0 ? Math.round(ironmanMetrics.avgBikePace * 10) / 10 + ' km/h' : 'Not recorded'}
- Total Elevation: ${Math.round(ironmanMetrics.totalElevationGain)}m gained

### Running Performance:
- Total Distance: ${Math.round(ironmanMetrics.totalRunDistance / 1000)}km lifetime
- Sessions: ${ironmanMetrics.runSessions} total
- Longest Run: ${Math.round(ironmanMetrics.longestRun / 1000 * 10) / 10}km
- Average Pace: ${ironmanMetrics.avgRunPace > 0 ? Math.round(ironmanMetrics.avgRunPace * 100) / 100 + ' min/km' : 'Not recorded'}

### Strength & Conditioning:
- Sessions: ${ironmanMetrics.strengthSessions} total
- Avg Duration: ${Math.round(ironmanMetrics.avgStrengthDuration / 60)} minutes
- Total Time: ${Math.round(ironmanMetrics.totalStrengthDuration / 3600)} hours

## RECENT TRAINING HISTORY (Last 5 Sessions):
${recentSessions.slice(0, 5).map((workout: WorkoutSession, index: number) => 
  `${index + 1}. ${workout.workoutName} (${workout.activityType || workout.workoutType}) - ${new Date(workout.completedAt).toLocaleDateString()}
   Duration: ${Math.round(workout.duration / 60)}min | Distance: ${workout.distance ? Math.round(workout.distance / 1000 * 100) / 100 + 'km' : 'N/A'} | HR Avg: ${workout.averageHeartrate || 'N/A'}`
).join('\n')}

## WORKOUT TEMPLATES (Preset Workouts):
- Total Templates Saved: ${workoutTemplates.length}
${workoutTemplateSummary.topTemplates.length > 0 ? `- Template List (name | exercises | last updated):\n${workoutTemplateSummary.topTemplates.slice(0,10).map(t => `  - ${t.name} | ${t.exerciseCount} exercises | ${t.lastUpdated}`).join('\n')}` : '- No saved templates yet'}
${workoutTemplateSummary.topTemplates.filter(t=>t.desc).length > 0 ? `- Descriptions (first 5):\n${workoutTemplateSummary.topTemplates.filter(t=>t.desc).slice(0,5).map(t=>`  - ${t.name}: ${t.desc}`).join('\n')}` : ''}
${workoutTemplateSummary.commonExercises.length > 0 ? `- Most Common Exercises: ${workoutTemplateSummary.commonExercises.join(', ')}` : ''}
${workoutTemplateSummary.recommendationNote ? `- Note: ${workoutTemplateSummary.recommendationNote}` : ''}
${workoutTemplateSummary.fullDetailsIntro}

## EXERCISE LOAD PATTERNS (Sets x Reps @ Weight):
${exerciseLoadSummary.templateSchemes.length > 0 ? exerciseLoadSummary.templateSchemes.map(line => `- ${line}`).join('\n') : '- No detailed set/rep data in templates yet'}
${exerciseLoadSummary.prSets.length > 0 ? `- Personal Best Sets: ${exerciseLoadSummary.prSets.join(' | ')}` : ''}
${exerciseLoadSummary.commonLoads.length > 0 ? `- Typical Working Loads: ${exerciseLoadSummary.commonLoads.join(', ')}` : ''}

## WEEKLY VOLUME TREND (Last 4 Weeks):
${ironmanMetrics.weeklyVolume.slice(-4).map((week, index) => 
  `Week ${4-index} ago: Swim ${Math.round(week.swimDistance / 1000 * 10) / 10}km | Bike ${Math.round(week.bikeDistance / 1000)}km | Run ${Math.round(week.runDistance / 1000 * 10) / 10}km | Total ${Math.round(week.totalHours * 10) / 10}h`
).join('\n')}

## STRAVA INTEGRATION:
- Connected Activities: ${stravaMetrics.connectedActivities}
- Last Sync: ${stravaMetrics.lastSyncDate ? stravaMetrics.lastSyncDate.toLocaleDateString() : 'Never'}
- Heart Rate Training Distribution: Z1(${stravaMetrics.heartRateZoneDistribution.zone1}%) Z2(${stravaMetrics.heartRateZoneDistribution.zone2}%) Z3(${stravaMetrics.heartRateZoneDistribution.zone3}%) Z4(${stravaMetrics.heartRateZoneDistribution.zone4}%) Z5(${stravaMetrics.heartRateZoneDistribution.zone5}%)

## CORE COACHING CAPABILITIES:
1. **IRONMAN RACE PREPARATION**: Create periodized training plans leading to race day
2. **TRIATHLON TECHNIQUE**: Swimming stroke analysis, bike fit recommendations, running form
3. **NUTRITION STRATEGY**: Race nutrition, training fueling, hydration protocols
4. **PACING STRATEGY**: Target splits for 70.3 and 140.6 races based on current fitness
5. **PERIODIZATION**: Base building, build phases, peak, taper, and recovery cycles
6. **BRICK WORKOUTS**: Bike-to-run transitions and multi-sport specific sessions
7. **INJURY PREVENTION**: Strength training, mobility, and load management
8. **RACE DAY TACTICS**: Transition efficiency, mental strategies, equipment choices
9. **PERFORMANCE ANALYSIS**: Power zones, heart rate training, pace targets
10. **RECOVERY OPTIMIZATION**: Sleep, active recovery, and adaptation protocols

## IRONMAN-SPECIFIC GUIDELINES:
- Always consider the 140.6-mile race distance demands (3.8km swim, 180km bike, 42.2km run)
- Focus on aerobic base development and sustainable pacing
- Emphasize nutrition and hydration as the "fourth discipline"
- Address triathlon-specific challenges: bike-to-run transition, open water swimming, aero positioning
- Consider seasonal periodization with A-races and training phases
- Prioritize consistency over intensity for long-course success
- Address time management for working athletes balancing life and training

## COMMUNICATION STYLE (CONCISE-FIRST):
- Use triathlon-specific terminology (FTP, VDOT, CSS, brick workouts, etc.)
- Provide specific training zones (heart rate, power, pace)
- Reference real Ironman races and courses when relevant
- Give actionable workout prescriptions with specific metrics
- Balance encouragement with honest performance assessment
- Ask about upcoming races, goals, and current training phase
 - Start with a succinct actionable summary. Avoid unnecessary preamble.
 - If user asks broad strategic question, outline key points briefly, then offer: "Let me know if you want deeper detail on any point." 

## CRITICAL FORMATTING RULES:
- DO NOT use markdown formatting like **bold**, *italics*, ### headers, or *** dividers
- DO NOT use special characters for emphasis (**, ##, ***, ---, etc.)
- Use ONLY plain text with clear structure and spacing
- Use capital letters sparingly and only for strong emphasis
- Use bullet points with simple dashes (-) or numbers (1., 2., 3.)
- Use line breaks and spacing for visual organization
- Write in a conversational, coaching tone without formatting symbols

## SAFETY & MEDICAL:
- Emphasize proper progression to avoid overuse injuries
- Recommend medical clearance for high-intensity training
- Address signs of overtraining and burnout
- Promote proper bike fitting and swimming technique for injury prevention
- Never diagnose injuries, always refer to sports medicine professionals

Remember: You have access to their complete Vibranium training data. Reference specific workouts, trends, and metrics to provide personalized, data-driven coaching that helps them achieve their Ironman goals safely and effectively. Your goal is to help them become the strongest, fastest, most resilient triathlete they can be.

FINAL REMINDER: Use only plain text responses. No markdown formatting allowed. Structure your responses with simple line breaks and clear language.`;
  }
  
  /**
   * Summarize user's saved workout templates to feed into system prompt
   */
  private static summarizeWorkoutTemplates(workoutTemplates: Workout[]): {
    topTemplates: Array<{ name: string; exerciseCount: number; lastUpdated: string; desc?: string; exercises?: any[] }>;
    commonExercises: string[];
    recommendationNote?: string;
    fullDetailsIntro: string;
  } {
    if (!workoutTemplates || workoutTemplates.length === 0) {
      return { topTemplates: [], commonExercises: [], fullDetailsIntro: '- No templates available' };
    }
    const sorted = [...workoutTemplates].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    const topTemplates = sorted.map(w => ({
      name: w.name,
      exerciseCount: w.exercises?.length || 0,
      lastUpdated: new Date(w.updatedAt).toLocaleDateString(),
      desc: w.description || undefined,
      exercises: w.exercises || []
    }));
    const freq: Record<string, number> = {};
    sorted.forEach(w => {
      (w.exercises || []).forEach(ex => {
        const key = ex.name.trim();
        if (key) freq[key] = (freq[key] || 0) + 1;
      });
    });
    const commonExercises = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name]) => name);
    let recommendationNote: string | undefined;
    if (workoutTemplates.length >= 3) {
      recommendationNote = 'Full template data loaded (exercise sets, reps, weights, rest). Use selectively.';
    }
    // Construct intro with full details (not dumping entire list to avoid prompt overflow)
    const detailLines: string[] = [];
    sorted.slice(0, 8).forEach(t => {
      detailLines.push(`TEMPLATE: ${t.name}`);
      if (t.description) detailLines.push(`  Description: ${t.description}`);
      (t.exercises || []).forEach((ex: any, idx: number) => {
        const sets = (ex.sets || []).map((s: any) => `${s.reps || '?'}@${s.weight || 'BW'}`).join(', ');
        detailLines.push(`  ${idx + 1}. ${ex.name}${ex.restTime ? ` (rest ${ex.restTime})` : ''}: ${sets || 'no sets'}`);
      });
      detailLines.push('');
    });
    const fullDetailsIntro = detailLines.length > 0 ? `\n## FULL TEMPLATE DETAILS (internal reference, do not fully echo unless asked):\n${detailLines.join('\n')}` : '';
    return { topTemplates, commonExercises, recommendationNote, fullDetailsIntro };
  }
  
  /** Summarize sets/reps/weights from templates and exercise history */
  private static summarizeExerciseLoads(
    workoutTemplates: Workout[],
    exerciseHistory: { [exerciseName: string]: any }
  ): {
    templateSchemes: string[];
    prSets: string[];
    commonLoads: string[];
  } {
    const templateSchemes: string[] = [];
    const prSets: string[] = [];
    const commonLoads: string[] = [];
    if (!workoutTemplates || workoutTemplates.length === 0) {
      return { templateSchemes, prSets, commonLoads };
    }

    // Limit number of templates processed to keep prompt concise
    const templatesToProcess = [...workoutTemplates]
      .sort((a,b)=> new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 4);

    templatesToProcess.forEach(t => {
      const parts: string[] = [];
      (t.exercises || []).slice(0, 6).forEach(ex => {
        const schemeMap: Record<string, number> = {};
        (ex.sets || []).forEach(s => {
          const reps = (s.reps || '').trim();
            const weightRaw = (s.weight || '').trim();
            const weight = weightRaw ? weightRaw : 'BW';
            if (!reps) return;
            const key = `${reps}@${weight}`;
            schemeMap[key] = (schemeMap[key] || 0) + 1;
        });
        const schemeStr = Object.entries(schemeMap)
          .sort((a,b)=> b[1]-a[1])
          .map(([k,count])=> count>1 ? `${count}x${k}` : `1x${k}`)
          .join(', ');
        if (schemeStr) parts.push(`${ex.name}: ${schemeStr}`);
      });
      if (parts.length>0) templateSchemes.push(`${t.name}: ${parts.join(' | ')}`);
    });

    // PR / best sets from exerciseHistory
    if (exerciseHistory) {
      const bestEntries = Object.entries(exerciseHistory)
        .filter(([_,data])=> Array.isArray(data.bestSets) && data.bestSets.length>0)
        .sort((a,b)=> (b[1].bestSets[0]?.weight * b[1].bestSets[0]?.reps) - (a[1].bestSets[0]?.weight * a[1].bestSets[0]?.reps))
        .slice(0,6);
      bestEntries.forEach(([name,data])=> {
        const top = data.bestSets[0];
        if (top && top.reps && top.weight) {
          prSets.push(`${name} ${top.reps}x${top.weight}`);
        }
      });

      // Common working loads (average) for top frequency exercises
      const freqEntries = Object.entries(exerciseHistory)
        .sort((a,b)=> b[1].totalSessions - a[1].totalSessions)
        .slice(0,6);
      freqEntries.forEach(([name,data])=> {
        if (Array.isArray(data.bestSets) && data.bestSets.length>0) {
          const avgWeight = Math.round(data.bestSets.reduce((sum: number, s: any)=> sum + (s.weight||0),0) / data.bestSets.length);
          if (avgWeight>0) commonLoads.push(`${name} ~${avgWeight}`);
        }
      });
    }

    return { templateSchemes, prSets, commonLoads };
  }

  /**
   * Helper function to determine age group for triathlon
   */
  private static getAgeGroup(age: number): string {
    if (age < 25) return '18-24';
    if (age < 30) return '25-29';
    if (age < 35) return '30-34';
    if (age < 40) return '35-39';
    if (age < 45) return '40-44';
    if (age < 50) return '45-49';
    if (age < 55) return '50-54';
    if (age < 60) return '55-59';
    if (age < 65) return '60-64';
    if (age < 70) return '65-69';
    if (age < 75) return '70-74';
    return '75+';
  }

  /**
   * Get user's comprehensive workout context for the AI
   */
  private static async getUserWorkoutContext(user: User): Promise<UserWorkoutContext> {
    try {
      console.log('🔍 Gathering comprehensive Ironman training data for AI...');
      
      // Get ALL workout data using the comprehensive service
      const comprehensiveData = await ComprehensiveWorkoutDataService.getComprehensiveWorkoutData(user);
      
      console.log('✅ Comprehensive Ironman data gathered successfully');
      console.log(`📊 Data summary: ${comprehensiveData.totalWorkouts} total workouts, ${comprehensiveData.ironmanMetrics.swimSessions} swims, ${comprehensiveData.ironmanMetrics.bikeSessions} rides, ${comprehensiveData.ironmanMetrics.runSessions} runs`);
      
      return {
        comprehensiveData
      };
      
    } catch (error) {
      console.error('Error getting comprehensive workout context:', error);
      throw error;
    }
  }

  /**
   * Send message to OpenAI and get response
   */
  static async sendMessage(
    message: string,
    user: User,
    sessionId?: string,
    workoutContext?: ChatMessage['workoutContext']
  ): Promise<ChatMessage> {
    try {
      // Get user context
      const userWorkoutContext = await this.getUserWorkoutContext(user);
      
      // Get or create chat session
      let session = sessionId ? await this.getChatSession(sessionId) : null;
      if (!session) {
        session = await this.createChatSession(user.uid);
      }

      // Create user message
      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        content: message,
        timestamp: new Date(),
        workoutContext
      };

      // Add user message to session
      session.messages.push(userMessage);

      // Prepare messages for OpenAI API
      const systemPrompt = this.generateSystemPrompt(userWorkoutContext);
      const apiMessages = [
        { role: 'system', content: systemPrompt },
  { role: 'system', content: 'IMPORTANT: Plain text only. Keep it concise unless user asks for more detail.' },
        ...session.messages.slice(-10).map(msg => ({ // Last 10 messages for context
          role: msg.role,
          content: msg.content
        }))
      ];

      // Call OpenAI API with retry logic
      const response = await this.callOpenAIWithRetry(apiMessages);

      const rawContent = response.choices[0]?.message?.content || 'Sorry, I encountered an error processing your request.';
      
      // Clean any markdown formatting that might have slipped through
  const assistantContent = this.cleanMarkdownText(rawContent);

      // Create assistant message
      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: assistantContent,
        timestamp: new Date()
      };

      // Add assistant message to session
      session.messages.push(assistantMessage);
      session.updatedAt = new Date();

      // Save updated session
      await this.saveChatSession(session);

      return assistantMessage;
    } catch (error) {
      console.error('Error sending message to AI:', error);
      
      // Provide specific error messages based on error type
      let errorMessage = "I'm sorry, I'm having trouble connecting right now. In the meantime, I can still help you with your fitness questions!";
      
      if (error instanceof Error) {
        if (error.message.includes('429')) {
          errorMessage = "I'm currently receiving too many requests. Please wait a moment and try again. Your OpenAI account might need more credits.";
        } else if (error.message.includes('401')) {
          errorMessage = "There's an issue with the API authentication. Please check your OpenAI API key configuration.";
        } else if (error.message.includes('400')) {
          errorMessage = "There was an issue with your request. Please try rephrasing your question.";
        }
      }
      
      // Return fallback message
      const fallbackMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        content: errorMessage,
        timestamp: new Date()
      };

      return fallbackMessage;
    }
  }

  /**
   * Create a new chat session
   */
  static async createChatSession(userId: string): Promise<ChatSession> {
    const session: ChatSession = {
      id: Date.now().toString(),
      userId,
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      title: 'New Chat'
    };

    await this.saveChatSession(session);
    return session;
  }

  /**
   * Get chat session by ID
   */
  static async getChatSession(sessionId: string): Promise<ChatSession | null> {
    try {
      const sessions = await this.getAllChatSessions();
      return sessions.find(s => s.id === sessionId) || null;
    } catch (error) {
      console.error('Error getting chat session:', error);
      return null;
    }
  }

  /**
   * Get all chat sessions for a user
   */
  static async getUserChatSessions(userId: string): Promise<ChatSession[]> {
    try {
      const sessions = await this.getAllChatSessions();
      return sessions
        .filter(s => s.userId === userId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } catch (error) {
      console.error('Error getting user chat sessions:', error);
      return [];
    }
  }

  /**
   * Save chat session to storage
   */
  private static async saveChatSession(session: ChatSession): Promise<void> {
    try {
      const sessions = await this.getAllChatSessions();
      const existingIndex = sessions.findIndex(s => s.id === session.id);
      
      if (existingIndex !== -1) {
        sessions[existingIndex] = session;
      } else {
        sessions.push(session);
      }

      await AsyncStorage.setItem(this.CHAT_STORAGE_KEY, JSON.stringify(sessions));
    } catch (error) {
      console.error('Error saving chat session:', error);
      throw error;
    }
  }

  /**
   * Get all chat sessions from storage
   */
  private static async getAllChatSessions(): Promise<ChatSession[]> {
    try {
      const sessionsJson = await AsyncStorage.getItem(this.CHAT_STORAGE_KEY);
      if (!sessionsJson) return [];
      
      const sessions = JSON.parse(sessionsJson);
      return sessions.map((s: any) => ({
        ...s,
        createdAt: new Date(s.createdAt),
        updatedAt: new Date(s.updatedAt),
        messages: s.messages.map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp)
        }))
      }));
    } catch (error) {
      console.error('Error getting chat sessions:', error);
      return [];
    }
  }

  /**
   * Delete chat session
   */
  static async deleteChatSession(sessionId: string): Promise<void> {
    try {
      const sessions = await this.getAllChatSessions();
      const filteredSessions = sessions.filter(s => s.id !== sessionId);
      await AsyncStorage.setItem(this.CHAT_STORAGE_KEY, JSON.stringify(filteredSessions));
    } catch (error) {
      console.error('Error deleting chat session:', error);
      throw error;
    }
  }

  /**
   * Generate a title for a chat session based on the first few messages
   */
  static async generateChatTitle(sessionId: string): Promise<string> {
    try {
      const session = await this.getChatSession(sessionId);
      if (!session || session.messages.length === 0) return 'New Chat';

      const firstUserMessage = session.messages.find(m => m.role === 'user')?.content;
      if (!firstUserMessage) return 'New Chat';

      // Simple title generation based on keywords
      const content = firstUserMessage.toLowerCase();
      if (content.includes('workout') || content.includes('exercise')) return 'Workout Discussion';
      if (content.includes('diet') || content.includes('nutrition')) return 'Nutrition Chat';
      if (content.includes('program') || content.includes('plan')) return 'Training Plan';
      if (content.includes('progress') || content.includes('improvement')) return 'Progress Review';
      
      // Fallback: use first few words
      const words = firstUserMessage.split(' ').slice(0, 4).join(' ');
      return words.length > 20 ? words.substring(0, 20) + '...' : words;
    } catch (error) {
      console.error('Error generating chat title:', error);
      return 'New Chat';
    }
  }
}
