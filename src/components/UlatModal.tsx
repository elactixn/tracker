import React, { useState } from 'react';
import { Clock, Send, X } from 'lucide-react';
import { LINE_CONFIGS, STATIONS, STATION_BY_ID } from '../data/transitNetwork';
import { PHTDateParts } from '../engine/PredictionEngine';
import {
  ULAT_STATUS_META,
  UlatStatusType,
} from '../engine/UlatService';

interface UlatModalProps {
  isOpen: boolean;
  defaultStationId: string | null;
  pht: PHTDateParts;
  onClose: () => void;
  onSubmit: (
    stationId: string,
    statusType: UlatStatusType,
    note: string
  ) => void;
}

const STATUS_ORDER: UlatStatusType[] = [
  'maluwag',
  'moderate',
  'siksikan',
  'delay',
  'flood',
  'arrived',
];

export const UlatModal: React.FC<UlatModalProps> = ({
  isOpen,
  defaultStationId,
  pht,
  onClose,
  onSubmit,
}) => {
  const [stationId, setStationId] = useState<string>(
    defaultStationId && STATION_BY_ID[defaultStationId]
      ? defaultStationId
      : 'MRT3-11'
  );
  const [statusType, setStatusType] = useState<UlatStatusType>('siksikan');
  const [note, setNote] = useState<string>('');

  // Sync if opened from a specific station inspector
  React.useEffect(() => {
    if (isOpen && defaultStationId && STATION_BY_ID[defaultStationId]) {
      setStationId(defaultStationId);
    }
  }, [isOpen, defaultStationId]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(stationId, statusType, note);
    setNote('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mag-Ulat sa Kapwa Commuter"
      className="fixed inset-0 z-[900] bg-[#1C1917]/55 flex items-center justify-center p-3"
    >
      <div className="karatula-card w-full max-w-md overflow-hidden bg-[#FFFDF9]">
        {/* Header */}
        <div className="bg-[#1C1917] text-[#FFFDF9] px-4 py-2.5 flex items-center justify-between gap-2">
          <div>
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#F59E0B]">
              BAYANIHAN ULAT · CROWDSOURCED REPORT
            </div>
            <h3 className="font-display text-base font-bold uppercase tracking-wide">
              Mag-Ulat sa Kapwa Commuter
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="p-1 hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          {/* 1. Station / Terminal Selector */}
          <div>
            <label
              htmlFor="ulat-station-select"
              className="block text-[10px] font-bold uppercase tracking-wider text-[#57534E] mb-1"
            >
              1. Station / Provincial Terminal
            </label>
            <select
              id="ulat-station-select"
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
              className="w-full bg-[#F5F1E8] border-2 border-[#1C1917] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917]"
            >
              {STATIONS.map((st) => (
                <option key={st.id} value={st.id}>
                  [{LINE_CONFIGS[st.lineId].karatulaCode}] {st.name} (
                  {st.region})
                </option>
              ))}
            </select>
          </div>

          {/* 2. Quick Status Chips (1-Tap) */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#57534E] mb-1.5">
              2. Quick Status (1-Tap)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {STATUS_ORDER.map((type) => {
                const meta = ULAT_STATUS_META[type];
                const active = statusType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setStatusType(type)}
                    style={
                      active
                        ? {
                            backgroundColor: meta.badgeBg,
                            color: meta.badgeText,
                          }
                        : undefined
                    }
                    className={`px-2.5 py-2 border-2 border-[#1C1917] text-left text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? ''
                        : 'bg-[#F5F1E8] text-[#1C1917] hover:bg-[#EAE4D7]'
                    }`}
                  >
                    <span className="shrink-0">{meta.emoji}</span>
                    <span className="leading-tight">{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Optional Short Note */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="ulat-note-input"
                className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]"
              >
                3. Short Commuter Note (Optional)
              </label>
              <span className="font-mono-tabular text-[10px] text-[#78716C]">
                {note.length}/80
              </span>
            </div>
            <input
              id="ulat-note-input"
              type="text"
              maxLength={80}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder='e.g. "Elevator working, beep card lane fast"'
              className="w-full bg-[#F5F1E8] border-2 border-[#1C1917] px-2.5 py-1.5 text-xs font-medium text-[#1C1917]"
            />
          </div>

          {/* Timestamp & Auto-Expiry Footer */}
          <div className="pt-2 border-t border-dashed border-[#1C1917]/35 flex items-center justify-between gap-2 text-[11px] text-[#57534E]">
            <span className="flex items-center gap-1 font-mono-tabular">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {pht.formattedTimeShort} PHT · 30m auto-decay
              </span>
            </span>
            <button
              type="submit"
              className="karatula-btn bg-[#D95D1E] text-white px-3.5 py-1.5 text-xs font-display font-bold uppercase tracking-wide flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Post Ulat</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
