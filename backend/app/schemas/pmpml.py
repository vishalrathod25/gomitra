from typing import Literal
from pydantic import BaseModel, Field

from app.schemas.route import RouteCoordinate, RouteGeometry


class PmpmlStopInfo(BaseModel):
    stop_id: str
    name: str
    lat: float
    lon: float


class PmpmlBusBadge(BaseModel):
    route_id: str
    bus_number: str
    route_name: str
    headsign: str = ""
    direction_id: int = 0


class NearbyPmpmlStop(BaseModel):
    stop: PmpmlStopInfo
    walk_distance_m: int
    walk_time_min: int
    bus_count: int
    buses: list[PmpmlBusBadge]


class NearbyPmpmlStopsResponse(BaseModel):
    lat: float
    lon: float
    radius_m: int
    provenance: Literal["scheduled"] = "scheduled"
    source_note: str
    stops: list[NearbyPmpmlStop]


class PmpmlConnectionsRequest(BaseModel):
    origin: RouteCoordinate
    destination: RouteCoordinate
    max_walk_m: int = Field(default=1200, ge=200, le=3000)
    limit: int = Field(default=12, ge=1, le=30)


class PmpmlDirectConnection(BaseModel):
    bus_number: str
    route_id: str
    route_name: str
    headsign: str
    boarding_stop: PmpmlStopInfo
    dropoff_stop: PmpmlStopInfo
    walk_to_board_m: int
    walk_to_board_min: int
    walk_from_dropoff_m: int
    walk_from_dropoff_min: int
    total_walk_m: int
    stop_count: int
    estimated_bus_km: float
    estimated_bus_min: int
    estimated_fare_inr: int
    geometry: RouteGeometry


class PmpmlGroupedStandOption(BaseModel):
    """Groups all bus numbers serving the exact same boarding -> drop-off stand pair."""

    boarding_stop: PmpmlStopInfo
    dropoff_stop: PmpmlStopInfo
    walk_to_board_m: int
    walk_to_board_min: int
    walk_from_dropoff_m: int
    walk_from_dropoff_min: int
    total_walk_m: int
    bus_numbers: list[str]
    routes: list[PmpmlBusBadge]
    min_stop_count: int
    estimated_bus_min: int
    estimated_fare_inr: int
    geometry: RouteGeometry


class PmpmlTransferConnection(BaseModel):
    boarding_stop: PmpmlStopInfo
    transfer_stop: PmpmlStopInfo
    dropoff_stop: PmpmlStopInfo
    first_leg_buses: list[str]
    second_leg_buses: list[str]
    first_leg_stops: int
    second_leg_stops: int
    walk_to_board_m: int
    walk_from_dropoff_m: int
    total_walk_m: int
    estimated_fare_inr: int


class PmpmlConnectionsResponse(BaseModel):
    origin: RouteCoordinate
    destination: RouteCoordinate
    provenance: Literal["scheduled"] = "scheduled"
    source_note: str
    nearest_boarding_stops: list[NearbyPmpmlStop]
    nearest_dropoff_stops: list[NearbyPmpmlStop]
    grouped_direct_options: list[PmpmlGroupedStandOption]
    direct_connections: list[PmpmlDirectConnection]
    transfer_connections: list[PmpmlTransferConnection]


class PmpmlStatsResponse(BaseModel):
    stops: int
    routes: int
    route_stops: int
    dataset_loaded: bool
    source_note: str
