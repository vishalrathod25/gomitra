import {
  Clock,
  Footprints,
  IndianRupee,
  Repeat,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import type { RouteOption } from '../types/commute';
import type { CalculatedRoute } from '../types/route';
import { CommuteTimeline } from './CommuteTimeline';
import { ProvenanceBadge } from './ModeBadge';
import { PuneMap, type MapPoint } from './PuneMap';

interface JourneyDetailModalProps {
  route: RouteOption | null;
  origin: MapPoint | null;
  destination: MapPoint | null;
  mapRoute: CalculatedRoute | null;
  onClose: () => void;
}

export function JourneyDetailModal({
  route,
  origin,
  destination,
  mapRoute,
  onClose,
}: JourneyDetailModalProps) {
  useEffect(() => {
    if (!route) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [route, onClose]);

  if (!route) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#252B28]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="journey-detail-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[10px] border border-[#DAD6C8] bg-[#F5F3EB] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#DAD6C8] bg-white px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ProvenanceBadge provenance={route.provenance} />
              <span className="text-xs text-[#5C6661]">Journey Details</span>
            </div>
            <h2
              id="journey-detail-title"
              className="mt-1 font-['Manrope'] text-lg font-extrabold text-[#173F35]"
            >
              {route.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close journey details"
            className="rounded-lg border border-[#DAD6C8] p-2 text-[#5C6661] transition-colors hover:bg-[#EEF3EE] hover:text-[#173F35]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="gm-card p-3">
              <div className="flex items-center gap-1.5 text-xs text-[#5C6661]">
                <Clock className="h-3.5 w-3.5 text-[#173F35]" />
                Duration
              </div>
              <div className="mt-1 font-['Manrope'] text-base font-extrabold text-[#252B28]">
                {route.totalDurationMin} min
              </div>
            </div>
            <div className="gm-card p-3">
              <div className="flex items-center gap-1.5 text-xs text-[#5C6661]">
                <IndianRupee className="h-3.5 w-3.5 text-[#15966A]" />
                Est. Fare
              </div>
              <div className="mt-1 font-['Manrope'] text-base font-extrabold text-[#173F35]">
                ₹{route.totalFareInr}
              </div>
            </div>
            <div className="gm-card p-3">
              <div className="flex items-center gap-1.5 text-xs text-[#5C6661]">
                <Footprints className="h-3.5 w-3.5 text-[#64748B]" />
                Walking
              </div>
              <div className="mt-1 font-['Manrope'] text-base font-extrabold text-[#252B28]">
                {route.totalWalkMeters} m
              </div>
            </div>
            <div className="gm-card p-3">
              <div className="flex items-center gap-1.5 text-xs text-[#5C6661]">
                <Repeat className="h-3.5 w-3.5 text-[#E77B45]" />
                Transfers
              </div>
              <div className="mt-1 font-['Manrope'] text-base font-extrabold text-[#252B28]">
                {route.transfers}
              </div>
            </div>
          </div>

          {/* Explanation */}
          <div className="flex items-start gap-2 rounded-lg border border-[#D9E5D9] bg-[#EEF3EE] px-4 py-3 text-xs text-[#173F35] sm:text-sm">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#E77B45]" />
            <p>{route.explanation}</p>
          </div>

          {/* Map Preview */}
          {mapRoute && (
            <PuneMap
              origin={origin}
              destination={destination}
              pickingTarget={null}
              onMapPick={() => {}}
              routes={[mapRoute]}
              selectedRouteId={mapRoute.route_id}
              heightClass="h-64"
            />
          )}

          {/* Signature Vertical Commute Timeline */}
          <div>
            <h3 className="mb-3 font-['Manrope'] text-sm font-bold text-[#173F35]">
              Vertical Commute Timeline
            </h3>
            <CommuteTimeline segments={route.segments} />
          </div>
        </div>
      </div>
    </div>
  );
}
