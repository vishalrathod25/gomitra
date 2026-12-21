from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.adapters.routing import RoutingAdapter
from app.core.config import get_settings
from app.db.database import get_db
from app.schemas.commute import (
    CommuteOptionsRequest,
    CommuteOptionsResponse,
    TransportModesResponse,
)
from app.schemas.recommendation import (
    CommuteRecommendRequest,
    CommuteRecommendResponse,
)
from app.services.commute_service import CommuteService
from app.services.preference_filter import filter_commute_options
from app.services.ranking_service import (
    get_weights_for_priority,
    rank_commute_options,
)

router = APIRouter(prefix="/api/v1", tags=["commutes"])


def get_commute_service() -> CommuteService:
    settings = get_settings()
    return CommuteService(settings=settings, routing_adapter=RoutingAdapter(settings))


@router.get("/transport/modes", response_model=TransportModesResponse)
def list_transport_modes(
    db: Session = Depends(get_db),
    service: CommuteService = Depends(get_commute_service),
) -> TransportModesResponse:
    return service.get_transport_modes(db)


@router.post("/commutes/options", response_model=CommuteOptionsResponse)
async def get_commute_options(
    payload: CommuteOptionsRequest,
    service: CommuteService = Depends(get_commute_service),
) -> CommuteOptionsResponse:
    if (
        abs(payload.origin.lat - payload.destination.lat) < 1e-6
        and abs(payload.origin.lon - payload.destination.lon) < 1e-6
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Origin and destination coordinates cannot be identical.",
        )
    return await service.generate_options(payload)


@router.post("/commutes/recommend", response_model=CommuteRecommendResponse)
async def recommend_commutes(
    payload: CommuteRecommendRequest,
    service: CommuteService = Depends(get_commute_service),
) -> CommuteRecommendResponse:
    if (
        abs(payload.origin.lat - payload.destination.lat) < 1e-6
        and abs(payload.origin.lon - payload.destination.lon) < 1e-6
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Origin and destination coordinates cannot be identical.",
        )

    options_resp = await service.generate_options(
        CommuteOptionsRequest(
            origin=payload.origin,
            destination=payload.destination,
            departure_time=payload.departure_time,
        )
    )
    eligible, filtered_out = filter_commute_options(
        options_resp.options, payload.preferences
    )
    ranked = rank_commute_options(eligible, payload.preferences)
    weights = get_weights_for_priority(payload.preferences.priority)

    return CommuteRecommendResponse(
        origin=payload.origin,
        destination=payload.destination,
        departure_time=payload.departure_time,
        priority=payload.preferences.priority,
        weights=weights,
        normalization_method="min_max_per_attribute",
        recommendations=ranked,
        filtered_out=filtered_out,
    )
