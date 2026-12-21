import type {
  LocationResult,
  LocationSearchResponse,
  LocationSuggestionsResponse,
  ReverseGeocodeResponse,
} from '../types/location';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://127.0.0.1:8000';

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export async function searchPuneLocations(
  query: string,
  signal?: AbortSignal
): Promise<LocationSearchResponse> {
  const params = new URLSearchParams({ q: query, limit: '6' });
  return fetchJson<LocationSearchResponse>(
    `${API_BASE}/api/v1/locations/search?${params.toString()}`,
    signal
  );
}

export async function fetchLocationSuggestions(
  query = '',
  signal?: AbortSignal
): Promise<LocationResult[]> {
  const params = new URLSearchParams({ q: query, limit: '6' });
  const data = await fetchJson<LocationSuggestionsResponse>(
    `${API_BASE}/api/v1/locations/suggestions?${params.toString()}`,
    signal
  );
  return data.results;
}

export async function reverseGeocodeLocation(
  lat: number,
  lon: number
): Promise<ReverseGeocodeResponse> {
  const params = new URLSearchParams({
    lat: lat.toFixed(6),
    lon: lon.toFixed(6),
  });
  return fetchJson<ReverseGeocodeResponse>(
    `${API_BASE}/api/v1/locations/reverse?${params.toString()}`
  );
}
