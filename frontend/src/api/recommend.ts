import type {
  CommuteSearchParams,
  DataProvenance,
  RouteHighlightBadge,
  RouteOption,
  TransportMode,
} from '../types/commute';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://127.0.0.1:8000';

interface BackendSegment {
  segment_id: string;
  mode: TransportMode;
  from_label: string;
  to_label: string;
  duration_min: number;
  distance_km: number;
  fare_inr: number;
  provenance: 'live' | 'scheduled' | 'estimated' | 'simulated';
  geometry: { type: 'LineString'; coordinates: [number, number][] };
  notes?: string | null;
}

interface BackendOption {
  option_id: string;
  title: string;
  modes: TransportMode[];
  total_duration_min: number;
  total_fare_inr: number;
  total_walk_meters: number;
  transfers: number;
  provenance: 'live' | 'scheduled' | 'estimated' | 'simulated';
  segments: BackendSegment[];
}

interface RankedBackendItem {
  option: BackendOption;
  rank: number;
  badges: RouteHighlightBadge[];
  score: {
    total_score: number;
    norm_time: number;
    norm_cost: number;
    norm_walking: number;
    norm_transfers: number;
  };
  explanation: string;
}

export interface ScoreWeightsInfo {
  time: number;
  cost: number;
  walking: number;
  transfers: number;
}

export interface FilteredOutInfo {
  option_id: string;
  title: string;
  reason: string;
}

interface RecommendBackendResponse {
  weights: ScoreWeightsInfo;
  recommendations: RankedBackendItem[];
  filtered_out: FilteredOutInfo[];
}

export interface RecommendResult {
  options: RouteOption[];
  weights: ScoreWeightsInfo;
  filteredOut: FilteredOutInfo[];
}

export async function fetchRecommendedCommutes(params: {
  origin: { lat: number; lon: number; label: string };
  destination: { lat: number; lon: number; label: string };
  search: CommuteSearchParams;
  signal?: AbortSignal;
}): Promise<RecommendResult> {
  const response = await fetch(`${API_BASE}/api/v1/commutes/recommend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      origin: params.origin,
      destination: params.destination,
      departure_time: params.search.departureTime || '09:00',
      preferences: {
        priority: params.search.priority.toLowerCase(),
        max_budget_inr: params.search.maxBudgetInr,
        max_walk_meters: params.search.maxWalkMeters,
        max_transfers: params.search.maxTransfers ?? null,
        allowed_modes: params.search.allowedModes,
      },
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    let message = `Recommendation request failed (${response.status})`;
    try {
      const err = (await response.json()) as { detail?: string };
      if (err.detail) message = err.detail;
    } catch {
      // Keep default status message
    }
    throw new Error(message);
  }

  const data = (await response.json()) as RecommendBackendResponse;

  const options: RouteOption[] = data.recommendations.map((item) => ({
    id: item.option.option_id,
    title: item.option.title,
    badges: item.badges,
    totalDurationMin: item.option.total_duration_min,
    totalFareInr: item.option.total_fare_inr,
    totalWalkMeters: item.option.total_walk_meters,
    transfers: item.option.transfers,
    modes: item.option.modes,
    provenance: item.option.provenance.toUpperCase() as DataProvenance,
    explanation: item.explanation,
    segments: item.option.segments.map((seg) => ({
      id: seg.segment_id,
      mode: seg.mode,
      fromLabel: seg.from_label,
      toLabel: seg.to_label,
      durationMin: seg.duration_min,
      distanceKm: seg.distance_km,
      fareInr: seg.fare_inr,
      provenance: seg.provenance.toUpperCase() as DataProvenance,
      notes: seg.notes ?? undefined,
      geometry: seg.geometry,
    })),
  }));

  return {
    options,
    weights: data.weights,
    filteredOut: data.filtered_out,
  };
}
