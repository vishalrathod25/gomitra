from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.db.database import Base, get_db
from app.main import app
from app.models.pmpml import PmpmlRoute, PmpmlRouteStop, PmpmlStop


def _create_seeded_client(tmp_path) -> TestClient:
    db_path = tmp_path / "test_pmpml.db"
    test_engine = create_engine(
        f"sqlite:///{db_path}", connect_args={"check_same_thread": False}
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    with TestingSessionLocal() as db:
        stops = [
            PmpmlStop(stop_id="S1", name="COEP Gate Stop", lat=18.5293, lon=73.8565),
            PmpmlStop(stop_id="S2", name="Shivajinagar Hub", lat=18.5308, lon=73.8475),
            PmpmlStop(stop_id="S3", name="Pune University Gate", lat=18.5524, lon=73.8258),
            PmpmlStop(stop_id="S4", name="Wakad Chowk", lat=18.5987, lon=73.7606),
        ]
        routes = [
            PmpmlRoute(route_id="R100", short_name="100", long_name="COEP ⇆ University"),
            PmpmlRoute(route_id="R205", short_name="205", long_name="COEP ⇆ Wakad"),
            PmpmlRoute(route_id="R300", short_name="300", long_name="University ⇆ Wakad"),
        ]
        route_stops = [
            # Route 100: S1 -> S2 -> S3
            PmpmlRouteStop(route_id="R100", direction_id=0, headsign="University", stop_id="S1", stop_sequence=1),
            PmpmlRouteStop(route_id="R100", direction_id=0, headsign="University", stop_id="S2", stop_sequence=2),
            PmpmlRouteStop(route_id="R100", direction_id=0, headsign="University", stop_id="S3", stop_sequence=3),
            # Route 205: S1 -> S3 -> S4 (connects S1 to S4 directly)
            PmpmlRouteStop(route_id="R205", direction_id=0, headsign="Wakad", stop_id="S1", stop_sequence=1),
            PmpmlRouteStop(route_id="R205", direction_id=0, headsign="Wakad", stop_id="S3", stop_sequence=2),
            PmpmlRouteStop(route_id="R205", direction_id=0, headsign="Wakad", stop_id="S4", stop_sequence=3),
            # Route 300: S3 -> S4 (enables 1-transfer S2 -> S3 -> S4)
            PmpmlRouteStop(route_id="R300", direction_id=0, headsign="Wakad", stop_id="S3", stop_sequence=1),
            PmpmlRouteStop(route_id="R300", direction_id=0, headsign="Wakad", stop_id="S4", stop_sequence=2),
        ]
        db.add_all(stops + routes + route_stops)
        db.commit()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    return TestClient(app)


def test_pmpml_stats_and_nearby_stops(tmp_path):
    client = _create_seeded_client(tmp_path)
    stats = client.get("/api/v1/pmpml/stats")
    assert stats.status_code == 200
    assert stats.json()["dataset_loaded"] is True
    assert stats.json()["stops"] == 4
    assert stats.json()["routes"] == 3

    nearby = client.get("/api/v1/pmpml/stops/nearby?lat=18.5294&lon=73.8564&radius_m=800")
    assert nearby.status_code == 200
    data = nearby.json()
    assert len(data["stops"]) >= 1
    first = data["stops"][0]
    assert first["stop"]["stop_id"] == "S1"
    bus_numbers = [b["bus_number"] for b in first["buses"]]
    assert "100" in bus_numbers
    assert "205" in bus_numbers
    app.dependency_overrides.clear()


def test_pmpml_direct_grouped_connections(tmp_path):
    client = _create_seeded_client(tmp_path)
    resp = client.post(
        "/api/v1/pmpml/connections",
        json={
            "origin": {"lat": 18.5293, "lon": 73.8565, "label": "COEP"},
            "destination": {"lat": 18.5524, "lon": 73.8258, "label": "University"},
            "max_walk_m": 600,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["grouped_direct_options"]) >= 1
    top_group = body["grouped_direct_options"][0]
    assert top_group["boarding_stop"]["stop_id"] == "S1"
    assert top_group["dropoff_stop"]["stop_id"] == "S3"
    assert "100" in top_group["bus_numbers"]
    assert "205" in top_group["bus_numbers"]
    assert len(top_group["geometry"]["coordinates"]) >= 2
    app.dependency_overrides.clear()


def test_pmpml_one_transfer_connection(tmp_path):
    client = _create_seeded_client(tmp_path)
    resp = client.post(
        "/api/v1/pmpml/connections",
        json={
            "origin": {"lat": 18.5308, "lon": 73.8475, "label": "Shivajinagar"},
            "destination": {"lat": 18.5987, "lon": 73.7606, "label": "Wakad"},
            "max_walk_m": 400,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["direct_connections"]) == 0
    assert len(body["transfer_connections"]) >= 1
    tr = body["transfer_connections"][0]
    assert tr["transfer_stop"]["stop_id"] == "S3"
    assert tr["first_leg_buses"] == ["100"]
    assert tr["second_leg_buses"][0] in {"205", "300"}
    app.dependency_overrides.clear()
