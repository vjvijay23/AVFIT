import {
  RecordedActivity,
  SportType,
  GPSPoint,
  UserFitnessStats,
  AchievementDefinition,
  HeartRateZone,
} from '../types';
import { UserStore } from './userStore';
import { AuthService } from './auth';
import { AchievementService } from './achievements';
import { BackendApi } from './backendApi';

// Standard MET values for accurate caloric expenditure estimation
const MET_VALUES: Record<SportType, number> = {
  running: 9.8,
  cycling: 7.5,
  walking: 3.8,
  hiking: 6.0,
  weight_training: 5.0,
};

export const ActivityService = {
  calculateElevationGain(routePoints: GPSPoint[]): number {
    let baseline: number | undefined;
    let gain = 0;
    for (const point of routePoints) {
      const altitude = point.altitude;
      if (typeof altitude !== 'number' || !Number.isFinite(altitude)) continue;
      if (baseline === undefined) { baseline = altitude; continue; }
      const change = altitude - baseline;
      // Ignore small GPS altitude noise, while updating the reference on
      // meaningful climbs and descents so descent does not cancel later gain.
      if (change >= 3) { gain += change; baseline = altitude; }
      else if (change <= -3) baseline = altitude;
    }
    return Math.round(gain);
  },

  /**
   * Save a newly recorded activity, updating user statistics and triggering milestone evaluations.
   */
  async saveActivity(
    activityData: Omit<RecordedActivity, 'id' | 'createdAt'>
  ): Promise<{ activity: RecordedActivity; newlyUnlockedTrophies: AchievementDefinition[] }> {
    const userId = activityData.userId || AuthService.getActiveUserId();

    const activity: RecordedActivity = {
      ...activityData,
      id: `act_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      userId,
      createdAt: new Date().toISOString(),
    };

    const pace = this.calculatePace(activityData.activeDurationSeconds || activityData.durationSeconds, activityData.distanceKm);
    const saved = await BackendApi.recordActivity({
      userId,
      sportType: activityData.sportType,
      title: activity.title,
      durationSec: activityData.durationSeconds,
      distanceKm: activityData.distanceKm,
      calories: activityData.caloriesBurned,
      avgPace: pace.formatted,
      elevationGainM: activityData.elevationGainMeters,
      routeCoordinates: activityData.routeCoordinates,
      startTime: activityData.startTime,
      endTime: activityData.endTime,
    });
    activity.id = String(saved.activity.id || activity.id);

    // Keep the current session's UI metrics in sync after the backend accepts the activity.
    UserStore.addActivity(activity);

    // 2. Fetch updated stats for milestone evaluation
    const updatedStats = UserStore.getStats(userId);

    // 3. Evaluate milestones automatically
    const newlyUnlockedTrophies = await AchievementService.evaluateMilestones(
      {
        workoutCount: updatedStats.totalActivities,
        distanceKm: updatedStats.totalDistanceKm,
        steps: updatedStats.todaySteps,
        streakDays: updatedStats.streakDays,
      },
      userId
    );

    return {
      activity,
      newlyUnlockedTrophies,
    };
  },

  /**
   * Fetch all activities belonging strictly to the specified or active user.
   */
  async getUserActivities(userId?: string): Promise<RecordedActivity[]> {
    const targetUserId = userId || AuthService.getActiveUserId();
    if (BackendApi.hasAuthToken() && targetUserId) {
      const response = await BackendApi.getActivities(targetUserId, 100);
      return response.activities.map((row) => {
        const lineCoordinates = row.route_geojson?.type === 'LineString' && Array.isArray(row.route_geojson.coordinates)
          ? row.route_geojson.coordinates
          : [];
        const routeStartMs = Date.parse(row.start_time || row.created_at || new Date().toISOString());
        return ({
        id: String(row.id), userId: String(row.user_id), title: String(row.title || 'Activity'),
        sportType: row.sport_type || 'walking', startTime: row.start_time || row.created_at,
        endTime: row.end_time || row.created_at, durationSeconds: Number(row.duration_sec || 0),
        activeDurationSeconds: Number(row.duration_sec || 0), distanceKm: Number(row.distance_km || 0),
        caloriesBurned: Number(row.calories || 0), avgPaceSecPerKm: paceSeconds(row.avg_pace),
        avgSpeedKmh: row.avg_speed_kmh == null ? undefined : Number(row.avg_speed_kmh),
        elevationGainMeters: row.elevation_gain_m == null ? undefined : Number(row.elevation_gain_m),
        routeCoordinates: lineCoordinates.map(([longitude, latitude]: [number, number], index: number) => ({
          latitude: Number(latitude), longitude: Number(longitude), timestamp: routeStartMs + index,
        })).filter((point: GPSPoint) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude)),
        privacy: 'private', createdAt: row.created_at || new Date().toISOString(),
      });
      });
    }
    return UserStore.getActivities(targetUserId);
  },

  /**
   * Fetch cumulative statistics strictly for the specified or active user.
   */
  async getUserStats(userId?: string): Promise<UserFitnessStats> {
    const targetUserId = userId || AuthService.getActiveUserId();
    if (BackendApi.hasAuthToken()) {
      const dashboard = await BackendApi.getDashboard() as any;
      const activity = dashboard.activity || {};
      const targets = dashboard.targets || {};
      const stored = UserStore.getStats(targetUserId);
      return {
        ...stored,
        todaySteps: Number(activity.steps || 0),
        todayStepGoal: Number(targets.daily_step_goal || stored.todayStepGoal),
        todayDistanceKm: Number(activity.distance_km || 0),
        todayCalories: Number(activity.calories_burned || 0),
        totalCaloriesBurned: Number(activity.calories_burned || 0) + stored.totalCaloriesBurned,
      };
    }
    return UserStore.getStats(targetUserId);
  },

  /**
   * Calculate calories burned based on activity type, active duration, and user weight.
   */
  estimateCaloriesBurned(
    sportType: SportType,
    durationSeconds: number,
    weightKg: number = 70,
    avgBpm?: number
  ): number {
    const hours = durationSeconds / 3600;
    const met = MET_VALUES[sportType] || 5.0;

    // Standard metabolic formula: Calories = MET * weight(kg) * hours
    let estimated = met * weightKg * hours;

    // If heart rate monitor is connected, adjust based on cardiovascular load
    if (avgBpm && avgBpm > 100) {
      const hrMultiplier = avgBpm / 130;
      estimated = estimated * hrMultiplier;
    }

    return Math.max(1, Math.round(estimated));
  },

  /**
   * Calculate Pace in seconds per kilometer, and formatted string 'MM:SS /km'
   */
  calculatePace(activeSeconds: number, distanceKm: number): { secondsPerKm: number; formatted: string } {
    if (!distanceKm || distanceKm <= 0.05) {
      return { secondsPerKm: 0, formatted: "--:--" };
    }
    const secPerKm = Math.round(activeSeconds / distanceKm);
    const min = Math.floor(secPerKm / 60);
    const sec = Math.round(secPerKm % 60);
    const formatted = `${min}:${sec < 10 ? '0' + sec : sec} /km`;
    return { secondsPerKm: secPerKm, formatted };
  },

  /**
   * Calculate Speed in km/h
   */
  calculateSpeed(activeSeconds: number, distanceKm: number): number {
    if (!activeSeconds || activeSeconds <= 0) return 0;
    const hours = activeSeconds / 3600;
    return Math.round((distanceKm / hours) * 10) / 10;
  },

  /**
   * Calculate distance between two GPS coordinates using Haversine formula (in meters).
   * Filters out GPS jitter with accuracy bounds.
   */
  calculateHaversineDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371e3; // Earth radius in meters
    const toRad = (deg: number) => (deg * Math.PI) / 180;

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  },

  /**
   * Filter GPS jump or jitter: checks if displacement is physically plausible
   */
  isValidGPSPoint(
    lastPoint: GPSPoint | null,
    newPoint: GPSPoint,
    sportType: SportType
  ): boolean {
    // If accuracy is too poor (> 20 meters), ignore point to prevent false distance
    if (newPoint.accuracy && newPoint.accuracy > 20) {
      return false;
    }

    if (!lastPoint) return true;

    const deltaSec = (newPoint.timestamp - lastPoint.timestamp) / 1000;
    if (deltaSec <= 0) return false;

    const distMeters = this.calculateHaversineDistance(
      lastPoint.latitude,
      lastPoint.longitude,
      newPoint.latitude,
      newPoint.longitude
    );

    const speedMps = distMeters / deltaSec;
    const speedKmh = speedMps * 3.6;

    // Filter impossible human speeds based on activity
    const maxSpeedLimits: Record<SportType, number> = {
      running: 35, // 35 km/h sprint ceiling
      walking: 15,
      hiking: 18,
      cycling: 90,
      weight_training: 0,
    };

    if (speedKmh > maxSpeedLimits[sportType]) {
      return false;
    }

    return true;
  },

  /**
   * Determine Heart Rate Zone based on BPM and age
   */
  getHeartRateZone(bpm: number, age: number = 28): { zone: HeartRateZone; label: string; color: string } {
    const maxHr = 220 - age;
    const percentage = bpm / maxHr;

    if (percentage >= 0.85) {
      return { zone: 'peak', label: 'Peak Zone', color: '#FF647C' };
    } else if (percentage >= 0.7) {
      return { zone: 'cardio', label: 'Cardio Zone', color: '#2DF461' };
    } else if (percentage >= 0.6) {
      return { zone: 'fat_burn', label: 'Fat Burn', color: '#00D7C2' };
    } else {
      return { zone: 'warmup', label: 'Warmup', color: '#63B9D1' };
    }
  },

  /**
   * Calculate kilometer-by-kilometer splits from recorded workout data
   */
  calculateSplits(
    totalActiveSec: number,
    totalDistKm: number,
    routePoints?: GPSPoint[]
  ) {
    if (!routePoints || routePoints.length < 2 || totalDistKm < 1) return [];
    const distanceBetween = (a: GPSPoint, b: GPSPoint) => {
      const rad = (degrees: number) => degrees * Math.PI / 180;
      const dLat = rad(b.latitude - a.latitude);
      const dLon = rad(b.longitude - a.longitude);
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
      return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    };

    const splits: Array<{ km: number; pace: string; paceSeconds: number; elevationMeters: number; heartRate?: number; barPercentage: number }> = [];
    let runningKm = 0;
    let splitElapsedSec = 0;
    let splitElevation = 0;
    let lastAltitude: number | undefined;
    const startTimestamp = Number(routePoints[0].timestamp);
    let previous = routePoints[0];

    for (const point of routePoints.slice(1)) {
      const segmentKm = distanceBetween(previous, point);
      const previousTime = Number(previous.timestamp);
      const pointTime = Number(point.timestamp);
      const segmentSec = Number.isFinite(previousTime) && Number.isFinite(pointTime) && pointTime >= previousTime
        ? (pointTime - previousTime) / 1000
        : 0;
      const altitude = typeof point.altitude === 'number' ? point.altitude : undefined;
      if (altitude !== undefined && lastAltitude !== undefined) splitElevation += Math.max(0, altitude - lastAltitude);
      if (altitude !== undefined) lastAltitude = altitude;
      if (!Number.isFinite(segmentKm) || segmentKm <= 0 || segmentKm > 0.25) { previous = point; continue; }

      let remainingKm = segmentKm;
      let remainingSec = segmentSec;
      while (runningKm + remainingKm >= 1) {
        const partKm = 1 - runningKm;
        const ratio = remainingKm > 0 ? partKm / remainingKm : 0;
        splitElapsedSec += remainingSec * ratio;
        const paceSeconds = Math.max(0, Math.round(splitElapsedSec));
        const mins = Math.floor(paceSeconds / 60);
        const secs = paceSeconds % 60;
        splits.push({ km: splits.length + 1, pace: `${mins}:${String(secs).padStart(2, '0')}`, paceSeconds, elevationMeters: Math.round(splitElevation), barPercentage: 100 });
        runningKm = 0;
        splitElapsedSec = 0;
        splitElevation = 0;
        remainingKm -= partKm;
        remainingSec *= (1 - ratio);
      }
      runningKm += remainingKm;
      splitElapsedSec += remainingSec;
      previous = point;
    }

    if (splits.length === 0 && totalActiveSec > 0 && totalDistKm >= 0.95 && Number.isFinite(startTimestamp)) {
      // Keep split reporting empty unless a full kilometer was actually recorded.
      return [];
    }
    const minPace = Math.min(...splits.map((split) => split.paceSeconds));
    const maxPace = Math.max(...splits.map((split) => split.paceSeconds));
    const range = Math.max(1, maxPace - minPace);
    return splits.map((split) => ({ ...split, barPercentage: Math.round(100 - ((split.paceSeconds - minPace) / range) * 35) }));
  },

  /**
   * Generate Race Gap & Lap Analysis data points (like the Strava reference image)
   */
  generateRaceGapData(distanceKm: number) {
    const pointsCount = Math.max(5, Math.ceil(distanceKm / 2) + 1);
    const data = [];
    const distStep = distanceKm / (pointsCount - 1);

    for (let i = 0; i < pointsCount; i++) {
      const d = Math.round(i * distStep * 10) / 10;
      // Comparative gaps to competitors over the race (in seconds)
      const gapPedro = Math.round(-i * 5.5 + Math.sin(i) * 3);
      const gapJimena = Math.round(
        i < 3 ? -i * 2 + Math.cos(i) * 2 : -i * 3.5 + Math.sin(i * 1.5) * 4
      );
      // Time difference per lap (positive = ahead, negative = behind)
      const lapDiff = Math.round(Math.sin(i * 1.2) * 8 - (i > 3 ? 3 : -2));

      data.push({
        distanceKm: d,
        gapPedroSec: gapPedro,
        gapJimenaSec: gapJimena,
        paceDiffSec: lapDiff,
      });
    }
    return data;
  },
};

function paceSeconds(value: unknown): number | undefined {
  if (typeof value !== 'string') return undefined;
  const match = value.match(/^(\d+):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : undefined;
}
