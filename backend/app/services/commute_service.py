import math
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.adapters.routing import NoRouteFoundError, RoutingAdapter, RoutingProviderError
from app.core.config import Settings
from app.data.pune_transit import (
    PUNE_BUS_CORRIDORS,
    PUNE_METRO_STATIONS,
    BusCorridor,
    MetroStation,
)
from app.models.transport import TransportModeRecord, TransportProviderRecord
from app.schemas.commute import (
    CommuteOption,
    CommuteOptionsRequest,
    CommuteOptionsResponse,
    CommuteSegment,
    DataProvenance,
    TransportModeInfo,
    TransportModesResponse,
    TransportProviderInfo,
)
from app.schemas.route import RouteCoordinate, RouteGeometry

DEFAULT_MODES: tuple[dict, ...] = (
    {
        "code": "WALK",
        "display_name": "Walking",
        "category": "active",
        "default_provenance": "estimated",
        "enabled": True,
        "description": "Zero-cost walking legs for short trips and first/last-mile access.",
    },
    {
        "code": "METRO",
        "display_name": "Pune Metro",
        "category": "rail_transit",
        "default_provenance": "scheduled",
        "enabled": True,
        "description": "Purple, Aqua & Line 3 corridors converging at Civil Court Interchange (06:00–23:00).",
    },
    {
        "code": "BUS",
        "display_name": "PMPML Bus",
        "category": "bus_transit",
        "default_provenance": "estimated",
        "enabled": True,
        "description": "Curated high-frequency Pune bus corridors (demo dataset, 05:30–23:00).",
    },
    {
        "code": "AUTO",
        "display_name": "Auto-Rickshaw",
        "category": "paratransit",
        "default_provenance": "estimated",
        "enabled": True,
        "description": "Pune RTA metered auto estimate (₹30 first 1.5 km + ₹20/km, +25% 00:00–05:00).",
    },
    {
        "code": "CAB",
        "display_name": "Cab (Ola / Uber)",
        "category": "ride_hailing",
        "default_provenance": "simulated",
        "enabled": True,
        "description": "Simulated door-to-door cab estimate with peak-hour multiplier.",
    },
    {
        "code": "BIKE_TAXI",
        "display_name": "Bike Taxi (Rapido)",
        "category": "ride_hailing",
        "default_provenance": "simulated",
        "enabled": True,
        "description": "Simulated solo two-wheeler estimate for faster urban filtering.",
    },
)

DEFAULT_PROVIDERS: tuple[dict, ...] = (
    {
        "code": "osrm_osm",
        "name": "OSRM / OpenStreetMap",
        "mode_code": "WALK",
        "provenance": "estimated",
        "notes": "OpenStreetMap road and footpath routing geometry.",
    },
    {
        "code": "pune_metro_demo",
        "name": "Pune Metro (Maha Metro & PMRDA Demo)",
        "mode_code": "METRO",
        "provenance": "scheduled",
        "notes": "Station coordinates, operating hours, and slab fares curated from published info.",
    },
    {
        "code": "pmpml_demo",
        "name": "PMPML Curated Corridors (Demo)",
        "mode_code": "BUS",
        "provenance": "estimated",
        "notes": "Demonstration corridors; no official open GTFS feed available.",
    },
    {
        "code": "pune_rta_meter",
        "name": "Pune RTA Auto Tariff Model",
        "mode_code": "AUTO",
        "provenance": "estimated",
        "notes": "Rule-based fare from Pune RTA meter slabs.",
    },
    {
        "code": "simulated_cab",
        "name": "Simulated Ride-Hailing Model",
        "mode_code": "CAB",
        "provenance": "simulated",
        "notes": "Simulated fare range; not a live Ola/Uber API quote.",
    },
    {
        "code": "simulated_bike",
        "name": "Simulated Bike-Taxi Model",
        "mode_code": "BIKE_TAXI",
        "provenance": "simulated",
        "notes": "Simulated fare estimate; not a live Rapido API quote.",
    },
)


