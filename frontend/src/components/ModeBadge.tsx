import {
  Bike,
  Bus,
  Car,
  Footprints,
  Navigation,
  TrainFront,
} from 'lucide-react';
import { MODE_METADATA } from '../data/mockRoutes';
import type { DataProvenance, TransportMode } from '../types/commute';

export const MODE_HEX: Record<TransportMode, string> = {
  METRO: '#2563EB',
  BUS: '#D97706',
  AUTO: '#15966A',
  CAB: '#7C5CC4',
  WALK: '#64748B',
  BIKE_TAXI: '#DB5B45',
};

const MODE_STYLE: Record<TransportMode, string> = {
  METRO: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  BUS: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  AUTO: 'bg-[#ECFDF5] text-[#0F7655] border-[#A7F3D0]',
  CAB: 'bg-[#F5F3FF] text-[#6143A8] border-[#DDD6FE]',
  WALK: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  BIKE_TAXI: 'bg-[#FEF2F0] text-[#B8432E] border-[#F8CEC6]',
};

export function ModeIcon({
  mode,
  className = 'h-3.5 w-3.5',
}: {
  mode: TransportMode;
  className?: string;
}) {
  switch (mode) {
    case 'METRO':
      return <TrainFront className={className} />;
    case 'BUS':
      return <Bus className={className} />;
    case 'AUTO':
      return <Navigation className={className} />;
    case 'CAB':
      return <Car className={className} />;
    case 'BIKE_TAXI':
      return <Bike className={className} />;
    case 'WALK':
      return <Footprints className={className} />;
  }
}

export function ModeBadge({ mode }: { mode: TransportMode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${MODE_STYLE[mode]}`}
    >
      <ModeIcon mode={mode} className="h-3.5 w-3.5" />
      {MODE_METADATA[mode].shortLabel}
    </span>
  );
}

const PROVENANCE_STYLE: Record<
  DataProvenance,
  { label: string; dotClass: string; classes: string }
> = {
  LIVE: {
    label: 'Live',
    dotClass: 'bg-[#15966A]',
    classes: 'bg-[#ECFDF5] text-[#0F7655] border-[#A7F3D0]',
  },
  SCHEDULED: {
    label: 'Scheduled',
    dotClass: 'bg-[#2563EB]',
    classes: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  },
  ESTIMATED: {
    label: 'Estimated',
    dotClass: 'bg-[#D97706]',
    classes: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  SIMULATED: {
    label: 'Simulated',
    dotClass: 'bg-[#64748B]',
    classes: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  },
};

export function ProvenanceBadge({ provenance }: { provenance: DataProvenance }) {
  const info = PROVENANCE_STYLE[provenance];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${info.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${info.dotClass}`} />
      {info.label}
    </span>
  );
}
