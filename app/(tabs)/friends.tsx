import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView,
  RefreshControl,
  Alert,
  SafeAreaView,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { FriendsService, FriendRequest } from '../../services/friendsService';
import { UserProfile } from '../../services/userService';
import { AddFriendModal } from '../../components/AddFriendModal';
import { FriendRequestCard } from '../../components/FriendRequestCard';
import { FriendCard } from '../../components/FriendCard';
import { FriendsFeed } from '../../components/FriendsFeed';
import { VibraniumTheme } from '../../constants/VibraniumTheme';
import { VibraniumCard, VibraniumButton } from '../../components/ui';

type TabType = 'feed' | 'friends' | 'requests';

export default function FriendsScreen() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('feed');
  const [showAddFriendModal, setShowAddFriendModal] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<FriendRequest[]>([]);
  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      const [requests, friendsList] = await Promise.all([
        FriendsService.getPendingFriendRequests(user.uid),
        FriendsService.getUserFriends(user.uid),
      ]);
      
      setPendingRequests(requests);
      setFriends(friendsList);
    } catch (error) {
      console.error('Error loading friends data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleAcceptRequest = async (requestId: string) => {
    try {
      await FriendsService.acceptFriendRequest(requestId);
      await loadData(); // Refresh data
      Alert.alert('Success', 'Friend request accepted!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to accept friend request');
    }
  };

  const handleDeclineRequest = async (requestId: string) => {
    try {
      await FriendsService.declineFriendRequest(requestId);
      await loadData(); // Refresh data
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to decline friend request');
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    if (!user) return;
    
    try {
      await FriendsService.removeFriend(user.uid, friendId);
      await loadData(); // Refresh data
      Alert.alert('Success', 'Friend removed');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to remove friend');
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Please log in to view friends</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Friends</Text>
        <TouchableOpacity 
          style={styles.addButton}
          onPress={() => setShowAddFriendModal(true)}
        >
          <Text style={styles.addButtonText}>Add Friend</Text>
        </TouchableOpacity>
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'feed' && styles.activeTab]}
          onPress={() => setActiveTab('feed')}
        >
          <Text style={[styles.tabText, activeTab === 'feed' && styles.activeTabText]}>
            Feed
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'friends' && styles.activeTab]}
          onPress={() => setActiveTab('friends')}
        >
          <Text style={[styles.tabText, activeTab === 'friends' && styles.activeTabText]}>
            Friends ({friends.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'requests' && styles.activeTab]}
          onPress={() => setActiveTab('requests')}
        >
          <Text style={[styles.tabText, activeTab === 'requests' && styles.activeTabText]}>
            Requests {pendingRequests.length > 0 && `(${pendingRequests.length})`}
          </Text>
        </TouchableOpacity>
      </View>
      
      {/* Tab Content */}
      <View style={styles.tabContent}>
        {activeTab === 'feed' && (
          <FriendsFeed />
        )}

        {activeTab === 'friends' && (
          <ScrollView 
            style={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
            }
          >
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                My Friends ({friends.length})
              </Text>
              
              {friends.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateTitle}>No friends yet</Text>
                  <Text style={styles.emptyStateText}>
                    Add friends to share your fitness journey!
                  </Text>
                </View>
              ) : (
                friends.map((friend) => (
                  <FriendCard
                    key={friend.uid}
                    friend={friend}
                    onRemove={handleRemoveFriend}
                  />
                ))
              )}
            </View>
          </ScrollView>
        )}

        {activeTab === 'requests' && (
          <ScrollView 
            style={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
            }
          >
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                Friend Requests ({pendingRequests.length})
              </Text>
              
              {pendingRequests.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateTitle}>No friend requests</Text>
                  <Text style={styles.emptyStateText}>
                    You'll see new friend requests here
                  </Text>
                </View>
              ) : (
                pendingRequests.map((request) => (
                  <FriendRequestCard
                    key={request.id}
                    request={request}
                    onAccept={handleAcceptRequest}
                    onDecline={handleDeclineRequest}
                  />
                ))
              )}
            </View>
          </ScrollView>
        )}
      </View>

      {user && (
        <AddFriendModal
          visible={showAddFriendModal}
          onClose={() => setShowAddFriendModal(false)}
          currentUser={user}
          onFriendRequestSent={loadData}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VibraniumTheme.colors.background,
  },
  header: {
    paddingHorizontal: VibraniumTheme.spacing.lg,
    paddingTop: 60,
    paddingBottom: VibraniumTheme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: VibraniumTheme.colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    ...VibraniumTheme.typography.h2,
    color: VibraniumTheme.colors.text,
  },
  addButton: {
    backgroundColor: VibraniumTheme.colors.primary,
    paddingHorizontal: VibraniumTheme.spacing.md,
    paddingVertical: VibraniumTheme.spacing.xs,
    borderRadius: VibraniumTheme.borderRadius.md,
  },
  addButtonText: {
    ...VibraniumTheme.typography.bodySmall,
    color: VibraniumTheme.colors.text,
    fontWeight: '600',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: VibraniumTheme.colors.surface,
    margin: VibraniumTheme.spacing.lg,
    borderRadius: VibraniumTheme.borderRadius.md,
    padding: VibraniumTheme.spacing.xs,
  },
  tab: {
    flex: 1,
    paddingVertical: VibraniumTheme.spacing.sm,
    alignItems: 'center',
    borderRadius: VibraniumTheme.borderRadius.sm,
  },
  activeTab: {
    backgroundColor: VibraniumTheme.colors.primary,
  },
  tabText: {
    color: VibraniumTheme.colors.textMuted,
    fontSize: VibraniumTheme.typography.bodySmall.fontSize,
    fontWeight: '500',
  },
  activeTabText: {
    color: VibraniumTheme.colors.text,
  },
  tabContent: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: VibraniumTheme.spacing.lg,
  },
  section: {
    marginBottom: VibraniumTheme.spacing.xl,
    marginTop: VibraniumTheme.spacing.lg,
  },
  sectionTitle: {
    ...VibraniumTheme.typography.h4,
    color: VibraniumTheme.colors.text,
    marginBottom: VibraniumTheme.spacing.md,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: VibraniumTheme.spacing.xl,
  },
  emptyStateTitle: {
    ...VibraniumTheme.typography.h4,
    color: VibraniumTheme.colors.text,
    marginBottom: VibraniumTheme.spacing.xs,
    textAlign: 'center',
  },
  emptyStateText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  errorText: {
    color: '#ff4444',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 100,
  },
});
