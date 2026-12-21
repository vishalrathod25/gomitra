export type RoadRouteMode = 'driving' | 'walking';

export interface RouteStep {
  instruction: string;
  distance_m: number;
  duration_s: number;
  name?: string | null;
}

export interface RouteGeometry {
  type: 'LineString';
  coordinates: [number, number][];
}

export interface CalculatedRoute {
  route_id: string;
  mode: RoadRouteMode;
  provider: string;
  provenance: 'estimated';
  distance_m: number;
  duration_s: number;
  summary?: string | null;
  geometry: RouteGeometry;
  steps: RouteStep[];
  attribution: string;
}

export interface RouteCalculationResponse {
  origin: { lat: number; lon: number; label?: string | null };
  destination: { lat: number; lon: number; label?: string | null };
  mode: RoadRouteMode;
  provider: string;
  routes: CalculatedRoute[];
}
