from app.schemas.commute import CommuteOption
from app.schemas.recommendation import (
    CommutePreferences,
    PriorityMode,
    RankedCommuteOption,
    RecommendationBadge,
    ScoreBreakdown,
    ScoreWeights,
)

PRIORITY_WEIGHTS: dict[PriorityMode, ScoreWeights] = {
    "balanced": ScoreWeights(time=0.40, cost=0.35, walking=0.15, transfers=0.10),
    "fastest": ScoreWeights(time=0.65, cost=0.15, walking=0.10, transfers=0.10),
    "cheapest": ScoreWeights(time=0.20, cost=0.65, walking=0.10, transfers=0.05),
}


def get_weights_for_priority(priority: PriorityMode) -> ScoreWeights:
    return PRIORITY_WEIGHTS[priority]


def _min_max_norm(value: float, min_val: float, max_val: float) -> float:
    if max_val <= min_val:
        return 0.0
    return (value - min_val) / (max_val - min_val)


def _build_explanation(
    opt: CommuteOption,
    badges: list[RecommendationBadge],
    priority: PriorityMode,
) -> str:
    parts: list[str] = []
    if "BEST_OVERALL" in badges:
        parts.append(f"Top match for your '{priority}' priority")
    elif "FASTEST" in badges:
        parts.append("Shortest estimated travel time among eligible options")
    elif "CHEAPEST" in badges:
        parts.append("Lowest estimated fare among eligible options")
    elif "LEAST_WALKING" in badges:
        parts.append("Minimal walking distance required")
    elif "FEWEST_TRANSFERS" in badges:
        parts.append("Direct journey with minimal transfers")
    else:
        parts.append("Viable alternative matching your filters")

    transfer_text = "no transfers" if opt.transfers == 0 else f"{opt.transfers} transfer(s)"
    parts.append(
        f"({opt.total_duration_min} min, ₹{opt.total_fare_inr}, "
        f"{opt.total_walk_meters} m walk, {transfer_text}; {opt.provenance} data)"
    )
    return " ".join(parts) + "."


def rank_commute_options(
    options: list[CommuteOption],
    preferences: CommutePreferences,
) -> list[RankedCommuteOption]:
    """Deterministically score, rank, badge, and explain eligible commute options."""
    if not options:
        return []

    weights = get_weights_for_priority(preferences.priority)

    durations = [float(o.total_duration_min) for o in options]
    fares = [float(o.total_fare_inr) for o in options]
    walks = [float(o.total_walk_meters) for o in options]
    transfers = [float(o.transfers) for o in options]

    min_t, max_t = min(durations), max(durations)
    min_c, max_c = min(fares), max(fares)
    min_w, max_w = min(walks), max(walks)
    min_x, max_x = min(transfers), max(transfers)

    scored: list[tuple[CommuteOption, ScoreBreakdown]] = []
    for opt in options:
        nt = _min_max_norm(float(opt.total_duration_min), min_t, max_t)
        nc = _min_max_norm(float(opt.total_fare_inr), min_c, max_c)
        nw = _min_max_norm(float(opt.total_walk_meters), min_w, max_w)
        nx = _min_max_norm(float(opt.transfers), min_x, max_x)

        total = (
            weights.time * nt
            + weights.cost * nc
            + weights.walking * nw
            + weights.transfers * nx
        )
        scored.append(
            (
                opt,
                ScoreBreakdown(
                    total_score=round(total, 4),
                    norm_time=round(nt, 4),
                    norm_cost=round(nc, 4),
                    norm_walking=round(nw, 4),
                    norm_transfers=round(nx, 4),
                ),
            )
        )

    # Deterministic sort: lowest weighted score, then duration, fare, option_id
    scored.sort(
        key=lambda item: (
            item[1].total_score,
            item[0].total_duration_min,
            item[0].total_fare_inr,
            item[0].option_id,
        )
    )

    best_overall_id = scored[0][0].option_id
    fastest_id = min(
        options, key=lambda o: (o.total_duration_min, o.total_fare_inr, o.option_id)
    ).option_id
    cheapest_id = min(
        options, key=lambda o: (o.total_fare_inr, o.total_duration_min, o.option_id)
    ).option_id

    least_walk_id = (
        min(
            options,
            key=lambda o: (o.total_walk_meters, o.total_duration_min, o.option_id),
        ).option_id
        if max_w > min_w
        else None
    )
    fewest_transfers_id = (
        min(
            options,
            key=lambda o: (o.transfers, o.total_duration_min, o.option_id),
        ).option_id
        if max_x > min_x
        else None
    )

    ranked: list[RankedCommuteOption] = []
    for idx, (opt, breakdown) in enumerate(scored, start=1):
        badges: list[RecommendationBadge] = []
        if opt.option_id == best_overall_id:
            badges.append("BEST_OVERALL")
        if opt.option_id == fastest_id:
            badges.append("FASTEST")
        if opt.option_id == cheapest_id:
            badges.append("CHEAPEST")
        if least_walk_id and opt.option_id == least_walk_id:
            badges.append("LEAST_WALKING")
        if fewest_transfers_id and opt.option_id == fewest_transfers_id:
            badges.append("FEWEST_TRANSFERS")

        ranked.append(
            RankedCommuteOption(
                option=opt,
                rank=idx,
                badges=badges,
                score=breakdown,
                explanation=_build_explanation(opt, badges, preferences.priority),
            )
        )

    return ranked
