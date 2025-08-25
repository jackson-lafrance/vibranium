import { 
  collection, 
  doc, 
  addDoc, 
  getDocs,
  getDoc,
  updateDoc,
  deleteDoc,
  query, 
  where,
  orderBy,
  limit
} from 'firebase/firestore';
import { db } from '../firebase.config';
import { User } from 'firebase/auth';

export interface CompletedSet {
  exerciseName: string;
  reps: string;
  weight: string;
  completed: boolean;
}

export interface CompletedExercise {
  name: string;
  sets: CompletedSet[];
  completedSets: number;
  totalSets: number;
}

export interface WorkoutSession {
  id?: string;
  userId: string;
  workoutId?: string; // Optional - might be null for empty workouts
  workoutName: string;
  workoutDescription?: string;
  workoutType: 'strength' | 'cardio'; // Support both strength and cardio
  activityType?: 'Run' | 'Ride' | 'Swim'; // For cardio activities from Strava
  exercises: CompletedExercise[];
  duration: number; // in seconds
  totalSets: number;
  completedSets: number;
  completedAt: Date;
  notes?: string;
  // Strava-specific fields (optional)
  stravaActivityId?: number;
  distance?: number; // in meters
  averageSpeed?: number;
  maxSpeed?: number;
  elevationGain?: number;
  averageHeartrate?: number;
  maxHeartrate?: number;
  calories?: number;
  imported?: boolean;
  importedAt?: Date;
}

export class WorkoutSessionService {
  // Save a completed workout session (general method)
  static async saveWorkoutSession(
    sessionData: Omit<WorkoutSession, 'id'>,
    user: User
  ): Promise<string> {
    try {
      const session: any = {
        ...sessionData,
        userId: user.uid,
        // Use provided completedAt if available, otherwise use current time
        completedAt: sessionData.completedAt || new Date(),
      };

      // Remove undefined fields to prevent Firestore errors
      Object.keys(session).forEach(key => {
        if (session[key] === undefined) {
          delete session[key];
        }
      });

      const docRef = await addDoc(collection(db, 'workoutSessions'), session);
      
      return docRef.id;
    } catch (error) {
      console.error('Error saving workout session:', error);
      throw error;
    }
  }

  // Get workout sessions for a user
  static async getUserWorkoutSessions(
    user: User, 
    limitCount: number = 50
  ): Promise<WorkoutSession[]> {
    try {
      // Temporarily remove orderBy until Firestore index is created
      const sessionsQuery = query(
        collection(db, 'workoutSessions'),
        where('userId', '==', user.uid),
        limit(limitCount)
      );

      const querySnapshot = await getDocs(sessionsQuery);
      const sessions: WorkoutSession[] = [];

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        sessions.push({
          id: doc.id,
          userId: data.userId,
          workoutId: data.workoutId,
          workoutName: data.workoutName,
          workoutDescription: data.workoutDescription,
          workoutType: data.workoutType || 'strength', // Support both strength and cardio
          activityType: data.activityType,
          exercises: data.exercises || [],
          duration: data.duration,
          totalSets: data.totalSets || 0,
          completedSets: data.completedSets || 0,
          completedAt: data.completedAt?.toDate() || new Date(),
          notes: data.notes,
          // Strava-specific fields
          stravaActivityId: data.stravaActivityId,
          distance: data.distance,
          averageSpeed: data.averageSpeed,
          maxSpeed: data.maxSpeed,
          elevationGain: data.elevationGain,
          averageHeartrate: data.averageHeartrate,
          maxHeartrate: data.maxHeartrate,
          calories: data.calories,
          imported: data.imported,
          importedAt: data.importedAt?.toDate(),
        });
      });

