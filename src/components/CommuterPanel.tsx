import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BookmarkPlus,
  Check,
  Copy,
  Expand,
  Footprints,
  MapPin,
  ShieldCheck,
  Star,
  Ticket,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  CommuterType,
  LINE_CONFIGS,
  LineId,
  WeatherCondition,
} from '../data/transitNetwork';
import { formatPeso } from '../engine/FareCalculator';
import {
  LineOperationalStatus,
  PHTDateParts,
} from '../engine/PredictionEngine';
import {
  ComputedRouteOption,
  LocationEndpoint,
  endpointFromStationId,
} from '../engine/RoutePlanner';
import { NearestTerminalResult } from '../data/jeepneyTerminals';
import { LocationSearchInput } from './LocationSearchInput';

interface SavedSukiRoute {
  id: string;
  label: string;
  origin: LocationEndpoint;
  dest: LocationEndpoint;
}

const SUKI_STORAGE_KEY = 'biyahe_manila_suki_v1';

interface CommuterPanelProps {
  origin: LocationEndpoint;
  dest: LocationEndpoint;
  onOriginChange: (ep: LocationEndpoint) => void;
  onDestChange: (ep: LocationEndpoint) => void;
  onSwapEndpoints: () => void;
  pickingField: 'origin' | 'dest' | null;
  onTogglePickField: (field: 'origin' | 'dest') => void;
  commuterType: CommuterType;
  onCommuterTypeChange: (t: CommuterType) => void;
  routes: ComputedRouteOption[];
  selectedRouteId: string | null;
  onSelectRoute: (id: string) => void;
  lineStatuses: Record<LineId, LineOperationalStatus>;
  pht: PHTDateParts;
  weather: WeatherCondition;
  nearestTerminalSummary: NearestTerminalResult | null;
  onOpenSaanSasakay: () => void;
  onInspectStation: (stationId: string) => void;
}

const MEGA_MANILA_PRESETS = [
  {
    shortLabel: 'SM Bacoor → Katipunan',
    origin: 'CAV-AG-02',
    dest: 'LRT2-10',
  },
  {
    shortLabel: 'Malolos → Ayala',
    origin: 'BUL-MA-06',
    dest: 'MRT3-11',
  },
  {
    shortLabel: 'Antipolo → Escolta',
    origin: 'RIZ-MH-03',
    dest: 'FERRY-01',
  },
  {
    shortLabel: 'SM Dasmariñas → Guadalupe',
    origin: 'CAV-AG-04',
    dest: 'MRT3-09',
  },
];

function formatBiyaheShareText(
  route: ComputedRouteOption,
  origin: LocationEndpoint,
  dest: LocationEndpoint,
  pht: PHTDateParts
): string {
  const lines: string[] = [
    `🚌 BIYAHE MANILA — ${route.badgeTitle}`,
    `📍 ${origin.shortLabel} → ${dest.shortLabel}`,
    `⏱️ ${route.totalMinutes} mins (ETA ${route.arrivalClockTime} PHT · ${pht.formattedDate})`,
    `💳 Fare: ${
      route.beepTotal === 0 ? 'FREE' : formatPeso(route.beepTotal)
    } (Beep/Promo) · SJT: ${formatPeso(route.sjtTotal)}`,
  ];

  if (route.lastTripAlert) {
    lines.push(`${route.lastTripAlert.badgeText}`);
  }

  lines.push('', 'STEPS:');
  route.legs.forEach((leg, idx) => {
    const n = idx + 1;
    if (leg.kind === 'access') {
      lines.push(
        `${n}. [${leg.mode === 'WALK' ? 'WALK' : 'TRICYCLE/JEEP'}] ${
          leg.instruction
        } (${leg.farePeso === 0 ? 'FREE' : formatPeso(leg.farePeso)})`
      );
    } else if (leg.kind === 'transfer') {
      lines.push(`${n}. [TRANSFER] ${leg.description}`);
    } else {
      const cfg = LINE_CONFIGS[leg.lineId];
      lines.push(
        `${n}. [${cfg.karatulaCode}] ${leg.fromStation.shortName} → ${
          leg.toStation.shortName
        } (${leg.waitMinutes + leg.rideMinutes}m · ${
          leg.fare.isFree ? 'FREE' : formatPeso(leg.fare.beepFare)
        }) — ${leg.boardInstruction}`
      );
    }
  });

  if (typeof window !== 'undefined') {
    lines.push('', `🔗 ${window.location.href}`);
  }
  return lines.join('\n');
}

