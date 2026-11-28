import React, { useEffect, useState } from 'react';
import { CloudRain, Eye, EyeOff, Leaf, Megaphone, Sun } from 'lucide-react';
import {
  LINE_CONFIGS,
  NCR_LINE_IDS,
  NcrLineId,
  ProvinceRegion,
  WeatherCondition,
} from '../data/transitNetwork';
import { DemandRegime, PHTDateParts } from '../engine/PredictionEngine';
import {
  ULAT_STATUS_META,
  UlatReport,
  formatRelativeAge,
} from '../engine/UlatService';

interface TopHeaderProps {
  pht: PHTDateParts;
  regime: DemandRegime;
  isSimulating: boolean;
  weather: WeatherCondition;
  onWeatherChange: (w: WeatherCondition) => void;
  enabledNcrLines: Record<NcrLineId, boolean>;
  onToggleNcrLine: (lineId: NcrLineId) => void;
  enabledProvinces: Record<ProvinceRegion, boolean>;
  onToggleProvince: (region: ProvinceRegion) => void;
  showTerminals: boolean;
  onToggleTerminals: () => void;
  onToggleSimulator: () => void;
  simulatorOpen: boolean;
  ulatReports: UlatReport[];
  realNowMs: number;
  onOpenUlatFeed: () => void;
}

const PROVINCE_TOGGLES: { id: ProvinceRegion; label: string }[] = [
  { id: 'CAVITE', label: 'Cavite' },
  { id: 'RIZAL', label: 'Rizal' },
  { id: 'BULACAN', label: 'Bulacan' },
];

