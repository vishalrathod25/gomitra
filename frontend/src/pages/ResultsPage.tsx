import { ArrowLeft, Info, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { fetchPmpmlConnections } from '../api/pmpml';
import {
  fetchRecommendedCommutes,
  type FilteredOutInfo,
  type ScoreWeightsInfo,
} from '../api/recommend';
import { calculateRoadRoutes } from '../api/routes';
import { ComparisonTable } from '../components/ComparisonTable';
import { JourneyDetailModal } from '../components/JourneyDetailModal';
import { PmpmlFinderPanel } from '../components/PmpmlFinderPanel';
import { PuneMap } from '../components/PuneMap';
import { RoadRoutePanel } from '../components/RoadRoutePanel';
import { RouteCard } from '../components/RouteCard';
import { SearchForm } from '../components/SearchForm';
import {
  DEFAULT_SEARCH_PARAMS,
  getMockCommuteOptions,
} from '../data/mockRoutes';
import type { CommuteSearchParams, RouteOption } from '../types/commute';
import type { LocationResult } from '../types/location';
import type {
  PmpmlConnectionsResponse,
  PmpmlGroupedStandOption,
} from '../types/pmpml';
import type { CalculatedRoute, RoadRouteMode } from '../types/route';
import {
  addSearchHistory,
  loadSavedPreferences,
  saveUserPreferences,
} from '../utils/storage';

interface LocationState {
  searchParams?: CommuteSearchParams;
}

function multimodalOptionToMapRoute(opt: RouteOption): CalculatedRoute | null {
  const coords: [number, number][] = [];
  for (const seg of opt.segments) {
    if (!seg.geometry?.coordinates.length) continue;
    for (const pt of seg.geometry.coordinates) {
      coords.push(pt);
    }
  }
  if (coords.length < 2) return null;
  return {
    route_id: opt.id,
    mode:
      opt.modes.includes('WALK') && opt.modes.length === 1
        ? 'walking'
        : 'driving',
    provider: 'gomitra_multimodal',
    provenance: 'estimated',
    distance_m: opt.segments.reduce((s, seg) => s + seg.distanceKm * 1000, 0),
    duration_s: opt.totalDurationMin * 60,
    summary: opt.title,
    geometry: { type: 'LineString', coordinates: coords },
    steps: [],
    attribution: 'GoMitra Pune Multimodal Estimate',
  };
}

export function ResultsPage() {
  const location = useLocation();
  const state = location.state as LocationState | null;

  const initialParams = useMemo(() => {
    if (state?.searchParams) return state.searchParams;
    const saved = loadSavedPreferences();
    return saved ? { ...DEFAULT_SEARCH_PARAMS, ...saved } : DEFAULT_SEARCH_PARAMS;
  }, [state?.searchParams]);

  const [draftParams, setDraftParams] =
    useState<CommuteSearchParams>(initialParams);
  const [activeParams, setActiveParams] =
    useState<CommuteSearchParams>(initialParams);
  const [pickingTarget, setPickingTarget] = useState<
    'origin' | 'destination' | null
  >(null);

  const [roadMode, setRoadMode] = useState<RoadRouteMode>('driving');
  const [roadRoutes, setRoadRoutes] = useState<CalculatedRoute[]>([]);
  const [selectedRoadRouteId, setSelectedRoadRouteId] = useState<string | null>(
    null
  );
  const [roadLoading, setRoadLoading] = useState(false);
  const [roadError, setRoadError] = useState<string | null>(null);

  const [backendOptions, setBackendOptions] = useState<RouteOption[] | null>(
    null
  );
  const [weights, setWeights] = useState<ScoreWeightsInfo | null>(null);
  const [filteredOut, setFilteredOut] = useState<FilteredOutInfo[]>([]);
  const [multimodalLoading, setMultimodalLoading] = useState(false);
  const [multimodalError, setMultimodalError] = useState<string | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [detailOption, setDetailOption] = useState<RouteOption | null>(null);

  const [pmpmlData, setPmpmlData] = useState<PmpmlConnectionsResponse | null>(
    null
  );
  const [pmpmlLoading, setPmpmlLoading] = useState(false);
  const [pmpmlError, setPmpmlError] = useState<string | null>(null);
  const [pmpmlPreviewRoute, setPmpmlPreviewRoute] =
    useState<CalculatedRoute | null>(null);

  const hasCoordinates = Boolean(
    activeParams.originCoords && activeParams.destinationCoords
  );

  useEffect(() => {
    const originCoords = activeParams.originCoords;
    const destinationCoords = activeParams.destinationCoords;
    if (!originCoords || !destinationCoords) {
      setRoadRoutes([]);
      setSelectedRoadRouteId(null);
      setRoadError(null);
      setBackendOptions(null);
      setWeights(null);
      setFilteredOut([]);
      setMultimodalError(null);
      setPmpmlData(null);
      setPmpmlError(null);
      setPmpmlPreviewRoute(null);
      return;
    }

    const controller = new AbortController();
    setRoadLoading(true);
    setRoadError(null);
    setMultimodalLoading(true);
    setMultimodalError(null);
    setPmpmlLoading(true);
    setPmpmlError(null);
    setPmpmlPreviewRoute(null);

    calculateRoadRoutes({
      origin: {
        lat: originCoords.lat,
        lon: originCoords.lon,
        label: activeParams.origin,
      },
      destination: {
        lat: destinationCoords.lat,
        lon: destinationCoords.lon,
        label: activeParams.destination,
      },
      mode: roadMode,
      signal: controller.signal,
    })
      .then((res) => {
        setRoadRoutes(res.routes);
        setSelectedRoadRouteId(res.routes[0]?.route_id ?? null);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setRoadRoutes([]);
          setSelectedRoadRouteId(null);
          setRoadError(
            err instanceof Error
              ? err.message
              : 'Unable to calculate road route.'
          );
        }
      })
      .finally(() => {
        setRoadLoading(false);
      });

    fetchRecommendedCommutes({
      origin: {
        lat: originCoords.lat,
        lon: originCoords.lon,
        label: activeParams.origin,
      },
      destination: {
        lat: destinationCoords.lat,
        lon: destinationCoords.lon,
        label: activeParams.destination,
      },
      search: activeParams,
      signal: controller.signal,
    })
      .then((res) => {
        setBackendOptions(res.options);
        setWeights(res.weights);
        setFilteredOut(res.filteredOut);
        setSelectedOptionId(res.options[0]?.id ?? null);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setBackendOptions(null);
          setWeights(null);
          setFilteredOut([]);
          setMultimodalError(
            err instanceof Error
              ? err.message
              : 'Recommendation engine unavailable; showing local samples.'
          );
        }
      })
      .finally(() => {
        setMultimodalLoading(false);
      });

    fetchPmpmlConnections({
      origin: {
        lat: originCoords.lat,
        lon: originCoords.lon,
        label: activeParams.origin,
      },
      destination: {
        lat: destinationCoords.lat,
        lon: destinationCoords.lon,
        label: activeParams.destination,
      },
      maxWalkMeters: activeParams.maxWalkMeters,
      signal: controller.signal,
    })
      .then((res) => {
        setPmpmlData(res);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setPmpmlData(null);
          setPmpmlError(
            err instanceof Error
              ? err.message
              : 'Unable to load PMPML stand connections.'
          );
        }
      })
      .finally(() => {
        setPmpmlLoading(false);
      });

    return () => controller.abort();
  }, [activeParams, roadMode]);

  const routes = useMemo(() => {
    if (backendOptions !== null) {
      return backendOptions;
    }
    return getMockCommuteOptions(activeParams);
  }, [backendOptions, activeParams]);

  const selectedMultimodalMapRoute = useMemo(() => {
    const selected = routes.find((r) => r.id === selectedOptionId);
    return selected ? multimodalOptionToMapRoute(selected) : null;
  }, [routes, selectedOptionId]);

  const detailMapRoute = useMemo(() => {
    return detailOption ? multimodalOptionToMapRoute(detailOption) : null;
  }, [detailOption]);

  const mapRoutes = useMemo(() => {
    if (pmpmlPreviewRoute) {
      return [pmpmlPreviewRoute];
    }
    if (selectedMultimodalMapRoute && backendOptions) {
      return [selectedMultimodalMapRoute];
    }
    return roadRoutes;
  }, [pmpmlPreviewRoute, selectedMultimodalMapRoute, backendOptions, roadRoutes]);

  const activeMapRouteId = pmpmlPreviewRoute
    ? pmpmlPreviewRoute.route_id
    : selectedMultimodalMapRoute && backendOptions
      ? selectedMultimodalMapRoute.route_id
      : selectedRoadRouteId;

  const handlePreviewPmpmlOption = (option: PmpmlGroupedStandOption) => {
    const coords: [number, number][] = [];
    if (activeParams.originCoords) {
      coords.push([activeParams.originCoords.lon, activeParams.originCoords.lat]);
    }
    for (const pt of option.geometry.coordinates) {
      coords.push(pt);
    }
    if (activeParams.destinationCoords) {
      coords.push([
        activeParams.destinationCoords.lon,
        activeParams.destinationCoords.lat,
      ]);
    }
    setSelectedOptionId(null);
    setPmpmlPreviewRoute({
      route_id: `pmpml-${option.boarding_stop.stop_id}-${option.dropoff_stop.stop_id}`,
      mode: 'driving',
      provider: 'pmpml_gtfs',
      provenance: 'estimated',
      distance_m: option.total_walk_m,
      duration_s: option.estimated_bus_min * 60,
      summary: `${option.boarding_stop.name} → ${option.dropoff_stop.name} (${option.bus_numbers.join(', ')})`,
      geometry: { type: 'LineString', coordinates: coords },
      steps: [],
      attribution: 'Static community PMPML GTFS snapshot',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const bestOverall = routes.find((r) => r.badges.includes('BEST_OVERALL'));
  const fastest = routes.find((r) => r.badges.includes('FASTEST'));
  const cheapest = routes.find((r) => r.badges.includes('CHEAPEST'));

  const handleUpdateSearch = (params: CommuteSearchParams) => {
    saveUserPreferences(params);
    addSearchHistory(params);
    setActiveParams(params);
  };

  const handleResetFilters = () => {
    setDraftParams(DEFAULT_SEARCH_PARAMS);
    handleUpdateSearch(DEFAULT_SEARCH_PARAMS);
  };

  const handleMapPick = (
    target: 'origin' | 'destination',
    loc: LocationResult
  ) => {
    const patch =
      target === 'origin'
        ? {
            origin: loc.name,
            originCoords: { lat: loc.lat, lon: loc.lon },
          }
        : {
            destination: loc.name,
            destinationCoords: { lat: loc.lat, lon: loc.lon },
          };
    setDraftParams((prev) => ({ ...prev, ...patch }));
    setActiveParams((prev) => ({ ...prev, ...patch }));
    setPickingTarget(null);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8">
      {/* Journey Summary Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#173F35] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
          <h1 className="mt-1 font-['Manrope'] text-2xl font-extrabold text-[#173F35]">
            {activeParams.origin} → {activeParams.destination}
          </h1>
          <p className="text-xs text-[#5C6661]">
            Departure {activeParams.departureTime} · Priority:{' '}
            <span className="font-semibold text-[#252B28]">
              {activeParams.priority}
            </span>{' '}
            · Budget up to ₹{activeParams.maxBudgetInr}
          </p>
        </div>

        <span className="rounded-md border border-[#DAD6C8] bg-[#D9E5D9] px-3 py-1 text-xs font-semibold text-[#173F35]">
          Map-First Comparison
        </span>
      </div>

      {/* Filters & Search */}
      <SearchForm
        value={draftParams}
        onChange={setDraftParams}
        onSubmit={handleUpdateSearch}
        submitLabel="Update Routes"
        pickingTarget={pickingTarget}
        onPickingTargetChange={setPickingTarget}
      />

      {/* Scoring Transparency Bar */}
      <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#DAD6C8] bg-[#EEF3EE] px-4 py-3 text-xs text-[#173F35]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#E77B45]" />
        <p>
          <strong>How routes are ranked:</strong>{' '}
          {weights
            ? `Weighted score for '${activeParams.priority}' — Time ${Math.round(weights.time * 100)}%, Cost ${Math.round(weights.cost * 100)}%, Walking ${Math.round(weights.walking * 100)}%, Transfers ${Math.round(weights.transfers * 100)}%. Preferences persist locally.`
            : multimodalError ||
              'Select origin and destination suggestions for live scoring and real Pune road/PMPML data.'}
        </p>
      </div>

      {/* Highlight Summary Row */}
      {!multimodalLoading && routes.length > 0 && (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {bestOverall && (
            <div className="rounded-[10px] border border-[#173F35] bg-[#FFFFFF] p-4">
              <span className="inline-block rounded-md bg-[#173F35] px-2 py-0.5 text-[11px] font-semibold text-white">
                Best Overall
              </span>
              <div className="mt-2 font-['Manrope'] text-sm font-bold text-[#252B28]">
                {bestOverall.title}
              </div>
              <div className="mt-1 text-xs text-[#5C6661]">
                {bestOverall.totalDurationMin} min · ₹{bestOverall.totalFareInr}{' '}
                · {bestOverall.transfers} transfers
              </div>
            </div>
          )}

          {fastest && (
            <div className="rounded-[10px] border border-[#DAD6C8] bg-[#FFFFFF] p-4">
              <span className="inline-block rounded-md bg-[#2563EB] px-2 py-0.5 text-[11px] font-semibold text-white">
                Fastest
              </span>
              <div className="mt-2 font-['Manrope'] text-sm font-bold text-[#252B28]">
                {fastest.title}
              </div>
              <div className="mt-1 text-xs text-[#5C6661]">
                {fastest.totalDurationMin} min · ₹{fastest.totalFareInr} ·{' '}
                {fastest.totalWalkMeters} m walk
              </div>
            </div>
          )}

          {cheapest && (
            <div className="rounded-[10px] border border-[#DAD6C8] bg-[#FFFFFF] p-4">
              <span className="inline-block rounded-md bg-[#15966A] px-2 py-0.5 text-[11px] font-semibold text-white">
                Cheapest
              </span>
              <div className="mt-2 font-['Manrope'] text-sm font-bold text-[#252B28]">
                {cheapest.title}
              </div>
              <div className="mt-1 text-xs text-[#5C6661]">
                ₹{cheapest.totalFareInr} · {cheapest.totalDurationMin} min ·{' '}
                {cheapest.totalWalkMeters} m walk
              </div>
            </div>
          )}
        </div>
      )}

      {/* Map-First Swiss Grid: Route Cards (Left) + Sticky Interactive Map (Right) */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-['Manrope'] text-lg font-extrabold text-[#173F35]">
              Recommended Routes ({routes.length})
            </h2>
            <span className="text-xs text-[#5C6661]">
              Select any card to highlight on map
            </span>
          </div>

          {multimodalLoading ? (
            <div
              className="space-y-4"
              aria-busy="true"
              aria-label="Loading commute options"
            >
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="gm-card h-36 animate-pulse p-5"
                >
                  <div className="h-4 w-44 rounded bg-[#EBE7DA]" />
                  <div className="mt-3 h-5 w-64 rounded bg-[#EBE7DA]" />
                  <div className="mt-4 h-8 w-full rounded bg-[#F5F3EB]" />
                </div>
              ))}
            </div>
          ) : routes.length === 0 ? (
            <div className="gm-card p-8 text-center">
              <p className="font-['Manrope'] text-base font-bold text-[#252B28]">
                No commute options match your current filters
              </p>
              <p className="mt-1 text-sm text-[#5C6661]">
                Try raising your budget (₹{activeParams.maxBudgetInr}), walking
                limit ({activeParams.maxWalkMeters} m), or enabling more modes.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="gm-btn-primary mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold"
              >
                <RotateCcw className="h-4 w-4" />
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {routes.map((route) => (
                <RouteCard
                  key={route.id}
                  route={route}
                  selected={selectedOptionId === route.id}
                  onSelect={() => {
                    setPmpmlPreviewRoute(null);
                    setSelectedOptionId(route.id);
                  }}
                  onViewDetails={() => {
                    setPmpmlPreviewRoute(null);
                    setSelectedOptionId(route.id);
                    setDetailOption(route);
                  }}
                />
              ))}
            </div>
          )}

          {filteredOut.length > 0 && (
            <details className="gm-card px-4 py-3 text-xs text-[#5C6661]">
              <summary className="cursor-pointer font-semibold text-[#252B28]">
                {filteredOut.length} option(s) excluded by your preferences
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {filteredOut.map((item) => (
                  <li key={item.option_id}>
                    <span className="font-semibold text-[#252B28]">
                      {item.title}:
                    </span>{' '}
                    {item.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        {/* Sticky Interactive Map on Desktop */}
        <div className="lg:sticky lg:top-20">
          <PuneMap
            origin={
              activeParams.originCoords
                ? {
                    label: activeParams.origin,
                    lat: activeParams.originCoords.lat,
                    lon: activeParams.originCoords.lon,
                  }
                : null
            }
            destination={
              activeParams.destinationCoords
                ? {
                    label: activeParams.destination,
                    lat: activeParams.destinationCoords.lat,
                    lon: activeParams.destinationCoords.lon,
                  }
                : null
            }
            pickingTarget={pickingTarget}
            onMapPick={handleMapPick}
            routes={mapRoutes}
            selectedRouteId={activeMapRouteId}
            heightClass="h-80 lg:h-[540px]"
          />
        </div>
      </div>

      {/* Side-by-Side Comparison Table */}
      {!multimodalLoading && routes.length > 1 && (
        <div className="mt-8">
          <ComparisonTable
            routes={routes}
            selectedOptionId={selectedOptionId}
            onSelect={(id) => {
              setPmpmlPreviewRoute(null);
              setSelectedOptionId(id);
            }}
          />
        </div>
      )}

      {/* Nearest PMPML Stand & Bus Numbers Finder */}
      <div className="mt-6">
        <PmpmlFinderPanel
          data={pmpmlData}
          loading={pmpmlLoading}
          error={pmpmlError}
          hasCoordinates={hasCoordinates}
          originLabel={activeParams.origin}
          destinationLabel={activeParams.destination}
          onPreviewOption={handlePreviewPmpmlOption}
        />
      </div>

      {/* Direct Road Route Reference */}
      <div className="mt-6">
        <RoadRoutePanel
          mode={roadMode}
          onModeChange={setRoadMode}
          routes={roadRoutes}
          selectedRouteId={selectedRoadRouteId}
          onSelectRoute={(id) => {
            setSelectedOptionId(null);
            setPmpmlPreviewRoute(null);
            setSelectedRoadRouteId(id);
          }}
          loading={roadLoading}
          error={roadError}
          hasCoordinates={hasCoordinates}
        />
      </div>

      {/* Detailed Journey Modal with Vertical Commute Timeline */}
      <JourneyDetailModal
        route={detailOption}
        origin={
          activeParams.originCoords
            ? {
                label: activeParams.origin,
                lat: activeParams.originCoords.lat,
                lon: activeParams.originCoords.lon,
              }
            : null
        }
        destination={
          activeParams.destinationCoords
            ? {
                label: activeParams.destination,
                lat: activeParams.destinationCoords.lat,
                lon: activeParams.destinationCoords.lon,
              }
            : null
        }
        mapRoute={detailMapRoute}
        onClose={() => setDetailOption(null)}
      />
    </div>
  );
}
