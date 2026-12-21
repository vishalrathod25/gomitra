import type {
  DataProvenance,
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
  notes?: string | null;
}

interface BackendCommuteResponse {
  options: BackendOption[];
}

function mapProvenance(
  p: 'live' | 'scheduled' | 'estimated' | 'simulated'
): DataProvenance {
  return p.toUpperCase() as DataProvenance;
}

export async function fetchMultimodalOptions(params: {
  origin: { lat: number; lon: number; label: string };
  destination: { lat: number; lon: number; label: string };
  departureTime: string;
  signal?: AbortSignal;
}): Promise<RouteOption[]> {
  const response = await fetch(`${API_BASE}/api/v1/commutes/options`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      origin: params.origin,
      destination: params.destination,
      departure_time: params.departureTime || '09:00',
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    let message = `Failed to load commute options (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message
    }
    throw new Error(message);
  }

  const data = (await response.json()) as BackendCommuteResponse;

  return data.options.map((opt) => ({
    id: opt.option_id,
    title: opt.title,
    badges: [],
    totalDurationMin: opt.total_duration_min,
    totalFareInr: opt.total_fare_inr,
    totalWalkMeters: opt.total_walk_meters,
    transfers: opt.transfers,
    modes: opt.modes,
    provenance: mapProvenance(opt.provenance),
    explanation:
      opt.notes ||
      `${opt.modes.join(' + ')} route (${opt.total_duration_min} min, ₹${opt.total_fare_inr}, ${opt.transfers} transfers).`,
    segments: opt.segments.map((seg) => ({
      id: seg.segment_id,
      mode: seg.mode,
      fromLabel: seg.from_label,
      toLabel: seg.to_label,
      durationMin: seg.duration_min,
      distanceKm: seg.distance_km,
      fareInr: seg.fare_inr,
      provenance: mapProvenance(seg.provenance),
      notes: seg.notes ?? undefined,
      geometry: seg.geometry,
    })),
  }));
}
