import { ArrowRight, Compass, History, Layers, MapPin, Route, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ModeBadge, ProvenanceBadge } from '../components/ModeBadge';
import { PuneMap } from '../components/PuneMap';
import { SearchForm } from '../components/SearchForm';
import {
  ALL_TRANSPORT_MODES,
  DEFAULT_SEARCH_PARAMS,
  MODE_METADATA,
} from '../data/mockRoutes';
import type { CommuteSearchParams } from '../types/commute';
import type { LocationResult } from '../types/location';
import {
  addSearchHistory,
  clearSearchHistory,
  loadSavedPreferences,
  loadSearchHistory,
  saveUserPreferences,
  type SearchHistoryItem,
} from '../utils/storage';

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: Compass,
    title: 'Enter trip & preferences',
    description:
      'Search any Pune origin and destination or click on the map. Set departure time, budget cap, walking tolerance, and transfer preference.',
  },
  {
    step: '02',
    icon: Layers,
    title: 'Compare multimodal options',
    description:
      'Evaluate direct rides alongside Walk + Metro, Auto + Metro, PMPML buses (real stops & bus numbers), and Metro + Bus combinations.',
  },
  {
    step: '03',
    icon: Route,
    title: 'Choose with clear reasoning',
    description:
      'See Best Overall, Fastest, and Cheapest badges with transparent scoring weights and explicit Scheduled, Estimated, or Simulated labels.',
  },
];

const POPULAR_DESTINATIONS = [
  {
    name: 'Hinjewadi Phase 2',
    area: 'IT Corridor · Line 3',
    origin: 'COEP Technological University',
    originCoords: { lat: 18.5293, lon: 73.8565 },
    destination: 'Hinjewadi Phase 2 IT Park',
    destinationCoords: { lat: 18.5913, lon: 73.7389 },
  },
  {
    name: 'Pune Railway Station',
    area: 'Central Hub · Aqua Line',
    origin: 'Vanaz Corner, Kothrud',
    originCoords: { lat: 18.5106, lon: 73.8058 },
    destination: 'Pune Railway Station',
    destinationCoords: { lat: 18.5289, lon: 73.8744 },
  },
  {
    name: 'Viman Nagar',
    area: 'East Pune · Airport Road',
    origin: 'Swargate',
    originCoords: { lat: 18.5018, lon: 73.8636 },
    destination: 'Viman Nagar, Pune',
    destinationCoords: { lat: 18.5679, lon: 73.9143 },
  },
  {
    name: 'Shivajinagar',
    area: 'Civic Hub · Interchange',
    origin: 'Deccan Gymkhana',
    originCoords: { lat: 18.5167, lon: 73.8412 },
    destination: 'Shivajinagar',
    destinationCoords: { lat: 18.5308, lon: 73.8475 },
  },
];

