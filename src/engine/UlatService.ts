import { LineId, STATION_BY_ID } from '../data/transitNetwork';

export type UlatStatusType =
  | 'maluwag'
  | 'moderate'
  | 'siksikan'
  | 'delay'
  | 'flood'
  | 'arrived';

export interface UlatReport {
  id: string;
  stationId: string;
  lineId: LineId;
  stationName: string;
  statusType: UlatStatusType;
  note: string;
  createdAtMs: number;
  expiresAtMs: number;
  helpfulCount: number;
  userUpvoted?: boolean;
}

export interface UlatStatusMeta {
  type: UlatStatusType;
  emoji: string;
  label: string;
  shortLabel: string;
  delayPenaltyMin: number;
  confidencePenaltyPct: number;
  badgeBg: string;
  badgeText: string;
}

export const ULAT_STATUS_META: Record<UlatStatusType, UlatStatusMeta> = {
  maluwag: {
    type: 'maluwag',
    emoji: '🟢',
    label: 'Maluwag / Fast Moving',
    shortLabel: 'Maluwag',
    delayPenaltyMin: 0,
    confidencePenaltyPct: 0,
    badgeBg: '#1B8A3D',
    badgeText: '#FFFFFF',
  },
  moderate: {
    type: 'moderate',
    emoji: '🟡',
    label: 'Moderate Pila (5–10m wait)',
    shortLabel: 'Moderate Pila',
    delayPenaltyMin: 3,
    confidencePenaltyPct: 3,
    badgeBg: '#D97706',
    badgeText: '#FFFFFF',
  },
  siksikan: {
    type: 'siksikan',
    emoji: '🔴',
    label: 'Siksikan / Mahaba Pila (15m+ wait)',
    shortLabel: 'Siksikan',
    delayPenaltyMin: 7,
    confidencePenaltyPct: 9,
    badgeBg: '#B91C1C',
    badgeText: '#FFFFFF',
  },
  delay: {
    type: 'delay',
    emoji: '⚠️',
    label: 'Technical Delay / Aberya',
    shortLabel: 'Technical Delay',
    delayPenaltyMin: 12,
    confidencePenaltyPct: 15,
    badgeBg: '#9A3412',
    badgeText: '#FFFFFF',
  },
  flood: {
    type: 'flood',
    emoji: '🌊',
    label: 'Flood / Heavy Traffic / Hyacinth',
    shortLabel: 'Flood / Traffic',
    delayPenaltyMin: 9,
    confidencePenaltyPct: 12,
    badgeBg: '#0E7C7B',
    badgeText: '#FFFFFF',
  },
  arrived: {
    type: 'arrived',
    emoji: '📍',
    label: 'Train / Bus / Ferry Arrived Now',
    shortLabel: 'Arrived Now',
    delayPenaltyMin: 0,
    confidencePenaltyPct: 0,
    badgeBg: '#1C1917',
    badgeText: '#FFFDF9',
  },
};

const ULAT_STORAGE_KEY = 'biyahe_manila_ulat_v1';
const ULAT_CHANNEL_NAME = 'biyahe_manila_ulat_channel';
const ULAT_TTL_MS = 30 * 60 * 1000; // 30 minutes decay

function createSeedReports(nowMs: number): UlatReport[] {
  return [
    {
      id: 'seed-ulat-1',
      stationId: 'MRT3-11',
      lineId: 'MRT3',
      stationName: 'Ayala',
      statusType: 'siksikan',
      note: 'Mahaba pila sa ticket booth at Northbound escalator',
      createdAtMs: nowMs - 4 * 60 * 1000,
      expiresAtMs: nowMs + 26 * 60 * 1000,
      helpfulCount: 7,
    },
    {
      id: 'seed-ulat-2',
      stationId: 'LRT2-08',
      lineId: 'LRT2',
      stationName: 'Araneta Center–Cubao',
      statusType: 'maluwag',
      note: 'Maluwag ang tren papuntang Recto, fast beep lane',
      createdAtMs: nowMs - 2 * 60 * 1000,
      expiresAtMs: nowMs + 28 * 60 * 1000,
      helpfulCount: 5,
    },
    {
      id: 'seed-ulat-3',
      stationId: 'FERRY-09',
      lineId: 'FERRY',
      stationName: 'Guadalupe',
      statusType: 'maluwag',
      note: 'Smooth boarding, catamaran ready at pier',
      createdAtMs: nowMs - 6 * 60 * 1000,
      expiresAtMs: nowMs + 24 * 60 * 1000,
      helpfulCount: 4,
    },
  ];
}

