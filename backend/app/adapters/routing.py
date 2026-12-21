from typing import Literal
import uuid
import httpx

from app.core.config import Settings
from app.schemas.route import (
    CalculatedRoute,
    RouteCoordinate,
    RouteGeometry,
    RouteStep,
)


class RoutingProviderError(Exception):
    """Raised when the upstream routing provider fails or times out."""


class NoRouteFoundError(Exception):
    """Raised when the routing provider finds no valid route between points."""


class RoutingAdapter:
    """Adapter around OSRM (OpenStreetMap routing) for walking and driving routes."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def get_routes(
        self,
        origin: RouteCoordinate,
        destination: RouteCoordinate,
        mode: Literal["walking", "driving"],
    ) -> list[CalculatedRoute]:
        base_url = (
            self.settings.osrm_walking_base_url
            if mode == "walking"
            else self.settings.osrm_driving_base_url
        )
        profile = "foot" if mode == "walking" else "driving"
        coords_path = f"{origin.lon},{origin.lat};{destination.lon},{destination.lat}"
        url = f"{base_url}/route/v1/{profile}/{coords_path}"
        params = {
            "overview": "full",
            "geometries": "geojson",
            "steps": "true",
            "alternatives": "true",
        }

        data = await self._get_json(url, params)
        code = data.get("code")
        if code == "NoRoute":
            raise NoRouteFoundError("No route found between the selected coordinates.")
        if code != "Ok":
            raise RoutingProviderError(f"Routing provider returned status: {code}")

        raw_routes = data.get("routes", [])
        if not raw_routes:
            raise NoRouteFoundError("Routing provider returned zero routes.")

        return [self._parse_osrm_route(r, mode) for r in raw_routes]

    async def _get_json(self, url: str, params: dict) -> dict:
        headers = {"User-Agent": self.settings.user_agent}
        try:
            async with httpx.AsyncClient(
                timeout=self.settings.request_timeout_sec, headers=headers
            ) as client:
                response = await client.get(url, params=params)
                response.raise_for_status()
                return response.json()
        except httpx.TimeoutException as exc:
            raise RoutingProviderError("Routing provider timed out.") from exc
        except (httpx.HTTPError, ValueError) as exc:
            raise RoutingProviderError(f"Routing request failed: {exc}") from exc

    @staticmethod
    def _parse_osrm_route(
        raw: dict, mode: Literal["walking", "driving"]
    ) -> CalculatedRoute:
        geometry_raw = raw.get("geometry", {})
        coords = geometry_raw.get("coordinates", [])
        legs = raw.get("legs", [])
        steps: list[RouteStep] = []
        summary_parts: list[str] = []

        for leg in legs:
            if leg.get("summary"):
                summary_parts.append(str(leg["summary"]))
            for step in leg.get("steps", []):
                steps.append(
                    RouteStep(
                        instruction=RoutingAdapter._format_step_instruction(step),
                        distance_m=float(step.get("distance", 0.0)),
                        duration_s=float(step.get("duration", 0.0)),
                        name=step.get("name") or None,
                    )
                )

        return CalculatedRoute(
            route_id=str(uuid.uuid4()),
            mode=mode,
            provider="osrm",
            provenance="estimated",
            distance_m=float(raw.get("distance", 0.0)),
            duration_s=float(raw.get("duration", 0.0)),
            summary=", ".join(summary_parts) or None,
            geometry=RouteGeometry(type="LineString", coordinates=coords),
            steps=steps,
            attribution="Routing via OSRM / OpenStreetMap contributors",
        )

    @staticmethod
    def _format_step_instruction(step: dict) -> str:
        maneuver = step.get("maneuver", {})
        m_type = str(maneuver.get("type", "continue")).replace("_", " ")
        modifier = maneuver.get("modifier")
        road_name = step.get("name")

        action = f"{m_type.capitalize()} {modifier}".strip() if modifier else m_type.capitalize()
        if road_name:
            return f"{action} onto {road_name}"
        return action
