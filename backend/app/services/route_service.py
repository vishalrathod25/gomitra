from collections import OrderedDict

from app.adapters.routing import RoutingAdapter
from app.core.config import Settings
from app.schemas.route import (
    CalculatedRoute,
    RouteCalculationResponse,
    RouteRequest,
)


class RouteService:
    """Calculates road routes via an adapter and caches recent route_ids in memory."""

    def __init__(
        self,
        settings: Settings,
        adapter: RoutingAdapter | None = None,
        max_cached_routes: int = 200,
    ) -> None:
        self.settings = settings
        self.adapter = adapter or RoutingAdapter(settings)
        self._store: OrderedDict[str, CalculatedRoute] = OrderedDict()
        self._max_cached_routes = max_cached_routes

    async def calculate_routes(self, payload: RouteRequest) -> RouteCalculationResponse:
        routes = await self.adapter.get_routes(
            origin=payload.origin,
            destination=payload.destination,
            mode=payload.mode,
        )
        for route in routes:
            self._save_route(route)

        return RouteCalculationResponse(
            origin=payload.origin,
            destination=payload.destination,
            mode=payload.mode,
            provider=routes[0].provider if routes else self.settings.routing_provider,
            routes=routes,
        )

    def get_route_by_id(self, route_id: str) -> CalculatedRoute | None:
        return self._store.get(route_id)

    def _save_route(self, route: CalculatedRoute) -> None:
        self._store[route.route_id] = route
        self._store.move_to_end(route.route_id)
        while len(self._store) > self._max_cached_routes:
            self._store.popitem(last=False)
