import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, FlatList, ActivityIndicator, Alert, Modal } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import Svg, { Path, Line } from 'react-native-svg';
import { useAuthContext } from '../../hooks/useAuthContext';
import { WorkoutService, Workout } from '../../services/workoutService';
import { VibraniumTheme } from '../../constants/VibraniumTheme';
import { VibraniumCard, VibraniumButton } from '../../components/ui';

// Plus Icon Component
const PlusIcon = ({ size = 24, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 5v14M5 12h14"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Edit Icon Component
const EditIcon = ({ size = 16, color = '#888888' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="m18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Delete Icon Component
const DeleteIcon = ({ size = 16, color = '#FF6B6B' }) => (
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

export default function WorkoutsScreen() {
  const { user } = useAuthContext();
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showWorkoutTypeModal, setShowWorkoutTypeModal] = useState(false);

  const loadWorkouts = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const userWorkouts = await WorkoutService.getUserWorkouts(user);
      setWorkouts(userWorkouts);
    } catch (error) {
      console.error('Error loading workouts:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadWorkouts();
  }, [user]);

  // Refresh workouts when screen comes into focus (e.g., after creating a new workout)
  useFocusEffect(
    useCallback(() => {
      if (user) {
        loadWorkouts();
      }
    }, [user])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadWorkouts();
  };

  const handleCreateWorkout = () => {
    router.push('/workouts/create');
  };

  const handleStartEmptyWorkout = () => {
    setShowWorkoutTypeModal(true);
  };

  const handleStartStrengthWorkout = () => {
    setShowWorkoutTypeModal(false);
    router.push('/workouts/session');
  };

  const handleStartWorkout = (workout: Workout) => {
    router.push(`/workouts/session?workoutId=${workout.id}`);
  };

  const handleEditWorkout = (workout: Workout) => {
    router.push(`/workouts/create?workoutId=${workout.id}`);
  };

  const handleDeleteWorkout = async (workout: Workout) => {
    if (!user || !workout.id) return;

    Alert.alert(
      'Delete Workout',
      `Are you sure you want to delete "${workout.name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await WorkoutService.deleteWorkout(workout.id!, user);
              // Refresh the workouts list
              loadWorkouts();
            } catch (error) {
              console.error('Error deleting workout:', error);
              Alert.alert('Error', 'Failed to delete workout. Please try again.');
            }
          }
        }
      ]
    );
  };

  const handleWorkoutPress = (workout: Workout) => {
    router.push(`/workouts/create?workoutId=${workout.id}`);
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const renderWorkoutItem = ({ item }: { item: Workout }) => (
    <TouchableOpacity
      style={styles.workoutCard}
      onPress={() => handleWorkoutPress(item)}
      onLongPress={() => handleDeleteWorkout(item)}
      delayLongPress={500}
    >
      <View style={styles.workoutContent}>
        <Text style={styles.workoutName}>{item.name}</Text>
        <Text style={styles.exerciseCount}>{item.exercises.length} exercises</Text>
      </View>
      <TouchableOpacity 
        style={styles.startButton}
        onPress={() => router.push(`/workouts/session?workoutId=${item.id}`)}
      >
        <Text style={styles.startButtonText}>Start</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.createButton} onPress={handleCreateWorkout}>
            <Text style={styles.createButtonText}>Create Workout</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.startEmptyButton} onPress={handleStartEmptyWorkout}>
            <Text style={styles.startEmptyButtonText}>Start Empty</Text>
          </TouchableOpacity>
        </View>

        {workouts.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No workouts yet</Text>
          </View>
        ) : (
          <FlatList
            data={workouts}
            renderItem={renderWorkoutItem}
            keyExtractor={(item) => item.id!}
            showsVerticalScrollIndicator={false}
            refreshing={refreshing}
            onRefresh={handleRefresh}
          />
        )}
      </View>

      {/* Workout Type Selection Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={showWorkoutTypeModal}
        onRequestClose={() => setShowWorkoutTypeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Choose Workout Type</Text>
            
            <TouchableOpacity style={styles.modalOption} onPress={handleStartStrengthWorkout}>
              <View style={styles.modalOptionHeader}>
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" style={styles.modalOptionIcon}>
                  <Path
                    d="M6.5 6.5H17.5C18.3284 6.5 19 7.17157 19 8V16C19 16.8284 18.3284 17.5 17.5 17.5H6.5C5.67157 17.5 5 16.8284 5 16V8C5 7.17157 5.67157 6.5 6.5 6.5Z"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <Path d="M8 12 L8 12" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                  <Path d="M16 12 L16 12" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                  <Line x1="2" y1="12" x2="5" y2="12" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
                  <Line x1="19" y1="12" x2="22" y2="12" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
                </Svg>
                <Text style={styles.modalOptionTitle}>Strength Training</Text>
              </View>
              <Text style={styles.modalOptionDescription}>Track sets, reps, and weights</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.modalCancelButton} 
              onPress={() => setShowWorkoutTypeModal(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VibraniumTheme.colors.background,
  },
  content: {
    flex: 1,
    paddingTop: 60,
  },
  buttonRow: {
    flexDirection: 'row',
    marginHorizontal: VibraniumTheme.spacing.lg,
    marginBottom: VibraniumTheme.spacing.lg,
    gap: VibraniumTheme.spacing.sm,
  },
  createButton: {
    backgroundColor: VibraniumTheme.colors.surface,
    flex: 1,
    paddingVertical: VibraniumTheme.spacing.lg,
    borderRadius: VibraniumTheme.borderRadius.md,
    alignItems: 'center',
  },
  createButtonText: {
    ...VibraniumTheme.typography.button,
    color: VibraniumTheme.colors.text,
  },
  startEmptyButton: {
    backgroundColor: VibraniumTheme.colors.surfaceLight,
    flex: 1,
    paddingVertical: VibraniumTheme.spacing.lg,
    borderRadius: VibraniumTheme.borderRadius.md,
    alignItems: 'center',
  },
  startEmptyButtonText: {
    ...VibraniumTheme.typography.button,
    color: VibraniumTheme.colors.text,
    fontWeight: '500',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#666666',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1A1A1B',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  workoutsListContent: {
    padding: 16,
  },
  workoutCard: {
    backgroundColor: '#111111',
    borderRadius: 8,
    padding: 20,
    marginVertical: 6,
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  workoutContent: {
    flex: 1,
  },
  workoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  workoutHeaderRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  workoutActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 6,
    borderRadius: 4,
    backgroundColor: '#111111',
  },
  workoutName: {
    fontSize: 16,
    fontWeight: '400',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  exerciseCount: {
    fontSize: 12,
    color: '#666666',
  },
  startButton: {
    backgroundColor: '#333333',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  workoutDate: {
    fontSize: 12,
    color: '#888888',
  },
  workoutDateNever: {
    color: '#666666',
    fontStyle: 'italic',
  },
  workoutDescription: {
    fontSize: 14,
    color: '#CCCCCC',
    marginBottom: 12,
    lineHeight: 20,
  },
  workoutStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  workoutExerciseCount: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  startWorkoutCardButton: {
    backgroundColor: '#333333',
    margin: 12,
    marginTop: 0,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  startWorkoutCardButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#111111',
    borderRadius: 16,
    padding: 24,
    margin: 20,
    width: '85%',
    maxWidth: 320,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 24,
  },
  modalOption: {
    backgroundColor: '#222222',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333333',
  },
  modalOptionTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  modalOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalOptionIcon: {
    marginRight: 8,
  },
  modalOptionDescription: {
    fontSize: 14,
    color: '#CCCCCC',
  },
  modalCancelButton: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 16,
    color: '#999999',
    fontWeight: '500',
  },
});
