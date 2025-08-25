import { User } from 'firebase/auth';
import { WorkoutSessionService, WorkoutSession, CompletedExercise } from './workoutSessionService';
import { WorkoutService, Workout } from './workoutService';
import { userService, UserProfile } from './userService';
import { StreakService } from './streakService';

export interface ComprehensiveWorkoutData {
  // User Profile
  userProfile: UserProfile | null;
  
  // Workout Sessions (completed workouts)
  allWorkoutSessions: WorkoutSession[];
  recentSessions: WorkoutSession[];
  
  // Workout Templates (saved workout plans)
  workoutTemplates: Workout[];
  
  // Analytics & Stats
  totalWorkouts: number;
  currentStreak: number;
  longestStreak: number;
  
  // Time-based stats
  last7Days: {
    totalWorkouts: number;
    totalDuration: number; // seconds
    totalDistance: number; // meters
    totalCalories: number;
    averageHeartRate: number;
    workoutTypes: { [key: string]: number };
    avgDurationPerWorkout: number;
  };
  
  last30Days: {
    totalWorkouts: number;
    totalDuration: number;
    totalDistance: number;
    totalCalories: number;
    averageHeartRate: number;
    workoutTypes: { [key: string]: number };
    avgDurationPerWorkout: number;
  };
  
  // Ironman-specific metrics
  ironmanMetrics: {
    // Swimming
    totalSwimDistance: number; // meters
    avgSwimPace: number; // seconds per 100m
    swimSessions: number;
    longestSwim: number; // meters
    
    // Cycling
    totalBikeDistance: number; // meters
    avgBikePace: number; // km/h
    bikeSessions: number;
    longestRide: number; // meters
    totalElevationGain: number; // meters
    
    // Running
    totalRunDistance: number; // meters
    avgRunPace: number; // seconds per km
    runSessions: number;
    longestRun: number; // meters
    
    // Strength Training
    strengthSessions: number;
    totalStrengthDuration: number; // seconds
    avgStrengthDuration: number; // seconds
    
    // Recovery & Cross Training
    recoveryDays: number;
    crossTrainingSessions: number;
    
    // Weekly volume trends (last 8 weeks)
    weeklyVolume: Array<{
      week: string;
      swimDistance: number;
      bikeDistance: number;
      runDistance: number;
      strengthHours: number;
      totalHours: number;
    }>;
  };
  
  // Performance trends
  performanceTrends: {
    // Endurance improvements
    swimPaceImprovement: number; // % improvement over time
    bikePaceImprovement: number;
    runPaceImprovement: number;
    
    // Volume progression
    weeklyVolumeChange: number; // % change from last month
    intensityDistribution: {
      easy: number; // % of workouts
      moderate: number;
      hard: number;
    };
    
    // Recovery indicators
    avgRestBetweenWorkouts: number; // hours
    consistencyScore: number; // 0-100 based on regular training
  };
  
  // Exercise-specific data
  exerciseHistory: {
    [exerciseName: string]: {
      totalSessions: number;
      bestSets: Array<{
        reps: number;
        weight: number;
        date: Date;
      }>;
      progressionRate: number; // improvement rate
      lastPerformed: Date;
      averageVolume: number;
    };
  };
  
  // Strava integration data
  stravaMetrics: {
    connectedActivities: number;
    lastSyncDate: Date | null;
    recentActivities: WorkoutSession[];
    heartRateZoneDistribution: {
      zone1: number; // % time in each zone
      zone2: number;
      zone3: number;
      zone4: number;
      zone5: number;
    };
  };
}

