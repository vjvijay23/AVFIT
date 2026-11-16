export type ThemeMode = 'dark' | 'light';

const palettes = {
  dark: {
    background: '#050B16',
    backgroundLight: '#09131E',
    surface: '#0D1824',
    surfaceWarm: '#12202B',
    surfaceMuted: '#1A2B36',
    border: '#203846',
    borderSubtle: '#172B37',
    primary: '#008775',
    primaryDark: '#006B5D',
    primaryLight: '#2DF461',
    primarySoft: '#103B35',
    accent: '#2DF461',
    accentOrange: '#00D7C2',
    accentSoft: '#10362F',
    accentYellow: '#A4F45B',
    cyan: '#00D7C2',
    blue: '#63B9D1',
    lilac: '#B69CFF',
    navbarBackground: '#030812',
    navbarActiveIcon: '#00BFA2',
    navbarActiveBadge: '#E9FFF8',
    textPrimary: '#F4F8FA',
    textSecondary: '#AFC0C9',
    textMuted: '#8AA0AA',
    textLight: '#F4F8FA',
    success: '#2DF461',
    warning: '#FFD166',
    danger: '#FF647C',
  },
  light: {
    background: '#F8FBF8',
    backgroundLight: '#EEF5F0',
    surface: '#FFFFFF',
    surfaceWarm: '#F0F7F1',
    surfaceMuted: '#E5EFE7',
    border: '#C9D9CE',
    borderSubtle: '#DDE8DF',
    primary: '#087A52',
    primaryDark: '#066342',
    primaryLight: '#16835B',
    primarySoft: '#DDF1E5',
    accent: '#27834A',
    accentOrange: '#0B8C70',
    accentSoft: '#E1F3E9',
    accentYellow: '#6A923A',
    cyan: '#087A67',
    blue: '#28785A',
    lilac: '#66865D',
    navbarBackground: '#FFFFFF',
    navbarActiveIcon: '#087A52',
    navbarActiveBadge: '#DDF1E5',
    textPrimary: '#17271E',
    textSecondary: '#405449',
    textMuted: '#5B6F62',
    textLight: '#F4F8FA',
    success: '#14863B',
    warning: '#9A6200',
    danger: '#C53650',
  },
} as const;

export type ThemeColors = { [K in keyof typeof palettes.dark]: string };
export let Colors: ThemeColors = palettes.dark;

export function setColorScheme(mode: ThemeMode) {
  Colors = palettes[mode];
}

export const ColorSchemes = palettes;
