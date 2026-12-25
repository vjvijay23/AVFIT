import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Camera, CheckCircle2, ChevronDown, ChevronRight, Flame, Plus, Save, Sparkles, Utensils, X } from 'lucide-react-native';
import { BackendApi } from '../services/backendApi';
import { Colors, DesignTokens } from '../theme/colors';
import { AmbientAuroraBackdrop } from '../components/common/AuroraSurface';
import AppNoticeCard from '../components/common/AppNoticeCard';

type Meal = { meal_type?: 'breakfast' | 'lunch' | 'snack' | 'dinner'; name: string; portion: string; calories: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g: number };
type DietDay = { day: string; meals: Meal[]; daily_totals: Record<string, number> };
type DietPlan = { title: string; goal_summary: string; daily_targets: Record<string, number>; days: DietDay[]; notes: string[] };

export default function DietPlanScreen({ navigation, route }: any) {
  const styles = useThemeStyles(createStyles);
  const { mode } = useTheme();
  const insets = useSafeAreaInsets();
  const [focus, setFocus] = useState('');
  const [plan, setPlan] = useState<DietPlan | null>(null);
  const [todayMeals, setTodayMeals] = useState<Array<Record<string, any>>>([]);
  const [calorieTarget, setCalorieTarget] = useState(0);
  const [fitnessProfile, setFitnessProfile] = useState<Record<string, any> | null>(null);
  const [dayIndex, setDayIndex] = useState(0);
  const [dayDropdownOpen, setDayDropdownOpen] = useState(false);
  const [planExpanded, setPlanExpanded] = useState(false);
  const [mealFilter, setMealFilter] = useState('all');
  const [showMealFilter, setShowMealFilter] = useState(false);
  const [manualEntryOpen, setManualEntryOpen] = useState(false);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [manualCategory, setManualCategory] = useState('lunch');
  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFat, setManualFat] = useState('');
  const [savingMeal, setSavingMeal] = useState(false);
  const [manualEntryError, setManualEntryError] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState('');
  const signedIn = BackendApi.hasAuthToken();
  const selectedDay = useMemo(() => plan?.days[Math.min(dayIndex, Math.max(0, (plan?.days.length || 1) - 1))], [plan, dayIndex]);
  const caloriesEaten = useMemo(() => todayMeals.reduce((sum, meal) => sum + Number(meal.calories || 0), 0), [todayMeals]);
  const filteredMeals = useMemo(() => mealFilter === 'all' ? todayMeals : todayMeals.filter((meal) => String(meal.meal_type || '').toLowerCase() === mealFilter), [todayMeals, mealFilter]);

  const openManualEntry = () => {
    if (!signedIn) {
      setNotice('Sign in to save meals to your account.');
      navigation.navigate('Login');
      return;
    }
    setManualEntryError('');
    setManualEntryOpen(true);
  };

  const loadNutrition = async () => {
    if (!BackendApi.hasAuthToken()) { setLoading(false); return; }
    const [planResult, mealsResult, profileResult] = await Promise.allSettled([
      BackendApi.getLatestDietPlan(), BackendApi.getMeals(), BackendApi.getFitnessProfile(),
    ]);
    if (planResult.status === 'fulfilled') {
      const savedPlan = planResult.value.plan?.plan || null;
      if (savedPlan && Array.isArray(savedPlan.days) && savedPlan.days.length > 0) {
        setPlan(savedPlan); setDayIndex(0);
        if (savedPlan?.daily_targets?.calories) setCalorieTarget(Number(savedPlan.daily_targets.calories));
      }
    }
    if (mealsResult.status === 'fulfilled') {
      const today = localDateKey(new Date());
      setTodayMeals(mealsResult.value.meals.filter((meal) => meal.logged_at && localDateKey(new Date(meal.logged_at)) === today));
    }
    if (profileResult.status === 'fulfilled') {
      const prof = profileResult.value.profile || null;
      setFitnessProfile(prof);
      const target = Number(prof?.daily_calorie_target || prof?.dailyCalorieTarget || 0);
      if (target > 0) setCalorieTarget(target);
    }
  };

  useEffect(() => {
    void loadNutrition().finally(() => setLoading(false));
    // Refresh the diary when returning from the scanner so saved meals appear immediately.
    const unsubscribe = navigation?.addListener?.('focus', () => { void loadNutrition(); });
    return unsubscribe;
  }, [navigation]);

  const generate = async () => {
    setNotice(''); setGenerating(true);
    try {
      if (BackendApi.hasAuthToken()) {
        const response = await BackendApi.generateDietPlan(focus.trim() || undefined);
        const remotePlan = response?.plan?.plan;
        if (remotePlan && Array.isArray(remotePlan.days) && remotePlan.days.length > 0) {
          setPlan(remotePlan); setDayIndex(0);
          setCalorieTarget(Number(remotePlan?.daily_targets?.calories || calorieTarget));
          setPlanExpanded(true);
          return;
        }
      }
    } catch {
      // Fall through to profile-aware 7-day plan builder.
    } finally {
      setGenerating(false);
    }
    const fallbackPlan = buildFallbackDietPlan(fitnessProfile, focus.trim(), calorieTarget);
    setPlan(fallbackPlan);
    setDayIndex(0);
    setCalorieTarget(Number(fallbackPlan.daily_targets.calories || calorieTarget || 2100));
    setPlanExpanded(true);
  };

  const saveManualMeal = async () => {
    const calories = Number(manualCalories);
    const dishName = manualName.trim();
    if (!dishName || !Number.isFinite(calories) || calories <= 0 || calories > 10000) {
      setManualEntryError('Enter a food name and calories from 1 to 10,000 kcal.');
      return;
    }
    setSavingMeal(true); setManualEntryError('');
    try {
      await BackendApi.createMeal({
        dishName, portionGrams: 100, calories,
        proteinG: Number(manualProtein) || 0,
        carbsG: Number(manualCarbs) || 0,
        fatG: Number(manualFat) || 0,
        fiberG: 0,
        confidence: 'manual',
        mealType: manualCategory,
      });
      setManualEntryOpen(false); setCategoryDropdownOpen(false);
      setManualName(''); setManualCalories(''); setManualProtein(''); setManualCarbs(''); setManualFat('');
      await loadNutrition();
      setNotice(`${dishName} added to today’s food log.`);
    } catch (error: any) {
      setManualEntryError(error?.message || 'Could not save this entry. Check your connection and try again.');
    } finally { setSavingMeal(false); }
  };

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={Colors.background} />
      {mode === 'dark' && <AmbientAuroraBackdrop />}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => route?.name === 'Diet' ? navigation.navigate('Dashboard') : navigation.goBack()} style={styles.backButton} accessibilityLabel="Go back"><ArrowLeft color={Colors.textPrimary} size={21} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.title}>Nutrition</Text><Text style={styles.subtitle}>Today&apos;s meals and targets</Text></View>
      </View>
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: 140 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        <View style={styles.generatorCard}>
          <View style={styles.generatorHeader}>
            <View style={styles.generatorIcon}><Sparkles size={21} color={Colors.primary} /></View>
            <View style={{ flex: 1 }}><Text style={styles.generatorTitle}>AI meal plan</Text><Text style={styles.generatorSubtitle}>A personal 7-day guide</Text></View>
            <View style={styles.weekBadge}><Text style={styles.weekBadgeText}>7 DAYS</Text></View>
          </View>
          {signedIn ? <>
            <Text style={styles.label}>Optional preference</Text>
            <TextInput value={focus} onChangeText={setFocus} placeholder="e.g. quick vegetarian dinners" placeholderTextColor={Colors.textMuted} style={styles.input} maxLength={300} returnKeyType="done" />
            <TouchableOpacity style={[styles.primaryButton, generating && styles.buttonDisabled]} onPress={generate} disabled={generating} activeOpacity={0.85}>
              {generating ? <ActivityIndicator color={Colors.navbarActiveIcon} /> : <><Sparkles color={Colors.navbarActiveIcon} size={18} /><Text style={styles.primaryButtonText}>{plan ? 'Refresh plan' : 'Create my plan'}</Text></>}
            </TouchableOpacity>
          </> : <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.navigate('Login')}><Text style={styles.primaryButtonText}>Sign in to personalize your chart</Text></TouchableOpacity>}
        </View>

        {!!notice && <AppNoticeCard message={notice} tone="warning" compact />}
        {loading && <View style={styles.loadingCard}><ActivityIndicator color={Colors.primary} /><Text style={styles.helpText}>Loading your saved chart…</Text></View>}
        {!loading && <View style={styles.todayCaloriesCard}>
          <View style={styles.todayCaloriesHeader}>
            <View style={{ flex: 1 }}><Text style={styles.todayCaloriesTitle}>Today&apos;s intake</Text><Text style={styles.todayCaloriesSubtitle}>{calorieTarget > 0 ? `Goal ${calorieTarget.toLocaleString()} kcal` : 'Set a calorie goal in your profile'}</Text></View>
            <TouchableOpacity style={styles.roundAddButton} onPress={openManualEntry} accessibilityRole="button" accessibilityLabel="Add meal manually"><Plus size={20} color={Colors.navbarActiveIcon} /></TouchableOpacity>
          </View>
          <View style={styles.todayCaloriesValueRow}>
            <Text style={styles.todayCaloriesValue}>{caloriesEaten.toLocaleString()} <Text style={styles.todayCaloriesUnit}>/ {calorieTarget > 0 ? calorieTarget.toLocaleString() : '—'} kcal</Text></Text>
            {calorieTarget > 0 && <Text style={styles.remainingCalories}>{calorieTarget > caloriesEaten ? `${(calorieTarget - caloriesEaten).toLocaleString()} left` : `${(caloriesEaten - calorieTarget).toLocaleString()} over`}</Text>}
          </View>
          <View style={styles.todayCaloriesTrack}><View style={[styles.todayCaloriesFill, { width: `${calorieTarget > 0 ? Math.min(100, caloriesEaten / calorieTarget * 100) : 0}%` }]} /></View>
          <View style={styles.mealActions}>
            <TouchableOpacity style={styles.mealActionButton} onPress={openManualEntry}><Plus size={16} color={Colors.primary} /><Text style={styles.mealActionText}>Add food</Text></TouchableOpacity>
            <TouchableOpacity style={styles.mealActionButton} onPress={() => navigation.navigate('FoodScanner')}><Camera size={16} color={Colors.primary} /><Text style={styles.mealActionText}>Scan photo</Text></TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.filterButton} onPress={() => setShowMealFilter((open) => !open)} accessibilityRole="button" accessibilityState={{ expanded: showMealFilter }}>
            <Text style={styles.filterLabel}>{mealFilter === 'all' ? 'All meals' : mealFilter[0].toUpperCase() + mealFilter.slice(1)}</Text><ChevronDown size={17} color={Colors.textSecondary} style={showMealFilter ? { transform: [{ rotate: '180deg' }] } : undefined} />
          </TouchableOpacity>
          {showMealFilter && <View style={styles.filterOptions}>{[{ id: 'all', label: 'All meals' }, { id: 'breakfast', label: 'Breakfast' }, { id: 'lunch', label: 'Lunch' }, { id: 'snack', label: 'Snack' }, { id: 'dinner', label: 'Dinner' }].map((item) => <TouchableOpacity key={item.id} style={styles.filterOption} onPress={() => { setMealFilter(item.id); setShowMealFilter(false); }}><Text style={[styles.filterOptionText, mealFilter === item.id && styles.filterOptionActive]}>{item.label}</Text></TouchableOpacity>)}</View>}
          {filteredMeals.length ? filteredMeals.map((meal, index) => <View key={String(meal.id || `${meal.dish_name}-${index}`)} style={styles.loggedMealRow}>
            <View style={styles.loggedMealIcon}><Utensils size={16} color={Colors.primary} /></View>
            <View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.loggedMealName}>{meal.dish_name || meal.name || 'Meal'}</Text><Text style={styles.loggedMealType}>{String(meal.meal_type || 'meal').replace(/^./, (letter: string) => letter.toUpperCase())}</Text></View>
            <Text style={styles.mealSlotCalories}>{Number(meal.calories || 0).toLocaleString()} kcal</Text>
          </View>) : <Text style={styles.noMealsText}>{todayMeals.length ? 'No entries for this meal type.' : 'No meals logged today yet.'}</Text>}
        </View>}

        {plan && <>
          <TouchableOpacity style={styles.planToggle} onPress={() => setPlanExpanded((open) => !open)} accessibilityRole="button" accessibilityState={{ expanded: planExpanded }}>
            <View style={styles.planToggleIcon}><Sparkles size={18} color={Colors.primary} /></View>
            <View style={{ flex: 1 }}><Text style={styles.planToggleTitle}>Your 7-day meal plan</Text><Text style={styles.planToggleSubtitle}>{plan.title || 'Personalized for you'}</Text></View>
            <ChevronDown size={20} color={Colors.primary} style={planExpanded ? { transform: [{ rotate: '180deg' }] } : undefined} />
          </TouchableOpacity>
          {planExpanded && <>
            <View style={styles.planHero}>
              <View style={styles.planHeroTop}><View style={styles.planSparkle}><Sparkles size={18} color={Colors.primary} /></View><Text style={styles.planEyebrow}>PERSONALIZED FOR YOU</Text><View style={styles.savedPill}><CheckCircle2 size={13} color={Colors.primary} /><Text style={styles.savedText}>Saved</Text></View></View>
              <Text style={styles.planTitle}>{plan.title}</Text>
              <Text numberOfLines={2} style={styles.planSummary}>{plan.goal_summary}</Text>
              <View style={styles.targetsGrid}>
                <Target label="Calories" value={plan.daily_targets.calories} unit="kcal" color={Colors.accentOrange} />
                <Target label="Protein" value={plan.daily_targets.protein_g} unit="g" color={Colors.primary} />
                <Target label="Carbs" value={plan.daily_targets.carbs_g} unit="g" color={Colors.blue} />
                <Target label="Fat" value={plan.daily_targets.fat_g} unit="g" color={Colors.lilac} />
              </View>
            </View>
          <Text style={styles.sectionTitle}>Your week</Text>
          <TouchableOpacity style={styles.dayDropdownButton} onPress={() => setDayDropdownOpen((open) => !open)} accessibilityRole="button" accessibilityState={{ expanded: dayDropdownOpen }}>
            <View style={{ flex: 1 }}><Text style={styles.dayDropdownLabel}>{selectedDay?.day || 'Choose a day'}</Text><Text style={styles.dayDropdownCalories}>{Number(selectedDay?.daily_totals?.calories || 0).toLocaleString()} kcal</Text></View>
            <ChevronDown size={18} color={Colors.textSecondary} style={dayDropdownOpen ? { transform: [{ rotate: '180deg' }] } : undefined} />
          </TouchableOpacity>
          {dayDropdownOpen && <View style={styles.dayDropdownOptions}>{plan.days.map((day, index) => <TouchableOpacity key={`${day.day}-${index}`} style={[styles.dayDropdownOption, index === dayIndex && styles.dayDropdownOptionActive]} onPress={() => { setDayIndex(index); setDayDropdownOpen(false); }}>
            <Text style={[styles.dayDropdownLabel, index === dayIndex && styles.dayDropdownSelectedLabel]}>{day.day}</Text><Text style={styles.dayDropdownCalories}>{Number(day.daily_totals.calories || 0).toLocaleString()} kcal</Text>
          </TouchableOpacity>)}</View>}

          {selectedDay && <View style={styles.dayCard}>
            <View style={styles.dayHeader}>
              <View><Text style={styles.dayEyebrow}>MEAL SCHEDULE</Text><Text style={styles.dayTitle}>{selectedDay.day}</Text></View>
              <View style={styles.dayKcalBadge}><Flame size={16} color={Colors.accentOrange} /><Text style={styles.dayKcalText}>{selectedDay.daily_totals.calories || 0} kcal</Text></View>
            </View>
            <View style={styles.dailyMacroRow}>
              <Macro label="Protein" value={selectedDay.daily_totals.protein_g} color={Colors.primary} />
              <Macro label="Carbs" value={selectedDay.daily_totals.carbs_g} color={Colors.blue} />
              <Macro label="Fat" value={selectedDay.daily_totals.fat_g} color={Colors.lilac} />
              <Macro label="Fiber" value={selectedDay.daily_totals.fiber_g} color={Colors.accentOrange} />
            </View>
            {selectedDay.meals.map((meal, index) => <View key={`${selectedDay.day}-${index}`} style={styles.mealRow}>
              <View style={styles.mealIndex}><Text style={styles.mealIndexText}>{index + 1}</Text></View>
              <View style={{ flex: 1 }}><Text style={styles.mealType}>{meal.meal_type === 'snack' ? 'Afternoon snack' : meal.meal_type || ['Breakfast', 'Lunch', 'Dinner'][index] || 'Meal'}</Text><Text style={styles.mealName}>{meal.name}</Text><Text style={styles.mealPortion}>{meal.portion}</Text><Text style={styles.mealMacros}>P {meal.protein_g}g · C {meal.carbs_g}g · F {meal.fat_g}g · Fiber {meal.fiber_g}g</Text></View>
              <Text style={styles.mealCalories}>{meal.calories} kcal</Text>
            </View>)}
          </View>}

          {!!plan.notes?.length && <View style={styles.notesCard}><Text style={styles.sectionTitle}>Helpful notes</Text>{plan.notes.slice(0, 3).map((note, index) => <View key={index} style={styles.noteRow}><CheckCircle2 size={16} color={Colors.primary} /><Text style={styles.noteText}>{note}</Text></View>)}</View>}
          <Text style={styles.disclaimer}>Nutrition estimates are approximate. Check ingredients and labels for allergens. This chart is general wellness guidance, not medical advice.</Text>
          </>}
        </>}
      </ScrollView>

      <Modal visible={manualEntryOpen} transparent animationType="slide" onRequestClose={() => setManualEntryOpen(false)}>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalKeyboard}>
            <View style={[styles.manualCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={styles.manualHeader}><View><Text style={styles.manualTitle}>Add food</Text><Text style={styles.manualSubtitle}>Log your meal manually</Text></View><TouchableOpacity style={styles.modalClose} onPress={() => setManualEntryOpen(false)} accessibilityLabel="Close manual meal form"><X color={Colors.textSecondary} size={20} /></TouchableOpacity></View>
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                {!!manualEntryError && <View accessibilityRole="alert" style={styles.manualError}><Text style={styles.manualErrorText}>{manualEntryError}</Text></View>}
                <Text style={styles.label}>Food name</Text>
                <TextInput value={manualName} onChangeText={setManualName} placeholder="e.g. Idli and sambar" placeholderTextColor={Colors.textMuted} style={styles.input} maxLength={120} returnKeyType="next" />
                <Text style={styles.label}>Meal</Text>
                <TouchableOpacity style={styles.categoryButton} onPress={() => setCategoryDropdownOpen((open) => !open)} accessibilityRole="button" accessibilityState={{ expanded: categoryDropdownOpen }}><Text style={styles.categoryButtonText}>{manualCategory === 'snack' ? 'Snack' : manualCategory[0].toUpperCase() + manualCategory.slice(1)}</Text><ChevronDown size={17} color={Colors.textSecondary} style={categoryDropdownOpen ? { transform: [{ rotate: '180deg' }] } : undefined} /></TouchableOpacity>
                {categoryDropdownOpen && <View style={styles.categoryOptions}>{[{ id: 'breakfast', label: 'Breakfast' }, { id: 'lunch', label: 'Lunch' }, { id: 'snack', label: 'Snack' }, { id: 'dinner', label: 'Dinner' }].map((item) => <TouchableOpacity key={item.id} style={styles.filterOption} onPress={() => { setManualCategory(item.id); setCategoryDropdownOpen(false); }}><Text style={[styles.filterOptionText, manualCategory === item.id && styles.filterOptionActive]}>{item.label}</Text></TouchableOpacity>)}</View>}
                <Text style={[styles.label, { marginTop: 14 }]}>Calories</Text>
                <TextInput value={manualCalories} onChangeText={(value) => setManualCalories(value.replace(/[^0-9]/g, ''))} placeholder="kcal" placeholderTextColor={Colors.textMuted} style={styles.input} keyboardType="number-pad" maxLength={5} />
                <Text style={[styles.label, { marginTop: 14 }]}>Macros (optional, grams)</Text>
                <View style={styles.macroInputs}>
                  <TextInput value={manualProtein} onChangeText={(value) => setManualProtein(value.replace(/[^0-9.]/g, ''))} placeholder="Protein" placeholderTextColor={Colors.textMuted} style={[styles.input, styles.macroInput]} keyboardType="decimal-pad" />
                  <TextInput value={manualCarbs} onChangeText={(value) => setManualCarbs(value.replace(/[^0-9.]/g, ''))} placeholder="Carbs" placeholderTextColor={Colors.textMuted} style={[styles.input, styles.macroInput]} keyboardType="decimal-pad" />
                  <TextInput value={manualFat} onChangeText={(value) => setManualFat(value.replace(/[^0-9.]/g, ''))} placeholder="Fat" placeholderTextColor={Colors.textMuted} style={[styles.input, styles.macroInput]} keyboardType="decimal-pad" />
                </View>
                <TouchableOpacity style={[styles.primaryButton, savingMeal && styles.buttonDisabled]} onPress={saveManualMeal} disabled={savingMeal}>
                  {savingMeal ? <ActivityIndicator color="#fff" /> : <><Save size={18} color="#fff" /><Text style={styles.primaryButtonText}>Save meal</Text></>}
                </TouchableOpacity>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

function Target({ label, value, unit, color }: { label: string; value?: number; unit: string; color: string }) {
  const styles = useThemeStyles(createStyles);
  return <View style={styles.target}><Text style={[styles.targetValue, { color }]}>{value ?? '—'}<Text style={styles.targetUnit}> {unit}</Text></Text><Text style={styles.targetLabel}>{label} / day</Text></View>;
}
function Macro({ label, value, color }: { label: string; value?: number; color: string }) {
  const styles = useThemeStyles(createStyles);
  return <View style={styles.macroItem}><View style={[styles.macroDot, { backgroundColor: color }]} /><Text style={styles.macroValue}>{value ?? 0}g</Text><Text style={styles.macroLabel}>{label}</Text></View>;
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const createStyles = () => ({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { paddingHorizontal: DesignTokens.content.horizontal, paddingTop: DesignTokens.spacing.sm, paddingBottom: 158 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: DesignTokens.content.horizontal, paddingBottom: DesignTokens.spacing.xs, gap: DesignTokens.spacing.sm },
  backButton: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surface, borderRadius: 16, borderWidth: 1, borderColor: Colors.borderSubtle },
  title: { color: Colors.textPrimary, fontSize: 24, fontWeight: '900' },
  subtitle: { color: Colors.textSecondary, fontSize: 14, marginTop: 3 },
  generatorCard: { backgroundColor: Colors.surface, borderRadius: DesignTokens.radius.card, padding: DesignTokens.spacing.lg, borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: DesignTokens.spacing.lg },
  generatorHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, marginBottom: 18 },
  generatorIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: Colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  generatorTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: '900' },
  generatorSubtitle: { color: Colors.textSecondary, fontSize: 13, lineHeight: 18, marginTop: 3 },
  weekBadge: { backgroundColor: Colors.surfaceWarm, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 8, marginTop: 2 },
  weekBadgeText: { color: Colors.primary, fontSize: 11, fontWeight: '900' },
  label: { color: Colors.textPrimary, fontWeight: '800', fontSize: 13, marginBottom: 8 },
  input: { minHeight: 54, borderWidth: 1.5, borderColor: Colors.border, borderRadius: 14, paddingHorizontal: 14, color: Colors.textPrimary, fontSize: 15, backgroundColor: Colors.backgroundLight },
  primaryButton: { minHeight: 54, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9, backgroundColor: Colors.navbarActiveBadge, borderRadius: 999, marginTop: 13, paddingHorizontal: 18 },
  primaryButtonText: { color: Colors.navbarActiveIcon, fontSize: 15.5, fontWeight: '800' },
  buttonDisabled: { opacity: 0.7 },
  loadingCard: { alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: Colors.surface, borderRadius: 20, padding: 24 },
  helpText: { color: Colors.textSecondary, fontSize: 15, lineHeight: 22 },
  emptyCard: { alignItems: 'center', backgroundColor: Colors.surface, padding: 24, borderRadius: 22, borderWidth: 1, borderColor: Colors.borderSubtle, marginTop: 2 },
  emptyIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: Colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: '900', textAlign: 'center', marginBottom: 7 },
  planHero: { backgroundColor: Colors.surfaceWarm, borderRadius: DesignTokens.radius.hero, padding: DesignTokens.spacing.xl, marginTop: 2, marginBottom: DesignTokens.spacing.xl, borderWidth: 1, borderColor: Colors.borderSubtle },
  planHeroTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planSparkle: { width: 31, height: 31, borderRadius: 11, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center' },
  planEyebrow: { flex: 1, color: Colors.primary, fontSize: 11, fontWeight: '900', letterSpacing: 0.7 },
  savedPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: Colors.surface, borderRadius: 10 },
  savedText: { color: Colors.primary, fontSize: 11, fontWeight: '800' },
  planTitle: { color: Colors.textPrimary, fontSize: 23, fontWeight: '900', marginTop: 14 },
  planSummary: { color: Colors.textSecondary, fontSize: 15, lineHeight: 22, marginTop: 5 },
  targetsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  target: { width: '48%', minHeight: 78, justifyContent: 'center', backgroundColor: Colors.background, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12 },
  targetValue: { fontSize: 22, fontWeight: '900' },
  targetUnit: { color: Colors.textSecondary, fontSize: 13, fontWeight: '700' },
  targetLabel: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 2 },
  sectionTitle: { color: Colors.textPrimary, fontSize: 19, fontWeight: '900', marginBottom: 11 },
  dayDropdownButton: { minHeight: 56, flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 15, paddingHorizontal: 15, marginBottom: 12, borderWidth: 1, borderColor: Colors.borderSubtle },
  dayDropdownLabel: { color: Colors.textPrimary, fontSize: 14, fontWeight: '900' },
  dayDropdownCalories: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 2 },
  dayDropdownOptions: { backgroundColor: Colors.surface, borderRadius: 15, marginTop: -6, marginBottom: 12, borderWidth: 1, borderColor: Colors.borderSubtle, overflow: 'hidden' },
  dayDropdownOption: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.borderSubtle },
  dayDropdownOptionActive: { backgroundColor: Colors.primarySoft },
  dayDropdownSelectedLabel: { color: Colors.primary },
  dayCard: { backgroundColor: Colors.surface, borderRadius: DesignTokens.radius.card, padding: DesignTokens.spacing.lg, borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: DesignTokens.spacing.sm },
  todayCaloriesCard: { backgroundColor: Colors.surfaceWarm, borderRadius: DesignTokens.radius.card, padding: DesignTokens.spacing.lg, borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: DesignTokens.spacing.lg },
  todayCaloriesHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 15 },
  todayCaloriesTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '900' },
  todayCaloriesSubtitle: { color: Colors.textSecondary, fontSize: 12, marginTop: 3 },
  logMealButton: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, borderRadius: 11, backgroundColor: Colors.primarySoft },
  logMealText: { color: Colors.primary, fontSize: 11, fontWeight: '900' },
  todayCaloriesValueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 9 },
  todayCaloriesValue: { color: Colors.textPrimary, fontSize: 22, fontWeight: '900' },
  todayCaloriesUnit: { color: Colors.textSecondary, fontSize: 13, fontWeight: '700' },
  remainingCalories: { color: Colors.primary, fontSize: 12, fontWeight: '900' },
  todayCaloriesTrack: { height: 10, borderRadius: 8, backgroundColor: Colors.backgroundLight, overflow: 'hidden' },
  todayCaloriesFill: { height: '100%', borderRadius: 8, backgroundColor: Colors.accentOrange },
  roundAddButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21, backgroundColor: Colors.navbarActiveBadge },
  mealActions: { flexDirection: 'row', gap: 9, marginTop: 14, marginBottom: 5 },
  mealActionButton: { flex: 1, minHeight: 43, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: Colors.primarySoft, borderRadius: 13 },
  mealActionText: { color: Colors.primary, fontSize: 13, fontWeight: '900' },
  filterButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 13, backgroundColor: Colors.backgroundLight, borderRadius: 12, marginTop: 8 },
  filterLabel: { color: Colors.textPrimary, fontSize: 13, fontWeight: '800' },
  filterOptions: { backgroundColor: Colors.surface, borderRadius: 12, marginTop: 5, borderWidth: 1, borderColor: Colors.borderSubtle, overflow: 'hidden' },
  filterOption: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.borderSubtle },
  filterOptionText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '700' },
  filterOptionActive: { color: Colors.primary, fontWeight: '900' },
  loggedMealRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: StyleSheet.hairlineWidth, borderColor: Colors.borderSubtle },
  loggedMealIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: Colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  loggedMealName: { color: Colors.textPrimary, fontSize: 14, fontWeight: '800' },
  loggedMealType: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  noMealsText: { color: Colors.textSecondary, fontSize: 13, paddingVertical: 14 },
  planToggle: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: Colors.surface, borderRadius: 19, padding: 14, borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: 16 },
  planToggleIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: Colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  planToggleTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '900' },
  planToggleSubtitle: { color: Colors.textSecondary, fontSize: 11, marginTop: 3 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8,18,20,0.48)' },
  modalKeyboard: { width: '100%', justifyContent: 'flex-end' },
  manualCard: { maxHeight: '88%', backgroundColor: Colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 21 },
  manualHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  manualTitle: { color: Colors.textPrimary, fontSize: 22, fontWeight: '900' },
  manualSubtitle: { color: Colors.textSecondary, fontSize: 13, marginTop: 3 },
  modalClose: { width: 38, height: 38, borderRadius: 13, backgroundColor: Colors.backgroundLight, alignItems: 'center', justifyContent: 'center' },
  manualError: { backgroundColor: '#FDE8E7', borderColor: '#F4B6B3', borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 14 },
  manualErrorText: { color: '#A52E2A', fontSize: 13, lineHeight: 18, fontWeight: '700' },
  categoryButton: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, backgroundColor: Colors.backgroundLight, borderWidth: 1, borderColor: Colors.border, borderRadius: 14 },
  categoryButtonText: { color: Colors.textPrimary, fontSize: 14, fontWeight: '700' },
  categoryOptions: { backgroundColor: Colors.surface, borderRadius: 12, marginTop: 5, borderWidth: 1, borderColor: Colors.borderSubtle, overflow: 'hidden' },
  macroInputs: { flexDirection: 'row', gap: 8 },
  macroInput: { flex: 1, minWidth: 0, paddingHorizontal: 9, fontSize: 13, textAlign: 'center' },
  mealSlotCalories: { color: Colors.primary, fontSize: 13, fontWeight: '900' },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  dayEyebrow: { fontSize: 11, letterSpacing: 0.8, color: Colors.textMuted, fontWeight: '900' },
  dayTitle: { color: Colors.textPrimary, fontSize: 22, fontWeight: '900', marginTop: 2 },
  dayKcalBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: Colors.accentSoft, borderRadius: 13 },
  dayKcalText: { color: Colors.primary, fontSize: 14, fontWeight: '900' },
  dailyMacroRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: Colors.surfaceWarm, borderRadius: 15, paddingVertical: 12, paddingHorizontal: 8, marginBottom: 4 },
  macroItem: { alignItems: 'center', flex: 1 },
  macroDot: { width: 7, height: 7, borderRadius: 4, marginBottom: 5 },
  macroValue: { color: Colors.textPrimary, fontSize: 15, fontWeight: '900' },
  macroLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 2 },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderColor: Colors.borderSubtle },
  mealIndex: { width: 31, height: 31, borderRadius: 11, backgroundColor: Colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  mealIndexText: { color: Colors.primary, fontSize: 13, fontWeight: '900' },
  mealName: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800' },
  mealType: { color: Colors.primary, fontSize: 11, fontWeight: '900', letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 3 },
  mealPortion: { color: Colors.textSecondary, fontSize: 13, marginTop: 3 },
  mealMacros: { color: Colors.textMuted, fontSize: 12, marginTop: 5 },
  mealCalories: { color: Colors.primary, fontSize: 13, fontWeight: '900' },
  notesCard: { backgroundColor: Colors.surface, borderRadius: 21, padding: 17, borderWidth: 1, borderColor: Colors.borderSubtle, gap: 10 },
  noteRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  noteText: { flex: 1, color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
  disclaimer: { color: Colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 14, marginHorizontal: 3 },
});

