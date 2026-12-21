import {
  ArrowLeftRight,
  Clock,
  IndianRupee,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { type FormEvent } from 'react';
import {
  ALL_TRANSPORT_MODES,
  MODE_METADATA,
  PUNE_PRESET_TRIPS,
} from '../data/mockRoutes';
import type {
  CommuteSearchParams,
  PriorityMode,
  TransportMode,
} from '../types/commute';
import { LocationInput } from './LocationInput';
import { ModeIcon } from './ModeBadge';

interface SearchFormProps {
  value: CommuteSearchParams;
  onChange: (next: CommuteSearchParams) => void;
  onSubmit: (params: CommuteSearchParams) => void;
  submitLabel?: string;
  pickingTarget?: 'origin' | 'destination' | null;
  onPickingTargetChange?: (target: 'origin' | 'destination' | null) => void;
}

const PRIORITY_OPTIONS: { value: PriorityMode; label: string }[] = [
  { value: 'BALANCED', label: 'Balanced' },
  { value: 'FASTEST', label: 'Fastest' },
  { value: 'CHEAPEST', label: 'Cheapest' },
];

export function SearchForm({
  value,
  onChange,
  onSubmit,
  submitLabel = 'Find My Route',
  pickingTarget = null,
  onPickingTargetChange,
}: SearchFormProps) {
  const handleSwap = () => {
    onChange({
      ...value,
      origin: value.destination,
      destination: value.origin,
      originCoords: value.destinationCoords ?? null,
      destinationCoords: value.originCoords ?? null,
    });
  };

  const toggleMode = (mode: TransportMode) => {
    const exists = value.allowedModes.includes(mode);
    const nextModes = exists
      ? value.allowedModes.filter((m) => m !== mode)
      : [...value.allowedModes, mode];
    onChange({ ...value, allowedModes: nextModes });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(value);
  };

  return (
    <form onSubmit={handleSubmit} className="gm-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EBE7DA] pb-3">
        <h2 className="font-['Manrope'] text-sm font-bold text-[#173F35]">
          Plan Your Pune Commute
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {PUNE_PRESET_TRIPS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  origin: preset.origin,
                  destination: preset.destination,
                  originCoords: preset.originCoords,
                  destinationCoords: preset.destinationCoords,
                })
              }
              className="rounded-md border border-[#DAD6C8] bg-[#F5F3EB] px-2.5 py-1 text-[11px] font-medium text-[#252B28] transition-colors duration-150 hover:border-[#173F35] hover:bg-[#D9E5D9] hover:text-[#173F35]"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Origin & Destination */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-end">
        <LocationInput
          id="origin-input"
          label="Origin"
          placeholder="Search Pune origin (e.g., COEP, Kothrud)"
          value={value.origin}
          coords={value.originCoords}
          pinColorClass="text-[#173F35]"
          isPickingOnMap={pickingTarget === 'origin'}
          onStartMapPick={
            onPickingTargetChange
              ? () =>
                  onPickingTargetChange(
                    pickingTarget === 'origin' ? null : 'origin'
                  )
              : undefined
          }
          onTextChange={(text) =>
            onChange({ ...value, origin: text, originCoords: null })
          }
          onSelectLocation={(loc) => {
            onChange({
              ...value,
              origin: loc.name,
              originCoords: { lat: loc.lat, lon: loc.lon },
            });
            onPickingTargetChange?.(null);
          }}
        />

        <button
          type="button"
          onClick={handleSwap}
          aria-label="Swap origin and destination"
          className="flex h-10 w-10 items-center justify-center self-center rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] text-[#252B28] transition-colors duration-150 hover:border-[#173F35] hover:bg-[#D9E5D9] hover:text-[#173F35] md:mb-0.5"
        >
          <ArrowLeftRight className="h-4 w-4" />
        </button>

        <LocationInput
          id="destination-input"
          label="Destination"
          placeholder="Search Pune destination (e.g., Hinjewadi, Swargate)"
          value={value.destination}
          coords={value.destinationCoords}
          pinColorClass="text-[#E77B45]"
          isPickingOnMap={pickingTarget === 'destination'}
          onStartMapPick={
            onPickingTargetChange
              ? () =>
                  onPickingTargetChange(
                    pickingTarget === 'destination' ? null : 'destination'
                  )
              : undefined
          }
          onTextChange={(text) =>
            onChange({ ...value, destination: text, destinationCoords: null })
          }
          onSelectLocation={(loc) => {
            onChange({
              ...value,
              destination: loc.name,
              destinationCoords: { lat: loc.lat, lon: loc.lon },
            });
            onPickingTargetChange?.(null);
          }}
        />
      </div>

      {/* Departure, Budget, Max Walk, Max Transfers, Priority */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label
            htmlFor="departure-input"
            className="mb-1.5 block text-xs font-semibold text-[#252B28]"
          >
            Departure Time
          </label>
          <div className="relative">
            <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6661]" />
            <input
              id="departure-input"
              type="time"
              value={value.departureTime}
              onChange={(e) =>
                onChange({ ...value, departureTime: e.target.value })
              }
              className="w-full rounded-lg border border-[#DAD6C8] bg-white py-2 pl-9 pr-3 text-sm text-[#252B28] outline-none transition-colors focus:border-[#173F35] focus:ring-2 focus:ring-[#173F35]/15"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="budget-input"
            className="mb-1.5 block text-xs font-semibold text-[#252B28]"
          >
            Max Budget (₹)
          </label>
          <div className="relative">
            <IndianRupee className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6661]" />
            <input
              id="budget-input"
              type="number"
              min={10}
              max={2000}
              step={10}
              value={value.maxBudgetInr}
              onChange={(e) =>
                onChange({
                  ...value,
                  maxBudgetInr: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-full rounded-lg border border-[#DAD6C8] bg-white py-2 pl-9 pr-3 text-sm text-[#252B28] outline-none transition-colors focus:border-[#173F35] focus:ring-2 focus:ring-[#173F35]/15"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="walk-input"
            className="mb-1.5 block text-xs font-semibold text-[#252B28]"
          >
            Max Walking
          </label>
          <div className="relative">
            <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6661]" />
            <select
              id="walk-input"
              value={value.maxWalkMeters}
              onChange={(e) =>
                onChange({ ...value, maxWalkMeters: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-[#DAD6C8] bg-white py-2 pl-9 pr-3 text-sm text-[#252B28] outline-none transition-colors focus:border-[#173F35] focus:ring-2 focus:ring-[#173F35]/15"
            >
              <option value={300}>Up to 300 m</option>
              <option value={600}>Up to 600 m</option>
              <option value={1200}>Up to 1,200 m</option>
              <option value={2500}>Up to 2,500 m</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="transfers-input"
            className="mb-1.5 block text-xs font-semibold text-[#252B28]"
          >
            Max Transfers
          </label>
          <select
            id="transfers-input"
            value={
              value.maxTransfers === null || value.maxTransfers === undefined
                ? 'any'
                : String(value.maxTransfers)
            }
            onChange={(e) =>
              onChange({
                ...value,
                maxTransfers:
                  e.target.value === 'any' ? null : Number(e.target.value),
              })
            }
            className="w-full rounded-lg border border-[#DAD6C8] bg-white px-3 py-2 text-sm text-[#252B28] outline-none transition-colors focus:border-[#173F35] focus:ring-2 focus:ring-[#173F35]/15"
          >
            <option value="any">Any transfers</option>
            <option value="0">Direct (0)</option>
            <option value="1">Up to 1</option>
            <option value="2">Up to 2</option>
          </select>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#252B28]">
            Priority
          </span>
          <div className="grid grid-cols-3 rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] p-0.5">
            {PRIORITY_OPTIONS.map((opt) => {
              const active = value.priority === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ ...value, priority: opt.value })}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors duration-150 ${
                    active
                      ? 'bg-[#173F35] text-white'
                      : 'text-[#5C6661] hover:text-[#173F35]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Transport Modes & Submit */}
      <div className="mt-4 flex flex-col gap-3 border-t border-[#EBE7DA] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-[#5C6661]">
            Modes:
          </span>
          {ALL_TRANSPORT_MODES.map((mode) => {
            const selected = value.allowedModes.includes(mode);
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleMode(mode)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  selected
                    ? 'border-[#173F35] bg-[#D9E5D9] text-[#173F35]'
                    : 'border-[#DAD6C8] bg-white text-[#5C6661] hover:border-[#173F35]'
                }`}
              >
                <ModeIcon mode={mode} className="h-3.5 w-3.5" />
                {MODE_METADATA[mode].shortLabel}
              </button>
            );
          })}
        </div>

        <button
          type="submit"
          className="gm-btn-primary inline-flex shrink-0 items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold"
        >
          <Search className="h-4 w-4" />
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
