import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { StravaService, StravaTokens } from '../services/stravaService';
import { StravaImportService } from '../services/stravaImportService';
import { useAuthContext } from './useAuthContext';

export interface UseStravaReturn {
  isConnected: boolean;
  isLoading: boolean;
  athleteProfile: any;
  connect: () => Promise<boolean>;
  disconnect: () => Promise<void>;
  uploadWorkout: (workoutData: any) => Promise<boolean>;
  importActivities: () => Promise<number>;
  syncActivities: (sinceDate?: Date) => Promise<number>;
  clearAndReimportActivities: () => Promise<number>;
  getLastSyncDate: () => Promise<Date | null>;
  refreshConnection: () => Promise<void>;
}

export const useStrava = (): UseStravaReturn => {
  const { user } = useAuthContext();
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [athleteProfile, setAthleteProfile] = useState(null);

  // Check connection status when user changes or on mount
  useEffect(() => {
    checkConnectionStatus();
  }, [user]); // React to user changes

  const checkConnectionStatus = async () => {
    try {
      setIsLoading(true);
      
      if (!user) {
        // User not logged in, clear Strava connection
        setIsConnected(false);
        setAthleteProfile(null);
        return;
      }
      
      console.log('🔍 Checking Strava connection for user:', user.uid);
      const connected = await StravaService.isConnected();
      setIsConnected(connected);
      
      if (connected) {
        try {
          const profile = await StravaService.getAthleteProfile();
          setAthleteProfile(profile);
          console.log('✅ Strava connection restored from Firestore');
        } catch (error) {
          console.log('Could not fetch athlete profile, connection may be invalid');
          setIsConnected(false);
          setAthleteProfile(null);
        }
      }
    } catch (error) {
      console.error('Error checking Strava connection:', error);
      setIsConnected(false);
      setAthleteProfile(null);
    } finally {
      setIsLoading(false);
    }
  };

  const connect = useCallback(async (): Promise<boolean> => {
    try {
      setIsLoading(true);
      const tokens = await StravaService.authenticate();
      
      if (tokens) {
        setIsConnected(true);
        try {
          const profile = await StravaService.getAthleteProfile();
          setAthleteProfile(profile);
        } catch (error) {
          console.log('Connected but could not fetch profile');
        }
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Error connecting to Strava:', error);
      
      // Check if it's a configuration error
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage.includes('credentials not configured')) {
        Alert.alert(
          'Strava Setup Required',
          'Strava API credentials are not configured. Please check the app documentation for setup instructions.',
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert(
          'Connection Failed',
          'Unable to connect to Strava. Please try again.',
          [{ text: 'OK' }]
        );
      }
      
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const disconnect = useCallback(async (): Promise<void> => {
    try {
      setIsLoading(true);
      await StravaService.disconnect();
      setIsConnected(false);
      setAthleteProfile(null);
    } catch (error) {
      console.error('Error disconnecting from Strava:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const uploadWorkout = useCallback(async (workoutData: any): Promise<boolean> => {
    try {
      if (!isConnected) {
        throw new Error('Not connected to Strava');
      }

      // Convert workout data to Strava format
      const stravaActivity = convertWorkoutToStravaFormat(workoutData);
      
      await StravaService.createActivity(stravaActivity);
      return true;
    } catch (error) {
      console.error('Error uploading workout to Strava:', error);
      throw error;
    }
  }, [isConnected]);

  const refreshConnection = useCallback(async (): Promise<void> => {
    await checkConnectionStatus();
  }, []);

  const importActivities = useCallback(async (): Promise<number> => {
    if (!user || !isConnected) {
      throw new Error('User not authenticated or not connected to Strava');
    }
    
    try {
      return await StravaImportService.importRecentActivities(user);
    } catch (error) {
      console.error('Error importing Strava activities:', error);
      throw error;
    }
  }, [user, isConnected]);

  const syncActivities = useCallback(async (sinceDate?: Date): Promise<number> => {
    if (!user || !isConnected) {
      throw new Error('User not authenticated or not connected to Strava');
    }
    
    try {
      return await StravaImportService.syncActivities(user, sinceDate);
    } catch (error) {
      console.error('Error syncing Strava activities:', error);
      throw error;
    }
  }, [user, isConnected]);

  const clearAndReimportActivities = useCallback(async (): Promise<number> => {
    if (!user || !isConnected) {
      throw new Error('User not authenticated or not connected to Strava');
    }
    
    try {
      return await StravaImportService.clearAndReimportActivities(user);
    } catch (error) {
      console.error('Error clearing and re-importing Strava activities:', error);
      throw error;
    }
  }, [user, isConnected]);

  const getLastSyncDate = useCallback(async (): Promise<Date | null> => {
    if (!user) {
      return null;
    }
    
    try {
      return await StravaImportService.getLastSyncDate(user);
    } catch (error) {
      console.error('Error getting last sync date:', error);
      return null;
    }
  }, [user]);

  return {
    isConnected,
    isLoading,
    athleteProfile,
    connect,
    disconnect,
    uploadWorkout,
    importActivities,
    syncActivities,
    clearAndReimportActivities,
    getLastSyncDate,
    refreshConnection,
  };
};

// Helper function to convert our workout format to Strava format
const convertWorkoutToStravaFormat = (workoutData: any) => {
  const {
    workoutName,
    workoutType,
    duration,
    completedAt,
    cardioData,
    workoutDescription,
  } = workoutData;

  // Determine Strava activity type - only generic workout for strength training
  let activityType: 'Workout' = 'Workout';

  const activity = {
    name: workoutName || 'Strength Workout',
    type: activityType,
    start_date_local: new Date(completedAt).toISOString(),
    elapsed_time: Math.round(duration),
    description: workoutDescription || `Workout completed via Vibranium app`,
    trainer: true, // Mark all workouts as trainer since they're strength
  };

  return activity;
};
