// Utility to heuristically parse a strength workout from plain text AI responses
// Returns normalized workout template or null if not confidently detected
import { WorkoutExercise } from './workoutService';

export interface ParsedWorkoutTemplate {
  name: string;
  description: string;
  exercises: WorkoutExercise[];
}

export function parseWorkoutFromText(text: string): ParsedWorkoutTemplate | null {
  if (!text || text.length < 20) return null;
  const lines = text.split(/\n+/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 4) return null;

  // Identify workout name
  let name = 'AI Workout';
  let description = '';
  const titleLine = lines.find(l => /^(workout|session|title)[:\-]/i.test(l));
  if (titleLine) {
    name = titleLine.replace(/^(workout|session|title)[:\-]\s*/i, '').slice(0, 40).trim() || name;
  } else if (/day$/i.test(lines[0]) || lines[0].split(' ').length <= 6) {
    name = lines[0].slice(0, 40);
  }

  // Collect exercise candidate lines (numbered or bullets)
  const exerciseLines: string[] = [];
  lines.forEach(l => {
    if (/^rest/i.test(l)) return; // skip standalone rest lines
    if (/rest for \d+/i.test(l)) return; // skip descriptive rest line
    if (/^[-*]?\s*rest\b/i.test(l)) return;
    if (/^(\d+\.|[-*])\s+/.test(l)) {
      exerciseLines.push(l);
    }
  });
  if (exerciseLines.length < 3) return null; // not enough structure

  const exercises: WorkoutExercise[] = [];
  exerciseLines.forEach((raw, idx) => {
    const withoutNum = raw.replace(/^(\d+\.|[-*])\s+/, '').trim();
    // Split off notes after ' - ' or ':'
    let namePart = withoutNum;
    if (withoutNum.includes(' - ')) namePart = withoutNum.split(' - ')[0];
    else if (withoutNum.includes(':')) namePart = withoutNum.split(':')[0];

    namePart = namePart.replace(/\(.*?\)/g, '').trim();
    if (!namePart) return;
    // Skip scheme-only lines like "4 sets of 6-10 reps"
    if (/^\d+\s*sets?\b/i.test(namePart) || /sets? of/i.test(namePart)) return;

    // Parse set scheme e.g. 3x10, 4 x 8, 3 sets of 12, 5 sets x 5
  // Clean trailing word 'reps'
  const cleaned = withoutNum.replace(/\breps?\b/gi, '').trim();
  const schemeMatch = cleaned.match(/(\d+)\s*(?:sets?\s*(?:x|of)?|x|×)\s*(\d+)/i);
    let setsCount = 3; let reps = '10';
    if (schemeMatch) {
      setsCount = Math.min(8, Math.max(1, parseInt(schemeMatch[1], 10)));
      reps = schemeMatch[2];
    }

    // Weight detection: look for @ number or number + kg/lb(s)
    let weight = 'BW';
    const atMatch = withoutNum.match(/@\s*(\d{1,3})/);
    if (atMatch) weight = atMatch[1];
    else {
      const weightMatch = withoutNum.match(/(\d{1,3})\s*(kg|lb|lbs)/i);
      if (weightMatch) weight = weightMatch[1];
    }
    if (/bodyweight|bw/i.test(withoutNum)) weight = 'BW';

  const restMatch = withoutNum.match(/rest\s*(\d{1,3})/i);
    const restTime = restMatch ? restMatch[1] : '60';

    const sets = Array.from({ length: setsCount }).map((_, sIdx) => ({
      id: `${Date.now()}_${idx}_${sIdx}`,
      reps,
      weight,
    }));

    exercises.push({
      id: `${Date.now()}_${idx}`,
      name: namePart.slice(0, 60),
      restTime,
      sets,
    });
  });

  const strengthExercises = exercises.filter(e => !/(run|jog|bike|cycle|ride|swim|elliptical|treadmill|peloton|spin)/i.test(e.name));
  if (strengthExercises.length < 3) return null;

  // Basic description from remaining text
  const afterTitle = lines.slice(1).join(' ');
  const sentenceMatch = afterTitle.match(/[^.!?]{10,160}[.!?]/);
  if (sentenceMatch) description = sentenceMatch[0].trim();

  let finalName = name;
  if(!finalName || /^ai workout$/i.test(finalName)){
    const ex = strengthExercises.slice(0,10);
    const muscles: Record<string, number> = {};
    const push=(k:string)=>{ muscles[k]=(muscles[k]||0)+1; };
    const muscleMap: Array<[RegExp,string]> = [
      [/squat|lunge|leg press|leg curl|leg extension|calf|hamstring|quad|glute|rdl|deadlift|hip thrust/, 'Lower'],
      [/bench|press|chest|push-up|dip|fly/, 'Chest'],
      [/row|pulldown|pull-up|chin-up|lat|upper back|rear delt/, 'Back'],
      [/overhead press|shoulder press|lateral raise|shoulder|delt/, 'Shoulders'],
      [/bicep|curl/, 'Biceps'],
      [/tricep|extension|pushdown|skullcrusher/, 'Triceps'],
      [/ab|core|plank|crunch|leg raise/, 'Core']
    ];
    ex.forEach(e=>{ const n=(e.name||'').toLowerCase(); for(const [rg,label] of muscleMap){ if(rg.test(n)){ push(label); break; } } });
    const ordered = Object.entries(muscles).sort((a,b)=> b[1]-a[1]).map(e=>e[0]);
    if(ordered.length){ finalName = ordered.slice(0,3).join(' ') + (ordered.length>1? ' Session':' Workout'); }
    else {
      const base = ex.slice(0,3).map(e=> (e.name||'').replace(/\b(barbell|dumbbell|machine|cable|seated|standing|incline|flat|decline)\b/gi,'').trim().split(/\s+/).slice(0,2).join(' '));
      finalName = base.filter(Boolean).join(' / ').slice(0,40) || 'Workout';
    }
  }
  return { name: finalName.slice(0,40), description: description.slice(0, 140), exercises: strengthExercises.slice(0, 10) };
}