      // Sort by completedAt in JavaScript since we can't use orderBy yet
      sessions.sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());

      return sessions;
    } catch (error) {
      console.error('Error getting user workout sessions:', error);
      throw error;
    }
  }

  // Get recent workout sessions for dashboard (limited)
  static async getRecentWorkoutSessions(
    user: User, 
    limitCount: number = 10
  ): Promise<WorkoutSession[]> {
    return this.getUserWorkoutSessions(user, limitCount);
  }

  // Get a specific workout session by ID
  static async getWorkoutSession(
    sessionId: string,
    user: User
  ): Promise<WorkoutSession | null> {
    try {
      const sessionDoc = await getDoc(doc(db, 'workoutSessions', sessionId));
      
      if (!sessionDoc.exists()) {
        return null;
      }
      
      const data = sessionDoc.data();
      
      // Verify the session belongs to the current user
      if (data.userId !== user.uid) {
        throw new Error('Unauthorized access to workout session');
      }
      
      return {
        id: sessionDoc.id,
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
        completedAt: data.completedAt?.toDate() || new Date(),
        notes: data.notes,
        // Strava-specific fields
        stravaActivityId: data.stravaActivityId,
        distance: data.distance,
        averageSpeed: data.averageSpeed,
        maxSpeed: data.maxSpeed,
        elevationGain: data.elevationGain,
        averageHeartrate: data.averageHeartrate,
        maxHeartrate: data.maxHeartrate,
        calories: data.calories,
        imported: data.imported,
        importedAt: data.importedAt?.toDate(),
      };
    } catch (error) {
      console.error('Error getting workout session:', error);
      throw error;
    }
  }

  // Get workout statistics
  static async getWorkoutStats(user: User): Promise<{
    totalWorkouts: number;
    totalSets: number;
    totalDuration: number; // in seconds
    averageDuration: number; // in seconds
  }> {
    try {
      const sessions = await this.getUserWorkoutSessions(user, 1000); // Get more for stats
      
      const totalWorkouts = sessions.length;
      const totalSets = sessions.reduce((sum, session) => sum + session.completedSets, 0);
      const totalDuration = sessions.reduce((sum, session) => sum + session.duration, 0);
      const averageDuration = totalWorkouts > 0 ? totalDuration / totalWorkouts : 0;

      return {
        totalWorkouts,
        totalSets,
        totalDuration,
        averageDuration,
      };
    } catch (error) {
      console.error('Error getting workout stats:', error);
      throw error;
    }
  }

  // Delete all Strava-imported activities for a user
  static async deleteStravaActivities(user: User): Promise<number> {
    try {
      // Query for all workout sessions that were imported from Strava
      const stravaQuery = query(
        collection(db, 'workoutSessions'),
        where('userId', '==', user.uid),
        where('imported', '==', true)
      );

      const querySnapshot = await getDocs(stravaQuery);
      let deletedCount = 0;

      // Delete each Strava activity
      for (const docSnapshot of querySnapshot.docs) {
        await deleteDoc(doc(db, 'workoutSessions', docSnapshot.id));
        deletedCount++;
      }

      console.log(`Deleted ${deletedCount} Strava activities for user ${user.uid}`);
      return deletedCount;
    } catch (error) {
      console.error('Error deleting Strava activities:', error);
      throw error;
    }
  }

  // Update a workout session
  static async updateWorkoutSession(
    sessionId: string,
    updates: Partial<Omit<WorkoutSession, 'id' | 'userId'>>
  ): Promise<void> {
    try {
      const sessionRef = doc(db, 'workoutSessions', sessionId);
      await updateDoc(sessionRef, {
        ...updates,
        // Update the timestamp to reflect the edit
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error('Error updating workout session:', error);
      throw error;
    }
  }

  // Delete a workout session
  static async deleteWorkoutSession(sessionId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'workoutSessions', sessionId));
    } catch (error) {
      console.error('Error deleting workout session:', error);
      throw error;
    }
  }

  // Get weekly workout statistics
  static async getWeeklyStats(user: User): Promise<{
    totalMinutes: number;
    totalKmCardio: number;
    totalSets: number;
  }> {
    try {
      // Get start of current week (Monday)
      const now = new Date();
      const currentDay = now.getDay();
      const daysFromMonday = currentDay === 0 ? 6 : currentDay - 1; // Sunday = 0, so 6 days from Monday
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - daysFromMonday);
      startOfWeek.setHours(0, 0, 0, 0);

      // Get all sessions for the user
      const allSessions = await this.getUserWorkoutSessions(user, 1000);
      
      // Filter sessions for current week
      const weekSessions = allSessions.filter(session => 
        session.completedAt >= startOfWeek
      );

      // Calculate weekly stats
      let totalMinutes = 0;
      let totalKmCardio = 0;
      let totalSets = 0;

      weekSessions.forEach(session => {
        // Add duration in minutes
        totalMinutes += Math.round(session.duration / 60);
        
        // Add sets (for strength workouts)
        totalSets += session.completedSets || 0;
        
        // Add distance for cardio workouts
        if (session.workoutType === 'cardio' && session.distance) {
          totalKmCardio += session.distance / 1000; // Convert meters to km
        }
      });

      return {
        totalMinutes,
        totalKmCardio: Math.round(totalKmCardio * 100) / 100, // Round to 2 decimal places
        totalSets,
      };
    } catch (error) {
      console.error('Error getting weekly stats:', error);
      throw error;
    }
  }
}