def seed_transport_metadata(db: Session) -> None:
    """Idempotently seed transport modes and providers into SQLite."""
    existing_modes = {
        m.code for m in db.scalars(select(TransportModeRecord)).all()
    }
    for item in DEFAULT_MODES:
        if item["code"] not in existing_modes:
            db.add(TransportModeRecord(**item))

    existing_providers = {
        p.code for p in db.scalars(select(TransportProviderRecord)).all()
    }
    for item in DEFAULT_PROVIDERS:
        if item["code"] not in existing_providers:
            db.add(TransportProviderRecord(**item))

    db.commit()


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def parse_minutes(hhmm: str) -> int:
    hh, mm = hhmm.split(":")
    return int(hh) * 60 + int(mm)


def is_peak_hour(minutes_of_day: int) -> bool:
    return (8 * 60 + 30 <= minutes_of_day <= 11 * 60) or (
        17 * 60 + 30 <= minutes_of_day <= 20 * 60 + 30
    )


def is_night_auto_hour(minutes_of_day: int) -> bool:
    return 0 <= minutes_of_day < 5 * 60


def estimate_auto_fare(distance_km: float, minutes_of_day: int) -> int:
    base = 30.0 if distance_km <= 1.5 else 30.0 + (distance_km - 1.5) * 20.0
    if is_night_auto_hour(minutes_of_day):
        base *= 1.25
    return max(30, round(base))


def estimate_cab_fare(distance_km: float, duration_min: int, minutes_of_day: int) -> int:
    fare = 45.0 + distance_km * 17.0 + duration_min * 1.5
    if is_peak_hour(minutes_of_day):
        fare *= 1.25
    return max(60, round(fare))


def estimate_bike_fare(distance_km: float, minutes_of_day: int) -> int:
    fare = 20.0 + distance_km * 9.0
    if is_peak_hour(minutes_of_day):
        fare *= 1.15
    return max(25, round(fare))


def estimate_metro_fare(distance_km: float, uses_pink_line: bool) -> int:
    if uses_pink_line:
        if distance_km <= 2:
            return 12
        if distance_km <= 5:
            return 22
        if distance_km <= 10:
            return 35
        if distance_km <= 16:
            return 48
        return 62
    if distance_km <= 2:
        return 10
    if distance_km <= 4:
        return 15
    if distance_km <= 7:
        return 20
    if distance_km <= 11:
        return 25
    if distance_km <= 15:
        return 30
    return 35


def estimate_bus_fare(distance_km: float) -> int:
    if distance_km <= 3:
        return 10
    if distance_km <= 7:
        return 15
    if distance_km <= 12:
        return 20
    if distance_km <= 18:
        return 25
    return 30


def line_geometry(a: tuple[float, float], b: tuple[float, float]) -> RouteGeometry:
    """Create GeoJSON LineString from (lat, lon) pairs."""
    return RouteGeometry(type="LineString", coordinates=[[a[1], a[0]], [b[1], b[0]]])


