import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Loader2, MapPin, Search, WifiOff, X } from 'lucide-react';
import { LINE_CONFIGS, STATIONS } from '../data/transitNetwork';
import {
  LocationEndpoint,
  endpointFromStationId,
} from '../engine/RoutePlanner';

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
}

interface CachedOsmPlace {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  savedAtMs: number;
}

const OSM_QUERY_CACHE_KEY = 'biyahe_manila_osm_query_cache_v1';
const OSM_PLACES_CACHE_KEY = 'biyahe_manila_osm_places_v1';

function readCachedQueryMap(): Record<string, NominatimResult[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(OSM_QUERY_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeCachedQuery(q: string, results: NominatimResult[]) {
  if (typeof window === 'undefined' || results.length === 0) return;
  try {
    const map = readCachedQueryMap();
    const key = q.toLowerCase().trim();
    const keys = Object.keys(map);
    if (keys.length >= 50 && !map[key]) {
      delete map[keys[0]];
    }
    map[key] = results;
    window.localStorage.setItem(OSM_QUERY_CACHE_KEY, JSON.stringify(map));

    // Also store individual places for fuzzy offline lookup
    const placesRaw = window.localStorage.getItem(OSM_PLACES_CACHE_KEY);
    const places: CachedOsmPlace[] = placesRaw ? JSON.parse(placesRaw) : [];
    const byId = new Map<number, CachedOsmPlace>();
    for (const p of places) byId.set(p.place_id, p);
    for (const r of results) {
      byId.set(r.place_id, { ...r, savedAtMs: Date.now() });
    }
    const merged = Array.from(byId.values())
      .sort((a, b) => b.savedAtMs - a.savedAtMs)
      .slice(0, 60);
    window.localStorage.setItem(OSM_PLACES_CACHE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota errors
  }
}

function searchOfflineOsmCache(q: string): NominatimResult[] {
  const norm = q.toLowerCase().trim();
  const map = readCachedQueryMap();
  if (map[norm] && map[norm].length > 0) {
    return map[norm];
  }
  if (typeof window === 'undefined') return [];
  try {
    const placesRaw = window.localStorage.getItem(OSM_PLACES_CACHE_KEY);
    if (!placesRaw) return [];
    const places: CachedOsmPlace[] = JSON.parse(placesRaw);
    return places
      .filter((p) => p.display_name.toLowerCase().includes(norm))
      .slice(0, 5);
  } catch {
    return [];
  }
}

interface LocationSearchInputProps {
  id: string;
  label: string;
  value: LocationEndpoint;
  onChange: (endpoint: LocationEndpoint) => void;
  isPickingOnMap: boolean;
  onTogglePickOnMap: () => void;
}

export const LocationSearchInput: React.FC<LocationSearchInputProps> = ({
  id,
  label,
  value,
  onChange,
  isPickingOnMap,
  onTogglePickOnMap,
}) => {
  const [query, setQuery] = useState<string>(value.label);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [osmResults, setOsmResults] = useState<NominatimResult[]>([]);
  const [isSearchingOsm, setIsSearchingOsm] = useState<boolean>(false);
  const [fromOfflineCache, setFromOfflineCache] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setQuery(value.label);
  }, [value]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setQuery(value.label);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [value.label]);

  const trimmed = query.trim();
  const isSameAsCurrent = trimmed === value.label;

  const localMatches =
    trimmed.length === 0 || isSameAsCurrent
      ? STATIONS.slice(0, 8)
      : STATIONS.filter((st) => {
          const q = trimmed.toLowerCase();
          const code = LINE_CONFIGS[st.lineId].karatulaCode.toLowerCase();
          return (
            st.name.toLowerCase().includes(q) ||
            st.shortName.toLowerCase().includes(q) ||
            code.includes(q) ||
            st.region.toLowerCase().includes(q) ||
            st.landmarks.some((l) => l.toLowerCase().includes(q))
          );
        }).slice(0, 7);

  // Debounced 400ms OpenStreetMap Nominatim Geocoder with Offline Fallback Cache
  useEffect(() => {
    if (!isOpen || trimmed.length < 3 || isSameAsCurrent) {
      setOsmResults([]);
      setIsSearchingOsm(false);
      setFromOfflineCache(false);
      return;
    }

    // Immediate offline cache preview while typing
    const cachedImmediate = searchOfflineOsmCache(trimmed);
    if (cachedImmediate.length > 0) {
      setOsmResults(cachedImmediate);
      setFromOfflineCache(true);
    }

    const timer = window.setTimeout(async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const offline = searchOfflineOsmCache(trimmed);
        setOsmResults(offline);
        setFromOfflineCache(true);
        setIsSearchingOsm(false);
        return;
      }

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setIsSearchingOsm(true);

      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=ph&viewbox=120.70,15.05,121.35,14.05&limit=5&q=${encodeURIComponent(
          trimmed
        )}`;
        const res = await fetch(url, {
          signal: ctrl.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error('Geocoder unavailable');
        const data: NominatimResult[] = await res.json();
        if (data.length > 0) {
          writeCachedQuery(trimmed, data);
          setOsmResults(data);
          setFromOfflineCache(false);
        } else {
          const offline = searchOfflineOsmCache(trimmed);
          setOsmResults(offline);
          setFromOfflineCache(offline.length > 0);
        }
      } catch {
        const offline = searchOfflineOsmCache(trimmed);
        setOsmResults(offline);
        setFromOfflineCache(offline.length > 0);
      } finally {
        setIsSearchingOsm(false);
      }
    }, 400);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isOpen, trimmed, isSameAsCurrent]);

  const handleSelectStation = (stationId: string) => {
    const ep = endpointFromStationId(stationId);
    onChange(ep);
    setQuery(ep.label);
    setIsOpen(false);
  };

  const handleSelectOsm = (item: NominatimResult) => {
    writeCachedQuery(trimmed || item.display_name, [item]);
    const parts = item.display_name.split(',').map((s) => s.trim());
    const shortLabel = parts.slice(0, 2).join(', ');
    const fullLabel = parts.slice(0, 3).join(', ');
    const ep: LocationEndpoint = {
      kind: 'custom',
      label: `📍 ${fullLabel}`,
      shortLabel,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
    };
    onChange(ep);
    setQuery(ep.label);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between mb-0.5">
        <label
          htmlFor={id}
          className="block text-[10px] font-bold uppercase tracking-wider text-[#57534E]"
        >
          {label}
        </label>
        {value.kind === 'custom' && (
          <span className="text-[9px] font-mono-tabular font-bold text-[#0E7C7B]">
            CUSTOM PIN ({value.lat.toFixed(3)}, {value.lng.toFixed(3)})
          </span>
        )}
      </div>

      <div className="flex items-stretch gap-1">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3 h-3 text-[#57534E] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id={id}
            type="text"
            value={query}
            onFocus={() => {
              setIsOpen(true);
              if (query === value.label) {
                setQuery('');
              }
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            placeholder="Type station, mall, street, or town..."
            autoComplete="off"
            className="w-full bg-[#F5F1E8] border-2 border-[#1C1917] pl-6 pr-6 py-1 text-xs font-semibold text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#D95D1E]"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search text"
              onClick={() => {
                setQuery('');
                setIsOpen(true);
              }}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onTogglePickOnMap}
          title="Click anywhere on map to set this point"
          className={`px-2 py-1 border-2 border-[#1C1917] text-[10px] font-display font-bold uppercase tracking-wide flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            isPickingOnMap
              ? 'bg-[#D95D1E] text-white'
              : 'bg-[#FFFDF9] text-[#1C1917] hover:bg-[#1C1917] hover:text-white'
          }`}
        >
          <Crosshair className="w-3 h-3" />
          <span>{isPickingOnMap ? 'Click Map' : 'Pin'}</span>
        </button>
      </div>

      {/* Autocomplete Dropdown */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1 z-[600] karatula-card max-h-[250px] overflow-y-auto manila-scroll divide-y divide-[#1C1917]/15">
          {localMatches.length > 0 && (
            <div>
              <div className="px-2.5 py-1 bg-[#EAE4D7] text-[9px] font-bold uppercase tracking-wider text-[#44403C]">
                Built-in Stations &amp; Provincial Hubs
              </div>
              {localMatches.map((st) => {
                const cfg = LINE_CONFIGS[st.lineId];
                return (
                  <button
                    key={st.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectStation(st.id);
                    }}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-[#F5F1E8] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        style={{
                          backgroundColor: cfg.color,
                          color: cfg.textColor,
                        }}
                        className="px-1 py-0.5 text-[9px] font-display font-bold uppercase shrink-0"
                      >
                        {cfg.karatulaCode}
                      </span>
                      <span className="text-xs font-bold text-[#1C1917] truncate">
                        {st.name}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#57534E] shrink-0">
                      {st.region}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {trimmed.length >= 3 && !isSameAsCurrent && (
            <div>
              <div className="px-2.5 py-1 bg-[#E6F4F4] text-[9px] font-bold uppercase tracking-wider text-[#0E7C7B] flex items-center justify-between">
                <span className="flex items-center gap-1">
                  {fromOfflineCache && <WifiOff className="w-2.5 h-2.5" />}
                  <span>
                    {fromOfflineCache
                      ? 'Offline Cached Places'
                      : 'Outside-Zone & Street Places (OpenStreetMap)'}
                  </span>
                </span>
                {isSearchingOsm && (
                  <Loader2 className="w-3 h-3 animate-spin text-[#0E7C7B]" />
                )}
              </div>

              {!isSearchingOsm && osmResults.length === 0 ? (
                <div className="px-2.5 py-2 text-[11px] text-[#57534E]">
                  No external street match found — try another landmark or use{' '}
                  <strong>Pin</strong> on the map.
                </div>
              ) : (
                osmResults.map((item) => {
                  const parts = item.display_name
                    .split(',')
                    .map((s) => s.trim());
                  return (
                    <button
                      key={item.place_id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectOsm(item);
                      }}
                      className="w-full text-left px-2.5 py-1.5 hover:bg-[#F5F1E8] flex items-start gap-1.5 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#0E7C7B] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#1C1917] truncate">
                          {parts[0]}
                        </div>
                        <div className="text-[10px] text-[#57534E] truncate">
                          {parts.slice(1, 4).join(', ')}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
