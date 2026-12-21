import { ArrowDown, Clock, IndianRupee } from 'lucide-react';
import type { RouteSegment } from '../types/commute';
import { MODE_HEX, ModeBadge, ProvenanceBadge } from './ModeBadge';

interface CommuteTimelineProps {
  segments: RouteSegment[];
  compact?: boolean;
}

/**
 * GoMitra's signature vertical commute timeline.
 * Renders ordered multimodal segments with colour-coded mode rails,
 * boarding/drop-off points, duration, distance, fare, and provenance labels.
 */
export function CommuteTimeline({
  segments,
  compact = false,
}: CommuteTimelineProps) {
  return (
    <ol className="relative space-y-0" aria-label="Commute journey timeline">
      {segments.map((seg, idx) => {
        const isLast = idx === segments.length - 1;
        const railColor = MODE_HEX[seg.mode];

        return (
          <li key={seg.id} className="relative flex gap-4">
            {/* Vertical mode rail & node */}
            <div className="flex flex-col items-center">
              <span
                className="z-10 mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-white text-[11px] font-bold text-white shadow-xs"
                style={{ backgroundColor: railColor }}
              >
                {idx + 1}
              </span>
              {!isLast && (
                <div
                  className="my-1 w-[3px] flex-1 rounded-full"
                  style={{ backgroundColor: railColor, opacity: 0.45 }}
                />
              )}
            </div>

            {/* Segment content */}
            <div
              className={`min-w-0 flex-1 ${
                isLast ? 'pb-1' : compact ? 'pb-3' : 'pb-5'
              }`}
            >
              <div
                className={`rounded-lg border border-[#DAD6C8] bg-[#FFFFFF] ${
                  compact ? 'p-3' : 'p-4'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <ModeBadge mode={seg.mode} />
                    <ProvenanceBadge provenance={seg.provenance} />
                  </div>
                  <div className="flex items-center gap-3 text-xs font-medium text-[#5C6661]">
                    <span className="inline-flex items-center gap-1 text-[#252B28]">
                      <Clock className="h-3.5 w-3.5 text-[#5C6661]" />
                      {seg.durationMin} min
                    </span>
                    <span>{seg.distanceKm.toFixed(1)} km</span>
                    <span className="inline-flex items-center gap-0.5 font-bold text-[#173F35]">
                      {seg.fareInr === 0 ? (
                        'Free'
                      ) : (
                        <>
                          <IndianRupee className="h-3 w-3" />
                          {seg.fareInr}
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-col gap-1 text-xs sm:text-[13px]">
                  <div className="flex items-start gap-1.5 text-[#252B28]">
                    <span className="font-semibold text-[#5C6661]">From:</span>
                    <span className="font-medium">{seg.fromLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[#5C6661]">
                    <ArrowDown className="h-3 w-3 shrink-0" />
                    <span className="font-semibold">To:</span>
                    <span className="font-medium text-[#252B28]">
                      {seg.toLabel}
                    </span>
                  </div>
                </div>

                {seg.notes && (
                  <p className="mt-2 border-t border-[#EBE7DA] pt-2 text-[11px] text-[#5C6661]">
                    {seg.notes}
                  </p>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