class CommuteService:
    """Generates single-mode and multimodal commute options for Pune."""

    def __init__(
        self,
        settings: Settings,
        routing_adapter: RoutingAdapter | None = None,
    ) -> None:
        self.settings = settings
        self.routing_adapter = routing_adapter

    def get_transport_modes(self, db: Session) -> TransportModesResponse:
        seed_transport_metadata(db)
        modes = [
            TransportModeInfo(
                code=m.code,  # type: ignore[arg-type]
                display_name=m.display_name,
                category=m.category,
                default_provenance=m.default_provenance,  # type: ignore[arg-type]
                enabled=m.enabled,
                description=m.description,
            )
            for m in db.scalars(select(TransportModeRecord)).all()
        ]
        providers = [
            TransportProviderInfo(
                code=p.code,
                name=p.name,
                mode_code=p.mode_code,  # type: ignore[arg-type]
                provenance=p.provenance,  # type: ignore[arg-type]
                notes=p.notes,
            )
            for p in db.scalars(select(TransportProviderRecord)).all()
        ]
        return TransportModesResponse(modes=modes, providers=providers)

    async def generate_options(
        self, payload: CommuteOptionsRequest
    ) -> CommuteOptionsResponse:
        origin = payload.origin
        dest = payload.destination
        minutes = parse_minutes(payload.departure_time)
        peak = is_peak_hour(minutes)

        origin_label = origin.label or "Origin"
        dest_label = dest.label or "Destination"

        # Try fetching genuine road distance/geometry once for direct road legs;
        # fall back gracefully to road-factor haversine if offline/throttled.
        direct_road_km, direct_road_min, direct_road_geom = await self._road_leg_metrics(
            origin, dest, peak_factor=1.25 if peak else 1.0
        )

        options: list[CommuteOption] = []

        # 1. Direct Walk (only when practical <= 3.0 km)
        if direct_road_km <= 3.0:
            walk_min = max(3, round(direct_road_km / 4.8 * 60))
            options.append(
                CommuteOption(
                    option_id="opt-walk-direct",
                    title="Direct Walking",
                    modes=["WALK"],
                    total_duration_min=walk_min,
                    total_fare_inr=0,
                    total_walk_meters=round(direct_road_km * 1000),
                    transfers=0,
                    provenance="estimated",
                    segments=[
                        CommuteSegment(
                            segment_id="seg-walk-direct",
                            mode="WALK",
                            from_label=origin_label,
                            to_label=dest_label,
                            duration_min=walk_min,
                            distance_km=round(direct_road_km, 2),
                            fare_inr=0,
                            provenance="estimated",
                            geometry=direct_road_geom,
                            notes="Estimated at ~4.8 km/h walking speed",
                        )
                    ],
                )
            )

        # 2. Direct Auto-Rickshaw
        auto_fare = estimate_auto_fare(direct_road_km, minutes)
        auto_min = max(5, round(direct_road_min * 1.05))
        options.append(
            CommuteOption(
                option_id="opt-auto-direct",
                title="Direct Auto-Rickshaw",
                modes=["AUTO"],
                total_duration_min=auto_min,
                total_fare_inr=auto_fare,
                total_walk_meters=0,
                transfers=0,
                provenance="estimated",
                segments=[
                    CommuteSegment(
                        segment_id="seg-auto-direct",
                        mode="AUTO",
                        from_label=origin_label,
                        to_label=dest_label,
                        duration_min=auto_min,
                        distance_km=round(direct_road_km, 2),
                        fare_inr=auto_fare,
                        provenance="estimated",
                        geometry=direct_road_geom,
                        notes="Pune RTA meter estimate",
                    )
                ],
            )
        )

        # 3. Direct Cab (Simulated)
        cab_fare = estimate_cab_fare(direct_road_km, direct_road_min, minutes)
        options.append(
            CommuteOption(
                option_id="opt-cab-direct",
                title="Direct Cab (Ola / Uber)",
                modes=["CAB"],
                total_duration_min=direct_road_min,
                total_fare_inr=cab_fare,
                total_walk_meters=0,
                transfers=0,
                provenance="simulated",
                segments=[
                    CommuteSegment(
                        segment_id="seg-cab-direct",
                        mode="CAB",
                        from_label=origin_label,
                        to_label=dest_label,
                        duration_min=direct_road_min,
                        distance_km=round(direct_road_km, 2),
                        fare_inr=cab_fare,
                        provenance="simulated",
                        geometry=direct_road_geom,
                        notes="Simulated ride-hailing estimate (not a live quote)",
                    )
                ],
            )
        )

        # 4. Direct Bike Taxi (Simulated)
        bike_min = max(4, round(direct_road_min * 0.82))
        bike_fare = estimate_bike_fare(direct_road_km, minutes)
        options.append(
            CommuteOption(
                option_id="opt-bike-direct",
                title="Direct Bike Taxi (Rapido)",
                modes=["BIKE_TAXI"],
                total_duration_min=bike_min,
                total_fare_inr=bike_fare,
                total_walk_meters=0,
                transfers=0,
                provenance="simulated",
                segments=[
                    CommuteSegment(
                        segment_id="seg-bike-direct",
                        mode="BIKE_TAXI",
                        from_label=origin_label,
                        to_label=dest_label,
                        duration_min=bike_min,
                        distance_km=round(direct_road_km, 2),
                        fare_inr=bike_fare,
                        provenance="simulated",
                        geometry=direct_road_geom,
                        notes="Simulated bike-taxi estimate",
                    )
                ],
            )
        )

        # 5. Walk + Auto (short walk to main road + auto when trip > 2.5 km)
        if direct_road_km > 2.5:
            walk_km = 0.35
            auto_km = max(1.0, direct_road_km - walk_km)
            walk_seg_min = 4
            auto_seg_min = max(5, round(auto_min * (auto_km / max(direct_road_km, 0.1))))
            walk_auto_fare = estimate_auto_fare(auto_km, minutes)
            mid_lat = origin.lat + (dest.lat - origin.lat) * 0.08
            mid_lon = origin.lon + (dest.lon - origin.lon) * 0.08
            options.append(
                CommuteOption(
                    option_id="opt-walk-auto",
                    title="Walk + Auto-Rickshaw",
                    modes=["WALK", "AUTO"],
                    total_duration_min=walk_seg_min + auto_seg_min,
                    total_fare_inr=walk_auto_fare,
                    total_walk_meters=round(walk_km * 1000),
                    transfers=1,
                    provenance="estimated",
                    segments=[
                        CommuteSegment(
                            segment_id="seg-wa-1",
                            mode="WALK",
                            from_label=origin_label,
                            to_label="Nearest Main Road / Auto Stand",
                            duration_min=walk_seg_min,
                            distance_km=walk_km,
                            fare_inr=0,
                            provenance="estimated",
                            geometry=line_geometry((origin.lat, origin.lon), (mid_lat, mid_lon)),
                        ),
                        CommuteSegment(
                            segment_id="seg-wa-2",
                            mode="AUTO",
                            from_label="Main Road / Auto Stand",
                            to_label=dest_label,
                            duration_min=auto_seg_min,
                            distance_km=round(auto_km, 2),
                            fare_inr=walk_auto_fare,
                            provenance="estimated",
                            geometry=line_geometry((mid_lat, mid_lon), (dest.lat, dest.lon)),
                            notes="Pune RTA meter estimate",
                        ),
                    ],
                )
            )

        # 6. Metro options (06:00–23:00)
        metro_open = 6 * 60 <= minutes <= 23 * 60
        if metro_open:
            metro_opts = self._build_metro_options(origin, dest, origin_label, dest_label, minutes, peak)
            options.extend(metro_opts)

        # 7. Bus options (05:30–23:00)
        bus_open = (5 * 60 + 30) <= minutes <= 23 * 60
        if bus_open:
            bus_opt = self._build_bus_option(origin, dest, origin_label, dest_label, peak)
            if bus_opt:
                options.append(bus_opt)

        # 8. Metro + Bus combination (if both Metro & Bus are open)
        if metro_open and bus_open:
            combo = self._build_metro_bus_option(origin, dest, origin_label, dest_label, peak)
            if combo:
                options.append(combo)

        return CommuteOptionsResponse(
            origin=origin,
            destination=dest,
            departure_time=payload.departure_time,
            options=options,
        )

    async def _road_leg_metrics(
        self,
        origin: RouteCoordinate,
        dest: RouteCoordinate,
        peak_factor: float = 1.0,
    ) -> tuple[float, int, RouteGeometry]:
        if self.routing_adapter is not None:
            try:
                routes = await self.routing_adapter.get_routes(origin, dest, "driving")
                if routes:
                    r = routes[0]
                    dist_km = max(0.2, r.distance_m / 1000.0)
                    dur_min = max(3, round((r.duration_s / 60.0) * peak_factor))
                    return dist_km, dur_min, r.geometry
            except (RoutingProviderError, NoRouteFoundError):
                pass

        straight_km = haversine_km(origin.lat, origin.lon, dest.lat, dest.lon)
        road_km = max(0.2, straight_km * 1.28)
        dur_min = max(4, round((road_km / 24.0) * 60 * peak_factor))
        return road_km, dur_min, line_geometry((origin.lat, origin.lon), (dest.lat, dest.lon))

    def _nearest_metro(self, lat: float, lon: float) -> tuple[MetroStation, float]:
        best = min(
            PUNE_METRO_STATIONS,
            key=lambda s: haversine_km(lat, lon, s.lat, s.lon),
        )
        return best, haversine_km(lat, lon, best.lat, best.lon) * 1.25

    def _build_metro_options(
        self,
        origin: RouteCoordinate,
        dest: RouteCoordinate,
        origin_label: str,
        dest_label: str,
        minutes: int,
        peak: bool,
    ) -> list[CommuteOption]:
        board, access_km = self._nearest_metro(origin.lat, origin.lon)
        alight, egress_km = self._nearest_metro(dest.lat, dest.lon)
        if board.id == alight.id or access_km > 6.0 or egress_km > 6.0:
            return []

        metro_dist_km = max(1.2, haversine_km(board.lat, board.lon, alight.lat, alight.lon) * 1.15)
        interchange = board.line != alight.line
        wait_min = 3 if peak else 5
        transfer_buffer = 4 if interchange else 0
        metro_min = max(6, round((metro_dist_km / 34.0) * 60) + wait_min + transfer_buffer)
        uses_pink = board.line == "PINK" or alight.line == "PINK"
        metro_fare = estimate_metro_fare(metro_dist_km, uses_pink)

        results: list[CommuteOption] = []

        # Walk + Metro (when access & egress walking <= 1.6 km each)
        if access_km <= 1.6 and egress_km <= 1.6:
            w1_min = max(2, round(access_km / 4.8 * 60))
            w2_min = max(2, round(egress_km / 4.8 * 60))
            results.append(
                CommuteOption(
                    option_id="opt-walk-metro",
                    title="Walk + Pune Metro",
                    modes=["WALK", "METRO"],
                    total_duration_min=w1_min + metro_min + w2_min,
                    total_fare_inr=metro_fare,
                    total_walk_meters=round((access_km + egress_km) * 1000),
                    transfers=1 if interchange else 0,
                    provenance="estimated",
                    segments=[
                        CommuteSegment(
                            segment_id="seg-wm-1",
                            mode="WALK",
                            from_label=origin_label,
                            to_label=board.name,
                            duration_min=w1_min,
                            distance_km=round(access_km, 2),
                            fare_inr=0,
                            provenance="estimated",
                            geometry=line_geometry((origin.lat, origin.lon), (board.lat, board.lon)),
                        ),
                        CommuteSegment(
                            segment_id="seg-wm-2",
                            mode="METRO",
                            from_label=board.name,
                            to_label=alight.name,
                            duration_min=metro_min,
                            distance_km=round(metro_dist_km, 2),
                            fare_inr=metro_fare,
                            provenance="scheduled",
                            geometry=self._metro_polyline(board, alight),
                            notes=(
                                f"Interchange at Civil Court ({board.line} → {alight.line})"
                                if interchange
                                else f"Direct on {board.line} Line"
                            ),
                        ),
                        CommuteSegment(
                            segment_id="seg-wm-3",
                            mode="WALK",
                            from_label=alight.name,
                            to_label=dest_label,
                            duration_min=w2_min,
                            distance_km=round(egress_km, 2),
                            fare_inr=0,
                            provenance="estimated",
                            geometry=line_geometry((alight.lat, alight.lon), (dest.lat, dest.lon)),
                        ),
                    ],
                )
            )

        # Auto + Metro (+ Walk or Auto egress)
        auto1_min = max(4, round(access_km / 22.0 * 60))
        auto1_fare = estimate_auto_fare(access_km, minutes)
        egress_as_auto = egress_km > 1.2
        egress_mode = "AUTO" if egress_as_auto else "WALK"
        egress_min = (
            max(4, round(egress_km / 22.0 * 60))
            if egress_as_auto
            else max(2, round(egress_km / 4.8 * 60))
        )
        egress_fare = estimate_auto_fare(egress_km, minutes) if egress_as_auto else 0
        walk_m = 0 if egress_as_auto else round(egress_km * 1000)
        modes_seq = ["AUTO", "METRO", "AUTO"] if egress_as_auto else ["AUTO", "METRO", "WALK"]

        results.append(
            CommuteOption(
                option_id="opt-auto-metro",
                title="Auto + Pune Metro" + (" + Auto" if egress_as_auto else " + Walk"),
                modes=modes_seq,  # type: ignore[arg-type]
                total_duration_min=auto1_min + metro_min + egress_min,
                total_fare_inr=auto1_fare + metro_fare + egress_fare,
                total_walk_meters=walk_m,
                transfers=1 + (1 if interchange else 0) + (1 if egress_as_auto else 0),
                provenance="estimated",
                segments=[
                    CommuteSegment(
                        segment_id="seg-am-1",
                        mode="AUTO",
                        from_label=origin_label,
                        to_label=board.name,
                        duration_min=auto1_min,
                        distance_km=round(access_km, 2),
                        fare_inr=auto1_fare,
                        provenance="estimated",
                        geometry=line_geometry((origin.lat, origin.lon), (board.lat, board.lon)),
                    ),
                    CommuteSegment(
                        segment_id="seg-am-2",
                        mode="METRO",
                        from_label=board.name,
                        to_label=alight.name,
                        duration_min=metro_min,
                        distance_km=round(metro_dist_km, 2),
                        fare_inr=metro_fare,
                        provenance="scheduled",
                        geometry=self._metro_polyline(board, alight),
                    ),
                    CommuteSegment(
                        segment_id="seg-am-3",
                        mode=egress_mode,  # type: ignore[arg-type]
                        from_label=alight.name,
                        to_label=dest_label,
                        duration_min=egress_min,
                        distance_km=round(egress_km, 2),
                        fare_inr=egress_fare,
                        provenance="estimated",
                        geometry=line_geometry((alight.lat, alight.lon), (dest.lat, dest.lon)),
                    ),
                ],
            )
        )

        return results

    @staticmethod
    def _metro_polyline(board: MetroStation, alight: MetroStation) -> RouteGeometry:
        if board.line == alight.line:
            return line_geometry((board.lat, board.lon), (alight.lat, alight.lon))
        # Route via Civil Court Interchange
        return RouteGeometry(
            type="LineString",
            coordinates=[
                [board.lon, board.lat],
                [73.8548, 18.5245],
                [alight.lon, alight.lat],
            ],
        )

    def _build_bus_option(
        self,
        origin: RouteCoordinate,
        dest: RouteCoordinate,
        origin_label: str,
        dest_label: str,
        peak: bool,
    ) -> CommuteOption | None:
        best_match: tuple[BusCorridor, int, int, float] | None = None
        for corridor in PUNE_BUS_CORRIDORS:
            board_idx, board_km = self._nearest_stop(corridor, origin.lat, origin.lon)
            alight_idx, alight_km = self._nearest_stop(corridor, dest.lat, dest.lon)
            if board_idx == alight_idx:
                continue
            total_walk_km = board_km + alight_km
            if total_walk_km <= 3.2 and (
                best_match is None or total_walk_km < best_match[3]
            ):
                best_match = (corridor, board_idx, alight_idx, total_walk_km)

        if best_match is None:
            return None

        corridor, b_idx, a_idx, _ = best_match
        b_stop = corridor.stops[b_idx]
        a_stop = corridor.stops[a_idx]
        walk1_km = haversine_km(origin.lat, origin.lon, b_stop[1], b_stop[2]) * 1.25
        walk2_km = haversine_km(a_stop[1], a_stop[2], dest.lat, dest.lon) * 1.25
        bus_km = max(1.0, haversine_km(b_stop[1], b_stop[2], a_stop[1], a_stop[2]) * 1.28)

        walk1_min = max(2, round(walk1_km / 4.8 * 60))
        walk2_min = max(2, round(walk2_km / 4.8 * 60))
        speed = corridor.avg_speed_kmph * (0.78 if peak else 1.0)
        bus_min = max(8, round((bus_km / speed) * 60) + round(corridor.headway_min / 2))
        bus_fare = estimate_bus_fare(bus_km)

        lo, hi = min(b_idx, a_idx), max(b_idx, a_idx)
        slice_stops = corridor.stops[lo : hi + 1]
        if b_idx > a_idx:
            slice_stops = tuple(reversed(slice_stops))
        bus_geom = RouteGeometry(
            type="LineString",
            coordinates=[[s[2], s[1]] for s in slice_stops],
        )

        return CommuteOption(
            option_id="opt-walk-bus",
            title=f"Walk + PMPML Bus ({corridor.route_number})",
            modes=["WALK", "BUS"],
            total_duration_min=walk1_min + bus_min + walk2_min,
            total_fare_inr=bus_fare,
            total_walk_meters=round((walk1_km + walk2_km) * 1000),
            transfers=0,
            provenance="estimated",
            segments=[
                CommuteSegment(
                    segment_id="seg-wb-1",
                    mode="WALK",
                    from_label=origin_label,
                    to_label=b_stop[0],
                    duration_min=walk1_min,
                    distance_km=round(walk1_km, 2),
                    fare_inr=0,
                    provenance="estimated",
                    geometry=line_geometry((origin.lat, origin.lon), (b_stop[1], b_stop[2])),
                ),
                CommuteSegment(
                    segment_id="seg-wb-2",
                    mode="BUS",
                    from_label=b_stop[0],
                    to_label=a_stop[0],
                    duration_min=bus_min,
                    distance_km=round(bus_km, 2),
                    fare_inr=bus_fare,
                    provenance="estimated",
                    geometry=bus_geom,
                    notes=f"Demo corridor: {corridor.name}",
                ),
                CommuteSegment(
                    segment_id="seg-wb-3",
                    mode="WALK",
                    from_label=a_stop[0],
                    to_label=dest_label,
                    duration_min=walk2_min,
                    distance_km=round(walk2_km, 2),
                    fare_inr=0,
                    provenance="estimated",
                    geometry=line_geometry((a_stop[1], a_stop[2]), (dest.lat, dest.lon)),
                ),
            ],
        )

    def _build_metro_bus_option(
        self,
        origin: RouteCoordinate,
        dest: RouteCoordinate,
        origin_label: str,
        dest_label: str,
        peak: bool,
    ) -> CommuteOption | None:
        board_m, access_km = self._nearest_metro(origin.lat, origin.lon)
        if access_km > 1.8:
            return None

        # Find a bus corridor near destination whose stops also pass near a Metro station
        best_combo: tuple[MetroStation, BusCorridor, int, int, float] | None = None
        for corridor in PUNE_BUS_CORRIDORS:
            a_idx, egress_km = self._nearest_stop(corridor, dest.lat, dest.lon)
            if egress_km > 1.8:
                continue
            for idx, stop in enumerate(corridor.stops):
                if idx == a_idx:
                    continue
                for m_stn in PUNE_METRO_STATIONS:
                    if m_stn.id == board_m.id:
                        continue
                    hub_gap = haversine_km(m_stn.lat, m_stn.lon, stop[1], stop[2])
                    if hub_gap <= 0.6:
                        score_dist = egress_km + hub_gap
                        if best_combo is None or score_dist < best_combo[4]:
                            best_combo = (m_stn, corridor, idx, a_idx, score_dist)

        if best_combo is None:
            return None

        hub_m, corridor, b_bus_idx, a_bus_idx, _ = best_combo
        bus_board = corridor.stops[b_bus_idx]
        bus_alight = corridor.stops[a_bus_idx]

        w1_min = max(2, round(access_km / 4.8 * 60))
        metro_km = max(1.2, haversine_km(board_m.lat, board_m.lon, hub_m.lat, hub_m.lon) * 1.15)
        metro_min = max(6, round((metro_km / 34.0) * 60) + (3 if peak else 5))
        metro_fare = estimate_metro_fare(metro_km, board_m.line == "PINK" or hub_m.line == "PINK")

        bus_km = max(1.0, haversine_km(bus_board[1], bus_board[2], bus_alight[1], bus_alight[2]) * 1.28)
        bus_min = max(8, round((bus_km / (corridor.avg_speed_kmph * (0.78 if peak else 1.0))) * 60) + 6)
        bus_fare = estimate_bus_fare(bus_km)

        egress_km = haversine_km(bus_alight[1], bus_alight[2], dest.lat, dest.lon) * 1.25
        w2_min = max(2, round(egress_km / 4.8 * 60))

        return CommuteOption(
            option_id="opt-metro-bus",
            title=f"Metro + PMPML Bus ({corridor.route_number})",
            modes=["WALK", "METRO", "BUS"],
            total_duration_min=w1_min + metro_min + 4 + bus_min + w2_min,
            total_fare_inr=metro_fare + bus_fare,
            total_walk_meters=round((access_km + egress_km + 0.25) * 1000),
            transfers=1,
            provenance="estimated",
            segments=[
                CommuteSegment(
                    segment_id="seg-mb-1",
                    mode="WALK",
                    from_label=origin_label,
                    to_label=board_m.name,
                    duration_min=w1_min,
                    distance_km=round(access_km, 2),
                    fare_inr=0,
                    provenance="estimated",
                    geometry=line_geometry((origin.lat, origin.lon), (board_m.lat, board_m.lon)),
                ),
                CommuteSegment(
                    segment_id="seg-mb-2",
                    mode="METRO",
                    from_label=board_m.name,
                    to_label=hub_m.name,
                    duration_min=metro_min,
                    distance_km=round(metro_km, 2),
                    fare_inr=metro_fare,
                    provenance="scheduled",
                    geometry=self._metro_polyline(board_m, hub_m),
                ),
                CommuteSegment(
                    segment_id="seg-mb-3",
                    mode="BUS",
                    from_label=bus_board[0],
                    to_label=bus_alight[0],
                    duration_min=bus_min,
                    distance_km=round(bus_km, 2),
                    fare_inr=bus_fare,
                    provenance="estimated",
                    geometry=line_geometry((bus_board[1], bus_board[2]), (bus_alight[1], bus_alight[2])),
                    notes=f"Transfer from {hub_m.name} (+4 min buffer)",
                ),
                CommuteSegment(
                    segment_id="seg-mb-4",
                    mode="WALK",
                    from_label=bus_alight[0],
                    to_label=dest_label,
                    duration_min=w2_min,
                    distance_km=round(egress_km, 2),
                    fare_inr=0,
                    provenance="estimated",
                    geometry=line_geometry((bus_alight[1], bus_alight[2]), (dest.lat, dest.lon)),
                ),
            ],
        )

    @staticmethod
    def _nearest_stop(corridor: BusCorridor, lat: float, lon: float) -> tuple[int, float]:
        best_idx = 0
        best_km = float("inf")
        for idx, (_, s_lat, s_lon) in enumerate(corridor.stops):
            dist = haversine_km(lat, lon, s_lat, s_lon) * 1.25
            if dist < best_km:
                best_km = dist
                best_idx = idx
        return best_idx, best_km
