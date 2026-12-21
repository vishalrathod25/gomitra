import {
  AlertCircle,
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  Loader2,
  Route as RouteIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { CalculatedRoute, RoadRouteMode } from '../types/route';

interface RoadRoutePanelProps {
  mode: RoadRouteMode;
  onModeChange: (mode: RoadRouteMode) => void;
  routes: CalculatedRoute[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
  loading: boolean;
  error: string | null;
  hasCoordinates: boolean;
}

function formatDuration(seconds: number): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function RoadRoutePanel({
  mode,
  onModeChange,
  routes,
  selectedRouteId,
  onSelectRoute,
  loading,
  error,
  hasCoordinates,
}: RoadRoutePanelProps) {
  const [showSteps, setShowSteps] = useState(false);
  const selectedRoute =
    routes.find((r) => r.route_id === selectedRouteId) ?? routes[0] ?? null;

  return (
    <section className="gm-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBE7DA] pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-['Manrope'] text-base font-bold text-[#252B28]">
              Road Route Reference (OSRM / OpenStreetMap)
            </h2>
            <span className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-medium text-[#B45309]">
              Estimated
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#5C6661]">
            Direct road &amp; footpath geometry from OpenStreetMap (traffic-free
            estimate).
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] p-0.5">
          <button
            type="button"
            onClick={() => onModeChange('driving')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ${
              mode === 'driving'
                ? 'bg-[#173F35] text-white'
                : 'text-[#5C6661] hover:text-[#173F35]'
            }`}
          >
            <Car className="h-3.5 w-3.5" />
            Driving
          </button>
          <button
            type="button"
            onClick={() => onModeChange('walking')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ${
              mode === 'walking'
                ? 'bg-[#173F35] text-white'
                : 'text-[#5C6661] hover:text-[#173F35]'
            }`}
          >
            <Footprints className="h-3.5 w-3.5" />
            Walking
          </button>
        </div>
      </div>

      {!hasCoordinates ? (
        <div className="mt-4 rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] px-4 py-3 text-xs text-[#5C6661]">
          Select an origin and destination from the search suggestions (or click
          on the map) to calculate a road route.
        </div>
      ) : loading ? (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] px-4 py-4 text-xs text-[#5C6661]">
          <Loader2 className="h-4 w-4 animate-spin text-[#173F35]" />
          Calculating {mode} route via OSRM…
        </div>
      ) : error ? (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#F8CEC6] bg-[#FEF2F0] px-4 py-3 text-xs text-[#B8432E]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>{error}</div>
        </div>
      ) : routes.length === 0 ? (
        <div className="mt-4 rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] px-4 py-3 text-xs text-[#5C6661]">
          No road routes returned for this pair.
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {routes.map((route, idx) => {
              const isSelected = selectedRoute?.route_id === route.route_id;
              return (
                <button
                  key={route.route_id}
                  type="button"
                  onClick={() => onSelectRoute(route.route_id)}
                  className={`rounded-lg border p-3.5 text-left transition-colors duration-150 ${
                    isSelected
                      ? 'border-[#173F35] bg-[#EEF3EE] ring-2 ring-[#173F35]/15'
                      : 'border-[#DAD6C8] bg-white hover:border-[#173F35]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#252B28]">
                      <RouteIcon className="h-3.5 w-3.5 text-[#173F35]" />
                      {idx === 0 ? 'Primary Route' : `Alternative ${idx}`}
                    </span>
                    <span className="text-xs font-bold text-[#173F35]">
                      {formatDistance(route.distance_m)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-[#5C6661]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#252B28]">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDuration(route.duration_s)}
                    </span>
                    {route.summary && (
                      <span className="truncate">via {route.summary}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedRoute && selectedRoute.steps.length > 0 && (
            <div>
              <button
                type="button"
                aria-expanded={showSteps}
                onClick={() => setShowSteps((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#173F35] hover:underline"
              >
                {showSteps ? (
                  <>
                    Hide turn-by-turn steps <ChevronUp className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    View turn-by-turn steps ({selectedRoute.steps.length}){' '}
                    <ChevronDown className="h-4 w-4" />
                  </>
                )}
              </button>

              {showSteps && (
                <ol className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] p-3 text-xs">
                  {selectedRoute.steps.map((step, i) => (
                    <li
                      key={`${selectedRoute.route_id}-step-${i}`}
                      className="flex items-center justify-between gap-2 border-b border-[#DAD6C8]/70 pb-1.5 last:border-b-0 last:pb-0"
                    >
                      <span className="text-[#252B28]">
                        <span className="mr-1.5 font-semibold text-[#5C6661]">
                          {i + 1}.
                        </span>
                        {step.instruction}
                      </span>
                      <span className="shrink-0 text-[#5C6661]">
                        {formatDistance(step.distance_m)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              <div className="mt-2 text-[11px] text-[#5C6661]">
                {selectedRoute.attribution}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