export const CommuterPanel: React.FC<CommuterPanelProps> = ({
  origin,
  dest,
  onOriginChange,
  onDestChange,
  onSwapEndpoints,
  pickingField,
  onTogglePickField,
  commuterType,
  onCommuterTypeChange,
  routes,
  selectedRouteId,
  onSelectRoute,
  lineStatuses,
  pht,
  weather,
  nearestTerminalSummary,
  onOpenSaanSasakay,
  onInspectStation,
}) => {
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [savingSukiOpen, setSavingSukiOpen] = useState(false);
  const [sukiName, setSukiName] = useState('');
  const [sukiRoutes, setSukiRoutes] = useState<SavedSukiRoute[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(SUKI_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(SUKI_STORAGE_KEY, JSON.stringify(sukiRoutes));
    } catch {
      // Ignore storage quota errors
    }
  }, [sukiRoutes]);

  const selectedRoute =
    routes.find((r) => r.id === selectedRouteId) ?? routes[0] ?? null;

  const ferryStatus = lineStatuses.FERRY;

  const handleCopyGuide = async () => {
    if (!selectedRoute) return;
    const text = formatBiyaheShareText(selectedRoute, origin, dest, pht);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedGuide(true);
      window.setTimeout(() => setCopiedGuide(false), 2400);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  };

  const handleSaveSuki = (labelOverride?: string) => {
    const cleanLabel = (
      labelOverride ??
      (sukiName.trim() || `${origin.shortLabel} → ${dest.shortLabel}`)
    ).slice(0, 26);

    const newEntry: SavedSukiRoute = {
      id: `suki-${Date.now()}`,
      label: cleanLabel,
      origin,
      dest,
    };

    setSukiRoutes((prev) => [newEntry, ...prev].slice(0, 4));
    setSukiName('');
    setSavingSukiOpen(false);
  };

  const handleRemoveSuki = (id: string) => {
    setSukiRoutes((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#F5F1E8]">
      {/* Tight Top Input Block */}
      <div className="p-2.5 space-y-1.5 border-b-2 border-[#1C1917] bg-[#FFFDF9] shrink-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#1C1917]">
            Paano Pumunta? · Route Finder
          </h2>
          <div
            className="flex items-center border border-[#1C1917] bg-[#F5F1E8] shrink-0"
            role="group"
            aria-label="Commuter fare category"
          >
            <button
              type="button"
              onClick={() => onCommuterTypeChange('regular')}
              className={`px-1.5 py-0.5 text-[10px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                commuterType === 'regular'
                  ? 'bg-[#1C1917] text-[#FFFDF9]'
                  : 'text-[#44403C] hover:text-[#1C1917]'
              }`}
            >
              <Users className="w-2.5 h-2.5" />
              <span>Regular</span>
            </button>
            <button
              type="button"
              onClick={() => onCommuterTypeChange('concession')}
              className={`px-1.5 py-0.5 text-[10px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                commuterType === 'concession'
                  ? 'bg-[#1B8A3D] text-white'
                  : 'text-[#44403C] hover:text-[#1C1917]'
              }`}
            >
              <UserCheck className="w-2.5 h-2.5" />
              <span>Student/SC/PWD</span>
            </button>
          </div>
        </div>

        {/* Manual Autocomplete + Pin-on-Map Inputs + Swap */}
        <div className="flex items-stretch gap-1.5">
          <div className="flex-1 min-w-0 space-y-1.5">
            <LocationSearchInput
              id="origin-search"
              label="Origin (Pinanggalingan)"
              value={origin}
              onChange={onOriginChange}
              isPickingOnMap={pickingField === 'origin'}
              onTogglePickOnMap={() => onTogglePickField('origin')}
            />
            <LocationSearchInput
              id="dest-search"
              label="Destination (Pupuntahan)"
              value={dest}
              onChange={onDestChange}
              isPickingOnMap={pickingField === 'dest'}
              onTogglePickOnMap={() => onTogglePickField('dest')}
            />
          </div>

          <div className="flex flex-col justify-end pb-0.5">
            <button
              type="button"
              onClick={onSwapEndpoints}
              title="Swap Origin and Destination"
              aria-label="Swap origin and destination"
              className="karatula-btn bg-[#F5F1E8] hover:bg-[#1C1917] hover:text-[#FFFDF9] px-2 h-[58px] flex items-center justify-center cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Saved Suki Routes + Presets in a compact single-row horizontal strip */}
        <div className="flex items-center gap-1 pt-0.5 overflow-x-auto manila-scroll pb-0.5">
          <button
            type="button"
            onClick={() => setSavingSukiOpen((o) => !o)}
            title="Save current Origin → Destination as a 1-tap Suki route (up to 4)"
            className="px-1.5 py-0.5 text-[10px] font-display font-bold uppercase bg-[#FEF3C7] border border-[#1C1917] hover:bg-[#F59E0B] text-[#1C1917] flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookmarkPlus className="w-3 h-3" />
            <span>Save Suki</span>
          </button>

          {sukiRoutes.map((suki) => (
            <div
              key={suki.id}
              className="inline-flex items-center bg-[#1C1917] text-[#FFFDF9] border border-[#1C1917] shrink-0"
            >
              <button
                type="button"
                onClick={() => {
                  onOriginChange(suki.origin);
                  onDestChange(suki.dest);
                }}
                className="px-1.5 py-0.5 text-[10px] font-semibold flex items-center gap-1 hover:text-[#F59E0B] cursor-pointer whitespace-nowrap"
              >
                <Star className="w-2.5 h-2.5 text-[#F59E0B] fill-[#F59E0B]" />
                <span>{suki.label}</span>
              </button>
              <button
                type="button"
                aria-label={`Remove saved route ${suki.label}`}
                onClick={() => handleRemoveSuki(suki.id)}
                className="px-1 py-0.5 text-[10px] text-[#A8A29E] hover:text-white border-l border-white/20 cursor-pointer"
              >
                ×
              </button>
            </div>
          ))}

          {MEGA_MANILA_PRESETS.map((qc) => (
            <button
              key={qc.shortLabel}
              type="button"
              onClick={() => {
                onOriginChange(endpointFromStationId(qc.origin));
                onDestChange(endpointFromStationId(qc.dest));
              }}
              className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#F5F1E8] border border-[#1C1917] hover:bg-[#B45309] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {qc.shortLabel}
            </button>
          ))}
        </div>

        {/* Inline Suki Save Strip (only visible when user clicks Save Suki) */}
        {savingSukiOpen && (
          <div className="bg-[#FEF3C7] border border-[#1C1917] p-1.5 flex items-center gap-1.5 text-[10px]">
            <input
              type="text"
              value={sukiName}
              maxLength={26}
              onChange={(e) => setSukiName(e.target.value)}
              placeholder="e.g. Bahay → Opisina"
              className="flex-1 min-w-0 bg-[#FFFDF9] border border-[#1C1917] px-1.5 py-0.5 text-[11px] font-semibold"
            />
            <button
              type="button"
              onClick={() => handleSaveSuki('Bahay → Opisina')}
              className="px-1.5 py-0.5 bg-[#FFFDF9] border border-[#1C1917] font-bold hover:bg-[#EAE4D7] cursor-pointer whitespace-nowrap"
            >
              Bahay→Opisina
            </button>
            <button
              type="button"
              onClick={() => handleSaveSuki('School → Pauwi')}
              className="px-1.5 py-0.5 bg-[#FFFDF9] border border-[#1C1917] font-bold hover:bg-[#EAE4D7] cursor-pointer whitespace-nowrap"
            >
              School→Pauwi
            </button>
            <button
              type="button"
              onClick={() => handleSaveSuki()}
              className="px-2 py-0.5 bg-[#1C1917] text-white font-bold cursor-pointer"
            >
              Save
            </button>
          </div>
        )}
      </div>

      {/* Horizontal 3-Column Route Comparison Tabs */}
      {routes.length > 0 && (
        <div className="grid grid-cols-3 border-b-2 border-[#1C1917] bg-[#EAE4D7] shrink-0 divide-x-2 divide-[#1C1917]">
          {routes.map((route) => {
            const active = selectedRoute?.id === route.id;
            return (
              <button
                key={route.id}
                type="button"
                onClick={() => onSelectRoute(route.id)}
                className={`px-2 py-1.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1C1917] text-[#FFFDF9]'
                    : 'bg-[#FFFDF9] text-[#1C1917] hover:bg-[#F5F1E8]'
                }`}
              >
                <div className="font-display text-[11px] font-bold uppercase tracking-wide truncate">
                  {route.badgeTitle}
                </div>
                <div className="mt-0.5 flex items-baseline justify-between gap-1 font-mono-tabular">
                  <span className="text-xs font-bold">
                    {route.totalMinutes}m
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      active ? 'text-[#F59E0B]' : 'text-[#0E7C7B]'
                    }`}
                  >
                    {route.beepTotal === 0
                      ? 'FREE'
                      : formatPeso(route.beepTotal)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Compact "Saan Sasakay?" Nearest Jeepney & Karatula Bar (No-Scroll) */}
      {nearestTerminalSummary && (
        <button
          type="button"
          onClick={onOpenSaanSasakay}
          className="w-full px-2.5 py-1.5 bg-[#FEF3C7] hover:bg-[#FDE68A] border-b-2 border-[#1C1917] flex items-center justify-between gap-2 text-left cursor-pointer shrink-0 transition-colors"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-1.5 py-0.5 bg-[#EAB308] text-[#1C1917] border border-[#1C1917] font-display text-[9px] font-bold uppercase shrink-0">
              🚐 SAAN SASAKAY?
            </span>
            <span className="text-[11px] font-bold text-[#1C1917] truncate">
              {nearestTerminalSummary.terminal.name}
            </span>
          </div>
          <span className="font-mono-tabular text-[10px] font-bold text-[#9A3412] shrink-0">
            {nearestTerminalSummary.distanceM < 1000
              ? `${nearestTerminalSummary.distanceM}m`
              : `${(nearestTerminalSummary.distanceM / 1000).toFixed(1)}km`}{' '}
            · {nearestTerminalSummary.walkMinutes}m walk · Karatula →
          </span>
        </button>
      )}

      {/* Selected Route Compact No-Scroll Visual Timeline */}
      <div className="flex-1 min-h-0 flex flex-col justify-between p-2.5 overflow-y-auto lg:overflow-hidden">
        {!selectedRoute ? (
          <div className="karatula-card p-3.5 text-center my-auto">
            <p className="font-display text-sm font-bold uppercase text-[#1C1917]">
              {origin.label === dest.label
                ? 'Choose Different Origin & Destination'
                : 'No Active Transit Route Available'}
            </p>
            <p className="text-xs text-[#57534E] mt-1">
              Type any station, street, or landmark, or click Pin on Map. During
              Owl Service (10:30 PM – 4:30 AM), EDSA Carousel BRT runs 24/7.
            </p>
          </div>
        ) : (
          <>
            <div className="shrink-0">
              {/* Last-Trip Cutoff & "Alis Na!" Departure Countdown Pill */}
              {selectedRoute.lastTripAlert && (
                <div
                  title={selectedRoute.lastTripAlert.detailText}
                  className={`mb-1.5 px-2 py-1 border-2 border-[#1C1917] flex items-center justify-between gap-2 text-[10px] font-bold ${
                    selectedRoute.lastTripAlert.severity === 'urgent'
                      ? 'bg-[#B91C1C] text-white'
                      : 'bg-[#F59E0B] text-[#1C1917]'
                  }`}
                >
                  <span className="flex items-center gap-1 truncate font-display tracking-wide uppercase">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {selectedRoute.lastTripAlert.badgeText}
                    </span>
                  </span>
                  <span className="font-mono-tabular text-[9px] uppercase shrink-0 opacity-95">
                    {selectedRoute.lastTripAlert.severity === 'urgent'
                      ? 'Alis Na!'
                      : 'Night Alt'}
                  </span>
                </div>
              )}

              {/* Selected Route Summary Strip + Copy Biyahe Guide + Full Details */}
              <div className="flex items-center justify-between gap-1.5 mb-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular min-w-0">
                  <span className="font-bold text-[#1C1917] shrink-0">
                    ETA {selectedRoute.arrivalClockTime}
                  </span>
                  <span className="text-[#57534E]">·</span>
                  <span className="flex items-center gap-0.5 text-[#1B8A3D] font-bold truncate">
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    <span>{selectedRoute.confidencePct}%</span>
                  </span>
                  {selectedRoute.hasUlatBypassNote && (
                    <span className="text-[#9A3412] font-bold truncate">
                      · Ulat
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyGuide}
                    title="Copy Messenger/Viber step-by-step Biyahe Guide"
                    className={`px-1.5 py-0.5 border border-[#1C1917] text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      copiedGuide
                        ? 'bg-[#1B8A3D] text-white'
                        : 'bg-[#FEF3C7] hover:bg-[#F59E0B] text-[#1C1917]'
                    }`}
                  >
                    {copiedGuide ? (
                      <>
                        <Check className="w-2.5 h-2.5" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-2.5 h-2.5" />
                        <span>Copy Guide</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailsModalOpen(true)}
                    className="px-1.5 py-0.5 bg-[#FFFDF9] border border-[#1C1917] hover:bg-[#1C1917] hover:text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Expand className="w-2.5 h-2.5" />
                    <span>Full Details</span>
                  </button>
                </div>
              </div>

              {/* Compact Step Cards */}
              <div className="space-y-1.5">
                {selectedRoute.legs.map((leg, idx) => {
                  const stepNum = idx + 1;

                  if (leg.kind === 'access') {
                    return (
                      <div
                        key={`acc-${idx}`}
                        className="bg-[#E6F4F4] border border-[#1C1917] py-1.5 px-2.5 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="inline-flex items-center justify-center w-4 h-4 bg-[#0E7C7B] text-white font-mono-tabular text-[10px] font-bold shrink-0">
                            {stepNum}
                          </span>
                          <span className="px-1 py-0.5 bg-[#0E7C7B] text-white font-display text-[9px] font-bold uppercase shrink-0">
                            {leg.mode === 'WALK' ? 'WALK' : 'TRICYCLE/JEEP'}
                          </span>
                          <span className="font-semibold text-[#1C1917] truncate">
                            {leg.instruction}
                          </span>
                        </div>
                        <span className="font-mono-tabular font-bold text-[#1C1917] shrink-0">
                          {leg.farePeso === 0 ? 'FREE' : formatPeso(leg.farePeso)}
                        </span>
                      </div>
                    );
                  }

                  if (leg.kind === 'transfer') {
                    return (
                      <div
                        key={`tx-${idx}`}
                        className="bg-[#EFE9DC] border border-dashed border-[#1C1917]/60 py-1 px-2.5 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="inline-flex items-center justify-center w-4 h-4 bg-[#1C1917] text-[#FFFDF9] font-mono-tabular text-[10px] font-bold shrink-0">
                            {stepNum}
                          </span>
                          <Footprints className="w-3 h-3 text-[#D95D1E] shrink-0" />
                          <span className="font-semibold text-[#1C1917] truncate">
                            {leg.description} · Tap Out &amp; Re-Enter
                          </span>
                        </div>
                        <span className="font-mono-tabular text-[10px] text-[#57534E] shrink-0">
                          {leg.walkMinutes}m
                        </span>
                      </div>
                    );
                  }

                  const cfg = LINE_CONFIGS[leg.lineId];
                  return (
                    <div
                      key={`ride-${idx}`}
                      className="bg-[#FFFDF9] border border-[#1C1917] py-1.5 px-2.5 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="inline-flex items-center justify-center w-4 h-4 bg-[#1C1917] text-[#FFFDF9] font-mono-tabular text-[10px] font-bold shrink-0">
                            {stepNum}
                          </span>
                          <span
                            style={{
                              backgroundColor: cfg.color,
                              color: cfg.textColor,
                            }}
                            className="px-1.5 py-0.5 font-display text-[9px] font-bold uppercase shrink-0 border border-[#1C1917]"
                          >
                            {cfg.karatulaCode}
                          </span>
                          <span className="font-bold text-[#1C1917] truncate">
                            {leg.fromStation.shortName} →{' '}
                            {leg.toStation.shortName}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono-tabular shrink-0">
                          <span className="text-[#57534E] text-[10px]">
                            {leg.waitMinutes + leg.rideMinutes}m
                          </span>
                          <span className="font-bold text-[#1C1917]">
                            {leg.fare.isFree
                              ? 'FREE'
                              : formatPeso(leg.fare.beepFare)}
                          </span>
                        </div>
                      </div>
                      <div className="mt-0.5 pl-5 flex items-center justify-between gap-2 text-[10px] text-[#44403C]">
                        <span className="truncate">{leg.boardInstruction}</span>
                        <button
                          type="button"
                          onClick={() => onInspectStation(leg.fromStation.id)}
                          className="underline font-semibold text-[#0055A5] shrink-0 cursor-pointer"
                        >
                          Inspect
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Slim Bottom Status Line */}
            <div className="pt-2 mt-2 border-t border-dashed border-[#1C1917]/30 text-[10px] text-[#57534E] flex items-center justify-between gap-2 shrink-0">
              <span className="truncate font-semibold text-[#0E7C7B]">
                Ferry: {ferryStatus.statusText}
              </span>
              <span className="shrink-0 font-mono-tabular">
                {pht.isSunday
                  ? 'Pamilya 1+3 · DOTr 50%'
                  : weather !== 'fair'
                  ? 'Weather Active'
                  : 'DOTr 50% L2/M3'}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Expand Full Details Modal */}
      {detailsModalOpen && selectedRoute && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full Route Ticket Stub Details"
          className="fixed inset-0 z-[900] bg-[#1C1917]/55 flex items-center justify-center p-3"
          onClick={() => setDetailsModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="karatula-card w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden bg-[#FFFDF9]"
          >
            <div className="bg-[#1C1917] text-[#FFFDF9] px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
              <div>
                <div className="font-mono-tabular text-[10px] text-[#F59E0B] uppercase">
                  {selectedRoute.badgeTitle} · {selectedRoute.totalMinutes} MIN ·
                  ETA {selectedRoute.arrivalClockTime}
                </div>
                <h3 className="font-display text-base font-bold uppercase tracking-wide">
                  Full Turn-by-Turn Ticket Stub
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyGuide}
                  className="px-2 py-1 bg-[#F59E0B] text-[#1C1917] text-[11px] font-display font-bold uppercase flex items-center gap-1 cursor-pointer"
                >
                  {copiedGuide ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Biyahe Guide</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDetailsModalOpen(false)}
                  aria-label="Close details"
                  className="p-1 hover:bg-white/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto manila-scroll space-y-3">
              <div className="flex items-center justify-between text-xs border-b border-dashed border-[#1C1917]/35 pb-2">
                <span className="font-mono-tabular font-bold">
                  Beep/Promo: {formatPeso(selectedRoute.beepTotal)} · SJT:{' '}
                  {formatPeso(selectedRoute.sjtTotal)}
                </span>
                <span className="font-mono-tabular text-[#1B8A3D] font-bold">
                  {selectedRoute.confidencePct}% {selectedRoute.confidenceLabel}
                </span>
              </div>

              {selectedRoute.isPamilyaPassEligible && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6B2D8F]">
                  <Ticket className="w-3.5 h-3.5" />
                  <span>Sunday Pamilya Pass 1+3 Eligible on LRT-2</span>
                </div>
              )}

              {selectedRoute.legs.map((leg, idx) => {
                const stepNum = idx + 1;
                if (leg.kind === 'access') {
                  return (
                    <div
                      key={`det-acc-${idx}`}
                      className="bg-[#E6F4F4] border border-[#1C1917] p-2.5 text-xs"
                    >
                      <div className="font-bold text-[#1C1917]">
                        Step {stepNum}: {leg.instruction}
                      </div>
                      <div className="text-[11px] text-[#57534E] mt-0.5">
                        Estimated Access Fare:{' '}
                        {leg.farePeso === 0
                          ? 'FREE'
                          : formatPeso(leg.farePeso)}
                      </div>
                    </div>
                  );
                }
                if (leg.kind === 'transfer') {
                  return (
                    <div
                      key={`det-tx-${idx}`}
                      className="bg-[#F5F1E8] border border-dashed border-[#1C1917] p-2.5 text-xs"
                    >
                      <div className="font-bold text-[#1C1917]">
                        Step {stepNum}: Transfer Walk ({leg.walkMinutes} min)
                      </div>
                      <p className="text-[11px] text-[#44403C] mt-1">
                        {leg.walkthrough}
                      </p>
                      <div className="text-[10px] font-bold text-[#9A3412] mt-1">
                        Tap Out &amp; Re-Enter (Separate Fare System)
                      </div>
                    </div>
                  );
                }

                const cfg = LINE_CONFIGS[leg.lineId];
                return (
                  <div
                    key={`det-ride-${idx}`}
                    className="border border-[#1C1917] p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1C1917]">
                        Step {stepNum}: [{cfg.karatulaCode}]{' '}
                        {leg.boardInstruction}
                      </span>
                      <span className="font-mono-tabular font-bold">
                        {leg.fare.isFree
                          ? 'FREE'
                          : formatPeso(leg.fare.beepFare)}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#44403C]">
                      <strong>Board:</strong> {leg.boardLocation} →{' '}
                      <strong>Alight:</strong> {leg.alightLocation}
                    </div>
                    <div className="text-[11px] text-[#57534E] flex items-center justify-between">
                      <span>
                        {leg.stopCount} stops · {leg.distanceKm} km · Wait ~
                        {leg.waitMinutes}m · Ride {leg.rideMinutes}m
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDetailsModalOpen(false);
                          onInspectStation(leg.fromStation.id);
                        }}
                        className="underline font-semibold text-[#0055A5] flex items-center gap-0.5 cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Inspect</span>
                      </button>
                    </div>
                    <div className="text-[10px] text-[#57534E]">
                      {leg.fare.paymentNote}
                      {leg.fare.discountAppliedLabel
                        ? ` · ${leg.fare.discountAppliedLabel}`
                        : ''}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
