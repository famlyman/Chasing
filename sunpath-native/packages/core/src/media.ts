/**
 * Media storage interfaces.
 * Platform-specific implementations (IndexedDB for web, AsyncStorage/Filesystem for React Native)
 * should be provided by the app package.
 */

export interface MediaRecord {
  id: string;
  tripId: string;
  name: string;
  type: string; // mime type
  size: number;
  createdAt: number;
  // Platform-specific blob/file reference
  uri?: string; // For React Native: file:// URI
  blob?: Blob; // For web: Blob
}

export interface MediaStorage {
  addMedia(tripId: string, files: MediaFileInput[]): Promise<MediaRecord[]>;
  listMedia(tripId: string): Promise<MediaRecord[]>;
  deleteMedia(id: string): Promise<void>;
  clearTripMedia(tripId: string): Promise<void>;
  getMediaUrl(record: MediaRecord): string; // Returns a URL that can be used in <Image> or <Video>
}

export interface MediaFileInput {
  name: string;
  type: string;
  size: number;
  uri?: string; // For React Native
  blob?: Blob; // For web
}

// Platform-specific implementations should be imported from the app package.
// Example:
// import { mediaStorage } from '@/media-storage'; // platform-specific implementation