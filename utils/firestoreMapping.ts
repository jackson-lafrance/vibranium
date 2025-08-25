export const toDate = (v: any): Date => (v && typeof v === 'object' && typeof v.toDate === 'function') ? v.toDate() : (v instanceof Date ? v : new Date(v || Date.now()));
export function mapWorkoutDoc(id: string, data: any) {
  return {
    id,
    name: data.name,
    description: data.description,
    exercises: data.exercises,
    userId: data.userId,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    lastCompletedAt: data.lastCompletedAt ? toDate(data.lastCompletedAt) : undefined,
  };
}
export function mapWorkoutSessionDoc(id: string, data: any) {
  return {
    id,
    userId: data.userId,
    workoutId: data.workoutId,
    workoutName: data.workoutName,
    workoutDescription: data.workoutDescription,
    workoutType: data.workoutType || 'strength',
    activityType: data.activityType,
    exercises: data.exercises || [],
    duration: data.duration,
    totalSets: data.totalSets || 0,
    completedSets: data.completedSets || 0,
    completedAt: toDate(data.completedAt),
    notes: data.notes,
    stravaActivityId: data.stravaActivityId,
    distance: data.distance,
    averageSpeed: data.averageSpeed,
    maxSpeed: data.maxSpeed,
    elevationGain: data.elevationGain,
    averageHeartrate: data.averageHeartrate,
    maxHeartrate: data.maxHeartrate,
    calories: data.calories,
    imported: data.imported,
    importedAt: data.importedAt ? toDate(data.importedAt) : undefined,
  };
}
