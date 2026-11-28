import React from 'react';
import { RotateCcw, Clock } from 'lucide-react';

interface TimeSimulatorBarProps {
  isOpen: boolean;
  isSimulating: boolean;
  simDayOfWeek: number; // 0 = Sun .. 6 = Sat
  simMinuteOfDay: number; // 0..1439
  onSelectDay: (day: number) => void;
  onSelectMinute: (min: number) => void;
  onApplyPreset: (day: number, min: number) => void;
  onResetLive: () => void;
}

const DAYS = [
  { label: 'Mon', val: 1 },
  { label: 'Tue', val: 2 },
  { label: 'Wed', val: 3 },
  { label: 'Thu', val: 4 },
  { label: 'Fri', val: 5 },
  { label: 'Sat', val: 6 },
  { label: 'Sun', val: 0 },
];

const PRESETS = [
  { label: 'Mon 7:45 AM (AM Rush)', day: 1, min: 7 * 60 + 45 },
  { label: 'Wed 1:30 PM (Midday + Ferry)', day: 3, min: 13 * 60 + 30 },
  { label: 'Fri 6:15 PM (PM Rush)', day: 5, min: 18 * 60 + 15 },
  { label: 'Sat 11:30 PM (Owl Service)', day: 6, min: 23 * 60 + 30 },
  { label: 'Sun 10:00 AM (No Ferry / Pamilya)', day: 0, min: 10 * 60 },
];

function formatMinuteLabel(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

export const TimeSimulatorBar: React.FC<TimeSimulatorBarProps> = ({
  isOpen,
  isSimulating,
  simDayOfWeek,
  simMinuteOfDay,
  onSelectDay,
  onSelectMinute,
  onApplyPreset,
  onResetLive,
}) => {
  if (!isOpen) return null;

  return (
    <div className="bg-[#EFE9DC] border-b-2 border-[#1C1917] px-3 sm:px-5 py-2.5 shrink-0 z-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Day of Week Selector */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917]">
            <Clock className="w-3.5 h-3.5" />
            <span className="font-display uppercase tracking-wide">
              Rush Hour &amp; Timetable Simulator
            </span>
          </div>
          <div className="flex items-center border-2 border-[#1C1917] bg-[#FFFDF9]">
            {DAYS.map((d) => (
              <button
                key={d.val}
                type="button"
                onClick={() => onSelectDay(d.val)}
                className={`px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                  simDayOfWeek === d.val && isSimulating
                    ? 'bg-[#1C1917] text-[#FFFDF9]'
                    : 'text-[#44403C] hover:bg-[#F5F1E8]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* Time Scrubber */}
        <div className="flex items-center gap-2.5 flex-1 min-w-[220px] max-w-md">
          <span className="font-mono-tabular text-xs font-bold text-[#1C1917] whitespace-nowrap w-20">
            {formatMinuteLabel(simMinuteOfDay)}
          </span>
          <input
            type="range"
            min={0}
            max={1435}
            step={5}
            value={simMinuteOfDay}
            onChange={(e) => onSelectMinute(Number(e.target.value))}
            aria-label="Simulated PHT time of day"
            className="w-full accent-[#D95D1E] cursor-pointer"
          />
        </div>

        {/* Reset to Live PHT */}
        <button
          type="button"
          onClick={onResetLive}
          disabled={!isSimulating}
          className={`karatula-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
            isSimulating
              ? 'bg-[#FFFDF9] text-[#1C1917] hover:bg-[#1C1917] hover:text-white'
              : 'bg-[#E7E1D3] text-[#78716C] opacity-60 cursor-not-allowed shadow-none'
          }`}
        >
          <RotateCcw className="w-3 h-3" />
          <span>Return to Live PHT</span>
        </button>
      </div>

      {/* Quick Presets */}
      <div className="mt-2 flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-semibold text-[#57534E]">
          Test Scenarios:
        </span>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onApplyPreset(p.day, p.min)}
            className="px-2 py-0.5 text-[11px] font-medium bg-[#FFFDF9] border border-[#1C1917] hover:bg-[#1C1917] hover:text-[#FFFDF9] transition-colors cursor-pointer whitespace-nowrap"
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
};
