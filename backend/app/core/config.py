from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    app_name: str = "GoMitra API"
    app_version: str = "0.2.0"
    database_url: str = "sqlite:///./gomitra.db"
    geocoding_provider: str = "photon"
    photon_base_url: str = "https://photon.komoot.io"
    nominatim_base_url: str = "https://nominatim.openstreetmap.org"
    routing_provider: str = "osrm"
    osrm_driving_base_url: str = "https://routing.openstreetmap.de/routed-car"
    osrm_walking_base_url: str = "https://routing.openstreetmap.de/routed-foot"
    user_agent: str = "GoMitra-Pune-Prototype/0.3"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Pune metropolitan bounding box: min_lon, min_lat, max_lon, max_lat
    pune_bbox: tuple[float, float, float, float] = (73.68, 18.40, 74.02, 18.68)
    pune_center: tuple[float, float] = (18.5204, 73.8567)  # (lat, lon)
    request_timeout_sec: float = 8.0

    model_config = SettingsConfigDict(
        env_prefix="GOMITRA_",
        env_file=".env",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
