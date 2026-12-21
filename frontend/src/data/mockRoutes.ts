import type {
  CommuteSearchParams,
  PresetTrip,
  RouteHighlightBadge,
  RouteOption,
  TransportMode,
} from '../types/commute';

export const ALL_TRANSPORT_MODES: TransportMode[] = [
  'METRO',
  'BUS',
  'AUTO',
  'CAB',
  'BIKE_TAXI',
  'WALK',
];

export const MODE_METADATA: Record<
  TransportMode,
  {
    label: string;
    shortLabel: string;
    description: string;
    defaultProvenance: 'ESTIMATED' | 'SIMULATED' | 'SCHEDULED';
  }
> = {
  METRO: {
    label: 'Pune Metro',
    shortLabel: 'Metro',
    description: 'Purple, Aqua & Line 3 corridors with Civil Court interchange.',
    defaultProvenance: 'SCHEDULED',
  },
  BUS: {
    label: 'PMPML Bus',
    shortLabel: 'Bus',
    description: 'High-frequency city bus corridors with budget-friendly fares.',
    defaultProvenance: 'ESTIMATED',
  },
  AUTO: {
    label: 'Auto-Rickshaw',
    shortLabel: 'Auto',
    description: 'Metered first/last-mile or direct point-to-point rides.',
    defaultProvenance: 'ESTIMATED',
  },
  CAB: {
    label: 'Cab (Ola / Uber)',
    shortLabel: 'Cab',
    description: 'Direct door-to-door car commute with simulated fare estimates.',
    defaultProvenance: 'SIMULATED',
  },
  BIKE_TAXI: {
    label: 'Bike Taxi (Rapido)',
    shortLabel: 'Bike Taxi',
    description: 'Quick solo two-wheeler option for dense city corridors.',
    defaultProvenance: 'SIMULATED',
  },
  WALK: {
    label: 'Walking',
    shortLabel: 'Walk',
    description: 'Zero-cost access, egress, or short direct trips.',
    defaultProvenance: 'ESTIMATED',
  },
};

export const PUNE_PRESET_TRIPS: PresetTrip[] = [
  {
    label: 'Kothrud → Pune Railway Station',
    origin: 'Vanaz Corner, Kothrud',
    destination: 'Pune Railway Station',
    originCoords: { lat: 18.5106, lon: 73.8058 },
    destinationCoords: { lat: 18.5289, lon: 73.8744 },
  },
  {
    label: 'COEP → Hinjewadi Phase 2',
    origin: 'COEP Technological University, Shivajinagar',
    destination: 'Hinjewadi Phase 2 IT Park',
    originCoords: { lat: 18.5293, lon: 73.8565 },
    destinationCoords: { lat: 18.5913, lon: 73.7389 },
  },
  {
    label: 'Swargate → Viman Nagar',
    origin: 'Swargate Bus Stand',
    destination: 'Viman Nagar, Pune',
    originCoords: { lat: 18.5018, lon: 73.8636 },
    destinationCoords: { lat: 18.5679, lon: 73.9143 },
  },
];

export const DEFAULT_SEARCH_PARAMS: CommuteSearchParams = {
  origin: 'Vanaz Corner, Kothrud',
  destination: 'Pune Railway Station',
  originCoords: { lat: 18.5106, lon: 73.8058 },
  destinationCoords: { lat: 18.5289, lon: 73.8744 },
  departureTime: '09:00',
  maxBudgetInr: 300,
  maxWalkMeters: 1200,
  maxTransfers: null,
  priority: 'BALANCED',
  allowedModes: [...ALL_TRANSPORT_MODES],
};

