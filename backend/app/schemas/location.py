from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class LocationResult(BaseModel):
    """Normalized location item returned by search, reverse, or suggestions."""

    name: str
    display_name: str
    lat: float
    lon: float
    category: str | None = None
    source: Literal["photon", "nominatim", "pune_presets", "saved"]


class LocationSearchResponse(BaseModel):
    query: str
    provider: str
    results: list[LocationResult]


class ReverseGeocodeResponse(BaseModel):
    lat: float
    lon: float
    provider: str
    result: LocationResult


class LocationSuggestionsResponse(BaseModel):
    query: str
    results: list[LocationResult]


class SavedLocationCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    address: str = Field(..., min_length=1, max_length=300)
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)
    category: str = Field(default="custom", max_length=40)


class SavedLocationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    address: str
    lat: float
    lon: float
    category: str
    created_at: datetime
