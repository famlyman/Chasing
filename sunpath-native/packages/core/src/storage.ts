/**
 * Storage interfaces.
 * Platform-specific implementations (localStorage for web, AsyncStorage for React Native)
 * should be provided by the app package.
 */

export interface Trip {
  id: string;
  name: string;
  date: string;
  event: 'sunrise' | 'sunset';
  location: { lat: number; lng: number; label?: string } | null;
  pins: Array<{
    id: string;
    lat: number;
    lng: number;
    name: string;
    kind: string;
    note?: string;
  }>;
  track?: Array<{ lat: number; lng: number; t?: number }>;
  settings?: Partial<Prefs>;
  createdAt: number;
  updatedAt: number;
}

export interface Prefs {
  units: 'metric' | 'imperial';
  mode: 'walk' | 'hike' | 'bike' | 'drive';
  bufferMin: number;
  darkTiles: boolean;
  addMode: boolean;
  routing: boolean;
  speak: boolean;
  showMoon: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  units: 'imperial',
  mode: 'drive',
  bufferMin: 30,
  darkTiles: true,
  addMode: true,
  routing: true,
  speak: true,
  showMoon: true,
};

export const MODES = {
  walk: { label: 'Walk', speedMph: 3, routeFactor: 1.25 },
  hike: { label: 'Hike', speedMph: 2.2, routeFactor: 1.45 },
  bike: { label: 'Bike', speedMph: 9.3, routeFactor: 1.3 },
  drive: { label: 'Drive', speedMph: 25, routeFactor: 1.35 },
} as const;

export interface StorageAdapter {
  // Preferences
  loadPrefs(): Promise<Prefs>;
  savePrefs(prefs: Prefs): Promise<void>;

  // Trips
  loadTrips(): Promise<Trip[]>;
  saveTrips(trips: Trip[]): Promise<void>;

  // Last trip
  loadLastTrip(): Promise<Trip | null>;
  saveLastTrip(trip: Trip): Promise<void>;

  // Clear all
  clearAll(): Promise<void>;
}

// Platform-specific implementations should be imported from the app package.
// Example:
// import { storage } from '@/storage'; // platform-specific implementation