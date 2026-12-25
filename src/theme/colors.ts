export type ThemeMode = 'dark' | 'light';

/**
 * Centralized Brand & Palette Tokens (NOURIQ-inspired Obsidian + Aurora Glass).
 * Update these hex values in one place whenever the brand logo or color identity changes.
 */
export const BRAND_THEME = {
  // Core Canvas & Glass Surfaces
  ink: '#121014',
  inkElevated: '#1A171D',
  smoke: '#2A262D',
  smokeElevated: '#342F38',
  smokeMuted: '#3E3843',

  // Light Mode Equivalents
  creamCanvas: '#F6F4F8',
  creamElevated: '#ECE8F0',
  pureSurface: '#FFFFFF',

  // Matte Aurora / Brand Gradient Stops (Theme-matched Matte Obsidian -> Amethyst)
  auroraTeal: '#8AB8B2',
  auroraPeach: '#D6A58F',
  auroraLilac: '#A48FD1',
  burnGradStart: '#1D1829',
  burnGradMid: '#31244A',
  burnGradEnd: '#191622',
  burnGradLightStart: '#F2EEF9',
  burnGradLightMid: '#E4DCF4',
  burnGradLightEnd: '#EFEAF8',

  // Semantic Macro & Status Accents
  carbs: '#E8A868',
  fats: '#78B9D6',
  proteins: '#98C972',
  over: '#E87E6D',

  // Status
  success: '#98C972',
  warning: '#E8A868',
  danger: '#E87E6D',
} as const;

const palettes = {
  dark: {
    background: BRAND_THEME.ink,
    backgroundLight: BRAND_THEME.inkElevated,
    surface: 'rgba(36, 33, 42, 0.78)',
    surfaceWarm: 'rgba(46, 42, 54, 0.84)',
    surfaceMuted: 'rgba(56, 51, 66, 0.76)',
    border: 'rgba(255, 255, 255, 0.14)',
    borderSubtle: 'rgba(255, 255, 255, 0.09)',
    primary: '#7C62B8',
    primaryDark: '#5E4694',
    primaryLight: BRAND_THEME.auroraTeal,
    primarySoft: 'rgba(124, 98, 184, 0.16)',
    accent: BRAND_THEME.proteins,
    accentOrange: BRAND_THEME.auroraPeach,
    accentSoft: 'rgba(155, 224, 216, 0.14)',
    accentYellow: BRAND_THEME.carbs,
    cyan: BRAND_THEME.auroraTeal,
    blue: BRAND_THEME.fats,
    lilac: BRAND_THEME.auroraLilac,
    carbs: BRAND_THEME.carbs,
    fats: BRAND_THEME.fats,
    proteins: BRAND_THEME.proteins,
    over: BRAND_THEME.over,
    auroraTeal: BRAND_THEME.auroraTeal,
    auroraPeach: BRAND_THEME.auroraPeach,
    auroraLilac: BRAND_THEME.auroraLilac,
    onAurora: '#FFFFFF',
    onWhitePill: BRAND_THEME.ink,
    navbarBackground: 'rgba(42, 38, 45, 0.94)',
    navbarActiveIcon: BRAND_THEME.ink,
    navbarActiveBadge: '#FFFFFF',
    textPrimary: '#FFFFFF',
    textSecondary: 'rgba(255, 255, 255, 0.72)',
    textMuted: 'rgba(255, 255, 255, 0.50)',
    textLight: '#FFFFFF',
    success: BRAND_THEME.success,
    warning: BRAND_THEME.warning,
    danger: BRAND_THEME.danger,
  },
  light: {
    background: BRAND_THEME.creamCanvas,
    backgroundLight: BRAND_THEME.creamElevated,
    surface: BRAND_THEME.pureSurface,
    surfaceWarm: '#F1EEF5',
    surfaceMuted: '#E6E1EC',
    border: 'rgba(18, 16, 20, 0.14)',
    borderSubtle: 'rgba(18, 16, 20, 0.08)',
    primary: '#6E55A6',
    primaryDark: '#543F85',
    primaryLight: '#5BA39A',
    primarySoft: 'rgba(110, 85, 166, 0.12)',
    accent: '#5F9E43',
    accentOrange: '#E07A5F',
    accentSoft: 'rgba(155, 224, 216, 0.25)',
    accentYellow: '#D9913B',
    cyan: '#4DA69C',
    blue: '#4B9AC4',
    lilac: '#8B66C9',
    carbs: BRAND_THEME.carbs,
    fats: BRAND_THEME.fats,
    proteins: BRAND_THEME.proteins,
    over: BRAND_THEME.over,
    auroraTeal: BRAND_THEME.auroraTeal,
    auroraPeach: BRAND_THEME.auroraPeach,
    auroraLilac: BRAND_THEME.auroraLilac,
    onAurora: '#FFFFFF',
    onWhitePill: BRAND_THEME.ink,
    navbarBackground: BRAND_THEME.pureSurface,
    navbarActiveIcon: '#FFFFFF',
    navbarActiveBadge: BRAND_THEME.ink,
    textPrimary: BRAND_THEME.ink,
    textSecondary: 'rgba(18, 16, 20, 0.68)',
    textMuted: 'rgba(18, 16, 20, 0.48)',
    textLight: '#FFFFFF',
    success: '#4B9638',
    warning: '#D9822B',
    danger: '#D94A4A',
  },
} as const;

export type ThemeColors = { [K in keyof typeof palettes.dark]: string };
export let Colors: ThemeColors = palettes.dark;

export function setColorScheme(mode: ThemeMode) {
  Colors = palettes[mode];
}

export const ColorSchemes = palettes;

export const DesignTokens = {
  spacing: {
    xs: 6,
    sm: 10,
    md: 14,
    lg: 18,
    xl: 22,
  },
  radius: {
    sm: 12,
    md: 16,
    card: 24,
    hero: 28,
    pill: 999,
  },
  content: {
    horizontal: 18,
  },
} as const;
