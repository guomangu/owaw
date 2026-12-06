import { requestJson } from '../../../../../../frontend/src/lib/api';

export interface LocationItem {
  id: string;
  source: string;
  externalId: string;
  title: string;
  description: string | null;
  latitude: number | null;
  longitude: number | null;
  updatedAt: string;
  distanceMeters: number | null;
}

export interface LocationsResponse {
  items: LocationItem[];
  total: number;
  limit: number;
  offset: number;
}


export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/health', { signal });
}

export function fetchLocations(
  params: { q?: string; limit?: number; signal?: AbortSignal } = {}
): Promise<LocationsResponse> {
  const search = new URLSearchParams();
  search.set('limit', String(Math.min(Math.max(1, params.limit ?? 50), 200)));
  if (params.q?.trim()) search.set('q', params.q.trim());
  return requestJson<LocationsResponse>(`/api/locations?${search.toString()}`, { signal: params.signal });
}

export function triggerHarvest(adapter: string, externalId: string, signal?: AbortSignal) {
  return requestJson<{ status: string; queue: string; jobId: string }>(
    `/api/harvest/${encodeURIComponent(adapter)}`,
    {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ externalId: externalId.trim() }),
    }
  );
}