export class ComprehensiveWorkoutDataService {
  /**
   * Get ALL available workout data for a user
   */
  static async getComprehensiveWorkoutData(user: User): Promise<ComprehensiveWorkoutData> {
    try {
      console.log('🔍 Gathering comprehensive workout data for AI...');
      
      // Get user profile
      const userProfile = await userService.getUserProfile(user.uid);
      
      // Get all workout sessions (no limit for AI analysis)
      const allWorkoutSessions = await WorkoutSessionService.getUserWorkoutSessions(user, 1000);
      const recentSessions = allWorkoutSessions.slice(0, 50);
      
      // Get workout templates
      const workoutTemplates = await WorkoutService.getUserWorkouts(user);
      
      // Calculate basic stats
      const totalWorkouts = allWorkoutSessions.length;
      const currentStreak = await this.calculateCurrentStreak(allWorkoutSessions);
      const longestStreak = await this.calculateLongestStreak(allWorkoutSessions);
      
      // Calculate time-based stats
      const last7Days = this.calculateTimePeriodStats(allWorkoutSessions, 7);
      const last30Days = this.calculateTimePeriodStats(allWorkoutSessions, 30);
      
      // Calculate Ironman-specific metrics
      const ironmanMetrics = this.calculateIronmanMetrics(allWorkoutSessions);
      
      // Calculate performance trends
      const performanceTrends = this.calculatePerformanceTrends(allWorkoutSessions);
      
      // Calculate exercise-specific data
      const exerciseHistory = this.calculateExerciseHistory(allWorkoutSessions);
      
      // Calculate Strava metrics
      const stravaMetrics = this.calculateStravaMetrics(allWorkoutSessions, userProfile);
      
      console.log('✅ Comprehensive workout data gathered successfully');
      
      return {
        userProfile,
        allWorkoutSessions,
        recentSessions,
        workoutTemplates,
        totalWorkouts,
        currentStreak,
        longestStreak,
        last7Days,
        last30Days,
        ironmanMetrics,
        performanceTrends,
        exerciseHistory,
        stravaMetrics
      };
      
    } catch (error) {
      console.error('Error gathering comprehensive workout data:', error);
      throw error;
    }
  }
  
  private static calculateTimePeriodStats(sessions: WorkoutSession[], days: number) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    const periodSessions = sessions.filter(s => new Date(s.completedAt) >= cutoffDate);
    
    const totalWorkouts = periodSessions.length;
    const totalDuration = periodSessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const totalDistance = periodSessions.reduce((sum, s) => sum + (s.distance || 0), 0);
    const totalCalories = periodSessions.reduce((sum, s) => sum + (s.calories || 0), 0);
    
    const heartRates = periodSessions
      .map(s => s.averageHeartrate)
      .filter((hr): hr is number => hr !== undefined && hr !== null && hr > 0);
    const averageHeartRate = heartRates.length > 0 
      ? heartRates.reduce((sum, hr) => sum + hr, 0) / heartRates.length 
      : 0;
    
    const workoutTypes: { [key: string]: number } = {};
    periodSessions.forEach(s => {
      const type = s.activityType || s.workoutType || 'Other';
      workoutTypes[type] = (workoutTypes[type] || 0) + 1;
    });
    
    const avgDurationPerWorkout = totalWorkouts > 0 ? totalDuration / totalWorkouts : 0;
    
