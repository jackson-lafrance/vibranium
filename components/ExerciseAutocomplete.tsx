import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Modal,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Exercise, ExerciseService } from '../services/exerciseService';

// Search Icon
const SearchIcon = ({ size = 20, color = '#666' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Check Icon
const CheckIcon = ({ size = 16, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 6L9 17l-5-5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

interface ExerciseAutocompleteProps {
  value: string;
  onValueChange: (value: string) => void;
  onExerciseSelect?: (exercise: Exercise) => void;
  placeholder?: string;
  style?: any;
}

export const ExerciseAutocomplete: React.FC<ExerciseAutocompleteProps> = ({
  value,
  onValueChange,
  onExerciseSelect,
  placeholder = "Search exercises...",
  style,
}) => {
  const [suggestions, setSuggestions] = useState<Exercise[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (value.length >= 2) {
      const results = ExerciseService.searchExercises(value, 8);
      setSuggestions(results);
      setShowSuggestions(results.length > 0 && isFocused);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  }, [value, isFocused]);

  const handleTextChange = (text: string) => {
    onValueChange(text);
  };

  const handleExerciseSelect = (exercise: Exercise) => {
    onValueChange(exercise.name);
    setShowSuggestions(false);
    if (onExerciseSelect) {
      onExerciseSelect(exercise);
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
    if (value.length >= 2 && suggestions.length > 0) {
      setShowSuggestions(true);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    // Delay hiding suggestions to allow for selection
    setTimeout(() => {
      setShowSuggestions(false);
    }, 150);
  };

  const renderSuggestionItem = ({ item }: { item: Exercise }) => (
    <TouchableOpacity
      style={styles.suggestionItem}
      onPress={() => handleExerciseSelect(item)}
    >
      <View style={styles.suggestionContent}>
        <Text style={styles.suggestionName}>{item.name}</Text>
        <View style={styles.suggestionMeta}>
          <Text style={styles.suggestionCategory}>{item.category}</Text>
          <Text style={styles.suggestionSeparator}>•</Text>
          <Text style={styles.suggestionEquipment}>{item.equipment}</Text>
          <Text style={styles.suggestionSeparator}>•</Text>
          <Text style={[
            styles.suggestionDifficulty,
            item.difficulty === 'Beginner' && styles.difficultyBeginner,
            item.difficulty === 'Intermediate' && styles.difficultyIntermediate,
            item.difficulty === 'Advanced' && styles.difficultyAdvanced,
          ]}>
            {item.difficulty}
          </Text>
        </View>
        <Text style={styles.suggestionMuscles}>
          {item.primaryMuscles.join(', ')}
        </Text>
      </View>
      <CheckIcon />
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, style]}>
      <View style={styles.inputContainer}>
        <SearchIcon />
        <TextInput
          style={styles.textInput}
          placeholder={placeholder}
          placeholderTextColor="#666"
          value={value}
          onChangeText={handleTextChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
        />
      </View>

      {/* Suggestions Dropdown */}
      {showSuggestions && (
        <View style={styles.suggestionsContainer}>
          <ScrollView
            style={styles.suggestionsList}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled={true}
          >
            {suggestions.map((item, index) => (
              <View key={item.id}>
                <TouchableOpacity
                  style={styles.suggestionItem}
                  onPress={() => handleExerciseSelect(item)}
                >
                  <View style={styles.suggestionContent}>
                    <Text style={styles.suggestionName}>{item.name}</Text>
                    <View style={styles.suggestionMeta}>
                      <Text style={styles.suggestionCategory}>{item.category}</Text>
                      <Text style={styles.suggestionSeparator}>•</Text>
                      <Text style={styles.suggestionEquipment}>{item.equipment}</Text>
                      <Text style={styles.suggestionSeparator}>•</Text>
                      <Text style={[
                        styles.suggestionDifficulty,
                        item.difficulty === 'Beginner' && styles.difficultyBeginner,
                        item.difficulty === 'Intermediate' && styles.difficultyIntermediate,
                        item.difficulty === 'Advanced' && styles.difficultyAdvanced,
                      ]}>
                        {item.difficulty}
                      </Text>
                    </View>
                    <Text style={styles.suggestionMuscles}>
                      {item.primaryMuscles.join(', ')}
                    </Text>
                  </View>
                  <CheckIcon />
                </TouchableOpacity>
                {index < suggestions.length - 1 && <View style={styles.separator} />}
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    zIndex: 1000,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1B',
    borderWidth: 1,
    borderColor: '#333333',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: '#FFFFFF',
  },
  suggestionsContainer: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: '#1A1A1B',
    borderWidth: 1,
    borderColor: '#333333',
    borderTopWidth: 0,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    maxHeight: 300,
    zIndex: 1001,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  suggestionsList: {
    flex: 1,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  suggestionContent: {
    flex: 1,
  },
  suggestionName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  suggestionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  suggestionCategory: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  suggestionEquipment: {
    fontSize: 12,
    color: '#CCCCCC',
  },
  suggestionSeparator: {
    fontSize: 12,
    color: '#666666',
    marginHorizontal: 6,
  },
  suggestionDifficulty: {
    fontSize: 12,
    fontWeight: '500',
  },
  difficultyBeginner: {
    color: '#4CAF50',
  },
  difficultyIntermediate: {
    color: '#FF9800',
  },
  difficultyAdvanced: {
    color: '#F44336',
  },
  suggestionMuscles: {
    fontSize: 11,
    color: '#999999',
    marginTop: 2,
  },
  separator: {
    height: 1,
    backgroundColor: '#333333',
    marginHorizontal: 16,
  },
});
