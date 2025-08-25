import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  SafeAreaView, 
  ScrollView, 
  Alert,
  ActivityIndicator 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from 'expo-router';
import { useStrava } from '../hooks/useStrava';
import { VibraniumTheme } from '../constants/VibraniumTheme';
import { VibraniumCard, VibraniumButton, VibraniumHeader } from '../components/ui';

export default function ProfileScreen() {
  const { user, userProfile, signOut } = useAuth();
  const router = useRouter();
  const { 
    isConnected: isStravaConnected, 
    isLoading: isStravaLoading, 
    connect: connectStrava, 
    disconnect: disconnectStrava,
    athleteProfile,
    importActivities,
    clearAndReimportActivities,
    getLastSyncDate 
  } = useStrava();

  const [lastSyncDate, setLastSyncDate] = useState<Date | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    if (isStravaConnected) {
      loadLastSyncDate();
    }
  }, [isStravaConnected]);

  const loadLastSyncDate = async () => {
    try {
      const date = await getLastSyncDate();
      setLastSyncDate(date);
    } catch (error) {
      console.error('Error loading last sync date:', error);
    }
  };

  const handleStravaConnection = async () => {
    try {
      if (isStravaConnected) {
        Alert.alert(
          'Disconnect from Strava',
          'Are you sure you want to disconnect from Strava? Your imported activities will remain in your timeline.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Disconnect',
              style: 'destructive',
              onPress: async () => {
                await disconnectStrava();
                setLastSyncDate(null);
              }
            }
          ]
        );
      } else {
        const connected = await connectStrava();
        if (connected) {
          await loadLastSyncDate();
          // Wait a moment for tokens to be properly stored, then import
          setTimeout(() => {
            handleAutoImport();
          }, 1000);
        }
      }
    } catch (error) {
      console.error('Strava connection error:', error);
      Alert.alert('Error', 'Failed to connect to Strava. Please try again.');
    }
  };

  const handleClearAndReimport = async () => {
    try {
      Alert.alert(
        'Clear & Re-import Activities',
        'This will delete all existing Strava activities and re-import them with fresh dates. This action cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Clear & Re-import',
            style: 'destructive',
            onPress: async () => {
              try {
                setIsImporting(true);
                const importedCount = await clearAndReimportActivities();
                
                Alert.alert(
                  'Activities Re-imported',
                  `Successfully cleared and re-imported ${importedCount} activities with fresh dates!`,
                  [{ text: 'OK' }]
                );
                
                await loadLastSyncDate();
              } catch (error) {
                console.error('Clear and reimport error:', error);
                Alert.alert('Error', 'Failed to clear and re-import activities. Please try again.');
              } finally {
                setIsImporting(false);
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('Clear and reimport error:', error);
      Alert.alert('Error', 'Failed to clear and re-import activities. Please try again.');
    }
  };

  const handleAutoImport = async () => {
    try {
      setIsImporting(true);
      
      // Double-check connection before importing
      if (!isStravaConnected) {
        console.log('Skipping auto-import: Not connected to Strava');
        return;
      }
      
      const importedCount = await importActivities();
      
      if (importedCount > 0) {
        Alert.alert(
          'Activities Imported',
          `Successfully imported ${importedCount} recent activities from Strava!`,
          [{ text: 'OK' }]
        );
      } else {
        console.log('No new activities to import');
      }
      
      await loadLastSyncDate();
    } catch (error) {
      console.error('Auto import error:', error);
      
      // Check if it's an authentication error
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage.includes('not authenticated') || errorMessage.includes('not connected')) {
        console.log('Authentication error during auto-import - tokens may not be ready yet');
        // Retry once after a longer delay
        setTimeout(async () => {
          try {
            if (isStravaConnected) {
              console.log('Retrying auto-import...');
              const retryCount = await importActivities();
              if (retryCount > 0) {
                await loadLastSyncDate();
              }
            }
          } catch (retryError) {
            console.error('Retry import failed:', retryError);
          }
        }, 3000);
      }
    } finally {
      setIsImporting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      router.replace('/welcome');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const getDisplayName = () => {
    if (userProfile?.firstName && userProfile?.lastName) {
      return `${userProfile.firstName} ${userProfile.lastName}`;
    }
    if (userProfile?.displayName) {
      return userProfile.displayName;
    }
    return user?.email?.split('@')[0] || 'User';
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'Unknown';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString();
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView}>
        <View style={styles.content}>
          <View style={styles.header}>
            <TouchableOpacity 
              style={styles.backButton}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <Text style={styles.title}>Profile</Text>
              <Text style={styles.displayName}>{getDisplayName()}</Text>
            </View>
          </View>

          <View style={styles.profileCard}>
            <Text style={styles.cardTitle}>Profile Information</Text>
            
            <View style={styles.infoRow}>
              <Text style={styles.label}>Email:</Text>
              <Text style={styles.value}>{user?.email}</Text>
            </View>

            {userProfile?.firstName && (
              <View style={styles.infoRow}>
                <Text style={styles.label}>First Name:</Text>
                <Text style={styles.value}>{userProfile.firstName}</Text>
              </View>
            )}

            {userProfile?.lastName && (
              <View style={styles.infoRow}>
                <Text style={styles.label}>Last Name:</Text>
                <Text style={styles.value}>{userProfile.lastName}</Text>
              </View>
            )}

            <View style={styles.infoRow}>
              <Text style={styles.label}>Member Since:</Text>
              <Text style={styles.value}>{formatDate(userProfile?.createdAt)}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.label}>Last Login:</Text>
              <Text style={styles.value}>{formatDate(userProfile?.lastLogin)}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.label}>User ID:</Text>
              <Text style={[styles.value, styles.userId]}>{user?.uid}</Text>
            </View>
          </View>

          <View style={styles.profileCard}>
            <Text style={styles.cardTitle}>Physical Information</Text>
            
            {userProfile?.heightCm && userProfile?.weightKg ? (
              <>
                <View style={styles.infoRow}>
                  <Text style={styles.label}>Height:</Text>
                  <Text style={styles.value}>{userProfile.heightCm} cm</Text>
                </View>
                
                <View style={styles.infoRow}>
                  <Text style={styles.label}>Weight:</Text>
                  <Text style={styles.value}>{userProfile.weightKg} kg</Text>
                </View>
                
                {userProfile.age && (
                  <View style={styles.infoRow}>
                    <Text style={styles.label}>Age:</Text>
                    <Text style={styles.value}>{userProfile.age} years</Text>
                  </View>
                )}
                
                {userProfile.gender && (
                  <View style={styles.infoRow}>
                    <Text style={styles.label}>Gender:</Text>
                    <Text style={styles.value}>{userProfile.gender}</Text>
                  </View>
                )}
                
                <View style={styles.infoRow}>
                  <Text style={styles.label}>BMI:</Text>
                  <Text style={styles.value}>
                    {(userProfile.weightKg / Math.pow(userProfile.heightCm / 100, 2)).toFixed(1)}
                  </Text>
                </View>
              </>
            ) : (
              <View style={styles.incompleteProfile}>
                <Text style={styles.incompleteText}>
                  Complete your physical profile for accurate calorie calculations
                </Text>
                <TouchableOpacity 
                  style={styles.setupButton}
                  onPress={() => router.push('/profile/setup')}
                >
                  <Text style={styles.setupButtonText}>Complete Profile</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          <View style={styles.profileCard}>
            <Text style={styles.cardTitle}>Strava Integration</Text>
            
            <View style={styles.stravaSection}>
              <View style={styles.stravaHeader}>
                <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.172"
                    fill="#FC4C02"
                  />
                </Svg>
                <Text style={styles.stravaTitle}>Strava</Text>
              </View>
              
              {isStravaConnected ? (
                <View style={styles.stravaConnectedInfo}>
                  <Text style={styles.stravaStatus}>
                    Connected as {athleteProfile?.firstname} {athleteProfile?.lastname}
                  </Text>
                  {lastSyncDate && (
                    <Text style={styles.lastSyncText}>
                      Last sync: {lastSyncDate.toLocaleDateString()}
                    </Text>
                  )}
                  {isImporting && (
                    <View style={styles.importingContainer}>
                      <ActivityIndicator size="small" color="#FC4C02" />
                      <Text style={styles.importingText}>Importing activities...</Text>
                    </View>
                  )}
                </View>
              ) : (
                <Text style={styles.stravaDescription}>
                  Connect your Strava account to automatically import your runs, rides, and swims to your timeline.
                </Text>
              )}
              
              <TouchableOpacity
                style={[
                  styles.stravaButton,
                  isStravaConnected ? styles.stravaDisconnectButton : styles.stravaConnectButton
                ]}
                onPress={handleStravaConnection}
                disabled={isStravaLoading || isImporting}
              >
                {isStravaLoading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.stravaButtonText}>
                    {isStravaConnected ? 'Disconnect' : 'Connect Strava'}
                  </Text>
                )}
              </TouchableOpacity>

              {isStravaConnected && (
                <TouchableOpacity
                  style={[styles.stravaButton, styles.stravaReimportButton]}
                  onPress={handleClearAndReimport}
                  disabled={isStravaLoading || isImporting}
                >
                  {isImporting ? (
                    <ActivityIndicator size="small" color="#FC4C02" />
                  ) : (
                    <Text style={styles.stravaReimportButtonText}>
                      Clear & Re-import All Activities
                    </Text>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>

          {userProfile?.heightCm && userProfile?.weightKg && (
            <TouchableOpacity 
              style={styles.editButton}
              onPress={() => router.push('/profile/setup')}
            >
              <Text style={styles.editButtonText}>Update Physical Info</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity 
            style={styles.editButton}
            onPress={() => router.push('/profile/edit')}
          >
            <Text style={styles.editButtonText}>Edit Profile</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.editButton}
            onPress={() => router.push('/settings')}
          >
            <Text style={styles.editButtonText}>Settings</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.signOutButton}
            onPress={handleSignOut}
          >
            <Text style={styles.signOutButtonText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VibraniumTheme.colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: VibraniumTheme.spacing.xl,
    paddingTop: 60,
    paddingBottom: VibraniumTheme.spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: VibraniumTheme.spacing.xl,
    paddingHorizontal: VibraniumTheme.spacing.xs,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: VibraniumTheme.borderRadius.xl,
    backgroundColor: VibraniumTheme.colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: VibraniumTheme.spacing.md,
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    ...VibraniumTheme.typography.h1,
    color: VibraniumTheme.colors.text,
    marginBottom: VibraniumTheme.spacing.xs,
  },
  displayName: {
    ...VibraniumTheme.typography.h5,
    color: VibraniumTheme.colors.primary,
    fontWeight: '500',
  },
  profileCard: {
    backgroundColor: VibraniumTheme.colors.surfaceElevated,
    borderRadius: VibraniumTheme.borderRadius.xl,
    padding: VibraniumTheme.spacing.xl,
    marginBottom: VibraniumTheme.spacing.xl,
    borderWidth: 1,
    borderColor: VibraniumTheme.colors.border,
  },
  cardTitle: {
    ...VibraniumTheme.typography.h4,
    color: VibraniumTheme.colors.text,
    marginBottom: VibraniumTheme.spacing.lg,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: VibraniumTheme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: VibraniumTheme.colors.border,
  },
  label: {
    ...VibraniumTheme.typography.body,
    color: VibraniumTheme.colors.textSecondary,
    fontWeight: '500',
  },
  value: {
    ...VibraniumTheme.typography.body,
    color: VibraniumTheme.colors.text,
    fontWeight: '400',
    flex: 1,
    textAlign: 'right',
  },
  userId: {
    ...VibraniumTheme.typography.caption,
    color: VibraniumTheme.colors.textMuted,
    fontFamily: 'monospace',
  },
  editButton: {
    backgroundColor: VibraniumTheme.colors.primary,
    borderRadius: VibraniumTheme.borderRadius.lg,
    paddingVertical: VibraniumTheme.spacing.md,
    alignItems: 'center',
    marginBottom: VibraniumTheme.spacing.md,
  },
  editButtonText: {
    ...VibraniumTheme.typography.button,
    color: VibraniumTheme.colors.text,
  },
  signOutButton: {
    backgroundColor: VibraniumTheme.colors.error,
    borderRadius: VibraniumTheme.borderRadius.lg,
    paddingVertical: VibraniumTheme.spacing.md,
    alignItems: 'center',
  },
  signOutButtonText: {
    ...VibraniumTheme.typography.button,
    color: VibraniumTheme.colors.text,
  },
  incompleteProfile: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  incompleteText: {
    fontSize: 14,
    color: '#CCCCCC',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20,
  },
  setupButton: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  setupButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  stravaSection: {
    marginTop: 16,
  },
  stravaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  stravaTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 8,
  },
  stravaConnectedInfo: {
    marginBottom: 16,
  },
  stravaStatus: {
    fontSize: 14,
    color: '#00C851',
    fontWeight: '500',
    marginBottom: 4,
  },
  lastSyncText: {
    fontSize: 12,
    color: '#CCCCCC',
  },
  importingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  importingText: {
    fontSize: 12,
    color: '#FC4C02',
    marginLeft: 8,
  },
  stravaDescription: {
    fontSize: 14,
    color: '#CCCCCC',
    lineHeight: 20,
    marginBottom: 16,
  },
  stravaButton: {
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: 'center',
  },
  stravaConnectButton: {
    backgroundColor: '#FC4C02',
  },
  stravaDisconnectButton: {
    backgroundColor: '#dc3545',
  },
  stravaButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  stravaReimportButton: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#FC4C02',
    marginTop: 8,
  },
  stravaReimportButtonText: {
    color: '#FC4C02',
    fontSize: 14,
    fontWeight: '600',
  },
});
