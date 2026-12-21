export interface PmpmlStopInfo {
  stop_id: string;
  name: string;
  lat: number;
  lon: number;
}

export interface PmpmlBusBadge {
  route_id: string;
  bus_number: string;
  route_name: string;
  headsign: string;
  direction_id: number;
}

export interface NearbyPmpmlStop {
  stop: PmpmlStopInfo;
  walk_distance_m: number;
  walk_time_min: number;
  bus_count: number;
  buses: PmpmlBusBadge[];
}

export interface PmpmlGroupedStandOption {
  boarding_stop: PmpmlStopInfo;
  dropoff_stop: PmpmlStopInfo;
  walk_to_board_m: number;
  walk_to_board_min: number;
  walk_from_dropoff_m: number;
  walk_from_dropoff_min: number;
  total_walk_m: number;
  bus_numbers: string[];
  routes: PmpmlBusBadge[];
  min_stop_count: number;
  estimated_bus_min: number;
  estimated_fare_inr: number;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][];
  };
}

export interface PmpmlTransferConnection {
  boarding_stop: PmpmlStopInfo;
  transfer_stop: PmpmlStopInfo;
  dropoff_stop: PmpmlStopInfo;
  first_leg_buses: string[];
  second_leg_buses: string[];
  first_leg_stops: number;
  second_leg_stops: number;
  walk_to_board_m: number;
  walk_from_dropoff_m: number;
  total_walk_m: number;
  estimated_fare_inr: number;
}

export interface PmpmlConnectionsResponse {
  origin: { lat: number; lon: number; label?: string | null };
  destination: { lat: number; lon: number; label?: string | null };
  provenance: 'scheduled';
  source_note: string;
  nearest_boarding_stops: NearbyPmpmlStop[];
  nearest_dropoff_stops: NearbyPmpmlStop[];
  grouped_direct_options: PmpmlGroupedStandOption[];
  transfer_connections: PmpmlTransferConnection[];
}