export function HomePage() {
  const [searchParams, setSearchParams] = useState<CommuteSearchParams>(() => {
    const saved = loadSavedPreferences();
    return saved ? { ...DEFAULT_SEARCH_PARAMS, ...saved } : DEFAULT_SEARCH_PARAMS;
  });
  const [history, setHistory] = useState<SearchHistoryItem[]>(() =>
    loadSearchHistory()
  );
  const [pickingTarget, setPickingTarget] = useState<
    'origin' | 'destination' | null
  >(null);
  const navigate = useNavigate();

  const handleFindRoute = (params: CommuteSearchParams) => {
    saveUserPreferences(params);
    setHistory(addSearchHistory(params));
    navigate('/results', { state: { searchParams: params } });
  };

  const handleSelectHistory = (item: SearchHistoryItem) => {
    setSearchParams({
      ...searchParams,
      origin: item.origin,
      destination: item.destination,
      originCoords: item.originCoords ?? null,
      destinationCoords: item.destinationCoords ?? null,
      departureTime: item.departureTime || searchParams.departureTime,
    });
  };

  const handleMapPick = (
    target: 'origin' | 'destination',
    loc: LocationResult
  ) => {
    setSearchParams((prev) =>
      target === 'origin'
        ? {
            ...prev,
            origin: loc.name,
            originCoords: { lat: loc.lat, lon: loc.lon },
          }
        : {
            ...prev,
            destination: loc.name,
            destinationCoords: { lat: loc.lat, lon: loc.lon },
          }
    );
    setPickingTarget(null);
  };

  return (
    <div>
      {/* Editorial Hero + Search */}
      <section className="border-b border-[#DAD6C8] bg-[#F5F3EB] py-10 sm:py-14">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
            <div>
              <p className="inline-flex items-center gap-2 rounded-md border border-[#DAD6C8] bg-[#D9E5D9] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#173F35]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E77B45]" />
                Pune Multimodal Commute Advisor
              </p>
              <h1 className="mt-4 font-['Manrope'] text-4xl font-extrabold leading-[1.08] tracking-tight text-[#173F35] sm:text-5xl">
                Move smarter.
                <br />
                Explore Pune.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5C6661]">
                Compare Pune Metro, PMPML buses (with nearest stands and exact
                bus numbers), autos, cabs, bike taxis, and walking in one
                clear decision-making view.
              </p>
            </div>

            <div className="hidden border-l border-[#DAD6C8] pl-8 lg:block">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="font-['Manrope'] text-2xl font-extrabold text-[#173F35]">
                    6
                  </div>
                  <div className="text-xs text-[#5C6661]">
                    Transport modes compared
                  </div>
                </div>
                <div>
                  <div className="font-['Manrope'] text-2xl font-extrabold text-[#173F35]">
                    7,011
                  </div>
                  <div className="text-xs text-[#5C6661]">
                    PMPML stops in static GTFS
                  </div>
                </div>
                <div>
                  <div className="font-['Manrope'] text-2xl font-extrabold text-[#173F35]">
                    346
                  </div>
                  <div className="text-xs text-[#5C6661]">
                    PMPML bus routes mapped
                  </div>
                </div>
                <div>
                  <div className="font-['Manrope'] text-2xl font-extrabold text-[#E77B45]">
                    Honest
                  </div>
                  <div className="text-xs text-[#5C6661]">
                    Scheduled / Estimated labels
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-5">
            <SearchForm
              value={searchParams}
              onChange={setSearchParams}
              onSubmit={handleFindRoute}
              pickingTarget={pickingTarget}
              onPickingTargetChange={setPickingTarget}
            />

            {history.length > 0 && (
              <div className="gm-card flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#173F35]">
                    <History className="h-3.5 w-3.5" />
                    Recent:
                  </span>
                  {history.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectHistory(item)}
                      className="rounded-md border border-[#DAD6C8] bg-[#F5F3EB] px-2.5 py-1 text-xs font-medium text-[#252B28] transition-colors hover:border-[#173F35] hover:bg-[#D9E5D9]"
                    >
                      {item.origin} → {item.destination}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearSearchHistory();
                    setHistory([]);
                  }}
                  aria-label="Clear recent searches"
                  className="inline-flex items-center gap-1 text-[#5C6661] hover:text-[#B8432E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            )}

            <PuneMap
              origin={
                searchParams.originCoords
                  ? {
                      label: searchParams.origin,
                      lat: searchParams.originCoords.lat,
                      lon: searchParams.originCoords.lon,
                    }
                  : null
              }
              destination={
                searchParams.destinationCoords
                  ? {
                      label: searchParams.destination,
                      lat: searchParams.destinationCoords.lat,
                      lon: searchParams.destinationCoords.lon,
                    }
                  : null
              }
              pickingTarget={pickingTarget}
              onMapPick={handleMapPick}
              heightClass="h-80 sm:h-96"
            />
          </div>
        </div>
      </section>

      {/* Popular Pune Destinations */}
      <section className="border-b border-[#DAD6C8] bg-[#FFFFFF] py-12 sm:py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#E77B45]">
                Quick Start
              </p>
              <h2 className="mt-1 font-['Manrope'] text-2xl font-extrabold text-[#173F35] sm:text-3xl">
                Popular Pune Corridors
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#5C6661]">
              Jump straight into common daily commutes across Kothrud,
              Shivajinagar, Swargate, Viman Nagar, and Hinjewadi.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {POPULAR_DESTINATIONS.map((dest) => (
              <button
                key={dest.name}
                type="button"
                onClick={() =>
                  handleFindRoute({
                    ...searchParams,
                    origin: dest.origin,
                    originCoords: dest.originCoords,
                    destination: dest.destination,
                    destinationCoords: dest.destinationCoords,
                  })
                }
                className="group flex flex-col justify-between rounded-[10px] border border-[#DAD6C8] bg-[#F5F3EB]/60 p-5 text-left transition-colors duration-150 hover:border-[#173F35] hover:bg-[#EEF3EE]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <MapPin className="h-4 w-4 text-[#E77B45]" />
                    <ArrowRight className="h-4 w-4 text-[#5C6661] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#173F35]" />
                  </div>
                  <h3 className="mt-3 font-['Manrope'] text-base font-bold text-[#252B28]">
                    {dest.name}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[#5C6661]">
                    {dest.area}
                  </p>
                </div>
                <p className="mt-4 border-t border-[#DAD6C8]/80 pt-2.5 text-[11px] text-[#5C6661]">
                  From {dest.origin}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-12 sm:py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#E77B45]">
              Workflow
            </p>
            <h2 className="mt-1 font-['Manrope'] text-2xl font-extrabold text-[#173F35] sm:text-3xl">
              How GoMitra Works
            </h2>
            <p className="mt-2 text-sm text-[#5C6661] sm:text-base">
              Built as a decision-support companion so you can weigh time, cost,
              walking, and transfers before stepping out.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="gm-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D9E5D9] text-[#173F35]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-['Manrope'] text-2xl font-extrabold text-[#DAD6C8]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 font-['Manrope'] text-base font-bold text-[#252B28]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5C6661]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Supported Transport Modes */}
      <section
        id="supported-modes"
        className="border-t border-[#DAD6C8] bg-[#FFFFFF] py-12 sm:py-16"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#E77B45]">
              Multimodal Network
            </p>
            <h2 className="mt-1 font-['Manrope'] text-2xl font-extrabold text-[#173F35] sm:text-3xl">
              Supported Transport Modes
            </h2>
            <p className="mt-2 text-sm text-[#5C6661] sm:text-base">
              Every estimate carries a clear data-source badge so scheduled,
              estimated, and simulated figures are never confused with live
              quotes.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ALL_TRANSPORT_MODES.map((mode) => {
              const meta = MODE_METADATA[mode];
              return (
                <div
                  key={mode}
                  className="rounded-[10px] border border-[#DAD6C8] bg-[#F5F3EB]/60 p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <ModeBadge mode={mode} />
                    <ProvenanceBadge provenance={meta.defaultProvenance} />
                  </div>
                  <h3 className="mt-3 font-['Manrope'] text-base font-bold text-[#252B28]">
                    {meta.label}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#5C6661]">
                    {meta.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
