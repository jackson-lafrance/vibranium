import React from 'react';
import { TextInput, View, Text, StyleSheet, TextInputProps, ViewStyle } from 'react-native';
import { VibraniumTheme } from '../../constants/VibraniumTheme';

interface VibraniumInputProps extends TextInputProps {
  label?: string;
  error?: string;
  containerStyle?: ViewStyle;
  variant?: 'default' | 'filled' | 'outlined';
}

export const VibraniumInput: React.FC<VibraniumInputProps> = ({
  label,
  error,
  containerStyle,
  variant = 'default',
  style,
  ...props
}) => {
  const getInputStyle = () => {
    const baseStyle = {
      height: VibraniumTheme.components.input.height,
      paddingHorizontal: VibraniumTheme.components.input.paddingHorizontal,
      borderRadius: VibraniumTheme.borderRadius.lg,
      ...VibraniumTheme.typography.body,
      color: VibraniumTheme.colors.text,
    };

    switch (variant) {
      case 'default':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.surfaceLight,
          borderWidth: 1,
          borderColor: error ? VibraniumTheme.colors.error : VibraniumTheme.colors.border,
        };
      case 'filled':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.surface,
          borderWidth: 0,
        };
      case 'outlined':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.transparent,
          borderWidth: 1,
          borderColor: error ? VibraniumTheme.colors.error : VibraniumTheme.colors.border,
        };
      default:
        return baseStyle;
    }
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <Text style={styles.label}>{label}</Text>
      )}
      <TextInput
        style={[getInputStyle(), style]}
        placeholderTextColor={VibraniumTheme.colors.textMuted}
        {...props}
      />
      {error && (
        <Text style={styles.error}>{error}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: VibraniumTheme.spacing.md,
  },
  label: {
    ...VibraniumTheme.typography.bodySmall,
    color: VibraniumTheme.colors.text,
    marginBottom: VibraniumTheme.spacing.sm,
    fontWeight: '500',
  },
  error: {
    ...VibraniumTheme.typography.caption,
    color: VibraniumTheme.colors.error,
    marginTop: VibraniumTheme.spacing.xs,
  },
});

export default VibraniumInput;
