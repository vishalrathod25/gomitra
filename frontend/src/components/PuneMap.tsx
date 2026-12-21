import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import { reverseGeocodeLocation } from '../api/locations';
import type { LocationResult } from '../types/location';
import type { CalculatedRoute } from '../types/route';

export interface MapPoint {
  label: string;
  lat: number;
  lon: number;
}

interface PuneMapProps {
  origin: MapPoint | null;
  destination: MapPoint | null;
  pickingTarget: 'origin' | 'destination' | null;
  onMapPick: (target: 'origin' | 'destination', loc: LocationResult) => void;
  routes?: CalculatedRoute[];
  selectedRouteId?: string | null;
  heightClass?: string;
}

const PUNE_CENTER: [number, number] = [73.8567, 18.5204];
const OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const ALT_SOURCE_ID = 'gomitra-alt-routes';
const ALT_LAYER_ID = 'gomitra-alt-routes-layer';
const SELECTED_SOURCE_ID = 'gomitra-selected-route';
const SELECTED_LAYER_ID = 'gomitra-selected-route-layer';

function createPinElement(kind: 'start' | 'end'): HTMLDivElement {
  const isStart = kind === 'start';
  const bg = isStart ? '#173F35' : '#E77B45';
  const badgeText = isStart ? 'START' : 'END';
  const letter = isStart ? 'A' : 'B';

  const wrapper = document.createElement('div');
  wrapper.style.display = 'flex';
  wrapper.style.flexDirection = 'column';
  wrapper.style.alignItems = 'center';
  wrapper.style.pointerEvents = 'auto';
  wrapper.style.cursor = 'pointer';

  const label = document.createElement('span');
  label.textContent = badgeText;
  label.style.background = bg;
  label.style.color = '#FFFFFF';
  label.style.fontSize = '10px';
  label.style.fontWeight = '700';
  label.style.letterSpacing = '0.04em';
  label.style.padding = '2px 6px';
  label.style.borderRadius = '4px';
  label.style.marginBottom = '3px';
  label.style.border = '1.5px solid #FFFFFF';
  label.style.boxShadow = '0 2px 6px rgba(0,0,0,0.28)';

  const circle = document.createElement('div');
  circle.textContent = letter;
  circle.style.width = '30px';
  circle.style.height = '30px';
  circle.style.borderRadius = '9999px';
  circle.style.background = bg;
  circle.style.color = '#FFFFFF';
  circle.style.fontWeight = '800';
  circle.style.fontSize = '14px';
  circle.style.display = 'flex';
  circle.style.alignItems = 'center';
  circle.style.justifyContent = 'center';
  circle.style.border = '3px solid #FFFFFF';
  circle.style.boxShadow = `0 0 0 3px ${bg}44, 0 4px 10px rgba(0,0,0,0.32)`;

  const pointer = document.createElement('div');
  pointer.style.width = '0';
  pointer.style.height = '0';
  pointer.style.borderLeft = '6px solid transparent';
  pointer.style.borderRight = '6px solid transparent';
  pointer.style.borderTop = `8px solid ${bg}`;
  pointer.style.marginTop = '-1px';
  pointer.style.filter = 'drop-shadow(0 2px 2px rgba(0,0,0,0.25))';

  wrapper.appendChild(label);
  wrapper.appendChild(circle);
  wrapper.appendChild(pointer);
  return wrapper;
}

