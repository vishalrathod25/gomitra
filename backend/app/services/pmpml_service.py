from collections import defaultdict
import math
import re

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.pmpml import PmpmlRoute, PmpmlRouteStop, PmpmlStop
from app.schemas.pmpml import (
    NearbyPmpmlStop,
    NearbyPmpmlStopsResponse,
    PmpmlBusBadge,
    PmpmlConnectionsRequest,
    PmpmlConnectionsResponse,
    PmpmlDirectConnection,
    PmpmlGroupedStandOption,
    PmpmlStatsResponse,
    PmpmlStopInfo,
    PmpmlTransferConnection,
)
from app.schemas.route import RouteGeometry

SOURCE_NOTE = (
    "Static community PMPML GTFS snapshot (croyla/pmpml-gtfs / Apli-PMPML). "
    "Time-independent stop & route numbers; not live GPS."
)


def _haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _walk_distance_m(lat1: float, lon1: float, lat2: float, lon2: float) -> int:
    return round(_haversine_m(lat1, lon1, lat2, lon2) * 1.25)


def _walk_time_min(walk_m: int) -> int:
    return max(1, round((walk_m / 1000.0) / 4.8 * 60))


def _estimate_bus_fare(distance_km: float) -> int:
    if distance_km <= 3:
        return 10
    if distance_km <= 7:
        return 15
    if distance_km <= 12:
        return 20
    if distance_km <= 18:
        return 25
    return 30


def _bus_sort_key(bus_number: str) -> tuple[int, int, str]:
    match = re.match(r"^(\d+)(.*)$", bus_number.strip())
    if match:
        return (0, int(match.group(1)), match.group(2))
    return (1, 0, bus_number.strip())


def _stop_to_schema(s: PmpmlStop) -> PmpmlStopInfo:
    return PmpmlStopInfo(stop_id=s.stop_id, name=s.name, lat=s.lat, lon=s.lon)


def get_pmpml_stats(db: Session) -> PmpmlStatsResponse:
    stops = db.scalar(select(func.count()).select_from(PmpmlStop)) or 0
    routes = db.scalar(select(func.count()).select_from(PmpmlRoute)) or 0
    route_stops = db.scalar(select(func.count()).select_from(PmpmlRouteStop)) or 0
    return PmpmlStatsResponse(
        stops=stops,
        routes=routes,
        route_stops=route_stops,
        dataset_loaded=stops > 0 and routes > 0,
        source_note=SOURCE_NOTE,
    )


def _find_candidate_stops(
    db: Session,
    lat: float,
    lon: float,
    radius_m: int,
    limit: int,
) -> list[tuple[PmpmlStop, int]]:
    # Fast bounding box pre-filter in SQLite before haversine
    delta_lat = (radius_m / 111000.0) * 1.15
    cos_lat = max(0.2, math.cos(math.radians(lat)))
    delta_lon = (radius_m / (111000.0 * cos_lat)) * 1.15

    stmt = select(PmpmlStop).where(
        PmpmlStop.lat.between(lat - delta_lat, lat + delta_lat),
        PmpmlStop.lon.between(lon - delta_lon, lon + delta_lon),
    )
    candidates = list(db.scalars(stmt).all())
    scored: list[tuple[PmpmlStop, int]] = []
    for stop in candidates:
        walk_m = _walk_distance_m(lat, lon, stop.lat, stop.lon)
        if walk_m <= radius_m:
            scored.append((stop, walk_m))

    scored.sort(key=lambda item: item[1])
    return scored[:limit]


def _load_buses_for_stops(
    db: Session, stop_ids: list[str]
) -> dict[str, list[PmpmlBusBadge]]:
    if not stop_ids:
        return {}

    stmt = (
        select(
            PmpmlRouteStop.stop_id,
            PmpmlRouteStop.direction_id,
            PmpmlRouteStop.headsign,
            PmpmlRoute.route_id,
            PmpmlRoute.short_name,
            PmpmlRoute.long_name,
        )
        .join(PmpmlRoute, PmpmlRoute.route_id == PmpmlRouteStop.route_id)
        .where(PmpmlRouteStop.stop_id.in_(stop_ids))
    )
    rows = db.execute(stmt).all()

    by_stop: dict[str, dict[str, PmpmlBusBadge]] = defaultdict(dict)
    for stop_id, direction_id, headsign, route_id, short_name, long_name in rows:
        # One badge per bus number per stop (prefer showing the route cleanly)
        if short_name not in by_stop[stop_id]:
            by_stop[stop_id][short_name] = PmpmlBusBadge(
                route_id=route_id,
                bus_number=short_name,
                route_name=long_name,
                headsign=headsign,
                direction_id=direction_id,
            )

    result: dict[str, list[PmpmlBusBadge]] = {}
    for sid, badge_map in by_stop.items():
        result[sid] = sorted(
            badge_map.values(), key=lambda b: _bus_sort_key(b.bus_number)
        )
    return result


