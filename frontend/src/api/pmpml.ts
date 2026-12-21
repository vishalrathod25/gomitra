import type { PmpmlConnectionsResponse } from '../types/pmpml';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://127.0.0.1:8000';

export async function fetchPmpmlConnections(params: {
  origin: { lat: number; lon: number; label?: string };
  destination: { lat: number; lon: number; label?: string };
  maxWalkMeters: number;
  signal?: AbortSignal;
}): Promise<PmpmlConnectionsResponse> {
  const response = await fetch(`${API_BASE}/api/v1/pmpml/connections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      origin: params.origin,
      destination: params.destination,
      max_walk_m: Math.min(3000, Math.max(200, params.maxWalkMeters || 1200)),
      limit: 15,
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    let message = `Unable to load PMPML connections (${response.status})`;
    try {
      const err = (await response.json()) as { detail?: string };
      if (err.detail) message = err.detail;
    } catch {
      // Keep default status message
    }
    throw new Error(message);
  }

  return (await response.json()) as PmpmlConnectionsResponse;
}
