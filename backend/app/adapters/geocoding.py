import httpx

from app.core.config import Settings
from app.schemas.location import LocationResult


class GeocodingProviderError(Exception):
    """Raised when an upstream geocoding provider fails or times out."""


class GeocodingAdapter:
    """Adapter around Photon (primary) and Nominatim (fallback) scoped to Pune."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def search(self, query: str, limit: int = 6) -> tuple[str, list[LocationResult]]:
        """Forward-geocode a Pune query using Photon, falling back to Nominatim."""
        if self.settings.geocoding_provider == "nominatim":
            return "nominatim", await self._search_nominatim(query, limit)

        try:
            results = await self._search_photon(query, limit)
            return "photon", results
        except GeocodingProviderError:
            results = await self._search_nominatim(query, limit)
            return "nominatim", results

    async def reverse(self, lat: float, lon: float) -> tuple[str, LocationResult]:
        """Reverse-geocode coordinates into a readable Pune location."""
        if self.settings.geocoding_provider == "nominatim":
            return "nominatim", await self._reverse_nominatim(lat, lon)

        try:
            result = await self._reverse_photon(lat, lon)
            return "photon", result
        except GeocodingProviderError:
            result = await self._reverse_nominatim(lat, lon)
            return "nominatim", result

    async def _search_photon(self, query: str, limit: int) -> list[LocationResult]:
        min_lon, min_lat, max_lon, max_lat = self.settings.pune_bbox
        center_lat, center_lon = self.settings.pune_center
        params = {
            "q": query,
            "limit": limit,
            "lat": center_lat,
            "lon": center_lon,
            "bbox": f"{min_lon},{min_lat},{max_lon},{max_lat}",
            "lang": "en",
        }
        data = await self._get_json(f"{self.settings.photon_base_url}/api", params)
        features = data.get("features", [])
        return [self._parse_photon_feature(f) for f in features if f.get("geometry")]

    async def _reverse_photon(self, lat: float, lon: float) -> LocationResult:
        data = await self._get_json(
            f"{self.settings.photon_base_url}/reverse",
            {"lat": lat, "lon": lon, "lang": "en"},
        )
        features = data.get("features", [])
        if not features:
            return LocationResult(
                name=f"Pinned Point ({lat:.4f}, {lon:.4f})",
                display_name=f"Pune ({lat:.4f}, {lon:.4f})",
                lat=lat,
                lon=lon,
                category="pinned",
                source="photon",
            )
        return self._parse_photon_feature(features[0])

    async def _search_nominatim(self, query: str, limit: int) -> list[LocationResult]:
        min_lon, min_lat, max_lon, max_lat = self.settings.pune_bbox
        params = {
            "q": f"{query}, Pune",
            "format": "jsonv2",
            "limit": limit,
            "viewbox": f"{min_lon},{max_lat},{max_lon},{min_lat}",
            "bounded": 1,
        }
        data = await self._get_json(f"{self.settings.nominatim_base_url}/search", params)
        if not isinstance(data, list):
            return []
        results: list[LocationResult] = []
        for item in data:
            display = str(item.get("display_name", query))
            short_name = display.split(",")[0].strip() or query
            results.append(
                LocationResult(
                    name=short_name,
                    display_name=display,
                    lat=float(item["lat"]),
                    lon=float(item["lon"]),
                    category=item.get("type"),
                    source="nominatim",
                )
            )
        return results

    async def _reverse_nominatim(self, lat: float, lon: float) -> LocationResult:
        params = {"lat": lat, "lon": lon, "format": "jsonv2"}
        data = await self._get_json(f"{self.settings.nominatim_base_url}/reverse", params)
        display = str(data.get("display_name") or f"Pune ({lat:.4f}, {lon:.4f})")
        short_name = display.split(",")[0].strip()
        return LocationResult(
            name=short_name,
            display_name=display,
            lat=lat,
            lon=lon,
            category=data.get("type"),
            source="nominatim",
        )

    async def _get_json(self, url: str, params: dict) -> dict | list:
        headers = {"User-Agent": self.settings.user_agent}
        try:
            async with httpx.AsyncClient(
                timeout=self.settings.request_timeout_sec, headers=headers
            ) as client:
                response = await client.get(url, params=params)
                response.raise_for_status()
                return response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise GeocodingProviderError(f"Geocoding request failed: {exc}") from exc

    @staticmethod
    def _parse_photon_feature(feature: dict) -> LocationResult:
        props = feature.get("properties", {})
        coords = feature["geometry"]["coordinates"]
        name = props.get("name") or props.get("street") or props.get("suburb") or "Pune Location"
        parts = [
            props.get("name"),
            props.get("street"),
            props.get("suburb") or props.get("district"),
            props.get("city") or "Pune",
        ]
        # Preserve order while deduplicating empty/repeated parts
        seen: set[str] = set()
        ordered_parts: list[str] = []
        for p in parts:
            if p and p not in seen:
                seen.add(p)
                ordered_parts.append(p)
        return LocationResult(
            name=str(name),
            display_name=", ".join(ordered_parts),
            lat=float(coords[1]),
            lon=float(coords[0]),
            category=props.get("osm_value") or props.get("type"),
            source="photon",
        )
