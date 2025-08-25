// Centralized regex patterns (behavior-preserving extractions)
export const BODYWEIGHT_ONLY_PATTERN_CORE = /(push[- ]?up|pull[- ]?up|chin[- ]?up|dip|plank|hollow|sit[- ]?up|crunch|mountain climber|burpee|jumping jack|air squat|bodyweight squat|side plank|bird dog|superman|inchworm|wall sit)/i;
export const BODYWEIGHT_ONLY_PATTERN_ENRICH = /(push[- ]?up|pull[- ]?up|chin[- ]?up|dip|plank|hollow|sit[- ]?up|crunch|mountain climber|burpee|jumping jack|air squat|bodyweight squat|side plank|bird dog|superman|inchworm|wall sit|leg raise|hanging knee raise)/i;
export const BODYWEIGHT_ONLY_PATTERN_FINAL = /(push[- ]?up|pull[- ]?up|chin[- ]?up|dip|plank|hollow|sit[- ]?up|crunch|mountain climber|burpee|jumping jack|air squat|bodyweight squat|side plank|bird dog|superman|inchworm|wall sit|leg raise|hanging knee raise|hang board)/i;
export const BANNED_CARDIO_PATTERN = /(run|jog|bike|cycle|ride|swim|row|rowing|elliptical|treadmill|peloton|spin)/i;
export const SCHEME_LIKE_PATTERN = /(\b\d+\s*sets?\b|^sets?\b|^\d+\s*x\s*\d+)|sets? of/i;
export const WEIGHTED_MOVEMENT_PATTERN = /(squat|deadlift|bench|press|row|rdl|hip thrust|glute bridge|leg press|pulldown|curl|extension|fly)/i;
