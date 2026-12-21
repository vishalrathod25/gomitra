from sqlalchemy import select
from sqlalchemy.orm import Session

from app.adapters.geocoding import GeocodingAdapter, GeocodingProviderError
from app.core.config import Settings
from app.models.location import SavedLocation
from app.schemas.location import LocationResult, SavedLocationCreate

# Curated Pune hubs for instant suggestions and offline/fallback resilience.
PUNE_PRESET_LOCATIONS: list[LocationResult] = [
    LocationResult(
        name="COEP Technological University",
        display_name="COEP Technological University, Shivajinagar, Pune",
        lat=18.5293,
        lon=73.8565,
        category="university",
        source="pune_presets",
    ),
    LocationResult(
        name="Pune Railway Station",
        display_name="Pune Junction Railway Station, Agarkar Nagar, Pune",
        lat=18.5289,
        lon=73.8744,
        category="railway_station",
        source="pune_presets",
    ),
    LocationResult(
        name="Shivajinagar",
        display_name="Shivajinagar Bus Stand & Metro, Pune",
        lat=18.5308,
        lon=73.8475,
        category="transit_hub",
        source="pune_presets",
    ),
    LocationResult(
        name="Swargate",
        display_name="Swargate Multimodal Hub, Pune",
        lat=18.5018,
        lon=73.8636,
        category="transit_hub",
        source="pune_presets",
    ),
    LocationResult(
        name="Hinjewadi Phase 2",
        display_name="Hinjewadi Phase 2 IT Park, Pune",
        lat=18.5913,
        lon=73.7389,
        category="it_park",
        source="pune_presets",
    ),
    LocationResult(
        name="Wakad",
        display_name="Wakad Chowk, Pimpri-Chinchwad, Pune",
        lat=18.5987,
        lon=73.7606,
        category="neighbourhood",
        source="pune_presets",
    ),
    LocationResult(
        name="Kothrud (Vanaz)",
        display_name="Vanaz Metro Station, Kothrud, Pune",
        lat=18.5106,
        lon=73.8058,
        category="metro_station",
        source="pune_presets",
    ),
    LocationResult(
        name="Viman Nagar",
        display_name="Viman Nagar, Pune",
        lat=18.5679,
        lon=73.9143,
        category="neighbourhood",
        source="pune_presets",
    ),
    LocationResult(
        name="Deccan Gymkhana",
        display_name="Deccan Gymkhana, Pune",
        lat=18.5167,
        lon=73.8412,
        category="neighbourhood",
        source="pune_presets",
    ),
    LocationResult(
        name="Civil Court Metro Interchange",
        display_name="Civil Court (District Court) Metro Interchange, Pune",
        lat=18.5245,
        lon=73.8548,
        category="metro_station",
        source="pune_presets",
    ),
]


class LocationService:
    """Orchestrates Pune location search, reverse geocoding, presets, and saved places."""

    def __init__(self, settings: Settings, adapter: GeocodingAdapter | None = None) -> None:
        self.settings = settings
        self.adapter = adapter or GeocodingAdapter(settings)

    def get_suggestions(self, query: str = "", limit: int = 6) -> list[LocationResult]:
        q = query.strip().lower()
        if not q:
            return PUNE_PRESET_LOCATIONS[:limit]

        matches = [
            loc
            for loc in PUNE_PRESET_LOCATIONS
            if q in loc.name.lower() or q in loc.display_name.lower()
        ]
        return matches[:limit]

    async def search_locations(
        self, query: str, limit: int = 6
    ) -> tuple[str, list[LocationResult]]:
        preset_matches = self.get_suggestions(query, limit=3)
        try:
            provider, remote_results = await self.adapter.search(query, limit=limit)
            combined = self._merge_unique(preset_matches, remote_results, limit=limit)
            return provider, combined
        except GeocodingProviderError:
            if preset_matches:
                return "pune_presets", preset_matches
            raise

    async def reverse_geocode(self, lat: float, lon: float) -> tuple[str, LocationResult]:
        return await self.adapter.reverse(lat, lon)

    def list_saved_locations(self, db: Session) -> list[SavedLocation]:
        stmt = select(SavedLocation).order_by(SavedLocation.created_at.desc())
        return list(db.scalars(stmt).all())

    def create_saved_location(
        self, db: Session, payload: SavedLocationCreate
    ) -> SavedLocation:
        item = SavedLocation(
            name=payload.name.strip(),
            address=payload.address.strip(),
            lat=payload.lat,
            lon=payload.lon,
            category=payload.category.strip() or "custom",
        )
        db.add(item)
        db.commit()
        db.refresh(item)
        return item

    @staticmethod
    def _merge_unique(
        primary: list[LocationResult],
        secondary: list[LocationResult],
        limit: int,
    ) -> list[LocationResult]:
        merged: list[LocationResult] = []
        seen_names: set[str] = set()
        for item in [*primary, *secondary]:
            key = item.name.strip().lower()
            if key not in seen_names:
                seen_names.add(key)
                merged.append(item)
            if len(merged) >= limit:
                break
        return merged
