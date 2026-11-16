import { useTheme, useThemeStyles } from '../../theme/ThemeContext';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StatusBar,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../theme/colors';
import {
  SportType,
  ActivityPrivacy,
  HeartRateSummary,
  AchievementDefinition,
  KmSplit,
  GPSPoint,
} from '../../types';
import { ActivityService } from '../../services/activityService';
import { BackendApi } from '../../services/backendApi';
import { AuthService } from '../../services/auth';
import { UserStore } from '../../services/userStore';
import TrophyUnlockModal from '../../components/achievements/TrophyUnlockModal';
import GoogleActivityMap from '../../components/map/GoogleActivityMap';
import InbuiltRouteMap from '../../components/map/InbuiltRouteMap';
import KilometerSplitsTable from '../../components/activity/KilometerSplitsTable';
import ActivityShareModal from '../../components/share/ActivityShareModal';
import {
  ChevronLeft,
  Share2,
  MoreHorizontal,
  Award,
  Lock,
  Globe,
  Users,
  Save,
  CheckCircle2,
} from 'lucide-react-native';

const SPORT_NAMES: Record<SportType, string> = {
  running: 'Run',
  cycling: 'Ride',
  walking: 'Walk',
  hiking: 'Hike',
  weight_training: 'Gym Workout',
};

