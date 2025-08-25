import { 
  collection, 
  doc, 
  addDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  arrayUnion,
  arrayRemove,
  setDoc
} from 'firebase/firestore';
import { db } from '../firebase.config';
import { User } from 'firebase/auth';

export interface WorkoutSet {
  id: string;
  reps: string;
  weight: string;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  sets: WorkoutSet[];
  restTime: string;
}

export interface Workout {
  id?: string;
  name: string;
  description: string;
  exercises: WorkoutExercise[];
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  lastCompletedAt?: Date;
}

export interface UserWorkouts {
  workoutIds: string[];
}

export class WorkoutService {
  // Save a workout to Firestore and add its ID to the user's workout list
  static async saveWorkout(
    workout: Omit<Workout, 'id' | 'createdAt' | 'updatedAt'>, 
    user: User
  ): Promise<string> {
    try {
      // Add workout to the workouts collection
      const workoutData = {
        ...workout,
        userId: user.uid,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const docRef = await addDoc(collection(db, 'workouts'), workoutData);
      const workoutId = docRef.id;

      // Add workout ID to user's document
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        // Update existing user document
        await updateDoc(userDocRef, {
          workoutIds: arrayUnion(workoutId)
        });
      } else {
        // Create new user document
        await setDoc(userDocRef, {
          workoutIds: [workoutId],
          email: user.email,
          createdAt: new Date(),
        });
      }

      return workoutId;
    } catch (error) {
      console.error('Error saving workout:', error);
      throw error;
    }
  }

  // Get all workouts for a user
  static async getUserWorkouts(user: User): Promise<Workout[]> {
    try {
      // Get user's workout IDs
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      if (!userDoc.exists()) {
        return [];
      }

      const userData = userDoc.data() as UserWorkouts;
      const workoutIds = userData.workoutIds || [];

      if (workoutIds.length === 0) {
        return [];
      }

      // Get all workouts by querying the workouts collection
      const workoutsQuery = query(
        collection(db, 'workouts'),
        where('userId', '==', user.uid)
      );

      const querySnapshot = await getDocs(workoutsQuery);
      const workouts: Workout[] = [];

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        workouts.push({
          id: doc.id,
          name: data.name,
          description: data.description,
          exercises: data.exercises,
          userId: data.userId,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          lastCompletedAt: data.lastCompletedAt?.toDate() || undefined,
        });
      });

      // Sort by creation date (newest first)
      return workouts.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    } catch (error) {
      console.error('Error getting user workouts:', error);
      throw error;
    }
  }

  // Update an existing workout
  static async updateWorkout(workoutId: string, updates: Partial<Workout>): Promise<void> {
    try {
      const workoutRef = doc(db, 'workouts', workoutId);
      
      // Filter out undefined values to avoid Firebase errors
      const cleanUpdates = Object.fromEntries(
        Object.entries({
          ...updates,
          updatedAt: new Date(),
        }).filter(([_, value]) => value !== undefined)
      );
      
      await updateDoc(workoutRef, cleanUpdates);
    } catch (error) {
      console.error('Error updating workout:', error);
      throw error;
    }
  }

  // Delete a workout and remove from user's list
  static async deleteWorkout(workoutId: string, user: User): Promise<void> {
    try {
      // Delete workout document
      await deleteDoc(doc(db, 'workouts', workoutId));

      // Remove workout ID from user's list
      const userDocRef = doc(db, 'users', user.uid);
      await updateDoc(userDocRef, {
        workoutIds: arrayRemove(workoutId)
      });
    } catch (error) {
      console.error('Error deleting workout:', error);
      throw error;
    }
  }

  // Get a single workout by ID
  static async getWorkout(workoutId: string): Promise<Workout | null> {
    try {
      const workoutDoc = await getDoc(doc(db, 'workouts', workoutId));
      
      if (!workoutDoc.exists()) {
        return null;
      }

      const data = workoutDoc.data();
      return {
        id: workoutDoc.id,
        name: data.name,
        description: data.description,
        exercises: data.exercises,
        userId: data.userId,
        createdAt: data.createdAt?.toDate() || new Date(),
        updatedAt: data.updatedAt?.toDate() || new Date(),
        lastCompletedAt: data.lastCompletedAt?.toDate() || undefined,
      };
    } catch (error) {
      console.error('Error getting workout:', error);
      throw error;
    }
  }

  // Mark a workout as completed
  static async markWorkoutCompleted(workoutId: string): Promise<void> {
    try {
      const workoutRef = doc(db, 'workouts', workoutId);
      await updateDoc(workoutRef, {
        lastCompletedAt: new Date(),
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error('Error marking workout as completed:', error);
      throw error;
    }
  }
}
