import { useState, useEffect, useRef, useCallback } from 'react';
import { Platform } from 'react-native';
import BackgroundService from 'react-native-background-actions';
import { type GeoPosition } from 'react-native-geolocation-service';
import { getCurrentLocation, getLocationPermission, requestLocationPermission, watchLocation, type LocationSubscription } from '../services/locationAdapter';
import { GPSPoint } from '../types';

export type TrackingStatus =
  | 'idle'
  | 'initializing'
  | 'ready'
  | 'recording'
  | 'paused'
  | 'stopped'
  | 'error';

export type PermissionState =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'permanently_denied'
  | 'disabled';

export interface LocationTrackerState {
  status: TrackingStatus;
  permissionState: PermissionState;
  errorMessage: string | null;
  currentLocation: GPSPoint | null;
  routeCoordinates: GPSPoint[];
  totalDistanceKm: number;
  activeDurationSec: number;
  livePace: string;
  avgPace: string;
  gpsAccuracy: number | null;
  lastUpdateTime: string | null;
  pointsCount: number;
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatPace(secondsPerKm: number): string {
  if (!secondsPerKm || !isFinite(secondsPerKm) || secondsPerKm <= 0 || secondsPerKm > 3600) {
    return '--:-- /km';
  }
  const mins = Math.floor(secondsPerKm / 60);
  const secs = Math.round(secondsPerKm % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs} /km`;
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) {
    const remMins = mins % 60;
    return `${hrs}:${remMins < 10 ? '0' : ''}${remMins}:${secs < 10 ? '0' : ''}${secs}`;
  }
  return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function useLocationTracker() {
  const [status, setStatus] = useState<TrackingStatus>('idle');
  const [permissionState, setPermissionState] = useState<PermissionState>('undetermined');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [currentLocation, setCurrentLocation] = useState<GPSPoint | null>(null);
  const [routeCoordinates, setRouteCoordinates] = useState<GPSPoint[]>([]);
  const [totalDistanceKm, setTotalDistanceKm] = useState<number>(0);
  const [activeDurationSec, setActiveDurationSec] = useState<number>(0);

  const [livePace, setLivePace] = useState<string>('--:-- /km');
  const [avgPace, setAvgPace] = useState<string>('--:-- /km');
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [lastUpdateTime, setLastUpdateTime] = useState<string | null>(null);

  const locationSubscription = useRef<LocationSubscription | null>(null);
  const timerInterval = useRef<any>(null);
  const lastAcceptedPoint = useRef<GPSPoint | null>(null);
  const totalDistanceRef = useRef(0);
  const activeDurationRef = useRef(0);
  const lastGpsSampleAtRef = useRef(0);
  const trackingStartedAtRef = useRef(0);
  const isTrackingActive = useRef<boolean>(false);
  const isPausedRef = useRef<boolean>(false);

  const keepGpsServiceAlive = useCallback(async () => {
    if (Platform.OS !== 'android' || BackgroundService.isRunning()) return;

    await BackgroundService.start(async () => {
      while (BackgroundService.isRunning()) {
        await new Promise<void>((resolve) => setTimeout(resolve, 15000));
      }
    }, {
      taskName: 'AVFITActivityTracking',
      taskTitle: 'AVFIT activity tracking',
      taskDesc: 'Recording your GPS route. Return to AVFIT to see live activity stats.',
      taskIcon: { name: 'ic_launcher', type: 'mipmap' },
      color: '#087F68',
      linkingURI: 'com.avfit.app://walking',
      foregroundServiceType: ['location'],
      parameters: {},
    });
  }, []);

  const stopGpsService = useCallback(async () => {
    if (Platform.OS === 'android' && BackgroundService.isRunning()) {
      await BackgroundService.stop();
    }
  }, []);

  // 1. Check & Request Permissions
  const requestPermissions = useCallback(async (): Promise<boolean> => {
    setStatus('initializing');
    setErrorMessage(null);

    try {
      // Fast permission check
      let permStatus: string;
      let canAskAgain = false;
      try {
        const permResult = await requestLocationPermission();
        permStatus = permResult.status;
        canAskAgain = permResult.canAskAgain;
      } catch (pErr) {
        console.warn('Permission request error:', pErr);
        setErrorMessage('Could not request location permission. Please check your device settings and try again.');
        setStatus('error');
        return false;
      }

      if (permStatus !== 'granted') {
        if (!canAskAgain) {
          setPermissionState('permanently_denied');
          setErrorMessage(
            'Location permission was permanently denied. Please allow location in App Settings to track activities.'
          );
        } else {
          setPermissionState('denied');
          setErrorMessage(
            'Allow Precise location for AVFIT in Android Settings. Approximate location cannot record an accurate workout route.'
          );
        }
        setStatus('error');
        return false;
      }

      setPermissionState('granted');

      // Prefer a recent cached fix for an instant map preview, while the live
      // high-accuracy watch below continues to acquire a fresh satellite fix.
      let initialLocation: GeoPosition | null = null;
      try {
        const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1800));
        const locationPromise = getCurrentLocation(1500, false, 15000);
        initialLocation = await Promise.race([locationPromise, timeoutPromise]);
      } catch (locErr) {
        console.warn('Initial location fetch timeout/error:', locErr);
      }

      if (initialLocation?.coords) {
        const pt: GPSPoint = {
          latitude: initialLocation.coords.latitude,
          longitude: initialLocation.coords.longitude,
          altitude: initialLocation.coords.altitude ?? 0,
          speed: initialLocation.coords.speed ?? 0,
          accuracy: initialLocation.coords.accuracy ?? 5,
          timestamp: initialLocation.timestamp || Date.now(),
        };
        setCurrentLocation(pt);
        setGpsAccuracy(pt.accuracy ? Math.round(pt.accuracy) : null);
        setLastUpdateTime(new Date().toLocaleTimeString());
      } else {
        setCurrentLocation(null);
        setGpsAccuracy(null);
        setLastUpdateTime(null);
      }

      setStatus('ready');
      return true;
    } catch (err: any) {
      console.warn('GPS initialization failed:', err);
      setCurrentLocation(null);
      setGpsAccuracy(null);
      setLastUpdateTime(null);
      setErrorMessage('Could not initialize GPS. Check that location is enabled and try again.');
      setStatus('error');
      return false;
    }
  }, []);

  // Request permissions once mounted
  useEffect(() => {
    requestPermissions();

    return () => {
      // Cleanup subscriptions and timers on unmount
      if (locationSubscription.current) {
        locationSubscription.current.remove();
        locationSubscription.current = null;
      }
      if (timerInterval.current) {
        clearInterval(timerInterval.current);
        timerInterval.current = null;
      }
      void stopGpsService().catch(() => undefined);
    };
  }, [requestPermissions, stopGpsService]);

  // 2. Location processing callback with rigorous filtering
  const processLocationUpdate = useCallback((newLoc: GeoPosition) => {
    if (!isTrackingActive.current || isPausedRef.current) return;
    lastGpsSampleAtRef.current = Date.now();

    const { latitude, longitude, altitude, speed, accuracy } = newLoc.coords;
    const timestamp = newLoc.timestamp || Date.now();

    const fixAccuracy = typeof accuracy === 'number' && accuracy > 0 ? accuracy : 999;
    const currentPoint: GPSPoint = {
      latitude,
      longitude,
      altitude: typeof altitude === 'number' ? altitude : undefined,
      speed: speed ?? 0,
      accuracy: fixAccuracy,
      timestamp,
    };

    if (fixAccuracy > 45) {
      setGpsAccuracy(Math.round(fixAccuracy));
      setLastUpdateTime(new Date(timestamp).toLocaleTimeString());
      if (Date.now() - (lastAcceptedPoint.current?.timestamp || trackingStartedAtRef.current || timestamp) > 10000) {
        setErrorMessage('GPS signal is too weak to record a reliable route. Move outdoors and wait for accuracy to improve.');
      }
      return;
    }

    setErrorMessage(null);
    setGpsAccuracy(Math.round(fixAccuracy));
    setLastUpdateTime(new Date().toLocaleTimeString());

    // -----------------------------------------------------------------
    // FILTERING: Reject invalid readings
    // -----------------------------------------------------------------
    // A. Reject excessively inaccurate readings (> 25 meters accuracy)
    if (lastAcceptedPoint.current) {
      const prev = lastAcceptedPoint.current;
      const distMeters = haversineDistanceMeters(prev.latitude, prev.longitude, latitude, longitude);
      const timeDeltaSec = Math.max(0.1, (timestamp - prev.timestamp) / 1000);
      const calculatedSpeedMps = distMeters / timeDeltaSec;

      // B. Reject impossible jumps (> 25 m/s = 90 km/h) to avoid route distortion
      if (calculatedSpeedMps > 25) {
        return;
      }

      // C. A poor fix can wander by several metres while the user is stationary.
      // Scale the deadband with measured uncertainty, and never substitute the
      // jump-derived speed for missing device speed (that made GPS jitter look
      // like real movement).
      const reportedAccuracy = Math.max(fixAccuracy, prev.accuracy ?? fixAccuracy);
      const jitterDeadbandMeters = Math.max(3, Math.min(10, reportedAccuracy * 0.35));
      const deviceSpeedMps = typeof speed === 'number' && Number.isFinite(speed) && speed >= 0
        ? speed
        : null;
      if (distMeters < jitterDeadbandMeters) {
        const clearMotionOnStrongFix = reportedAccuracy <= 15 && deviceSpeedMps !== null && deviceSpeedMps >= 0.65;
        if (!clearMotionOnStrongFix) return;
      }

      // Weak fixes are still useful for walking when the accumulated movement
      // is clearly larger than the reported error. Requiring the provider's
      // speed field here dropped most real walks on phones that report null.
      if (reportedAccuracy > 25 && distMeters < Math.max(10, reportedAccuracy * 0.55)
        && (deviceSpeedMps === null || deviceSpeedMps < 0.65)) {
        return;
      }

      // Accepted point! Accrue distance
      const distKm = distMeters / 1000;
      totalDistanceRef.current += distKm;
      setTotalDistanceKm(parseFloat(totalDistanceRef.current.toFixed(3)));
      if (totalDistanceRef.current > 0.01 && activeDurationRef.current > 0) {
        setAvgPace(formatPace(activeDurationRef.current / totalDistanceRef.current));
      }

      // Update Live Pace
      if (distKm > 0 && timeDeltaSec > 0) {
        const currentPaceSec = timeDeltaSec / distKm;
        setLivePace(formatPace(currentPaceSec));
      }
    }

    // Only move the map marker and route after the point passes the GPS filters.
    setCurrentLocation(currentPoint);

    // Append to live route coordinates
    lastAcceptedPoint.current = currentPoint;
    setRouteCoordinates((prev) => [...prev, currentPoint]);
  }, []);

  // 3. Start Activity Tracking
  const startTracking = useCallback(async () => {
    // Prevent multiple simultaneous tracking sessions
    if (isTrackingActive.current) return;

    setErrorMessage(null);
    let permission = await getLocationPermission();
    if (permission.status !== 'granted') {
      const granted = await requestPermissions();
      if (!granted) return;
      permission = await getLocationPermission();
    }
    if (permission.status !== 'granted') {
      setErrorMessage('Location permission is required to record a real route.');
      setStatus('error');
      return;
    }

    isPausedRef.current = false;
    lastGpsSampleAtRef.current = Date.now();
    trackingStartedAtRef.current = Date.now();

    // Start High-Accuracy Hardware GPS Watch
    try {
      if (locationSubscription.current) {
        locationSubscription.current.remove();
        locationSubscription.current = null;
      }

      // Start the visible foreground watch first. FGS startup can be slow on
      // some Android builds, so it must not delay the first location callback.
      locationSubscription.current = watchLocation(
        processLocationUpdate,
        (error) => {
          console.warn('GPS update error:', error);
          setErrorMessage(error.message || 'GPS signal is temporarily unavailable. Recording will resume when a fix returns.');
        },
        true,
        1,
        1000,
      );
      isTrackingActive.current = true;
      setStatus('recording');
      void keepGpsServiceAlive().catch((serviceError) => {
        console.warn('Could not start GPS foreground service:', serviceError);
      });
    } catch (err: any) {
      console.warn('Location watch error:', err);
      isTrackingActive.current = false;
      setStatus('error');
      setErrorMessage('Could not start GPS tracking. Check location permissions and device settings, then try again.');
      return;
    }

    // Start Duration & Average Pace Timer
    if (timerInterval.current) clearInterval(timerInterval.current);
    timerInterval.current = setInterval(() => {
      if (isTrackingActive.current && !isPausedRef.current) {
        if (Date.now() - lastGpsSampleAtRef.current > 15000) {
          // A temporary satellite gap should not kill the watch or the activity;
          // keep elapsed time and let the next valid fix continue the route.
          setErrorMessage((current) => current || 'GPS signal is temporarily weak. Keep tracking; the route will continue when a fix returns.');
        }
        setActiveDurationSec((prevSec) => {
          return prevSec + 1;
        });
        activeDurationRef.current += 1;
        if (totalDistanceRef.current > 0.01) {
          setAvgPace(formatPace(activeDurationRef.current / totalDistanceRef.current));
        }
      }
    }, 1000);
  }, [requestPermissions, processLocationUpdate, keepGpsServiceAlive]);

  // 4. Pause Activity Tracking
  const pauseTracking = useCallback(() => {
    if (!isTrackingActive.current) return;
    isPausedRef.current = true;
    setStatus('paused');
  }, []);

  // 5. Resume Activity Tracking
  const resumeTracking = useCallback(() => {
    if (!isTrackingActive.current) return;
    isPausedRef.current = false;
    lastGpsSampleAtRef.current = Date.now();
    setStatus('recording');
  }, []);

  // 6. Stop Activity Tracking
  const stopTracking = useCallback(() => {
    isTrackingActive.current = false;
    isPausedRef.current = false;
    setStatus('stopped');

    // Release location watch subscription
    if (locationSubscription.current) {
      locationSubscription.current.remove();
      locationSubscription.current = null;
    }

    // Stop duration timer
    if (timerInterval.current) {
      clearInterval(timerInterval.current);
      timerInterval.current = null;
    }
    void stopGpsService().catch((error) => console.warn('Could not stop GPS foreground service:', error));
  }, [stopGpsService]);

  // 7. Reset Session
  const resetTracking = useCallback(() => {
    stopTracking();
    setRouteCoordinates([]);
    setTotalDistanceKm(0);
    setActiveDurationSec(0);
    setCurrentLocation(null);
    setGpsAccuracy(null);
    setLastUpdateTime(null);
    totalDistanceRef.current = 0;
    activeDurationRef.current = 0;
    lastAcceptedPoint.current = null;
    lastGpsSampleAtRef.current = 0;
    trackingStartedAtRef.current = 0;
    setLivePace('--:-- /km');
    setAvgPace('--:-- /km');
    isPausedRef.current = false;
    setStatus('ready');
  }, [stopTracking]);

  return {
    status,
    permissionState,
    errorMessage,
    currentLocation,
    routeCoordinates,
    totalDistanceKm,
    activeDurationSec,
    livePace,
    avgPace,
    gpsAccuracy,
    lastUpdateTime,
    pointsCount: routeCoordinates.length,
    requestPermissions,
    startTracking,
    pauseTracking,
    resumeTracking,
    stopTracking,
    resetTracking,
  };
}
