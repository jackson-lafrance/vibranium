import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { router, useLocalSearchParams } from 'expo-router';
import { WorkoutService, Workout, WorkoutExercise } from '../../services/workoutService';
import { WorkoutSessionService, CompletedExercise, CompletedSet } from '../../services/workoutSessionService';
import { useAuthContext } from '../../hooks/useAuthContext';

interface SessionExercise {
  id: string;
  name: string;
  sets: Array<{
    id: string;
    reps: string;
    weight: string;
    completed: boolean;
  }>;
}

export default function WorkoutSession() {
  const { user } = useAuthContext();
  const { workoutId } = useLocalSearchParams<{ workoutId: string }>();
  const [workoutTitle, setWorkoutTitle] = useState('New Workout');
  const [workoutDescription, setWorkoutDescription] = useState('');
  const [exercises, setExercises] = useState<SessionExercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [startTime] = useState(new Date());
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [tempTitle, setTempTitle] = useState('');
  const [tempDescription, setTempDescription] = useState('');
  const lastTapRef = useRef<number>(0);
  
  // Load workout data if workoutId is provided
  useEffect(() => {
    const loadWorkout = async () => {
      if (!workoutId || Array.isArray(workoutId)) return;

      try {
        setLoading(true);
        const workout = await WorkoutService.getWorkout(workoutId);
        
        if (workout) {
          setWorkoutTitle(workout.name);
          
          // Convert workout exercises to session exercises
          const sessionExercises: SessionExercise[] = workout.exercises.map(ex => {
            console.log('Processing exercise in session:', JSON.stringify(ex, null, 2));
            let sets;
            
            if (ex.sets && Array.isArray(ex.sets)) {
              // New format - sets is already an array
              console.log('Session: Using new format - sets is array');
              sets = ex.sets.map((set, index) => ({
                id: `${ex.id}_set_${index + 1}`,
                reps: set.reps,
                weight: set.weight,
                completed: false,
              }));
            } else if (typeof ex.sets === 'number') {
              // Old format - sets is a number, convert to array
              console.log('Session: Using old format - converting sets number to array');
              const reps = (ex as any).reps || '10';
              const weight = (ex as any).weight || '0';
              
              sets = Array.from({ length: ex.sets }, (_, index) => ({
                id: `${ex.id}_set_${index + 1}`,
                reps: reps,
                weight: weight,
                completed: false,
              }));
            } else {
              // Fallback - sets is undefined or invalid, create default
              console.log('Session: Using fallback - sets is undefined or invalid');
              const reps = (ex as any).reps || '10';
              const weight = (ex as any).weight || '0';
              
              sets = Array.from({ length: 3 }, (_, index) => ({
                id: `${ex.id}_set_${index + 1}`,
                reps: reps,
                weight: weight,
                completed: false,
              }));
            }

            return {
              id: ex.id,
              name: ex.name,
              sets: sets
            };
          });
          
          setExercises(sessionExercises);
        } else {
          Alert.alert('Error', 'Workout not found');
          router.back();
        }
      } catch (error) {
        console.error('Error loading workout:', error);
        Alert.alert('Error', 'Failed to load workout');
        router.back();
      } finally {
        setLoading(false);
      }
    };

    loadWorkout();
  }, [workoutId]);

  // Update current time every second for workout duration
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Format workout duration
  const formatDuration = () => {
    const diff = Math.floor((currentTime.getTime() - startTime.getTime()) / 1000);
    const hours = Math.floor(diff / 3600);
    const minutes = Math.floor((diff % 3600) / 60);
    const seconds = diff % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const addExercise = () => {
    const newExercise: SessionExercise = {
      id: Date.now().toString(),
      name: '',
      sets: [{
        id: `${Date.now()}_set_1`,
        reps: '0',
        weight: '0',
        completed: false,
      }],
    };
    setExercises([...exercises, newExercise]);
  };

  const removeExercise = (exerciseId: string) => {
    setExercises(exercises.filter(ex => ex.id !== exerciseId));
  };

  const updateExerciseName = (exerciseId: string, name: string) => {
    setExercises(exercises.map(ex =>
      ex.id === exerciseId ? { ...ex, name } : ex
    ));
  };

  const addSet = (exerciseId: string) => {
    setExercises(exercises.map(ex =>
      ex.id === exerciseId
        ? {
            ...ex,
            sets: [...ex.sets, {
              id: `${exerciseId}_set_${ex.sets.length + 1}`,
              reps: '0',
              weight: '0',
              completed: false,
            }]
          }
        : ex
    ));
  };

  const removeSet = (exerciseId: string, setId: string) => {
    setExercises(exercises.map(ex =>
      ex.id === exerciseId
        ? { ...ex, sets: ex.sets.filter(set => set.id !== setId) }
        : ex
    ));
  };

  const updateSet = (exerciseId: string, setId: string, field: 'reps' | 'weight', value: string) => {
    setExercises(exercises.map(ex =>
      ex.id === exerciseId
        ? {
            ...ex,
            sets: ex.sets.map(set =>
              set.id === setId ? { ...set, [field]: value } : set
            )
          }
        : ex
    ));
  };

  const toggleSetCompleted = (exerciseId: string, setId: string) => {
    setExercises(exercises.map(ex =>
      ex.id === exerciseId
        ? {
            ...ex,
            sets: ex.sets.map(set =>
              set.id === setId ? { ...set, completed: !set.completed } : set
            )
          }
        : ex
    ));
  };

  const checkAllSets = (exerciseId: string) => {
    setExercises(exercises.map(ex =>
      ex.id === exerciseId
        ? {
            ...ex,
            sets: ex.sets.map(set => ({ ...set, completed: true }))
          }
        : ex
    ));
  };

  const handleTitleDoublePress = () => {
    const now = Date.now();
    const DOUBLE_PRESS_DELAY = 300;
    
    if (lastTapRef.current && (now - lastTapRef.current) < DOUBLE_PRESS_DELAY) {
      setTempTitle(workoutTitle);
      setIsEditingTitle(true);
    } else {
      lastTapRef.current = now;
    }
  };

  const saveTitleEdit = () => {
    if (tempTitle.trim()) {
      setWorkoutTitle(tempTitle.trim());
    }
    setIsEditingTitle(false);
  };

  const cancelTitleEdit = () => {
    setIsEditingTitle(false);
    setTempTitle('');
  };

  const handleDescriptionDoublePress = () => {
    setTempDescription(workoutDescription);
    setIsEditingDescription(true);
  };

  const saveDescriptionEdit = () => {
    setWorkoutDescription(tempDescription);
    setIsEditingDescription(false);
  };

  const cancelDescriptionEdit = () => {
    setIsEditingDescription(false);
    setTempDescription('');
  };

  const saveWorkoutSession = async () => {
    if (!user?.uid) return;

    try {
      const duration = Math.floor((currentTime.getTime() - startTime.getTime()) / 1000);
      
      const completedExercises: CompletedExercise[] = exercises.map(ex => {
        const completedSets = ex.sets.filter(set => set.completed);
        const convertedSets: CompletedSet[] = ex.sets.map(set => ({
          exerciseName: ex.name,
          reps: set.reps,
          weight: set.weight,
          completed: set.completed,
        }));

        return {
          name: ex.name,
          sets: convertedSets,
          completedSets: completedSets.length,
          totalSets: ex.sets.length,
        };
      });

      const totalSets = exercises.reduce((total, ex) => total + ex.sets.length, 0);
      const completedSetsCount = exercises.reduce((total, ex) => 
        total + ex.sets.filter(set => set.completed).length, 0
      );

      const workoutSession = {
        workoutName: workoutTitle,
        workoutType: 'strength' as const,
        exercises: completedExercises,
        duration: duration,
        completedAt: new Date(),
        userId: user.uid,
        totalSets: totalSets,
        completedSets: completedSetsCount,
        // Only include workoutDescription if it has a value
        ...(workoutDescription && workoutDescription.trim() && { workoutDescription: workoutDescription.trim() }),
      };      
      await WorkoutSessionService.saveWorkoutSession(workoutSession, user);
    } catch (error) {
      console.error('Error saving workout session:', error);
      throw error;
    }
  };

  const finishWorkout = async () => {
    try {
      setLoading(true);
      await saveWorkoutSession();
      
      // Update the original workout with the completed set values
      if (workoutId && !Array.isArray(workoutId)) {
        await updateOriginalWorkout();
      }
      
      // Show success - no Strava upload for strength workouts
      // (Strava has limited support for strength training activities)
      Alert.alert('Success', 'Workout session saved!', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      console.error('Error finishing workout:', error);
      Alert.alert('Error', 'Failed to save workout session');
    } finally {
      setLoading(false);
    }
  };

  const updateOriginalWorkout = async () => {
    try {
      const workout = await WorkoutService.getWorkout(workoutId as string);
      if (workout) {
        // Update workout exercises with completed set values
        const updatedExercises = workout.exercises.map(workoutEx => {
          const sessionEx = exercises.find(ex => ex.id === workoutEx.id);
          if (sessionEx) {
            return {
              ...workoutEx,
              sets: workoutEx.sets.map((originalSet, index) => {
                const sessionSet = sessionEx.sets[index];
                return sessionSet ? {
                  ...originalSet,
                  reps: sessionSet.reps,
                  weight: sessionSet.weight
                } : originalSet;
              })
            };
          }
          return workoutEx;
        });

        await WorkoutService.updateWorkout(workoutId as string, {
          name: workout.name,
          description: workout.description,
          exercises: updatedExercises,
          userId: workout.userId,
          createdAt: workout.createdAt,
          lastCompletedAt: workout.lastCompletedAt
        });
      }
    } catch (error) {
      console.error('Error updating original workout:', error);
      // Don't throw here, as we still want to save the session even if workout update fails
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#FFFFFF" style={{ flex: 1 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        
        <View style={styles.headerCenter}>
          {isEditingTitle ? (
            <TextInput
              style={styles.titleInput}
              value={tempTitle}
              onChangeText={setTempTitle}
              onSubmitEditing={saveTitleEdit}
              onBlur={cancelTitleEdit}
              autoFocus
              selectTextOnFocus
            />
          ) : (
            <TouchableOpacity onPress={handleTitleDoublePress}>
              <Text style={styles.headerTitle}>{workoutTitle}</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.duration}>{formatDuration()}</Text>
        </View>
        
        <TouchableOpacity onPress={finishWorkout}>
          <Text style={styles.finishText}>Finish</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Description Section */}
        <View style={styles.descriptionSection}>
          {isEditingDescription ? (
            <TextInput
              style={styles.descriptionInput}
              value={tempDescription}
              onChangeText={setTempDescription}
              onSubmitEditing={saveDescriptionEdit}
              onBlur={cancelDescriptionEdit}
              placeholder="Add a description..."
              placeholderTextColor="#666666"
              multiline
              numberOfLines={3}
              autoFocus
              selectTextOnFocus
            />
          ) : (
            <TouchableOpacity onPress={handleDescriptionDoublePress} style={styles.descriptionTouchable}>
              <Text style={styles.descriptionText}>
                {workoutDescription || "Tap to add description..."}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {exercises.map((exercise) => (
          <View key={exercise.id} style={styles.exerciseCard}>
            <View style={styles.exerciseHeader}>
              <TextInput
                style={styles.exerciseNameInput}
                value={exercise.name}
                onChangeText={(value) => updateExerciseName(exercise.id, value)}
                placeholder="Exercise name"
                placeholderTextColor="#666666"
              />
              <TouchableOpacity onPress={() => removeExercise(exercise.id)}>
                <Text style={styles.removeText}>×</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.setsHeader}>
              <Text style={styles.setHeaderText}>SET</Text>
              <Text style={styles.setHeaderText}>REPS</Text>
              <Text style={styles.setHeaderText}>WEIGHT</Text>
              <TouchableOpacity 
                style={styles.headerCheckButton}
                onPress={() => checkAllSets(exercise.id)}
              >
                <View style={styles.checkAllIcon}>
                  <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M20 6L9 17L4 12"
                      stroke="#FFFFFF"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                  <Text style={styles.setHeaderText}> ALL</Text>
                </View>
              </TouchableOpacity>
            </View>

            {exercise.sets.map((set, index) => (
              <View key={set.id} style={styles.setRow}>
                <Text style={styles.setNumber}>{index + 1}</Text>
                
                <TextInput
                  style={styles.setInput}
                  value={set.reps}
                  onChangeText={(value) => updateSet(exercise.id, set.id, 'reps', value)}
                  keyboardType="numeric"
                />
                
                <TextInput
                  style={styles.setInput}
                  value={set.weight}
                  onChangeText={(value) => updateSet(exercise.id, set.id, 'weight', value)}
                  keyboardType="numeric"
                />
                
                <View style={styles.setActions}>
                  <TouchableOpacity
                    style={[styles.checkButton, set.completed && styles.checkButtonCompleted]}
                    onPress={() => toggleSetCompleted(exercise.id, set.id)}
                  >
                    <View style={[styles.checkButtonIcon, set.completed && styles.checkButtonIconCompleted]}>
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
                  
                  {exercise.sets.length > 1 && (
                    <TouchableOpacity onPress={() => removeSet(exercise.id, set.id)}>
                      <Text style={styles.removeText}>×</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}

            <TouchableOpacity onPress={() => addSet(exercise.id)} style={styles.addSetButton}>
              <Text style={styles.addSetText}>+ Add Set</Text>
            </TouchableOpacity>
          </View>
        ))}

        <TouchableOpacity onPress={addExercise} style={styles.addExerciseButton}>
          <Text style={styles.addExerciseText}>+ Add Exercise</Text>
        </TouchableOpacity>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backText: {
    fontSize: 18,
    color: '#FFFFFF',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  titleInput: {
    fontSize: 18,
    fontWeight: '500',
    color: '#FFFFFF',
    backgroundColor: '#111111',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    textAlign: 'center',
    minWidth: 200,
    borderWidth: 1,
    borderColor: '#333333',
  },
  duration: {
    fontSize: 14,
    color: '#666666',
    marginTop: 4,
  },
  finishText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  exerciseCard: {
    backgroundColor: '#111111',
    borderRadius: 8,
    padding: 20,
    marginBottom: 16,
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  exerciseNameInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '500',
    color: '#FFFFFF',
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
    paddingVertical: 8,
  },
  removeText: {
    fontSize: 20,
    color: '#666666',
    marginLeft: 16,
  },
  setsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
    marginBottom: 12,
  },
  setHeaderText: {
    flex: 1,
    fontSize: 12,
    color: '#666666',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  headerCheckButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  checkAllIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  setNumber: {
    flex: 1,
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  setInput: {
    flex: 1,
    backgroundColor: 'transparent',
    color: '#FFFFFF',
    padding: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
    fontSize: 16,
    textAlign: 'center',
  },
  setActions: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  checkButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#333333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkButtonCompleted: {
    backgroundColor: '#666666',
  },
  checkButtonIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkButtonIconCompleted: {
    backgroundColor: '#666666',
  },
  addSetButton: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 8,
  },
  addSetText: {
    color: '#666666',
    fontSize: 14,
  },
  addExerciseButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#333333',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 20,
    alignItems: 'center',
    marginTop: 20,
  },
  addExerciseText: {
    fontSize: 16,
    color: '#666666',
  },
  descriptionSection: {
    marginHorizontal: 20,
    marginVertical: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
  },
  descriptionTouchable: {
    minHeight: 40,
    justifyContent: 'center',
  },
  descriptionText: {
    fontSize: 14,
    color: '#CCCCCC',
    fontStyle: 'italic',
  },
  descriptionInput: {
    fontSize: 14,
    color: '#FFFFFF',
    backgroundColor: 'transparent',
    textAlignVertical: 'top',
    minHeight: 40,
  },
});
