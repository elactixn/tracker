import React, { useEffect, useRef, useState } from 'react';
import {
  Bus,
  Clock,
  Compass,
  Footprints,
  MapPin,
  Megaphone,
  RotateCcw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  CrowdLevel,
  LINE_CONFIGS,
  PROVINCIAL_GATEWAY_LINKS,
  STATIONS_BY_LINE,
  STATION_BY_ID,
  Station,
  TRANSFER_EDGES,
  WeatherCondition,
} from '../data/transitNetwork';
import {
  PredictedVehicle,
  PredictionEngine,
  StationArrivalPrediction,
  getPHTParts,
} from '../engine/PredictionEngine';
import {
  ULAT_STATUS_META,
  UlatReport,
  formatRelativeAge,
} from '../engine/UlatService';

interface StationInspectorProps {
  station: Station;
  timestampMs: number;
  realNowMs: number;
  weather: WeatherCondition;
  engine: PredictionEngine;
  vehicles: PredictedVehicle[];
  latestUlat: UlatReport | null;
  onClose: () => void;
  onSetOrigin: (stationId: string) => void;
  onSetDestination: (stationId: string) => void;
  onSelectTransferStation: (stationId: string) => void;
  onCalibrationChanged: () => void;
  onOpenReportModal: (stationId: string) => void;
}

const CROWD_OPTIONS: CrowdLevel[] = ['Light', 'Moderate', 'Siksikan'];

