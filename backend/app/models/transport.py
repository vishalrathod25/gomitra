from sqlalchemy import Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class TransportModeRecord(Base):
    """Supported transport mode metadata (introduced in Phase 4)."""

    __tablename__ = "transport_modes"

    code: Mapped[str] = mapped_column(String(24), primary_key=True)
    display_name: Mapped[str] = mapped_column(String(80), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    default_provenance: Mapped[str] = mapped_column(String(24), nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    description: Mapped[str] = mapped_column(String(300), nullable=False)


class TransportProviderRecord(Base):
    """Provider metadata and data-provenance documentation (introduced in Phase 4)."""

    __tablename__ = "transport_providers"

    code: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    mode_code: Mapped[str] = mapped_column(String(24), nullable=False)
    provenance: Mapped[str] = mapped_column(String(24), nullable=False)
    notes: Mapped[str] = mapped_column(String(300), nullable=False)


class RouteSegmentRecord(Base):
    """Optional persistence for generated multimodal route segments (Phase 4)."""

    __tablename__ = "route_segments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    option_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    mode: Mapped[str] = mapped_column(String(24), nullable=False)
    from_label: Mapped[str] = mapped_column(String(160), nullable=False)
    to_label: Mapped[str] = mapped_column(String(160), nullable=False)
    duration_min: Mapped[int] = mapped_column(Integer, nullable=False)
    distance_km: Mapped[float] = mapped_column(nullable=False)
    fare_inr: Mapped[int] = mapped_column(Integer, nullable=False)
    provenance: Mapped[str] = mapped_column(String(24), nullable=False)
