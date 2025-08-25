import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { VibraniumTheme } from '../../constants/VibraniumTheme';

export type CardVariant = 'default' | 'elevated' | 'outlined' | 'glass';

interface VibraniumCardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  title?: string;
  subtitle?: string;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
  padding?: keyof typeof VibraniumTheme.spacing;
}

export const VibraniumCard: React.FC<VibraniumCardProps> = ({
  children,
  variant = 'default',
  title,
  subtitle,
  style,
  contentStyle,
  padding = 'lg',
}) => {
  const getCardStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      borderRadius: VibraniumTheme.borderRadius.lg,
      padding: VibraniumTheme.spacing[padding],
    };

    switch (variant) {
      case 'default':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.surface,
        };
      case 'elevated':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.surfaceElevated,
          ...VibraniumTheme.shadows.medium,
        };
      case 'outlined':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.transparent,
          borderWidth: 1,
          borderColor: VibraniumTheme.colors.border,
        };
      case 'glass':
        return {
          ...baseStyle,
          backgroundColor: 'rgba(255, 255, 255, 0.05)',
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.1)',
          ...VibraniumTheme.shadows.small,
        };
      default:
        return baseStyle;
    }
  };

  return (
    <View style={[getCardStyle(), style]}>
      {(title || subtitle) && (
        <View style={styles.header}>
          {title && (
            <Text style={styles.title}>{title}</Text>
          )}
          {subtitle && (
            <Text style={styles.subtitle}>{subtitle}</Text>
          )}
        </View>
      )}
      <View style={[styles.content, contentStyle]}>
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    marginBottom: VibraniumTheme.spacing.md,
  },
  title: {
    ...VibraniumTheme.typography.h4,
    color: VibraniumTheme.colors.text,
    marginBottom: VibraniumTheme.spacing.xs,
  },
  subtitle: {
    ...VibraniumTheme.typography.bodySmall,
    color: VibraniumTheme.colors.textSecondary,
  },
  content: {
    // Content styles can be overridden by contentStyle prop
  },
});

export default VibraniumCard;
