import { User } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../firebase.config';
import { WorkoutSessionService } from './workoutSessionService';
import { toDate } from '../utils/firestoreMapping';

export interface StreakData {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastWorkoutDate: Date | null;
  streakStartDate: Date | null;
  updatedAt: Date;
}

export class StreakService {
  private static readonly COLLECTION_NAME = 'streaks';
  private static readonly MAX_DAYS_BETWEEN_WORKOUTS = 2; // 2 days max gap

  // Get user's current streak data
  static async getStreakData(user: User): Promise<StreakData> {
    try {
      const streakRef = doc(db, this.COLLECTION_NAME, user.uid);
      const streakDoc = await getDoc(streakRef);

      if (streakDoc.exists()) {
        const data = streakDoc.data();
        return {
          userId: data.userId,
          currentStreak: data.currentStreak || 0,
          longestStreak: data.longestStreak || 0,
            // Use shared toDate helper for safety (handles native Date, Timestamp, undefined)
          lastWorkoutDate: data.lastWorkoutDate ? toDate(data.lastWorkoutDate) : null,
          streakStartDate: data.streakStartDate ? toDate(data.streakStartDate) : null,
          updatedAt: data.updatedAt ? toDate(data.updatedAt) : new Date(),
        };
      } else {
        // Initialize streak data for new user
        const initialData: StreakData = {
          userId: user.uid,
          currentStreak: 0,
          longestStreak: 0,
          lastWorkoutDate: null,
          streakStartDate: null,
          updatedAt: new Date(),
        };
        
        await setDoc(streakRef, {
          ...initialData,
          lastWorkoutDate: null,
          streakStartDate: null,
        });
        
        return initialData;
      }
    } catch (error) {
      console.error('Error getting streak data:', error);
      throw error;
    }
  }

  // Update streak when a workout is completed
  static async updateStreakOnWorkout(user: User, workoutDate: Date): Promise<StreakData> {
    try {
      const currentStreak = await this.getStreakData(user);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const workoutDay = new Date(workoutDate);
      workoutDay.setHours(0, 0, 0, 0);

      let newStreakData: StreakData;

      if (!currentStreak.lastWorkoutDate) {
        // First workout ever
        newStreakData = {
          ...currentStreak,
          currentStreak: 1,
          longestStreak: Math.max(1, currentStreak.longestStreak),
          lastWorkoutDate: workoutDate,
          streakStartDate: workoutDate,
          updatedAt: new Date(),
        };
      } else {
        const lastWorkoutDay = new Date(currentStreak.lastWorkoutDate);
        lastWorkoutDay.setHours(0, 0, 0, 0);
        
        const daysDifference = Math.floor((workoutDay.getTime() - lastWorkoutDay.getTime()) / (1000 * 60 * 60 * 24));

        if (daysDifference === 0) {
          // Same day workout, no change to streak
          return currentStreak;
        } else if (daysDifference <= this.MAX_DAYS_BETWEEN_WORKOUTS) {
          // Continue streak
          newStreakData = {
            ...currentStreak,
            currentStreak: currentStreak.currentStreak + 1,
            longestStreak: Math.max(currentStreak.currentStreak + 1, currentStreak.longestStreak),
            lastWorkoutDate: workoutDate,
            updatedAt: new Date(),
          };
        } else {
          // Streak broken, start new streak
          newStreakData = {
            ...currentStreak,
            currentStreak: 1,
            longestStreak: Math.max(1, currentStreak.longestStreak),
            lastWorkoutDate: workoutDate,
            streakStartDate: workoutDate,
            updatedAt: new Date(),
          };
        }
      }

      // Save to Firestore
      const streakRef = doc(db, this.COLLECTION_NAME, user.uid);
      await updateDoc(streakRef, {
        currentStreak: newStreakData.currentStreak,
        longestStreak: newStreakData.longestStreak,
        lastWorkoutDate: newStreakData.lastWorkoutDate,
        streakStartDate: newStreakData.streakStartDate,
        updatedAt: newStreakData.updatedAt,
      });

      return newStreakData;
    } catch (error) {
      console.error('Error updating streak:', error);
      throw error;
    }
  }

