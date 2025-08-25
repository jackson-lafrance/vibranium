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
import { userService, UserProfile } from '../services/userService';
import { TextInput } from 'react-native';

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
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [savingLoads, setSavingLoads] = useState(false);
  const [loadConfigDraft, setLoadConfigDraft] = useState<{[k:string]: string}>({});

  useEffect(() => {
    if (isConnected) {
      loadLastSyncDate();
    }
    if (user) {
      userService.getUserProfile(user.uid).then(p => {
        if (p) {
          setProfile(p as UserProfile);
          const cfg = p.loadPercentageConfig || {};
          setLoadConfigDraft({
            squat: (cfg.squat ?? 0.6).toString(),
            deadlift: (cfg.deadlift ?? 0.7).toString(),
            bench: (cfg.bench ?? 0.5).toString(),
            press: (cfg.press ?? 0.3).toString(),
            row: (cfg.row ?? 0.4).toString(),
            lunge: (cfg.lunge ?? 0.3).toString(),
          });
        }
      }).catch(e=>console.warn('profile load error', e));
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

  const handleSaveLoadPercents = async () => {
    if (!user) return;
    setSavingLoads(true);
    try {
      const parsed: any = {};
      Object.entries(loadConfigDraft).forEach(([k,v]) => {
        const num = parseFloat(v);
        if (!isNaN(num) && num > 0 && num < 2) parsed[k] = parseFloat(num.toFixed(3));
      });
      await userService.updateUserProfile(user.uid, { loadPercentageConfig: { ...parsed, updatedAt: Date.now() } });
      const updated = await userService.getUserProfile(user.uid);
      setProfile(updated);
      Alert.alert('Saved', 'AI load percentages updated');
    } catch (e) {
      Alert.alert('Error', 'Failed to save load percentages');
    } finally {
      setSavingLoads(false);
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

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AI Load % (fraction of bodyweight)</Text>
          <Text style={styles.helperText}>Adjust base multipliers used when AI estimates starting weights. Typical range 0.2 - 1.2. Leave blanks for defaults.</Text>
          {['squat','deadlift','bench','press','row','lunge'].map(key => (
            <View key={key} style={styles.loadRow}>
              <Text style={styles.loadLabel}>{key}</Text>
              <TextInput
                style={styles.loadInput}
                keyboardType="decimal-pad"
                value={loadConfigDraft[key] ?? ''}
                onChangeText={(t)=> setLoadConfigDraft(d=>({...d,[key]:t}))}
                placeholder="0.60"
              />
            </View>
          ))}
          <TouchableOpacity style={[styles.connectButton, styles.saveButton]} disabled={savingLoads} onPress={handleSaveLoadPercents}>
            {savingLoads ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.connectButtonText}>Save Load %</Text>}
          </TouchableOpacity>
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
  helperText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  loadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 6,
  },
  loadLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    textTransform: 'capitalize'
  },
  loadInput: {
    width: 70,
    borderWidth: 1,
    borderColor: '#ccc',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    textAlign: 'center'
  },
  saveButton: {
    backgroundColor: '#007AFF',
    marginTop: 8,
  }
});