def get_nearby_stops(
    db: Session,
    lat: float,
    lon: float,
    radius_m: int = 1000,
    limit: int = 6,
) -> NearbyPmpmlStopsResponse:
    scored = _find_candidate_stops(db, lat, lon, radius_m=radius_m, limit=limit)
    if not scored and radius_m < 2500:
        scored = _find_candidate_stops(db, lat, lon, radius_m=2500, limit=limit)

    buses_map = _load_buses_for_stops(db, [s.stop_id for s, _ in scored])
    stops = [
        NearbyPmpmlStop(
            stop=_stop_to_schema(stop),
            walk_distance_m=walk_m,
            walk_time_min=_walk_time_min(walk_m),
            bus_count=len(buses_map.get(stop.stop_id, [])),
            buses=buses_map.get(stop.stop_id, []),
        )
        for stop, walk_m in scored
    ]
    return NearbyPmpmlStopsResponse(
        lat=lat,
        lon=lon,
        radius_m=radius_m,
        source_note=SOURCE_NOTE,
        stops=stops,
    )


def find_pmpml_connections(
    db: Session, payload: PmpmlConnectionsRequest
) -> PmpmlConnectionsResponse:
    origin = payload.origin
    dest = payload.destination
    max_walk = payload.max_walk_m

    board_candidates = _find_candidate_stops(
        db, origin.lat, origin.lon, radius_m=max_walk, limit=18
    )
    if not board_candidates:
        board_candidates = _find_candidate_stops(
            db, origin.lat, origin.lon, radius_m=2500, limit=10
        )

    drop_candidates = _find_candidate_stops(
        db, dest.lat, dest.lon, radius_m=max_walk, limit=18
    )
    if not drop_candidates:
        drop_candidates = _find_candidate_stops(
            db, dest.lat, dest.lon, radius_m=2500, limit=10
        )

    board_map = {s.stop_id: (s, wm) for s, wm in board_candidates}
    drop_map = {s.stop_id: (s, wm) for s, wm in drop_candidates}

    board_ids = list(board_map.keys())
    drop_ids = list(drop_map.keys())

    # Nearest stands summary (top 4 each)
    top_board_stops = board_candidates[:4]
    top_drop_stops = drop_candidates[:4]
    buses_map = _load_buses_for_stops(
        db, list({s.stop_id for s, _ in [*top_board_stops, *top_drop_stops]})
    )

    nearest_boarding = [
        NearbyPmpmlStop(
            stop=_stop_to_schema(s),
            walk_distance_m=wm,
            walk_time_min=_walk_time_min(wm),
            bus_count=len(buses_map.get(s.stop_id, [])),
            buses=buses_map.get(s.stop_id, []),
        )
        for s, wm in top_board_stops
    ]
    nearest_dropoff = [
        NearbyPmpmlStop(
            stop=_stop_to_schema(s),
            walk_distance_m=wm,
            walk_time_min=_walk_time_min(wm),
            bus_count=len(buses_map.get(s.stop_id, [])),
            buses=buses_map.get(s.stop_id, []),
        )
        for s, wm in top_drop_stops
    ]

    if not board_ids or not drop_ids:
        return PmpmlConnectionsResponse(
            origin=origin,
            destination=dest,
            source_note=SOURCE_NOTE,
            nearest_boarding_stops=nearest_boarding,
            nearest_dropoff_stops=nearest_dropoff,
            grouped_direct_options=[],
            direct_connections=[],
            transfer_connections=[],
        )

    # Fetch route-stop entries at boarding & drop-off stops
    rs_board_rows = db.execute(
        select(
            PmpmlRouteStop.route_id,
            PmpmlRouteStop.direction_id,
            PmpmlRouteStop.headsign,
            PmpmlRouteStop.stop_id,
            PmpmlRouteStop.stop_sequence,
            PmpmlRoute.short_name,
            PmpmlRoute.long_name,
        )
        .join(PmpmlRoute, PmpmlRoute.route_id == PmpmlRouteStop.route_id)
        .where(PmpmlRouteStop.stop_id.in_(board_ids))
    ).all()

    rs_drop_rows = db.execute(
        select(
            PmpmlRouteStop.route_id,
            PmpmlRouteStop.direction_id,
            PmpmlRouteStop.stop_id,
            PmpmlRouteStop.stop_sequence,
        ).where(PmpmlRouteStop.stop_id.in_(drop_ids))
    ).all()

    drops_by_route_dir: dict[tuple[str, int], list[tuple[str, int]]] = defaultdict(list)
    for rid, did, sid, seq in rs_drop_rows:
        drops_by_route_dir[(rid, did)].append((sid, seq))

    # Best direct match per route_id (shortest total walk, then fewest stops)
    best_per_route: dict[str, tuple[int, int, PmpmlDirectConnection]] = {}
    for rid, did, headsign, b_sid, b_seq, short_name, long_name in rs_board_rows:
        b_stop, b_walk = board_map[b_sid]
        for d_sid, d_seq in drops_by_route_dir.get((rid, did), ()):
            if b_seq >= d_seq:
                continue
            d_stop, d_walk = drop_map[d_sid]
            total_walk = b_walk + d_walk
            stop_count = d_seq - b_seq
            prev = best_per_route.get(rid)
            if prev is not None and (total_walk, stop_count) >= (prev[0], prev[1]):
                continue

            bus_km = max(0.5, (_haversine_m(b_stop.lat, b_stop.lon, d_stop.lat, d_stop.lon) / 1000.0) * 1.28)
            bus_min = max(5, round((bus_km / 18.0) * 60))
            fare = _estimate_bus_fare(bus_km)

            conn = PmpmlDirectConnection(
                bus_number=short_name,
                route_id=rid,
                route_name=long_name,
                headsign=headsign,
                boarding_stop=_stop_to_schema(b_stop),
                dropoff_stop=_stop_to_schema(d_stop),
                walk_to_board_m=b_walk,
                walk_to_board_min=_walk_time_min(b_walk),
                walk_from_dropoff_m=d_walk,
                walk_from_dropoff_min=_walk_time_min(d_walk),
                total_walk_m=total_walk,
                stop_count=stop_count,
                estimated_bus_km=round(bus_km, 2),
                estimated_bus_min=bus_min,
                estimated_fare_inr=fare,
                geometry=RouteGeometry(
                    type="LineString",
                    coordinates=[[b_stop.lon, b_stop.lat], [d_stop.lon, d_stop.lat]],
                ),
            )
            best_per_route[rid] = (total_walk, stop_count, conn)

    direct_connections = [
        item[2]
        for item in sorted(
            best_per_route.values(),
            key=lambda x: (x[0], x[1], _bus_sort_key(x[2].bus_number)),
        )
    ][: payload.limit]

    # Load actual intermediate stop geometry for the top direct connections (up to 6)
    for conn in direct_connections[:6]:
        geom = _load_route_segment_geometry(
            db, conn.route_id, conn.boarding_stop.stop_id, conn.dropoff_stop.stop_id
        )
        if geom is not None:
            conn.geometry = geom

    # Group direct buses by (boarding_stop_id, dropoff_stop_id) so commuters see:
    # "Walk X m to Stop A -> Catch any of [104, 104A, 205] -> Drop at Stop B"
    groups: dict[tuple[str, str], list[PmpmlDirectConnection]] = defaultdict(list)
    for conn in direct_connections:
        groups[(conn.boarding_stop.stop_id, conn.dropoff_stop.stop_id)].append(conn)

    grouped_options: list[PmpmlGroupedStandOption] = []
    for conns in groups.values():
        conns_sorted = sorted(conns, key=lambda c: _bus_sort_key(c.bus_number))
        sample = conns_sorted[0]
        grouped_options.append(
            PmpmlGroupedStandOption(
                boarding_stop=sample.boarding_stop,
                dropoff_stop=sample.dropoff_stop,
                walk_to_board_m=sample.walk_to_board_m,
                walk_to_board_min=sample.walk_to_board_min,
                walk_from_dropoff_m=sample.walk_from_dropoff_m,
                walk_from_dropoff_min=sample.walk_from_dropoff_min,
                total_walk_m=sample.total_walk_m,
                bus_numbers=[c.bus_number for c in conns_sorted],
                routes=[
                    PmpmlBusBadge(
                        route_id=c.route_id,
                        bus_number=c.bus_number,
                        route_name=c.route_name,
                        headsign=c.headsign,
                    )
                    for c in conns_sorted
                ],
                min_stop_count=min(c.stop_count for c in conns_sorted),
                estimated_bus_min=min(c.estimated_bus_min for c in conns_sorted),
                estimated_fare_inr=min(c.estimated_fare_inr for c in conns_sorted),
                geometry=sample.geometry,
            )
        )
    grouped_options.sort(
        key=lambda g: (g.total_walk_m, -len(g.bus_numbers), g.min_stop_count)
    )

    transfer_connections: list[PmpmlTransferConnection] = []
    if len(direct_connections) < 3:
        transfer_connections = _find_one_transfer_connections(
            db, board_map, drop_map, limit=4
        )

    return PmpmlConnectionsResponse(
        origin=origin,
        destination=dest,
        source_note=SOURCE_NOTE,
        nearest_boarding_stops=nearest_boarding,
        nearest_dropoff_stops=nearest_dropoff,
        grouped_direct_options=grouped_options,
        direct_connections=direct_connections,
        transfer_connections=transfer_connections,
    )


