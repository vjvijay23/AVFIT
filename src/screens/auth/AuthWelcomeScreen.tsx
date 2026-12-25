import { useTheme, useThemeStyles } from '../../theme/ThemeContext';
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../theme/colors';
import { Radii, Spacing } from '../../theme/tokens';
import AvfitLogo from '../../components/common/AvfitLogo';
import { AmbientAuroraBackdrop } from '../../components/common/AuroraSurface';
import {
  Activity,
  Camera,
  Sparkles,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react-native';

interface AuthWelcomeScreenProps {
  navigation: any;
}

const INTRO_SLIDES = [
  {
    step: '01',
    eyebrow: 'LOGGING & FLOW',
    title: 'Your daily movement & calories, simplified.',
    subtitle:
      'Track outdoor GPS runs, walks, steps, and daily calorie targets in one calm matte dashboard.',
    Icon: Activity,
  },
  {
    step: '02',
    eyebrow: 'AI FOOD VISION',
    title: 'Snap a meal. Get instant macros.',
    subtitle:
      'Point your camera at any plate to estimate calories, carbs, fats, and proteins with portion control.',
    Icon: Camera,
  },
  {
    step: '03',
    eyebrow: 'COACH & TROPHIES',
    title: 'Personalized plans that grow with you.',
    subtitle:
      'Adaptive workouts, 7-day nutrition charts, and verified milestone trophies built around your goals.',
    Icon: Sparkles,
  },
];

export default function AuthWelcomeScreen({ navigation }: AuthWelcomeScreenProps) {
  const styles = useThemeStyles(createStyles);
  const { mode } = useTheme();
  const insets = useSafeAreaInsets();
  const [slideIndex, setSlideIndex] = useState(0);

  const slide = INTRO_SLIDES[slideIndex];
  const SlideIcon = slide.Icon;
  const isFirst = slideIndex === 0;
  const isLast = slideIndex === INTRO_SLIDES.length - 1;

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={Colors.background} />
      {mode === 'dark' && <AmbientAuroraBackdrop />}

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 32 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Row: Brand Logo & Skip */}
        <View style={styles.topRow}>
          <AvfitLogo size={42} showWordmark={true} />
          {!isLast && (
            <TouchableOpacity
              style={styles.skipPill}
              onPress={() => setSlideIndex(INTRO_SLIDES.length - 1)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Skip overview"
            >
              <Text style={styles.skipText}>Skip</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Overview Slide Card */}
        <View style={styles.heroCard}>
          <View style={styles.stepRow}>
            <Text style={styles.stepCounter}>{slide.step} / 03</Text>
            <View style={styles.dotsRow}>
              {INTRO_SLIDES.map((s, idx) => (
                <View
                  key={s.step}
                  style={[styles.dot, idx === slideIndex && styles.dotActive]}
                />
              ))}
            </View>
          </View>

          <View style={styles.heroCenterGraphic}>
            <View style={styles.athleteBadge}>
              <SlideIcon size={34} color={Colors.primaryLight} strokeWidth={2.2} />
            </View>
          </View>

          <Text style={styles.heroEyebrow}>{slide.eyebrow}</Text>
          <Text style={styles.heroTitle}>{slide.title}</Text>
          <Text style={styles.heroSubtitle}>{slide.subtitle}</Text>

          {/* Next / Back Intro Navigation */}
          <View style={styles.slideNavRow}>
            <TouchableOpacity
              style={[styles.backBtn, isFirst && styles.navBtnDisabled]}
              onPress={() => !isFirst && setSlideIndex((i) => Math.max(0, i - 1))}
              disabled={isFirst}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Previous overview slide"
            >
              <ArrowLeft size={16} color={isFirst ? Colors.textMuted : Colors.textPrimary} />
              <Text style={[styles.backBtnText, isFirst && styles.navBtnTextDisabled]}>Back</Text>
            </TouchableOpacity>

            {!isLast ? (
              <TouchableOpacity
                style={styles.nextBtn}
                onPress={() => setSlideIndex((i) => Math.min(INTRO_SLIDES.length - 1, i + 1))}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Next overview slide"
              >
                <Text style={styles.nextBtnText}>Next</Text>
                <ArrowRight size={16} color={Colors.navbarActiveIcon} />
              </TouchableOpacity>
            ) : (
              <View style={styles.readyBadge}>
                <Text style={styles.readyBadgeText}>Ready to start</Text>
              </View>
            )}
          </View>
        </View>

        {/* Account Entry CTAs */}
        <View style={styles.actionSection}>
          <TouchableOpacity
            style={styles.signupButton}
            onPress={() => navigation.navigate('Signup')}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Create your AVFIT account"
          >
            <Text style={styles.signupButtonText}>Create your account</Text>
            <ArrowRight size={18} color={Colors.navbarActiveIcon} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Log in to AVFIT"
          >
            <Text style={styles.loginButtonText}>I already have an account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = () => ({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenX,
    paddingTop: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  skipPill: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  skipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  heroCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.hero,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 22,
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  stepRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  stepCounter: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 1.2,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.border,
  },
  dotActive: {
    width: 22,
    backgroundColor: Colors.navbarActiveBadge,
  },
  heroCenterGraphic: {
    marginBottom: 20,
  },
  athleteBadge: {
    width: 84,
    height: 84,
    borderRadius: 28,
    backgroundColor: Colors.surfaceWarm,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    color: Colors.primaryLight,
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  heroTitle: {
    fontSize: 25,
    lineHeight: 32,
    fontWeight: '800',
    color: Colors.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  heroSubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 4,
    marginBottom: 22,
  },
  slideNavRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceWarm,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  navBtnDisabled: {
    opacity: 0.4,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  navBtnTextDisabled: {
    color: Colors.textMuted,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.navbarActiveBadge,
  },
  nextBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.navbarActiveIcon,
  },
  readyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.primarySoft,
  },
  readyBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Colors.primaryLight,
  },
  actionSection: {
    gap: 11,
  },
  signupButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.navbarActiveBadge,
    paddingVertical: 16,
    borderRadius: Radii.pill,
  },
  signupButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.navbarActiveIcon,
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    paddingVertical: 15,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  loginButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
});
