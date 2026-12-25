import { Colors } from './colors';

/**
 * Centralized Spacing, Radius, and Typography System.
 * Keeps all screens aligned to a consistent 4pt/8pt rhythm.
 */
export const Spacing = {
  xxs: 4,
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  screenX: 18,
  cardGap: 14,
  cardPad: 18,
  sectionGap: 20,
} as const;

export const Radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  card: 24,
  hero: 28,
  pill: 999,
} as const;

export const Typography = {
  heroNumber: {
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '700' as const,
    letterSpacing: -1,
  },
  screenTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  dotoEyebrow: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800' as const,
    letterSpacing: 1.6,
    textTransform: 'uppercase' as const,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500' as const,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600' as const,
  },
  micro: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '700' as const,
    letterSpacing: 0.4,
  },
} as const;

export function getGlassCardStyle() {
  return {
    backgroundColor: Colors.surface,
    borderRadius: Radii.card,
    padding: Spacing.cardPad,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  };
}