export function PuneMap({
  origin,
  destination,
  pickingTarget,
  onMapPick,
  routes = [],
  selectedRouteId = null,
  heightClass = 'h-72 sm:h-80',
}: PuneMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const originMarkerRef = useRef<maplibregl.Marker | null>(null);
  const destMarkerRef = useRef<maplibregl.Marker | null>(null);
  const pickingRef = useRef(pickingTarget);
  const onMapPickRef = useRef(onMapPick);

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [reverseStatus, setReverseStatus] = useState<string | null>(null);

  pickingRef.current = pickingTarget;
  onMapPickRef.current = onMapPick;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: OPENFREEMAP_STYLE,
        center: PUNE_CENTER,
        zoom: 12,
      });
    } catch {
      setMapError('Unable to initialize MapLibre map in this browser.');
      return;
    }

    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    map.on('load', () => {
      setMapReady(true);
    });

    map.on('error', () => {
      setMapError(
        'Map tiles could not be loaded (check internet connection). Location search still works.'
      );
    });

    map.on('click', async (event) => {
      const target = pickingRef.current;
      if (!target) return;

      const { lat, lng } = event.lngLat;
      setReverseStatus(
        `Resolving ${target} at ${lat.toFixed(4)}, ${lng.toFixed(4)}…`
      );
      try {
        const res = await reverseGeocodeLocation(lat, lng);
        onMapPickRef.current(target, res.result);
        setReverseStatus(null);
      } catch {
        onMapPickRef.current(target, {
          name: `Pinned ${target === 'origin' ? 'Origin' : 'Destination'}`,
          display_name: `Pune (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          lat,
          lon: lng,
          source: 'pune_presets',
        });
        setReverseStatus(
          'Reverse geocoding unavailable; saved exact map coordinates.'
        );
      }
    });

    mapRef.current = map;
    return () => {
      setMapReady(false);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Markers & bounds for origin/destination
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (origin) {
      if (!originMarkerRef.current) {
        originMarkerRef.current = new maplibregl.Marker({
          element: createPinElement('start'),
          anchor: 'bottom',
        })
          .setLngLat([origin.lon, origin.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 36 }).setText(`Start: ${origin.label}`)
          )
          .addTo(map);
      } else {
        originMarkerRef.current
          .setLngLat([origin.lon, origin.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 36 }).setText(`Start: ${origin.label}`)
          );
      }
    } else {
      originMarkerRef.current?.remove();
      originMarkerRef.current = null;
    }

    if (destination) {
      if (!destMarkerRef.current) {
        destMarkerRef.current = new maplibregl.Marker({
          element: createPinElement('end'),
          anchor: 'bottom',
        })
          .setLngLat([destination.lon, destination.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 36 }).setText(
              `End: ${destination.label}`
            )
          )
          .addTo(map);
      } else {
        destMarkerRef.current
          .setLngLat([destination.lon, destination.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 36 }).setText(
              `End: ${destination.label}`
            )
          );
      }
    } else {
      destMarkerRef.current?.remove();
      destMarkerRef.current = null;
    }

    if (routes.length === 0) {
      if (origin && destination) {
        const bounds = new maplibregl.LngLatBounds(
          [origin.lon, origin.lat],
          [origin.lon, origin.lat]
        );
        bounds.extend([destination.lon, destination.lat]);
        map.fitBounds(bounds, { padding: 64, maxZoom: 14, duration: 600 });
      } else if (origin) {
        map.flyTo({
          center: [origin.lon, origin.lat],
          zoom: 13.5,
          duration: 500,
        });
      } else if (destination) {
        map.flyTo({
          center: [destination.lon, destination.lat],
          zoom: 13.5,
          duration: 500,
        });
      }
    }
  }, [origin, destination, routes.length]);

  // Render calculated routes & alternatives
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const selected =
      routes.find((r) => r.route_id === selectedRouteId) ?? routes[0] ?? null;
    const alternatives = routes.filter(
      (r) => !selected || r.route_id !== selected.route_id
    );

    const altGeoJson: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: alternatives.map((r) => ({
        type: 'Feature',
        properties: { route_id: r.route_id },
        geometry: r.geometry,
      })),
    };

    const selectedGeoJson: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: selected
        ? [
            {
              type: 'Feature',
              properties: { route_id: selected.route_id },
              geometry: selected.geometry,
            },
          ]
        : [],
    };

    const altSource = map.getSource(ALT_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (altSource) {
      altSource.setData(altGeoJson);
    } else {
      map.addSource(ALT_SOURCE_ID, { type: 'geojson', data: altGeoJson });
      map.addLayer({
        id: ALT_LAYER_ID,
        type: 'line',
        source: ALT_SOURCE_ID,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#64748b',
          'line-width': 4,
          'line-opacity': 0.65,
          'line-dasharray': [2, 1.5],
        },
      });
    }

    const selSource = map.getSource(SELECTED_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (selSource) {
      selSource.setData(selectedGeoJson);
    } else {
      map.addSource(SELECTED_SOURCE_ID, {
        type: 'geojson',
        data: selectedGeoJson,
      });
      map.addLayer({
        id: SELECTED_LAYER_ID,
        type: 'line',
        source: SELECTED_SOURCE_ID,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#173F35',
          'line-width': 5.5,
          'line-opacity': 0.92,
        },
      });
    }

    if (selected && selected.geometry.coordinates.length >= 2) {
      const coords = selected.geometry.coordinates;
      const bounds = new maplibregl.LngLatBounds(coords[0], coords[0]);
      for (const c of coords) {
        bounds.extend(c);
      }
      map.fitBounds(bounds, { padding: 56, maxZoom: 15, duration: 600 });
    }
  }, [mapReady, routes, selectedRouteId]);

  return (
    <div className="gm-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DAD6C8] bg-[#F5F3EB] px-4 py-2.5 text-xs">
        <div className="font-semibold text-[#252B28]">
          {pickingTarget ? (
            <span className="text-[#173F35]">
              Click anywhere on the Pune map to set your {pickingTarget}
            </span>
          ) : (
            'Interactive Pune Map (OpenStreetMap)'
          )}
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium text-[#5C6661]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#173F35]" />
            Origin / Route
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E77B45]" />
            Destination
          </span>
          {routes.length > 1 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 border-t-2 border-dashed border-[#64748B]" />
              Alternative
            </span>
          )}
        </div>
      </div>

      {reverseStatus && (
        <div className="border-b border-[#DAD6C8] bg-[#EEF3EE] px-4 py-1.5 text-xs text-[#173F35]">
          {reverseStatus}
        </div>
      )}

      {mapError && (
        <div className="border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-xs text-[#B45309]">
          {mapError}
        </div>
      )}

      <div
        ref={containerRef}
        className={`${heightClass} w-full ${pickingTarget ? 'cursor-crosshair' : ''}`}
      />
    </div>
  );
}
