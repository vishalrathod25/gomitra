from fastapi.testclient import TestClient

from app.adapters.routing import NoRouteFoundError, RoutingProviderError
from app.api.v1.routes import get_route_service
from app.core.config import Settings
from app.main import app
from app.schemas.route import CalculatedRoute, RouteGeometry, RouteStep
from app.services.route_service import RouteService


class StubRoutingAdapter:
    """Deterministic stub adapter for offline route tests."""

    def __init__(
        self,
        *,
        no_route: bool = False,
        provider_error: bool = False,
    ) -> None:
        self.no_route = no_route
        self.provider_error = provider_error

    async def get_routes(self, origin, destination, mode):
        if self.no_route:
            raise NoRouteFoundError("No route found between the selected coordinates.")
        if self.provider_error:
            raise RoutingProviderError("Routing provider timed out.")

        return [
            CalculatedRoute(
                route_id="route-primary",
                mode=mode,
                provider="osrm",
                provenance="estimated",
                distance_m=8450.0,
                duration_s=1320.0,
                summary="Karve Road, JM Road",
                geometry=RouteGeometry(
                    type="LineString",
                    coordinates=[
                        [origin.lon, origin.lat],
                        [73.8412, 18.5167],
                        [destination.lon, destination.lat],
                    ],
                ),
                steps=[
                    RouteStep(
                        instruction="Depart onto Karve Road",
                        distance_m=4200.0,
                        duration_s=660.0,
                        name="Karve Road",
                    ),
                    RouteStep(
                        instruction="Continue onto JM Road",
                        distance_m=4250.0,
                        duration_s=660.0,
                        name="JM Road",
                    ),
                ],
                attribution="Routing via OSRM / OpenStreetMap contributors",
            ),
            CalculatedRoute(
                route_id="route-alt-1",
                mode=mode,
                provider="osrm",
                provenance="estimated",
                distance_m=9100.0,
                duration_s=1480.0,
                summary="Paud Road, FC Road",
                geometry=RouteGeometry(
                    type="LineString",
                    coordinates=[
                        [origin.lon, origin.lat],
                        [73.8350, 18.5220],
                        [destination.lon, destination.lat],
                    ],
                ),
                steps=[
                    RouteStep(
                        instruction="Depart onto Paud Road",
                        distance_m=9100.0,
                        duration_s=1480.0,
                        name="Paud Road",
                    )
                ],
                attribution="Routing via OSRM / OpenStreetMap contributors",
            ),
        ]


def _client_with_stub(*, no_route: bool = False, provider_error: bool = False) -> TestClient:
    service = RouteService(
        settings=Settings(),
        adapter=StubRoutingAdapter(no_route=no_route, provider_error=provider_error),  # type: ignore[arg-type]
    )
    app.dependency_overrides[get_route_service] = lambda: service
    return TestClient(app)


def test_calculate_routes_and_fetch_by_id():
    client = _client_with_stub()
    resp = client.post(
        "/api/v1/routes",
        json={
            "origin": {"lat": 18.5106, "lon": 73.8058, "label": "Vanaz"},
            "destination": {"lat": 18.5289, "lon": 73.8744, "label": "Pune Station"},
            "mode": "driving",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["routes"]) == 2
    assert body["routes"][0]["provenance"] == "estimated"
    route_id = body["routes"][0]["route_id"]

    get_resp = client.get(f"/api/v1/routes/{route_id}")
    assert get_resp.status_code == 200
    assert get_resp.json()["distance_m"] == 8450.0
    app.dependency_overrides.clear()


def test_identical_coordinates_rejected():
    client = _client_with_stub()
    resp = client.post(
        "/api/v1/routes",
        json={
            "origin": {"lat": 18.5204, "lon": 73.8567},
            "destination": {"lat": 18.5204, "lon": 73.8567},
            "mode": "walking",
        },
    )
    assert resp.status_code == 400
    app.dependency_overrides.clear()


def test_invalid_coordinates_rejected():
    client = _client_with_stub()
    resp = client.post(
        "/api/v1/routes",
        json={
            "origin": {"lat": 195.0, "lon": 73.8567},
            "destination": {"lat": 18.5289, "lon": 73.8744},
            "mode": "driving",
        },
    )
    assert resp.status_code == 422
    app.dependency_overrides.clear()


def test_no_route_returns_404():
    client = _client_with_stub(no_route=True)
    resp = client.post(
        "/api/v1/routes",
        json={
            "origin": {"lat": 18.5106, "lon": 73.8058},
            "destination": {"lat": 18.5289, "lon": 73.8744},
            "mode": "walking",
        },
    )
    assert resp.status_code == 404
    app.dependency_overrides.clear()


def test_provider_timeout_returns_503():
    client = _client_with_stub(provider_error=True)
    resp = client.post(
        "/api/v1/routes",
        json={
            "origin": {"lat": 18.5106, "lon": 73.8058},
            "destination": {"lat": 18.5289, "lon": 73.8744},
            "mode": "driving",
        },
    )
    assert resp.status_code == 503
    app.dependency_overrides.clear()


def test_unknown_route_id_returns_404():
    client = _client_with_stub()
    resp = client.get("/api/v1/routes/non-existent-id")
    assert resp.status_code == 404
    app.dependency_overrides.clear()
