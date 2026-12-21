import {
  AlertCircle,
  ArrowRight,
  Bus,
  ChevronDown,
  ChevronUp,
  Footprints,
  Loader2,
  MapPin,
  Repeat,
} from 'lucide-react';
import { useState } from 'react';
import type { RouteSegment } from '../types/commute';
import type {
  NearbyPmpmlStop,
  PmpmlConnectionsResponse,
  PmpmlGroupedStandOption,
  PmpmlTransferConnection,
} from '../types/pmpml';
import { CommuteTimeline } from './CommuteTimeline';

interface PmpmlFinderPanelProps {
  data: PmpmlConnectionsResponse | null;
  loading: boolean;
  error: string | null;
  hasCoordinates: boolean;
  originLabel?: string;
  destinationLabel?: string;
  onPreviewOption: (option: PmpmlGroupedStandOption) => void;
}

function buildDirectFlowSegments(
  opt: PmpmlGroupedStandOption,
  originLabel: string,
  destinationLabel: string
): RouteSegment[] {
  const busList = opt.bus_numbers.join(', ');
  return [
    {
      id: `pmpml-walk-in-${opt.boarding_stop.stop_id}`,
      mode: 'WALK',
      fromLabel: originLabel,
      toLabel: `${opt.boarding_stop.name} (PMPML Stand)`,
      durationMin: opt.walk_to_board_min,
      distanceKm: opt.walk_to_board_m / 1000,
      fareInr: 0,
      provenance: 'ESTIMATED',
      notes: `Walk ~${opt.walk_to_board_m} m to the nearest boarding stand.`,
    },
    {
      id: `pmpml-bus-${opt.boarding_stop.stop_id}-${opt.dropoff_stop.stop_id}`,
      mode: 'BUS',
      fromLabel: `${opt.boarding_stop.name} (Board)`,
      toLabel: `${opt.dropoff_stop.name} (Drop-off)`,
      durationMin: opt.estimated_bus_min,
      distanceKm: Math.max(0.5, opt.min_stop_count * 0.6),
      fareInr: opt.estimated_fare_inr,
      provenance: 'SCHEDULED',
      notes: `Take any of these buses: ${busList} (${opt.min_stop_count} stop${opt.min_stop_count === 1 ? '' : 's'} — time-independent route list).`,
    },
    {
      id: `pmpml-walk-out-${opt.dropoff_stop.stop_id}`,
      mode: 'WALK',
      fromLabel: `${opt.dropoff_stop.name} (PMPML Stand)`,
      toLabel: destinationLabel,
      durationMin: opt.walk_from_dropoff_min,
      distanceKm: opt.walk_from_dropoff_m / 1000,
      fareInr: 0,
      provenance: 'ESTIMATED',
      notes: `Walk ~${opt.walk_from_dropoff_m} m to your destination (or continue onward by auto/metro).`,
    },
  ];
}

