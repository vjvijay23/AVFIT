import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { Appearance, Platform, StyleSheet, useColorScheme } from 'react-native';
import { Colors, ColorSchemes, setColorScheme, type ThemeColors, type ThemeMode } from './colors';
import { SecureStorage } from '../services/secureStorage';

export type ThemePreference = 'system' | ThemeMode;
const THEME_STORAGE_KEY = 'avfit_theme_preference_v2';
const initialSystemMode: ThemeMode = 'dark';
setColorScheme(initialSystemMode);

interface ThemeContextValue {
  mode: ThemeMode;
  colors: ThemeColors;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({ mode: initialSystemMode, colors: Colors, preference: 'dark', setPreference: () => undefined });

export function ThemeProvider({ children }: React.PropsWithChildren) {
  const systemColorScheme = useColorScheme();
  const [preference, setPreferenceState] = React.useState<ThemePreference>('dark');
  const [preferenceLoaded, setPreferenceLoaded] = React.useState(false);
  const systemMode: ThemeMode = systemColorScheme === 'dark' ? 'dark' : 'light';
  const mode: ThemeMode = preference === 'system' ? systemMode : preference;
  setColorScheme(mode);

  useEffect(() => {
    let mounted = true;
    const readPreference = async () => {
      try {
        const saved = Platform.OS === 'web'
          ? (typeof window !== 'undefined' ? window.localStorage.getItem(THEME_STORAGE_KEY) : null)
          : await SecureStorage.getItemAsync(THEME_STORAGE_KEY);
        if (mounted && (saved === 'system' || saved === 'light' || saved === 'dark')) setPreferenceState(saved);
      } catch { /* Keep system appearance when storage is unavailable. */ }
      finally { if (mounted) setPreferenceLoaded(true); }
    };
    void readPreference();
    return () => { mounted = false; };
  }, []);

  const setPreference = (next: ThemePreference) => {
    setPreferenceState(next);
    const save = Platform.OS === 'web'
      ? Promise.resolve().then(() => { if (typeof window !== 'undefined') window.localStorage.setItem(THEME_STORAGE_KEY, next); })
      : SecureStorage.setItemAsync(THEME_STORAGE_KEY, next);
    void save.catch(() => undefined);
  };
  const value = useMemo(() => ({ mode, colors: Colors, preference, setPreference }), [mode, preference, preferenceLoaded]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() { return useContext(ThemeContext); }

const whiteSurfaces = new Set(['#FFFFFF', '#FFF', '#FAFAFA', '#FAFAF8', '#F5F5F5', '#F3F8F4', '#F3F8FA', '#F4F8FA', '#EAF3EC', '#EDF6EF', '#E1EFE5']);
const darkSurfaces = new Set(['#050B16', '#09131E', '#0B1621', '#0D1824', '#12202B', '#1A2B36', '#172833', '#172B37', '#203846', '#20313B', '#07140F', '#0C1D15', '#102319', '#152D20', '#1B3828', '#294735', '#203A2A']);
const paleText = new Set(['#FFF', '#FFFFFF', '#F8FAFC', '#F9FAFB', '#FAFAFA', '#F5F5F5', '#F1F5F9', '#E5E7EB', '#D1D5DB', '#F4F8FA', '#E0E7E3']);
const darkText = new Set(['#17271E', '#17281E', '#15262F', '#1A202C', '#111827', '#1F2937', '#334155', '#405449', '#40564A', '#475569', '#5B6F62', '#667A6C', '#6B7280']);
const legacyBrandColors = new Set(['#B85D4C', '#934738', '#D47966', '#F09B83', '#087F55', '#066342', '#20A36D', '#159565', '#008775', '#007968', '#00D7C2']);
const legacyAccentColors = new Set(['#667B5D', '#2DF461', '#34D399', '#58C58B']);

function resolvePoppinsFont(weight: any): string {
  const w = String(weight || '');
  if (w === '900' || w === '800') return 'Poppins-ExtraBold';
  if (w === '700' || w === 'bold') return 'Poppins-Bold';
  if (w === '600') return 'Poppins-SemiBold';
  if (w === '500') return 'Poppins-Medium';
  return 'Poppins-Regular';
}

function resolveColors(style: any, mode: ThemeMode, property = '', owner = ''): any {
  const palette = ColorSchemes[mode];
  if (Array.isArray(style)) return style.map((item) => resolveColors(item, mode, property, owner));
  if (!style || typeof style !== 'object') {
    if (typeof style !== 'string') return style;
    const color = style.toUpperCase();
    if (property === 'backgroundColor') {
      if (whiteSurfaces.has(color)) {
        if (mode === 'dark' && /(active|badge|pill|add|capture|btn|button|plus)/i.test(owner)) {
          return style;
        }
        return palette.surface;
      }
      if (darkSurfaces.has(color)) return palette.surfaceWarm;
      if (legacyBrandColors.has(color)) return palette.primary;
      if (legacyAccentColors.has(color)) return palette.accent;
      if (color === '#C8DCCF' || color === '#203846') return palette.border;
      return style;
    }
    if (property.toLowerCase().includes('border') && property.toLowerCase().includes('color')) {
      if (['#203846', '#C8DCCF', '#DCE9DF', '#DDF2E5', '#C9D9DE', '#DDE8EB'].includes(color)) return palette.borderSubtle;
      return style;
    }
    if (property === 'color' || property === 'tintColor' || property === 'fill' || property === 'stroke') {
      const whiteText = ['#FFF', '#FFFFFF', '#F8FAFC', '#F9FAFB', '#FAFAFA', '#F5F5F5'].includes(color);
      if (whiteText && /(button|btn|cta|chip|badge|pill|action|selected|active|fab|trainingStartText|intakeScanText)/i.test(owner)) return style;
      if (mode === 'light' && paleText.has(color)) return palette.textPrimary;
      if (mode === 'dark' && darkText.has(color)) return palette.textPrimary;
      if (legacyBrandColors.has(color)) return palette.primary;
      if (legacyAccentColors.has(color)) return palette.accent;
      return style;
    }
    return style;
  }
  const output: Record<string, any> = {};
  for (const [key, value] of Object.entries(style)) output[key] = resolveColors(value, mode, key, owner || key);
  if ((output.fontSize !== undefined || output.fontWeight !== undefined) && !output.fontFamily) {
    output.fontFamily = resolvePoppinsFont(output.fontWeight);
  }
  return output;
}

export function useThemeStyles<T extends Record<string, any>>(factory: () => T): any {
  const { mode } = useTheme();
  return useMemo(() => StyleSheet.create(resolveColors(factory(), mode) as any), [factory, mode]);
}
