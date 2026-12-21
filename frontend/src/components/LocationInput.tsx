import { Crosshair, Loader2, MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  fetchLocationSuggestions,
  searchPuneLocations,
} from '../api/locations';
import type { LocationResult } from '../types/location';

interface LocationInputProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  coords?: { lat: number; lon: number } | null;
  pinColorClass?: string;
  isPickingOnMap?: boolean;
  onStartMapPick?: () => void;
  onTextChange: (text: string) => void;
  onSelectLocation: (loc: LocationResult) => void;
}

export function LocationInput({
  id,
  label,
  placeholder,
  value,
  coords,
  pinColorClass = 'text-[#173F35]',
  isPickingOnMap = false,
  onStartMapPick,
  onTextChange,
  onSelectLocation,
}: LocationInputProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<LocationResult[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const trimmed = value.trim();
      setLoading(true);
      setError(null);
      try {
        if (trimmed.length < 2) {
          const suggestions = await fetchLocationSuggestions(
            trimmed,
            controller.signal
          );
          setResults(suggestions);
        } else {
          const data = await searchPuneLocations(trimmed, controller.signal);
          setResults(data.results);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to fetch Pune locations right now.'
          );
          setResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  return (
    <div ref={containerRef} className="relative">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-[#252B28]">
          {label}
        </label>
        <div className="flex items-center gap-2">
          {coords && (
            <span className="hidden text-[11px] text-[#5C6661] sm:inline">
              {coords.lat.toFixed(4)}, {coords.lon.toFixed(4)}
            </span>
          )}
          {onStartMapPick && (
            <button
              type="button"
              onClick={onStartMapPick}
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                isPickingOnMap
                  ? 'border-[#173F35] bg-[#173F35] text-white'
                  : 'border-[#DAD6C8] bg-[#F5F3EB] text-[#5C6661] hover:border-[#173F35] hover:text-[#173F35]'
              }`}
            >
              <Crosshair className="h-3 w-3" />
              {isPickingOnMap ? 'Click map…' : 'Pick on map'}
            </button>
          )}
        </div>
      </div>

      <div className="relative">
        <MapPin
          className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${pinColorClass}`}
        />
        <input
          id={id}
          type="text"
          required
          autoComplete="off"
          value={value}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
          onChange={(e) => {
            onTextChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full rounded-lg border border-[#DAD6C8] bg-white py-2.5 pl-9 pr-8 text-sm text-[#252B28] placeholder:text-[#8A928E] outline-none transition-colors duration-150 focus:border-[#173F35] focus:ring-2 focus:ring-[#173F35]/15"
        />
        {loading && (
          <Loader2 className="absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#173F35]" />
        )}
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute z-40 mt-1.5 max-h-64 w-full overflow-y-auto rounded-lg border border-[#DAD6C8] bg-white p-1 shadow-lg"
        >
          {error ? (
            <div className="px-3 py-2.5 text-xs text-[#B8432E]">{error}</div>
          ) : loading && results.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[#5C6661]">
              Searching Pune locations…
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[#5C6661]">
              No matching places found in Pune. Try a landmark or pick on the map.
            </div>
          ) : (
            results.map((item, idx) => (
              <button
                key={`${item.name}-${item.lat}-${item.lon}-${idx}`}
                type="button"
                role="option"
                onClick={() => {
                  onSelectLocation(item);
                  setOpen(false);
                }}
                className="flex w-full items-start justify-between gap-2 rounded-md px-3 py-2 text-left transition-colors duration-150 hover:bg-[#EEF3EE]"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[#252B28]">
                    {item.name}
                  </div>
                  <div className="truncate text-[11px] text-[#5C6661]">
                    {item.display_name}
                  </div>
                </div>
                <span className="shrink-0 rounded border border-[#DAD6C8] bg-[#F5F3EB] px-1.5 py-0.5 text-[10px] font-medium text-[#5C6661]">
                  {item.source === 'pune_presets' ? 'Preset' : item.source}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