function buildTransferFlowSegments(
  tr: PmpmlTransferConnection,
  originLabel: string,
  destinationLabel: string
): RouteSegment[] {
  const walkInMin = Math.max(1, Math.round((tr.walk_to_board_m / 1000) / 4.8 * 60));
  const walkOutMin = Math.max(1, Math.round((tr.walk_from_dropoff_m / 1000) / 4.8 * 60));
  const leg1Fare = Math.max(10, Math.round(tr.estimated_fare_inr / 2));
  const leg2Fare = Math.max(10, tr.estimated_fare_inr - leg1Fare);

  return [
    {
      id: `tr-walk-in-${tr.boarding_stop.stop_id}`,
      mode: 'WALK',
      fromLabel: originLabel,
      toLabel: `${tr.boarding_stop.name} (PMPML Stand)`,
      durationMin: walkInMin,
      distanceKm: tr.walk_to_board_m / 1000,
      fareInr: 0,
      provenance: 'ESTIMATED',
      notes: `Walk ~${tr.walk_to_board_m} m to board first bus.`,
    },
    {
      id: `tr-bus-1-${tr.transfer_stop.stop_id}`,
      mode: 'BUS',
      fromLabel: `${tr.boarding_stop.name} (Board)`,
      toLabel: `${tr.transfer_stop.name} (Transfer Hub)`,
      durationMin: Math.max(6, tr.first_leg_stops * 3),
      distanceKm: Math.max(0.5, tr.first_leg_stops * 0.6),
      fareInr: leg1Fare,
      provenance: 'SCHEDULED',
      notes: `First leg bus(es): ${tr.first_leg_buses.join(', ')} (${tr.first_leg_stops} stops).`,
    },
    {
      id: `tr-bus-2-${tr.dropoff_stop.stop_id}`,
      mode: 'BUS',
      fromLabel: `${tr.transfer_stop.name} (Switch Bus)`,
      toLabel: `${tr.dropoff_stop.name} (Drop-off)`,
      durationMin: Math.max(6, tr.second_leg_stops * 3),
      distanceKm: Math.max(0.5, tr.second_leg_stops * 0.6),
      fareInr: leg2Fare,
      provenance: 'SCHEDULED',
      notes: `Onward leg bus(es): ${tr.second_leg_buses.join(', ')} (${tr.second_leg_stops} stops).`,
    },
    {
      id: `tr-walk-out-${tr.dropoff_stop.stop_id}`,
      mode: 'WALK',
      fromLabel: `${tr.dropoff_stop.name} (PMPML Stand)`,
      toLabel: destinationLabel,
      durationMin: walkOutMin,
      distanceKm: tr.walk_from_dropoff_m / 1000,
      fareInr: 0,
      provenance: 'ESTIMATED',
      notes: `Walk ~${tr.walk_from_dropoff_m} m to reach your destination.`,
    },
  ];
}

