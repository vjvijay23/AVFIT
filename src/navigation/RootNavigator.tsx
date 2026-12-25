import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Colors } from '../theme/colors';
import {
  Home,
  Activity,
  Dumbbell,
  Camera,
  Utensils,
  Plus,
} from 'lucide-react-native';

// Tab Screens (Original Core Features)
import DashboardScreen from '../screens/DashboardScreen';
import ActivityTrackerScreen from '../screens/ActivityTrackerScreen';
import FoodScannerScreen from '../screens/FoodScannerScreen';
import CommunityScreen from '../screens/CommunityScreen';

// Auth, Onboarding & Extra Feature Screens
import AuthWelcomeScreen from '../screens/auth/AuthWelcomeScreen';
import SignupScreen from '../screens/auth/SignupScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SetPinScreen from '../screens/auth/SetPinScreen';
import PhoneAuthScreen from '../screens/auth/PhoneAuthScreen';
import OtpVerificationScreen from '../screens/auth/OtpVerificationScreen';
import FitnessOnboardingScreen from '../screens/onboarding/FitnessOnboardingScreen';
import AchievementsScreen from '../screens/achievements/AchievementsScreen';
import ProfileEditScreen from '../screens/profile/ProfileEditScreen';
import DietPlanScreen from '../screens/DietPlanScreen';
import RecordActivityScreen from '../screens/activity/RecordActivityScreen';
import ActivitySummaryScreen from '../screens/activity/ActivitySummaryScreen';
import { LiveWalkingAnalyzerScreen } from '../modules/walking-analyzer';
import GymWorkoutScreen from '../screens/activity/GymWorkoutScreen';
import GymWorkoutDetailScreen from '../screens/activity/GymWorkoutDetailScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function NouriqSplitTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const styles = useThemeStyles(createStyles);
  const insets = useSafeAreaInsets();
  const primaryTabs = ['Dashboard', 'Activity', 'Gym', 'Diet'];
  const currentRouteName = state.routes[state.index]?.name;
  const activeColor = Colors.navbarActiveIcon;
  const inactiveColor = Colors.textMuted;

  return (
    <View style={[styles.dockWrapper, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.dockLeftPill}>
        {state.routes
          .filter((route) => primaryTabs.includes(route.name))
          .map((route) => {
            const isFocused = currentRouteName === route.name;
            const { options } = descriptors[route.key];
            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : route.name;

            const IconComponent =
              route.name === 'Dashboard'
                ? Home
                : route.name === 'Activity'
                ? Activity
                : route.name === 'Gym'
                ? Dumbbell
                : Utensils;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={label}
                onPress={onPress}
                activeOpacity={0.85}
                style={[styles.dockTabBtn, isFocused && styles.dockTabBtnActive]}
              >
                <IconComponent
                  size={18}
                  color={isFocused ? activeColor : inactiveColor}
                  strokeWidth={isFocused ? 2.4 : 2}
                />
                {isFocused && (
                  <Text style={styles.dockTabLabelActive} numberOfLines={1}>
                    {label}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
      </View>

      <View style={styles.dockRightPill}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Record activity"
          onPress={() => navigation.getParent()?.navigate('Record')}
          activeOpacity={0.85}
          style={styles.dockAddBtn}
        >
          <Plus size={20} color={Colors.navbarActiveIcon} strokeWidth={2.6} />
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Scan food"
          onPress={() => navigation.navigate('FoodScanner')}
          activeOpacity={0.85}
          style={[
            styles.dockScanBtn,
            currentRouteName === 'FoodScanner' && styles.dockScanBtnActive,
          ]}
        >
          <Camera
            size={19}
            color={currentRouteName === 'FoodScanner' ? Colors.navbarActiveIcon : Colors.textPrimary}
            strokeWidth={2.2}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function MainTabs() {
  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <Tab.Navigator
        tabBar={(props) => <NouriqSplitTabBar {...props} />}
        sceneContainerStyle={{ backgroundColor: Colors.background }}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tab.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{ tabBarLabel: 'Home' }}
        />
        <Tab.Screen
          name="Activity"
          component={ActivityTrackerScreen}
          options={{ tabBarLabel: 'Move' }}
        />
        <Tab.Screen
          name="Gym"
          component={ActivityTrackerScreen}
          initialParams={{ initialSport: 'weight_training', gymOnly: true }}
          options={{ tabBarLabel: 'Train' }}
        />
        <Tab.Screen
          name="FoodScanner"
          component={FoodScannerScreen}
          options={{ tabBarLabel: 'Scan' }}
        />
        <Tab.Screen
          name="Diet"
          component={DietPlanScreen}
          options={{ tabBarLabel: 'Diet' }}
        />
      </Tab.Navigator>
    </View>
  );
}

export default function RootNavigator({ initialRouteName = 'AuthWelcome' }: { initialRouteName?: 'AuthWelcome' | 'Main' }) {
  return (
    <Stack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      {/* Auth Entry & Gateway */}
      <Stack.Screen name="AuthWelcome" component={AuthWelcomeScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="SetPin" component={SetPinScreen} />

      {/* Phone Auth & OTP Verification */}
      <Stack.Screen name="PhoneAuth" component={PhoneAuthScreen} />
      <Stack.Screen name="OtpVerification" component={OtpVerificationScreen} />

      {/* Fitness Onboarding Wizard */}
      <Stack.Screen name="FitnessOnboarding" component={FitnessOnboardingScreen} />

      {/* Primary Tab App (Supporting both 'Main' and 'Dashboard') */}
      <Stack.Screen name="Main" component={MainTabs} />
      <Stack.Screen name="Dashboard" component={MainTabs} />

      {/* Extra GPS Outdoor Tracker & Summary */}
      <Stack.Screen name="RecordActivity" component={RecordActivityScreen} />
      <Stack.Screen name="Record" component={RecordActivityScreen} />
      <Stack.Screen name="ActivitySummary" component={ActivitySummaryScreen} />
      <Stack.Screen name="GymWorkout" component={GymWorkoutScreen} />
      <Stack.Screen name="GymWorkoutDetail" component={GymWorkoutDetailScreen} />
      <Stack.Screen name="Community" component={CommunityScreen} />

      {/* Strava-grade Live Walking Analyzer (Screen-off Foreground Service) */}
      <Stack.Screen name="LiveWalkingAnalyzer" component={LiveWalkingAnalyzerScreen} />
      <Stack.Screen name="WalkingAnalyzer" component={LiveWalkingAnalyzerScreen} />

      {/* Gamified Achievements & Trophy Room */}
      <Stack.Screen name="Achievements" component={AchievementsScreen} />

      {/* Fitness Profile & Target Editor */}
      <Stack.Screen name="ProfileEdit" component={ProfileEditScreen} />
      <Stack.Screen name="DietPlan" component={DietPlanScreen} />

      {/* Historical Activity Tracker */}
      <Stack.Screen name="ActivityHistory" component={ActivityTrackerScreen} />
    </Stack.Navigator>
  );
}

const createStyles = () => ({
  dockWrapper: {
    position: 'absolute' as const,
    left: 12,
    right: 12,
    bottom: 0,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
    pointerEvents: 'box-none' as const,
  },
  dockLeftPill: {
    flex: 1,
    height: 56,
    borderRadius: 999,
    backgroundColor: Colors.navbarBackground,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 5,
    overflow: 'hidden' as const,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
  },
  dockTabBtn: {
    height: 44,
    minWidth: 38,
    paddingHorizontal: 8,
    borderRadius: 999,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 5,
  },
  dockTabBtnActive: {
    backgroundColor: Colors.navbarActiveBadge,
    paddingHorizontal: 12,
    flexShrink: 1,
    maxWidth: 106,
  },
  dockTabLabelActive: {
    color: Colors.navbarActiveIcon,
    fontSize: 11,
    fontWeight: '700' as const,
    flexShrink: 1,
  },
  dockRightPill: {
    height: 56,
    borderRadius: 999,
    backgroundColor: Colors.navbarBackground,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 5,
    gap: 4,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
  },
  dockAddBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.navbarActiveBadge,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  dockScanBtn: {
    width: 42,
    height: 44,
    borderRadius: 22,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  dockScanBtnActive: {
    backgroundColor: Colors.navbarActiveBadge,
  },
});
