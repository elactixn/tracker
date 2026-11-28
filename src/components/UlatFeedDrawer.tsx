import React from 'react';
import { MapPin, Plus, ThumbsUp, X } from 'lucide-react';
import { LINE_CONFIGS } from '../data/transitNetwork';
import {
  ULAT_STATUS_META,
  UlatReport,
  formatRelativeAge,
} from '../engine/UlatService';

interface UlatFeedDrawerProps {
  isOpen: boolean;
  reports: UlatReport[];
  nowMs: number;
  onClose: () => void;
  onToggleHelpful: (reportId: string) => void;
  onInspectStation: (stationId: string) => void;
  onOpenReportModal: () => void;
}

export const UlatFeedDrawer: React.FC<UlatFeedDrawerProps> = ({
  isOpen,
  reports,
  nowMs,
  onClose,
  onToggleHelpful,
  onInspectStation,
  onOpenReportModal,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-label="Live Bayanihan Ulat Feed"
      className="fixed inset-0 z-[850] bg-[#1C1917]/40 flex justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-[#F5F1E8] border-l-2 border-[#1C1917] flex flex-col shadow-2xl"
      >
        <div className="bg-[#1C1917] text-[#FFFDF9] px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div>
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#F59E0B]">
              BAYANIHAN ULAT · {reports.length} ACTIVE UPDATES
            </div>
            <h3 className="font-display text-lg font-bold uppercase tracking-wide">
              Live Commuter Feed
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenReportModal}
              className="px-2.5 py-1 bg-[#D95D1E] text-white border border-white/30 text-[11px] font-display font-bold uppercase flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Mag-Ulat</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Live Ulat Feed"
              className="p-1 hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-4 py-2 bg-[#EFE9DC] border-b border-[#1C1917] text-[11px] text-[#44403C] shrink-0">
          Reports automatically factor into route ETAs &amp; decay after 30 minutes. Synced across open browser tabs.
        </div>

        <div className="flex-1 overflow-y-auto manila-scroll p-3.5 space-y-2.5">
          {reports.length === 0 ? (
            <div className="karatula-card p-4 text-center">
              <p className="font-display text-sm font-bold uppercase">
                No Active Commuter Reports
              </p>
              <p className="text-xs text-[#57534E] mt-1">
                Be the first to share station queue or traffic conditions with fellow commuters.
              </p>
            </div>
          ) : (
            reports.map((rep) => {
              const lineCfg = LINE_CONFIGS[rep.lineId];
              const meta = ULAT_STATUS_META[rep.statusType];
              const minsLeft = Math.max(
                1,
                Math.ceil((rep.expiresAtMs - nowMs) / 60000)
              );

              return (
                <div key={rep.id} className="karatula-card p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        style={{
                          backgroundColor: lineCfg.color,
                          color: lineCfg.textColor,
                        }}
                        className="px-1.5 py-0.5 font-display text-[10px] font-bold uppercase border border-[#1C1917] shrink-0"
                      >
                        {lineCfg.karatulaCode}
                      </span>
                      <span className="font-bold text-xs text-[#1C1917] truncate">
                        {rep.stationName}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-[10px] text-[#57534E] shrink-0">
                      {formatRelativeAge(rep.createdAtMs, nowMs)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span
                      style={{
                        backgroundColor: meta.badgeBg,
                        color: meta.badgeText,
                      }}
                      className="px-2 py-0.5 text-[10px] font-bold inline-flex items-center gap-1"
                    >
                      <span>{meta.emoji}</span>
                      <span>{meta.shortLabel}</span>
                    </span>
                    {meta.delayPenaltyMin > 0 && (
                      <span className="font-mono-tabular text-[10px] font-bold text-[#9A3412]">
                        +{meta.delayPenaltyMin}m Engine Delay
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#1C1917]">{rep.note}</p>

                  <div className="pt-2 border-t border-dashed border-[#1C1917]/30 flex items-center justify-between gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => onToggleHelpful(rep.id)}
                      className={`px-2 py-1 border border-[#1C1917] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                        rep.userUpvoted
                          ? 'bg-[#1C1917] text-[#FFFDF9]'
                          : 'bg-[#F5F1E8] text-[#1C1917] hover:bg-[#EAE4D7]'
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" />
                      <span>Confirm / Helpful ({rep.helpfulCount})</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-[10px] text-[#78716C]">
                        {minsLeft}m TTL
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onInspectStation(rep.stationId);
                          onClose();
                        }}
                        className="underline font-semibold text-[#0055A5] flex items-center gap-0.5 cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Map</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
