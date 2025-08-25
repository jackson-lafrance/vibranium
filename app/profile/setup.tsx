import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useAuthContext } from '../../hooks/useAuthContext';

export default function ProfileSetup() {
  const { user, userProfile, updateProfile } = useAuthContext();
  const [heightCm, setHeightCm] = useState(userProfile?.heightCm?.toString() || '');
  const [weightKg, setWeightKg] = useState(userProfile?.weightKg?.toString() || '');
  const [age, setAge] = useState(userProfile?.age?.toString() || '');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>(userProfile?.gender || 'male');
  const [experienceLevel, setExperienceLevel] = useState<'beginner' | 'intermediate' | 'advanced'>(userProfile?.experienceLevel || 'beginner');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!heightCm || !weightKg || !age || !experienceLevel) {
      Alert.alert('Missing Information', 'Please fill in all fields (including experience level).');
      return;
    }

    const height = parseFloat(heightCm);
    const weight = parseFloat(weightKg);
    const ageNum = parseInt(age);

    if (height < 100 || height > 250) {
      Alert.alert('Invalid Height', 'Please enter a height between 100-250 cm.');
      return;
    }

    if (weight < 30 || weight > 300) {
      Alert.alert('Invalid Weight', 'Please enter a weight between 30-300 kg.');
      return;
    }

    if (ageNum < 13 || ageNum > 120) {
      Alert.alert('Invalid Age', 'Please enter an age between 13-120 years.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        heightCm: height,
        weightKg: weight,
        age: ageNum,
  gender,
  experienceLevel,
      });
      
      Alert.alert('Profile Updated', 'Your profile has been updated for accurate calorie calculations!', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      console.error('Error updating profile:', error);
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleSave} disabled={saving}>
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Complete Your Profile</Text>
        <Text style={styles.subtitle}>
          Help us calculate accurate calorie burn for your workouts
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Physical Information</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Height (cm)</Text>
            <TextInput
              style={styles.input}
              value={heightCm}
              onChangeText={setHeightCm}
              keyboardType="numeric"
              placeholder="170"
              placeholderTextColor="#666666"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Weight (kg)</Text>
            <TextInput
              style={styles.input}
              value={weightKg}
              onChangeText={setWeightKg}
              keyboardType="decimal-pad"
              placeholder="70"
              placeholderTextColor="#666666"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Age</Text>
            <TextInput
              style={styles.input}
              value={age}
              onChangeText={setAge}
              keyboardType="numeric"
              placeholder="25"
              placeholderTextColor="#666666"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Gender</Text>
            <View style={styles.genderButtons}>
              <TouchableOpacity
                style={[styles.genderButton, gender === 'male' && styles.genderButtonSelected]}
                onPress={() => setGender('male')}
              >
                <Text style={[styles.genderButtonText, gender === 'male' && styles.genderButtonTextSelected]}>
                  Male
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.genderButton, gender === 'female' && styles.genderButtonSelected]}
                onPress={() => setGender('female')}
              >
                <Text style={[styles.genderButtonText, gender === 'female' && styles.genderButtonTextSelected]}>
                  Female
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.genderButton, gender === 'other' && styles.genderButtonSelected]}
                onPress={() => setGender('other')}
              >
                <Text style={[styles.genderButtonText, gender === 'other' && styles.genderButtonTextSelected]}>
                  Other
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Training Experience</Text>
            <View style={styles.genderButtons}>
              {(['beginner','intermediate','advanced'] as const).map(level => (
                <TouchableOpacity
                  key={level}
                  style={[styles.genderButton, experienceLevel === level && styles.genderButtonSelected]}
                  onPress={() => setExperienceLevel(level)}
                >
                  <Text style={[styles.genderButtonText, experienceLevel === level && styles.genderButtonTextSelected]}>
                    {level.charAt(0).toUpperCase()+level.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Why do we need this?</Text>
          <Text style={styles.infoText}>
            • More accurate calorie burn calculations{'\n'}
            • Personalized workout metrics{'\n'}
            • Better fitness tracking{'\n'}
            • Your data stays private and secure
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  backText: {
    fontSize: 24,
    color: '#FFFFFF',
    fontWeight: '300',
  },
  saveText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '300',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#CCCCCC',
    marginBottom: 32,
    lineHeight: 22,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    color: '#CCCCCC',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#111111',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#333333',
  },
  genderButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  genderButton: {
    flex: 1,
    backgroundColor: '#111111',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333333',
  },
  genderButtonSelected: {
    backgroundColor: '#333333',
    borderColor: '#FFFFFF',
  },
  genderButtonText: {
    fontSize: 14,
    color: '#CCCCCC',
    fontWeight: '500',
  },
  genderButtonTextSelected: {
    color: '#FFFFFF',
  },
  infoCard: {
    backgroundColor: '#111111',
    borderRadius: 12,
    padding: 20,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: '#CCCCCC',
    lineHeight: 20,
  },
});
