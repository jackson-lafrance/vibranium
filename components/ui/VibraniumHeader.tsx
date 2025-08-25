import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VibraniumTheme } from '../../constants/VibraniumTheme';

interface VibraniumHeaderProps {
  title: string;
  subtitle?: string;
  showBackButton?: boolean;
  onBackPress?: () => void;
  rightComponent?: React.ReactNode;
  style?: ViewStyle;
  variant?: 'default' | 'transparent' | 'blur';
}

export const VibraniumHeader: React.FC<VibraniumHeaderProps> = ({
  title,
  subtitle,
  showBackButton = false,
  onBackPress,
  rightComponent,
  style,
  variant = 'default',
}) => {
  const getHeaderStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      height: VibraniumTheme.components.header.height,
      paddingHorizontal: VibraniumTheme.spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    };

    switch (variant) {
      case 'default':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.background,
          borderBottomWidth: 1,
          borderBottomColor: VibraniumTheme.colors.border,
        };
      case 'transparent':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.transparent,
        };
      case 'blur':
        return {
          ...baseStyle,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          borderBottomWidth: 1,
          borderBottomColor: VibraniumTheme.colors.border,
        };
      default:
        return baseStyle;
    }
  };

  return (
    <View style={[getHeaderStyle(), style]}>
      {/* Left Section */}
      <View style={styles.leftSection}>
        {showBackButton && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBackPress}
            activeOpacity={0.7}
          >
            <Ionicons 
              name="arrow-back" 
              size={24} 
              color={VibraniumTheme.colors.text} 
            />
          </TouchableOpacity>
        )}
      </View>

      {/* Center Section */}
      <View style={styles.centerSection}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle && (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      {/* Right Section */}
      <View style={styles.rightSection}>
        {rightComponent}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  leftSection: {
    width: 40,
    alignItems: 'flex-start',
  },
  centerSection: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: VibraniumTheme.spacing.md,
  },
  rightSection: {
    width: 40,
    alignItems: 'flex-end',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: VibraniumTheme.borderRadius.lg,
    backgroundColor: VibraniumTheme.colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...VibraniumTheme.typography.h4,
    color: VibraniumTheme.colors.text,
    textAlign: 'center',
  },
  subtitle: {
    ...VibraniumTheme.typography.caption,
    color: VibraniumTheme.colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
});

export default VibraniumHeader;