function buildSampleRoutes(origin: string, destination: string): RouteOption[] {
  const safeOrigin = origin.trim() || 'Origin (Pune)';
  const safeDestination = destination.trim() || 'Destination (Pune)';

  return [
    {
      id: 'route-walk-metro',
      title: 'Walk + Pune Metro (Aqua Line)',
      badges: [],
      totalDurationMin: 34,
      totalFareInr: 25,
      totalWalkMeters: 780,
      transfers: 0,
      modes: ['WALK', 'METRO'],
      provenance: 'ESTIMATED',
      explanation:
        'Avoids central Pune road congestion using the Aqua Line with low cost and predictable travel time.',
      segments: [
        {
          id: 'seg-1',
          mode: 'WALK',
          fromLabel: safeOrigin,
          toLabel: 'Nearest Metro Station',
          durationMin: 6,
          distanceKm: 0.45,
          fareInr: 0,
          provenance: 'ESTIMATED',
          notes: 'Estimated footpath access time',
        },
        {
          id: 'seg-2',
          mode: 'METRO',
          fromLabel: 'Boarding Metro Station',
          toLabel: 'Alighting Metro Station',
          durationMin: 23,
          distanceKm: 9.8,
          fareInr: 25,
          provenance: 'SCHEDULED',
          notes: 'Sample Pune Metro slab fare (demo data)',
        },
        {
          id: 'seg-3',
          mode: 'WALK',
          fromLabel: 'Alighting Metro Station',
          toLabel: safeDestination,
          durationMin: 5,
          distanceKm: 0.33,
          fareInr: 0,
          provenance: 'ESTIMATED',
          notes: 'Last-mile walk to destination',
        },
      ],
    },
    {
      id: 'route-auto-metro',
      title: 'Auto + Pune Metro + Walk',
      badges: [],
      totalDurationMin: 30,
      totalFareInr: 60,
      totalWalkMeters: 300,
      transfers: 1,
      modes: ['AUTO', 'METRO', 'WALK'],
      provenance: 'ESTIMATED',
      explanation:
        'Cuts first-mile walking with a short metered auto feeder while keeping most of the trip on Metro.',
      segments: [
        {
          id: 'seg-4',
          mode: 'AUTO',
          fromLabel: safeOrigin,
          toLabel: 'Nearest Metro Station',
          durationMin: 5,
          distanceKm: 1.4,
          fareInr: 30,
          provenance: 'ESTIMATED',
          notes: 'Base RTA auto meter estimate',
        },
        {
          id: 'seg-5',
          mode: 'METRO',
          fromLabel: 'Boarding Metro Station',
          toLabel: 'Alighting Metro Station',
          durationMin: 21,
          distanceKm: 9.8,
          fareInr: 30,
          provenance: 'SCHEDULED',
          notes: 'Sample Metro travel time',
        },
        {
          id: 'seg-6',
          mode: 'WALK',
          fromLabel: 'Alighting Metro Station',
          toLabel: safeDestination,
          durationMin: 4,
          distanceKm: 0.3,
          fareInr: 0,
          provenance: 'ESTIMATED',
        },
      ],
    },
    {
      id: 'route-walk-bus',
      title: 'Walk + PMPML Direct Bus',
      badges: [],
      totalDurationMin: 48,
      totalFareInr: 20,
      totalWalkMeters: 620,
      transfers: 0,
      modes: ['WALK', 'BUS'],
      provenance: 'ESTIMATED',
      explanation:
        'Lowest out-of-pocket cost option using a direct PMPML corridor, at the expense of higher road travel time.',
      segments: [
        {
          id: 'seg-7',
          mode: 'WALK',
          fromLabel: safeOrigin,
          toLabel: 'Nearest PMPML Stop',
          durationMin: 4,
          distanceKm: 0.32,
          fareInr: 0,
          provenance: 'ESTIMATED',
        },
        {
          id: 'seg-8',
          mode: 'BUS',
          fromLabel: 'Origin Bus Corridor',
          toLabel: 'Destination Bus Stop',
          durationMin: 40,
          distanceKm: 10.2,
          fareInr: 20,
          provenance: 'ESTIMATED',
          notes: 'Demo PMPML corridor fare estimate',
        },
        {
          id: 'seg-9',
          mode: 'WALK',
          fromLabel: 'Destination Bus Stop',
          toLabel: safeDestination,
          durationMin: 4,
          distanceKm: 0.3,
          fareInr: 0,
          provenance: 'ESTIMATED',
        },
      ],
    },
    {
      id: 'route-bike-taxi',
      title: 'Direct Bike Taxi (Rapido Estimate)',
      badges: [],
      totalDurationMin: 26,
      totalFareInr: 105,
      totalWalkMeters: 0,
      transfers: 0,
      modes: ['BIKE_TAXI'],
      provenance: 'SIMULATED',
      explanation:
        'Fastest door-to-door solo option in dense traffic with zero walking or transfers.',
      segments: [
        {
          id: 'seg-10',
          mode: 'BIKE_TAXI',
          fromLabel: safeOrigin,
          toLabel: safeDestination,
          durationMin: 26,
          distanceKm: 10.5,
          fareInr: 105,
          provenance: 'SIMULATED',
          notes: 'Simulated ride-hailing estimate (not a live quote)',
        },
      ],
    },
    {
      id: 'route-direct-auto',
      title: 'Direct Auto-Rickshaw',
      badges: [],
      totalDurationMin: 35,
      totalFareInr: 210,
      totalWalkMeters: 0,
      transfers: 0,
      modes: ['AUTO'],
      provenance: 'ESTIMATED',
      explanation:
        'Convenient door-to-door ride with zero walking and no transfers, priced on Pune RTA meter assumptions.',
      segments: [
        {
          id: 'seg-11',
          mode: 'AUTO',
          fromLabel: safeOrigin,
          toLabel: safeDestination,
          durationMin: 35,
          distanceKm: 10.5,
          fareInr: 210,
          provenance: 'ESTIMATED',
          notes: 'Estimated Pune RTA meter fare',
        },
      ],
    },
    {
      id: 'route-direct-cab',
      title: 'Direct Cab (Ola / Uber Estimate)',
      badges: [],
      totalDurationMin: 33,
      totalFareInr: 285,
      totalWalkMeters: 0,
      transfers: 0,
      modes: ['CAB'],
      provenance: 'SIMULATED',
      explanation:
        'Comfortable direct car ride with zero walking or transfers, suited when comfort outweighs budget.',
      segments: [
        {
          id: 'seg-12',
          mode: 'CAB',
          fromLabel: safeOrigin,
          toLabel: safeDestination,
          durationMin: 33,
          distanceKm: 10.5,
          fareInr: 285,
          provenance: 'SIMULATED',
          notes: 'Simulated cab fare estimate (not a live provider quote)',
        },
      ],
    },
  ];
}

