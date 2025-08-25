import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';

// Import AsyncStorage setup to ensure it's configured before Firebase Auth
import '../utils/asyncStorageSetup';
import { auth } from '../firebase.config';
import { userService, UserProfile } from '../services/userService';
import { StravaService } from '../services/stravaService';

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, additionalData?: { firstName?: string; lastName?: string; experienceLevel?: 'beginner' | 'intermediate' | 'advanced' }) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      
      if (user) {
        try {
          // Check if user profile exists in Firestore
          const profile = await userService.getUserProfile(user.uid);
          
          if (profile) {
            // Update last login
            await userService.updateLastLogin(user.uid);
            setUserProfile(profile);
          } else {
            // Create profile if it doesn't exist (for existing Firebase Auth users)
            await userService.createUserProfile(user);
            const newProfile = await userService.getUserProfile(user.uid);
            setUserProfile(newProfile);
          }
        } catch (error) {
          console.error('Error handling user profile:', error);
        }
      } else {
        setUserProfile(null);
      }
      
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signIn = async (email: string, password: string) => {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    // Profile will be loaded in the onAuthStateChanged listener
  };

  const signUp = async (email: string, password: string, additionalData?: { firstName?: string; lastName?: string; experienceLevel?: 'beginner' | 'intermediate' | 'advanced' }) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    
    // Create user profile in main users collection with friends array
    await userService.createUserProfile(userCredential.user, {
      ...additionalData,
      friends: [] // Initialize empty friends array
    });
  };

  const handleSignOut = async () => {
    // Clear Strava data for this user before signing out
    try {
      await StravaService.disconnect();
    } catch (error) {
      console.warn('Error clearing Strava data on sign out:', error);
    }
    
    await signOut(auth);
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) throw new Error('No user logged in');
    
    await userService.updateUserProfile(user.uid, updates);
    
    // Update local state
    if (userProfile) {
      setUserProfile({ ...userProfile, ...updates });
    }
  };

  const value = {
    user,
    userProfile,
    loading,
    signIn,
    signUp,
    signOut: handleSignOut,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
