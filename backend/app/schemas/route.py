from typing import Any, Literal
from pydantic import BaseModel, Field


class RouteCoordinate(BaseModel):
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)
    label: str | None = Field(default=None, max_length=200)


class RouteRequest(BaseModel):
    origin: RouteCoordinate
    destination: RouteCoordinate
    mode: Literal["walking", "driving"] = "driving"


class RouteStep(BaseModel):
    instruction: str
    distance_m: float
    duration_s: float
    name: str | None = None


class RouteGeometry(BaseModel):
    type: Literal["LineString"] = "LineString"
    coordinates: list[list[float]]


class CalculatedRoute(BaseModel):
    route_id: str
    mode: Literal["walking", "driving"]
    provider: str
    provenance: Literal["estimated"] = "estimated"
    distance_m: float
    duration_s: float
    summary: str | None = None
    geometry: RouteGeometry
    steps: list[RouteStep]
    attribution: str


class RouteCalculationResponse(BaseModel):
    origin: RouteCoordinate
    destination: RouteCoordinate
    mode: Literal["walking", "driving"]
    provider: str
    routes: list[CalculatedRoute]
    raw_metadata: dict[str, Any] | None = None
