import React, { useMemo, useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  ArrowRight,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  X,
  Zap,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../theme/colors';
import { useThemeStyles } from '../../theme/ThemeContext';
import { AuroraSurface } from '../common/AuroraSurface';

const CLASSIC_HERO_IMG = require('../../../assets/workouts/classic-hero.jpg');
const WEIGHT_LOSS_HERO_IMG = require('../../../assets/workouts/weight-loss-hero.jpg');
const CALISTHENICS_HERO_IMG = require('../../../assets/workouts/calisthenics-hero.jpg');
const EQUIPMENT_DUMBBELLS_IMG = require('../../../assets/workouts/equipment-dumbbells.jpg');
const QUICK_THUMBS: Record<string, any[]> = {
  Chest: [
    CALISTHENICS_HERO_IMG,
    CLASSIC_HERO_IMG,
    EQUIPMENT_DUMBBELLS_IMG,
  ],
  'Shoulder & Back': [
    EQUIPMENT_DUMBBELLS_IMG,
    CLASSIC_HERO_IMG,
    CALISTHENICS_HERO_IMG,
  ],
  Abs: [
    CALISTHENICS_HERO_IMG,
    WEIGHT_LOSS_HERO_IMG,
    CLASSIC_HERO_IMG,
  ],
  Leg: [
    WEIGHT_LOSS_HERO_IMG,
    CLASSIC_HERO_IMG,
    EQUIPMENT_DUMBBELLS_IMG,
  ],
};

type ExerciseSeed = {
  name: string;
  primaryMuscle: string;
  equipment: string;
  sets: number;
  reps: number;
  weightKg: number;
};

type ClassicPlanItem = {
  id: string;
  daysLabel: string;
  title: string;
  subtitle: string;
  tag: string;
  category: string[];
  level: string;
  dailyTime: string;
  targetArea: string;
  equipment: string;
  accentColor: string;
  cardBgColor: string;
  heroImage: any;
  exercises: ExerciseSeed[];
};

const CLASSIC_PLANS: ClassicPlanItem[] = [
  {
    id: 'full-body-builder',
    daysLabel: '28 Days',
    title: 'FULL BODY BUILDER',
    subtitle: 'Balanced compound & bodyweight progression tailored to build lean strength.',
    tag: 'CUSTOMIZED FOR YOU',
    category: ['All', 'For You', 'Full body', 'Build muscle'],
    level: 'Intermediate',
    dailyTime: '15 mins',
    targetArea: 'Full Body',
    equipment: 'No Equipment',
    accentColor: Colors.primary,
    cardBgColor: '#1E3A8A',
    heroImage: CLASSIC_HERO_IMG,
    exercises: [
      { name: 'Push-Ups', primaryMuscle: 'chest', equipment: 'bodyweight', sets: 3, reps: 15, weightKg: 0 },
      { name: 'Bodyweight Squats', primaryMuscle: 'legs', equipment: 'bodyweight', sets: 3, reps: 18, weightKg: 0 },
      { name: 'Plank Shoulder Taps', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 16, weightKg: 0 },
      { name: 'Reverse Lunges', primaryMuscle: 'legs', equipment: 'bodyweight', sets: 3, reps: 12, weightKg: 0 },
    ],
  },
  {
    id: 'ultimate-weight-loss',
    daysLabel: '60 Days',
    title: 'ULTIMATE WEIGHT LOSS',
    subtitle: 'Shred fat and tone your entire body with high-output metabolic circuits.',
    tag: 'PRO',
    category: ['All', 'Lose Weight', 'Full body'],
    level: 'All Levels',
    dailyTime: '18 mins',
    targetArea: 'Fat Burn',
    equipment: 'Bodyweight',
    accentColor: '#10B981',
    cardBgColor: '#0A7E62',
    heroImage: WEIGHT_LOSS_HERO_IMG,
    exercises: [
      { name: 'Jumping Jacks', primaryMuscle: 'cardio', equipment: 'bodyweight', sets: 3, reps: 30, weightKg: 0 },
      { name: 'Mountain Climbers', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 24, weightKg: 0 },
      { name: 'Squat Jumps', primaryMuscle: 'legs', equipment: 'bodyweight', sets: 3, reps: 14, weightKg: 0 },
      { name: 'Burpees', primaryMuscle: 'full_body', equipment: 'bodyweight', sets: 3, reps: 10, weightKg: 0 },
    ],
  },
  {
    id: 'calisthenics-plan',
    daysLabel: '28 Days',
    title: 'CALISTHENICS PLAN',
    subtitle: 'Master bodyweight mechanics to maximize lean muscle gain and control.',
    tag: 'PRO',
    category: ['All', 'Build muscle', 'For You'],
    level: 'Intermediate',
    dailyTime: '20 mins',
    targetArea: 'Upper & Core',
    equipment: 'Bodyweight',
    accentColor: '#8B5CF6',
    cardBgColor: '#6D28D9',
    heroImage: CALISTHENICS_HERO_IMG,
    exercises: [
      { name: 'Diamond Push-Ups', primaryMuscle: 'chest', equipment: 'bodyweight', sets: 3, reps: 12, weightKg: 0 },
      { name: 'Pike Push-Ups', primaryMuscle: 'shoulders', equipment: 'bodyweight', sets: 3, reps: 10, weightKg: 0 },
      { name: 'Hollow Body Hold', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 30, weightKg: 0 },
      { name: 'Bulgarian Split Squats', primaryMuscle: 'legs', equipment: 'bodyweight', sets: 3, reps: 12, weightKg: 0 },
    ],
  },
  {
    id: 'abs-14-day',
    daysLabel: '14 Days',
    title: 'CORE & ABS SHRED',
    subtitle: 'Focused 14-day core stability & abdominal definition routine.',
    tag: 'DAILY CHALLENGE',
    category: ['All', '14 Days Plan', 'Abs', 'Lose Weight'],
    level: 'Beginner',
    dailyTime: '10 mins',
    targetArea: 'Abs & Core',
    equipment: 'Mat Only',
    accentColor: '#F59E0B',
    cardBgColor: '#B45309',
    heroImage: CALISTHENICS_HERO_IMG,
    exercises: [
      { name: 'Bicycle Crunches', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 20, weightKg: 0 },
      { name: 'Leg Raises', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 15, weightKg: 0 },
      { name: 'Russian Twists', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 24, weightKg: 0 },
      { name: 'Forearm Plank', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 45, weightKg: 0 },
    ],
  },
  {
    id: 'arm-sculpt',
    daysLabel: '14 Days',
    title: 'LEAN ARM & SHOULDER',
    subtitle: 'Sculpt biceps, triceps, and shoulders with dumbbells or bodyweight.',
    tag: 'POPULAR',
    category: ['All', '14 Days Plan', 'Arm', 'Build muscle'],
    level: 'Beginner',
    dailyTime: '12 mins',
    targetArea: 'Arms',
    equipment: 'Dumbbells / BW',
    accentColor: '#3B82F6',
    cardBgColor: '#1D4ED8',
    heroImage: EQUIPMENT_DUMBBELLS_IMG,
    exercises: [
      { name: 'Tricep Dips', primaryMuscle: 'arms', equipment: 'bodyweight', sets: 3, reps: 15, weightKg: 0 },
      { name: 'Dumbbell Bicep Curls', primaryMuscle: 'arms', equipment: 'dumbbell', sets: 3, reps: 12, weightKg: 8 },
      { name: 'Lateral Raises', primaryMuscle: 'shoulders', equipment: 'dumbbell', sets: 3, reps: 14, weightKg: 5 },
      { name: 'Incline Push-Ups', primaryMuscle: 'chest', equipment: 'bodyweight', sets: 3, reps: 15, weightKg: 0 },
    ],
  },
];

const QUICK_START_MUSCLES = ['Chest', 'Shoulder & Back', 'Abs', 'Leg'] as const;
type QuickMuscle = typeof QUICK_START_MUSCLES[number];

const QUICK_START_WORKOUTS: Record<QuickMuscle, Array<{ level: 'Beginner' | 'Intermediate' | 'Advanced'; mins: number; exercises: ExerciseSeed[] }>> = {
  Chest: [
    {
      level: 'Beginner',
      mins: 10,
      exercises: [
        { name: 'Incline Push-Ups', primaryMuscle: 'chest', equipment: 'bodyweight', sets: 3, reps: 12, weightKg: 0 },
        { name: 'Knee Push-Ups', primaryMuscle: 'chest', equipment: 'bodyweight', sets: 3, reps: 12, weightKg: 0 },
        { name: 'Chest Squeeze Press', primaryMuscle: 'chest', equipment: 'bodyweight', sets: 3, reps: 15, weightKg: 0 },
      ],
    },
    {
      level: 'Intermediate',
      mins: 13,
      exercises: [
        { name: 'Push-Ups', primaryMuscle: 'chest', equipment: 'bodyweight', sets: 4, reps: 15, weightKg: 0 },
        { name: 'Wide-Grip Push-Ups', primaryMuscle: 'chest', equipment: 'bodyweight', sets: 3, reps: 12, weightKg: 0 },
        { name: 'Dumbbell Bench Press', primaryMuscle: 'chest', equipment: 'dumbbell', sets: 3, reps: 12, weightKg: 14 },
      ],
    },
    {
      level: 'Advanced',
      mins: 16,
      exercises: [
        { name: 'Decline Push-Ups', primaryMuscle: 'chest', equipment: 'bodyweight', sets: 4, reps: 15, weightKg: 0 },
        { name: 'Diamond Push-Ups', primaryMuscle: 'chest', equipment: 'bodyweight', sets: 3, reps: 14, weightKg: 0 },
        { name: 'Dumbbell Chest Fly', primaryMuscle: 'chest', equipment: 'dumbbell', sets: 4, reps: 12, weightKg: 12 },
      ],
    },
  ],
  'Shoulder & Back': [
    {
      level: 'Beginner',
      mins: 10,
      exercises: [
        { name: 'Superman Hold', primaryMuscle: 'back', equipment: 'bodyweight', sets: 3, reps: 15, weightKg: 0 },
        { name: 'Arm Circles & Raises', primaryMuscle: 'shoulders', equipment: 'bodyweight', sets: 3, reps: 20, weightKg: 0 },
        { name: 'Bent-Over Dumbbell Row', primaryMuscle: 'back', equipment: 'dumbbell', sets: 3, reps: 12, weightKg: 8 },
      ],
    },
    {
      level: 'Intermediate',
      mins: 14,
      exercises: [
        { name: 'Dumbbell Shoulder Press', primaryMuscle: 'shoulders', equipment: 'dumbbell', sets: 4, reps: 12, weightKg: 10 },
        { name: 'Lateral Raises', primaryMuscle: 'shoulders', equipment: 'dumbbell', sets: 3, reps: 15, weightKg: 6 },
        { name: 'One-Arm Dumbbell Row', primaryMuscle: 'back', equipment: 'dumbbell', sets: 3, reps: 12, weightKg: 14 },
      ],
    },
    {
      level: 'Advanced',
      mins: 18,
      exercises: [
        { name: 'Pike Push-Ups', primaryMuscle: 'shoulders', equipment: 'bodyweight', sets: 4, reps: 12, weightKg: 0 },
        { name: 'Pull-Ups', primaryMuscle: 'back', equipment: 'bodyweight', sets: 4, reps: 8, weightKg: 0 },
        { name: 'Arnold Press', primaryMuscle: 'shoulders', equipment: 'dumbbell', sets: 3, reps: 12, weightKg: 12 },
      ],
    },
  ],
  Abs: [
    {
      level: 'Beginner',
      mins: 8,
      exercises: [
        { name: 'Crunches', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 15, weightKg: 0 },
        { name: 'Heel Touches', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 20, weightKg: 0 },
        { name: 'Forearm Plank', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 30, weightKg: 0 },
      ],
    },
    {
      level: 'Intermediate',
      mins: 12,
      exercises: [
        { name: 'Bicycle Crunches', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 22, weightKg: 0 },
        { name: 'Leg Raises', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 15, weightKg: 0 },
        { name: 'Russian Twists', primaryMuscle: 'core', equipment: 'bodyweight', sets: 3, reps: 24, weightKg: 0 },
      ],
    },
    {
      level: 'Advanced',
      mins: 15,
      exercises: [
        { name: 'V-Ups', primaryMuscle: 'core', equipment: 'bodyweight', sets: 4, reps: 15, weightKg: 0 },
        { name: 'Mountain Climbers', primaryMuscle: 'core', equipment: 'bodyweight', sets: 4, reps: 30, weightKg: 0 },
        { name: 'Plank Shoulder Taps', primaryMuscle: 'core', equipment: 'bodyweight', sets: 4, reps: 20, weightKg: 0 },
      ],
    },
  ],
  Leg: [
    {
      level: 'Beginner',
      mins: 10,
      exercises: [
        { name: 'Bodyweight Squats', primaryMuscle: 'legs', equipment: 'bodyweight', sets: 3, reps: 15, weightKg: 0 },
        { name: 'Glute Bridges', primaryMuscle: 'legs', equipment: 'bodyweight', sets: 3, reps: 15, weightKg: 0 },
        { name: 'Standing Calf Raises', primaryMuscle: 'legs', equipment: 'bodyweight', sets: 3, reps: 20, weightKg: 0 },
      ],
    },
    {
      level: 'Intermediate',
      mins: 14,
      exercises: [
        { name: 'Goblet Squats', primaryMuscle: 'legs', equipment: 'dumbbell', sets: 4, reps: 12, weightKg: 12 },
        { name: 'Walking Lunges', primaryMuscle: 'legs', equipment: 'bodyweight', sets: 3, reps: 16, weightKg: 0 },
        { name: 'Romanian Deadlift', primaryMuscle: 'legs', equipment: 'dumbbell', sets: 3, reps: 12, weightKg: 14 },
      ],
    },
    {
      level: 'Advanced',
      mins: 18,
      exercises: [
        { name: 'Bulgarian Split Squats', primaryMuscle: 'legs', equipment: 'dumbbell', sets: 4, reps: 12, weightKg: 12 },
        { name: 'Squat Jumps', primaryMuscle: 'legs', equipment: 'bodyweight', sets: 4, reps: 15, weightKg: 0 },
        { name: 'Single-Leg Calf Raises', primaryMuscle: 'legs', equipment: 'bodyweight', sets: 3, reps: 18, weightKg: 0 },
      ],
    },
  ],
};

const PLAN_FILTER_CHIPS = ['All', 'Build muscle', 'Lose Weight', 'Full body', 'For You', '14 Days Plan', 'Abs', 'Arm'];

export default function ClassicPlansSection({
  onLaunchWorkout,
  onCustomizePlan,
}: {
  onLaunchWorkout: (name: string, exercises: ExerciseSeed[]) => void;
  onCustomizePlan: () => void;
}) {
  const styles = useThemeStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [selectedMuscle, setSelectedMuscle] = useState<QuickMuscle>('Chest');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [planFilter, setPlanFilter] = useState('All');

  const featuredPlan = CLASSIC_PLANS[0];
  const filteredPlans = useMemo(
    () => CLASSIC_PLANS.filter((p) => planFilter === 'All' || p.category.includes(planFilter)),
    [planFilter]
  );

  const quickWorkouts = QUICK_START_WORKOUTS[selectedMuscle];

  return (
    <View style={styles.sectionRoot}>
      {/* Classic Plan Header */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionHeading}>Classic Plan</Text>
        <TouchableOpacity onPress={() => setGalleryOpen(true)} activeOpacity={0.75}>
          <Text style={styles.seeAllText}>See All</Text>
        </TouchableOpacity>
      </View>

      {/* Hero Customized Classic Plan Card */}
      <AuroraSurface style={styles.heroCard} borderRadius={26}>
        <Image source={CLASSIC_HERO_IMG} style={styles.heroBgImage} resizeMode="cover" />
        <View style={styles.heroBgOverlay} />
        <View style={styles.heroTopBadges}>
          <View style={styles.customBadge}>
            <Text style={styles.customBadgeText}>{featuredPlan.tag}</Text>
          </View>
          <TouchableOpacity style={styles.customizeMiniBtn} onPress={onCustomizePlan} activeOpacity={0.8}>
            <Sparkles size={13} color={Colors.onAurora} />
            <Text style={styles.customizeMiniText}>Customize</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.heroTitle}>{featuredPlan.title}</Text>
        <Text style={styles.heroSub}>{featuredPlan.subtitle}</Text>

        <View style={styles.metaGrid}>
          <View style={styles.metaItem}>
            <Clock size={15} color={Colors.onAurora} />
            <View>
              <Text style={styles.metaValue}>{featuredPlan.dailyTime}</Text>
              <Text style={styles.metaLabel}>Daily Time</Text>
            </View>
          </View>
          <View style={styles.metaItem}>
            <Layers size={15} color={Colors.onAurora} />
            <View>
              <Text style={styles.metaValue}>{featuredPlan.level}</Text>
              <Text style={styles.metaLabel}>Level</Text>
            </View>
          </View>
          <View style={styles.metaItem}>
            <Target size={15} color={Colors.onAurora} />
            <View>
              <Text style={styles.metaValue}>{featuredPlan.targetArea}</Text>
              <Text style={styles.metaLabel}>Target Area</Text>
            </View>
          </View>
          <View style={styles.metaItem}>
            <ShieldCheck size={15} color={Colors.onAurora} />
            <View>
              <Text style={styles.metaValue}>{featuredPlan.equipment}</Text>
              <Text style={styles.metaLabel}>Equipment</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.heroCtaBtn}
          onPress={() => onLaunchWorkout(`${featuredPlan.title} · Day 1`, featuredPlan.exercises)}
          activeOpacity={0.85}
        >
          <Text style={styles.heroCtaText}>Start Day 1</Text>
          <View style={styles.heroCtaCircle}>
            <ArrowRight size={15} color="#FFFFFF" strokeWidth={2.6} />
          </View>
        </TouchableOpacity>
      </AuroraSurface>

      {/* Daily Challenge Demo Card */}
      <TouchableOpacity
        style={styles.challengeCard}
        onPress={() => onLaunchWorkout('Daily Challenge · Core & Push Finisher', CLASSIC_PLANS[3].exercises)}
        activeOpacity={0.85}
      >
        <View style={styles.challengeIcon}>
          <Trophy size={20} color={Colors.accentOrange} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.challengeEyebrowRow}>
            <Text style={styles.challengeEyebrow}>DAILY CHALLENGE</Text>
            <View style={styles.challengeXpPill}>
              <Zap size={10} color={Colors.accentOrange} />
              <Text style={styles.challengeXpText}>10 MIN</Text>
            </View>
          </View>
          <Text style={styles.challengeTitle}>14-Day Core & Abs Finisher</Text>
          <Text style={styles.challengeSub}>Tap to start today’s guided challenge</Text>
        </View>
        <ChevronRight size={18} color={Colors.textSecondary} />
      </TouchableOpacity>

      {/* Quick Start Classic Workouts */}
      <View style={styles.quickStartHeader}>
        <Text style={styles.quickStartEyebrow}>QUICK START</Text>
        <Text style={styles.sectionHeading}>Classic Workouts</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.muscleChipRow}
      >
        {QUICK_START_MUSCLES.map((muscle) => {
          const active = selectedMuscle === muscle;
          return (
            <TouchableOpacity
              key={muscle}
              style={[styles.muscleChip, active && styles.muscleChipActive]}
              onPress={() => setSelectedMuscle(muscle)}
              activeOpacity={0.8}
            >
              <Text style={[styles.muscleChipText, active && styles.muscleChipTextActive]}>
                {muscle}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.quickListCard}>
        {quickWorkouts.map((item, idx) => {
          const thumbUri = QUICK_THUMBS[selectedMuscle]?.[idx];
          return (
          <TouchableOpacity
            key={`${selectedMuscle}-${item.level}`}
            style={[styles.quickRow, idx > 0 && styles.quickRowBorder]}
            onPress={() => onLaunchWorkout(`${selectedMuscle} · ${item.level}`, item.exercises)}
            activeOpacity={0.8}
          >
            <View style={styles.quickThumb}>
              {thumbUri ? (
                <Image source={typeof thumbUri === 'number' ? thumbUri : { uri: thumbUri }} style={styles.quickThumbImg} resizeMode="cover" />
              ) : item.level === 'Beginner' ? (
                <Dumbbell size={20} color={Colors.primaryLight} />
              ) : item.level === 'Intermediate' ? (
                <Flame size={20} color={Colors.accentOrange} />
              ) : (
                <Zap size={20} color="#10B981" />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.quickRowTitle}>
                {selectedMuscle} · {item.level}
              </Text>
              <Text style={styles.quickRowSub}>
                {item.mins} mins · {item.exercises.length} exercises
              </Text>
            </View>
            <View style={styles.quickArrowCircle}>
              <ArrowRight size={15} color={Colors.textPrimary} />
            </View>
          </TouchableOpacity>
          );
        })}
      </View>

      {/* Equipment Showcase */}
      <View style={styles.equipmentSection}>
        <Text style={styles.quickStartEyebrow}>EQUIPMENT FOCUS</Text>
        <Text style={[styles.sectionHeading, { marginBottom: 10 }]}>Train With Gear</Text>
        <TouchableOpacity
          style={styles.equipmentHeroCard}
          onPress={() =>
            onLaunchWorkout('Dumbbell Full Body', [
              { name: 'Dumbbell Shoulder Press', primaryMuscle: 'shoulders', equipment: 'dumbbell', sets: 3, reps: 12, weightKg: 10 },
              { name: 'Goblet Squats', primaryMuscle: 'legs', equipment: 'dumbbell', sets: 3, reps: 12, weightKg: 14 },
              { name: 'Bent-Over Dumbbell Row', primaryMuscle: 'back', equipment: 'dumbbell', sets: 3, reps: 12, weightKg: 12 },
              { name: 'Dumbbell Bicep Curls', primaryMuscle: 'arms', equipment: 'dumbbell', sets: 3, reps: 12, weightKg: 8 },
            ])
          }
          activeOpacity={0.85}
        >
          <Image source={EQUIPMENT_DUMBBELLS_IMG} style={styles.equipmentHeroImg} resizeMode="cover" />
          <View style={styles.equipmentHeroOverlay} />
          <View style={styles.equipmentHeroContent}>
            <View style={styles.equipmentPill}>
              <Dumbbell size={12} color="#FFFFFF" />
              <Text style={styles.equipmentPillText}>DUMBBELLS & KETTLEBELL</Text>
            </View>
            <Text style={styles.equipmentHeroTitle}>Dumbbell Strength Circuit</Text>
            <Text style={styles.equipmentHeroSub}>4 compound moves · 18 mins · Tap to start</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Full Classic Plans Gallery Modal */}
      <Modal visible={galleryOpen} animationType="slide" onRequestClose={() => setGalleryOpen(false)}>
        <View style={[styles.modalContainer, { paddingTop: Math.max(insets.top, 16) }]}>
          <View style={styles.modalHeader}>
            <TouchableOpacity style={styles.modalBackBtn} onPress={() => setGalleryOpen(false)}>
              <X size={20} color={Colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Classic Plans</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, height: 50 }}
            contentContainerStyle={styles.filterChipRow}
          >
            {PLAN_FILTER_CHIPS.map((chip) => {
              const active = planFilter === chip;
              return (
                <TouchableOpacity
                  key={chip}
                  style={[styles.muscleChip, active && styles.muscleChipActive]}
                  onPress={() => setPlanFilter(chip)}
                >
                  <Text style={[styles.muscleChipText, active && styles.muscleChipTextActive]}>
                    {chip}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 18, paddingBottom: 40 + insets.bottom, gap: 16 }}
          >
            {filteredPlans.map((plan) => (
              <View key={plan.id} style={[styles.planGalleryCard, { backgroundColor: plan.cardBgColor, borderColor: 'rgba(255,255,255,0.18)' }]}>
                <Image source={plan.heroImage} style={styles.planGalleryBgImg} resizeMode="cover" />
                <View style={[styles.planGalleryBgOverlay, { backgroundColor: `${plan.cardBgColor}99` }]} />
                <View style={styles.planGalleryTop}>
                  <Text style={styles.planDaysText}>{plan.daysLabel}</Text>
                  <View style={styles.planTagPill}>
                    <Text style={[styles.planTagText, { color: plan.cardBgColor }]}>{plan.tag}</Text>
                  </View>
                </View>
                <Text style={styles.planGalleryTitle}>{plan.title}</Text>
                <Text style={styles.planGallerySub}>{plan.subtitle}</Text>
                <Text style={styles.planGalleryMeta}>
                  {plan.dailyTime} · {plan.level} · {plan.equipment}
                </Text>
                <TouchableOpacity
                  style={styles.planStartBtn}
                  onPress={() => {
                    setGalleryOpen(false);
                    onLaunchWorkout(`${plan.title} · Day 1`, plan.exercises);
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.planStartBtnText}>Start</Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = () => ({
  sectionRoot: { marginTop: 18, marginBottom: 6 },
  headerRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginBottom: 12 },
  sectionHeading: { color: Colors.textPrimary, fontSize: 20, fontWeight: '900' as const },
  seeAllText: { color: Colors.primaryLight, fontSize: 14, fontWeight: '700' as const },
  heroCard: { padding: 18, marginBottom: 14, overflow: 'hidden' as const },
  heroBgImage: { ...StyleSheet.absoluteFillObject, opacity: 0.45 },
  heroBgOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18, 13, 30, 0.52)' },
  heroTopBadges: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginBottom: 12 },
  customBadge: { backgroundColor: '#FDBA74', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  customBadgeText: { color: '#1A1109', fontSize: 10, fontWeight: '900' as const, letterSpacing: 0.6 },
  customizeMiniBtn: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  customizeMiniText: { color: Colors.onAurora, fontSize: 11, fontWeight: '700' as const },
  heroTitle: { color: Colors.onAurora, fontSize: 24, fontWeight: '900' as const, letterSpacing: 0.3 },
  heroSub: { color: 'rgba(255,255,255,0.78)', fontSize: 13, lineHeight: 19, marginTop: 4, marginBottom: 14 },
  metaGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, rowGap: 12, columnGap: 12, marginBottom: 16 },
  metaItem: { width: '47%' as const, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 9 },
  metaValue: { color: Colors.onAurora, fontSize: 13, fontWeight: '800' as const },
  metaLabel: { color: 'rgba(255,255,255,0.78)', fontSize: 11 },
  heroCtaBtn: { backgroundColor: '#FFFFFF', borderRadius: 999, height: 48, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 10 },
  heroCtaText: { color: '#14111D', fontSize: 15, fontWeight: '800' as const },
  heroCtaCircle: { width: 26, height: 26, borderRadius: 13, backgroundColor: Colors.primary, alignItems: 'center' as const, justifyContent: 'center' as const },
  challengeCard: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, backgroundColor: Colors.surface, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: Colors.border, marginBottom: 18 },
  challengeIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: Colors.surfaceMuted, alignItems: 'center' as const, justifyContent: 'center' as const },
  challengeEyebrowRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  challengeEyebrow: { color: Colors.accentOrange, fontSize: 10, fontWeight: '900' as const, letterSpacing: 0.8 },
  challengeXpPill: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 3, backgroundColor: Colors.surfaceMuted, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  challengeXpText: { color: Colors.accentOrange, fontSize: 10, fontWeight: '800' as const },
  challengeTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '800' as const, marginTop: 2 },
  challengeSub: { color: Colors.textSecondary, fontSize: 12, marginTop: 1 },
  quickStartHeader: { marginBottom: 10 },
  quickStartEyebrow: { color: Colors.primaryLight, fontSize: 11, fontWeight: '800' as const, letterSpacing: 0.9, marginBottom: 2 },
  muscleChipRow: { gap: 8, paddingBottom: 12 },
  muscleChip: { height: 38, paddingHorizontal: 16, justifyContent: 'center' as const, borderRadius: 999, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  muscleChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  muscleChipText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '700' as const },
  muscleChipTextActive: { color: '#FFFFFF' },
  quickListCard: { backgroundColor: Colors.surface, borderRadius: 22, paddingHorizontal: 14, borderWidth: 1, borderColor: Colors.border },
  quickRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingVertical: 14 },
  quickRowBorder: { borderTopWidth: 1, borderTopColor: Colors.borderSubtle },
  quickThumb: { width: 54, height: 54, borderRadius: 14, backgroundColor: Colors.surfaceMuted, alignItems: 'center' as const, justifyContent: 'center' as const, overflow: 'hidden' as const },
  quickThumbImg: { width: '100%' as const, height: '100%' as const },
  equipmentSection: { marginTop: 18 },
  equipmentHeroCard: { height: 148, borderRadius: 22, overflow: 'hidden' as const, borderWidth: 1, borderColor: Colors.border, justifyContent: 'flex-end' as const },
  equipmentHeroImg: { ...StyleSheet.absoluteFillObject },
  equipmentHeroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(12, 10, 20, 0.52)' },
  equipmentHeroContent: { padding: 16 },
  equipmentPill: { flexDirection: 'row' as const, alignItems: 'center' as const, alignSelf: 'flex-start' as const, gap: 6, backgroundColor: 'rgba(124, 58, 237, 0.85)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginBottom: 6 },
  equipmentPillText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' as const, letterSpacing: 0.6 },
  equipmentHeroTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' as const },
  equipmentHeroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12, marginTop: 2 },
  quickRowTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '800' as const },
  quickRowSub: { color: Colors.textSecondary, fontSize: 12, marginTop: 2 },
  quickArrowCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.surfaceMuted, alignItems: 'center' as const, justifyContent: 'center' as const },
  modalContainer: { flex: 1, backgroundColor: Colors.background },
  modalHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, paddingHorizontal: 18, paddingBottom: 12 },
  modalBackBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, alignItems: 'center' as const, justifyContent: 'center' as const },
  modalTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: '800' as const },
  filterChipRow: { paddingHorizontal: 18, alignItems: 'center' as const, gap: 8 },
  planGalleryCard: { borderRadius: 24, padding: 20, borderWidth: 1, overflow: 'hidden' as const },
  planGalleryBgImg: { ...StyleSheet.absoluteFillObject, opacity: 0.9 },
  planGalleryBgOverlay: { ...StyleSheet.absoluteFillObject },
  planGalleryTop: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginBottom: 10 },
  planDaysText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' as const },
  planTagPill: { backgroundColor: '#FFFFFF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  planTagText: { fontSize: 11, fontWeight: '900' as const, letterSpacing: 0.6 },
  planGalleryTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' as const, letterSpacing: 0.3, maxWidth: '72%' as const },
  planGallerySub: { color: 'rgba(255,255,255,0.9)', fontSize: 13, lineHeight: 19, marginTop: 6, maxWidth: '82%' as const },
  planGalleryMeta: { color: 'rgba(255,255,255,0.82)', fontSize: 12, fontWeight: '700' as const, marginTop: 8, marginBottom: 16 },
  planStartBtn: { backgroundColor: '#FFFFFF', borderRadius: 999, height: 46, alignItems: 'center' as const, justifyContent: 'center' as const },
  planStartBtnText: { color: '#14111D', fontSize: 15, fontWeight: '800' as const },
});
