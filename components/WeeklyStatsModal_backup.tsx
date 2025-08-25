import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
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
      d="M5 12h14M12 5l7 7-7 7"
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
  totalKmCardio: number;
  totalSets: number;
  strengthWorkouts: number;
  cardioWorkouts: number;
  averageWorkoutDuration: number;
  longestWorkout: number;
  totalCalories: number;
  averageHeartrate: number;
  topActivities: { type: string; count: number }[];
  workoutDays: number;
  restDays: number;
  sessions: WorkoutSession[];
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
      averageWorkoutTime: number | null;
      averageHeartrate: number | null;
      totalCalories: number;
    };
  };
}

export default function WeeklyStatsModal({ visible, onClose }: WeeklyStatsModalProps) {
  const { user } = useAuthContext();
  const [currentWeekOffset, setCurrentWeekOffset] = useState(0); // 0 = current week, -1 = last week, etc.
  const [weeklyStats, setWeeklyStats] = useState<WeeklyStats | null>(null);
  const [loading, setLoading] = useState(false);

  // Calculate week dates based on offset
  const getWeekDates = (weekOffset: number) => {
    const now = new Date();
    const currentDay = now.getDay();
    const daysFromMonday = currentDay === 0 ? 6 : currentDay - 1; // Sunday = 0, so 6 days from Monday
    
    const startOfCurrentWeek = new Date(now);
    startOfCurrentWeek.setDate(now.getDate() - daysFromMonday);
    startOfCurrentWeek.setHours(0, 0, 0, 0);
    
    const weekStart = new Date(startOfCurrentWeek);
    weekStart.setDate(startOfCurrentWeek.getDate() + (weekOffset * 7));
    
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    
    return { weekStart, weekEnd };
  };

  // Load stats for current week
  const loadWeekStats = async () => {
    if (!user || !visible) return;

    try {
      setLoading(true);
      const { weekStart, weekEnd } = getWeekDates(currentWeekOffset);
      
      // Get all user sessions
      const allSessions = await WorkoutSessionService.getUserWorkoutSessions(user, 1000);
      
      // Filter sessions for the selected week
      const weekSessions = allSessions.filter(session => 
        session.completedAt >= weekStart && session.completedAt <= weekEnd
      );

      // Calculate comprehensive stats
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
    
    // Activity-specific filtering
    const runs = sessions.filter(s => s.activityType === 'Run');
    const bikes = sessions.filter(s => s.activityType === 'Ride');
    const swims = sessions.filter(s => s.activityType === 'Swim');
    const strengthSessions = sessions.filter(s => s.workoutType === 'strength');
    
    const totalMinutes = sessions.reduce((sum, s) => sum + Math.round(s.duration / 60), 0);
    const totalKmCardio = cardioWorkouts.reduce((sum, s) => sum + (s.distance ? s.distance / 1000 : 0), 0);
    const totalSets = strengthWorkouts.reduce((sum, s) => sum + (s.completedSets || 0), 0);
    const totalCalories = sessions.reduce((sum, s) => sum + (s.calories || 0), 0);
    
    // Calculate average heart rate (only from sessions that have it)
    const sessionsWithHR = sessions.filter(s => s.averageHeartrate);
    const averageHeartrate = sessionsWithHR.length > 0 
      ? sessionsWithHR.reduce((sum, s) => sum + (s.averageHeartrate || 0), 0) / sessionsWithHR.length 
      : 0;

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
          ? Math.round(bikes.filter(s => s.averageSpeed).reduce((sum, s) => sum + s.averageSpeed! * 3.6, 0) / bikes.filter(s => s.averageSpeed).length * 10) / 10
          : null,
        averageHeartrate: bikes.filter(s => s.averageHeartrate).length > 0 
          ? Math.round(bikes.filter(s => s.averageHeartrate).reduce((sum, s) => sum + (s.averageHeartrate || 0), 0) / bikes.filter(s => s.averageHeartrate).length)
          : null,
        totalCalories: bikes.reduce((sum, s) => sum + (s.calories || 0), 0),
      },
      swimming: {
        sessions: swims.length,
        totalDistance: Math.round(swims.reduce((sum, s) => sum + (s.distance ? s.distance / 1000 : 0), 0) * 100) / 100,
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
          : null,
        averageHeartrate: strengthSessions.filter(s => s.averageHeartrate).length > 0 
          ? Math.round(strengthSessions.filter(s => s.averageHeartrate).reduce((sum, s) => sum + (s.averageHeartrate || 0), 0) / strengthSessions.filter(s => s.averageHeartrate).length)
          : null,
        totalCalories: strengthSessions.reduce((sum, s) => sum + (s.calories || 0), 0),
      },
    };

    // Get workout days (unique days with workouts)
    const workoutDaysSet = new Set();
    sessions.forEach(session => {
      const day = new Date(session.completedAt);
      day.setHours(0, 0, 0, 0);
      workoutDaysSet.add(day.toDateString());
    });
    const workoutDays = workoutDaysSet.size;
    const restDays = 7 - workoutDays;

    // Top activities
    const activityCounts: { [key: string]: number } = {};
    sessions.forEach(session => {
      const type = session.activityType || session.workoutType;
      activityCounts[type] = (activityCounts[type] || 0) + 1;
    });
    
    const topActivities = Object.entries(activityCounts)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    return {
      weekStart,
      weekEnd,
      totalWorkouts: sessions.length,
      totalMinutes,
      totalKmCardio: Math.round(totalKmCardio * 100) / 100,
      totalSets,
      strengthWorkouts: strengthWorkouts.length,
      cardioWorkouts: cardioWorkouts.length,
      averageWorkoutDuration: sessions.length > 0 ? Math.round(totalMinutes / sessions.length) : 0,
      longestWorkout: sessions.length > 0 ? Math.max(...sessions.map(s => Math.round(s.duration / 60))) : 0,
      totalCalories: Math.round(totalCalories),
      averageHeartrate: Math.round(averageHeartrate),
      topActivities,
      workoutDays,
      restDays,
      sessions,
      activityStats, // Add the new activity-specific stats
    };
  };

  // Helper function to format pace from speed
  const formatPaceFromSpeed = (speedMs: number): string => {
    if (!speedMs || isNaN(speedMs)) return '0:00 /km';
    const kmh = speedMs * 3.6;
    const minPerKm = 60 / kmh;
    const minutes = Math.floor(minPerKm);
    const seconds = Math.round((minPerKm - minutes) * 60);
    
    // Handle seconds overflow (e.g., 5:60 becomes 6:00)
    if (seconds >= 60) {
      return `${minutes + 1}:00 /km`;
    }
    
    return `${minutes}:${seconds.toString().padStart(2, '0')} /km`;
  };

  // Helper function to safely format numbers
  const safeNumber = (value: number | null | undefined): string => {
    if (value === null || value === undefined || isNaN(value)) {
      return '0';
    }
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
            <ActivityIndicator size="large" color="#FFFFFF" />
          </View>
        ) : (
          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {weeklyStats && (
              <>
                {/* Main Stats Grid */}
                <View style={styles.statsGrid}>
                  <View style={styles.statCard}>
                    <Text style={styles.statNumber}>{safeNumber(weeklyStats.totalWorkouts)}</Text>
                    <Text style={styles.statLabel}>Total Workouts</Text>
                  </View>
                  <View style={styles.statCard}>
                    <Text style={styles.statNumber}>{safeNumber(weeklyStats.totalMinutes)}</Text>
                    <Text style={styles.statLabel}>Minutes</Text>
                  </View>
                  <View style={styles.statCard}>
                    <Text style={styles.statNumber}>{safeNumber(weeklyStats.workoutDays)}</Text>
                    <Text style={styles.statLabel}>Active Days</Text>
                  </View>
                  <View style={styles.statCard}>
                    <Text style={styles.statNumber}>{safeNumber(weeklyStats.restDays)}</Text>
                    <Text style={styles.statLabel}>Rest Days</Text>
                  </View>
                </View>

                {/* Workout Types */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Workout Breakdown</Text>
                  <View style={styles.workoutTypeGrid}>
                    <View style={styles.typeCard}>
                      <Text style={styles.typeNumber}>{safeNumber(weeklyStats.strengthWorkouts)}</Text>
                      <Text style={styles.typeLabel}>Strength</Text>
                    </View>
                    <View style={styles.typeCard}>
                      <Text style={styles.typeNumber}>{safeNumber(weeklyStats.cardioWorkouts)}</Text>
                      <Text style={styles.typeLabel}>Cardio</Text>
                    </View>
                  </View>
                </View>

                {/* Performance Stats */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Performance</Text>
                  <View style={styles.performanceGrid}>
                    {weeklyStats.totalSets > 0 && (
                      <View style={styles.perfCard}>
                        <Text style={styles.perfNumber}>{safeNumber(weeklyStats.totalSets)}</Text>
                        <Text style={styles.perfLabel}>Total Sets</Text>
                      </View>
                    )}
                    {weeklyStats.totalKmCardio > 0 && (
                      <View style={styles.perfCard}>
                        <Text style={styles.perfNumber}>{safeNumber(weeklyStats.totalKmCardio)}</Text>
                        <Text style={styles.perfLabel}>Km Cardio</Text>
                      </View>
                    )}
                    {weeklyStats.totalCalories > 0 && (
                      <View style={styles.perfCard}>
                        <Text style={styles.perfNumber}>{safeNumber(weeklyStats.totalCalories)}</Text>
                        <Text style={styles.perfLabel}>Calories</Text>
                      </View>
                    )}
                    {weeklyStats.averageHeartrate > 0 && (
                      <View style={styles.perfCard}>
                        <Text style={styles.perfNumber}>{safeNumber(weeklyStats.averageHeartrate)}</Text>
                        <Text style={styles.perfLabel}>Avg HR</Text>
                      </View>
                    )}
                  </View>
                </View>

                {/* Duration Stats */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Duration Analysis</Text>
                  <View style={styles.durationGrid}>
                    <View style={styles.durationCard}>
                      <Text style={styles.durationNumber}>{weeklyStats.averageWorkoutDuration}</Text>
                      <Text style={styles.durationLabel}>Avg Duration (min)</Text>
                    </View>
                    <View style={styles.durationCard}>
                      <Text style={styles.durationNumber}>{safeNumber(weeklyStats.longestWorkout)}</Text>
                      <Text style={styles.durationLabel}>Longest (min)</Text>
                    </View>
                  </View>
                </View>

                {/* Running Stats */}
                {weeklyStats.activityStats.running.sessions > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Running ({safeNumber(weeklyStats.activityStats.running.sessions)} sessions)</Text>
                    <View style={styles.activityStatsGrid}>
                      <View style={styles.activityStatCard}>
                        <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.running.totalDistance)}</Text>
                        <Text style={styles.activityStatLabel}>km</Text>
                      </View>
                      <View style={styles.activityStatCard}>
                        <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.running.totalTime)}</Text>
                        <Text style={styles.activityStatLabel}>minutes</Text>
                      </View>
                      {weeklyStats.activityStats.running.averagePace && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{weeklyStats.activityStats.running.averagePace}</Text>
                          <Text style={styles.activityStatLabel}>avg pace</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.running.averageHeartrate && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.running.averageHeartrate)}</Text>
                          <Text style={styles.activityStatLabel}>avg HR</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.running.totalCalories > 0 && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.running.totalCalories)}</Text>
                          <Text style={styles.activityStatLabel}>calories</Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {/* Cycling Stats */}
                {weeklyStats.activityStats.cycling.sessions > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Cycling ({safeNumber(weeklyStats.activityStats.cycling.sessions)} sessions)</Text>
                    <View style={styles.activityStatsGrid}>
                      <View style={styles.activityStatCard}>
                        <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.cycling.totalDistance)}</Text>
                        <Text style={styles.activityStatLabel}>km</Text>
                      </View>
                      <View style={styles.activityStatCard}>
                        <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.cycling.totalTime)}</Text>
                        <Text style={styles.activityStatLabel}>minutes</Text>
                      </View>
                      {weeklyStats.activityStats.cycling.averageSpeed && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.cycling.averageSpeed)}</Text>
                          <Text style={styles.activityStatLabel}>km/h avg</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.cycling.averageHeartrate && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.cycling.averageHeartrate)}</Text>
                          <Text style={styles.activityStatLabel}>avg HR</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.cycling.totalCalories > 0 && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.cycling.totalCalories)}</Text>
                          <Text style={styles.activityStatLabel}>calories</Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {/* Swimming Stats */}
                {weeklyStats.activityStats.swimming.sessions > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Swimming ({safeNumber(weeklyStats.activityStats.swimming.sessions)} sessions)</Text>
                    <View style={styles.activityStatsGrid}>
                      <View style={styles.activityStatCard}>
                        <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.swimming.totalDistance)}</Text>
                        <Text style={styles.activityStatLabel}>km</Text>
                      </View>
                      <View style={styles.activityStatCard}>
                        <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.swimming.totalTime)}</Text>
                        <Text style={styles.activityStatLabel}>minutes</Text>
                      </View>
                      {weeklyStats.activityStats.swimming.averagePace && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{weeklyStats.activityStats.swimming.averagePace}</Text>
                          <Text style={styles.activityStatLabel}>avg pace</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.swimming.averageHeartrate && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.swimming.averageHeartrate)}</Text>
                          <Text style={styles.activityStatLabel}>avg HR</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.swimming.totalCalories > 0 && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.swimming.totalCalories)}</Text>
                          <Text style={styles.activityStatLabel}>calories</Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {/* Strength Training Stats */}
                {weeklyStats.activityStats.strength.sessions > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Strength Training ({safeNumber(weeklyStats.activityStats.strength.sessions)} sessions)</Text>
                    <View style={styles.activityStatsGrid}>
                      <View style={styles.activityStatCard}>
                        <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.strength.totalSets)}</Text>
                        <Text style={styles.activityStatLabel}>sets</Text>
                      </View>
                      <View style={styles.activityStatCard}>
                        <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.strength.totalTime)}</Text>
                        <Text style={styles.activityStatLabel}>minutes</Text>
                      </View>
                      {weeklyStats.activityStats.strength.averageWorkoutTime && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.strength.averageWorkoutTime)}</Text>
                          <Text style={styles.activityStatLabel}>avg workout</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.strength.averageHeartrate && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.strength.averageHeartrate)}</Text>
                          <Text style={styles.activityStatLabel}>avg HR</Text>
                        </View>
                      )}
                      {weeklyStats.activityStats.strength.totalCalories > 0 && (
                        <View style={styles.activityStatCard}>
                          <Text style={styles.activityStatNumber}>{safeNumber(weeklyStats.activityStats.strength.totalCalories)}</Text>
                          <Text style={styles.activityStatLabel}>calories</Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {/* Top Activities */}
                {weeklyStats.topActivities.length > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Top Activities</Text>
                    {weeklyStats.topActivities.map((activity, index) => (
                      <View key={activity.type} style={styles.activityRow}>
                        <Text style={styles.activityType}>{activity.type}</Text>
                        <Text style={styles.activityCount}>{safeNumber(activity.count)} workouts</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Summary */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Week Summary</Text>
                  <Text style={styles.summaryText}>
                    {weeklyStats.totalWorkouts === 0 
                      ? "No workouts this week. Time to get moving! 💪"
                      : `You completed ${weeklyStats.totalWorkouts} workout${weeklyStats.totalWorkouts > 1 ? 's' : ''} this week, staying active for ${weeklyStats.workoutDays} out of 7 days. ${weeklyStats.totalMinutes > 0 ? `That's ${weeklyStats.totalMinutes} minutes of exercise!` : ''} ${weeklyStats.restDays > 0 ? `You took ${weeklyStats.restDays} rest day${weeklyStats.restDays > 1 ? 's' : ''} for recovery.` : 'Amazing consistency!'}`}
                  </Text>
                </View>
              </>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#2A2A2A',
  },
  navButtonDisabled: {
    backgroundColor: '#1A1A1A',
  },
  weekInfo: {
    alignItems: 'center',
    flex: 1,
  },
  weekTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  weekRange: {
    fontSize: 14,
    color: '#666666',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 30,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666666',
    textAlign: 'center',
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  workoutTypeGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  typeCard: {
    flex: 1,
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    padding: 20,
    marginHorizontal: 6,
    alignItems: 'center',
  },
  typeNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  typeLabel: {
    fontSize: 14,
    color: '#666666',
  },
  performanceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  perfCard: {
    width: '48%',
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
  },
  perfNumber: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  perfLabel: {
    fontSize: 12,
    color: '#666666',
    textAlign: 'center',
  },
  durationGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  durationCard: {
    flex: 1,
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    padding: 20,
    marginHorizontal: 6,
    alignItems: 'center',
  },
  durationNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  durationLabel: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
  },
  activityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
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
  summaryText: {
    fontSize: 16,
    color: '#CCCCCC',
    lineHeight: 24,
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    padding: 16,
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
});
