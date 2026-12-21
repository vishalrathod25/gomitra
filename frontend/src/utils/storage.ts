import type { CommuteSearchParams } from '../types/commute';

const PREFS_KEY = 'gomitra_user_preferences_v1';
const HISTORY_KEY = 'gomitra_search_history_v1';
const MAX_HISTORY_ITEMS = 6;

export type SavedUserPreferences = Pick<
  CommuteSearchParams,
  | 'maxBudgetInr'
  | 'maxWalkMeters'
  | 'maxTransfers'
  | 'priority'
  | 'allowedModes'
>;

export interface SearchHistoryItem {
  id: string;
  origin: string;
  destination: string;
  originCoords?: { lat: number; lon: number } | null;
  destinationCoords?: { lat: number; lon: number } | null;
  departureTime: string;
  searchedAt: string;
}

export function loadSavedPreferences(): Partial<SavedUserPreferences> | null {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<SavedUserPreferences>;
  } catch {
    return null;
  }
}

export function saveUserPreferences(params: CommuteSearchParams): void {
  try {
    const prefs: SavedUserPreferences = {
      maxBudgetInr: params.maxBudgetInr,
      maxWalkMeters: params.maxWalkMeters,
      maxTransfers: params.maxTransfers ?? null,
      priority: params.priority,
      allowedModes: params.allowedModes,
    };
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy-mode errors
  }
}

export function loadSearchHistory(): SearchHistoryItem[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SearchHistoryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addSearchHistory(params: CommuteSearchParams): SearchHistoryItem[] {
  const existing = loadSearchHistory();
  const entry: SearchHistoryItem = {
    id: `${Date.now()}`,
    origin: params.origin.trim(),
    destination: params.destination.trim(),
    originCoords: params.originCoords ?? null,
    destinationCoords: params.destinationCoords ?? null,
    departureTime: params.departureTime,
    searchedAt: new Date().toISOString(),
  };

  const deduped = existing.filter(
    (item) =>
      !(
        item.origin.toLowerCase() === entry.origin.toLowerCase() &&
        item.destination.toLowerCase() === entry.destination.toLowerCase()
      )
  );

  const next = [entry, ...deduped].slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearSearchHistory(): void {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore storage errors
  }
}
