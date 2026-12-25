import React, { useState } from 'react';
import { Dimensions, LayoutChangeEvent, StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BRAND_THEME } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { Radii } from '../../theme/tokens';

/**
 * Full-screen Ambient Obsidian + Matte Amethyst Mesh Backdrop.
 * Uses window dimensions so soft radial glows never clip on Android.
 */
export function AmbientAuroraBackdrop() {
  const { width, height } = Dimensions.get('window');
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width,
        height,
        overflow: 'hidden',
      }}
    >
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="violetGlow" cx="15%" cy="10%" rx="62%" ry="42%">
            <Stop offset="0%" stopColor={BRAND_THEME.auroraLilac} stopOpacity="0.14" />
            <Stop offset="100%" stopColor={BRAND_THEME.auroraLilac} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="tealGlow" cx="88%" cy="18%" rx="58%" ry="40%">
            <Stop offset="0%" stopColor={BRAND_THEME.auroraTeal} stopOpacity="0.10" />
            <Stop offset="100%" stopColor={BRAND_THEME.auroraTeal} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="plumGlow" cx="50%" cy="62%" rx="64%" ry="38%">
            <Stop offset="0%" stopColor={BRAND_THEME.auroraLilac} stopOpacity="0.08" />
            <Stop offset="100%" stopColor={BRAND_THEME.auroraLilac} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill="url(#violetGlow)" />
        <Rect x="0" y="0" width={width} height={height} fill="url(#tealGlow)" />
        <Rect x="0" y="0" width={width} height={height} fill="url(#plumGlow)" />
      </Svg>
    </View>
  );
}

/**
 * Theme-matched Matte Obsidian-Amethyst Glass Card.
 * Measures exact card dimensions via onLayout so the gradient fills 100% edge-to-edge.
 */
export function AuroraSurface({
  children,
  style,
  borderRadius = Radii.card,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
}) {
  const { mode } = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== size.width || height !== size.height) {
      setSize({ width, height });
    }
  };

  const isDark = mode === 'dark';
  const startStop = isDark ? BRAND_THEME.burnGradStart : BRAND_THEME.burnGradLightStart;
  const midStop = isDark ? BRAND_THEME.burnGradMid : BRAND_THEME.burnGradLightMid;
  const endStop = isDark ? BRAND_THEME.burnGradEnd : BRAND_THEME.burnGradLightEnd;

  return (
    <View
      onLayout={handleLayout}
      style={[
        {
          borderRadius,
          overflow: 'hidden',
          position: 'relative',
          backgroundColor: startStop,
          borderWidth: 1,
          borderColor: isDark ? 'rgba(164, 143, 209, 0.28)' : 'rgba(110, 85, 166, 0.18)',
        },
        style,
      ]}
    >
      {size.width > 0 && size.height > 0 && (
        <Svg
          pointerEvents="none"
          width={size.width}
          height={size.height}
          style={{ position: 'absolute', top: 0, left: 0 }}
        >
          <Defs>
            <LinearGradient id="auroraCardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={startStop} />
              <Stop offset="52%" stopColor={midStop} />
              <Stop offset="100%" stopColor={endStop} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={size.width} height={size.height} fill="url(#auroraCardGrad)" />
        </Svg>
      )}
      {children}
    </View>
  );
}
