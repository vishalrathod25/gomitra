from typing import Literal
from pydantic import BaseModel, Field

from app.schemas.route import RouteCoordinate, RouteGeometry

TransportModeCode = Literal["WALK", "METRO", "BUS", "AUTO", "CAB", "BIKE_TAXI"]
DataProvenance = Literal["live", "scheduled", "estimated", "simulated"]


class TransportModeInfo(BaseModel):
    code: TransportModeCode
    display_name: str
    category: str
    default_provenance: DataProvenance
    enabled: bool
    description: str


class TransportProviderInfo(BaseModel):
    code: str
    name: str
    mode_code: TransportModeCode
    provenance: DataProvenance
    notes: str


class TransportModesResponse(BaseModel):
    modes: list[TransportModeInfo]
    providers: list[TransportProviderInfo]


class CommuteOptionsRequest(BaseModel):
    origin: RouteCoordinate
    destination: RouteCoordinate
    departure_time: str = Field(default="09:00", pattern=r"^\d{2}:\d{2}$")


class CommuteSegment(BaseModel):
    segment_id: str
    mode: TransportModeCode
    from_label: str
    to_label: str
    duration_min: int
    distance_km: float
    fare_inr: int
    provenance: DataProvenance
    geometry: RouteGeometry
    notes: str | None = None


class CommuteOption(BaseModel):
    option_id: str
    title: str
    modes: list[TransportModeCode]
    total_duration_min: int
    total_fare_inr: int
    total_walk_meters: int
    transfers: int
    provenance: DataProvenance
    segments: list[CommuteSegment]
    notes: str | None = None


class CommuteOptionsResponse(BaseModel):
    origin: RouteCoordinate
    destination: RouteCoordinate
    departure_time: str
    options: list[CommuteOption]
