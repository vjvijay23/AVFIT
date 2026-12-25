import { SecureStorage } from './secureStorage';

export type SleepRecord = {
  id: string;
  dateKey: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
};

const SLEEP_RECORDS_KEY = 'avfit_sleep_records_v1';
const SLEEP_IDLE_START_KEY = 'avfit_sleep_idle_start_v1';
const MIN_SLEEP_MINUTES = 180; // 3 hours of uninterrupted phone inactivity

function isNightSleepWindow(start: Date, end: Date): boolean {
  const startHour = start.getHours();
  const endHour = end.getHours();
  // Night/early morning window: started between 8 PM and 5 AM, or ended between 4 AM and 12 PM
  return startHour >= 20 || startHour <= 5 || (endHour >= 4 && endHour <= 12);
}

export class SleepTrackerService {
  static async markPhoneInactive(): Promise<void> {
    try {
      const existing = await SecureStorage.getItemAsync(SLEEP_IDLE_START_KEY);
      if (!existing) {
        await SecureStorage.setItemAsync(SLEEP_IDLE_START_KEY, new Date().toISOString());
      }
    } catch {
      // Ignore storage errors during background transition.
    }
  }

  static async checkAndRecordOnWake(): Promise<SleepRecord | null> {
    try {
      const rawStart = await SecureStorage.getItemAsync(SLEEP_IDLE_START_KEY);
      await SecureStorage.deleteItemAsync(SLEEP_IDLE_START_KEY).catch(() => undefined);
      if (!rawStart) return null;

      const start = new Date(rawStart);
      const end = new Date();
      if (Number.isNaN(start.getTime())) return null;

      const durationMinutes = Math.round((end.getTime() - start.getTime()) / 60000);
      if (durationMinutes < MIN_SLEEP_MINUTES || !isNightSleepWindow(start, end)) {
        return null;
      }

      const record: SleepRecord = {
        id: `sleep-${end.getTime()}`,
        dateKey: end.toDateString(),
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        durationMinutes: Math.min(durationMinutes, 14 * 60),
      };

      const existing = await this.getSleepRecords();
      const updated = [record, ...existing].slice(0, 60);
      await SecureStorage.setItemAsync(SLEEP_RECORDS_KEY, JSON.stringify(updated));
      return record;
    } catch {
      return null;
    }
  }

  static async getSleepRecords(): Promise<SleepRecord[]> {
    try {
      const raw = await SecureStorage.getItemAsync(SLEEP_RECORDS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  static formatDuration(minutes: number): string {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs}h ${mins}m`;
  }
}
