import { UserProfile } from './userService';

export interface CalorieCalculationParams {
  userProfile: UserProfile;
  durationMinutes: number;
  distanceKm?: number;
  averageSpeedKmh?: number;
  activityType: 'running' | 'walking' | 'cycling';
}

/**
 * CalorieCalculator provides scientific calorie burn calculations
 * Based on MET (Metabolic Equivalent of Task) values and user physical attributes
 */
export const CalorieCalculator = {
  /**
   * Calculate BMR (Basal Metabolic Rate) using Mifflin-St Jeor Equation
   * More accurate than Harris-Benedict for most people
   */
  calculateBMR(userProfile: UserProfile) {
    const { weightKg = 70, heightCm = 170, age = 30, gender = 'male' } = userProfile;
    
    if (gender === 'female') {
      return (10 * weightKg) + (6.25 * heightCm) - (5 * age) - 161;
    } else {
      return (10 * weightKg) + (6.25 * heightCm) - (5 * age) + 5;
    }
  },

  /**
   * Calculate MET (Metabolic Equivalent of Task) value based on activity and intensity
   */
  calculateMET(params: CalorieCalculationParams) {
    const { activityType, averageSpeedKmh, distanceKm, durationMinutes } = params;
    
    if (activityType === 'running') {
      const speed = averageSpeedKmh || (distanceKm ? (distanceKm / durationMinutes) * 60 : 8); // Default 8 km/h
      
      // MET values for running based on speed (research-based)
      if (speed < 6.4) return 6.0;  // Jogging, general
      if (speed < 8.0) return 8.3;  // Running, 6.4 km/h (4 mph)
      if (speed < 9.7) return 9.8;  // Running, 8.0 km/h (5 mph)
      if (speed < 11.3) return 11.0; // Running, 9.7 km/h (6 mph)
      if (speed < 12.9) return 11.8; // Running, 11.3 km/h (7 mph)
      if (speed < 14.5) return 12.8; // Running, 12.9 km/h (8 mph)
      if (speed < 16.1) return 14.5; // Running, 14.5 km/h (9 mph)
      if (speed < 17.7) return 16.0; // Running, 16.1 km/h (10 mph)
      if (speed < 19.3) return 19.0; // Running, 17.7 km/h (11 mph)
      if (speed < 20.9) return 19.8; // Running, 19.3 km/h (12 mph)
      return 23.0; // Running, > 20.9 km/h (13+ mph)
    }
    
    if (activityType === 'walking') {
      const speed = averageSpeedKmh || (distanceKm ? (distanceKm / durationMinutes) * 60 : 5); // Default 5 km/h
      
      // MET values for walking based on speed
      if (speed < 3.2) return 2.3;  // Walking, casual pace
      if (speed < 4.0) return 2.9;  // Walking, 3.2 km/h (2 mph)
      if (speed < 4.8) return 3.5;  // Walking, 4.0 km/h (2.5 mph)
      if (speed < 5.6) return 4.3;  // Walking, 4.8 km/h (3 mph)
      if (speed < 6.4) return 5.0;  // Walking, 5.6 km/h (3.5 mph)
      return 7.0; // Walking, > 6.4 km/h (4+ mph)
    }
    
    if (activityType === 'cycling') {
      const speed = averageSpeedKmh || (distanceKm ? (distanceKm / durationMinutes) * 60 : 16); // Default 16 km/h
      
      // MET values for cycling based on speed
      if (speed < 16) return 4.0;   // Cycling, leisure, < 16 km/h
      if (speed < 19) return 6.8;   // Cycling, leisure, 16-19 km/h
      if (speed < 22) return 8.0;   // Cycling, leisure, 19-22 km/h
      if (speed < 25) return 10.0;  // Cycling, leisure, 22-25 km/h
      if (speed < 30) return 12.0;  // Cycling, racing, 25-30 km/h
      return 16.0; // Cycling, racing, > 30 km/h
    }
    
    return 8.0; // Default moderate intensity
  },

  /**
   * Calculate calories burned based on MET value, weight, and duration
   */
  calculateCaloriesBurned(params: CalorieCalculationParams) {
    const { userProfile, durationMinutes } = params;
    
    const weight = userProfile.weightKg || 70; // Default 70kg if not provided
    const met = CalorieCalculator.calculateMET(params);
    const hours = durationMinutes / 60;
    
    const calories = met * weight * hours;
    
    return Math.round(calories);
  },

  /**
   * Get estimated calories per minute for real-time display
   */
  getCaloriesPerMinute(params: Omit<CalorieCalculationParams, 'durationMinutes'>) {
    const tempParams = { ...params, durationMinutes: 1 };
    return CalorieCalculator.calculateCaloriesBurned(tempParams);
  },

  /**
   * Calculate calories burned with additional factors (terrain, weather, etc.)
   */
  calculateAdvancedCalories(
    params: CalorieCalculationParams,
    options?: {
      terrainMultiplier?: number; // 1.0 = flat, 1.2 = hills, 1.4 = mountains
      temperatureMultiplier?: number; // 1.0 = moderate, 1.1 = hot/cold
      intensityMultiplier?: number; // 1.0 = steady, 1.2 = intervals
    }
  ) {
    const baseCalories = CalorieCalculator.calculateCaloriesBurned(params);
    
    const terrainMultiplier = options?.terrainMultiplier || 1.0;
    const temperatureMultiplier = options?.temperatureMultiplier || 1.0;
    const intensityMultiplier = options?.intensityMultiplier || 1.0;
    
    const adjustedCalories = baseCalories * terrainMultiplier * temperatureMultiplier * intensityMultiplier;
    
    return Math.round(adjustedCalories);
  },
};

// Helper function to determine activity type from workout context
export const getActivityTypeFromContext = (
  averageSpeedKmh?: number,
  workoutType?: string
): 'running' | 'walking' | 'cycling' => {
  if (workoutType?.toLowerCase().includes('cycling') || workoutType?.toLowerCase().includes('bike')) {
    return 'cycling';
  }
  
  if (averageSpeedKmh && averageSpeedKmh < 6.5) {
    return 'walking';
  }
  
  return 'running'; // Default assumption for cardio workouts
};
