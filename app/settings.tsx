import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { router } from 'expo-router';
import { useStrava } from '../hooks/useStrava';
import { useAuthContext } from '../hooks/useAuthContext';

export default function Settings() {
  const { user } = useAuthContext();
  const { 
    isConnected, 
    isLoading, 
    connect, 
    disconnect, 
    athleteProfile,
    importActivities,
    syncActivities,
    getLastSyncDate 
  } = useStrava();

  const [lastSyncDate, setLastSyncDate] = useState<Date | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    if (isConnected) {
      loadLastSyncDate();
    }
  }, [isConnected]);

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
      if (isConnected) {
        Alert.alert(
          'Disconnect from Strava',
          'Are you sure you want to disconnect from Strava?',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Disconnect',
              style: 'destructive',
              onPress: async () => {
                await disconnect();
                setLastSyncDate(null);
              }
            }
          ]
        );
      } else {
        const connected = await connect();
        if (connected) {
          await loadLastSyncDate();
        }
      }
    } catch (error) {
      console.error('Strava connection error:', error);
      Alert.alert('Error', 'Failed to connect to Strava. Please try again.');
    }
  };

  const handleImportActivities = async () => {
    if (!isConnected) return;

    Alert.alert(
      'Import Strava Activities',
      'This will import your recent runs, rides, and swims from Strava. What would you like to import?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Recent (30 days)',
          onPress: () => performImport(false)
        },
        {
          text: 'All Activities',
          onPress: () => performImport(true)
        }
      ]
    );
  };

  const performImport = async (fullSync: boolean) => {
    try {
      setIsImporting(true);
      
      let importedCount: number;
      
      if (fullSync) {
        // Import all activities from 90 days ago
        const sinceDate = new Date(Date.now() - (90 * 24 * 60 * 60 * 1000));
        importedCount = await syncActivities(sinceDate);
      } else {
        // Import recent activities only
        importedCount = await importActivities();
      }

      await loadLastSyncDate();

      Alert.alert(
        'Import Complete',
        `Successfully imported ${importedCount} activities from Strava!`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Import error:', error);
      Alert.alert('Import Failed', 'Failed to import activities from Strava. Please try again.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 18l-6-6 6-6"
              stroke="#000"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Integrations</Text>
          
          <View style={styles.settingItem}>
            <View style={styles.settingInfo}>
              <View style={styles.settingHeader}>
                <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 2L2 7v10c0 5.55 3.84 9.95 9 11 5.16-1.05 9-5.45 9-11V7l-10-5z"
                    stroke="#FC4C02"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="#FC4C02"
                  />
                </Svg>
                <Text style={styles.settingTitle}>Strava</Text>
              </View>
              <Text style={styles.settingDescription}>
                {isConnected 
                  ? `Connected as ${athleteProfile?.firstname} ${athleteProfile?.lastname}${lastSyncDate ? `\nLast sync: ${lastSyncDate.toLocaleDateString()}` : ''}`
                  : 'Connect to import your runs, rides, and swims from Strava'
                }
              </Text>
            </View>
            
            <TouchableOpacity
              style={[
                styles.connectButton,
                isConnected ? styles.connectedButton : styles.disconnectedButton
              ]}
              onPress={handleStravaConnection}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.connectButtonText}>
                  {isConnected ? 'Disconnect' : 'Connect'}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {isConnected && (
            <View style={styles.settingItem}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>Import Activities</Text>
                <Text style={styles.settingDescription}>
                  Import your runs, rides, and swims from Strava to your timeline
                </Text>
              </View>
              
              <TouchableOpacity
                style={[styles.connectButton, styles.importButton]}
                onPress={handleImportActivities}
                disabled={isImporting}
              >
                {isImporting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.connectButtonText}>Import</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          
          <View style={styles.settingItem}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Email</Text>
              <Text style={styles.settingDescription}>{user?.email}</Text>
            </View>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1a1a1a',
    marginLeft: 8,
  },
  settingDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  connectButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 80,
    alignItems: 'center',
  },
  connectedButton: {
    backgroundColor: '#dc3545',
  },
  disconnectedButton: {
    backgroundColor: '#FC4C02',
  },
  importButton: {
    backgroundColor: '#007AFF',
  },
  connectButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
});