export class UlatService {
  private reports: UlatReport[] = [];
  private channel: BroadcastChannel | null = null;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel(ULAT_CHANNEL_NAME);
        this.channel.onmessage = () => {
          this.loadFromStorage();
          this.notify();
        };
      } catch {
        this.channel = null;
      }
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    for (const fn of this.listeners) fn();
  }

  private broadcast() {
    try {
      this.channel?.postMessage({ updatedAt: Date.now() });
    } catch {
      // ignore
    }
  }

  private loadFromStorage() {
    const now = Date.now();
    if (typeof window === 'undefined') {
      this.reports = createSeedReports(now);
      return;
    }
    try {
      const raw = window.localStorage.getItem(ULAT_STORAGE_KEY);
      if (!raw) {
        this.reports = createSeedReports(now);
        this.saveToStorage(false);
        return;
      }
      const parsed: UlatReport[] = JSON.parse(raw);
      this.reports = parsed.filter((r) => r.expiresAtMs > now);
    } catch {
      this.reports = createSeedReports(now);
    }
  }

  private saveToStorage(shouldBroadcast = true) {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          ULAT_STORAGE_KEY,
          JSON.stringify(this.reports)
        );
      } catch {
        // ignore
      }
    }
    if (shouldBroadcast) {
      this.broadcast();
    }
  }

  public getActiveReports(nowMs = Date.now()): UlatReport[] {
    const active = this.reports.filter((r) => r.expiresAtMs > nowMs);
    if (active.length !== this.reports.length) {
      this.reports = active;
      this.saveToStorage(false);
    }
    return [...active].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public submitReport(
    stationId: string,
    statusType: UlatStatusType,
    note: string,
    nowMs = Date.now()
  ): UlatReport | null {
    const st = STATION_BY_ID[stationId];
    if (!st) return null;
    const cleanNote = note.trim().slice(0, 80);

    const report: UlatReport = {
      id: `ulat-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
      stationId: st.id,
      lineId: st.lineId,
      stationName: st.name,
      statusType,
      note: cleanNote || ULAT_STATUS_META[statusType].label,
      createdAtMs: nowMs,
      expiresAtMs: nowMs + ULAT_TTL_MS,
      helpfulCount: 1,
      userUpvoted: true,
    };

    this.reports = [report, ...this.getActiveReports(nowMs)];
    this.saveToStorage(true);
    this.notify();
    return report;
  }

  public toggleHelpful(reportId: string) {
    this.reports = this.reports.map((r) => {
      if (r.id !== reportId) return r;
      const nextUpvoted = !r.userUpvoted;
      return {
        ...r,
        userUpvoted: nextUpvoted,
        helpfulCount: Math.max(0, r.helpfulCount + (nextUpvoted ? 1 : -1)),
      };
    });
    this.saveToStorage(true);
    this.notify();
  }

  public getLatestStationReport(
    stationId: string,
    nowMs = Date.now()
  ): UlatReport | null {
    const active = this.getActiveReports(nowMs);
    return active.find((r) => r.stationId === stationId) ?? null;
  }

  public getStationDelayPenalty(
    stationId: string,
    nowMs = Date.now()
  ): { delayMin: number; confidencePenalty: number; report: UlatReport | null } {
    const report = this.getLatestStationReport(stationId, nowMs);
    if (!report) {
      return { delayMin: 0, confidencePenalty: 0, report: null };
    }
    const meta = ULAT_STATUS_META[report.statusType];
    return {
      delayMin: meta.delayPenaltyMin,
      confidencePenalty: meta.confidencePenaltyPct,
      report,
    };
  }

  public getLineDelayPenalty(
    lineId: LineId,
    nowMs = Date.now()
  ): { delayMin: number; confidencePenalty: number } {
    const active = this.getActiveReports(nowMs).filter(
      (r) => r.lineId === lineId
    );
    if (active.length === 0) {
      return { delayMin: 0, confidencePenalty: 0 };
    }
    let maxDelay = 0;
    let maxConf = 0;
    for (const r of active) {
      const meta = ULAT_STATUS_META[r.statusType];
      if (meta.delayPenaltyMin > maxDelay) maxDelay = meta.delayPenaltyMin;
      if (meta.confidencePenaltyPct > maxConf)
        maxConf = meta.confidencePenaltyPct;
    }
    return { delayMin: maxDelay, confidencePenalty: maxConf };
  }
}

export function formatRelativeAge(createdAtMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - createdAtMs) / 1000));
  if (diffSec < 45) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  return `${mins}m ago`;
}

export const ulatService = new UlatService();
