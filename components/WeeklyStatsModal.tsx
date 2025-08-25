import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { WorkoutSessionService, WorkoutSession } from '../services/workoutSessionService';
import { useAuthContext } from '../hooks/useAuthContext';

// Arrow Icons
const LeftArrowIcon = ({ size = 24, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M19 12H5M12 19l-7-7 7-7"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const RightArrowIcon = ({ size = 24, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M5 12h14m-7-7 7 7-7 7"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const CloseIcon = ({ size = 24, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M18 6L6 18M6 6l12 12"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

interface WeeklyStatsModalProps {
  visible: boolean;
  onClose: () => void;
}

interface WeeklyStats {
  weekStart: Date;
  weekEnd: Date;
  totalWorkouts: number;
  totalMinutes: number;
  workoutDays: number;
  restDays: number;
  strengthWorkouts: number;
  cardioWorkouts: number;
  totalSets: number;
  totalKmCardio: number;
  totalCalories: number;
  averageHeartrate: number;
  longestWorkout: number;
  avgDuration: number;
  totalDuration: number;
  sessions: WorkoutSession[];
  // Activity-specific stats
  activityStats: {
    running: {
      sessions: number;
      totalDistance: number;
      totalTime: number;
      averagePace: string | null;
      averageHeartrate: number | null;
      totalCalories: number;
    };
    cycling: {
      sessions: number;
      totalDistance: number;
      totalTime: number;
      averageSpeed: number | null;
      averageHeartrate: number | null;
      totalCalories: number;
    };
    swimming: {
      sessions: number;
      totalDistance: number;
      totalTime: number;
      averagePace: string | null;
      averageHeartrate: number | null;
      totalCalories: number;
    };
    strength: {
      sessions: number;
      totalSets: number;
      totalTime: number;
      averageWorkoutTime: number;
      averageHeartrate: number | null;
      totalCalories: number;
    };
  };
}

export default function WeeklyStatsModal({ visible, onClose }: WeeklyStatsModalProps) {
  const { user } = useAuthContext();
  const [weeklyStats, setWeeklyStats] = useState<WeeklyStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [currentWeekOffset, setCurrentWeekOffset] = useState(0); // 0 = current week, -1 = last week, etc.

  const getWeekDates = (weekOffset: number) => {
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
    const daysFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Convert to Monday = 0
    
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - daysFromMonday + (weekOffset * 7));
    startOfWeek.setHours(0, 0, 0, 0);
    
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);
    
    return { weekStart: startOfWeek, weekEnd: endOfWeek };
  };

  const loadWeekStats = async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      const { weekStart, weekEnd } = getWeekDates(currentWeekOffset);
      
      // Get all user sessions
      const allSessions = await WorkoutSessionService.getUserWorkoutSessions(user, 1000);
      
      // Filter sessions for the selected week
      const weekSessions = allSessions.filter(session => 
        session.completedAt >= weekStart && session.completedAt <= weekEnd
      );
      
      const stats = calculateWeeklyStats(weekSessions, weekStart, weekEnd);
      setWeeklyStats(stats);
    } catch (error) {
      console.error('Error loading weekly stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateWeeklyStats = (sessions: WorkoutSession[], weekStart: Date, weekEnd: Date): WeeklyStats => {
    const strengthWorkouts = sessions.filter(s => s.workoutType === 'strength');
    const cardioWorkouts = sessions.filter(s => s.workoutType === 'cardio');
    
    // Activity-specific calculations
    const runs = sessions.filter(s => s.activityType === 'Run');
    const bikes = sessions.filter(s => s.activityType === 'Ride');
    const swims = sessions.filter(s => s.activityType === 'Swim');
    const strengthSessions = sessions.filter(s => s.workoutType === 'strength');
    
    // Calculate totals
    const totalSets = strengthWorkouts.reduce((sum, s) => sum + (s.completedSets || 0), 0);
    const totalMinutes = Math.round(sessions.reduce((sum, s) => sum + s.duration / 60, 0));
    const totalKmCardio = Math.round(cardioWorkouts.reduce((sum, s) => sum + (s.distance ? s.distance / 1000 : 0), 0) * 100) / 100;
    const totalCalories = sessions.reduce((sum, s) => sum + (s.calories || 0), 0);
    const totalDuration = sessions.reduce((sum, s) => sum + s.duration, 0);
    const avgDuration = sessions.length > 0 ? Math.round(totalDuration / sessions.length / 60) : 0;
    const longestWorkout = sessions.length > 0 ? Math.max(...sessions.map(s => Math.round(s.duration / 60))) : 0;
    
    // Activity-specific stats
    const activityStats = {
      running: {
        sessions: runs.length,
        totalDistance: Math.round(runs.reduce((sum, s) => sum + (s.distance ? s.distance / 1000 : 0), 0) * 100) / 100,
        totalTime: Math.round(runs.reduce((sum, s) => sum + s.duration / 60, 0)),
        averagePace: runs.length > 0 && runs.some(s => s.averageSpeed) 
          ? formatPaceFromSpeed(runs.filter(s => s.averageSpeed).reduce((sum, s) => sum + s.averageSpeed!, 0) / runs.filter(s => s.averageSpeed).length)
          : null,
        averageHeartrate: runs.filter(s => s.averageHeartrate).length > 0 
          ? Math.round(runs.filter(s => s.averageHeartrate).reduce((sum, s) => sum + (s.averageHeartrate || 0), 0) / runs.filter(s => s.averageHeartrate).length)
          : null,
        totalCalories: runs.reduce((sum, s) => sum + (s.calories || 0), 0),
      },
      cycling: {
        sessions: bikes.length,
        totalDistance: Math.round(bikes.reduce((sum, s) => sum + (s.distance ? s.distance / 1000 : 0), 0) * 100) / 100,
        totalTime: Math.round(bikes.reduce((sum, s) => sum + s.duration / 60, 0)),
        averageSpeed: bikes.length > 0 && bikes.some(s => s.averageSpeed) 
          ? Math.round((bikes.filter(s => s.averageSpeed).reduce((sum, s) => sum + s.averageSpeed! * 3.6, 0) / bikes.filter(s => s.averageSpeed).length) * 100) / 100
          : null,
        averageHeartrate: bikes.filter(s => s.averageHeartrate).length > 0 
          ? Math.round(bikes.filter(s => s.averageHeartrate).reduce((sum, s) => sum + (s.averageHeartrate || 0), 0) / bikes.filter(s => s.averageHeartrate).length)
          : null,
        totalCalories: bikes.reduce((sum, s) => sum + (s.calories || 0), 0),
      },
      swimming: {
        sessions: swims.length,
        totalDistance: Math.round(swims.reduce((sum, s) => sum + (s.distance || 0), 0)),
        totalTime: Math.round(swims.reduce((sum, s) => sum + s.duration / 60, 0)),
        averagePace: swims.length > 0 && swims.some(s => s.averageSpeed) 
          ? formatPaceFromSpeed(swims.filter(s => s.averageSpeed).reduce((sum, s) => sum + s.averageSpeed!, 0) / swims.filter(s => s.averageSpeed).length)
          : null,
        averageHeartrate: swims.filter(s => s.averageHeartrate).length > 0 
          ? Math.round(swims.filter(s => s.averageHeartrate).reduce((sum, s) => sum + (s.averageHeartrate || 0), 0) / swims.filter(s => s.averageHeartrate).length)
          : null,
        totalCalories: swims.reduce((sum, s) => sum + (s.calories || 0), 0),
      },
      strength: {
        sessions: strengthSessions.length,
        totalSets: strengthSessions.reduce((sum, s) => sum + (s.completedSets || 0), 0),
        totalTime: Math.round(strengthSessions.reduce((sum, s) => sum + s.duration / 60, 0)),
        averageWorkoutTime: strengthSessions.length > 0 
          ? Math.round(strengthSessions.reduce((sum, s) => sum + s.duration / 60, 0) / strengthSessions.length)
          : 0,
        averageHeartrate: strengthSessions.filter(s => s.averageHeartrate).length > 0 
          ? Math.round(strengthSessions.filter(s => s.averageHeartrate).reduce((sum, s) => sum + (s.averageHeartrate || 0), 0) / strengthSessions.filter(s => s.averageHeartrate).length)
          : null,
        totalCalories: calculateStrengthCalories(strengthSessions),
      },
    };

    // Calculate workout days
    const workoutDates = new Set(sessions.map(s => s.completedAt.toDateString()));
    const workoutDays = workoutDates.size;
    const restDays = 7 - workoutDays;

    // Average heart rate
    const heartrateWorkouts = sessions.filter(s => s.averageHeartrate);
    const averageHeartrate = heartrateWorkouts.length > 0 
      ? Math.round(heartrateWorkouts.reduce((sum, s) => sum + (s.averageHeartrate || 0), 0) / heartrateWorkouts.length)
      : 0;

    return {
      weekStart,
      weekEnd,
      sessions,
      totalWorkouts: sessions.length,
      totalMinutes,
      workoutDays,
      restDays,
      strengthWorkouts: strengthWorkouts.length,
      cardioWorkouts: cardioWorkouts.length,
      totalSets,
      totalKmCardio,
      totalCalories,
      averageHeartrate,
      longestWorkout,
      avgDuration,
      totalDuration,
      activityStats,
    };
  };

  const formatPaceFromSpeed = (speedMs: number): string => {
    if (!speedMs || speedMs === 0) return '0:00';
    
    // Convert m/s to min/km
    const paceSeconds = 1000 / speedMs; // seconds per km
    const minutes = Math.floor(paceSeconds / 60);
    const seconds = Math.round(paceSeconds % 60);
    
    // Handle seconds overflow (e.g., 5:60 -> 6:00)
    if (seconds >= 60) {
      return `${minutes + 1}:00`;
    }
    
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // Calculate calories for strength training based on sets, reps, and duration
  const calculateStrengthCalories = (sessions: WorkoutSession[]): number => {
    return sessions.reduce((total, session) => {
      // If session already has calories, use those
      if (session.calories && session.calories > 0) {
        return total + session.calories;
      }
      
      // Calculate estimated calories based on sets, reps, and duration
      const sets = session.completedSets || 0;
      const durationMinutes = session.duration / 60;
      
      // Calculate total reps from all exercises
      const totalReps = session.exercises.reduce((repSum, exercise) => {
        return repSum + exercise.sets.reduce((setRepSum, set) => {
          return setRepSum + (set.completed ? parseInt(set.reps) || 0 : 0);
        }, 0);
      }, 0);
      
      // Base calorie calculation (estimates)
      let estimatedCalories = 0;
      
      if (sets > 0 && totalReps > 0) {
        // Formula: roughly 0.4 calories per rep + duration-based calories
        const repCalories = totalReps * 0.4;
        const timeCalories = durationMinutes * 5; // ~5 calories per minute strength training
        estimatedCalories = repCalories + timeCalories;
      } else if (durationMinutes > 0) {
        // Fallback to duration-only calculation
        estimatedCalories = durationMinutes * 8; // Higher rate if no set/rep data
      }
      
      return total + Math.round(estimatedCalories);
    }, 0);
  };

  // Helper function to safely convert numbers to strings for React Native
  const safeNumber = (value: any): string => {
    if (value === null || value === undefined) return '0';
    if (typeof value === 'string') return value;
    if (typeof value === 'number') return value.toString();
    return value.toString();
  };

  // Load stats when modal opens or week changes
  useEffect(() => {
    if (visible) {
      loadWeekStats();
    }
  }, [visible, currentWeekOffset, user]);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
    });
  };

  const formatWeekRange = () => {
    if (!weeklyStats) return '';
    return `${formatDate(weeklyStats.weekStart)} - ${formatDate(weeklyStats.weekEnd)}`;
  };

  const getWeekTitle = () => {
    if (currentWeekOffset === 0) return 'This Week';
    if (currentWeekOffset === -1) return 'Last Week';
    return `${Math.abs(currentWeekOffset)} weeks ago`;
  };

  const canGoForward = currentWeekOffset < 0;
  const maxWeeksBack = -12; // Limit to 12 weeks back
  const canGoBack = currentWeekOffset > maxWeeksBack;

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <CloseIcon />
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Weekly Stats</Text>
          </View>
          
          <View style={styles.placeholder} />
        </View>

        {/* Week Navigation */}
        <View style={styles.weekNavigation}>
          <TouchableOpacity 
            onPress={() => setCurrentWeekOffset(currentWeekOffset - 1)} 
            style={[styles.navButton, !canGoBack && styles.navButtonDisabled]}
            disabled={!canGoBack}
          >
            <LeftArrowIcon color={canGoBack ? '#FFFFFF' : '#666666'} />
          </TouchableOpacity>
          
          <View style={styles.weekInfo}>
            <Text style={styles.weekTitle}>{getWeekTitle()}</Text>
            <Text style={styles.weekRange}>{formatWeekRange()}</Text>
          </View>
          
          <TouchableOpacity 
            onPress={() => setCurrentWeekOffset(currentWeekOffset + 1)} 
            style={[styles.navButton, !canGoForward && styles.navButtonDisabled]}
            disabled={!canGoForward}
          >
            <RightArrowIcon color={canGoForward ? '#FFFFFF' : '#666666'} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#007AFF" />
          </View>
        ) : weeklyStats ? (
          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            <View style={styles.content}>
              {/* Overview Stats */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>📊 Overview</Text>
                <View style={styles.statTable}>
                  <View style={styles.statRow}>
                    <Text style={styles.rowLabel}>Total Workouts</Text>
                    <Text style={styles.statValue}>{safeNumber(weeklyStats.totalWorkouts)}</Text>
                  </View>
                  <View style={styles.statRow}>
                    <Text style={styles.rowLabel}>Total Time</Text>
                    <Text style={styles.statValue}>{safeNumber(weeklyStats.totalMinutes)} min</Text>
                  </View>
                  <View style={styles.statRow}>
                    <Text style={styles.rowLabel}>Active Days</Text>
                    <Text style={styles.statValue}>{safeNumber(weeklyStats.workoutDays)} days</Text>
                  </View>
                  <View style={styles.statRow}>
                    <Text style={styles.rowLabel}>Rest Days</Text>
                    <Text style={styles.statValue}>{safeNumber(weeklyStats.restDays)} days</Text>
                  </View>
                </View>
              </View>
                
              {/* Workout Breakdown */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>🏋️ Workout Breakdown</Text>
                <View style={styles.statTable}>
                  <View style={styles.statRow}>
                    <Text style={styles.rowLabel}>Strength Training</Text>
                    <Text style={styles.statValue}>{safeNumber(weeklyStats.strengthWorkouts)} sessions</Text>
                  </View>
                  <View style={styles.statRow}>
                    <Text style={styles.rowLabel}>Cardio</Text>
                    <Text style={styles.statValue}>{safeNumber(weeklyStats.cardioWorkouts)} sessions</Text>
                  </View>
                </View>
              </View>

              {/* Performance Stats */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>⚡ Performance</Text>
                <View style={styles.statTable}>
                  {weeklyStats.totalSets > 0 && (
                    <View style={styles.statRow}>
                      <Text style={styles.rowLabel}>Total Sets</Text>
                      <Text style={styles.statValue}>{safeNumber(weeklyStats.totalSets)} sets</Text>
                    </View>
                  )}
                  {weeklyStats.totalKmCardio > 0 && (
                    <View style={styles.statRow}>
                      <Text style={styles.rowLabel}>Cardio Distance</Text>
                      <Text style={styles.statValue}>{safeNumber(weeklyStats.totalKmCardio)} km</Text>
                    </View>
                  )}
                  {weeklyStats.totalCalories > 0 && (
                    <View style={styles.statRow}>
                      <Text style={styles.rowLabel}>Total Calories</Text>
                      <Text style={styles.statValue}>{safeNumber(weeklyStats.totalCalories)} kcal</Text>
                    </View>
                  )}
                  {weeklyStats.averageHeartrate > 0 && (
                    <View style={styles.statRow}>
                      <Text style={styles.rowLabel}>Avg Heart Rate</Text>
                      <Text style={styles.statValue}>{safeNumber(weeklyStats.averageHeartrate)} bpm</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Duration Stats */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>⏱️ Duration</Text>
                <View style={styles.statTable}>
                  <View style={styles.statRow}>
                    <Text style={styles.rowLabel}>Avg Duration</Text>
                    <Text style={styles.statValue}>{safeNumber(weeklyStats.avgDuration)} min</Text>
                  </View>
                  <View style={styles.statRow}>
                    <Text style={styles.rowLabel}>Longest Workout</Text>
                    <Text style={styles.statValue}>{safeNumber(weeklyStats.longestWorkout)} min</Text>
                  </View>
                </View>
              </View>

                {/* Running Stats */}
                {weeklyStats.activityStats.running.sessions > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>🏃‍♂️ Running ({safeNumber(weeklyStats.activityStats.running.sessions)} sessions)</Text>
                    <View style={styles.statTable}>
                      <View style={styles.statRow}>
                        <Text style={styles.rowLabel}>Distance</Text>
                        <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.running.totalDistance)} km</Text>
                      </View>
                      <View style={styles.statRow}>
                        <Text style={styles.rowLabel}>Time</Text>
                        <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.running.totalTime)} min</Text>
                      </View>
                      {weeklyStats.activityStats.running.averagePace && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Avg Pace</Text>
                          <Text style={styles.statValue}>{weeklyStats.activityStats.running.averagePace} /km</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.running.totalCalories > 0 && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Calories</Text>
                          <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.running.totalCalories)} kcal</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.running.averageHeartrate && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Avg Heart Rate</Text>
                          <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.running.averageHeartrate)} bpm</Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {/* Cycling Stats */}
                {weeklyStats.activityStats.cycling.sessions > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>🚴‍♂️ Cycling ({safeNumber(weeklyStats.activityStats.cycling.sessions)} sessions)</Text>
                    <View style={styles.statTable}>
                      <View style={styles.statRow}>
                        <Text style={styles.rowLabel}>Distance</Text>
                        <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.cycling.totalDistance)} km</Text>
                      </View>
                      <View style={styles.statRow}>
                        <Text style={styles.rowLabel}>Time</Text>
                        <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.cycling.totalTime)} min</Text>
                      </View>
                      {weeklyStats.activityStats.cycling.averageSpeed && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Avg Speed</Text>
                          <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.cycling.averageSpeed)} km/h</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.cycling.totalCalories > 0 && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Calories</Text>
                          <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.cycling.totalCalories)} kcal</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.cycling.averageHeartrate && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Avg Heart Rate</Text>
                          <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.cycling.averageHeartrate)} bpm</Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {/* Swimming Stats */}
                {weeklyStats.activityStats.swimming.sessions > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>🏊‍♂️ Swimming ({safeNumber(weeklyStats.activityStats.swimming.sessions)} sessions)</Text>
                    <View style={styles.statTable}>
                      <View style={styles.statRow}>
                        <Text style={styles.rowLabel}>Distance</Text>
                        <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.swimming.totalDistance)} m</Text>
                      </View>
                      <View style={styles.statRow}>
                        <Text style={styles.rowLabel}>Time</Text>
                        <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.swimming.totalTime)} min</Text>
                      </View>
                      {weeklyStats.activityStats.swimming.averagePace && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Avg Pace</Text>
                          <Text style={styles.statValue}>{weeklyStats.activityStats.swimming.averagePace} /100m</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.swimming.totalCalories > 0 && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Calories</Text>
                          <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.swimming.totalCalories)} kcal</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.swimming.averageHeartrate && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Avg Heart Rate</Text>
                          <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.swimming.averageHeartrate)} bpm</Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {/* Strength Training Stats */}
                {weeklyStats.activityStats.strength.sessions > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>💪 Strength Training ({safeNumber(weeklyStats.activityStats.strength.sessions)} sessions)</Text>
                    <View style={styles.statTable}>
                      <View style={styles.statRow}>
                        <Text style={styles.rowLabel}>Total Sets</Text>
                        <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.strength.totalSets)} sets</Text>
                      </View>
                      <View style={styles.statRow}>
                        <Text style={styles.rowLabel}>Total Time</Text>
                        <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.strength.totalTime)} min</Text>
                      </View>
                      {weeklyStats.activityStats.strength.averageWorkoutTime > 0 && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Avg Session</Text>
                          <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.strength.averageWorkoutTime)} min</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.strength.totalCalories > 0 && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Calories</Text>
                          <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.strength.totalCalories)} kcal</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.strength.averageHeartrate && (
                        <View style={styles.statRow}>
                          <Text style={styles.rowLabel}>Avg Heart Rate</Text>
                          <Text style={styles.statValue}>{safeNumber(weeklyStats.activityStats.strength.averageHeartrate)} bpm</Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}
            </View>
          </ScrollView>
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No data available for this week</Text>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  closeButton: {
    padding: 8,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  placeholder: {
    width: 40,
  },
  weekNavigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  navButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
  },
  navButtonDisabled: {
    opacity: 0.3,
  },
  weekInfo: {
    flex: 1,
    alignItems: 'center',
  },
  weekTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  weekRange: {
    fontSize: 14,
    color: '#999999',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 8,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333333',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#999999',
    textAlign: 'center',
  },
  typeGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  typeCard: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333333',
  },
  typeNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  typeLabel: {
    fontSize: 12,
    color: '#999999',
  },
  performanceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  perfCard: {
    minWidth: '48%',
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333333',
    marginBottom: 8,
  },
  perfNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  perfLabel: {
    fontSize: 10,
    color: '#999999',
    textAlign: 'center',
  },
  durationGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  durationCard: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333333',
  },
  durationNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  durationLabel: {
    fontSize: 12,
    color: '#999999',
    textAlign: 'center',
  },
  activityStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  activityStatCard: {
    width: '48%',
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333333',
  },
  activityStatNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  activityStatLabel: {
    fontSize: 11,
    color: '#999999',
    textAlign: 'center',
  },
  activityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  activityType: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  activityCount: {
    fontSize: 14,
    color: '#666666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#666666',
  },
  statTable: {
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333333',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  lastStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0,
  },
  rowLabel: {
    fontSize: 14,
    color: '#CCCCCC',
    flex: 1,
  },
  statValue: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    textAlign: 'right',
  },
});