  // Check if current streak is still valid (called on app startup)
  static async validateCurrentStreak(user: User): Promise<StreakData> {
    try {
      const streakData = await this.getStreakData(user);
      
      if (!streakData.lastWorkoutDate || streakData.currentStreak === 0) {
        return streakData;
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const lastWorkoutDay = new Date(streakData.lastWorkoutDate);
      lastWorkoutDay.setHours(0, 0, 0, 0);
      
      const daysSinceLastWorkout = Math.floor((today.getTime() - lastWorkoutDay.getTime()) / (1000 * 60 * 60 * 24));

      if (daysSinceLastWorkout > this.MAX_DAYS_BETWEEN_WORKOUTS) {
        // Streak is broken
        const updatedData: StreakData = {
          ...streakData,
          currentStreak: 0,
          streakStartDate: null,
          updatedAt: new Date(),
        };

        const streakRef = doc(db, this.COLLECTION_NAME, user.uid);
        await updateDoc(streakRef, {
          currentStreak: 0,
          streakStartDate: null,
          updatedAt: new Date(),
        });

        return updatedData;
      }

      return streakData;
    } catch (error) {
      console.error('Error validating streak:', error);
      throw error;
    }
  }

  // Recalculate streak from all workout history (useful for data migration)
  static async recalculateStreakFromHistory(user: User): Promise<StreakData> {
    try {
      // Get all workouts ordered by date
      const workouts = await WorkoutSessionService.getUserWorkoutSessions(user);
      workouts.sort((a, b) => a.completedAt.getTime() - b.completedAt.getTime());

      if (workouts.length === 0) {
        return await this.getStreakData(user);
      }

      let currentStreak = 0;
      let longestStreak = 0;
      let currentStreakStart: Date | null = null;
      let lastWorkoutDate: Date | null = null;

      // Group workouts by day
      const workoutDays = new Set<string>();
      workouts.forEach(workout => {
        const day = new Date(workout.completedAt);
        day.setHours(0, 0, 0, 0);
        workoutDays.add(day.toISOString());
      });

      const sortedDays = Array.from(workoutDays).sort();

      // Calculate streak
      let tempStreak = 0;
      let tempStreakStart: Date | null = null;

      for (let i = 0; i < sortedDays.length; i++) {
        const currentDay = new Date(sortedDays[i]);
        
        if (i === 0) {
          tempStreak = 1;
          tempStreakStart = currentDay;
        } else {
          const previousDay = new Date(sortedDays[i - 1]);
          const daysDifference = Math.floor((currentDay.getTime() - previousDay.getTime()) / (1000 * 60 * 60 * 24));

          if (daysDifference <= this.MAX_DAYS_BETWEEN_WORKOUTS) {
            tempStreak++;
          } else {
            longestStreak = Math.max(longestStreak, tempStreak);
            tempStreak = 1;
            tempStreakStart = currentDay;
          }
        }

        // Check if this is current streak (extends to today or recent)
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const daysSinceWorkout = Math.floor((today.getTime() - currentDay.getTime()) / (1000 * 60 * 60 * 24));

        if (daysSinceWorkout <= this.MAX_DAYS_BETWEEN_WORKOUTS) {
          currentStreak = tempStreak;
          currentStreakStart = tempStreakStart;
          lastWorkoutDate = currentDay;
        }
      }

      longestStreak = Math.max(longestStreak, tempStreak);

      // Save the recalculated data
      const newStreakData: StreakData = {
        userId: user.uid,
        currentStreak,
        longestStreak,
        lastWorkoutDate,
        streakStartDate: currentStreakStart,
        updatedAt: new Date(),
      };

      const streakRef = doc(db, this.COLLECTION_NAME, user.uid);
      await setDoc(streakRef, {
        ...newStreakData,
        lastWorkoutDate: lastWorkoutDate,
        streakStartDate: currentStreakStart,
      });

      return newStreakData;
    } catch (error) {
      console.error('Error recalculating streak:', error);
      throw error;
    }
  }
}
