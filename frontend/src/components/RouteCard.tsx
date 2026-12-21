import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  IndianRupee,
  Repeat,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import type { RouteHighlightBadge, RouteOption } from '../types/commute';
import { CommuteTimeline } from './CommuteTimeline';
import { ModeBadge, ProvenanceBadge } from './ModeBadge';

const HIGHLIGHT_META: Record<
  RouteHighlightBadge,
  { label: string; classes: string }
> = {
  BEST_OVERALL: {
    label: 'Best Overall',
    classes: 'bg-[#173F35] text-white',
  },
  FASTEST: {
    label: 'Fastest',
    classes: 'bg-[#2563EB] text-white',
  },
  CHEAPEST: {
    label: 'Cheapest',
    classes: 'bg-[#15966A] text-white',
  },
  LEAST_WALKING: {
    label: 'Least Walking',
    classes: 'bg-[#64748B] text-white',
  },
  FEWEST_TRANSFERS: {
    label: 'Fewest Transfers',
    classes: 'bg-[#E77B45] text-white',
  },
};

interface RouteCardProps {
  route: RouteOption;
  selected?: boolean;
  onSelect?: () => void;
  onViewDetails?: () => void;
}

export function RouteCard({
  route,
  selected = false,
  onSelect,
  onViewDetails,
}: RouteCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article
      onClick={onSelect}
      className={`rounded-[10px] border bg-white p-5 transition-colors duration-150 ${
        onSelect ? 'cursor-pointer' : ''
      } ${
        selected
          ? 'border-[#173F35] ring-2 ring-[#173F35]/15'
          : 'border-[#DAD6C8] hover:border-[#173F35]/60'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {route.badges.map((badge) => (
              <span
                key={badge}
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${HIGHLIGHT_META[badge].classes}`}
              >
                {HIGHLIGHT_META[badge].label}
              </span>
            ))}
            <ProvenanceBadge provenance={route.provenance} />
          </div>
          <h3 className="font-['Manrope'] text-base font-bold text-[#252B28] sm:text-lg">
            {route.title}
          </h3>
        </div>

        <div className="flex items-baseline gap-4 rounded-lg border border-[#EBE7DA] bg-[#F5F3EB] px-3.5 py-2">
          <div className="text-right">
            <div className="flex items-center justify-end gap-1 font-['Manrope'] text-lg font-extrabold text-[#252B28]">
              <Clock className="h-4 w-4 text-[#173F35]" />
              {route.totalDurationMin}
              <span className="text-xs font-semibold text-[#5C6661]">min</span>
            </div>
            <div className="text-[11px] text-[#5C6661]">Duration</div>
          </div>
          <div className="h-8 w-px bg-[#DAD6C8]" />
          <div className="text-right">
            <div className="flex items-center justify-end gap-0.5 font-['Manrope'] text-lg font-extrabold text-[#173F35]">
              <IndianRupee className="h-4 w-4" />
              {route.totalFareInr}
            </div>
            <div className="text-[11px] text-[#5C6661]">Est. fare</div>
          </div>
        </div>
      </div>

      {/* Mode Sequence & Quick Stats */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-[#EBE7DA] py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {route.modes.map((mode, idx) => (
            <span
              key={`${route.id}-${mode}-${idx}`}
              className="inline-flex items-center gap-1.5"
            >
              <ModeBadge mode={mode} />
              {idx < route.modes.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-[#8A928E]" />
              )}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-[#5C6661]">
          <span className="inline-flex items-center gap-1">
            <Footprints className="h-3.5 w-3.5" />
            {route.totalWalkMeters} m walk
          </span>
          <span className="inline-flex items-center gap-1">
            <Repeat className="h-3.5 w-3.5" />
            {route.transfers} {route.transfers === 1 ? 'transfer' : 'transfers'}
          </span>
        </div>
      </div>

      {/* Why Recommended */}
      <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#EEF3EE] px-3.5 py-2.5 text-xs text-[#173F35]">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E77B45]" />
        <p>{route.explanation}</p>
      </div>

      {/* Actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((prev) => !prev);
          }}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#173F35] hover:underline"
        >
          {expanded ? (
            <>
              Hide timeline <ChevronUp className="h-4 w-4" />
            </>
          ) : (
            <>
              View timeline ({route.segments.length} steps){' '}
              <ChevronDown className="h-4 w-4" />
            </>
          )}
        </button>

        {onViewDetails && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails();
            }}
            className="gm-btn-secondary px-3 py-1.5 text-xs font-semibold text-[#173F35]"
          >
            Journey Details
          </button>
        )}
      </div>

      {expanded && (
        <div className="mt-4 border-t border-[#EBE7DA] pt-4">
          <CommuteTimeline segments={route.segments} compact />
        </div>
      )}
    </article>
  );
}
