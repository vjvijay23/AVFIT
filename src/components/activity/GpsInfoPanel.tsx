import { useThemeStyles } from '../../theme/ThemeContext';
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../theme/colors';
import { Crosshair, Clock } from 'lucide-react-native';

interface GpsInfoPanelProps {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  lastUpdateTime: string | null;
  status: string;
  isTracking: boolean;
}

export default function GpsInfoPanel({
  accuracy,
  lastUpdateTime,
  status,
  isTracking,
}: GpsInfoPanelProps) {
  const styles = useThemeStyles(createStyles);
  const getStatusBadge = () => {
    switch (status) {
      case 'recording': {
        if (accuracy === null || accuracy === undefined) {
          return { label: 'RECORDING · GPS SEARCHING', color: '#B7791F', bg: '#FFF4D6' };
        }
        if (accuracy <= 8) {
          return { label: 'RECORDING · GOOD GPS', color: Colors.primary, bg: Colors.primarySoft };
        }
        if (accuracy <= 15) {
          return { label: 'RECORDING · FAIR GPS', color: '#B7791F', bg: '#FFF4D6' };
        }
        return { label: 'RECORDING · WEAK GPS', color: '#B5473C', bg: '#FDE8E6' };
      }
      case 'paused':
        return { label: 'SESSION PAUSED', color: Colors.accentOrange, bg: Colors.accentSoft };
      case 'ready':
        return { label: 'GPS READY', color: '#00D7C2', bg: '#103B35' };
      case 'initializing':
        return { label: 'ACQUIRING GPS...', color: '#F59E0B', bg: '#3A3316' };
      case 'stopped':
        return { label: 'WORKOUT COMPLETED', color: Colors.primaryDark, bg: Colors.surfaceWarm };
      default:
        return { label: 'GPS IDLE', color: Colors.textSecondary, bg: Colors.surfaceWarm };
    }
  };

  const badge = getStatusBadge();

  return (
    <View style={styles.container}>
      {/* Top Header with Tracking Status */}
      <View style={styles.statusRow}>
        <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: badge.color }]} />
          <Text style={[styles.statusLabel, { color: badge.color }]}>{badge.label}</Text>
        </View>

        <Text style={styles.gpsNoteText}>
          {isTracking && (accuracy === null || accuracy === undefined || accuracy > 15)
            ? 'Open sky improves GPS'
            : 'GPS-derived estimates'}
        </Text>
      </View>

      {/* Keep live tracking details useful and compact; precise coordinates are
          not needed in the activity UI. */}
      <View style={styles.grid}>
        {/* Accuracy */}
        <View style={styles.gridItem}>
          <View style={styles.labelRow}>
            <Crosshair size={11} color={Colors.textSecondary} />
            <Text style={styles.label}>GPS ACCURACY</Text>
          </View>
          <Text style={[styles.value, !accuracy && styles.mutedValue]}>
            {accuracy !== null && accuracy !== undefined ? `± ${accuracy} m` : 'Calculating...'}
          </Text>
        </View>

        {/* Last Location Update Time */}
        <View style={styles.gridItem}>
          <View style={styles.labelRow}>
            <Clock size={11} color={Colors.textSecondary} />
            <Text style={styles.label}>LAST UPDATE</Text>
          </View>
          <Text style={[styles.value, !lastUpdateTime && styles.mutedValue]}>
            {lastUpdateTime || 'Searching...'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const createStyles = () => ({
  container: {
    backgroundColor: '#0D1824',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginVertical: 10,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  gpsNoteText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
  },
  gridItem: {
    width: '50%',
    paddingRight: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  value: {
    fontSize: 15.5,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  mutedValue: {
    color: Colors.textMuted,
  },
});
