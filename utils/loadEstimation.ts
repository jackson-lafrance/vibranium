export interface LoadEstimationParams {
  exerciseName: string;
  targetReps?: number;
  userWeightKg?: number;
  experienceLevel?: 'beginner' | 'intermediate' | 'advanced';
  loadCfg?: any;
  exerciseHistory?: Record<string, any>;
}
export function computeEstimatedLoad(params: LoadEstimationParams): string {
  const { exerciseName, targetReps, userWeightKg, experienceLevel, loadCfg, exerciseHistory } = params;
  const name = (exerciseName || '').toLowerCase();
  if (/(push[- ]?up|pull[- ]?up|chin[- ]?up|dip|plank|hollow|sit[- ]?up|crunch|mountain climber|burpee|jumping jack|air squat|bodyweight squat|side plank|bird dog|superman|inchworm|wall sit|leg raise|hanging knee raise)/i.test(name)) return 'BW';
  const bwKg = (userWeightKg && userWeightKg > 0) ? userWeightKg : 75;
  const bwLb = bwKg * 2.20462;
  const expMult = experienceLevel === 'advanced' ? 1.3 : experienceLevel === 'beginner' ? 0.85 : 1.0;
  if (exerciseHistory) {
    const direct = exerciseHistory[exerciseName];
    if (direct && Array.isArray(direct.bestSets) && direct.bestSets.length > 0) {
      const weights = direct.bestSets.map((s: any) => s.weight || 0).filter((w: number) => w > 0);
      if (weights.length > 0) {
        let avg = weights.reduce((a: number, b: number) => a + b, 0) / weights.length;
        if (targetReps) {
          const ref = direct.bestSets[0]?.reps || targetReps;
          const diff = targetReps - ref;
          avg = avg * (1 - 0.02 * diff);
        }
        if (experienceLevel === 'advanced') avg *= 1.05; else if (experienceLevel === 'beginner') avg *= 0.9;
        avg = Math.round(avg / 5) * 5;
        return Math.max(10, avg).toString();
      }
    }
  }
  const tier = experienceLevel === 'advanced' ? 2 : experienceLevel === 'beginner' ? 0 : 1;
  const ref = { squat: 0.6, deadlift: 0.7, bench: 0.5, press: 0.3, row: 0.4, lunge: 0.3 };
  const userScale = (key: keyof typeof ref) => (loadCfg && loadCfg[key] ? (loadCfg[key] / ref[key]) : 1);
  const pctTable = {
    squat: [0.8, 1.0, 1.25].map(v => v * userScale('squat')),
    deadlift: [1.0, 1.3, 1.6].map(v => v * userScale('deadlift')),
    bench: [0.5, 0.75, 0.9].map(v => v * userScale('bench')),
    press: [0.35, 0.5, 0.6].map(v => v * userScale('press')),
    row: [0.5, 0.7, 0.85].map(v => v * userScale('row')),
    lunge: [0.3, 0.4, 0.5].map(v => v * userScale('lunge')),
    hipthrust: [0.9, 1.2, 1.5].map(v => v * userScale('deadlift')),
    curl: [0.25, 0.3, 0.35],
    tricep: [0.2, 0.25, 0.3],
    raise: [0.12, 0.15, 0.18],
    hamcurl: [0.45, 0.55, 0.65],
    legext: [0.4, 0.5, 0.6],
    calf: [0.7, 0.9, 1.1]
  } as const;
  let pct = 0;
  if (/deadlift|rdl|hinge|good morning|trap bar/.test(name)) pct = pctTable.deadlift[tier];
  else if (/front squat/.test(name)) pct = pctTable.squat[tier] * 0.9;
  else if (/squat|leg press/.test(name)) pct = pctTable.squat[tier];
  else if (/incline bench/.test(name)) pct = pctTable.bench[tier] * 0.9;
  else if (/bench|chest press|dumbbell bench/.test(name)) pct = pctTable.bench[tier];
  else if (/press|overhead|shoulder/.test(name)) pct = pctTable.press[tier];
  else if (/row|pull|lat pulldown|pulldown|pull-down|seated row|cable row/.test(name)) pct = pctTable.row[tier];
  else if (/lunge|split squat|step-up/.test(name)) pct = pctTable.lunge[tier];
  else if (/hip thrust|glute bridge/.test(name)) pct = pctTable.hipthrust[tier];
  else if (/curl|bicep|biceps/.test(name)) pct = pctTable.curl[tier];
  else if (/tricep|triceps|extension/.test(name)) pct = pctTable.tricep[tier];
  else if (/lateral raise|raise/.test(name)) pct = pctTable.raise[tier];
  else if (/leg curl|hamstring curl/.test(name)) pct = pctTable.hamcurl[tier];
  else if (/leg extension/.test(name)) pct = pctTable.legext[tier];
  else if (/calf raise/.test(name)) pct = pctTable.calf[tier];
  else return 'BW';
  pct *= expMult;
  let est = bwLb * pct;
  const hardCap = bwLb * 2.8;
  if (est > hardCap) est = hardCap;
  if (targetReps) {
    const diff = targetReps - 8;
    est = est * (1 - 0.015 * diff);
  }
  est = Math.round(est / 5) * 5;
  if (/squat/.test(name)) est = Math.max(est, Math.round((bwLb * 0.7 * userScale('squat')) / 5) * 5);
  if (/deadlift|rdl|hinge|trap bar/.test(name)) est = Math.max(est, Math.round((bwLb * 0.9 * userScale('deadlift')) / 5) * 5);
  return Math.max(15, est).toString();
}
