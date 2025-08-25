import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { WorkoutSession, WorkoutSessionService, CompletedExercise, CompletedSet } from '../services/workoutSessionService';
import { useAuthContext } from '../hooks/useAuthContext';

// Back Arrow Icon
const BackIcon = ({ size = 24, color = '#FFFFFF' }) => (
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

// Edit Icon
const EditIcon = ({ size = 20, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="m18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Save Icon
const SaveIcon = ({ size = 20, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M17 21v-8H7v8M7 3v5h8"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Trash Icon
const TrashIcon = ({ size = 20, color = '#FF6B6B' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

interface WorkoutSessionModalProps {
  session: WorkoutSession | null;
  visible: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

export default function WorkoutSessionModal({ 
  session, 
  visible, 
  onClose, 
  onUpdate 
}: WorkoutSessionModalProps) {
  const { user } = useAuthContext();
  const [editing, setEditing] = useState(false);
  const [loading, setSaving] = useState(false);
  const [workoutName, setWorkoutName] = useState('');
  const [workoutDescription, setWorkoutDescription] = useState('');
  const [duration, setDuration] = useState(0);
  const [exercises, setExercises] = useState<CompletedExercise[]>([]);

  useEffect(() => {
    if (session) {
      setWorkoutName(session.workoutName);
      setWorkoutDescription(session.workoutDescription || '');
      setDuration(session.duration);
      setExercises([...session.exercises]);
    }
  }, [session]);

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { 
      weekday: 'long',
      year: 'numeric',
      month: 'long', 
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const formatDistance = (meters: number): string => {
    if (!meters || isNaN(meters)) return '0.00 km';
    const km = meters / 1000;
    return `${km.toFixed(2)} km`;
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

  const formatElevation = (meters: number): string => {
    if (!meters || isNaN(meters)) return '0 m';
    return `${Math.round(meters)} m`;
  };

  const handleSave = async () => {
    if (!session?.id || !user) return;

    try {
      setSaving(true);
      await WorkoutSessionService.updateWorkoutSession(session.id, {
        workoutName,
        workoutDescription,
        duration,
        exercises,
      });
      
      setEditing(false);
      onUpdate();
      Alert.alert('Success', 'Workout session updated successfully!');
    } catch (error) {
      console.error('Error updating session:', error);
      Alert.alert('Error', 'Failed to update workout session');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Workout Session',
      'Are you sure you want to delete this workout session? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (!session?.id) return;
            
            try {
              setSaving(true);
              await WorkoutSessionService.deleteWorkoutSession(session.id);
              onUpdate();
              onClose();
              Alert.alert('Success', 'Workout session deleted successfully!');
            } catch (error) {
              console.error('Error deleting session:', error);
              Alert.alert('Error', 'Failed to delete workout session');
            } finally {
              setSaving(false);
            }
          }
        }
      ]
    );
  };

  const updateExerciseName = (exerciseIndex: number, name: string) => {
    const newExercises = [...exercises];
    newExercises[exerciseIndex] = { ...newExercises[exerciseIndex], name };
    setExercises(newExercises);
  };

  const updateSetData = (exerciseIndex: number, setIndex: number, field: 'reps' | 'weight', value: string) => {
    const newExercises = [...exercises];
    const newSets = [...newExercises[exerciseIndex].sets];
    newSets[setIndex] = { ...newSets[setIndex], [field]: value };
    newExercises[exerciseIndex] = { ...newExercises[exerciseIndex], sets: newSets };
    setExercises(newExercises);
  };

  const toggleSetCompleted = (exerciseIndex: number, setIndex: number) => {
    const newExercises = [...exercises];
    const newSets = [...newExercises[exerciseIndex].sets];
    const currentSet = newSets[setIndex];
    
    // Only allow checking sets, not unchecking (can only add progress, not remove it)
    if (!currentSet.completed) {
      newSets[setIndex] = { ...newSets[setIndex], completed: true };
      
      // Update completed sets count
      const completedCount = newSets.filter(set => set.completed).length;
      newExercises[exerciseIndex] = { 
        ...newExercises[exerciseIndex], 
        sets: newSets,
        completedSets: completedCount
      };
      setExercises(newExercises);
    }
  };

  if (!session) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backButton}>
            <BackIcon />
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Workout Details</Text>
          </View>

          <View style={styles.headerActions}>
            {editing ? (
              <TouchableOpacity 
                onPress={handleSave} 
                style={styles.actionButton}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <SaveIcon />
                )}
              </TouchableOpacity>
            ) : (
              /* Only show edit button for non-Strava workouts */
              !session.imported && (
                <TouchableOpacity onPress={() => setEditing(true)} style={styles.actionButton}>
                  <EditIcon />
                </TouchableOpacity>
              )
            )}
            
            <TouchableOpacity onPress={handleDelete} style={styles.actionButton}>
              <TrashIcon />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Workout Info */}
          <View style={styles.infoSection}>
            {editing && !session.imported ? (
              <>
                <TextInput
                  style={styles.titleInput}
                  value={workoutName}
                  onChangeText={setWorkoutName}
                  placeholder="Workout name"
                  placeholderTextColor="#666"
                />
                <TextInput
                  style={styles.descriptionInput}
                  value={workoutDescription}
                  onChangeText={setWorkoutDescription}
                  placeholder="Add a description..."
                  placeholderTextColor="#666"
                  multiline
                  numberOfLines={3}
                />
              </>
            ) : (
              <>
                <Text style={styles.workoutTitle}>{session.workoutName}</Text>
                {session.workoutDescription && session.workoutDescription.length > 0 && (
                  <Text style={styles.workoutDescription}>{session.workoutDescription}</Text>
                )}
              </>
            )}
            
            <Text style={styles.dateText}>{formatDate(session.completedAt)}</Text>
            
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{formatDuration(duration)}</Text>
                <Text style={styles.statLabel}>Duration</Text>
              </View>
              
              {session.workoutType === 'cardio' ? (
                <>
                  {session.distance != null && session.distance > 0 && (
                    <View style={styles.statItem}>
                      <Text style={styles.statValue}>{formatDistance(session.distance)}</Text>
                      <Text style={styles.statLabel}>Distance</Text>
                    </View>
                  )}
                  {session.averageSpeed != null && session.averageSpeed > 0 && (
                    <View style={styles.statItem}>
                      <Text style={styles.statValue}>{formatPace(session.averageSpeed)}</Text>
                      <Text style={styles.statLabel}>Pace</Text>
                    </View>
                  )}
                  {session.calories != null && session.calories > 0 && (
                    <View style={styles.statItem}>
                      <Text style={styles.statValue}>{session.calories}</Text>
                      <Text style={styles.statLabel}>Calories</Text>
                    </View>
                  )}
                </>
              ) : (
                <>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{session.completedSets}</Text>
                    <Text style={styles.statLabel}>Sets Completed</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{exercises.length}</Text>
                    <Text style={styles.statLabel}>Exercises</Text>
                  </View>
                </>
              )}
            </View>
          </View>

          {/* Content Section - Different for Strength vs Cardio */}
          {session.workoutType === 'cardio' ? (
            /* Cardio - Simple layout, no activity details section */
            null
          ) : (
            /* Strength Workout Exercises */
            <View style={styles.exercisesSection}>
              <Text style={styles.sectionTitle}>Exercises</Text>
              
              {exercises.map((exercise, exerciseIndex) => (
                <View key={exerciseIndex} style={styles.exerciseCard}>
                  {editing ? (
                    <TextInput
                      style={styles.exerciseNameInput}
                      value={exercise.name}
                      onChangeText={(text) => updateExerciseName(exerciseIndex, text)}
                      placeholder="Exercise name"
                      placeholderTextColor="#666"
                    />
                  ) : (
                    <Text style={styles.exerciseName}>{exercise.name}</Text>
                  )}

                  {/* Sets Header */}
                  <View style={styles.setsHeader}>
                    <Text style={styles.setHeaderText}>SET</Text>
                    <Text style={styles.setHeaderText}>REPS</Text>
                    <Text style={styles.setHeaderText}>WEIGHT</Text>
                    <Text style={styles.setHeaderText}>
                      <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M20 6L9 17L4 12"
                          stroke="#FFFFFF"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </Text>
                  </View>

                  {/* Sets */}
                  {exercise.sets.map((set, setIndex) => (
                    <View key={setIndex} style={styles.setRow}>
                      <Text style={styles.setNumber}>{setIndex + 1}</Text>
                      
                      {editing ? (
                        <>
                          <TextInput
                            style={styles.setInput}
                            value={set.reps}
                            onChangeText={(text) => updateSetData(exerciseIndex, setIndex, 'reps', text)}
                            keyboardType="numeric"
                            textAlign="center"
                          />
                          <TextInput
                            style={styles.setInput}
                            value={set.weight}
                            onChangeText={(text) => updateSetData(exerciseIndex, setIndex, 'weight', text)}
                            keyboardType="numeric"
                            textAlign="center"
                          />
                        </>
                      ) : (
                        <>
                          <Text style={styles.setValue}>{set.reps}</Text>
                          <Text style={styles.setValue}>{set.weight}</Text>
                        </>
                      )}
                      
                      <TouchableOpacity
                        onPress={() => editing && !set.completed && toggleSetCompleted(exerciseIndex, setIndex)}
                        style={[
                          styles.checkButton,
                          set.completed && styles.checkButtonCompleted,
                          !editing && styles.checkButtonDisabled,
                          editing && set.completed && styles.checkButtonLockedCompleted
                        ]}
                        disabled={!editing || set.completed}
                      >
                        <View style={[
                          styles.checkButtonIcon,
                          set.completed && styles.checkButtonIconCompleted
                        ]}>
                          <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                            <Path
                              d="M20 6L9 17L4 12"
                              stroke={set.completed ? "#000000" : "#666666"}
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </Svg>
                        </View>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          )}
          
          {/* Strava Import Info - Bottom of modal for all workouts */}
          {session.imported === true && (
            <View style={styles.importedInfo}>
              <Text style={styles.importedText}>📱 Imported from Strava</Text>
              {session.importedAt != null && (
                <Text style={styles.importedDate}>
                  {session.importedAt.toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit'
                  })}
                </Text>
              )}
            </View>
          )}
        </ScrollView>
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
    borderBottomColor: '#333',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  infoSection: {
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  workoutTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  workoutDescription: {
    fontSize: 16,
    color: '#AAAAAA',
    marginBottom: 12,
    lineHeight: 22,
  },
  titleInput: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    backgroundColor: 'transparent',
    marginBottom: 8,
    padding: 0,
  },
  descriptionInput: {
    fontSize: 16,
    color: '#AAAAAA',
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    textAlignVertical: 'top',
  },
  dateText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
  },
  exercisesSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  exerciseCard: {
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  exerciseName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  exerciseNameInput: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    backgroundColor: 'transparent',
    marginBottom: 16,
    padding: 0,
  },
  setsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    marginBottom: 8,
  },
  setHeaderText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    textAlign: 'center',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  setNumber: {
    flex: 1,
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  setValue: {
    flex: 1,
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  setInput: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    color: '#FFFFFF',
    padding: 8,
    borderRadius: 6,
    marginHorizontal: 4,
    fontSize: 16,
    textAlign: 'center',
  },
  checkButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    flex: 1,
  },
  checkButtonCompleted: {
    backgroundColor: '#666666',
  },
  checkButtonLockedCompleted: {
    backgroundColor: '#666666',
    opacity: 0.8,
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  checkButtonDisabled: {
    opacity: 0.6,
  },
  checkButtonIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkButtonIconCompleted: {
    backgroundColor: '#666666',
  },
  // Cardio-specific styles
  activityTypeContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  activityTypeBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 8,
  },
  activityTypeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  cardioStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  cardioStatItem: {
    width: '48%',
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
  },
  cardioStatLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  cardioStatValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  importedInfo: {
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    alignItems: 'center',
  },
  importedText: {
    fontSize: 12,
    color: '#FC4C02',
    fontWeight: '500',
  },
  importedDate: {
    fontSize: 10,
    color: '#666',
    marginTop: 4,
  },
});
