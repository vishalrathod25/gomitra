"""Import static PMPML GTFS zip into GoMitra's SQLite database.

Stores stops, routes, and one representative ordered stop sequence per
(route_id, direction_id) so nearest-stand and bus-number lookups are fast and
time-independent.
"""

from collections import defaultdict
import csv
import io
from pathlib import Path
import sys
import zipfile

# Allow running directly as `python scripts/import_pmpml_gtfs.py`
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import delete  # noqa: E402

from app.db.database import Base, SessionLocal, engine  # noqa: E402
from app.models.pmpml import PmpmlRoute, PmpmlRouteStop, PmpmlStop  # noqa: E402

DEFAULT_ZIP = BACKEND_DIR / "app" / "data" / "pmpml_gtfs" / "pmpml_gtfs_compat.zip"


def _read_csv_from_zip(zf: zipfile.ZipFile, filename: str) -> csv.DictReader:
    raw = zf.read(filename).decode("utf-8-sig", errors="replace")
    return csv.DictReader(io.StringIO(raw))


def import_pmpml_gtfs(zip_path: Path = DEFAULT_ZIP) -> dict[str, int]:
    if not zip_path.exists():
        raise FileNotFoundError(f"GTFS archive not found at {zip_path}")

    Base.metadata.create_all(bind=engine)

    with zipfile.ZipFile(zip_path) as zf:
        # 1. Parse stops
        stops: list[dict] = []
        valid_stop_ids: set[str] = set()
        for row in _read_csv_from_zip(zf, "stops.txt"):
            sid = (row.get("stop_id") or "").strip()
            name = (row.get("stop_name") or "").strip()
            if not sid or not name:
                continue
            try:
                lat = float(row["stop_lat"])
                lon = float(row["stop_lon"])
            except (KeyError, TypeError, ValueError):
                continue
            valid_stop_ids.add(sid)
            stops.append({"stop_id": sid, "name": name, "lat": lat, "lon": lon})

        # 2. Parse routes
        routes: list[dict] = []
        valid_route_ids: set[str] = set()
        for row in _read_csv_from_zip(zf, "routes.txt"):
            rid = (row.get("route_id") or "").strip()
            short = (row.get("route_short_name") or rid).strip()
            long_name = (row.get("route_long_name") or short).strip()
            if not rid:
                continue
            valid_route_ids.add(rid)
            routes.append(
                {"route_id": rid, "short_name": short, "long_name": long_name}
            )

        # 3. Map trip_id -> (route_id, direction_id, headsign)
        trip_meta: dict[str, tuple[str, int, str]] = {}
        for row in _read_csv_from_zip(zf, "trips.txt"):
            tid = (row.get("trip_id") or "").strip()
            rid = (row.get("route_id") or "").strip()
            if not tid or rid not in valid_route_ids:
                continue
            try:
                direction = int((row.get("direction_id") or "0").strip() or "0")
            except ValueError:
                direction = 0
            headsign = (row.get("trip_headsign") or "").strip()
            trip_meta[tid] = (rid, direction, headsign)

        # 4. Collect ordered stops per trip, then keep the longest trip per (route_id, direction_id)
        trip_stops: dict[str, list[tuple[int, str]]] = defaultdict(list)
        for row in _read_csv_from_zip(zf, "stop_times.txt"):
            tid = (row.get("trip_id") or "").strip()
            if tid not in trip_meta:
                continue
            sid = (row.get("stop_id") or "").strip()
            if sid not in valid_stop_ids:
                continue
            try:
                seq = int((row.get("stop_sequence") or "0").strip())
            except ValueError:
                continue
            trip_stops[tid].append((seq, sid))

        best_trip_per_dir: dict[tuple[str, int], tuple[int, str, list[tuple[int, str]]]] = {}
        for tid, seq_list in trip_stops.items():
            rid, direction, headsign = trip_meta[tid]
            key = (rid, direction)
            prev = best_trip_per_dir.get(key)
            if prev is None or len(seq_list) > prev[0]:
                best_trip_per_dir[key] = (len(seq_list), headsign, seq_list)

        route_stops_rows: list[dict] = []
        for (rid, direction), (_, headsign, seq_list) in best_trip_per_dir.items():
            seq_list.sort(key=lambda item: item[0])
            seen_in_seq: set[str] = set()
            clean_seq = 0
            for _, sid in seq_list:
                # Keep first occurrence if GTFS repeats a stop in a loop edge case
                if sid in seen_in_seq:
                    continue
                seen_in_seq.add(sid)
                clean_seq += 1
                route_stops_rows.append(
                    {
                        "route_id": rid,
                        "direction_id": direction,
                        "headsign": headsign,
                        "stop_id": sid,
                        "stop_sequence": clean_seq,
                    }
                )

    with SessionLocal() as db:
        db.execute(delete(PmpmlRouteStop))
        db.execute(delete(PmpmlRoute))
        db.execute(delete(PmpmlStop))
        db.bulk_insert_mappings(PmpmlStop, stops)
        db.bulk_insert_mappings(PmpmlRoute, routes)
        db.bulk_insert_mappings(PmpmlRouteStop, route_stops_rows)
        db.commit()

    return {
        "stops": len(stops),
        "routes": len(routes),
        "route_directions": len(best_trip_per_dir),
        "route_stops": len(route_stops_rows),
    }


if __name__ == "__main__":
    summary = import_pmpml_gtfs()
    print(
        "Imported PMPML GTFS into SQLite:",
        f"{summary['stops']} stops,",
        f"{summary['routes']} routes,",
        f"{summary['route_directions']} directional patterns,",
        f"{summary['route_stops']} route-stop entries.",
    )
