from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.adapters.geocoding import GeocodingProviderError
from app.api.v1.locations import get_location_service
from app.core.config import Settings
from app.db.database import Base, get_db
from app.main import app
from app.schemas.location import LocationResult
from app.services.location_service import LocationService


class StubGeocodingAdapter:
    """Deterministic stub adapter for offline unit/integration tests."""

    def __init__(self, should_fail: bool = False) -> None:
        self.should_fail = should_fail

    async def search(self, query: str, limit: int = 6) -> tuple[str, list[LocationResult]]:
        if self.should_fail:
            raise GeocodingProviderError("simulated outage")
        return "photon", [
            LocationResult(
                name=f"{query} (Pune)",
                display_name=f"{query}, Pune, Maharashtra",
                lat=18.5204,
                lon=73.8567,
                category="place",
                source="photon",
            )
        ][:limit]

    async def reverse(self, lat: float, lon: float) -> tuple[str, LocationResult]:
        if self.should_fail:
            raise GeocodingProviderError("simulated outage")
        return "photon", LocationResult(
            name="Deccan Gymkhana",
            display_name="Deccan Gymkhana, Pune",
            lat=lat,
            lon=lon,
            category="neighbourhood",
            source="photon",
        )


def _create_test_client(tmp_path, should_fail: bool = False) -> TestClient:
    db_path = tmp_path / "test_gomitra.db"
    test_engine = create_engine(
        f"sqlite:///{db_path}", connect_args={"check_same_thread": False}
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    def override_service():
        return LocationService(
            settings=Settings(),
            adapter=StubGeocodingAdapter(should_fail=should_fail),  # type: ignore[arg-type]
        )

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_location_service] = override_service
    return TestClient(app)


def test_health_endpoint(tmp_path):
    client = _create_test_client(tmp_path)
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"
    app.dependency_overrides.clear()


def test_suggestions_include_pune_landmarks(tmp_path):
    client = _create_test_client(tmp_path)
    resp = client.get("/api/v1/locations/suggestions?q=COEP")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["results"]) >= 1
    assert "COEP" in data["results"][0]["name"]
    app.dependency_overrides.clear()


def test_search_and_reverse_locations(tmp_path):
    client = _create_test_client(tmp_path)
    search_resp = client.get("/api/v1/locations/search?q=Hinjewadi")
    assert search_resp.status_code == 200
    assert len(search_resp.json()["results"]) >= 1

    rev_resp = client.get("/api/v1/locations/reverse?lat=18.5167&lon=73.8412")
    assert rev_resp.status_code == 200
    assert rev_resp.json()["result"]["name"] == "Deccan Gymkhana"
    app.dependency_overrides.clear()


def test_search_falls_back_to_presets_on_provider_error(tmp_path):
    client = _create_test_client(tmp_path, should_fail=True)
    resp = client.get("/api/v1/locations/search?q=Swargate")
    assert resp.status_code == 200
    assert resp.json()["provider"] == "pune_presets"
    assert resp.json()["results"][0]["name"] == "Swargate"
    app.dependency_overrides.clear()


def test_reverse_returns_503_on_provider_error(tmp_path):
    client = _create_test_client(tmp_path, should_fail=True)
    resp = client.get("/api/v1/locations/reverse?lat=18.52&lon=73.85")
    assert resp.status_code == 503
    app.dependency_overrides.clear()


def test_saved_locations_sqlite_roundtrip(tmp_path):
    client = _create_test_client(tmp_path)
    create_resp = client.post(
        "/api/v1/locations/saved",
        json={
            "name": "Home",
            "address": "Kothrud, Pune",
            "lat": 18.5074,
            "lon": 73.8077,
            "category": "home",
        },
    )
    assert create_resp.status_code == 201
    list_resp = client.get("/api/v1/locations/saved")
    assert list_resp.status_code == 200
    items = list_resp.json()
    assert len(items) == 1
    assert items[0]["name"] == "Home"
    app.dependency_overrides.clear()
