import type {
  CalculatedRoute,
  RoadRouteMode,
  RouteCalculationResponse,
} from '../types/route';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://127.0.0.1:8000';

export async function calculateRoadRoutes(params: {
  origin: { lat: number; lon: number; label?: string };
  destination: { lat: number; lon: number; label?: string };
  mode: RoadRouteMode;
  signal?: AbortSignal;
}): Promise<RouteCalculationResponse> {
  const response = await fetch(`${API_BASE}/api/v1/routes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      origin: params.origin,
      destination: params.destination,
      mode: params.mode,
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    let message = `Route calculation failed (${response.status})`;
    try {
      const err = (await response.json()) as { detail?: string };
      if (err.detail) message = err.detail;
    } catch {
      // Keep default status message
    }
    throw new Error(message);
  }

  return (await response.json()) as RouteCalculationResponse;
}

export async function getCalculatedRoute(
  routeId: string
): Promise<CalculatedRoute> {
  const response = await fetch(`${API_BASE}/api/v1/routes/${routeId}`);
  if (!response.ok) {
    throw new Error(`Unable to load route (${response.status})`);
  }
  return (await response.json()) as CalculatedRoute;
}
