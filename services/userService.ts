import { 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  serverTimestamp,
  Timestamp 
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db } from '../firebase.config';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  photoURL?: string;
  // Friends functionality
  friends?: string[];
  // Physical attributes for calorie calculation
  heightCm?: number;
  weightKg?: number;
  age?: number;
  gender?: 'male' | 'female' | 'other';
  // Training experience level (required for workout load estimation)
  experienceLevel?: 'beginner' | 'intermediate' | 'advanced';
  // User-adjustable base load percentages (fraction of bodyweight) for AI weight estimation
  loadPercentageConfig?: {
    squat?: number; // default 0.6
    deadlift?: number; // default 0.7
    bench?: number; // default 0.5
    press?: number; // default 0.3
    row?: number; // default 0.4
    lunge?: number; // default 0.3
    updatedAt?: number; // epoch ms
  };
  // Strava integration
  stravaTokens?: {
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
    athleteId: string;
  };
  stravaAthleteProfile?: {
    id: number;
    firstname: string;
    lastname: string;
    profile: string;
    city?: string;
    state?: string;
    country?: string;
  };
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLogin: Timestamp;
  isActive: boolean;
}

export const userService = {
  // Create user profile in Firestore
  async createUserProfile(user: User, additionalData?: Partial<UserProfile>): Promise<void> {
    const userRef = doc(db, 'users', user.uid);
    
    const userData: Partial<UserProfile> = {
      uid: user.uid,
      email: user.email!,
      displayName: user.displayName || '',
      createdAt: serverTimestamp() as Timestamp,
      updatedAt: serverTimestamp() as Timestamp,
      lastLogin: serverTimestamp() as Timestamp,
      isActive: true,
      ...additionalData
    };

    await setDoc(userRef, userData);
  },

  // Get user profile from Firestore
  async getUserProfile(uid: string): Promise<UserProfile | null> {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    
    if (userSnap.exists()) {
      return userSnap.data() as UserProfile;
    }
    return null;
  },

  // Update user profile
  async updateUserProfile(uid: string, updates: Partial<UserProfile>): Promise<void> {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
  },

  // Update last login time
  async updateLastLogin(uid: string): Promise<void> {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      lastLogin: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  },

  // Check if user profile exists
  async userProfileExists(uid: string): Promise<boolean> {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    return userSnap.exists();
  },

  // Store Strava tokens in user profile
  async updateStravaTokens(uid: string, tokens: {
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
    athleteId: string;
  }): Promise<void> {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      stravaTokens: tokens,
      updatedAt: serverTimestamp()
    });
  },

  // Store Strava athlete profile
  async updateStravaProfile(uid: string, athleteProfile: any): Promise<void> {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      stravaAthleteProfile: athleteProfile,
      updatedAt: serverTimestamp()
    });
  },

  // Remove Strava data from user profile
  async removeStravaData(uid: string): Promise<void> {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      stravaTokens: null,
      stravaAthleteProfile: null,
      updatedAt: serverTimestamp()
    });
  }
};