export const StationInspector: React.FC<StationInspectorProps> = ({
  station,
  timestampMs,
  realNowMs,
  weather,
  engine,
  vehicles,
  latestUlat,
  onClose,
  onSetOrigin,
  onSetDestination,
  onSelectTransferStation,
  onCalibrationChanged,
  onOpenReportModal,
}) => {
  const [calibrateMsg, setCalibrateMsg] = useState<string | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const cfg = LINE_CONFIGS[station.lineId];
  const lineStations = STATIONS_BY_LINE[station.lineId] ?? [];
  const lineVehicles = vehicles.filter((v) => v.lineId === station.lineId);

  const pht = getPHTParts(timestampMs);
  const regime = engine.getDemandRegime(pht);
  const { forward, backward, lineStatus } = engine.getNextArrivalsForStation(
    station,
    timestampMs,
    weather,
    3
  );
  const crowdInfo = engine.getStationCrowd(
    station.id,
    regime,
    station.isMajorHub
  );

  // Auto-center the schematic strip on the currently inspected station
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const node = el.querySelector(
      `[data-strip-station="${station.id}"]`
    ) as HTMLElement | null;
    if (node) {
      const targetLeft = node.offsetLeft - el.clientWidth / 2 + node.clientWidth / 2;
      el.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
  }, [station.id]);

  const fwdCal = engine.getCalibration(station.lineId, 'forward');
  const bwdCal = engine.getCalibration(station.lineId, 'backward');
  const hasAnyCal = Boolean(fwdCal || bwdCal);

  const transfers = TRANSFER_EDGES.filter(
    (tx) =>
      tx.fromStationId === station.id || tx.toStationId === station.id
  ).map((tx) => {
    const otherId =
      tx.fromStationId === station.id ? tx.toStationId : tx.fromStationId;
    return {
      edge: tx,
      otherStation: STATION_BY_ID[otherId],
      walkMin: engine.getTransferWalkMinutes(
        tx.walkMinutes,
        tx.isCovered,
        weather
      ),
    };
  });

  const gatewayLinks = PROVINCIAL_GATEWAY_LINKS.filter(
    (gw) =>
      gw.corridorId === station.lineId || gw.gatewayStationId === station.id
  );

  const handleCalibrate = (direction: 'forward' | 'backward') => {
    engine.calibrateVehicleAtStation(
      station.id,
      station.lineId,
      direction,
      timestampMs,
      weather
    );
    const dirLabel =
      direction === 'forward'
        ? cfg.directions.forwardLabel
        : cfg.directions.backwardLabel;
    setCalibrateMsg(
      `Locked ${dirLabel} unit to ${station.shortName} at ${pht.formattedTimeShort}. Downstream ETAs updated.`
    );
    onCalibrationChanged();
  };

  const handleResetCal = () => {
    engine.clearCalibration(station.lineId);
    setCalibrateMsg(`Cleared live sightings for ${cfg.karatulaCode}.`);
    onCalibrationChanged();
  };

  const handleReportCrowd = (level: CrowdLevel) => {
    engine.reportStationCrowd(station.id, level, timestampMs);
    onCalibrationChanged();
  };

  const unitWord =
    station.lineId === 'FERRY'
      ? 'Boat'
      : station.lineId === 'CAROUSEL' || cfg.mode === 'provincial'
      ? 'Bus / PUV'
      : 'Train';

  const renderDirectionBlock = (
    title: string,
    terminus: string,
    arrivals: StationArrivalPrediction[],
    direction: 'forward' | 'backward'
  ) => (
    <div className="border-2 border-[#1C1917] bg-[#F5F1E8] p-2.5">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div>
          <div className="font-display text-xs font-bold uppercase tracking-wide text-[#1C1917]">
            {title} → {terminus}
          </div>
        </div>
        <button
          type="button"
          onClick={() => handleCalibrate(direction)}
          disabled={!lineStatus.isOperational}
          className="px-2 py-0.5 text-[10px] font-bold bg-[#FFFDF9] border border-[#1C1917] hover:bg-[#1C1917] hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
        >
          📍 Spotted {unitWord} Here
        </button>
      </div>

      {!lineStatus.isOperational ? (
        <p className="text-[11px] font-semibold text-[#9A3412]">
          {lineStatus.statusText}
        </p>
      ) : arrivals.length === 0 ? (
        <p className="text-[11px] text-[#57534E]">
          Terminus / No further trips in this direction today.
        </p>
      ) : (
        <div className="space-y-1">
          {arrivals.map((arr, i) => (
            <div
              key={`${arr.vehicleId}-${i}`}
              className="flex items-center justify-between gap-2 text-xs bg-[#FFFDF9] border border-[#1C1917]/30 px-2 py-1"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono-tabular font-bold text-[#1C1917]">
                  {arr.etaMinutes} min
                </span>
                <span className="font-mono-tabular text-[11px] text-[#57534E]">
                  ({arr.arrivalClockTime})
                </span>
                <span className="text-[10px] font-mono-tabular text-[#78716C] truncate">
                  {arr.vehicleId}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular shrink-0">
                <ShieldCheck className="w-3 h-3 text-[#1B8A3D]" />
                <span>{arr.confidencePct}%</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const ulatMeta = latestUlat ? ULAT_STATUS_META[latestUlat.statusType] : null;

  // Schematic strip geometry (fixed spacing per station node so bunching/gaps are clear)
  const STEP_PX = 56;
  const PAD_X = 28;
  const stripWidthPx = Math.max(260, (lineStations.length - 1) * STEP_PX + PAD_X * 2);

  return (
    <aside
      aria-label="Station Inspector"
      className="karatula-card w-full sm:w-[405px] max-h-[84vh] flex flex-col overflow-hidden z-30"
    >
      {/* Inspector Header */}
      <div
        style={{ backgroundColor: cfg.color, color: cfg.textColor }}
        className="px-3.5 py-2.5 border-b-2 border-[#1C1917] flex items-start justify-between gap-2 shrink-0"
      >
        <div className="min-w-0">
          <div className="text-[10px] font-mono-tabular uppercase tracking-wider opacity-90">
            {cfg.karatulaCode} · {cfg.operator}
            {station.isMajorHub ? ' · GATEWAY HUB' : ''}
          </div>
          <h3 className="font-display text-lg font-bold uppercase tracking-wide leading-tight truncate">
            {station.name}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Station Inspector"
          className="p-1 bg-[#1C1917]/25 hover:bg-[#1C1917]/50 text-white cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Inspector Body */}
      <div className="p-3.5 overflow-y-auto manila-scroll space-y-3 bg-[#FFFDF9]">
        {/* Quick Route & Bayanihan Report Actions */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onSetOrigin(station.id)}
            className="karatula-btn bg-[#F5F1E8] hover:bg-[#1C1917] hover:text-white py-1.5 px-2 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3 h-3 shrink-0" />
            <span>Set Origin</span>
          </button>
          <button
            type="button"
            onClick={() => onSetDestination(station.id)}
            className="karatula-btn bg-[#F5F1E8] hover:bg-[#1C1917] hover:text-white py-1.5 px-2 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Compass className="w-3 h-3 shrink-0" />
            <span>Set Dest</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenReportModal(station.id)}
            className="karatula-btn bg-[#D95D1E] hover:bg-[#B45309] text-white py-1.5 px-2 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Megaphone className="w-3 h-3 shrink-0" />
            <span>Report Status</span>
          </button>
        </div>

        {/* Interactive Horizontal Line Schematic Strip (Train Bunching / Service Gaps) */}
        {lineStations.length >= 2 && (
          <div className="border-2 border-[#1C1917] bg-[#F5F1E8] p-2">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[#1C1917]">
                {cfg.karatulaCode} Live Line Schematic ({lineVehicles.length} active)
              </span>
              <span className="font-mono-tabular text-[9px] text-[#57534E]">
                ▶ {cfg.directions.forwardLabel} · ◀ {cfg.directions.backwardLabel}
              </span>
            </div>

            <div
              ref={stripRef}
              className="overflow-x-auto manila-scroll pb-1 bg-[#FFFDF9] border border-[#1C1917]/40"
            >
              <div
                className="relative h-[74px]"
                style={{ width: `${stripWidthPx}px` }}
              >
                {/* Track Line */}
                <div
                  className="absolute top-[34px] h-[4px] rounded-full"
                  style={{
                    left: `${PAD_X}px`,
                    width: `${(lineStations.length - 1) * STEP_PX}px`,
                    backgroundColor: cfg.color,
                  }}
                />

                {/* Moving Vehicle Dots (Forward on top track, Backward on bottom track) */}
                {lineVehicles.map((v) => {
                  const posIdx =
                    v.prevStation.index +
                    (v.nextStation.index - v.prevStation.index) * v.segmentProgress;
                  const leftPx = PAD_X + posIdx * STEP_PX;
                  const topPx = v.direction === 'forward' ? 14 : 46;
                  return (
                    <div
                      key={v.id}
                      title={`${v.fleetModel} (${v.id}) · ${v.directionLabel} → Next: ${v.nextStation.shortName} (${v.etaToNextSec}s)`}
                      style={{
                        left: `${leftPx}px`,
                        top: `${topPx}px`,
                        backgroundColor:
                          v.direction === 'forward' ? cfg.color : '#1C1917',
                      }}
                      className="absolute -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#FFFDF9] ring-1 ring-[#1C1917] flex items-center justify-center text-[7px] font-bold text-white shadow-sm z-20 transition-all duration-700"
                    >
                      {v.direction === 'forward' ? '▶' : '◀'}
                    </div>
                  );
                })}

                {/* Station Nodes */}
                {lineStations.map((st, idx) => {
                  const leftPx = PAD_X + idx * STEP_PX;
                  const isCurrent = st.id === station.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      data-strip-station={st.id}
                      onClick={() => onSelectTransferStation(st.id)}
                      style={{ left: `${leftPx}px` }}
                      className="absolute top-[28px] -translate-x-1/2 flex flex-col items-center group cursor-pointer z-10"
                      title={`Inspect ${st.name}`}
                    >
                      <span
                        style={{
                          borderColor: isCurrent ? '#D95D1E' : '#1C1917',
                          backgroundColor: isCurrent ? '#D95D1E' : '#FFFDF9',
                        }}
                        className={`rounded-full border-2 transition-transform group-hover:scale-125 ${
                          isCurrent ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5 mt-0.5'
                        }`}
                      />
                      <span
                        className={`mt-1.5 text-[8px] leading-tight max-w-[52px] truncate px-0.5 ${
                          isCurrent
                            ? 'font-bold text-[#1C1917] bg-[#FEF3C7] border border-[#1C1917]'
                            : 'text-[#57534E] font-medium'
                        }`}
                      >
                        {st.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Active Bayanihan Ulat Banner for this station */}
        {latestUlat && ulatMeta && (
          <div className="border-2 border-[#1C1917] bg-[#FEF3C7] px-2.5 py-2 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span
                style={{
                  backgroundColor: ulatMeta.badgeBg,
                  color: ulatMeta.badgeText,
                }}
                className="px-1.5 py-0.5 text-[10px] font-bold inline-flex items-center gap-1"
              >
                <span>{ulatMeta.emoji}</span>
                <span>{ulatMeta.shortLabel}</span>
              </span>
              <span className="font-mono-tabular text-[10px] text-[#57534E]">
                Ulat · {formatRelativeAge(latestUlat.createdAtMs, realNowMs)}
              </span>
            </div>
            <p className="text-[11px] font-medium text-[#1C1917]">
              {latestUlat.note}
            </p>
            {ulatMeta.delayPenaltyMin > 0 && (
              <div className="text-[10px] font-mono-tabular font-bold text-[#9A3412]">
                Engine applied +{ulatMeta.delayPenaltyMin}m delay penalty
              </div>
            )}
          </div>
        )}

        {/* Operating Status & Last Trip Countdown */}
        <div className="border-t border-b border-dashed border-[#1C1917]/35 py-2 flex items-center justify-between gap-2 text-xs">
          <div className="font-semibold text-[#1C1917]">
            {lineStatus.statusText}
          </div>
          {lineStatus.lastTripCountdownMin !== null && (
            <div className="font-mono-tabular text-[11px] font-bold text-[#9A3412] flex items-center gap-1 shrink-0">
              <Clock className="w-3.5 h-3.5" />
              <span>
                Last trip in {Math.floor(lineStatus.lastTripCountdownMin / 60)}h{' '}
                {lineStatus.lastTripCountdownMin % 60}m
              </span>
            </div>
          )}
        </div>

        {/* Sighting Calibration Feedback */}
        {(calibrateMsg || hasAnyCal) && (
          <div className="bg-[#E9F5EC] border border-[#1B8A3D] px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2">
            <span className="font-semibold text-[#14532D]">
              {calibrateMsg ??
                'Live commuter sighting calibration active on this line.'}
            </span>
            {hasAnyCal && (
              <button
                type="button"
                onClick={handleResetCal}
                className="underline font-bold text-[#14532D] flex items-center gap-0.5 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        )}

        {/* Next 3 Arrivals Both Directions */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-[#1C1917]">
              Next Predicted Arrivals &amp; Calibration
            </span>
            <span className="text-[10px] font-mono-tabular text-[#57534E]">
              Dwell ~{station.dwellSeconds}s
            </span>
          </div>
          {renderDirectionBlock(
            cfg.directions.forwardLabel,
            cfg.directions.forwardTerminus,
            forward,
            'forward'
          )}
          {renderDirectionBlock(
            cfg.directions.backwardLabel,
            cfg.directions.backwardTerminus,
            backward,
            'backward'
          )}
        </div>

        {/* Local Commuter Crowd Reporter */}
        <div className="pt-2 border-t border-dashed border-[#1C1917]/35">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-[#1C1917] flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              <span>Station Crowd Status</span>
            </span>
            <span className="text-[10px] font-mono-tabular text-[#57534E]">
              {crowdInfo.isUserReported ? 'Commuter Reported' : 'Model Estimate'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {CROWD_OPTIONS.map((lvl) => {
              const active = crowdInfo.level === lvl;
              const activeColors =
                lvl === 'Light'
                  ? 'bg-[#1B8A3D] text-white'
                  : lvl === 'Moderate'
                  ? 'bg-[#D95D1E] text-white'
                  : 'bg-[#991B1B] text-white';
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleReportCrowd(lvl)}
                  className={`py-1 px-2 text-xs font-bold border-2 border-[#1C1917] cursor-pointer transition-colors ${
                    active
                      ? activeColors
                      : 'bg-[#F5F1E8] text-[#1C1917] hover:bg-[#EAE4D7]'
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>

        {/* Provincial Gateway Feeder Links */}
        {gatewayLinks.length > 0 && (
          <div className="pt-2 border-t border-dashed border-[#1C1917]/35">
            <div className="font-display text-xs font-bold uppercase tracking-wider text-[#B45309] mb-1.5 flex items-center gap-1">
              <Bus className="w-3.5 h-3.5" />
              <span>Provincial Feeder Connections</span>
            </div>
            <div className="space-y-1.5">
              {gatewayLinks.map((gw) => {
                const targetId =
                  station.lineId === gw.corridorId
                    ? gw.gatewayStationId
                    : gw.corridorHubStationId;
                const targetSt = STATION_BY_ID[targetId];
                if (!targetSt) return null;
                return (
                  <button
                    key={gw.id}
                    type="button"
                    onClick={() => onSelectTransferStation(targetSt.id)}
                    className="w-full text-left bg-[#FEF3C7]/70 hover:bg-[#FEF3C7] border border-[#1C1917] px-2.5 py-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#1C1917]">
                        {gw.vehicleLabel}
                      </span>
                      <span className="font-mono-tabular text-[10px] font-bold text-[#B45309] shrink-0">
                        ₱{gw.minFare}–₱{gw.maxFare}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#57534E]">
                      Links to {targetSt.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Interchange Connections */}
        {transfers.length > 0 && (
          <div className="pt-2 border-t border-dashed border-[#1C1917]/35">
            <div className="font-display text-xs font-bold uppercase tracking-wider text-[#1C1917] mb-1.5 flex items-center gap-1">
              <Footprints className="w-3.5 h-3.5" />
              <span>Multimodal Transfers</span>
            </div>
            <div className="space-y-1.5">
              {transfers.map(({ edge, otherStation, walkMin }) => {
                if (!otherStation) return null;
                const otherCfg = LINE_CONFIGS[otherStation.lineId];
                return (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => onSelectTransferStation(otherStation.id)}
                    className="w-full text-left bg-[#F5F1E8] hover:bg-[#EAE4D7] border border-[#1C1917] px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        style={{
                          backgroundColor: otherCfg.color,
                          color: otherCfg.textColor,
                        }}
                        className="px-1.5 py-0.5 text-[10px] font-display font-bold uppercase shrink-0"
                      >
                        {otherCfg.karatulaCode}
                      </span>
                      <span className="text-xs font-bold text-[#1C1917] truncate">
                        {otherStation.name}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#57534E] shrink-0">
                      {walkMin}m walk
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Nearby Landmarks */}
        <div className="pt-2 border-t border-dashed border-[#1C1917]/35">
          <div className="font-display text-xs font-bold uppercase tracking-wider text-[#1C1917] mb-1">
            Nearby Landmarks
          </div>
          <p className="text-xs text-[#44403C]">
            {station.landmarks.join(' · ')}
          </p>
        </div>
      </div>
    </aside>
  );
};
