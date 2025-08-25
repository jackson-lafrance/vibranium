import React, { useState, useEffect } from 'react';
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
import { router, useLocalSearchParams } from 'expo-router';
import { WorkoutService, WorkoutExercise as WorkoutExerciseType, WorkoutSet } from '../../services/workoutService';
import { useAuthContext } from '../../hooks/useAuthContext';

interface LocalWorkoutSet {
  id: string;
  reps: string;
  weight: string;
}

interface LocalWorkoutExercise {
  id: string;
  name: string;
  sets: LocalWorkoutSet[];
  restTime: string;
}

export default function CreateWorkoutScreen() {
  const { user } = useAuthContext();
  const { workoutId } = useLocalSearchParams<{ workoutId?: string }>();
  const [workoutName, setWorkoutName] = useState('');
  const [exercises, setExercises] = useState<LocalWorkoutExercise[]>([]);
  const [saving, setSaving] = useState(false);

  // Load existing workout if editing
  useEffect(() => {
    if (workoutId && user) {
      loadWorkout();
    }
  }, [workoutId, user]);

  const loadWorkout = async () => {
    if (!workoutId || Array.isArray(workoutId)) return;

    try {
      const workout = await WorkoutService.getWorkout(workoutId);
      if (workout) {
        console.log('Loaded workout:', JSON.stringify(workout, null, 2));
        setWorkoutName(workout.name);
        
        const loadedExercises: LocalWorkoutExercise[] = workout.exercises.map(ex => {
          console.log('Processing exercise:', JSON.stringify(ex, null, 2));
          
          // Handle both old format (sets as number) and new format (sets as array)
          let sets: LocalWorkoutSet[];
          
          if (ex.sets && Array.isArray(ex.sets)) {
            // New format - sets is already an array
            console.log('Using new format - sets is array');
            sets = ex.sets;
          } else if (typeof ex.sets === 'number') {
            // Old format - sets is a number, convert to array
            console.log('Using old format - converting sets number to array');
            const reps = (ex as any).reps || '10';
            const weight = (ex as any).weight || '0';
            
            sets = Array.from({ length: ex.sets }, (_, index) => ({
              id: `${ex.id}_set_${index + 1}`,
              reps: reps,
              weight: weight
            }));
          } else {
            // Fallback - sets is undefined or invalid, create default
            console.log('Using fallback - sets is undefined or invalid');
            const reps = (ex as any).reps || '10';
            const weight = (ex as any).weight || '0';
            
            sets = Array.from({ length: 3 }, (_, index) => ({
              id: `${ex.id}_set_${index + 1}`,
              reps: reps,
              weight: weight
            }));
          }

          return {
            id: ex.id,
            name: ex.name,
            sets: sets,
            restTime: ex.restTime || '60',
          };
        });
        setExercises(loadedExercises);
      }
    } catch (error) {
      console.error('Error loading workout:', error);
      Alert.alert('Error', 'Failed to load workout');
    }
  };

  const addExercise = () => {
    const newExercise: LocalWorkoutExercise = {
      id: Date.now().toString(),
      name: '',
      sets: [
        { id: '1', reps: '10', weight: '0' },
        { id: '2', reps: '10', weight: '0' },
        { id: '3', reps: '10', weight: '0' }
      ],
      restTime: '60',
    };
    setExercises([...exercises, newExercise]);
  };

  const removeExercise = (id: string) => {
    setExercises(exercises.filter(ex => ex.id !== id));
  };

  const updateExercise = (id: string, field: keyof LocalWorkoutExercise, value: any) => {
    setExercises(exercises.map(ex => 
      ex.id === id ? { ...ex, [field]: value } : ex
    ));
  };

  const addSet = (exerciseId: string) => {
    setExercises(exercises.map(ex => 
      ex.id === exerciseId ? {
        ...ex,
        sets: [...ex.sets, {
          id: Date.now().toString(),
          reps: '10',
          weight: '0'
        }]
      } : ex
    ));
  };

  const removeSet = (exerciseId: string, setId: string) => {
    setExercises(exercises.map(ex => 
      ex.id === exerciseId ? {
        ...ex,
        sets: ex.sets.filter(set => set.id !== setId)
      } : ex
    ));
  };

  const updateSet = (exerciseId: string, setId: string, field: keyof LocalWorkoutSet, value: string) => {
    setExercises(exercises.map(ex => 
      ex.id === exerciseId ? {
        ...ex,
        sets: ex.sets.map(set => 
          set.id === setId ? { ...set, [field]: value } : set
        )
      } : ex
    ));
  };

  const saveWorkout = async () => {
    if (!user || !workoutName.trim()) {
      Alert.alert('Error', 'Please enter a workout name');
      return;
    }

    if (exercises.length === 0) {
      Alert.alert('Error', 'Please add at least one exercise');
      return;
    }

    setSaving(true);
    try {
      const workoutData = {
        name: workoutName.trim(),
        description: '',
        exercises: exercises.map(ex => ({
          ...ex,
          restTime: ex.restTime || '60',
        })) as WorkoutExerciseType[],
        userId: user.uid,
      };

      if (workoutId && !Array.isArray(workoutId)) {
        await WorkoutService.updateWorkout(workoutId, workoutData);
      } else {
        await WorkoutService.saveWorkout(workoutData, user);
      }

      router.back();
    } catch (error) {
      console.error('Error saving workout:', error);
      Alert.alert('Error', 'Failed to save workout');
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
        <TouchableOpacity onPress={saveWorkout} disabled={saving}>
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <TextInput
          style={styles.titleInput}
          placeholder="Workout Name"
          placeholderTextColor="#666666"
          value={workoutName}
          onChangeText={setWorkoutName}
        />

        <View style={styles.exercisesSection}>
          {exercises.map((exercise, index) => (
            <View key={exercise.id} style={styles.exerciseCard}>
              <View style={styles.exerciseHeader}>
                <Text style={styles.exerciseNumber}>{index + 1}</Text>
                <TouchableOpacity onPress={() => removeExercise(exercise.id)}>
                  <Text style={styles.removeText}>×</Text>
                </TouchableOpacity>
              </View>

              <TextInput
                style={styles.exerciseNameInput}
                placeholder="Exercise name"
                placeholderTextColor="#666666"
                value={exercise.name}
                onChangeText={(value) => updateExercise(exercise.id, 'name', value)}
              />

              <View style={styles.setsContainer}>
                <View style={styles.setsHeader}>
                  <Text style={styles.setsHeaderText}>Sets</Text>
                  <TouchableOpacity onPress={() => addSet(exercise.id)} style={styles.addSetButton}>
                    <Text style={styles.addSetText}>+</Text>
                  </TouchableOpacity>
                </View>

                {exercise.sets.map((set, setIndex) => (
                  <View key={set.id} style={styles.setRow}>
                    <Text style={styles.setNumber}>{setIndex + 1}</Text>
                    <TextInput
                      style={styles.setInput}
                      placeholder="Reps"
                      placeholderTextColor="#666666"
                      value={set.reps}
                      onChangeText={(value) => updateSet(exercise.id, set.id, 'reps', value)}
                      keyboardType="numeric"
                    />
                    <Text style={styles.setDivider}>×</Text>
                    <TextInput
                      style={styles.setInput}
                      placeholder="Weight"
                      placeholderTextColor="#666666"
                      value={set.weight}
                      onChangeText={(value) => updateSet(exercise.id, set.id, 'weight', value)}
                      keyboardType="numeric"
                    />
                    {exercise.sets.length > 1 && (
                      <TouchableOpacity onPress={() => removeSet(exercise.id, set.id)} style={styles.removeSetButton}>
                        <Text style={styles.removeSetText}>×</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>
            </View>
          ))}

          <TouchableOpacity onPress={addExercise} style={styles.addExerciseButton}>
            <Text style={styles.addExerciseText}>+ Add Exercise</Text>
          </TouchableOpacity>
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
    paddingVertical: 16,
  },
  backText: {
    fontSize: 18,
    color: '#FFFFFF',
  },
  saveText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  content: {
    flex: 1,
    padding: 20,
    backgroundColor: '#000000',
  },
  titleInput: {
    fontSize: 24,
    fontWeight: '300',
    color: '#FFFFFF',
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
    paddingVertical: 16,
    marginBottom: 40,
  },
  exercisesSection: {
    gap: 16,
  },
  exerciseCard: {
    backgroundColor: '#111111',
    borderRadius: 8,
    padding: 20,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  exerciseNumber: {
    fontSize: 14,
    color: '#666666',
    fontWeight: '500',
  },
  removeText: {
    fontSize: 20,
    color: '#666666',
  },
  exerciseNameInput: {
    fontSize: 16,
    color: '#FFFFFF',
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
    paddingVertical: 12,
    marginBottom: 20,
  },
  exerciseInputs: {
    flexDirection: 'row',
    gap: 16,
  },
  inputGroup: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12,
    color: '#666666',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  numberInput: {
    fontSize: 16,
    color: '#FFFFFF',
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
    paddingVertical: 8,
    textAlign: 'center',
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
  setsContainer: {
    marginTop: 16,
  },
  setsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  setsHeaderText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  addSetText: {
    fontSize: 18,
    color: '#666666',
    fontWeight: '300',
  },
  addSetButton: {
    backgroundColor: '#222222',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  setNumber: {
    fontSize: 14,
    color: '#666666',
    width: 16,
    textAlign: 'center',
  },
  setInput: {
    fontSize: 14,
    color: '#FFFFFF',
    backgroundColor: '#222222',
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    textAlign: 'center',
    flex: 1,
    minWidth: 60,
  },
  setDivider: {
    fontSize: 12,
    color: '#666666',
    paddingHorizontal: 4,
  },
  removeSetButton: {
    backgroundColor: '#333333',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 4,
  },
  removeSetText: {
    fontSize: 14,
    color: '#666666',
    lineHeight: 14,
  },
});
