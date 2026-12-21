from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.schemas.pmpml import (
    NearbyPmpmlStopsResponse,
    PmpmlConnectionsRequest,
    PmpmlConnectionsResponse,
    PmpmlStatsResponse,
)
from app.services.pmpml_service import (
    find_pmpml_connections,
    get_nearby_stops,
    get_pmpml_stats,
)

router = APIRouter(prefix="/api/v1/pmpml", tags=["pmpml"])


@router.get("/stats", response_model=PmpmlStatsResponse)
def pmpml_stats(db: Session = Depends(get_db)) -> PmpmlStatsResponse:
    return get_pmpml_stats(db)


@router.get("/stops/nearby", response_model=NearbyPmpmlStopsResponse)
def nearby_pmpml_stops(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    radius_m: int = Query(default=1000, ge=100, le=3000),
    limit: int = Query(default=6, ge=1, le=20),
    db: Session = Depends(get_db),
) -> NearbyPmpmlStopsResponse:
    return get_nearby_stops(db, lat=lat, lon=lon, radius_m=radius_m, limit=limit)


@router.post("/connections", response_model=PmpmlConnectionsResponse)
def pmpml_connections(
    payload: PmpmlConnectionsRequest,
    db: Session = Depends(get_db),
) -> PmpmlConnectionsResponse:
    if (
        abs(payload.origin.lat - payload.destination.lat) < 1e-6
        and abs(payload.origin.lon - payload.destination.lon) < 1e-6
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Origin and destination coordinates cannot be identical.",
        )
    return find_pmpml_connections(db, payload)