export const TopHeader: React.FC<TopHeaderProps> = ({
  pht,
  regime,
  isSimulating,
  weather,
  onWeatherChange,
  enabledNcrLines,
  onToggleNcrLine,
  enabledProvinces,
  onToggleProvince,
  showTerminals,
  onToggleTerminals,
  onToggleSimulator,
  simulatorOpen,
  ulatReports,
  realNowMs,
  onOpenUlatFeed,
}) => {
  const [tickerIdx, setTickerIdx] = useState(0);

  useEffect(() => {
    if (ulatReports.length <= 1) return;
    const t = window.setInterval(() => {
      setTickerIdx((i) => (i + 1) % ulatReports.length);
    }, 4500);
    return () => window.clearInterval(t);
  }, [ulatReports.length]);

  const currentReport =
    ulatReports.length > 0
      ? ulatReports[tickerIdx % ulatReports.length]
      : null;

  return (
    <header className="bg-[#FFFDF9] border-b-2 border-[#1C1917] px-3 sm:px-4 py-1.5 shrink-0 z-30 lg:max-h-[76px] flex flex-col justify-center">
      {/* Row 1: Brand + Live Ulat Cycling Ticker + PHT Clock + Time Sim */}
      <div className="flex items-center justify-between gap-2 flex-wrap lg:flex-nowrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="bg-[#1C1917] text-[#FFFDF9] px-2 py-0.5 border border-[#1C1917] shrink-0">
            <span className="font-display text-sm sm:text-base font-bold tracking-wide uppercase leading-none block">
              BIYAHE MANILA
            </span>
          </div>

          {/* Clickable Live Ulat Ticker Pill */}
          <button
            type="button"
            onClick={onOpenUlatFeed}
            className="hidden sm:flex items-center gap-1.5 bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#1C1917] px-2 py-0.5 text-[11px] max-w-[380px] xl:max-w-[480px] cursor-pointer transition-colors"
            title="Open Bayanihan Ulat Live Commuter Feed"
          >
            <Megaphone className="w-3 h-3 text-[#B45309] shrink-0" />
            <span className="font-display font-bold uppercase text-[#1C1917] shrink-0">
              LIVE ULAT ({ulatReports.length})
            </span>
            {currentReport ? (
              <span className="truncate text-[#44403C] font-medium">
                · {ULAT_STATUS_META[currentReport.statusType].emoji}{' '}
                <strong>
                  {LINE_CONFIGS[currentReport.lineId].karatulaCode}{' '}
                  {currentReport.stationName}:
                </strong>{' '}
                {currentReport.note} (
                {formatRelativeAge(currentReport.createdAtMs, realNowMs)})
              </span>
            ) : (
              <span className="truncate text-[#57534E]">
                · Tap to view or post commuter updates
              </span>
            )}
          </button>
        </div>

        {/* Live PHT Clock + Demand Regime + Simulator */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenUlatFeed}
            className="sm:hidden px-2 py-0.5 bg-[#FEF3C7] border border-[#1C1917] text-[10px] font-display font-bold uppercase flex items-center gap-1 cursor-pointer"
          >
            <Megaphone className="w-3 h-3 text-[#B45309]" />
            <span>ULAT ({ulatReports.length})</span>
          </button>

          <div className="flex items-center gap-2 bg-[#F5F1E8] border border-[#1C1917] px-2 py-0.5">
            <span className="font-mono-tabular text-[11px] sm:text-xs font-bold text-[#1C1917]">
              {pht.formattedTime}{' '}
              <span className="text-[9px] text-[#57534E]">PHT</span>
            </span>
            <span className="text-[#78716C] text-[10px] hidden md:inline">
              · {pht.formattedDate}
              {isSimulating ? ' (SIM)' : ''}
            </span>
            <span className="h-3.5 w-[1px] bg-[#1C1917]/25" />
            <span className="font-display text-[11px] font-bold tracking-wider uppercase text-[#1C1917] whitespace-nowrap">
              {regime.shortLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleSimulator}
            className={`px-2 py-0.5 border border-[#1C1917] text-[11px] font-bold uppercase tracking-wide font-display whitespace-nowrap shrink-0 cursor-pointer ${
              simulatorOpen || isSimulating
                ? 'bg-[#D95D1E] text-white'
                : 'bg-[#FFFDF9] text-[#1C1917] hover:bg-[#F5F1E8]'
            }`}
          >
            {isSimulating ? 'Sim Active' : 'Time Sim'}
          </button>
        </div>
      </div>

      {/* Row 2: Slim Filter Strip (NCR Lines + Provinces + Weather) */}
      <div className="mt-1.5 pt-1 border-t border-dashed border-[#1C1917]/25 flex items-center justify-between gap-2 overflow-x-auto manila-scroll">
        <div
          className="flex items-center gap-1 shrink-0"
          role="group"
          aria-label="Transit line and provincial corridor visibility filters"
        >
          {NCR_LINE_IDS.map((lineId) => {
            const cfg = LINE_CONFIGS[lineId];
            const active = enabledNcrLines[lineId];
            return (
              <button
                key={lineId}
                type="button"
                onClick={() => onToggleNcrLine(lineId)}
                aria-pressed={active}
                style={{
                  backgroundColor: active ? cfg.color : '#F5F1E8',
                  color: active ? cfg.textColor : '#57534E',
                }}
                className={`px-1.5 py-0.5 border border-[#1C1917] text-[10px] font-display font-bold tracking-wide uppercase flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? '' : 'opacity-65'
                }`}
              >
                {active ? (
                  <Eye className="w-2.5 h-2.5 shrink-0" />
                ) : (
                  <EyeOff className="w-2.5 h-2.5 shrink-0" />
                )}
                <span>{cfg.karatulaCode}</span>
              </button>
            );
          })}

          <span
            aria-hidden="true"
            className="h-3.5 w-[1px] bg-[#1C1917]/25 mx-0.5"
          />

          {PROVINCE_TOGGLES.map((prov) => {
            const active = enabledProvinces[prov.id];
            return (
              <button
                key={prov.id}
                type="button"
                onClick={() => onToggleProvince(prov.id)}
                aria-pressed={active}
                style={{
                  backgroundColor: active ? '#B45309' : '#F5F1E8',
                  color: active ? '#FFFFFF' : '#57534E',
                }}
                className={`px-1.5 py-0.5 border border-[#1C1917] text-[10px] font-display font-bold tracking-wide uppercase flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? '' : 'opacity-65'
                }`}
              >
                {active ? (
                  <Eye className="w-2.5 h-2.5 shrink-0" />
                ) : (
                  <EyeOff className="w-2.5 h-2.5 shrink-0" />
                )}
                <span>{prov.label}</span>
              </button>
            );
          })}

          <span
            aria-hidden="true"
            className="h-3.5 w-[1px] bg-[#1C1917]/25 mx-0.5"
          />

          <button
            type="button"
            onClick={onToggleTerminals}
            aria-pressed={showTerminals}
            title="Show or hide static Jeepney & Modern PUV Terminal Pins"
            style={{
              backgroundColor: showTerminals ? '#EAB308' : '#F5F1E8',
              color: showTerminals ? '#1C1917' : '#57534E',
            }}
            className={`px-1.5 py-0.5 border border-[#1C1917] text-[10px] font-display font-bold tracking-wide uppercase flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer ${
              showTerminals ? '' : 'opacity-65'
            }`}
          >
            <span>🚐</span>
            <span>Terminals</span>
          </button>
        </div>

        {/* Weather / River Condition Selector */}
        <div
          className="flex items-center gap-0.5 bg-[#F5F1E8] border border-[#1C1917] p-0.5 shrink-0"
          role="group"
          aria-label="Weather and Pasig River condition"
        >
          <button
            type="button"
            onClick={() => onWeatherChange('fair')}
            className={`px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              weather === 'fair'
                ? 'bg-[#1C1917] text-[#FFFDF9]'
                : 'text-[#44403C] hover:text-[#1C1917]'
            }`}
          >
            <Sun className="w-3 h-3" />
            <span>Fair</span>
          </button>
          <button
            type="button"
            onClick={() => onWeatherChange('rain')}
            className={`px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              weather === 'rain'
                ? 'bg-[#0055A5] text-white'
                : 'text-[#44403C] hover:text-[#1C1917]'
            }`}
          >
            <CloudRain className="w-3 h-3" />
            <span>Rain / Habagat</span>
          </button>
          <button
            type="button"
            onClick={() => onWeatherChange('hyacinth')}
            className={`px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              weather === 'hyacinth'
                ? 'bg-[#0E7C7B] text-white'
                : 'text-[#44403C] hover:text-[#1C1917]'
            }`}
          >
            <Leaf className="w-3 h-3" />
            <span>Hyacinth</span>
          </button>
        </div>
      </div>
    </header>
  );
};