export default function ActivitySummaryScreen({ route, navigation }: any) {
  const styles = useThemeStyles(createStyles);
  const { mode } = useTheme();
  const insets = useSafeAreaInsets();
  const params = route.params || {};
  const [savedActivity, setSavedActivity] = useState<any>(params.activity || null);

  useEffect(() => {
    const activityId = params.activity?.id;
    if (!activityId || params.routePoints?.length || params.activity?.routeCoordinates?.length) return;
    let active = true;
    BackendApi.getActivity(String(activityId))
      .then((response) => {
        if (active) setSavedActivity(response.activity || response);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [params.activity?.id]);

  const activityData = savedActivity || params.activity || {};
  const value = (paramName: string, ...activityNames: string[]) => {
    if (params[paramName] !== undefined && params[paramName] !== null) return params[paramName];
    for (const name of activityNames) {
      if (activityData[name] !== undefined && activityData[name] !== null) return activityData[name];
    }
    return undefined;
  };

  const sportType: SportType = value('sportType', 'sport_type') || 'running';
  const [title, setTitle] = useState<string>(value('title') || '');
  const [description, setDescription] = useState<string>(value('description', 'notes') || '');
  const [privacy, setPrivacy] = useState<ActivityPrivacy>('followers');
  const [isSaving, setIsSaving] = useState(false);
  const [unlockedTrophies, setUnlockedTrophies] = useState<AchievementDefinition[]>([]);
  const [currentModalTrophy, setCurrentModalTrophy] = useState<AchievementDefinition | null>(null);
  const [shareVisible, setShareVisible] = useState(false);

  // Stats
  const activeDurationSec = Number(value('activeDurationSec', 'activeDurationSeconds', 'durationSeconds', 'duration_sec') || 0);
  const elapsedDurationSec = Number(value('elapsedDurationSec', 'durationSeconds', 'activeDurationSeconds', 'duration_sec') || 0);
  const distanceKm = Number(value('distanceKm', 'distance_km') || 0);
  const caloriesBurned = Number(value('caloriesBurned', 'calories') || 0);
  const heartRate: HeartRateSummary | undefined = value('heartRate');
  const splits: KmSplit[] = value('splits') || [];
  const elevationGainMeters = Number(value('elevationGainMeters', 'elevationGainM', 'elevation_gain_m') || 0);

  let rawRoutePoints = value('routePoints', 'routeCoordinates', 'route_coordinates');
  if (!rawRoutePoints || (Array.isArray(rawRoutePoints) && rawRoutePoints.length === 0)) {
    const geometry = activityData.route_geojson || params.activity?.route_geojson;
    if (geometry?.type === 'LineString' && Array.isArray(geometry.coordinates)) {
      const startMs = Date.parse(activityData.start_time || activityData.startTime || new Date().toISOString());
      rawRoutePoints = geometry.coordinates.map(([longitude, latitude]: [number, number], index: number) => ({
        latitude, longitude, timestamp: startMs + index,
      }));
    }
  }
  if (typeof rawRoutePoints === 'string') {
    try { rawRoutePoints = JSON.parse(rawRoutePoints); } catch { rawRoutePoints = []; }
  }
  const routePoints: GPSPoint[] = Array.isArray(rawRoutePoints)
    ? rawRoutePoints.map((point: any) => Array.isArray(point)
      ? { latitude: Number(point[1]), longitude: Number(point[0]), timestamp: 0 }
      : { ...point, latitude: Number(point.latitude), longitude: Number(point.longitude), timestamp: Number(point.timestamp || 0) })
      .filter((point: GPSPoint) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude))
    : [];
  const isAlreadySaved = Boolean(value('id'));

  // Pace calculations (3:45 /km)
  const calcAvgPace = () => {
    if (distanceKm <= 0) return '0:00 /km';
    const totalSecPerKm = Math.round(activeDurationSec / distanceKm);
    const mins = Math.floor(totalSecPerKm / 60);
    const secs = totalSecPerKm % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs} /km`;
  };

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleSaveActivity = async () => {
    if (isAlreadySaved) return;
    if (routePoints.length < 2 || distanceKm <= 0) {
      Alert.alert('GPS route not recorded', 'This activity has no reliable GPS route or distance yet. Start a new session outdoors and wait for the GPS indicator to update before saving.');
      return;
    }
    try {
      setIsSaving(true);
      const user = await AuthService.getUserProfile();

      const { activity, newlyUnlockedTrophies } = await ActivityService.saveActivity({
        userId: user.id,
        sportType,
        title: title.trim() || 'Outdoor Workout',
        notes: description.trim(),
        startTime: new Date(Date.now() - activeDurationSec * 1000).toISOString(),
        endTime: new Date().toISOString(),
        durationSeconds: elapsedDurationSec,
        activeDurationSeconds: activeDurationSec,
        distanceKm,
        caloriesBurned,
        elevationGainMeters,
        heartRate,
        routeCoordinates: routePoints,
        splits,
        privacy,
      });

      setIsSaving(false);

      if (newlyUnlockedTrophies && newlyUnlockedTrophies.length > 0) {
        setUnlockedTrophies(newlyUnlockedTrophies);
        setCurrentModalTrophy(newlyUnlockedTrophies[0]);
      } else {
        Alert.alert('Activity Saved!', 'Your workout stats have been added to your profile.', [
          { text: 'View Dashboard', onPress: () => navigation.navigate('Main') },
        ]);
      }
    } catch (e: any) {
      setIsSaving(false);
      Alert.alert('Save Failed', e?.message || 'Could not save workout.');
    }
  };

  const handlePostToCommunity = async () => {
    try {
      setIsSaving(true);
      const caption = description.trim() || `${title.trim() || SPORT_NAMES[sportType]} session completed.`;
      await BackendApi.createCommunityPost(caption, privacy, 'workout_complete', {
        activity: {
          sportType,
          title: title.trim() || SPORT_NAMES[sportType],
          distanceKm,
          durationSeconds: activeDurationSec,
          caloriesBurned,
          pace: calcAvgPace().replace(' /km', ''),
        },
      });
      Alert.alert('Posted to Community', 'Your activity is now in the community feed, where people can like and comment on it.', [
        { text: 'View Community', onPress: () => navigation.navigate('Main', { screen: 'Community' }) },
        { text: 'Done' },
      ]);
    } catch (e: any) {
      Alert.alert('Could not post activity', e?.message || 'Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTrophyModalClose = () => {
    if (unlockedTrophies.length > 1) {
      const remaining = unlockedTrophies.slice(1);
      setUnlockedTrophies(remaining);
      setCurrentModalTrophy(remaining[0]);
    } else {
      setCurrentModalTrophy(null);
      navigation.navigate('Main');
    }
  };

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={Colors.background} />

      {/* Top Header */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.navBackBtn} onPress={() => navigation.goBack()}>
          <ChevronLeft size={22} color={Colors.textPrimary} />
          <Text style={styles.navBackText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.navTitle}>{SPORT_NAMES[sportType]}</Text>

        <View style={styles.navActions}>
          <TouchableOpacity style={styles.navIconBtn} onPress={() => setShareVisible(true)} accessibilityRole="button" accessibilityLabel="Share workout">
            <Share2 size={20} color={Colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.navIconBtn}>
            <MoreHorizontal size={20} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 130 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Athlete Header */}
        <View style={styles.athleteRow}>
          <View style={styles.athleteAvatar}>
            <Text style={styles.athleteAvatarEmoji}>🏃‍♂️</Text>
          </View>
          <View style={styles.athleteMeta}>
            <Text style={styles.athleteName}>Your activity</Text>
            <Text style={styles.athleteDate}>
              {new Date().toLocaleString()}
            </Text>
          </View>
        </View>

        {/* Title & Notes */}
        <View style={styles.titleSection}>
          <TextInput
            style={styles.activityTitleInput}
            value={title}
            onChangeText={setTitle}
            placeholder="Name your workout"
            placeholderTextColor={Colors.textMuted}
          />
          <TextInput
            style={styles.activityDescInput}
            value={description}
            onChangeText={setDescription}
            placeholder="Add notes about your workout..."
            placeholderTextColor={Colors.textMuted}
            multiline
          />
        </View>

        {/* GOOGLE MAP ROUTE PREVIEW */}
        {routePoints.length > 1 ? <View style={styles.mapContainerCard}>
          <GoogleActivityMap
            routeCoordinates={routePoints}
            currentLocation={routePoints.length > 0 ? routePoints[routePoints.length - 1] : null}
            isTracking={false}
            status="finished"
            height={260}
          />
        </View> : <View style={styles.noRouteCard}><Text style={styles.noRouteTitle}>Route unavailable</Text><Text style={styles.noRouteText}>No GPS route was saved for this activity.</Text></View>}

        {/* Primary 4-Stat Grid */}
        <View style={styles.statGridCard}>
          <View style={styles.statGridRow}>
            <View style={styles.statGridItem}>
              <Text style={styles.statGridLabel}>Distance</Text>
              <Text style={styles.statGridNumber}>
                {distanceKm.toFixed(2)} <Text style={styles.statGridUnit}>km</Text>
              </Text>
            </View>

            <View style={styles.statGridItem}>
              <Text style={styles.statGridLabel}>Pace</Text>
              <Text style={[styles.statGridNumber, { color: Colors.accentOrange }]}>
                {calcAvgPace().replace(' /km', '')} <Text style={styles.statGridUnit}>/km</Text>
              </Text>
            </View>
          </View>

          <View style={styles.gridDivider} />

          <View style={styles.statGridRow}>
            <View style={styles.statGridItem}>
              <Text style={styles.statGridLabel}>Time</Text>
              <Text style={styles.statGridNumber}>{formatDuration(activeDurationSec)}</Text>
            </View>

            <View style={styles.statGridItem}>
              <Text style={styles.statGridLabel}>Elevation Gain</Text>
              <Text style={styles.statGridNumber}>
                {elevationGainMeters} <Text style={styles.statGridUnit}>m</Text>
              </Text>
            </View>
          </View>
        </View>

        {/* Kilometer Splits Table */}
        <KilometerSplitsTable splits={splits} />

        {/* Privacy Selector */}
        <View style={styles.privacyCard}>
          <Text style={styles.privacyTitle}>Who can see this activity?</Text>
          <View style={styles.privacyOptions}>
            {(['public', 'followers', 'private'] as ActivityPrivacy[]).map((p) => {
              const active = privacy === p;
              const label = p === 'public' ? 'Everyone' : p === 'followers' ? 'Followers' : 'Only You';
              const Icon = p === 'public' ? Globe : p === 'followers' ? Users : Lock;
              return (
                <TouchableOpacity
                  key={p}
                  style={[styles.privacyOption, active && styles.privacyActive]}
                  onPress={() => setPrivacy(p)}
                >
                  <Icon size={14} color={active ? '#FFFFFF' : Colors.textSecondary} />
                  <Text style={[styles.privacyText, active && styles.privacyTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Save to Profile Button */}
        {!isAlreadySaved ? <TouchableOpacity
          style={styles.saveButton}
          onPress={handleSaveActivity}
          disabled={isSaving}
          activeOpacity={0.85}
        >
          {isSaving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <><Save size={18} color="#FFFFFF" /><Text style={styles.saveButtonText}>Save to Activity Log</Text></>}
        </TouchableOpacity> : <View style={styles.savedActivityBadge}><CheckCircle2 size={18} color={Colors.primary} /><Text style={styles.savedActivityText}>Saved to Activity Log</Text></View>}

        <TouchableOpacity
          style={[styles.communityButton, isSaving && { opacity: 0.6 }]}
          onPress={handlePostToCommunity}
          disabled={isSaving}
          activeOpacity={0.85}
        >
          {isSaving ? <ActivityIndicator color={Colors.primary} size="small" /> : <><Users size={18} color={Colors.primary} /><Text style={styles.communityButtonText}>Post to Community</Text></>}
        </TouchableOpacity>
      </ScrollView>

      <ActivityShareModal
        visible={shareVisible}
        onClose={() => setShareVisible(false)}
        activityType={SPORT_NAMES[sportType] || 'Workout'}
        title={title.trim() || `${SPORT_NAMES[sportType] || 'Workout'} complete`}
        subtitle="A new session logged with AVFIT"
        stats={[
          { label: 'Distance', value: `${Number(distanceKm).toFixed(2)} km` },
          { label: 'Duration', value: formatDuration(activeDurationSec) },
          { label: 'Average pace', value: calcAvgPace().replace(' /km', '') },
          { label: 'Calories', value: `${caloriesBurned} kcal` },
        ]}
        caption={`${title.trim() || SPORT_NAMES[sportType] || 'Workout'} complete with AVFIT — ${Number(distanceKm).toFixed(2)} km in ${formatDuration(activeDurationSec)}.`}
        routePoints={routePoints}
      />

      {/* Trophy Unlock Celebration Modal */}
      {currentModalTrophy && (
        <TrophyUnlockModal
          visible={currentModalTrophy !== null}
          achievement={currentModalTrophy}
          onClose={handleTrophyModalClose}
        />
      )}
    </View>
  );
}

const createStyles = () => ({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    backgroundColor: Colors.background,
  },
  navBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navBackText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginLeft: 2,
  },
  navTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navIconBtn: {
    padding: 6,
    marginLeft: 6,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
  },
  athleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  athleteAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceWarm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  athleteAvatarEmoji: {
    fontSize: 22,
  },
  athleteMeta: {
    flex: 1,
  },
  athleteName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  athleteDate: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  titleSection: {
    marginBottom: 14,
  },
  activityTitleInput: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 4,
    paddingVertical: 4,
  },
  activityDescInput: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
    paddingVertical: 4,
  },
  mapContainerCard: {
    marginBottom: 14,
    borderRadius: 20,
    overflow: 'hidden',
  },
  prCalloutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceWarm,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  prBadgeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.accentOrange,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  prBadgeTextWrap: {
    flex: 1,
  },
  prBadgeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  noRouteCard: {
    minHeight: 110,
    marginBottom: 14,
    padding: 18,
    borderRadius: 20,
    backgroundColor: Colors.surfaceWarm,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  noRouteTitle: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800' },
  noRouteText: { color: Colors.textSecondary, fontSize: 13, marginTop: 5 },
  statGridCard: {
    backgroundColor: '#0D1824',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  statGridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  statGridItem: {
    flex: 1,
  },
  statGridLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  statGridNumber: {
    fontSize: 26,
    fontWeight: '900',
    color: Colors.primary,
    letterSpacing: -0.5,
  },
  statGridUnit: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  gridDivider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
    marginVertical: 10,
  },
  privacyCard: {
    backgroundColor: Colors.surfaceWarm,
    borderRadius: 18,
    padding: 16,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  privacyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 10,
  },
  privacyOptions: {
    flexDirection: 'row',
  },
  privacyOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D1824',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 12,
    paddingVertical: 10,
    marginHorizontal: 3,
  },
  privacyActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  privacyText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginLeft: 4,
  },
  privacyTextActive: {
    color: '#FFFFFF',
  },
  saveButton: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 28,
    marginTop: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginLeft: 8,
  },
  communityButton: {
    backgroundColor: Colors.surfaceWarm,
    borderColor: Colors.border,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: 28,
    marginTop: 10,
    gap: 8,
  },
  communityButtonText: { color: Colors.primary, fontSize: 16, fontWeight: '800' },
  savedActivityBadge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10, paddingVertical: 13 },
  savedActivityText: { color: Colors.primary, fontSize: 14, fontWeight: '800' },
});
