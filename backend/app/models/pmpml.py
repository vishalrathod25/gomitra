from sqlalchemy import Float, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class PmpmlStop(Base):
    """Static PMPML bus stop imported from community GTFS feed."""

    __tablename__ = "pmpml_stops"

    stop_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(200), index=True, nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)


class PmpmlRoute(Base):
    """Static PMPML bus route number and description."""

    __tablename__ = "pmpml_routes"

    route_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    short_name: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    long_name: Mapped[str] = mapped_column(String(300), nullable=False)


class PmpmlRouteStop(Base):
    """Ordered stop sequence per (route_id, direction_id) for time-independent routing."""

    __tablename__ = "pmpml_route_stops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    route_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("pmpml_routes.route_id"), nullable=False
    )
    direction_id: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    headsign: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    stop_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("pmpml_stops.stop_id"), nullable=False
    )
    stop_sequence: Mapped[int] = mapped_column(Integer, nullable=False)

    __table_args__ = (
        Index("ix_pmpml_rs_stop", "stop_id"),
        Index("ix_pmpml_rs_route_dir_seq", "route_id", "direction_id", "stop_sequence"),
    )
