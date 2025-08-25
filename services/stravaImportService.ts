import { User } from 'firebase/auth';
import { StravaService, StravaApiActivity } from './stravaService';
import { WorkoutSessionService, WorkoutSession } from './workoutSessionService';
import AsyncStorage from '@react-native-async-storage/async-storage';

export class StravaImportService {
  private static readonly LAST_SYNC_KEY = 'strava_last_sync';

  // Import recent Strava activities
  static async importRecentActivities(user: User): Promise<number> {
    try {
      const activities = await StravaService.getRecentActivities();
      return await this.processAndSaveActivities(activities, user);
    } catch (error) {
      console.error('Error importing recent Strava activities:', error);
      throw error;
    }
  }

  // Import activities since last sync or since a specific date
  static async syncActivities(user: User, sinceDate?: Date): Promise<number> {
    try {
      let since = sinceDate;
      
      if (!since) {
        // Get last sync date from storage
        const lastSyncStr = await AsyncStorage.getItem(`${this.LAST_SYNC_KEY}_${user.uid}`);
        since = lastSyncStr ? new Date(lastSyncStr) : new Date(Date.now() - (90 * 24 * 60 * 60 * 1000)); // Default to 90 days ago
      }

      const activities = await StravaService.getActivitiesSince(since);
      const importedCount = await this.processAndSaveActivities(activities, user);

      // Update last sync timestamp
      await AsyncStorage.setItem(`${this.LAST_SYNC_KEY}_${user.uid}`, new Date().toISOString());

      return importedCount;
    } catch (error) {
      console.error('Error syncing Strava activities:', error);
      throw error;
    }
  }

  // Process activities and save them as workout sessions
  private static async processAndSaveActivities(
    activities: StravaApiActivity[],
    user: User
  ): Promise<number> {
    let importedCount = 0;

    for (const activity of activities) {
      try {
        // Check if we've already imported this activity
        const existingSession = await this.findExistingStravaSession(activity.id, user);
        if (existingSession) {
          continue; // Skip if already imported
        }

        // Convert Strava activity to our workout session format
        const stravaSession = this.convertStravaActivityToSession(activity, user);
        
        // Save using the regular workout session service
        await WorkoutSessionService.saveWorkoutSession(stravaSession, user);
        importedCount++;
      } catch (error) {
        console.error(`Error processing Strava activity ${activity.id}:`, error);
        // Continue with other activities even if one fails
      }
    }

    return importedCount;
  }

  // Convert Strava API activity to our session format
  private static convertStravaActivityToSession(
    activity: StravaApiActivity,
    user: User
  ): WorkoutSession {
    // Calculate estimated calories (rough estimation)
    const calories = this.estimateCalories(activity);

    // Create base session object
    const session: WorkoutSession = {
      userId: user.uid,
      workoutName: activity.name,
      workoutType: 'cardio',
      activityType: this.normalizeActivityType(activity.type, activity.sport_type),
      exercises: [], // No exercises for cardio activities
      duration: activity.elapsed_time,
      totalSets: 0,
      completedSets: 0,
      completedAt: new Date(activity.start_date_local),
      // Strava-specific fields (only include if they exist)
      stravaActivityId: activity.id,
      calories,
      imported: true,
      importedAt: new Date(),
      notes: `Imported from Strava: ${JSON.stringify({
        type: activity.type,
        sport_type: activity.sport_type,
        achievement_count: activity.achievement_count,
        kudos_count: activity.kudos_count
      })}`,
      // Only include workoutDescription if it has a value
      ...(activity.description && activity.description.trim() && { workoutDescription: activity.description.trim() }),
    };

    // Only add optional fields if they have valid values (not undefined/null)
    if (activity.distance !== undefined && activity.distance !== null) {
      session.distance = activity.distance;
    }
    if (activity.average_speed !== undefined && activity.average_speed !== null) {
      session.averageSpeed = activity.average_speed;
    }
    if (activity.max_speed !== undefined && activity.max_speed !== null) {
      session.maxSpeed = activity.max_speed;
    }
    if (activity.total_elevation_gain !== undefined && activity.total_elevation_gain !== null) {
      session.elevationGain = activity.total_elevation_gain;
    }
    if (activity.average_heartrate !== undefined && activity.average_heartrate !== null) {
      session.averageHeartrate = activity.average_heartrate;
    }
    if (activity.max_heartrate !== undefined && activity.max_heartrate !== null) {
      session.maxHeartrate = activity.max_heartrate;
    }

    return session;
  }

