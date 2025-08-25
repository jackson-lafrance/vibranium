import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  SafeAreaView, 
  ScrollView, 
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WorkoutSessionService, WorkoutSession } from '../../services/workoutSessionService';
import { StreakService, StreakData } from '../../services/streakService';
import { useAuthContext } from '../../hooks/useAuthContext';
import { useStrava } from '../../hooks/useStrava';
import Svg, { Path } from 'react-native-svg';
import WorkoutSessionModal from '../../components/WorkoutSessionModal';
import WeeklyStatsModal from '../../components/WeeklyStatsModal';
import { VibraniumTheme } from '../../constants/VibraniumTheme';
import { VibraniumCard, VibraniumButton } from '../../components/ui';

// Calendar Icon
const CalendarIcon = ({ size = 16, color = '#666' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M19 3H5C3.89543 3 3 3.89543 3 5V19C3 20.1046 3.89543 21 5 21H19C20.1046 21 19 20.1046 19 19V5C19 3.89543 20.1046 3 19 3Z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M16 1V5M8 1V5M3 9H21"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Clock Icon
const ClockIcon = ({ size = 16, color = '#666' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 20C7.59 20 4 16.41 4 12C4 7.59 7.59 4 12 4C16.41 4 20 7.59 20 12C20 16.41 16.41 20 12 20ZM12.5 7H11V13L16.25 16.15L17 14.92L12.5 12.25V7Z"
      fill={color}
    />
  </Svg>
);

// Target Icon
const TargetIcon = ({ size = 16, color = '#666' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 20C7.59 20 4 16.41 4 12C4 7.59 7.59 4 12 4C16.41 4 20 7.59 20 12C20 16.41 16.41 20 12 20Z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 8C9.79 8 8 9.79 8 12C8 14.21 9.79 16 12 16C14.21 16 16 14.21 16 12C16 9.79 14.21 8 12 8ZM12 14C10.9 14 10 13.1 10 12C10 10.9 10.9 10 12 10C13.1 10 14 10.9 14 12C14 13.1 13.1 14 12 14Z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Lightning/Flash Icon
const LightningIcon = ({ size = 14, color = '#999' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Fire Icon
const FireIcon = ({ size = 14, color = '#999' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Fireball Icon
const FireballIcon = ({ size = 16, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"
      fill={color}
      stroke={color}
      strokeWidth={1}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 8c.5-1 1.5-2 3-2-1 1-1 2-1 3 0 1 .5 2 1 3-1.5 0-2.5-1-3-2z"
      fill="#E0E0E0"
      stroke="#E0E0E0"
      strokeWidth={1}
    />
  </Svg>
);

// Profile Icon
const ProfileIcon = ({ size = 24, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 11C14.2091 11 16 9.20914 16 7C16 4.79086 14.2091 3 12 3C9.79086 3 8 4.79086 8 7C8 9.20914 9.79086 11 12 11Z"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function DashboardScreen() {
  const { user } = useAuthContext();
  const { isConnected, syncActivities, clearAndReimportActivities, getLastSyncDate } = useStrava();
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedSession, setSelectedSession] = useState<WorkoutSession | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [weeklyStatsModalVisible, setWeeklyStatsModalVisible] = useState(false);
  const [importing, setImporting] = useState(false);
  const [lastImport, setLastImport] = useState<string | null>(null);
  const [hasImportedThisSession, setHasImportedThisSession] = useState(false);
  const [weeklyStats, setWeeklyStats] = useState({
    totalMinutes: 0,
    totalKmCardio: 0,
    totalSets: 0,
  });
  const [streakData, setStreakData] = useState<StreakData | null>(null);
  const [stats, setStats] = useState({
    totalWorkouts: 0,
    totalSets: 0,
    totalDuration: 0,
    averageDuration: 0,
  });

  useEffect(() => {
    // Initial load
    if (user) {
      loadDashboardData();
      // Get last import date
      getLastSyncDate().then(date => {
        setLastImport(date ? date.toISOString() : null);
      });
      
      // Auto-import only once per session and only if it's been a while since last sync
      if (isConnected && !hasImportedThisSession) {
        checkAndImportIfNeeded();
      }
    }
  }, [user, isConnected]);

  const checkAndImportIfNeeded = async () => {
    try {
      const lastSync = await getLastSyncDate();
      const now = new Date();
      
      // Only auto-import if it's been more than 6 hours since last sync
      if (!lastSync || (now.getTime() - lastSync.getTime()) > (6 * 60 * 60 * 1000)) {
        console.log('Dashboard: Auto-importing due to stale data (6+ hours old)');
        await handleStravaImport();
        setHasImportedThisSession(true);
      } else {
        console.log('Dashboard: Skipping auto-import, recent sync found');
        setHasImportedThisSession(true); // Prevent retry this session
      }
    } catch (error) {
      console.error('Dashboard: Error checking sync date:', error);
    }
  };

  // Reload data when screen comes into focus (but don't auto-import)
  useFocusEffect(
    useCallback(() => {
      if (user) {
        loadDashboardData();
      }
    }, [user])
  );

  const loadDashboardData = async () => {
    if (!user) return;

    try {
      setLoading(true);
      const [sessionsData, statsData, weeklyStatsData] = await Promise.all([
        WorkoutSessionService.getRecentWorkoutSessions(user, 20),
        WorkoutSessionService.getWorkoutStats(user),
        WorkoutSessionService.getWeeklyStats(user),
      ]);
      
      // Recalculate streak from workout history (ensures accuracy)
      const recalculatedStreakData = await StreakService.recalculateStreakFromHistory(user);
      
      setSessions(sessionsData);
      setStats(statsData);
      setWeeklyStats(weeklyStatsData);
      setStreakData(recalculatedStreakData);
      
      console.log('Dashboard: Loaded streak data:', recalculatedStreakData);
      console.log('Dashboard: Loaded weekly stats:', weeklyStatsData);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      Alert.alert('Error', 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    
    // Update streaks for any recent workouts before reloading
    if (user && sessions.length > 0) {
      try {
        const mostRecentWorkout = sessions[0];
        await StreakService.updateStreakOnWorkout(user, mostRecentWorkout.completedAt);
      } catch (error) {
        console.error('Error updating streak on refresh:', error);
      }
    }
    
    await loadDashboardData();
    // Auto-import from Strava if connected
    if (isConnected && !importing) {
      await handleStravaImport();
    }
    setRefreshing(false);
  };

  const handleStravaImport = async () => {
    if (!isConnected || importing) return;
    
    try {
      setImporting(true);
      console.log('Dashboard: Starting Strava activity clear and re-import...');
      
      const imported = await clearAndReimportActivities();
      
      console.log(`Dashboard: Cleared and re-imported ${imported} activities with fresh dates`);
      // Reload dashboard data to show updated activities
      await loadDashboardData();
      
      // Update last import time
      const lastSync = await getLastSyncDate();
      setLastImport(lastSync ? lastSync.toISOString() : null);
      
    } catch (error) {
      console.error('Dashboard: Failed to clear and re-import Strava activities:', error);
      
      // Check if it's an authentication error and handle gracefully
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage.includes('not authenticated') || errorMessage.includes('not connected')) {
        console.log('Dashboard: Authentication error during import - user may have just connected');
        // Don't retry on dashboard, just log the error
      }
    } finally {
      setImporting(false);
    }
  };

  const formatDate = (date: Date) => {
    if (!date) return 'Unknown Date';
    try {
      const dateObj = date instanceof Date ? date : new Date(date);
      return dateObj.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        year: 'numeric'
      });
    } catch (error) {
      return 'Invalid Date';
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const getWorkoutBadge = (session: WorkoutSession) => {
    if (session.workoutType === 'cardio' && session.activityType) {
      switch (session.activityType) {
        case 'Run':
          return { text: 'RUN', color: '#EF4444' }; // Red
        case 'Ride':
          return { text: 'BIKE', color: '#3B82F6' }; // Blue
        case 'Swim':
          return { text: 'SWIM', color: '#06B6D4' }; // Cyan
        default:
          return { text: 'CARDIO', color: '#F59E0B' }; // Orange
      }
    }
    return { text: 'STRENGTH', color: '#10B981' }; // Green
  };

  const formatDistance = (meters: number): string => {
    if (!meters) return '';
    const km = meters / 1000;
    return km >= 1 ? `${km.toFixed(1)}km` : `${meters.toFixed(0)}m`;
  };

  const formatPace = (speedMs: number): string => {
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

  const formatDuration = (seconds: number) => {
    if (!seconds || typeof seconds !== 'number') return '0m';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const handleSessionPress = (session: WorkoutSession) => {
    setSelectedSession(session);
    setModalVisible(true);
  };

  const handleModalUpdate = () => {
    // Refresh dashboard data after session update
    loadDashboardData();
  };

  const renderSessionCard = (session: WorkoutSession) => {
    if (!session || !session.id) return null;
    
    const badge = getWorkoutBadge(session);
    const isCardio = session.workoutType === 'cardio';
    
    return (
      <TouchableOpacity 
        key={session.id} 
        style={styles.sessionCard}
        onPress={() => handleSessionPress(session)}
      >
        <View style={styles.sessionContent}>
          <View style={styles.sessionHeader}>
            <Text style={styles.sessionTitle}>{session.workoutName || 'Unnamed Workout'}</Text>
            <View style={[styles.workoutTypeBadge, { backgroundColor: badge.color }]}>
              <Text style={styles.workoutTypeText}>{badge.text}</Text>
            </View>
          </View>
          <Text style={styles.sessionDate}>{formatDate(session.completedAt)}</Text>
          
          {session.workoutDescription && (
            <Text style={styles.sessionDescription} numberOfLines={2}>
              {session.workoutDescription}
            </Text>
          )}
        </View>

        <View style={styles.sessionStats}>
          <View style={styles.statRow}>
            <ClockIcon size={14} color="#999" />
            <Text style={styles.statText}>{formatDuration(session.duration)}</Text>
          </View>
          
          {isCardio ? (
            <>
              {session.distance && (
                <View style={styles.statRow}>
                  <TargetIcon size={14} color="#999" />
                  <Text style={styles.statText}>{formatDistance(session.distance)}</Text>
                </View>
              )}
              {session.averageSpeed && (
                <View style={styles.statRow}>
                  <LightningIcon size={14} color="#999" />
                  <Text style={styles.statText}>{formatPace(session.averageSpeed)}</Text>
                </View>
              )}
              {session.calories && (
                <View style={styles.statRow}>
                  <FireIcon size={14} color="#999" />
                  <Text style={styles.statText}>{session.calories} cal</Text>
                </View>
              )}
            </>
          ) : (
            <View style={styles.statRow}>
              <TargetIcon size={14} color="#999" />
              <Text style={styles.statText}>{session.completedSets || 0}/{session.totalSets || 0} sets</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header with Profile Button */}
      <View style={styles.header}>
        {/* Streak Pill */}
        {streakData && (
          <View style={styles.streakContainer}>
            <View style={styles.streakContent}>
              <FireballIcon size={16} color="#FFFFFF" />
              <Text style={styles.streakText}>
                {streakData.currentStreak > 0 
                  ? `${streakData.currentStreak} day streak`
                  : 'Start your streak!'}
              </Text>
            </View>
          </View>
        )}
        <TouchableOpacity 
          style={styles.profileButton} 
          onPress={() => router.push('/profile')}
        >
          <ProfileIcon size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
      
      <ScrollView 
        style={styles.content} 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FFFFFF"
            colors={["#FFFFFF"]}
          />
        }
      >

        {/* Weekly Stats Header */}
        <TouchableOpacity 
          style={styles.weeklyStatsCard}
          onPress={() => setWeeklyStatsModalVisible(true)}
          activeOpacity={0.8}
        >
          <View style={styles.weeklyStatsHeader}>
            <Text style={styles.weeklyStatsHeaderText}>This Week</Text>
          </View>

          {/* Weekly Stats Overview */}
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{weeklyStats.totalMinutes}</Text>
              <Text style={styles.statLabel}>Minutes</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{weeklyStats.totalKmCardio.toFixed(1)}</Text>
              <Text style={styles.statLabel}>Km Cardio</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{weeklyStats.totalSets}</Text>
              <Text style={styles.statLabel}>Sets</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Strava Import Status */}
        {isConnected && (
          <View style={styles.stravaStatusContainer}>
            {importing ? (
              <View style={styles.stravaImporting}>
                <Text style={styles.stravaImportingText}>Importing Strava activities...</Text>
              </View>
            ) : lastImport ? (
              <View style={styles.stravaStatus}>
                <Text style={styles.stravaLastSync}>
                  Last Strava sync: {new Date(lastImport).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit'
                  })}
                </Text>
              </View>
            ) : (
              <Text style={styles.stravaLastSync}>Connected to Strava</Text>
            )}
          </View>
        )}

        {/* Recent Sessions */}
        {sessions.length > 0 && (
          <View style={styles.sessionsContainer}>
            {sessions.map(renderSessionCard)}
          </View>
        )}
      </ScrollView>

      <WorkoutSessionModal
        session={selectedSession}
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onUpdate={handleModalUpdate}
      />

      <WeeklyStatsModal
        visible={weeklyStatsModalVisible}
        onClose={() => setWeeklyStatsModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VibraniumTheme.colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: VibraniumTheme.spacing.lg,
    paddingTop: VibraniumTheme.spacing.sm,
    paddingBottom: VibraniumTheme.spacing.sm,
    backgroundColor: VibraniumTheme.colors.background,
  },
  headerSpacer: {
    flex: 1,
  },
  headerTitle: {
    ...VibraniumTheme.typography.h2,
    color: VibraniumTheme.colors.text,
  },
  profileButton: {
    padding: VibraniumTheme.spacing.xs,
    borderRadius: VibraniumTheme.borderRadius.xl,
    backgroundColor: VibraniumTheme.colors.surfaceLight,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: VibraniumTheme.spacing.lg,
    paddingTop: 0,
    paddingBottom: 100,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: VibraniumTheme.spacing.xl,
  },
  streakContainer: {
    backgroundColor: VibraniumTheme.colors.ironRed,
    borderRadius: VibraniumTheme.borderRadius.xl,
    paddingHorizontal: VibraniumTheme.spacing.md,
    paddingVertical: VibraniumTheme.spacing.xs,
    marginBottom: 0,
  },
  streakContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: VibraniumTheme.spacing.xs,
  },
  streakText: {
    ...VibraniumTheme.typography.bodySmall,
    fontWeight: '600',
    color: VibraniumTheme.colors.text,
    textAlign: 'center',
  },
  weeklyStatsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: VibraniumTheme.spacing.xs,
  },
  weeklyStatsHeaderText: {
    ...VibraniumTheme.typography.h4,
    color: VibraniumTheme.colors.text,
  },
  weeklyStatsCard: {
    backgroundColor: VibraniumTheme.colors.surface,
    borderRadius: VibraniumTheme.borderRadius.lg,
    padding: VibraniumTheme.spacing.sm,
    marginBottom: VibraniumTheme.spacing.md,
    borderWidth: 1,
    borderColor: VibraniumTheme.colors.border,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    ...VibraniumTheme.typography.h2,
    fontWeight: '300',
    color: VibraniumTheme.colors.text,
    marginBottom: VibraniumTheme.spacing.xs,
  },
  statLabel: {
    ...VibraniumTheme.typography.caption,
    color: VibraniumTheme.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sessionsContainer: {
    gap: VibraniumTheme.spacing.sm,
  },
  sessionCard: {
    backgroundColor: VibraniumTheme.colors.surface,
    borderRadius: VibraniumTheme.borderRadius.md,
    padding: 20,
    borderLeftWidth: 2,
    borderLeftColor: '#FFFFFF',
  },
  sessionContent: {
    marginBottom: 12,
  },
  sessionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  workoutTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  workoutTypeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  sessionDescription: {
    fontSize: 12,
    color: '#AAAAAA',
    marginTop: 4,
    lineHeight: 16,
  },
  sessionTitle: {
    fontSize: 16,
    fontWeight: '400',
    color: '#FFFFFF',
  },
  sessionDate: {
    fontSize: 12,
    color: '#666666',
  },
  sessionStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    color: '#999999',
  },
  stravaStatusContainer: {
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  stravaImporting: {
    backgroundColor: '#1a1a1a',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#fc4c02',
  },
  stravaImportingText: {
    color: '#fc4c02',
    fontSize: 14,
    fontWeight: '500',
  },
  stravaLastSync: {
    color: '#666',
    fontSize: 12,
    textAlign: 'center',
  },
  stravaStatus: {
    alignItems: 'center',
    gap: 4,
  },
});