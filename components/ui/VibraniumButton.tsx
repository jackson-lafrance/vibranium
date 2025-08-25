import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, ViewStyle, TextStyle } from 'react-native';
import { VibraniumTheme } from '../../constants/VibraniumTheme';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'small' | 'medium' | 'large';

interface VibraniumButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

export const VibraniumButton: React.FC<VibraniumButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  style,
  textStyle,
  fullWidth = false,
}) => {
  const getButtonStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      height: VibraniumTheme.components.button.height[size],
      paddingHorizontal: VibraniumTheme.components.button.paddingHorizontal[size],
      borderRadius: VibraniumTheme.borderRadius.lg,
      justifyContent: 'center',
      alignItems: 'center',
      flexDirection: 'row',
      borderWidth: variant === 'outline' ? 1 : 0,
      opacity: disabled ? 0.6 : 1,
      ...VibraniumTheme.shadows.small,
    };

    if (fullWidth) {
      baseStyle.width = '100%';
    }

    switch (variant) {
      case 'primary':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.primary,
        };
      case 'secondary':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.surfaceElevated,
        };
      case 'outline':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.transparent,
          borderColor: VibraniumTheme.colors.border,
        };
      case 'ghost':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.transparent,
          shadowOpacity: 0,
          elevation: 0,
        };
      case 'danger':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.error,
        };
      case 'success':
        return {
          ...baseStyle,
          backgroundColor: VibraniumTheme.colors.success,
        };
      default:
        return baseStyle;
    }
  };

  const getTextStyle = (): TextStyle => {
    const baseTextStyle: TextStyle = {
      ...(size === 'small' ? VibraniumTheme.typography.buttonSmall : VibraniumTheme.typography.button),
    };

    switch (variant) {
      case 'primary':
      case 'danger':
      case 'success':
        return {
          ...baseTextStyle,
          color: VibraniumTheme.colors.text,
        };
      case 'secondary':
        return {
          ...baseTextStyle,
          color: VibraniumTheme.colors.text,
        };
      case 'outline':
      case 'ghost':
        return {
          ...baseTextStyle,
          color: VibraniumTheme.colors.primary,
        };
      default:
        return baseTextStyle;
    }
  };

  return (
    <TouchableOpacity
      style={[getButtonStyle(), style]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
    >
      {loading && (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' || variant === 'ghost' ? VibraniumTheme.colors.primary : VibraniumTheme.colors.text}
          style={{ marginRight: VibraniumTheme.spacing.sm }}
        />
      )}
      <Text style={[getTextStyle(), textStyle]}>
        {title}
      </Text>
    </TouchableOpacity>
  );
};

export default VibraniumButton;
