export type TransportMode =
  | 'WALK'
  | 'METRO'
  | 'BUS'
  | 'AUTO'
  | 'CAB'
  | 'BIKE_TAXI';

export type DataProvenance = 'LIVE' | 'SCHEDULED' | 'ESTIMATED' | 'SIMULATED';

export type PriorityMode = 'BALANCED' | 'FASTEST' | 'CHEAPEST';

export type RouteHighlightBadge =
  | 'BEST_OVERALL'
  | 'FASTEST'
  | 'CHEAPEST'
  | 'LEAST_WALKING'
  | 'FEWEST_TRANSFERS';

export interface Coordinates {
  lat: number;
  lon: number;
}

export interface CommuteSearchParams {
  origin: string;
  destination: string;
  originCoords?: Coordinates | null;
  destinationCoords?: Coordinates | null;
  departureTime: string;
  maxBudgetInr: number;
  maxWalkMeters: number;
  maxTransfers?: number | null;
  priority: PriorityMode;
  allowedModes: TransportMode[];
}

export interface RouteSegment {
  id: string;
  mode: TransportMode;
  fromLabel: string;
  toLabel: string;
  durationMin: number;
  distanceKm: number;
  fareInr: number;
  provenance: DataProvenance;
  notes?: string;
  geometry?: {
    type: 'LineString';
    coordinates: [number, number][];
  };
}

export interface RouteOption {
  id: string;
  title: string;
  badges: RouteHighlightBadge[];
  totalDurationMin: number;
  totalFareInr: number;
  totalWalkMeters: number;
  transfers: number;
  modes: TransportMode[];
  provenance: DataProvenance;
  explanation: string;
  segments: RouteSegment[];
}

export interface PresetTrip {
  label: string;
  origin: string;
  destination: string;
  originCoords: Coordinates;
  destinationCoords: Coordinates;
}
