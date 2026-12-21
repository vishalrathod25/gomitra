from fastapi.testclient import TestClient

from app.api.v1.commutes import get_commute_service
from app.core.config import Settings
from app.main import app
from app.schemas.commute import CommuteOption, CommuteSegment
from app.schemas.recommendation import CommutePreferences
from app.schemas.route import RouteGeometry
from app.services.commute_service import CommuteService
from app.services.preference_filter import filter_commute_options
from app.services.ranking_service import rank_commute_options


def _sample_option(
    option_id: str,
    title: str,
    modes: list[str],
    duration: int,
    fare: int,
    walk_m: int,
    transfers: int,
) -> CommuteOption:
    geom = RouteGeometry(type="LineString", coordinates=[[73.80, 18.51], [73.87, 18.52]])
    return CommuteOption(
        option_id=option_id,
        title=title,
        modes=modes,  # type: ignore[arg-type]
        total_duration_min=duration,
        total_fare_inr=fare,
        total_walk_meters=walk_m,
        transfers=transfers,
        provenance="estimated",
        segments=[
            CommuteSegment(
                segment_id=f"seg-{option_id}",
                mode=modes[0],  # type: ignore[arg-type]
                from_label="A",
                to_label="B",
                duration_min=duration,
                distance_km=5.0,
                fare_inr=fare,
                provenance="estimated",
                geometry=geom,
            )
        ],
    )


def test_ranking_changes_between_fastest_and_cheapest():
    fast_expensive = _sample_option("opt-cab", "Direct Cab", ["CAB"], 20, 280, 0, 0)
    slow_cheap = _sample_option("opt-bus", "Walk + Bus", ["WALK", "BUS"], 35, 15, 300, 0)
    balanced_metro = _sample_option("opt-metro", "Auto + Metro", ["AUTO", "METRO"], 24, 120, 200, 0)

    candidates = [fast_expensive, slow_cheap, balanced_metro]

    fastest_ranked = rank_commute_options(candidates, CommutePreferences(priority="fastest"))
    balanced_ranked = rank_commute_options(candidates, CommutePreferences(priority="balanced"))
    cheapest_ranked = rank_commute_options(candidates, CommutePreferences(priority="cheapest"))

    assert fastest_ranked[0].option.option_id == "opt-cab"
    assert "BEST_OVERALL" in fastest_ranked[0].badges
    assert "FASTEST" in fastest_ranked[0].badges
    assert "fastest" in fastest_ranked[0].explanation.lower()

    assert balanced_ranked[0].option.option_id == "opt-metro"

    assert cheapest_ranked[0].option.option_id == "opt-bus"
    assert "BEST_OVERALL" in cheapest_ranked[0].badges
    assert "CHEAPEST" in cheapest_ranked[0].badges


def test_filter_handles_budget_walk_transfers_and_modes():
    cab = _sample_option("opt-cab", "Cab", ["CAB"], 20, 280, 0, 0)
    metro = _sample_option("opt-metro", "Walk + Metro", ["WALK", "METRO"], 30, 30, 900, 1)
    bus = _sample_option("opt-bus", "Walk + Bus", ["WALK", "BUS"], 45, 20, 400, 2)

    prefs = CommutePreferences(
        max_budget_inr=100,
        max_walk_meters=600,
        max_transfers=1,
        allowed_modes=["WALK", "METRO", "BUS", "CAB"],
    )
    eligible, filtered = filter_commute_options([cab, metro, bus], prefs)
    assert len(eligible) == 0
    assert len(filtered) == 3
    reasons = {f.option_id: f.reason for f in filtered}
    assert "max budget" in reasons["opt-cab"]
    assert "Walking distance" in reasons["opt-metro"]
    assert "transfers" in reasons["opt-bus"]


def test_missing_duration_is_rejected_explicitly():
    invalid = _sample_option("opt-bad", "Broken", ["AUTO"], 0, 50, 0, 0)
    eligible, filtered = filter_commute_options([invalid], CommutePreferences())
    assert eligible == []
    assert len(filtered) == 1
    assert "duration" in filtered[0].reason.lower()


def test_ranking_is_deterministic_and_handles_single_option():
    single = _sample_option("opt-auto", "Direct Auto", ["AUTO"], 25, 120, 0, 0)
    r1 = rank_commute_options([single], CommutePreferences(priority="balanced"))
    r2 = rank_commute_options([single], CommutePreferences(priority="balanced"))
    assert r1 == r2
    assert r1[0].score.total_score == 0.0
    assert "LEAST_WALKING" not in r1[0].badges
    assert "FEWEST_TRANSFERS" not in r1[0].badges


def test_recommend_endpoint_integration():
    app.dependency_overrides[get_commute_service] = lambda: CommuteService(
        settings=Settings(), routing_adapter=None
    )
    client = TestClient(app)
    resp = client.post(
        "/api/v1/commutes/recommend",
        json={
            "origin": {"lat": 18.5106, "lon": 73.8058, "label": "Vanaz"},
            "destination": {"lat": 18.5289, "lon": 73.8744, "label": "Pune Station"},
            "departure_time": "09:00",
            "preferences": {
                "priority": "cheapest",
                "max_budget_inr": 100,
                "max_walk_meters": 1500,
                "allowed_modes": ["WALK", "METRO", "BUS", "AUTO"],
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["priority"] == "cheapest"
    assert len(body["recommendations"]) >= 1
    assert body["recommendations"][0]["rank"] == 1
    assert "BEST_OVERALL" in body["recommendations"][0]["badges"]
    assert any(f["option_id"] == "opt-auto-direct" for f in body["filtered_out"])
    app.dependency_overrides.clear()
