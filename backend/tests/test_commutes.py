from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api.v1.commutes import get_commute_service
from app.core.config import Settings
from app.db.database import Base, get_db
from app.main import app
from app.services.commute_service import CommuteService


def _create_client(tmp_path) -> TestClient:
    db_path = tmp_path / "test_commutes.db"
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

    # Use offline fallback (routing_adapter=None) for fast deterministic tests
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_commute_service] = lambda: CommuteService(
        settings=Settings(), routing_adapter=None
    )
    return TestClient(app)


def test_transport_modes_seeded_in_sqlite(tmp_path):
    client = _create_client(tmp_path)
    resp = client.get("/api/v1/transport/modes")
    assert resp.status_code == 200
    data = resp.json()
    codes = {m["code"] for m in data["modes"]}
    assert codes == {"WALK", "METRO", "BUS", "AUTO", "CAB", "BIKE_TAXI"}
    assert len(data["providers"]) >= 6
    app.dependency_overrides.clear()


def test_multimodal_commute_options_include_metro_and_bus(tmp_path):
    client = _create_client(tmp_path)
    resp = client.post(
        "/api/v1/commutes/options",
        json={
            "origin": {"lat": 18.5106, "lon": 73.8058, "label": "Vanaz, Kothrud"},
            "destination": {"lat": 18.5289, "lon": 73.8744, "label": "Pune Railway Station"},
            "departure_time": "09:00",
        },
    )
    assert resp.status_code == 200
    options = resp.json()["options"]
    titles = [o["title"] for o in options]
    assert any("Metro" in t for t in titles)
    assert any("Bus" in t for t in titles)
    assert any("Auto" in t for t in titles)
    assert any("Cab" in t for t in titles)
    for opt in options:
        assert opt["provenance"] in {"live", "scheduled", "estimated", "simulated"}
        assert len(opt["segments"]) >= 1
    app.dependency_overrides.clear()


def test_off_hours_excludes_metro_and_applies_night_auto_surcharge(tmp_path):
    client = _create_client(tmp_path)
    day_resp = client.post(
        "/api/v1/commutes/options",
        json={
            "origin": {"lat": 18.5106, "lon": 73.8058, "label": "Vanaz"},
            "destination": {"lat": 18.5289, "lon": 73.8744, "label": "Pune Station"},
            "departure_time": "14:00",
        },
    )
    night_resp = client.post(
        "/api/v1/commutes/options",
        json={
            "origin": {"lat": 18.5106, "lon": 73.8058, "label": "Vanaz"},
            "destination": {"lat": 18.5289, "lon": 73.8744, "label": "Pune Station"},
            "departure_time": "02:00",
        },
    )
    night_options = night_resp.json()["options"]
    assert all("METRO" not in o["modes"] for o in night_options)

    day_auto = next(o for o in day_resp.json()["options"] if o["option_id"] == "opt-auto-direct")
    night_auto = next(o for o in night_options if o["option_id"] == "opt-auto-direct")
    assert night_auto["total_fare_inr"] > day_auto["total_fare_inr"]
    app.dependency_overrides.clear()
