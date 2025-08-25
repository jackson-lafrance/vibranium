// Vibranium Design System - Unified Theme
export const VibraniumTheme = {
  // Brand Colors
  colors: {
    // Primary Brand
    primary: '#6366f1',        // Vibrant purple/blue
    primaryDark: '#4338ca',    // Darker variant
    primaryLight: '#818cf8',   // Lighter variant
    
    // Ironman-inspired Accent Colors
    ironRed: '#dc2626',        // For strength/intensity
    ironGold: '#f59e0b',       // For achievements/PRs
    ironBlue: '#2563eb',       // For cardio/endurance
    
    // Background Hierarchy
    background: '#000000',     // Main background
    surface: '#111111',        // Cards and containers
    surfaceElevated: '#1a1a1a', // Elevated cards
    surfaceLight: '#262626',   // Input fields, buttons
    
    // Text Colors
    text: '#ffffff',           // Primary text
    textSecondary: '#a3a3a3',  // Secondary text
    textMuted: '#737373',      // Muted text
    textDisabled: '#525252',   // Disabled text
    
    // Interactive States
    success: '#16a34a',        // Success states
    warning: '#f59e0b',        // Warning states
    error: '#dc2626',          // Error states
    info: '#2563eb',           // Info states
    
    // Borders and Dividers
    border: '#333333',         // Default borders
    borderLight: '#404040',    // Lighter borders
    borderFocus: '#6366f1',    // Focus states
    
    // Special
    transparent: 'transparent',
    overlay: 'rgba(0, 0, 0, 0.7)',
    backdrop: 'rgba(0, 0, 0, 0.5)',
  },
  
  // Typography Scale
  typography: {
    // Headers
    h1: {
      fontSize: 32,
      fontWeight: '800' as const,
      lineHeight: 38,
      letterSpacing: -0.5,
    },
    h2: {
      fontSize: 28,
      fontWeight: '700' as const,
      lineHeight: 34,
      letterSpacing: -0.3,
    },
    h3: {
      fontSize: 24,
      fontWeight: '600' as const,
      lineHeight: 30,
      letterSpacing: -0.2,
    },
    h4: {
      fontSize: 20,
      fontWeight: '600' as const,
      lineHeight: 26,
    },
    h5: {
      fontSize: 18,
      fontWeight: '500' as const,
      lineHeight: 24,
    },
    
    // Body Text
    body: {
      fontSize: 16,
      fontWeight: '400' as const,
      lineHeight: 24,
    },
    bodySmall: {
      fontSize: 14,
      fontWeight: '400' as const,
      lineHeight: 20,
    },
    caption: {
      fontSize: 12,
      fontWeight: '400' as const,
      lineHeight: 16,
    },
    
    // Special
    button: {
      fontSize: 16,
      fontWeight: '600' as const,
      lineHeight: 20,
    },
    buttonSmall: {
      fontSize: 14,
      fontWeight: '600' as const,
      lineHeight: 18,
    },
  },
  
  // Spacing Scale (4px base unit)
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
    xxxxl: 40,
    xxxxxl: 48,
  },
  
  // Border Radius Scale
  borderRadius: {
    sm: 6,
    md: 8,
    lg: 12,
    xl: 16,
    xxl: 20,
    full: 9999,
  },
  
  // Component Sizes
  components: {
    button: {
      height: {
        small: 36,
        medium: 44,
        large: 52,
      },
      paddingHorizontal: {
        small: 16,
        medium: 20,
        large: 24,
      },
    },
    input: {
      height: 44,
      paddingHorizontal: 16,
      borderWidth: 1,
    },
    card: {
      padding: 16,
      borderRadius: 12,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 3,
    },
    header: {
      height: 60,
      paddingHorizontal: 16,
    },
  },
  
  // Animation Values
  animation: {
    duration: {
      fast: 150,
      normal: 300,
      slow: 500,
    },
    easing: {
      ease: 'ease' as const,
      easeIn: 'ease-in' as const,
      easeOut: 'ease-out' as const,
      easeInOut: 'ease-in-out' as const,
    },
  },
  
  // Shadows
  shadows: {
    small: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 3,
      elevation: 1,
    },
    medium: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 6,
      elevation: 3,
    },
    large: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 12,
      elevation: 5,
    },
  },
};