def _load_route_segment_geometry(
    db: Session, route_id: str, board_stop_id: str, drop_stop_id: str
) -> RouteGeometry | None:
    rows = db.execute(
        select(
            PmpmlRouteStop.direction_id,
            PmpmlRouteStop.stop_id,
            PmpmlRouteStop.stop_sequence,
            PmpmlStop.lat,
            PmpmlStop.lon,
        )
        .join(PmpmlStop, PmpmlStop.stop_id == PmpmlRouteStop.stop_id)
        .where(PmpmlRouteStop.route_id == route_id)
        .order_by(PmpmlRouteStop.direction_id, PmpmlRouteStop.stop_sequence)
    ).all()

    by_dir: dict[int, list[tuple[str, int, float, float]]] = defaultdict(list)
    for did, sid, seq, lat, lon in rows:
        by_dir[did].append((sid, seq, lat, lon))

    for stops_list in by_dir.values():
        b_idx = next((i for i, x in enumerate(stops_list) if x[0] == board_stop_id), None)
        d_idx = next((i for i, x in enumerate(stops_list) if x[0] == drop_stop_id), None)
        if b_idx is not None and d_idx is not None and b_idx < d_idx:
            coords = [[lon, lat] for _, _, lat, lon in stops_list[b_idx : d_idx + 1]]
            if len(coords) >= 2:
                return RouteGeometry(type="LineString", coordinates=coords)
    return None


