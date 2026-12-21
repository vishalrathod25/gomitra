import { Compass, Database, Scale, ShieldAlert } from 'lucide-react';
import { ProvenanceBadge } from '../components/ModeBadge';

const DATA_SOURCES = [
  {
    source: 'OpenStreetMap & OpenFreeMap',
    usage: 'Interactive vector map tiles centered on Pune',
    provenance: 'LIVE' as const,
  },
  {
    source: 'Photon / Nominatim (OSM)',
    usage: 'Pune-scoped place search and reverse geocoding',
    provenance: 'LIVE' as const,
  },
  {
    source: 'OSRM (routing.openstreetmap.de)',
    usage: 'Road & footpath geometry, distance, and traffic-free duration',
    provenance: 'ESTIMATED' as const,
  },
  {
    source: 'PMPML GTFS (croyla/pmpml-gtfs)',
    usage: '7,011 stops, 346 routes & directional stop order (time-independent)',
    provenance: 'SCHEDULED' as const,
  },
  {
    source: 'Pune Metro Curated Snapshot',
    usage: 'Purple, Aqua & Line 3 stations, Civil Court interchange & slab fares',
    provenance: 'SCHEDULED' as const,
  },
  {
    source: 'Pune RTA Auto Meter Formula',
    usage: '₹30 first 1.5 km + ₹20/km (+25% night surcharge 00:00–05:00)',
    provenance: 'ESTIMATED' as const,
  },
  {
    source: 'Cab / Bike-Taxi Pricing Model',
    usage: 'Base + distance + time formula with peak-hour multiplier',
    provenance: 'SIMULATED' as const,
  },
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-14">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#E77B45]">
          About GoMitra
        </p>
        <h1 className="mt-2 font-['Manrope'] text-3xl font-extrabold text-[#173F35] sm:text-4xl">
          Practical multimodal commute guidance for Pune.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#5C6661]">
          GoMitra is a student research prototype built for{' '}
          <strong className="text-[#252B28]">
            AAVISHKAR 2027 (Engineering &amp; Technology)
          </strong>
          . Instead of forcing commuters to switch between separate apps for
          Metro, buses, autos, and ride-hailing, it brings options into one
          comparable, transparent decision interface.
        </p>
      </div>

      {/* Problem & Solution */}
      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="gm-card p-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FDF1EB] text-[#E77B45]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-['Manrope'] text-lg font-bold text-[#173F35]">
            The Problem
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#5C6661]">
            Urban commuters in Pune have many choices—Pune Metro, PMPML buses,
            auto-rickshaws, cabs, bike taxis, and walking—but information is
            fragmented. Choosing the fastest, cheapest, or least-walking option
            often requires checking multiple apps mentally.
          </p>
        </section>

        <section className="gm-card p-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#D9E5D9] text-[#173F35]">
            <Compass className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-['Manrope'] text-lg font-bold text-[#173F35]">
            GoMitra&apos;s Solution
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#5C6661]">
            GoMitra combines single-mode and multimodal journeys with an
            interactive Pune map, a vertical commute timeline, real PMPML stand
            and bus-number lookup, and honest data-source labels—focusing on
            clear decision support rather than turn-by-turn navigation.
          </p>
        </section>
      </div>

      {/* Recommendation System */}
      <section className="gm-card mt-6 p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <Scale className="h-5 w-5 text-[#173F35]" />
          <h2 className="font-['Manrope'] text-xl font-bold text-[#173F35]">
            How the Recommendation Engine Works
          </h2>
        </div>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#5C6661]">
          Each eligible route is scored using a deterministic, min-max
          normalized weighted sum where{' '}
          <strong className="text-[#252B28]">lower scores are better</strong>:
        </p>
        <div className="mt-4 inline-block rounded-lg border border-[#DAD6C8] bg-[#F5F3EB] px-4 py-2.5 font-mono text-xs font-semibold text-[#173F35] sm:text-sm">
          S(R) = w_t · Time + w_c · Cost + w_w · Walking + w_x · Transfers
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-[#DAD6C8] bg-[#F5F3EB]/70 p-4 text-xs">
            <div className="font-bold text-[#173F35]">Balanced</div>
            <p className="mt-1 text-[#5C6661]">
              Time 40% · Cost 35% · Walking 15% · Transfers 10%
            </p>
          </div>
          <div className="rounded-lg border border-[#DAD6C8] bg-[#F5F3EB]/70 p-4 text-xs">
            <div className="font-bold text-[#2563EB]">Fastest</div>
            <p className="mt-1 text-[#5C6661]">
              Time 65% · Cost 15% · Walking 10% · Transfers 10%
            </p>
          </div>
          <div className="rounded-lg border border-[#DAD6C8] bg-[#F5F3EB]/70 p-4 text-xs">
            <div className="font-bold text-[#15966A]">Cheapest</div>
            <p className="mt-1 text-[#5C6661]">
              Time 20% · Cost 65% · Walking 10% · Transfers 5%
            </p>
          </div>
        </div>
      </section>

      {/* Technology & Data Sources */}
      <section className="gm-card mt-6 overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-[#DAD6C8] bg-[#F5F3EB] px-6 py-4">
          <Database className="h-5 w-5 text-[#173F35]" />
          <h2 className="font-['Manrope'] text-lg font-bold text-[#173F35]">
            Technology &amp; Data Sources
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#EBE7DA] text-left text-sm">
            <thead className="bg-white text-xs text-[#5C6661]">
              <tr>
                <th className="px-6 py-3 font-semibold">Source / Service</th>
                <th className="px-6 py-3 font-semibold">Usage in GoMitra</th>
                <th className="px-6 py-3 font-semibold">Label</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBE7DA] text-xs sm:text-sm">
              {DATA_SOURCES.map((row) => (
                <tr key={row.source}>
                  <td className="px-6 py-3 font-semibold text-[#252B28]">
                    {row.source}
                  </td>
                  <td className="px-6 py-3 text-[#5C6661]">{row.usage}</td>
                  <td className="px-6 py-3">
                    <ProvenanceBadge provenance={row.provenance} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Limitations & Future Scope */}
      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="gm-card p-6">
          <h2 className="font-['Manrope'] text-lg font-bold text-[#173F35]">
            Current Limitations
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[#5C6661]">
            <li>No live GPS tracking or real-time bus arrival feeds.</li>
            <li>
              Ride-hailing prices (Ola, Uber, Rapido) are formula-based
              simulations, not live provider quotes.
            </li>
            <li>
              Public OSRM routing does not reflect real-time Pune traffic
              congestion.
            </li>
            <li>
              PMPML GTFS is a static community snapshot; routes and bus numbers
              can change over time.
            </li>
          </ul>
        </section>

        <section className="gm-card p-6">
          <h2 className="font-['Manrope'] text-lg font-bold text-[#173F35]">
            Future Scope
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[#5C6661]">
            <li>Integrate official GTFS-Realtime feeds when openly available.</li>
            <li>
              Add full street-snapped road geometry for every transit feeder leg.
            </li>
            <li>
              Extend city configuration modules to additional Indian cities
              beyond Pune.
            </li>
            <li>
              Incorporate accessibility preferences and weather-aware walking
              penalties.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
