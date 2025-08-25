import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { FriendsService } from '../services/friendsService';
import { WorkoutSessionService } from '../services/workoutSessionService';
import Svg, { Path } from 'react-native-svg';

// User Icon for friend avatar
const UserIcon = ({ size = 20, color = '#8b5cf6' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 12C14.7614 12 17 9.76142 17 7C17 4.23858 14.7614 2 12 2C9.23858 2 7 4.23858 7 7C7 9.76142 9.23858 12 12 12Z"
      fill={color}
    />
    <Path
      d="M12 14C7.58172 14 4 17.5817 4 22H20C20 17.5817 16.4183 14 12 14Z"
      fill={color}
    />
  </Svg>
);

// Clock Icon
const ClockIcon = ({ size = 14, color = '#999' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 20C7.59 20 4 16.41 4 12C4 7.59 7.59 4 12 4C16.41 4 20 7.59 20 12C20 16.41 16.41 20 12 20ZM12.5 7H11V13L16.25 16.15L17 14.92L12.5 12.25V7Z"
      fill={color}
    />
  </Svg>
);

// Target Icon
const TargetIcon = ({ size = 14, color = '#999' }) => (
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

interface FriendWorkout {
  id: string;
  workoutName: string;
  workoutType: string;
  activityType?: string;
  duration: number;
  completedAt: Date;
  distance?: number;
  completedSets?: number;
  totalSets?: number;
  calories?: number;
  friendInfo: {
    uid: string;
    displayName: string;
    email: string;
  };
}

interface FriendsFeedProps {
  onWorkoutPress?: (workout: FriendWorkout) => void;
}

export const FriendsFeed: React.FC<FriendsFeedProps> = ({ onWorkoutPress }) => {
  const { user } = useAuth();
  const [friendsWorkouts, setFriendsWorkouts] = useState<FriendWorkout[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user) {
      loadFriendsWorkouts();
    }
  }, [user]);

  const loadFriendsWorkouts = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Get friends list
      const friends = await FriendsService.getUserFriends(user.uid);
      
      if (friends.length === 0) {
        setFriendsWorkouts([]);
        return;
      }

      const allWorkouts: FriendWorkout[] = [];
      
      // Get recent workouts for each friend
      for (const friend of friends) {
        try {
          const friendWorkouts = await WorkoutSessionService.getRecentWorkoutSessions(
            { uid: friend.uid } as any, 
            5 // Get 5 recent workouts per friend
          );
          
          // Add friend info to each workout
          const workoutsWithFriend = friendWorkouts
            .filter(workout => workout.id) // Only include workouts with valid IDs
            .map(workout => ({
              ...workout,
              id: workout.id!, // We filtered for non-null IDs above
              friendInfo: {
                uid: friend.uid,
                displayName: friend.displayName || friend.email,
                email: friend.email
              }
            }));
          
          allWorkouts.push(...workoutsWithFriend);
        } catch (error) {
          console.warn(`Failed to get workouts for friend ${friend.uid}:`, error);
        }
      }
      
      // Sort by completion date (most recent first)
      allWorkouts.sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
      
      setFriendsWorkouts(allWorkouts.slice(0, 20)); // Limit to 20 workouts
    } catch (error) {
      console.error('Error loading friends workouts:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFriendsWorkouts();
    setRefreshing(false);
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

  const formatDistance = (meters: number): string => {
    if (!meters) return '';
    const km = meters / 1000;
    return km >= 1 ? `${km.toFixed(1)}km` : `${meters.toFixed(0)}m`;
  };

  const getWorkoutBadge = (workout: FriendWorkout) => {
    if (workout.workoutType === 'cardio' && workout.activityType) {
      switch (workout.activityType) {
        case 'Run':
          return { text: 'RUN', color: '#EF4444' };
        case 'Ride':
          return { text: 'BIKE', color: '#3B82F6' };
        case 'Swim':
          return { text: 'SWIM', color: '#06B6D4' };
        default:
          return { text: 'CARDIO', color: '#F59E0B' };
      }
    }
    return { text: 'STRENGTH', color: '#10B981' };
  };

  const formatTimeAgo = (date: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 60) {
      return `${diffMins}m ago`;
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else if (diffDays < 7) {
      return `${diffDays}d ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const renderWorkoutItem = ({ item }: { item: FriendWorkout }) => {
    const badge = getWorkoutBadge(item);
    const isCardio = item.workoutType === 'cardio';

    return (
      <TouchableOpacity 
        style={styles.workoutCard}
        onPress={() => onWorkoutPress?.(item)}
      >
        {/* Friend Info Header */}
        <View style={styles.friendHeader}>
          <View style={styles.friendAvatar}>
            <UserIcon size={16} color="#FFFFFF" />
          </View>
          <View style={styles.friendInfo}>
            <Text style={styles.friendName}>{item.friendInfo.displayName}</Text>
            <Text style={styles.timeAgo}>{formatTimeAgo(item.completedAt)}</Text>
          </View>
          <View style={[styles.workoutBadge, { backgroundColor: badge.color }]}>
            <Text style={styles.workoutBadgeText}>{badge.text}</Text>
          </View>
        </View>

        {/* Workout Details */}
        <View style={styles.workoutContent}>
          <Text style={styles.workoutTitle}>{item.workoutName || 'Unnamed Workout'}</Text>
          
          <View style={styles.workoutStats}>
            <View style={styles.statRow}>
              <ClockIcon size={14} color="#999" />
              <Text style={styles.statText}>{formatDuration(item.duration)}</Text>
            </View>
            
            {isCardio ? (
              item.distance && (
                <View style={styles.statRow}>
                  <TargetIcon size={14} color="#999" />
                  <Text style={styles.statText}>{formatDistance(item.distance)}</Text>
                </View>
              )
            ) : (
              <View style={styles.statRow}>
                <TargetIcon size={14} color="#999" />
                <Text style={styles.statText}>{item.completedSets || 0}/{item.totalSets || 0} sets</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#8b5cf6" />
        <Text style={styles.loadingText}>Loading friends' workouts...</Text>
      </View>
    );
  }

  if (friendsWorkouts.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>No Friend Activity</Text>
        <Text style={styles.emptyText}>
          Add friends to see their workout activity here!
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      data={friendsWorkouts}
      keyExtractor={(item) => `${item.friendInfo.uid}-${item.id}`}
      renderItem={renderWorkoutItem}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#8b5cf6"
        />
      }
      contentContainerStyle={styles.listContainer}
      showsVerticalScrollIndicator={false}
    />
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    color: '#666',
    fontSize: 16,
    marginTop: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    color: '#666',
    fontSize: 16,
    textAlign: 'center',
  },
  listContainer: {
    padding: 20,
  },
  workoutCard: {
    backgroundColor: '#111',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#8b5cf6',
  },
  friendHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  friendAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#8b5cf6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  timeAgo: {
    color: '#666',
    fontSize: 12,
    marginTop: 2,
  },
  workoutBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  workoutBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  workoutContent: {
    gap: 8,
  },
  workoutTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  workoutStats: {
    flexDirection: 'row',
    gap: 16,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    color: '#999',
    fontSize: 12,
  },
});
