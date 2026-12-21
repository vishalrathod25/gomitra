export interface LocationResult {
  name: string;
  display_name: string;
  lat: number;
  lon: number;
  category?: string | null;
  source: 'photon' | 'nominatim' | 'pune_presets' | 'saved';
}

export interface LocationSearchResponse {
  query: string;
  provider: string;
  results: LocationResult[];
}

export interface ReverseGeocodeResponse {
  lat: number;
  lon: number;
  provider: string;
  result: LocationResult;
}

export interface LocationSuggestionsResponse {
  query: string;
  results: LocationResult[];
}
