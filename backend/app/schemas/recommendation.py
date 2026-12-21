from typing import Literal
from pydantic import BaseModel, Field

from app.schemas.commute import CommuteOption, TransportModeCode
from app.schemas.route import RouteCoordinate

PriorityMode = Literal["balanced", "fastest", "cheapest"]
RecommendationBadge = Literal[
    "BEST_OVERALL",
    "FASTEST",
    "CHEAPEST",
    "LEAST_WALKING",
    "FEWEST_TRANSFERS",
]


class CommutePreferences(BaseModel):
    priority: PriorityMode = "balanced"
    max_budget_inr: int | None = Field(default=None, ge=0)
    max_walk_meters: int | None = Field(default=None, ge=0)
    max_transfers: int | None = Field(default=None, ge=0)
    allowed_modes: list[TransportModeCode] = Field(
        default_factory=lambda: ["WALK", "METRO", "BUS", "AUTO", "CAB", "BIKE_TAXI"]
    )


class CommuteRecommendRequest(BaseModel):
    origin: RouteCoordinate
    destination: RouteCoordinate
    departure_time: str = Field(default="09:00", pattern=r"^\d{2}:\d{2}$")
    preferences: CommutePreferences = Field(default_factory=CommutePreferences)


class ScoreWeights(BaseModel):
    time: float
    cost: float
    walking: float
    transfers: float


class ScoreBreakdown(BaseModel):
    total_score: float
    norm_time: float
    norm_cost: float
    norm_walking: float
    norm_transfers: float


class RankedCommuteOption(BaseModel):
    option: CommuteOption
    rank: int
    badges: list[RecommendationBadge]
    score: ScoreBreakdown
    explanation: str


class FilteredOutOption(BaseModel):
    option_id: str
    title: str
    reason: str


class CommuteRecommendResponse(BaseModel):
    origin: RouteCoordinate
    destination: RouteCoordinate
    departure_time: str
    priority: PriorityMode
    weights: ScoreWeights
    normalization_method: str
    recommendations: list[RankedCommuteOption]
    filtered_out: list[FilteredOutOption]
