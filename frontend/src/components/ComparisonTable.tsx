import type { RouteOption } from '../types/commute';
import { ModeBadge, ProvenanceBadge } from './ModeBadge';

interface ComparisonTableProps {
  routes: RouteOption[];
  selectedOptionId: string | null;
  onSelect: (routeId: string) => void;
}

export function ComparisonTable({
  routes,
  selectedOptionId,
  onSelect,
}: ComparisonTableProps) {
  if (routes.length === 0) return null;

  return (
    <div className="gm-card overflow-hidden">
      <div className="border-b border-[#DAD6C8] bg-[#F5F3EB] px-4 py-3">
        <h3 className="font-['Manrope'] text-sm font-bold text-[#173F35]">
          Side-by-Side Comparison
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-[#EBE7DA] text-left text-xs">
          <thead className="bg-[#FFFFFF] text-[#5C6661]">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Route</th>
              <th className="px-4 py-2.5 font-semibold">Modes</th>
              <th className="px-4 py-2.5 font-semibold">Duration</th>
              <th className="px-4 py-2.5 font-semibold">Est. Fare</th>
              <th className="px-4 py-2.5 font-semibold">Walking</th>
              <th className="px-4 py-2.5 font-semibold">Transfers</th>
              <th className="px-4 py-2.5 font-semibold">Data</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBE7DA]">
            {routes.map((route) => {
              const isSelected = route.id === selectedOptionId;
              return (
                <tr
                  key={route.id}
                  onClick={() => onSelect(route.id)}
                  className={`cursor-pointer transition-colors duration-150 ${
                    isSelected ? 'bg-[#D9E5D9]/60' : 'hover:bg-[#F5F3EB]/80'
                  }`}
                >
                  <td className="px-4 py-3 font-semibold text-[#252B28]">
                    {route.title}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {route.modes.map((m, idx) => (
                        <ModeBadge key={`${route.id}-tbl-${m}-${idx}`} mode={m} />
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#252B28]">
                    {route.totalDurationMin} min
                  </td>
                  <td className="px-4 py-3 font-bold text-[#173F35]">
                    ₹{route.totalFareInr}
                  </td>
                  <td className="px-4 py-3 text-[#5C6661]">
                    {route.totalWalkMeters} m
                  </td>
                  <td className="px-4 py-3 text-[#5C6661]">{route.transfers}</td>
                  <td className="px-4 py-3">
                    <ProvenanceBadge provenance={route.provenance} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