function buildFallbackDietPlan(profile: Record<string, any> | null, focusText: string, existingTarget: number): DietPlan {
  const goal = String(profile?.primary_goal || profile?.primaryGoal || 'general_fitness').toLowerCase();
  const dietPref = `${String(profile?.dietary_preference || profile?.dietaryPreference || '')} ${focusText}`.toLowerCase();
  const isVeg = /veg|plant|vegan/.test(dietPref) && !/non/.test(dietPref);
  const targetCalories = existingTarget > 0
    ? existingTarget
    : goal.includes('loss') ? 1750 : goal.includes('gain') ? 2450 : 2100;

  const scale = targetCalories / 2100;
  const s = (n: number) => Math.max(1, Math.round(n * scale));

  const breakfasts: Meal[] = isVeg ? [
    { meal_type: 'breakfast', name: 'Oats, Chia & Almond Milk Bowl', portion: '1 bowl (320 g)', calories: s(420), protein_g: s(18), carbs_g: s(58), fat_g: s(13), fiber_g: s(9) },
    { meal_type: 'breakfast', name: 'Paneer Bhurji & Multigrain Toast', portion: '2 slices + 120 g', calories: s(450), protein_g: s(24), carbs_g: s(40), fat_g: s(20), fiber_g: s(6) },
    { meal_type: 'breakfast', name: 'Moong Dal Chilla with Mint Chutney', portion: '3 chillas', calories: s(390), protein_g: s(22), carbs_g: s(48), fat_g: s(10), fiber_g: s(8) },
  ] : [
    { meal_type: 'breakfast', name: 'Scrambled Eggs, Avocado & Sourdough', portion: '3 eggs + 2 slices', calories: s(460), protein_g: s(26), carbs_g: s(36), fat_g: s(22), fiber_g: s(6) },
    { meal_type: 'breakfast', name: 'Greek Yogurt Berry & Whey Parfait', portion: '1 bowl (300 g)', calories: s(410), protein_g: s(30), carbs_g: s(44), fat_g: s(11), fiber_g: s(7) },
    { meal_type: 'breakfast', name: 'Masala Omelette & Oats Upma', portion: '1 plate (310 g)', calories: s(440), protein_g: s(25), carbs_g: s(46), fat_g: s(16), fiber_g: s(6) },
  ];

  const lunches: Meal[] = isVeg ? [
    { meal_type: 'lunch', name: 'Quinoa, Chickpea & Roasted Veggie Bowl', portion: '1 large bowl (420 g)', calories: s(620), protein_g: s(26), carbs_g: s(82), fat_g: s(18), fiber_g: s(14) },
    { meal_type: 'lunch', name: 'Dal Tadka, Brown Rice & Cucumber Raita', portion: '1 thali (450 g)', calories: s(640), protein_g: s(24), carbs_g: s(90), fat_g: s(16), fiber_g: s(12) },
    { meal_type: 'lunch', name: 'Tofu & Broccoli Stir-Fry with Jasmine Rice', portion: '1 plate (400 g)', calories: s(590), protein_g: s(28), carbs_g: s(72), fat_g: s(19), fiber_g: s(9) },
  ] : [
    { meal_type: 'lunch', name: 'Grilled Chicken Breast, Brown Rice & Greens', portion: '1 plate (420 g)', calories: s(640), protein_g: s(46), carbs_g: s(68), fat_g: s(16), fiber_g: s(8) },
    { meal_type: 'lunch', name: 'Tandoori Chicken Bowl with Quinoa & Salad', portion: '1 bowl (400 g)', calories: s(610), protein_g: s(44), carbs_g: s(62), fat_g: s(18), fiber_g: s(9) },
    { meal_type: 'lunch', name: 'Baked Salmon, Sweet Potato & Asparagus', portion: '1 plate (390 g)', calories: s(650), protein_g: s(42), carbs_g: s(58), fat_g: s(24), fiber_g: s(8) },
  ];

  const snacks: Meal[] = [
    { meal_type: 'snack', name: 'Roasted Makhana & Handful of Almonds', portion: '45 g', calories: s(240), protein_g: s(8), carbs_g: s(24), fat_g: s(13), fiber_g: s(4) },
    { meal_type: 'snack', name: 'Apple Slices with Natural Peanut Butter', portion: '1 apple + 1 tbsp', calories: s(260), protein_g: s(7), carbs_g: s(32), fat_g: s(12), fiber_g: s(5) },
    { meal_type: 'snack', name: 'Sprouted Chana & Lemon Salad', portion: '1 cup (160 g)', calories: s(230), protein_g: s(12), carbs_g: s(36), fat_g: s(4), fiber_g: s(8) },
  ];

  const dinners: Meal[] = isVeg ? [
    { meal_type: 'dinner', name: 'Grilled Paneer Tikka & Sauteed Spinach', portion: '220 g + salad', calories: s(540), protein_g: s(30), carbs_g: s(28), fat_g: s(32), fiber_g: s(7) },
    { meal_type: 'dinner', name: 'Palak Tofu with 2 Whole-Wheat Rotis', portion: '1 bowl + 2 rotis', calories: s(520), protein_g: s(26), carbs_g: s(58), fat_g: s(18), fiber_g: s(10) },
    { meal_type: 'dinner', name: 'Lentil Soup & Herb-Roasted Vegetables', portion: '1 large bowl (380 g)', calories: s(490), protein_g: s(24), carbs_g: s(64), fat_g: s(12), fiber_g: s(13) },
  ] : [
    { meal_type: 'dinner', name: 'Herb-Grilled Fish & Steamed Broccoli', portion: '240 g + veggies', calories: s(520), protein_g: s(42), carbs_g: s(30), fat_g: s(22), fiber_g: s(7) },
    { meal_type: 'dinner', name: 'Chicken & Vegetable Clear Soup + 2 Rotis', portion: '1 bowl + 2 rotis', calories: s(530), protein_g: s(38), carbs_g: s(54), fat_g: s(14), fiber_g: s(8) },
    { meal_type: 'dinner', name: 'Turkey / Chicken Stir-Fry with Bell Peppers', portion: '350 g', calories: s(510), protein_g: s(40), carbs_g: s(36), fat_g: s(20), fiber_g: s(7) },
  ];

  const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const days: DietDay[] = dayNames.map((day, idx) => {
    const meals = [
      breakfasts[idx % breakfasts.length],
      lunches[idx % lunches.length],
      snacks[idx % snacks.length],
      dinners[idx % dinners.length],
    ];
    return {
      day,
      meals,
      daily_totals: {
        calories: meals.reduce((acc, m) => acc + m.calories, 0),
        protein_g: meals.reduce((acc, m) => acc + m.protein_g, 0),
        carbs_g: meals.reduce((acc, m) => acc + m.carbs_g, 0),
        fat_g: meals.reduce((acc, m) => acc + m.fat_g, 0),
      },
    };
  });

  const avgDay = days[0].daily_totals;
  return {
    title: focusText ? `${focusText} · 7-Day Plan` : '7-Day Personalized Nutrition Plan',
    goal_summary: `Tailored around ${Math.round(avgDay.calories)} kcal/day${isVeg ? ' (Vegetarian)' : ''} for ${goal.replace(/_/g, ' ')}.`,
    daily_targets: avgDay,
    days,
    notes: [
      'Drink 2.5–3 L of water spaced evenly through the day.',
      'Aim to hit your protein target across all 3 main meals for steady recovery.',
      'Targets are personalized estimates — adjust portions based on hunger and weekly progress.',
    ],
  };
}
