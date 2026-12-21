from functools import lru_cache
from fastapi import APIRouter, Depends, HTTPException, status

from app.adapters.routing import NoRouteFoundError, RoutingProviderError
from app.core.config import get_settings
from app.schemas.route import CalculatedRoute, RouteCalculationResponse, RouteRequest
from app.services.route_service import RouteService

router = APIRouter(prefix="/api/v1/routes", tags=["routes"])


@lru_cache
def get_route_service() -> RouteService:
    return RouteService(settings=get_settings())


@router.post("", response_model=RouteCalculationResponse)
async def calculate_route(
    payload: RouteRequest,
    service: RouteService = Depends(get_route_service),
) -> RouteCalculationResponse:
    if (
        abs(payload.origin.lat - payload.destination.lat) < 1e-6
        and abs(payload.origin.lon - payload.destination.lon) < 1e-6
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Origin and destination coordinates cannot be identical.",
        )

    try:
        return await service.calculate_routes(payload)
    except NoRouteFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except RoutingProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Routing provider is temporarily unavailable or timed out.",
        ) from exc


@router.get("/{route_id}", response_model=CalculatedRoute)
def get_route(
    route_id: str,
    service: RouteService = Depends(get_route_service),
) -> CalculatedRoute:
    route = service.get_route_by_id(route_id)
    if route is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Route '{route_id}' was not found.",
        )
    return route