function StandListCard({
  title,
  stops,
}: {
  title: string;
  stops: NearbyPmpmlStop[];
}) {
  return (
    <div className="rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] p-3.5">
      <h4 className="mb-2 font-['Manrope'] text-xs font-bold text-[#252B28]">
        {title}
      </h4>
      {stops.length === 0 ? (
        <p className="text-xs text-[#5C6661]">No nearby PMPML stands found.</p>
      ) : (
        <div className="space-y-2">
          {stops.map((item) => (
            <div
              key={item.stop.stop_id}
              className="rounded-lg border border-[#DAD6C8] bg-white p-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#252B28]">
                  <MapPin className="h-3.5 w-3.5 text-[#D97706]" />
                  {item.stop.name}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#5C6661]">
                  <Footprints className="h-3 w-3" />
                  {item.walk_distance_m} m ({item.walk_time_min} min)
                </span>
              </div>
              {item.buses.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1">
                  {item.buses.slice(0, 14).map((b) => (
                    <span
                      key={`${item.stop.stop_id}-${b.bus_number}`}
                      title={b.route_name}
                      className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[11px] font-bold text-[#B45309]"
                    >
                      {b.bus_number}
                    </span>
                  ))}
                  {item.buses.length > 14 && (
                    <span className="rounded bg-[#EBE7DA] px-1.5 py-0.5 text-[11px] text-[#5C6661]">
                      +{item.buses.length - 14} more
                    </span>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-[#8A928E]">
                  No bus routes mapped for this stand in snapshot.
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PmpmlFinderPanel({
  data,
  loading,
  error,
  hasCoordinates,
  originLabel = 'Your Origin',
  destinationLabel = 'Your Destination',
  onPreviewOption,
}: PmpmlFinderPanelProps) {
  const [showAllStands, setShowAllStands] = useState(false);
  const [expandedDirectKey, setExpandedDirectKey] = useState<string | null>(null);
  const [expandedTransferKey, setExpandedTransferKey] = useState<string | null>(null);

  return (
    <section className="gm-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EBE7DA] pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]">
              <Bus className="h-4 w-4" />
            </span>
            <h2 className="font-['Manrope'] text-base font-bold text-[#252B28]">
              Nearest PMPML Stand &amp; Bus Numbers
            </h2>
            <span className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
              Scheduled (Static GTFS)
            </span>
          </div>
          <p className="mt-1 text-xs text-[#5C6661]">
            Time-independent lookup: expand any option below to see the exact
            point-to-point Walk → Bus → Walk flow and matching bus numbers.
          </p>
        </div>
      </div>

      {!hasCoordinates ? (
        <div className="mt-4 rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] px-4 py-3 text-xs text-[#5C6661]">
          Select an origin and destination to see nearest PMPML bus stands and
          exact bus numbers.
        </div>
      ) : loading ? (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] px-4 py-4 text-xs text-[#5C6661]">
          <Loader2 className="h-4 w-4 animate-spin text-[#D97706]" />
          Looking up nearby PMPML stands and bus routes…
        </div>
      ) : error ? (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#F8CEC6] bg-[#FEF2F0] px-4 py-3 text-xs text-[#B8432E]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>{error}</div>
        </div>
      ) : !data ? null : (
        <div className="mt-4 space-y-4">
          {data.grouped_direct_options.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C6661]">
                Direct Bus Options ({data.grouped_direct_options.length} stand
                pair{data.grouped_direct_options.length === 1 ? '' : 's'})
              </h3>
              {data.grouped_direct_options.slice(0, 6).map((opt) => {
                const key = `${opt.boarding_stop.stop_id}-${opt.dropoff_stop.stop_id}`;
                const isExpanded = expandedDirectKey === key;

                return (
                  <div
                    key={key}
                    className={`rounded-lg border p-4 transition-colors duration-150 ${
                      isExpanded
                        ? 'border-[#D97706] bg-[#FFFBEB]/40'
                        : 'border-[#DAD6C8] bg-[#F5F3EB]/60 hover:border-[#D97706]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#252B28] sm:text-sm">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#173F35]" />
                          {opt.boarding_stop.name}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#8A928E]" />
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#E77B45]" />
                          {opt.dropoff_stop.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPreviewOption(opt)}
                          className="gm-btn-secondary px-2.5 py-1 text-xs font-semibold text-[#173F35]"
                        >
                          Show on Map
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C6661]">
                      <span className="inline-flex items-center gap-1">
                        <Footprints className="h-3.5 w-3.5" />
                        Walk {opt.walk_to_board_m} m ({opt.walk_to_board_min}{' '}
                        min)
                      </span>
                      <span>→</span>
                      <span>
                        Bus ({opt.min_stop_count} stop
                        {opt.min_stop_count === 1 ? '' : 's'}, ~
                        {opt.estimated_bus_min} min)
                      </span>
                      <span>→</span>
                      <span>
                        Walk {opt.walk_from_dropoff_m} m (
                        {opt.walk_from_dropoff_min} min)
                      </span>
                      <span>•</span>
                      <span className="font-bold text-[#173F35]">
                        Est. ₹{opt.estimated_fare_inr}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-[11px] font-medium text-[#5C6661]">
                          Take any bus:
                        </span>
                        {opt.routes.map((route) => (
                          <span
                            key={`${key}-${route.route_id}`}
                            title={route.route_name}
                            className="inline-flex items-center gap-1 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-xs font-bold text-[#B45309]"
                          >
                            <Bus className="h-3 w-3" />
                            {route.bus_number}
                          </span>
                        ))}
                      </div>

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedDirectKey(isExpanded ? null : key)
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#173F35] hover:underline"
                      >
                        {isExpanded ? (
                          <>
                            Hide step-by-step flow{' '}
                            <ChevronUp className="h-4 w-4" />
                          </>
                        ) : (
                          <>
                            Expand step-by-step flow{' '}
                            <ChevronDown className="h-4 w-4" />
                          </>
                        )}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 space-y-3 border-t border-[#DAD6C8] pt-4">
                        <CommuteTimeline
                          segments={buildDirectFlowSegments(
                            opt,
                            originLabel,
                            destinationLabel
                          )}
                          compact
                        />

                        {opt.routes.length > 0 && (
                          <div className="rounded-lg border border-[#DAD6C8] bg-white p-3">
                            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#5C6661]">
                              Route Details for Matching Buses
                            </p>
                            <ul className="space-y-1 text-xs text-[#252B28]">
                              {opt.routes.map((r) => (
                                <li
                                  key={`detail-${key}-${r.route_id}`}
                                  className="flex flex-wrap items-center gap-2"
                                >
                                  <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                                    {r.bus_number}
                                  </span>
                                  <span className="text-[#5C6661]">
                                    {r.route_name}
                                  </span>
                                  {r.headsign && (
                                    <span className="text-[11px] text-[#8A928E]">
                                      (towards {r.headsign})
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
              No direct single-bus PMPML route found between your nearest
              stands. Check the 1-transfer connections or nearby stand bus lists
              below.
            </div>
          )}

          {data.transfer_connections.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#5C6661]">
                <Repeat className="h-3.5 w-3.5" />
                1-Transfer Onward Bus Options
              </h3>
              <div className="space-y-2.5">
                {data.transfer_connections.map((tr, idx) => {
                  const tKey = `${tr.transfer_stop.stop_id}-${idx}`;
                  const tExpanded = expandedTransferKey === tKey;
                  return (
                    <div
                      key={tKey}
                      className="rounded-lg border border-[#DAD6C8] bg-white p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[#252B28]">
                          <span>{tr.boarding_stop.name}</span>
                          <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-bold text-[#B45309]">
                            {tr.first_leg_buses.join('/')}
                          </span>
                          <ArrowRight className="h-3 w-3 text-[#8A928E]" />
                          <span className="text-[#173F35]">
                            {tr.transfer_stop.name}
                          </span>
                          <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-bold text-[#B45309]">
                            {tr.second_leg_buses.join('/')}
                          </span>
                          <ArrowRight className="h-3 w-3 text-[#8A928E]" />
                          <span>{tr.dropoff_stop.name}</span>
                        </div>

                        <button
                          type="button"
                          aria-expanded={tExpanded}
                          onClick={() =>
                            setExpandedTransferKey(tExpanded ? null : tKey)
                          }
                          className="inline-flex items-center gap-1 font-semibold text-[#173F35] hover:underline"
                        >
                          {tExpanded ? 'Hide flow' : 'Expand flow'}
                          {tExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                      <div className="mt-1.5 text-[#5C6661]">
                        {tr.first_leg_stops} + {tr.second_leg_stops} stops ·{' '}
                        {tr.total_walk_m} m total walk · Est. ₹
                        {tr.estimated_fare_inr}
                      </div>

                      {tExpanded && (
                        <div className="mt-3 border-t border-[#EBE7DA] pt-3">
                          <CommuteTimeline
                            segments={buildTransferFlowSegments(
                              tr,
                              originLabel,
                              destinationLabel
                            )}
                            compact
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <button
              type="button"
              aria-expanded={showAllStands}
              onClick={() => setShowAllStands((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#173F35] hover:underline"
            >
              {showAllStands ? (
                <>
                  Hide nearest stands &amp; serving buses{' '}
                  <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  Show nearest stands &amp; all serving buses{' '}
                  <ChevronDown className="h-4 w-4" />
                </>
              )}
            </button>

            {showAllStands && (
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                <StandListCard
                  title="Nearest Boarding Stands (Origin)"
                  stops={data.nearest_boarding_stops}
                />
                <StandListCard
                  title="Nearest Drop-off Stands (Destination)"
                  stops={data.nearest_dropoff_stops}
                />
              </div>
            )}
          </div>

          <p className="text-[11px] text-[#5C6661]">{data.source_note}</p>
        </div>
      )}
    </section>
  );
}
