import React from 'react';
import {
  Clock,
  Compass,
  Footprints,
  MapPin,
  TrainFront,
  X,
} from 'lucide-react';
import { CommuterType } from '../data/transitNetwork';
import { JeepneyTerminal } from '../data/jeepneyTerminals';
import { formatPeso } from '../engine/FareCalculator';

interface TerminalInspectorProps {
  terminal: JeepneyTerminal;
  commuterType: CommuterType;
  walkDistanceM?: number;
  walkMinutes?: number;
  onClose: () => void;
  onSetOrigin: (terminal: JeepneyTerminal) => void;
  onSetDestination: (terminal: JeepneyTerminal) => void;
  onShowWalkPath: (terminal: JeepneyTerminal) => void;
  onInspectHubStation?: (stationId: string) => void;
}

export const TerminalInspector: React.FC<TerminalInspectorProps> = ({
  terminal,
  commuterType,
  walkDistanceM,
  walkMinutes,
  onClose,
  onSetOrigin,
  onSetDestination,
  onShowWalkPath,
  onInspectHubStation,
}) => {
  const isModern = terminal.puvType === 'modern';
  const headerBg = isModern ? '#15803D' : '#EAB308';
  const headerText = isModern ? '#FFFFFF' : '#1C1917';
  const isConcession = commuterType === 'concession';

  return (
    <aside
      aria-label="Terminal Karatula Board"
      className="karatula-card w-full sm:w-[405px] max-h-[84vh] flex flex-col overflow-hidden z-30"
    >
      {/* Karatula Terminal Header */}
      <div
        style={{ backgroundColor: headerBg, color: headerText }}
        className="px-3.5 py-2.5 border-b-2 border-[#1C1917] flex items-start justify-between gap-2 shrink-0"
      >
        <div className="min-w-0">
          <div className="text-[10px] font-mono-tabular uppercase tracking-wider font-bold opacity-90 flex items-center gap-1.5">
            <span>🚐 JEEPNEY / PUV TERMINAL KARATULA</span>
            <span>·</span>
            <span>{terminal.region}</span>
          </div>
          <h3 className="font-display text-lg font-bold uppercase tracking-wide leading-tight">
            {terminal.name}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Terminal Karatula Board"
          className="p-1 bg-[#1C1917]/20 hover:bg-[#1C1917]/40 text-current cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-3.5 overflow-y-auto manila-scroll space-y-3 bg-[#FFFDF9]">
        {/* Landmark & Hours */}
        <div className="bg-[#F5F1E8] border-2 border-[#1C1917] p-2.5 space-y-1 text-xs">
          <div className="flex items-start gap-1.5 font-semibold text-[#1C1917]">
            <MapPin className="w-3.5 h-3.5 text-[#D95D1E] shrink-0 mt-0.5" />
            <span>{terminal.landmark}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#57534E] pt-1 border-t border-dashed border-[#1C1917]/30">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{terminal.operatingHours}</span>
            </span>
            {typeof walkMinutes === 'number' && typeof walkDistanceM === 'number' && (
              <span className="font-mono-tabular font-bold text-[#0E7C7B]">
                {walkDistanceM}m · {walkMinutes}m walk
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] pt-1">
            <span className="flex items-center gap-1 text-[#44403C]">
              <TrainFront className="w-3 h-3 text-[#0055A5]" />
              <span>Connects: {terminal.nearestHub}</span>
            </span>
            {terminal.nearestHubStationId && onInspectHubStation && (
              <button
                type="button"
                onClick={() =>
                  onInspectHubStation(terminal.nearestHubStationId!)
                }
                className="underline font-bold text-[#0055A5] shrink-0 cursor-pointer"
              >
                Inspect Hub
              </button>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onSetOrigin(terminal)}
            className="karatula-btn bg-[#F5F1E8] hover:bg-[#1C1917] hover:text-white py-1.5 px-2 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3 h-3 shrink-0" />
            <span>Set Origin</span>
          </button>
          <button
            type="button"
            onClick={() => onSetDestination(terminal)}
            className="karatula-btn bg-[#F5F1E8] hover:bg-[#1C1917] hover:text-white py-1.5 px-2 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Compass className="w-3 h-3 shrink-0" />
            <span>Set Dest</span>
          </button>
          <button
            type="button"
            onClick={() => onShowWalkPath(terminal)}
            className="karatula-btn bg-[#0E7C7B] hover:bg-[#0F766E] text-white py-1.5 px-2 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Footprints className="w-3 h-3 shrink-0" />
            <span>Walk Path</span>
          </button>
        </div>

        {/* Departing Jeepney Karatula Signboards */}
        <div className="space-y-2.5">
          <div className="font-display text-xs font-bold uppercase tracking-wider text-[#1C1917]">
            Departing Karatula Signboards ({terminal.routes.length})
          </div>

          {terminal.routes.map((rt) => {
            const isMod = rt.puvMode === 'Modern PUV';
            const isUv = rt.puvMode === 'UV Express';
            const signBg = isMod ? '#15803D' : isUv ? '#0055A5' : '#EAB308';
            const signText = isMod || isUv ? '#FFFFFF' : '#1C1917';
            const baseDisplay = isConcession
              ? Number((rt.baseFare * 0.8).toFixed(2))
              : rt.baseFare;
            const maxDisplay = isConcession
              ? Number((rt.maxFare * 0.8).toFixed(2))
              : rt.maxFare;

            return (
              <div
                key={rt.id}
                className="border-2 border-[#1C1917] bg-[#FFFDF9] shadow-[2px_2px_0px_#1C1917] overflow-hidden"
              >
                {/* Authentic Hand-Painted Signboard Strip */}
                <div
                  style={{ backgroundColor: signBg, color: signText }}
                  className="px-2.5 py-1.5 border-b-2 border-[#1C1917] flex items-center justify-between gap-2"
                >
                  <span className="font-display text-sm font-bold uppercase tracking-wide leading-tight">
                    {rt.karatulaHeader}
                  </span>
                  <span className="px-1.5 py-0.5 bg-[#1C1917] text-[#FFFDF9] font-mono-tabular text-[9px] font-bold uppercase shrink-0">
                    {rt.puvMode}
                  </span>
                </div>

                <div className="p-2.5 space-y-1.5 text-[11px]">
                  <div>
                    <span className="font-bold uppercase text-[10px] text-[#57534E]">
                      VIA:{' '}
                    </span>
                    <span className="font-semibold text-[#1C1917]">
                      {rt.viaRoads.join(' · ')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-dashed border-[#1C1917]/30">
                    <span className="text-[#44403C]">
                      <strong>Hub:</strong> {rt.connectsToHub}
                    </span>
                    <span className="font-mono-tabular font-bold text-[#1C1917] shrink-0">
                      {baseDisplay === maxDisplay
                        ? formatPeso(baseDisplay)
                        : `${formatPeso(baseDisplay)}–${formatPeso(maxDisplay)}`}
                      {isConcession ? ' (20% Off)' : ''}
                    </span>
                  </div>

                  <div className="bg-[#FEF3C7]/75 border border-[#1C1917]/30 px-2 py-1 text-[10px] text-[#1C1917]">
                    <strong>🗣️ &ldquo;Para po&rdquo; Tip:</strong> {rt.paraPoNote}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