  // Normalize activity type to our supported types
  private static normalizeActivityType(type: string, sportType: string): 'Run' | 'Ride' | 'Swim' {
    const normalizedType = type.toLowerCase();
    const normalizedSportType = sportType?.toLowerCase() || '';

    if (normalizedType === 'swim' || normalizedSportType.includes('swim')) {
      return 'Swim';
    }
    if (normalizedType === 'ride' || normalizedSportType.includes('cycling') || normalizedSportType.includes('bike')) {
      return 'Ride';
    }
    // Default to Run for running, walking, etc.
    return 'Run';
  }

  // Rough calorie estimation based on activity type and duration
  private static estimateCalories(activity: StravaApiActivity): number {
    const durationHours = activity.elapsed_time / 3600;
    
    // Base metabolic rates per hour by activity type (rough estimates)
    let caloriesPerHour = 400; // Default
    
    const activityType = this.normalizeActivityType(activity.type, activity.sport_type);
    switch (activityType) {
      case 'Run':
        caloriesPerHour = 600; // Running burns more calories
        break;
      case 'Ride':
        caloriesPerHour = 500; // Cycling
        break;
      case 'Swim':
        caloriesPerHour = 650; // Swimming is very energy intensive
        break;
    }

    // Adjust for distance/intensity if available
    if (activity.distance > 0 && activity.elapsed_time > 0) {
      const avgSpeedKmh = (activity.distance / 1000) / (activity.elapsed_time / 3600);
      
      // Higher speeds generally mean more calories (rough approximation)
      if (activityType === 'Run' && avgSpeedKmh > 12) {
        caloriesPerHour *= 1.3; // Fast running
      } else if (activityType === 'Ride' && avgSpeedKmh > 25) {
        caloriesPerHour *= 1.2; // Fast cycling
      }
    }

    return Math.round(caloriesPerHour * durationHours);
  }

  // Check if a Strava activity has already been imported
  private static async findExistingStravaSession(
    stravaActivityId: number,
    user: User
  ): Promise<WorkoutSession | null> {
    try {
      const sessions = await WorkoutSessionService.getUserWorkoutSessions(user, 1000); // Get a large number to check
      
      return sessions.find(session => 
        session.stravaActivityId === stravaActivityId
      ) || null;
    } catch (error) {
      console.error('Error finding existing Strava session:', error);
      return null;
    }
  }

  // Clear all existing Strava activities and re-import fresh
  static async clearAndReimportActivities(user: User): Promise<number> {
    try {
      console.log('Clearing existing Strava activities...');
      const deletedCount = await WorkoutSessionService.deleteStravaActivities(user);
      console.log(`Deleted ${deletedCount} existing Strava activities`);

      console.log('Clearing sync history...');
      await this.clearSyncHistory(user);

      console.log('Re-importing activities from Strava...');
      // Import activities from the last 90 days
      const sinceDate = new Date(Date.now() - (90 * 24 * 60 * 60 * 1000));
      const importedCount = await this.syncActivities(user, sinceDate);
      
      console.log(`Successfully re-imported ${importedCount} activities`);
      return importedCount;
    } catch (error) {
      console.error('Error in clearAndReimportActivities:', error);
      throw error;
    }
  }

  // Get last sync date for a user
  static async getLastSyncDate(user: User): Promise<Date | null> {
    try {
      const lastSyncStr = await AsyncStorage.getItem(`${this.LAST_SYNC_KEY}_${user.uid}`);
      return lastSyncStr ? new Date(lastSyncStr) : null;
    } catch (error) {
      console.error('Error getting last sync date:', error);
      return null;
    }
  }

  // Clear sync history (useful for re-importing)
  static async clearSyncHistory(user: User): Promise<void> {
    try {
      await AsyncStorage.removeItem(`${this.LAST_SYNC_KEY}_${user.uid}`);
    } catch (error) {
      console.error('Error clearing sync history:', error);
    }
  }
}