def _find_one_transfer_connections(
    db: Session,
    board_map: dict[str, tuple[PmpmlStop, int]],
    drop_map: dict[str, tuple[PmpmlStop, int]],
    limit: int = 4,
) -> list[PmpmlTransferConnection]:
    # Pick closest 3 boarding & 3 drop-off stops to keep query fast
    top_board = sorted(board_map.values(), key=lambda x: x[1])[:3]
    top_drop = sorted(drop_map.values(), key=lambda x: x[1])[:3]
    if not top_board or not top_drop:
        return []

    b_ids = [s.stop_id for s, _ in top_board]
    d_ids = [s.stop_id for s, _ in top_drop]

    # Forward routes reachable from boarding stops
    b_entries = db.execute(
        select(
            PmpmlRouteStop.route_id,
            PmpmlRouteStop.direction_id,
            PmpmlRouteStop.stop_id,
            PmpmlRouteStop.stop_sequence,
            PmpmlRoute.short_name,
        )
        .join(PmpmlRoute, PmpmlRoute.route_id == PmpmlRouteStop.route_id)
        .where(PmpmlRouteStop.stop_id.in_(b_ids))
    ).all()

    d_entries = db.execute(
        select(
            PmpmlRouteStop.route_id,
            PmpmlRouteStop.direction_id,
            PmpmlRouteStop.stop_id,
            PmpmlRouteStop.stop_sequence,
            PmpmlRoute.short_name,
        )
        .join(PmpmlRoute, PmpmlRoute.route_id == PmpmlRouteStop.route_id)
        .where(PmpmlRouteStop.stop_id.in_(d_ids))
    ).all()

    if not b_entries or not d_entries:
        return []

    b_route_dirs = {(r, d) for r, d, _, _, _ in b_entries}
    d_route_dirs = {(r, d) for r, d, _, _, _ in d_entries}

    # Fetch downstream stops of boarding routes
    first_leg_min_seq: dict[tuple[str, int], tuple[str, int, str]] = {}
    for rid, did, sid, seq, sname in b_entries:
        prev = first_leg_min_seq.get((rid, did))
        if prev is None or seq < prev[1]:
            first_leg_min_seq[(rid, did)] = (sid, seq, sname)

    second_leg_max_seq: dict[tuple[str, int], tuple[str, int, str]] = {}
    for rid, did, sid, seq, sname in d_entries:
        prev = second_leg_max_seq.get((rid, did))
        if prev is None or seq > prev[1]:
            second_leg_max_seq[(rid, did)] = (sid, seq, sname)

    f_rids = list({r for r, _ in b_route_dirs})
    s_rids = list({r for r, _ in d_route_dirs})

    f_stops_rows = db.execute(
        select(
            PmpmlRouteStop.route_id,
            PmpmlRouteStop.direction_id,
            PmpmlRouteStop.stop_id,
            PmpmlRouteStop.stop_sequence,
        ).where(PmpmlRouteStop.route_id.in_(f_rids))
    ).all()

    reach_from_board: dict[str, tuple[str, int, int, str]] = {}
    for rid, did, sid, seq in f_stops_rows:
        meta = first_leg_min_seq.get((rid, did))
        if meta is None or seq <= meta[1]:
            continue
        b_sid, b_seq, bus_no = meta
        stops_n = seq - b_seq
        prev = reach_from_board.get(sid)
        if prev is None or stops_n < prev[2]:
            reach_from_board[sid] = (b_sid, did, stops_n, bus_no)

    s_stops_rows = db.execute(
        select(
            PmpmlRouteStop.route_id,
            PmpmlRouteStop.direction_id,
            PmpmlRouteStop.stop_id,
            PmpmlRouteStop.stop_sequence,
        ).where(PmpmlRouteStop.route_id.in_(s_rids))
    ).all()

    # Collect valid hubs
    hub_candidates: list[tuple[int, str, str, str, int, int, str, str]] = []
    seen_hubs: set[str] = set()
    for rid, did, sid, seq in s_stops_rows:
        if sid not in reach_from_board or sid in seen_hubs:
            continue
        meta2 = second_leg_max_seq.get((rid, did))
        if meta2 is None or seq >= meta2[1]:
            continue
        d_sid, d_seq, bus2_no = meta2
        b_sid, _, leg1_stops, bus1_no = reach_from_board[sid]
        if bus1_no == bus2_no:
            continue
        leg2_stops = d_seq - seq
        total_stops = leg1_stops + leg2_stops
        seen_hubs.add(sid)
        hub_candidates.append(
            (total_stops, b_sid, sid, d_sid, leg1_stops, leg2_stops, bus1_no, bus2_no)
        )

    hub_candidates.sort(key=lambda x: x[0])
    chosen = hub_candidates[:limit]
    if not chosen:
        return []

    hub_stop_ids = [c[2] for c in chosen]
    hub_stops_db = {
        s.stop_id: s
        for s in db.scalars(select(PmpmlStop).where(PmpmlStop.stop_id.in_(hub_stop_ids))).all()
    }

    results: list[PmpmlTransferConnection] = []
    for _, b_sid, h_sid, d_sid, leg1_stops, leg2_stops, bus1_no, bus2_no in chosen:
        h_stop = hub_stops_db.get(h_sid)
        if not h_stop:
            continue
        b_stop, b_walk = board_map[b_sid]
        d_stop, d_walk = drop_map[d_sid]
        leg1_km = _haversine_m(b_stop.lat, b_stop.lon, h_stop.lat, h_stop.lon) / 1000.0 * 1.28
        leg2_km = _haversine_m(h_stop.lat, h_stop.lon, d_stop.lat, d_stop.lon) / 1000.0 * 1.28
        results.append(
            PmpmlTransferConnection(
                boarding_stop=_stop_to_schema(b_stop),
                transfer_stop=_stop_to_schema(h_stop),
                dropoff_stop=_stop_to_schema(d_stop),
                first_leg_buses=[bus1_no],
                second_leg_buses=[bus2_no],
                first_leg_stops=leg1_stops,
                second_leg_stops=leg2_stops,
                walk_to_board_m=b_walk,
                walk_from_dropoff_m=d_walk,
                total_walk_m=b_walk + d_walk,
                estimated_fare_inr=_estimate_bus_fare(leg1_km) + _estimate_bus_fare(leg2_km),
            )
        )
    return results
