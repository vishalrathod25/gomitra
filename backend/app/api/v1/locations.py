from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.adapters.geocoding import GeocodingProviderError
from app.core.config import get_settings
from app.db.database import get_db
from app.schemas.location import (
    LocationSearchResponse,
    LocationSuggestionsResponse,
    ReverseGeocodeResponse,
    SavedLocationCreate,
    SavedLocationRead,
)
from app.services.location_service import LocationService

router = APIRouter(prefix="/api/v1/locations", tags=["locations"])


def get_location_service() -> LocationService:
    return LocationService(settings=get_settings())


@router.get("/search", response_model=LocationSearchResponse)
async def search_locations(
    q: str = Query(..., min_length=2, max_length=120, description="Pune place query"),
    limit: int = Query(default=6, ge=1, le=15),
    service: LocationService = Depends(get_location_service),
) -> LocationSearchResponse:
    try:
        provider, results = await service.search_locations(q.strip(), limit=limit)
    except GeocodingProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Location search provider is temporarily unavailable. Please try again or pick a point on the map.",
        ) from exc

    return LocationSearchResponse(query=q.strip(), provider=provider, results=results)


@router.get("/reverse", response_model=ReverseGeocodeResponse)
async def reverse_geocode(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    service: LocationService = Depends(get_location_service),
) -> ReverseGeocodeResponse:
    try:
        provider, result = await service.reverse_geocode(lat, lon)
    except GeocodingProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Reverse geocoding provider is temporarily unavailable.",
        ) from exc

    return ReverseGeocodeResponse(lat=lat, lon=lon, provider=provider, result=result)


@router.get("/suggestions", response_model=LocationSuggestionsResponse)
def get_location_suggestions(
    q: str = Query(default="", max_length=120),
    limit: int = Query(default=6, ge=1, le=15),
    service: LocationService = Depends(get_location_service),
) -> LocationSuggestionsResponse:
    results = service.get_suggestions(q, limit=limit)
    return LocationSuggestionsResponse(query=q.strip(), results=results)


@router.get("/saved", response_model=list[SavedLocationRead])
def list_saved_locations(
    db: Session = Depends(get_db),
    service: LocationService = Depends(get_location_service),
) -> list[SavedLocationRead]:
    return service.list_saved_locations(db)


@router.post(
    "/saved",
    response_model=SavedLocationRead,
    status_code=status.HTTP_201_CREATED,
)
def save_location(
    payload: SavedLocationCreate,
    db: Session = Depends(get_db),
    service: LocationService = Depends(get_location_service),
) -> SavedLocationRead:
    return service.create_saved_location(db, payload)
