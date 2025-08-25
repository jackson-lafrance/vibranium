import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

const { width, height } = Dimensions.get('window');

const VibraniumLogo = ({ size = 120 }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    {/* Purple background square */}
    <Rect
      x="0"
      y="0"
      width="100"
      height="100"
      fill="#9B59B6"
      rx="4"
      ry="4"
    />
    
    {/* Atomic number */}
    <SvgText
      x="8"
      y="15"
      fontSize="10"
      fontWeight="bold"
      fill="#000000"
      fontFamily="Arial, sans-serif"
    >
      70.3
    </SvgText>
    
    {/* Element symbol "Vb" */}
    <SvgText
      x="50"
      y="65"
      fontSize="36"
      fontWeight="bold"
      fill="#000000"
      textAnchor="middle"
      fontFamily="Arial, sans-serif"
    >
      Vb
    </SvgText>
    
    {/* Element name */}
    <SvgText
      x="50"
      y="80"
      fontSize="8"
      fontWeight="normal"
      fill="#000000"
      textAnchor="middle"
      fontFamily="Arial, sans-serif"
    >
      Vibranium
    </SvgText>
    
    {/* Atomic mass */}
    <SvgText
      x="50"
      y="92"
      fontSize="8"
      fontWeight="bold"
      fill="#000000"
      textAnchor="middle"
      fontFamily="Arial, sans-serif"
    >
      140.6
    </SvgText>
  </Svg>
);

interface SplashScreenProps {
  onFinish?: () => void;
}

export default function SplashScreen({ onFinish }: SplashScreenProps) {
  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (onFinish) {
        onFinish();
      }
    }, 2000); // Show splash for 2 seconds

    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <View style={styles.container}>
      <VibraniumLogo size={150} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export { VibraniumLogo };