function scoreRoute(route: RouteOption, priority: CommuteSearchParams['priority']): number {
  const normTime = route.totalDurationMin / 60;
  const normCost = route.totalFareInr / 300;
  const normWalk = route.totalWalkMeters / 1500;
  const normTransfers = route.transfers / 3;

  if (priority === 'FASTEST') {
    return 0.65 * normTime + 0.15 * normCost + 0.1 * normWalk + 0.1 * normTransfers;
  }
  if (priority === 'CHEAPEST') {
    return 0.2 * normTime + 0.65 * normCost + 0.1 * normWalk + 0.05 * normTransfers;
  }
  return 0.4 * normTime + 0.35 * normCost + 0.15 * normWalk + 0.1 * normTransfers;
}

export function getMockCommuteOptions(params: CommuteSearchParams): RouteOption[] {
  const candidates = buildSampleRoutes(params.origin, params.destination).filter(
    (route) =>
      route.totalFareInr <= params.maxBudgetInr &&
      route.totalWalkMeters <= params.maxWalkMeters &&
      route.modes.every((mode) => params.allowedModes.includes(mode))
  );

  if (candidates.length === 0) {
    return [];
  }

  const fastestId = [...candidates].sort(
    (a, b) => a.totalDurationMin - b.totalDurationMin
  )[0].id;
  const cheapestId = [...candidates].sort(
    (a, b) => a.totalFareInr - b.totalFareInr
  )[0].id;
  const sorted = [...candidates].sort(
    (a, b) => scoreRoute(a, params.priority) - scoreRoute(b, params.priority)
  );
  const bestOverallId = sorted[0].id;

  return sorted.map((route) => {
    const badges: RouteHighlightBadge[] = [];
    if (route.id === bestOverallId) badges.push('BEST_OVERALL');
    if (route.id === fastestId) badges.push('FASTEST');
    if (route.id === cheapestId) badges.push('CHEAPEST');
    return { ...route, badges };
  });
}
