import React from 'react';
import {
  Compass,
  Footprints,
  Loader2,
  MapPin,
  TrainFront,
  X,
} from 'lucide-react';
import { CommuterType } from '../data/transitNetwork';
import {
  JeepneyTerminal,
  NearestTerminalResult,
} from '../data/jeepneyTerminals';
import { formatPeso } from '../engine/FareCalculator';
import { LocationEndpoint } from '../engine/RoutePlanner';

interface SaanSasakayModalProps {
  isOpen: boolean;
  targetRole: 'origin' | 'dest';
  onChangeTargetRole: (role: 'origin' | 'dest') => void;
  origin: LocationEndpoint;
  dest: LocationEndpoint;
  nearestResults: NearestTerminalResult[];
  isLoadingOverpass: boolean;
  activeWalkTerminalId: string | null;
  commuterType: CommuterType;
  onSelectWalkTerminal: (terminal: JeepneyTerminal) => void;
  onInspectTerminal: (terminal: JeepneyTerminal) => void;
  onClose: () => void;
}

export const SaanSasakayModal: React.FC<SaanSasakayModalProps> = ({
  isOpen,
  targetRole,
  onChangeTargetRole,
  origin,
  dest,
  nearestResults,
  isLoadingOverpass,
  activeWalkTerminalId,
  commuterType,
  onSelectWalkTerminal,
  onInspectTerminal,
  onClose,
}) => {
  if (!isOpen) return null;

  const activeEndpoint = targetRole === 'origin' ? origin : dest;
  const isConcession = commuterType === 'concession';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Saan Sasakay Nearest Terminal and Karatula Finder"
      className="fixed inset-0 z-[900] bg-[#1C1917]/55 flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="karatula-card w-full max-w-2xl max-h-[86vh] flex flex-col overflow-hidden bg-[#F5F1E8]"
      >
        {/* Header */}
        <div className="bg-[#EAB308] text-[#1C1917] px-4 py-2.5 border-b-2 border-[#1C1917] flex items-center justify-between gap-2 shrink-0">
          <div>
            <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider">
              🚐 SAAN SASAKAY? · NEAREST TERMINAL &amp; KARATULA FINDER
            </div>
            <h3 className="font-display text-lg font-bold uppercase tracking-wide leading-tight">
              Nearest Jeepney, Modern PUV &amp; Loading Spots
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Saan Sasakay"
            className="p-1 bg-[#1C1917]/15 hover:bg-[#1C1917]/30 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Origin / Destination Target Switcher */}
        <div className="px-4 py-2 bg-[#FFFDF9] border-b-2 border-[#1C1917] flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-1.5 text-xs min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[#D95D1E] shrink-0" />
            <span className="font-bold text-[#1C1917] truncate">
              Around: {activeEndpoint.shortLabel}
            </span>
            {isLoadingOverpass && (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono-tabular text-[#0E7C7B] shrink-0">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Scanning 1.2km OSM stops...</span>
              </span>
            )}
          </div>

          <div className="flex items-center border-2 border-[#1C1917] bg-[#F5F1E8] shrink-0">
            <button
              type="button"
              onClick={() => onChangeTargetRole('origin')}
              className={`px-2 py-0.5 text-[10px] font-display font-bold uppercase cursor-pointer ${
                targetRole === 'origin'
                  ? 'bg-[#1C1917] text-[#FFFDF9]'
                  : 'text-[#44403C] hover:text-[#1C1917]'
              }`}
            >
              Near Origin
            </button>
            <button
              type="button"
              onClick={() => onChangeTargetRole('dest')}
              className={`px-2 py-0.5 text-[10px] font-display font-bold uppercase cursor-pointer ${
                targetRole === 'dest'
                  ? 'bg-[#D95D1E] text-white'
                  : 'text-[#44403C] hover:text-[#1C1917]'
              }`}
            >
              Near Dest
            </button>
          </div>
        </div>

        {/* Top 3 Nearest Terminals & Karatula Cards */}
        <div className="p-3.5 overflow-y-auto manila-scroll space-y-3">
          {nearestResults.map((item, rank) => {
            const { terminal, distanceM, walkMinutes } = item;
            const isWalkActive = activeWalkTerminalId === terminal.id;
            const isMod = terminal.puvType === 'modern';

            return (
              <div
                key={terminal.id}
                className="karatula-card bg-[#FFFDF9] overflow-hidden"
              >
                {/* Terminal Top Strip */}
                <div className="px-3 py-2 bg-[#F5F1E8] border-b-2 border-[#1C1917] flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 bg-[#1C1917] text-[#FFFDF9] font-mono-tabular text-[10px] font-bold">
                        #{rank + 1} NEAREST
                      </span>
                      <span
                        style={{
                          backgroundColor: isMod ? '#15803D' : '#EAB308',
                          color: isMod ? '#FFFFFF' : '#1C1917',
                        }}
                        className="px-1.5 py-0.5 border border-[#1C1917] font-display text-[10px] font-bold uppercase"
                      >
                        {terminal.isOverpassSpot
                          ? 'OSM LOADING STOP'
                          : isMod
                          ? 'MODERN PUV TERMINAL'
                          : 'JEEPNEY / PUV TERMINAL'}
                      </span>
                      <span className="font-mono-tabular text-[11px] font-bold text-[#0E7C7B]">
                        {distanceM < 1000
                          ? `${distanceM}m`
                          : `${(distanceM / 1000).toFixed(1)} km`}{' '}
                        · {walkMinutes} min walk
                      </span>
                    </div>
                    <h4 className="font-display text-base font-bold uppercase text-[#1C1917] mt-1">
                      {terminal.name}
                    </h4>
                    <p className="text-[11px] text-[#44403C]">
                      📍 {terminal.landmark}
                    </p>
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectWalkTerminal(terminal);
                        onClose();
                      }}
                      className={`px-2 py-1 border border-[#1C1917] text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                        isWalkActive
                          ? 'bg-[#0E7C7B] text-white'
                          : 'bg-[#FFFDF9] hover:bg-[#0E7C7B] hover:text-white text-[#1C1917]'
                      }`}
                    >
                      <Footprints className="w-3 h-3" />
                      <span>Show Walk Path</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onInspectTerminal(terminal);
                        onClose();
                      }}
                      className="px-2 py-1 bg-[#FFFDF9] hover:bg-[#1C1917] hover:text-white border border-[#1C1917] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Compass className="w-3 h-3" />
                      <span>Open on Map</span>
                    </button>
                  </div>
                </div>

                {/* Karatula Signboards */}
                <div className="p-2.5 space-y-2">
                  {terminal.routes.map((rt) => {
                    const isModernRoute = rt.puvMode === 'Modern PUV';
                    const isUvRoute = rt.puvMode === 'UV Express';
                    const badgeBg = isModernRoute
                      ? '#15803D'
                      : isUvRoute
                      ? '#0055A5'
                      : '#EAB308';
                    const badgeText =
                      isModernRoute || isUvRoute ? '#FFFFFF' : '#1C1917';
                    const baseFare = isConcession
                      ? Number((rt.baseFare * 0.8).toFixed(2))
                      : rt.baseFare;
                    const maxFare = isConcession
                      ? Number((rt.maxFare * 0.8).toFixed(2))
                      : rt.maxFare;

                    return (
                      <div
                        key={rt.id}
                        className="border border-[#1C1917] bg-[#FFFDF9]"
                      >
                        <div
                          style={{ backgroundColor: badgeBg, color: badgeText }}
                          className="px-2.5 py-1 border-b border-[#1C1917] flex items-center justify-between gap-2"
                        >
                          <span className="font-display text-xs font-bold uppercase tracking-wide">
                            {rt.karatulaHeader}
                          </span>
                          <span className="px-1.5 py-0.5 bg-[#1C1917] text-white font-mono-tabular text-[9px] font-bold uppercase shrink-0">
                            {rt.puvMode} ·{' '}
                            {baseFare === maxFare
                              ? formatPeso(baseFare)
                              : `${formatPeso(baseFare)}–${formatPeso(maxFare)}`}
                          </span>
                        </div>
                        <div className="px-2.5 py-1.5 text-[11px] space-y-0.5">
                          <div>
                            <span className="font-bold text-[#57534E] text-[10px] uppercase">
                              Via:{' '}
                            </span>
                            <span className="font-semibold text-[#1C1917]">
                              {rt.viaRoads.join(' · ')}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[10px] text-[#44403C]">
                            <span className="flex items-center gap-1">
                              <TrainFront className="w-3 h-3 text-[#0055A5]" />
                              <span>{rt.connectsToHub}</span>
                            </span>
                            <span className="text-[#9A3412] font-semibold">
                              🗣️ {rt.paraPoNote}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
