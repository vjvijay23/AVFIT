import { useTheme, useThemeStyles } from '../../theme/ThemeContext';
import React from 'react';
import { View, StyleSheet, Text, Image } from 'react-native';
import { Colors } from '../../theme/colors';

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  wordmarkColor?: string;
  variant?: 'brand' | 'light' | 'dark';
}

export default function AvfitLogo({
  size = 36,
  showWordmark = true,
  wordmarkColor,
  variant = 'brand',
}: LogoProps) {
  const styles = useThemeStyles(createStyles);
  const { mode } = useTheme();
  // The emblem palette is independent from the screen layouts and can be
  // refreshed centrally when AVFIT's final logo artwork is ready.
  const defaultAVColor = variant === 'light' ? Colors.textLight : Colors.primary;
  const avColor = wordmarkColor || defaultAVColor;
  const fitColor = mode === 'light' ? Colors.textPrimary : Colors.textPrimary;

  // Proportional font sizing matching emblem
  const fontSize = Math.round(size * 0.54);

  return (
    <View style={styles.container}>
      {/* Compact AVFIT emblem */}
      <View
        style={[
          styles.emblemContainer,
          {
            width: size,
            height: size,
            borderRadius: Math.round(size * 0.26),
            backgroundColor: '#1A191D',
            borderWidth: 1,
            borderColor: Colors.border,
          },
        ]}
      >
        <Image
          source={require('../../../assets/avfit-brand-mark.png')}
          style={{
            width: '100%',
            height: '100%',
          }}
          resizeMode="contain"
        />
      </View>

      {showWordmark && (
        <View style={styles.wordmarkRow}>
          <Text style={[styles.wordmarkAV, { color: avColor, fontSize }]}>AV</Text>
          <Text style={[styles.wordmarkFIT, { color: fitColor, fontSize }]}>FIT</Text>
        </View>
      )}
    </View>
  );
}

const createStyles = () => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emblemContainer: {
    overflow: 'hidden',
    backgroundColor: '#3A2E45',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 2,
  },
  wordmarkAV: {
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  wordmarkFIT: {
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});
