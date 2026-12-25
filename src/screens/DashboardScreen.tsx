import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  AppState,
  Modal,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../theme/colors';
import { Spacing, Radii, Typography } from '../theme/tokens';
import {
  Flame,
  Camera,
  PersonStanding,
  Bike,
  Mountain,
  Footprints,
  Dumbbell,
  MessageCircle,
  Plus,
  Utensils,
  ChevronLeft,
  ChevronRight,
  Moon,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import AvfitLogo from '../components/common/AvfitLogo';
import ProfileAvatar from '../components/common/ProfileAvatar';
import AITrainingCoachCard from '../components/dashboard/AITrainingCoachCard';
import { AmbientAuroraBackdrop, AuroraSurface } from '../components/common/AuroraSurface';
import { AuthService } from '../services/auth';
import { FitnessProfileService } from '../services/fitnessProfile';
import { ActivityService } from '../services/activityService';
import { BackendApi } from '../services/backendApi';
import { SecureStorage } from '../services/secureStorage';
import { SleepTrackerService, SleepRecord } from '../services/sleepTracker';
import { DailyHealthSummary, HealthIntegrationService } from '../services/healthIntegrationService';
import { FitnessProfile, UserProfile, UserFitnessStats, RecordedActivity } from '../types';

export default function DashboardScreen({ navigation }: any) {
  const styles = useThemeStyles(createStyles);
  const { mode } = useTheme();
  const insets = useSafeAreaInsets();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [fitnessProfile, setFitnessProfile] = useState<FitnessProfile | null>(null);
  const [userStats, setUserStats] = useState<UserFitnessStats | null>(null);
  const [recentActivities, setRecentActivities] = useState<RecordedActivity[]>([]);
  const [healthSummary, setHealthSummary] = useState<DailyHealthSummary | null>(null);
  const [todayMeals, setTodayMeals] = useState<Array<Record<string, any>>>([]);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => new Date().toDateString());
  const [weekOffset, setWeekOffset] = useState(0);
  const [sleepCardVisible, setSleepCardVisible] = useState(true);
  const [sleepRecords, setSleepRecords] = useState<SleepRecord[]>([]);
  const [sleepModalOpen, setSleepModalOpen] = useState(false);
  const [healthConnected, setHealthConnected] = useState(false);
  const [trainingRecommendation, setTrainingRecommendation] = useState<Record<string, any> | null>(null);
  const [trainingLoading, setTrainingLoading] = useState(false);
  const [trainingError, setTrainingError] = useState('');
  const fetchInFlight = useRef(false);
  const fetchQueued = useRef(false);

  const fetchData = async () => {
    if (fetchInFlight.current) {
      fetchQueued.current = true;
      return;
    }
    fetchInFlight.current = true;
    try {
      const [userResult, fitnessResult, statsResult, activitiesResult, connectedResult, trainingResult, mealsResult] = await Promise.allSettled([
        AuthService.getUserProfile(),
        FitnessProfileService.getFitnessProfile(),
        ActivityService.getUserStats(),
        ActivityService.getUserActivities(),
        HealthIntegrationService.isConnected(),
        BackendApi.getTrainingRecommendation(),
        BackendApi.getMeals(),
      ]);

      if (userResult.status === 'fulfilled') setUserProfile(userResult.value);
      if (fitnessResult.status === 'fulfilled') setFitnessProfile(fitnessResult.value);
      if (statsResult.status === 'fulfilled') setUserStats(statsResult.value);
      if (activitiesResult.status === 'fulfilled') setRecentActivities(activitiesResult.value);
      const loadedProfile = fitnessResult.status === 'fulfilled' ? fitnessResult.value : fitnessProfile;
      const remoteRec = trainingResult.status === 'fulfilled' ? trainingResult.value?.recommendation : null;
      if (isValidTrainingRecommendation(remoteRec)) {
        setTrainingRecommendation(remoteRec);
        setTrainingError('');
      } else {
        setTrainingRecommendation(buildFallbackTrainingRecommendation(loadedProfile));
        setTrainingError('');
      }
      if (mealsResult.status === 'fulfilled') {
        setTodayMeals(mealsResult.value.meals || []);
      }
      const connected = connectedResult.status === 'fulfilled' && connectedResult.value;
      setHealthConnected(connected);
      if (connected) {
        const summary = await HealthIntegrationService.getDailySummary().catch((error) => {
          console.warn('[Dashboard] Could not load daily health summary', error);
          return null;
        });
        setHealthSummary(summary);
      } else {
        setHealthSummary(null);
      }

      if (userResult.status === 'rejected' && !BackendApi.hasAuthToken()) {
        navigation?.getParent?.()?.reset?.({ index: 0, routes: [{ name: 'AuthWelcome' }] });
      }
      if ([userResult, fitnessResult, statsResult, activitiesResult].some((result) => result.status === 'rejected')) {
        console.warn('[Dashboard] Some account progress data could not be refreshed');
      }
    } finally {
      fetchInFlight.current = false;
      if (fetchQueued.current) {
        fetchQueued.current = false;
        void fetchData();
      }
    }
  };

  useEffect(() => {
    SecureStorage.getItemAsync('avfit_sleep_cycle_hidden').then((val) => {
      if (val === 'true') setSleepCardVisible(false);
    }).catch(() => undefined);
    void SleepTrackerService.checkAndRecordOnWake().then(() =>
      SleepTrackerService.getSleepRecords().then(setSleepRecords)
    );
    fetchData();
    const unsubscribe = navigation?.addListener?.('focus', () => {
      fetchData();
      void SleepTrackerService.getSleepRecords().then(setSleepRecords);
    });
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        void SleepTrackerService.markPhoneInactive();
      } else if (nextState === 'active') {
        void SleepTrackerService.checkAndRecordOnWake().then(() =>
          SleepTrackerService.getSleepRecords().then(setSleepRecords)
        );
        fetchData();
      }
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      appStateSubscription.remove();
    };
  }, [navigation]);

  const streakDays = userProfile?.streakCount || 0;
  const userName = userProfile?.fullName ? userProfile.fullName.split(' ')[0] : 'Athlete';
  const isNewUser = (userStats?.totalActivities || 0) === 0;

  const calorieTarget = fitnessProfile?.dailyCalorieTarget || 2000;
  const proteinTarget = fitnessProfile?.dailyProteinG || 140;
  const stepTarget = fitnessProfile?.dailyStepGoal || userStats?.todayStepGoal || 8000;

  const todayDate = new Date();
  const isViewingToday = selectedDateKey === todayDate.toDateString();
  const selectedMeals = todayMeals.filter(
    (meal: any) => meal.logged_at && new Date(meal.logged_at).toDateString() === selectedDateKey
  );
  const selectedDayActivities = recentActivities.filter(
    (activity) => new Date(activity.startTime || activity.createdAt).toDateString() === selectedDateKey
  );

  const stepsToday = isViewingToday
    ? (healthConnected ? (healthSummary?.steps || 0) : (userStats?.todaySteps || 0))
    : selectedDayActivities.reduce((sum, a) => sum + (a.sportType === 'walking' || a.sportType === 'running' ? Math.round((a.distanceKm || 0) * 1300) : 0), 0);
  const activityCaloriesToday = isViewingToday
    ? (healthConnected ? (healthSummary?.activeCalories || 0) : (userStats?.todayCalories || 0))
    : selectedDayActivities.reduce((sum, a) => sum + (Number(a.caloriesBurned) || 0), 0);
  const movementMinutesToday = selectedDayActivities
    .reduce((total, activity) => total + Math.max(0, Math.round(activity.activeDurationSeconds / 60)), 0);
  const goalLabel = fitnessProfile?.fitnessGoal?.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Set your goal';
  const eaten = selectedMeals.reduce((sum, meal) => sum + Math.max(0, Number(meal.calories) || 0), 0);
  const nutritionTarget = Math.max(1, Number(calorieTarget) || 2000);
  const remaining = Math.max(0, nutritionTarget - eaten);
  const eatenProtein = selectedMeals.reduce((sum, meal) => sum + Math.max(0, Number(meal.protein_g ?? meal.proteinG) || 0), 0);
  const eatenCarbs = selectedMeals.reduce((sum, meal) => sum + Math.max(0, Number(meal.carbs_g ?? meal.carbsG) || 0), 0);
  const eatenFat = selectedMeals.reduce((sum, meal) => sum + Math.max(0, Number(meal.fat_g ?? meal.fatG) || 0), 0);
  const carbTarget = Math.max(1, fitnessProfile?.dailyCarbsG || Math.round((nutritionTarget * 0.45) / 4));
  const fatTarget = Math.max(1, fitnessProfile?.dailyFatG || Math.round((nutritionTarget * 0.25) / 9));
  const protTarget = Math.max(1, proteinTarget || 140);

  const refreshTraining = async () => {
    setTrainingLoading(true);
    setTrainingError('');
    try {
      const result = await BackendApi.getTrainingRecommendation(true);
      const remoteRec = result?.recommendation;
      setTrainingRecommendation(
        isValidTrainingRecommendation(remoteRec)
          ? remoteRec
          : buildFallbackTrainingRecommendation(fitnessProfile)
      );
    } catch {
      setTrainingRecommendation(buildFallbackTrainingRecommendation(fitnessProfile));
    } finally { setTrainingLoading(false); }
  };

  const startRecommendedPlan = () => {
    if (trainingRecommendation?.activity_type === 'strength') {
      navigation?.navigate?.('GymWorkout', { initialWorkout: {
        name: trainingRecommendation.headline || 'AI Strength Workout',
        exercises: trainingRecommendation.workout || [],
      } });
    }
    else navigation?.navigate?.('Activity', { initialSport: trainingRecommendation?.activity_type === 'run' ? 'running' : 'walking' });
  };

  const selectedDateObj = new Date(selectedDateKey);
  const dateEyebrow = (Number.isNaN(selectedDateObj.getTime()) ? todayDate : selectedDateObj).toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).toUpperCase();

  const endOfToday = new Date(todayDate);
  endOfToday.setHours(23, 59, 59, 999);

  const weekStrip = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(todayDate);
    const currentDay = todayDate.getDay() === 0 ? 6 : todayDate.getDay() - 1;
    d.setDate(todayDate.getDate() - currentDay + (weekOffset * 7) + idx);
    return {
      key: d.toDateString(),
      letter: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][idx],
      num: d.getDate(),
      isToday: d.toDateString() === todayDate.toDateString(),
      isFuture: d.getTime() > endOfToday.getTime(),
    };
  });

  const weekRangeLabel = weekOffset === 0
    ? 'This Week'
    : `${new Date(weekStrip[0].key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${new Date(weekStrip[6].key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

  const toggleSleepCard = async (visible: boolean) => {
    setSleepCardVisible(visible);
    await SecureStorage.setItemAsync('avfit_sleep_cycle_hidden', visible ? 'false' : 'true').catch(() => undefined);
  };

  const selectedDaySleep = sleepRecords.filter((r) => r.dateKey === selectedDateKey);
  const selectedSleepMinutes = selectedDaySleep.reduce((sum, r) => sum + r.durationMinutes, 0);

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 14) }]}>
      <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={Colors.background} />
      {mode === 'dark' && <AmbientAuroraBackdrop />}

      {/* Top Header: Brand + Streak + Community + Avatar */}
      <View style={styles.topHeader}>
        <AvfitLogo size={32} showWordmark={true} />

        <View style={styles.headerActions}>
          <View style={styles.streakPill}>
            <Flame size={14} color={Colors.accentOrange} fill={Colors.accentOrange} />
            <Text style={styles.streakNumber}>{streakDays}</Text>
          </View>
          <TouchableOpacity
            style={styles.communityHeaderButton}
            onPress={() => navigation?.navigate?.('Community')}
            activeOpacity={0.84}
            accessibilityRole="button"
            accessibilityLabel="Open fitness community"
          >
            <MessageCircle size={18} color={Colors.textPrimary} strokeWidth={2.2} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={() => navigation?.navigate?.('ProfileEdit')}
            activeOpacity={0.8}
          >
            <ProfileAvatar userId={userProfile?.id} hasPhoto={userProfile?.hasProfilePhoto} photoUpdatedAt={userProfile?.photoUpdatedAt} emoji={userProfile?.avatarUrl || ''} size={40} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 112 + insets.bottom },
        ]}
      >
        {/* Greeting + Date Eyebrow */}
        <View style={styles.greetingSection}>
          <Text style={styles.dateEyebrow}>{dateEyebrow}</Text>
          <View style={styles.greetingRow}>
            <Text style={styles.greetingTitle} numberOfLines={1}>Hi, {userName}</Text>
            <View style={styles.goalTagPill}>
              <Text style={styles.goalTagText} numberOfLines={1}>
                {fitnessProfile ? goalLabel : 'Daily Focus'}
              </Text>
            </View>
          </View>
        </View>

        {/* Week Navigation + 7-Day Calendar Strip (Past & Today only) */}
        <View style={styles.weekNavRow}>
          <TouchableOpacity
            style={styles.weekNavBtn}
            onPress={() => setWeekOffset((w) => w - 1)}
            activeOpacity={0.75}
            accessibilityLabel="Previous week"
          >
            <ChevronLeft size={16} color={Colors.textPrimary} />
            <Text style={styles.weekNavText}>Prev Week</Text>
          </TouchableOpacity>
          <Text style={styles.weekRangeLabel}>{weekRangeLabel}</Text>
          <TouchableOpacity
            style={[styles.weekNavBtn, weekOffset >= 0 && { opacity: 0.35 }]}
            onPress={() => setWeekOffset((w) => Math.min(0, w + 1))}
            disabled={weekOffset >= 0}
            activeOpacity={0.75}
            accessibilityLabel="Next week"
          >
            <Text style={styles.weekNavText}>Next</Text>
            <ChevronRight size={16} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>
        <View style={styles.calendarStrip}>
          {weekStrip.map((day) => {
            const active = day.key === selectedDateKey;
            return (
              <TouchableOpacity
                key={day.key}
                style={[
                  styles.calendarDayCell,
                  active && styles.calendarDayCellActive,
                  day.isFuture && { opacity: 0.32 },
                ]}
                onPress={() => setSelectedDateKey(day.key)}
                disabled={day.isFuture}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: active, disabled: day.isFuture }}
              >
                <Text style={[styles.calendarDayLetter, active && styles.calendarDayLetterActive]}>{day.letter}</Text>
                <Text style={[styles.calendarDayNum, active && styles.calendarDayNumActive]}>{day.num}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* NOURIQ Calorie & Macro Smoke Glass Card */}
        <View style={styles.calorieGlassCard}>
          <View style={styles.calorieCardTopRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.cardEyebrow}>CALORIES LEFT</Text>
              <View style={styles.heroCalorieRow}>
                <Text style={styles.heroCalorieNum}>{remaining.toLocaleString()}</Text>
                <Text style={styles.heroCalorieUnit}>kcal</Text>
              </View>
              <Text style={styles.calorieSubMeta}>
                {eaten.toLocaleString()} eaten · Goal {nutritionTarget.toLocaleString()} kcal
              </Text>
            </View>

            <TouchableOpacity
              style={styles.macroRingWrap}
              onPress={() => navigation?.navigate?.('FoodScanner')}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Log or scan a meal"
            >
              <MacroSummaryRing
                carbProgress={eatenCarbs / carbTarget}
                fatProgress={eatenFat / fatTarget}
                proteinProgress={eatenProtein / protTarget}
              />
              <View style={styles.macroRingPlusBtn}>
                <Plus size={18} color={Colors.navbarActiveIcon} strokeWidth={2.8} />
              </View>
            </TouchableOpacity>
          </View>

          <View style={styles.macroBarsRow}>
            <MacroBar label="Carbs" current={Math.round(eatenCarbs)} target={carbTarget} color={Colors.carbs} styles={styles} />
            <MacroBar label="Fats" current={Math.round(eatenFat)} target={fatTarget} color={eatenFat > fatTarget ? Colors.over : Colors.fats} styles={styles} />
            <MacroBar label="Proteins" current={Math.round(eatenProtein)} target={protTarget} color={Colors.proteins} styles={styles} />
          </View>

          <View style={styles.mealFooterRow}>
            <Text style={styles.mealFooterCount}>
              {todayMeals.length} {todayMeals.length === 1 ? 'meal' : 'meals'} logged today
            </Text>
            <View style={styles.mealFooterPills}>
              <TouchableOpacity style={styles.glassMiniPill} onPress={() => navigation?.navigate?.('FoodScanner')} activeOpacity={0.82}>
                <Camera size={13} color={Colors.textPrimary} />
                <Text style={styles.glassMiniPillText}>Scan</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.glassMiniPill} onPress={() => navigation?.navigate?.('DietPlan')} activeOpacity={0.82}>
                <Utensils size={13} color={Colors.textPrimary} />
                <Text style={styles.glassMiniPillText}>Diary</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Featured Aurora Gradient Card: Calories to Burn & Movement */}
        <AuroraSurface style={styles.auroraBurnCard} borderRadius={Radii.card}>
          <View style={styles.auroraHeaderRow}>
            <Text style={styles.auroraEyebrow}>CALORIES TO BURN</Text>
            <TouchableOpacity onPress={() => navigation?.navigate?.('Achievements')} activeOpacity={0.8}>
              <Text style={styles.auroraLinkText}>Trophies →</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.auroraBodyRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.auroraHeroNum}>{activityCaloriesToday.toLocaleString()}</Text>
              <Text style={styles.auroraGoalText}>Goal: 500 kcal burned</Text>
            </View>
            <View style={styles.auroraStatsStack}>
              <View style={styles.auroraStatPill}>
                <Footprints size={14} color={Colors.onAurora} strokeWidth={2.4} />
                <Text style={styles.auroraStatText}>Steps {stepsToday.toLocaleString()} / {stepTarget.toLocaleString()}</Text>
              </View>
              <View style={styles.auroraStatPill}>
                <PersonStanding size={14} color={Colors.onAurora} strokeWidth={2.4} />
                <Text style={styles.auroraStatText}>Active {movementMinutesToday}m</Text>
              </View>
            </View>
          </View>
        </AuroraSurface>

        <AITrainingCoachCard
          recommendation={trainingRecommendation}
          profile={fitnessProfile}
          loading={trainingLoading}
          error={trainingError}
          onRefresh={refreshTraining}
          onStart={startRecommendedPlan}
          onProfile={() => navigation?.navigate?.('ProfileEdit')}
          onNutrition={() => navigation?.navigate?.('DietPlan')}
          calorieTarget={calorieTarget}
          proteinTarget={proteinTarget}
        />

        {/* Quick Start Session & Classic Plans */}
        <View style={styles.moveSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Quick Start</Text>
            <TouchableOpacity onPress={() => navigation?.navigate?.('Gym')} activeOpacity={0.75}>
              <Text style={styles.seeAllText}>Classic Plans →</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.moveShortcutRow}>
            <MoveShortcut icon={PersonStanding} label="Outdoor Run" onPress={() => navigation?.navigate?.('Activity', { initialSport: 'running' })} styles={styles} />
            <MoveShortcut icon={Footprints} label="Walk" onPress={() => navigation?.navigate?.('Activity', { initialSport: 'walking' })} styles={styles} />
            <MoveShortcut icon={Dumbbell} label="Workouts" onPress={() => navigation?.navigate?.('Gym')} styles={styles} />
          </View>
          <TouchableOpacity
            style={styles.classicMiniCard}
            onPress={() => navigation?.navigate?.('Gym')}
            activeOpacity={0.85}
          >
            <View style={styles.classicMiniLeft}>
              <Text style={styles.classicMiniEyebrow}>CLASSIC PLAN · CUSTOMIZED FOR YOU</Text>
              <Text style={styles.classicMiniTitle}>Full Body Builder · 28 Days</Text>
              <Text style={styles.classicMiniSub}>15 mins/day · Daily Challenge & Quick Workouts</Text>
            </View>
            <View style={styles.classicMiniCta}>
              <Text style={styles.classicMiniCtaText}>Open</Text>
            </View>
          </TouchableOpacity>

          {/* Night Sleep Cycle Card (Tracks only when phone is idle at night) */}
          {sleepCardVisible ? (
            <TouchableOpacity
              style={styles.classicMiniCard}
              onPress={() => setSleepModalOpen(true)}
              activeOpacity={0.85}
            >
              <View style={styles.wearableIconBox}>
                <Moon size={19} color={Colors.lilac} />
              </View>
              <View style={[styles.classicMiniLeft, { marginLeft: 10 }]}>
                <Text style={styles.classicMiniEyebrow}>NIGHT SLEEP TRACKING (IDLE PHONE)</Text>
                <Text style={styles.classicMiniTitle}>
                  {selectedSleepMinutes > 0
                    ? `${SleepTrackerService.formatDuration(selectedSleepMinutes)} Slept`
                    : 'Night Sleep Cycle'}
                </Text>
                <Text style={styles.classicMiniSub}>
                  {selectedSleepMinutes > 0
                    ? 'Recorded automatically while phone was inactive'
                    : 'Records separately when phone is idle overnight'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => void toggleSleepCard(false)}
                style={styles.sleepCloseBtn}
                accessibilityLabel="Remove night sleep cycle card"
              >
                <X size={15} color={Colors.textSecondary} />
              </TouchableOpacity>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => void toggleSleepCard(true)}
              style={styles.restoreSleepBtn}
              activeOpacity={0.75}
            >
              <Moon size={13} color={Colors.textSecondary} />
              <Text style={styles.restoreSleepText}>Show Night Sleep Cycle</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Dedicated Sleep Records Modal */}
        <Modal
          visible={sleepModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setSleepModalOpen(false)}
          statusBarTranslucent
        >
          <View style={styles.wearableBackdrop}>
            <View style={[styles.wearableSheet, { paddingBottom: Math.max(insets.bottom + 18, 24) }]}>
              <View style={styles.wearableHeader}>
                <Text style={styles.wearableTitle}>Night Sleep History</Text>
                <TouchableOpacity onPress={() => setSleepModalOpen(false)} style={styles.sleepCloseBtn}>
                  <X size={18} color={Colors.textPrimary} />
                </TouchableOpacity>
              </View>
              <Text style={styles.wearableDesc}>
                Sleep sessions are recorded automatically and stored separately whenever your phone remains inactive for 3+ hours overnight.
              </Text>
              {sleepRecords.length === 0 ? (
                <View style={styles.wearableOptionBtn}>
                  <Moon size={20} color={Colors.lilac} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.wearableOptionTitle}>No sleep sessions recorded yet</Text>
                    <Text style={styles.wearableOptionSub}>
                      Leave your phone idle overnight and your sleep cycle will appear here.
                    </Text>
                  </View>
                </View>
              ) : (
                <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
                  {sleepRecords.map((rec) => (
                    <View key={rec.id} style={styles.wearableOptionBtn}>
                      <Moon size={18} color={Colors.lilac} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.wearableOptionTitle}>
                          {SleepTrackerService.formatDuration(rec.durationMinutes)}
                        </Text>
                        <Text style={styles.wearableOptionSub}>
                          {new Date(rec.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                          {new Date(rec.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {rec.dateKey}
                        </Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>

        {/* Recent activities are shown only when the user has saved sessions. */}
        {!isNewUser && (
          <View style={styles.recentSection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>{isViewingToday ? 'Recent Activity' : `Workouts · ${selectedDateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}</Text>
              <TouchableOpacity onPress={() => navigation?.navigate?.('Record')}>
                <Text style={styles.seeAllText}>+ Record New</Text>
              </TouchableOpacity>
            </View>

            {(isViewingToday ? recentActivities : selectedDayActivities).slice(0, 3).map((act) => (
              <TouchableOpacity
                key={act.id}
                style={styles.activityItemCard}
                onPress={() => navigation?.navigate?.('ActivitySummary', { activity: act })}
                activeOpacity={0.8}
              >
                <View style={styles.activityItemIcon}>
                  {(() => {
                    const ActivityIcon: LucideIcon = act.sportType === 'cycling' ? Bike : act.sportType === 'weight_training' ? Dumbbell : act.sportType === 'hiking' ? Mountain : act.sportType === 'walking' ? Footprints : PersonStanding;
                    return <ActivityIcon size={19} color={Colors.primaryLight} />;
                  })()}
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.activityItemTitle} numberOfLines={1}>{act.title}</Text>
                  <Text style={styles.activityItemMeta} numberOfLines={1}>
                    {act.distanceKm > 0 ? `${act.distanceKm.toFixed(2)} km • ` : ''}
                    {Math.round(act.activeDurationSeconds / 60)} min • {act.caloriesBurned} kcal
                  </Text>
                </View>
                <Text style={styles.activityItemDate}>
                  {new Date(act.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function isValidTrainingRecommendation(rec: any): rec is Record<string, any> {
  if (!rec || typeof rec !== 'object') return false;
  const headline = String(rec.headline || '').trim();
  const summary = String(rec.summary || '').trim();
  if (!headline) return false;
  if (/gemini|api.?key|not configured|connect with|unavailable/i.test(`${headline} ${summary}`)) {
    return false;
  }
  return true;
}

function buildFallbackTrainingRecommendation(profile: FitnessProfile | null): Record<string, any> {
  const goal = profile?.fitnessGoal || 'general_fitness';
  const duration = profile?.preferredWorkoutDurationMin || 30;
  const level = profile?.fitnessLevel || 'beginner';
  const intensity = level === 'advanced' ? 'high' : level === 'intermediate' ? 'moderate' : 'steady';

  if (goal === 'weight_loss' || goal === 'endurance') {
    return {
      headline: goal === 'weight_loss' ? 'Fat-Burn Brisk Run & Core' : 'Endurance Pace Builder',
      activity_type: 'run',
      duration_minutes: duration,
      intensity,
      reason: `Tailored to your ${goal.replace(/_/g, ' ')} goal at a ${level} pace to maximize steady calorie burn.`,
      workout: [
        '5 min brisk warm-up walk',
        `${Math.max(15, duration - 10)} min steady-pace run`,
        '3 x 45s plank & mountain climbers',
        '5 min cool-down walk & stretch',
      ],
      tomorrow: 'Active recovery walk + mobility flow',
      nutrition_note: 'Pair post-workout with 25–35g lean protein and hydration.',
    };
  }

  if (goal === 'muscle_gain') {
    return {
      headline: 'Full-Body Strength Builder',
      activity_type: 'strength',
      duration_minutes: duration,
      intensity,
      reason: `Focused compound movements matched to your ${level} strength profile.`,
      workout: [
        'Goblet Squats — 3 sets x 12 reps',
        'Push-Ups or Chest Press — 3 sets x 10 reps',
        'Bent-Over Rows — 3 sets x 12 reps',
        'Plank Hold — 3 sets x 45 sec',
      ],
      tomorrow: 'Light 20 min recovery walk',
      nutrition_note: `Aim for ${profile?.dailyProteinG || 140}g daily protein to support muscle repair.`,
    };
  }

  return {
    headline: 'Balanced Cardio & Mobility',
    activity_type: 'walk',
    duration_minutes: duration,
    intensity,
    reason: `A sustainable ${duration}-minute session aligned with your daily activity target.`,
    workout: [
      `${duration} min brisk outdoor walk`,
      '10 bodyweight squats & lunges',
      '5 min hip & shoulder mobility',
    ],
    tomorrow: 'Full-body bodyweight circuit',
    nutrition_note: 'Stay consistent with balanced carbs, healthy fats, and protein.',
  };
}

function MacroBar({
  label,
  current,
  target,
  color,
  styles,
}: {
  label: string;
  current: number;
  target: number;
  color: string;
  styles: Record<string, any>;
}) {
  const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));
  return (
    <View style={styles.macroBarCol}>
      <Text style={styles.macroBarLabel}>{label}</Text>
      <View style={styles.macroBarTrack}>
        <View style={[styles.macroBarFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.macroBarNumbers} numberOfLines={1}>
        {current}
        <Text style={styles.macroBarTarget}>/{target} g</Text>
      </Text>
    </View>
  );
}

function MacroSummaryRing({
  carbProgress,
  fatProgress,
  proteinProgress,
}: {
  carbProgress: number;
  fatProgress: number;
  proteinProgress: number;
}) {
  const rings = [
    { radius: 34, progress: carbProgress, color: Colors.carbs },
    { radius: 26, progress: fatProgress, color: Colors.fats },
    { radius: 18, progress: proteinProgress, color: Colors.proteins },
  ];
  return (
    <Svg width={80} height={80} viewBox="0 0 80 80">
      {rings.map((ring) => {
        const circumference = 2 * Math.PI * ring.radius;
        const p = Math.max(0.06, Math.min(1, ring.progress));
        return (
          <React.Fragment key={ring.color}>
            <Circle cx="40" cy="40" r={ring.radius} fill="none" stroke={ring.color} strokeOpacity={0.18} strokeWidth="5" />
            <Circle
              cx="40"
              cy="40"
              r={ring.radius}
              fill="none"
              stroke={ring.color}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${circumference * p} ${circumference}`}
              rotation={-90}
              originX="40"
              originY="40"
            />
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

function MoveShortcut({ icon: Icon, label, onPress, styles }: { icon: LucideIcon; label: string; onPress: () => void; styles: Record<string, any> }) {
  return (
    <TouchableOpacity style={styles.moveShortcut} onPress={onPress} activeOpacity={0.82} accessibilityRole="button" accessibilityLabel={`Start ${label}`}>
      <View style={styles.moveShortcutIcon}><Icon size={20} color={Colors.primaryLight} strokeWidth={2.3} /></View>
      <Text style={styles.moveShortcutLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{label}</Text>
    </TouchableOpacity>
  );
}

const createStyles = () => ({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.screenX,
    paddingVertical: Spacing.xs,
  },
  avatarContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  communityHeaderButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
    gap: 4,
  },
  streakNumber: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.xs,
  },
  greetingSection: {
    marginTop: 6,
    marginBottom: 14,
  },
  dateEyebrow: {
    ...Typography.dotoEyebrow,
    color: Colors.textMuted,
    marginBottom: 4,
  },
  greetingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  greetingTitle: {
    ...Typography.screenTitle,
    color: Colors.textPrimary,
    flex: 1,
  },
  goalTagPill: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    maxWidth: 145,
  },
  goalTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  calendarStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.cardGap,
    paddingHorizontal: 2,
  },
  calendarDayCell: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 42,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 3,
  },
  calendarDayCellActive: {
    backgroundColor: Colors.navbarActiveBadge,
  },
  calendarDayLetter: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  calendarDayLetterActive: {
    color: Colors.navbarActiveIcon,
  },
  calendarDayNum: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  calendarDayNumActive: {
    color: Colors.navbarActiveIcon,
  },
  calorieGlassCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.card,
    padding: Spacing.cardPad,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: Spacing.cardGap,
  },
  calorieCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardEyebrow: {
    ...Typography.dotoEyebrow,
    color: Colors.textMuted,
    marginBottom: 4,
  },
  heroCalorieRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  heroCalorieNum: {
    ...Typography.heroNumber,
    color: Colors.textPrimary,
  },
  heroCalorieUnit: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  calorieSubMeta: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  macroRingWrap: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  macroRingPlusBtn: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.navbarActiveBadge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  macroBarsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  macroBarCol: {
    flex: 1,
    minWidth: 0,
  },
  macroBarLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  macroBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
    overflow: 'hidden',
    marginBottom: 6,
  },
  macroBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  macroBarNumbers: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  macroBarTarget: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  mealFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  mealFooterCount: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  mealFooterPills: {
    flexDirection: 'row',
    gap: 8,
  },
  glassMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surfaceWarm,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  glassMiniPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  auroraBurnCard: {
    padding: Spacing.cardPad,
    marginBottom: Spacing.cardGap,
  },
  auroraHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  auroraEyebrow: {
    ...Typography.dotoEyebrow,
    color: Colors.onAurora,
  },
  auroraLinkText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: Colors.onAurora,
  },
  auroraBodyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  auroraHeroNum: {
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '800',
    color: Colors.onAurora,
    letterSpacing: -1,
  },
  auroraGoalText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  auroraStatsStack: {
    gap: 6,
    alignItems: 'flex-end',
  },
  auroraStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(124, 98, 184, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  auroraStatText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: Colors.onAurora,
  },
  moveSection: {
    marginBottom: Spacing.cardGap,
  },
  moveShortcutRow: {
    flexDirection: 'row',
    gap: 10,
  },
  classicMiniCard: {
    marginTop: 12,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  classicMiniLeft: { flex: 1 },
  classicMiniEyebrow: { color: Colors.primaryLight, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  classicMiniTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '800', marginTop: 2 },
  classicMiniSub: { color: Colors.textSecondary, fontSize: 12, marginTop: 2 },
  classicMiniCta: { backgroundColor: Colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  classicMiniCtaText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  weekNavRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  weekNavBtn: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  weekNavText: { color: Colors.textPrimary, fontSize: 11, fontWeight: '700' },
  weekRangeLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700' },
  wearableIconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  sleepCloseBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  restoreSleepBtn: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8 },
  restoreSleepText: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600' },
  wearableBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.65)' },
  wearableSheet: { backgroundColor: Colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, borderTopWidth: 1, borderColor: Colors.border },
  wearableHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  wearableTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: '800' },
  wearableDesc: { color: Colors.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: 16 },
  wearableOptionBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Colors.surfaceMuted, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: Colors.border, marginBottom: 10 },
  wearableOptionTitle: { color: Colors.textPrimary, fontSize: 14, fontWeight: '800' },
  wearableOptionSub: { color: Colors.textSecondary, fontSize: 12, marginTop: 2 },
  moveShortcut: {
    flex: 1,
    minHeight: 82,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  moveShortcutIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: Colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveShortcutLabel: {
    color: Colors.textPrimary,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  recentSection: {
    marginBottom: Spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    ...Typography.sectionTitle,
    color: Colors.textPrimary,
  },
  seeAllText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.primaryLight,
  },
  activityItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 8,
  },
  activityItemIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: Colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityItemTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  activityItemMeta: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  activityItemDate: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
  },
});