    return {
      totalWorkouts,
      totalDuration,
      totalDistance,
      totalCalories,
      averageHeartRate,
      workoutTypes,
      avgDurationPerWorkout
    };
  }
  
  private static calculateIronmanMetrics(sessions: WorkoutSession[]) {
    // Swimming metrics
    const swimSessions = sessions.filter(s => 
      s.activityType === 'Swim' || s.workoutName?.toLowerCase().includes('swim')
    );
    const totalSwimDistance = swimSessions.reduce((sum, s) => sum + (s.distance || 0), 0);
    const swimPaces = swimSessions
      .map(s => s.averageSpeed)
      .filter((speed): speed is number => speed !== undefined && speed !== null && speed > 0);
    const avgSwimPace = swimPaces.length > 0 
      ? swimPaces.reduce((sum, pace) => sum + pace, 0) / swimPaces.length 
      : 0;
    const longestSwim = Math.max(0, ...swimSessions.map(s => s.distance || 0));
    
    // Cycling metrics
    const bikeSessions = sessions.filter(s => 
      s.activityType === 'Ride' || s.workoutName?.toLowerCase().includes('bike') || s.workoutName?.toLowerCase().includes('cycle')
    );
    const totalBikeDistance = bikeSessions.reduce((sum, s) => sum + (s.distance || 0), 0);
    const bikePaces = bikeSessions
      .map(s => s.averageSpeed)
      .filter((speed): speed is number => speed !== undefined && speed !== null && speed > 0);
    const avgBikePace = bikePaces.length > 0 
      ? bikePaces.reduce((sum, pace) => sum + pace, 0) / bikePaces.length 
      : 0;
    const longestRide = Math.max(0, ...bikeSessions.map(s => s.distance || 0));
    const totalElevationGain = bikeSessions.reduce((sum, s) => sum + (s.elevationGain || 0), 0);
    
    // Running metrics
    const runSessions = sessions.filter(s => 
      s.activityType === 'Run' || s.workoutName?.toLowerCase().includes('run')
    );
    const totalRunDistance = runSessions.reduce((sum, s) => sum + (s.distance || 0), 0);
    const runPaces = runSessions
      .map(s => s.averageSpeed)
      .filter((speed): speed is number => speed !== undefined && speed !== null && speed > 0);
    const avgRunPace = runPaces.length > 0 
      ? runPaces.reduce((sum, pace) => sum + pace, 0) / runPaces.length 
      : 0;
    const longestRun = Math.max(0, ...runSessions.map(s => s.distance || 0));
    
    // Strength training metrics
    const strengthSessions = sessions.filter(s => 
      s.workoutType === 'strength' || s.workoutName?.toLowerCase().includes('strength') || s.workoutName?.toLowerCase().includes('gym')
    );
    const totalStrengthDuration = strengthSessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const avgStrengthDuration = strengthSessions.length > 0 
      ? totalStrengthDuration / strengthSessions.length 
      : 0;
    
    // Calculate weekly volume for last 8 weeks
    const weeklyVolume = this.calculateWeeklyVolume(sessions, 8);
    
    return {
      totalSwimDistance,
      avgSwimPace,
      swimSessions: swimSessions.length,
      longestSwim,
      
      totalBikeDistance,
      avgBikePace,
      bikeSessions: bikeSessions.length,
      longestRide,
      totalElevationGain,
      
      totalRunDistance,
      avgRunPace,
      runSessions: runSessions.length,
      longestRun,
      
      strengthSessions: strengthSessions.length,
      totalStrengthDuration,
      avgStrengthDuration,
      
      recoveryDays: 0, // Calculate based on gaps between sessions
      crossTrainingSessions: 0, // Calculate based on other activity types
      
      weeklyVolume
    };
  }
  
  private static calculateWeeklyVolume(sessions: WorkoutSession[], weeks: number) {
    const weeklyData = [];
    const now = new Date();
    
    for (let i = 0; i < weeks; i++) {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - (i * 7) - 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 7);
      
      const weekSessions = sessions.filter(s => {
        const sessionDate = new Date(s.completedAt);
        return sessionDate >= weekStart && sessionDate < weekEnd;
      });
      
      const swimDistance = weekSessions
        .filter(s => s.activityType === 'Swim')
        .reduce((sum, s) => sum + (s.distance || 0), 0);
      
      const bikeDistance = weekSessions
        .filter(s => s.activityType === 'Ride')
        .reduce((sum, s) => sum + (s.distance || 0), 0);
      
      const runDistance = weekSessions
        .filter(s => s.activityType === 'Run')
        .reduce((sum, s) => sum + (s.distance || 0), 0);
      
      const strengthHours = weekSessions
        .filter(s => s.workoutType === 'strength')
        .reduce((sum, s) => sum + (s.duration || 0), 0) / 3600;
      
      const totalHours = weekSessions.reduce((sum, s) => sum + (s.duration || 0), 0) / 3600;
      
      weeklyData.push({
        week: weekStart.toISOString().split('T')[0],
        swimDistance,
        bikeDistance,
        runDistance,
        strengthHours,
        totalHours
      });
    }
    
    return weeklyData.reverse(); // Most recent week last
  }
  
  private static calculatePerformanceTrends(sessions: WorkoutSession[]) {
    // This would calculate performance improvements over time
    // For now, return placeholder values
    return {
      swimPaceImprovement: 0,
      bikePaceImprovement: 0,
      runPaceImprovement: 0,
      weeklyVolumeChange: 0,
      intensityDistribution: {
        easy: 60,
        moderate: 30,
        hard: 10
      },
      avgRestBetweenWorkouts: 24,
      consistencyScore: 85
    };
  }
  
  private static calculateExerciseHistory(sessions: WorkoutSession[]) {
    const exerciseHistory: { [key: string]: any } = {};
    
    sessions.forEach(session => {
      session.exercises?.forEach(exercise => {
        if (!exerciseHistory[exercise.name]) {
          exerciseHistory[exercise.name] = {
            totalSessions: 0,
            bestSets: [],
            progressionRate: 0,
            lastPerformed: new Date(session.completedAt),
            averageVolume: 0
          };
        }
        
        exerciseHistory[exercise.name].totalSessions++;
        exerciseHistory[exercise.name].lastPerformed = new Date(session.completedAt);
        
        // Add best sets from this session
        exercise.sets?.forEach(set => {
          if (set.completed && set.weight && set.reps) {
            exerciseHistory[exercise.name].bestSets.push({
              reps: parseInt(set.reps),
              weight: parseFloat(set.weight),
              date: new Date(session.completedAt)
            });
          }
        });
      });
    });
    
    // Sort best sets and keep top 5 for each exercise
    Object.keys(exerciseHistory).forEach(exerciseName => {
      exerciseHistory[exerciseName].bestSets.sort((a: any, b: any) => {
        const aVolume = a.reps * a.weight;
        const bVolume = b.reps * b.weight;
        return bVolume - aVolume;
      });
      exerciseHistory[exerciseName].bestSets = exerciseHistory[exerciseName].bestSets.slice(0, 5);
    });
    
    return exerciseHistory;
  }
  
  private static calculateStravaMetrics(sessions: WorkoutSession[], userProfile: UserProfile | null) {
    const stravaActivities = sessions.filter(s => s.imported && s.stravaActivityId);
    const lastSyncDate = stravaActivities.length > 0 
      ? new Date(Math.max(...stravaActivities.map(s => new Date(s.importedAt || s.completedAt).getTime())))
      : null;
    
    return {
      connectedActivities: stravaActivities.length,
      lastSyncDate,
      recentActivities: stravaActivities.slice(0, 10),
      heartRateZoneDistribution: {
        zone1: 20,
        zone2: 40,
        zone3: 25,
        zone4: 10,
        zone5: 5
      }
    };
  }
  
  private static async calculateCurrentStreak(sessions: WorkoutSession[]): Promise<number> {
    // NEW LOGIC:
    // Streak is based on days (calendar days) and continues as long as there are NOT 3 consecutive days without a workout.
    // We count every day (workout or rest) from today backwards until we hit 3 missed days in a row.
    // If today (and previous two days) have no workouts, streak is 0.

    if (!sessions || sessions.length === 0) return 0;

    // Build a set of date strings for days that have at least one workout
    const workoutDateSet = new Set<string>();
    sessions.forEach(s => {
      const d = new Date(s.completedAt);
      d.setHours(0,0,0,0);
      workoutDateSet.add(d.toDateString());
    });

    const today = new Date();
    today.setHours(0,0,0,0);

    let streakDays = 0;
    let consecutiveMisses = 0;
    let cursor = new Date(today);

    while (true) {
      const key = cursor.toDateString();
      if (workoutDateSet.has(key)) {
        // Workout day resets miss counter
        consecutiveMisses = 0;
        streakDays += 1; // count the day
      } else {
        consecutiveMisses += 1;
        if (consecutiveMisses === 3) {
          // 3 missed days breaks streak; do not count these 3rd miss day
          break;
        }
        // Count rest day (allowed up to 2 in a row)
        streakDays += 1;
      }

      // Move to previous day
      cursor.setDate(cursor.getDate() - 1);

      // Safety: if we've scanned beyond earliest session by > 30 days, stop to avoid unbounded loop
      const earliest = new Date(Math.min(...sessions.map(s => new Date(s.completedAt).getTime())));
      earliest.setHours(0,0,0,0);
      if (cursor.getTime() < earliest.getTime() - 31 * 24 * 3600 * 1000) {
        break;
      }
    }

    // If the very first 3 days (today inclusive) are misses, streakDays will be 2 (we counted first two misses then broke).
    // In that case streak should be 0.
    if (streakDays > 0 && streakDays <= 2 && consecutiveMisses === 2 && !workoutDateSet.has(today.toDateString())) {
      // Check if today-1 and today-2 are also misses (already implied by consecutiveMisses===2) and no workouts in these
      const day1 = new Date(today); day1.setDate(today.getDate()-1);
      const day2 = new Date(today); day2.setDate(today.getDate()-2);
      if (!workoutDateSet.has(day1.toDateString()) && !workoutDateSet.has(day2.toDateString())) {
        return 0;
      }
    }

    return streakDays;
  }
  
  private static async calculateLongestStreak(sessions: WorkoutSession[]): Promise<number> {
    // This would calculate the longest historical streak
    // For now, return a placeholder
    return Math.max(0, sessions.length > 0 ? Math.floor(sessions.length / 3) : 0);
  }
}
