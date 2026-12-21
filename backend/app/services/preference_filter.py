from app.schemas.commute import CommuteOption
from app.schemas.recommendation import CommutePreferences, FilteredOutOption


def filter_commute_options(
    options: list[CommuteOption],
    preferences: CommutePreferences,
) -> tuple[list[CommuteOption], list[FilteredOutOption]]:
    """Filter candidates against user preferences and reject incomplete attributes explicitly."""
    allowed = set(preferences.allowed_modes)
    eligible: list[CommuteOption] = []
    filtered_out: list[FilteredOutOption] = []

    for opt in options:
        if opt.total_duration_min is None or opt.total_duration_min <= 0:
            filtered_out.append(
                FilteredOutOption(
                    option_id=opt.option_id,
                    title=opt.title,
                    reason="Missing or invalid journey duration.",
                )
            )
            continue

        if opt.total_fare_inr is None or opt.total_fare_inr < 0:
            filtered_out.append(
                FilteredOutOption(
                    option_id=opt.option_id,
                    title=opt.title,
                    reason="Missing or invalid fare estimate.",
                )
            )
            continue

        disallowed = [m for m in opt.modes if m not in allowed]
        if disallowed:
            filtered_out.append(
                FilteredOutOption(
                    option_id=opt.option_id,
                    title=opt.title,
                    reason=f"Uses excluded mode(s): {', '.join(disallowed)}.",
                )
            )
            continue

        if (
            preferences.max_budget_inr is not None
            and opt.total_fare_inr > preferences.max_budget_inr
        ):
            filtered_out.append(
                FilteredOutOption(
                    option_id=opt.option_id,
                    title=opt.title,
                    reason=(
                        f"Estimated fare ₹{opt.total_fare_inr} exceeds max budget "
                        f"₹{preferences.max_budget_inr}."
                    ),
                )
            )
            continue

        if (
            preferences.max_walk_meters is not None
            and opt.total_walk_meters > preferences.max_walk_meters
        ):
            filtered_out.append(
                FilteredOutOption(
                    option_id=opt.option_id,
                    title=opt.title,
                    reason=(
                        f"Walking distance {opt.total_walk_meters} m exceeds limit "
                        f"{preferences.max_walk_meters} m."
                    ),
                )
            )
            continue

        if (
            preferences.max_transfers is not None
            and opt.transfers > preferences.max_transfers
        ):
            filtered_out.append(
                FilteredOutOption(
                    option_id=opt.option_id,
                    title=opt.title,
                    reason=(
                        f"Requires {opt.transfers} transfers, above max "
                        f"{preferences.max_transfers}."
                    ),
                )
            )
            continue

        eligible.append(opt)

    return eligible, filtered_out
