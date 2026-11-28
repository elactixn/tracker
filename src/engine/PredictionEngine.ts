import {
  CrowdLevel,
  FERRY_WAYPOINTS,
  LINE_CONFIGS,
  LineId,
  NCR_LINE_IDS,
  PROVINCIAL_LINE_IDS,
  STATIONS_BY_LINE,
  Station,
  WeatherCondition,
} from '../data/transitNetwork';
import { ulatService } from './UlatService';
import { FleetSvgKey } from '../components/VehicleSvgIcons';

export type DemandRegimeId =
  | 'EARLY_BIRD'
  | 'AM_RUSH'
  | 'MIDDAY'
  | 'PM_RUSH'
  | 'LATE_EVENING'
  | 'OWL_SERVICE';

export interface DemandRegime {
  id: DemandRegimeId;
  label: string;
  shortLabel: string;
  windowLabel: string;
  isPeak: boolean;
  isOwl: boolean;
  railHeadwayMin: number;
  carouselHeadwayMin: number;
  ferryHeadwayMin: number;
  provincialHeadwayMin: number;
  baseConfidence: number;
}

export interface PHTDateParts {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number; // 0 = Sun, 1 = Mon .. 6 = Sat
  dayName: string;
  hour: number;
  minute: number;
  second: number;
  minutesSinceMidnight: number;
  formattedTime: string;
  formattedTimeShort: string;
  formattedDate: string;
  isSunday: boolean;
}

export interface CalibrationRecord {
  lineId: LineId;
  direction: 'forward' | 'backward';
  stationId: string;
  calibratedAtMs: number;
  phaseOffsetSec: number;
}

export interface CrowdReportRecord {
  stationId: string;
  level: CrowdLevel;
  reportedAtMs: number;
}

export interface PredictedVehicle {
  id: string;
  lineId: LineId;
  fleetKey: FleetSvgKey;
  fleetModel: string;
  fleetShortBadge: string;
  fleetSpecs: string;
  direction: 'forward' | 'backward';
  directionLabel: string;
  destinationName: string;
  lat: number;
  lng: number;
  bearingDeg: number;
  speedKmh: number;
  nextStation: Station;
  prevStation: Station;
  segmentProgress: number;
  etaToNextSec: number;
  crowdLoad: CrowdLevel;
  adherenceLabel: string;
  confidencePct: number;
  confidenceLabel: string;
  isCalibrated: boolean;
  isDwelling: boolean;
}

export interface UpcomingStopEta {
  station: Station;
  etaSeconds: number;
  arrivalClockTime: string;
  isDwellingHere: boolean;
}

export interface StationArrivalPrediction {
  vehicleId: string;
  direction: 'forward' | 'backward';
  directionLabel: string;
  terminusName: string;
  etaMinutes: number;
  etaSeconds: number;
  arrivalClockTime: string;
  confidencePct: number;
  confidenceLabel: string;
  crowdLoad: CrowdLevel;
  isCalibrated: boolean;
}

export interface LineOperationalStatus {
  lineId: LineId;
  isOperational: boolean;
  statusCode: 'OPERATIONAL' | 'OWL_ONLY' | 'NO_FERRY_OPS' | 'CLOSED';
  statusText: string;
  advisoryText: string | null;
  lastTripCountdownMin: number | null;
}

const CALIBRATION_STORAGE_KEY = 'biyahe_manila_calibrations_v1';
const CROWD_STORAGE_KEY = 'biyahe_manila_crowd_v1';

const ALL_LINE_IDS: LineId[] = [...NCR_LINE_IDS, ...PROVINCIAL_LINE_IDS];

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function computeBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.cos(toRad(lng2 - lng1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function getPHTParts(timestampMs: number): PHTDateParts {
  const phtMs = timestampMs + 8 * 3600 * 1000;
  const d = new Date(phtMs);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const day = d.getUTCDate();
  const dayOfWeek = d.getUTCDay();
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const second = d.getUTCSeconds();
  const ms = d.getUTCMilliseconds();
  const minutesSinceMidnight = hour * 60 + minute + (second + ms / 1000) / 60;

  const ampm = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');

  return {
    year,
    month,
    day,
    dayOfWeek,
    dayName: DAY_NAMES[dayOfWeek],
    hour,
    minute,
    second,
    minutesSinceMidnight,
    formattedTime: `${pad(hour12)}:${pad(minute)}:${pad(second)} ${ampm}`,
    formattedTimeShort: `${hour12}:${pad(minute)} ${ampm}`,
    formattedDate: `${DAY_NAMES[dayOfWeek]}, ${MONTH_NAMES[month]} ${day}`,
    isSunday: dayOfWeek === 0,
  };
}

interface PolylineVertex {
  lat: number;
  lng: number;
  cumDistM: number;
  stationId?: string;
}

interface SegmentKinematics {
  fromStation: Station;
  toStation: Station;
  distanceM: number;
  runSec: number;
  dwellSec: number;
  cruiseSpeedMs: number;
  accelMs2: number;
  points: PolylineVertex[];
}

export class PredictionEngine {
  private polylineCache: Map<LineId, PolylineVertex[]> = new Map();
  private calibrations: Record<string, CalibrationRecord> = {};
  private crowdReports: Record<string, CrowdReportRecord> = {};

  constructor() {
    this.buildLinePolylines();
    this.loadFromStorage();
  }

  private loadFromStorage() {
    if (typeof window === 'undefined') return;
    try {
      const calRaw = window.localStorage.getItem(CALIBRATION_STORAGE_KEY);
      if (calRaw) {
        this.calibrations = JSON.parse(calRaw);
      }
      const crowdRaw = window.localStorage.getItem(CROWD_STORAGE_KEY);
      if (crowdRaw) {
        this.crowdReports = JSON.parse(crowdRaw);
      }
    } catch {
      // Ignore storage access errors
    }
  }

  private saveCalibrations() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        CALIBRATION_STORAGE_KEY,
        JSON.stringify(this.calibrations)
      );
    } catch {
      // Ignore storage errors
    }
  }

  private saveCrowdReports() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        CROWD_STORAGE_KEY,
        JSON.stringify(this.crowdReports)
      );
    } catch {
      // Ignore storage errors
    }
  }

  private buildLinePolylines() {
    for (const lineId of ALL_LINE_IDS) {
      const stations = STATIONS_BY_LINE[lineId];
      const vertices: PolylineVertex[] = [];
      let cumDistM = 0;

      for (let i = 0; i < stations.length; i++) {
        const st = stations[i];
        if (i > 0) {
          const prev = vertices[vertices.length - 1];
          cumDistM += haversineMeters(prev.lat, prev.lng, st.lat, st.lng);
        }
        vertices.push({
          lat: st.lat,
          lng: st.lng,
          cumDistM,
          stationId: st.id,
        });

        if (lineId === 'FERRY' && i < stations.length - 1) {
          const nextSt = stations[i + 1];
          const wp = FERRY_WAYPOINTS.find(
            (w) => w.fromStationId === st.id && w.toStationId === nextSt.id
          );
          if (wp) {
            for (const [wLat, wLng] of wp.waypoints) {
              const prev = vertices[vertices.length - 1];
              cumDistM += haversineMeters(prev.lat, prev.lng, wLat, wLng);
              vertices.push({
                lat: wLat,
                lng: wLng,
                cumDistM,
              });
            }
          }
        }
      }

      this.polylineCache.set(lineId, vertices);
    }
  }

  public getLinePolylineCoords(lineId: LineId): [number, number][] {
    const verts = this.polylineCache.get(lineId) ?? [];
    return verts.map((v) => [v.lat, v.lng]);
  }

  public getDemandRegime(pht: PHTDateParts): DemandRegime {
    const m = pht.minutesSinceMidnight;
    const isWeekend = pht.dayOfWeek === 0 || pht.dayOfWeek === 6;

    if (m >= 4 * 60 + 30 && m < 6 * 60 + 30) {
      return {
        id: 'EARLY_BIRD',
        label: 'Early Bird',
        shortLabel: 'EARLY BIRD',
        windowLabel: '04:30 – 06:30 PHT',
        isPeak: false,
        isOwl: false,
        railHeadwayMin: 6,
        carouselHeadwayMin: 6.5,
        ferryHeadwayMin: 45,
        provincialHeadwayMin: 10,
        baseConfidence: 95,
      };
    }
    if (m >= 6 * 60 + 30 && m < 9 * 60 + 30) {
      return {
        id: 'AM_RUSH',
        label: isWeekend ? 'AM Moderate' : 'AM Rush Hour',
        shortLabel: isWeekend ? 'AM MODERATE' : 'AM RUSH',
        windowLabel: '06:30 – 09:30 PHT',
        isPeak: !isWeekend,
        isOwl: false,
        railHeadwayMin: isWeekend ? 5 : 3.5,
        carouselHeadwayMin: isWeekend ? 5 : 3.5,
        ferryHeadwayMin: 35,
        provincialHeadwayMin: isWeekend ? 10 : 7,
        baseConfidence: isWeekend ? 94 : 92,
      };
    }
    if (m >= 9 * 60 + 30 && m < 16 * 60) {
      return {
        id: 'MIDDAY',
        label: 'Midday Normal',
        shortLabel: 'MIDDAY',
        windowLabel: '09:30 – 16:00 PHT',
        isPeak: false,
        isOwl: false,
        railHeadwayMin: 6.5,
        carouselHeadwayMin: 7,
        ferryHeadwayMin: 60,
        provincialHeadwayMin: 12,
        baseConfidence: 94,
      };
    }
    if (m >= 16 * 60 && m < 20 * 60 + 30) {
      return {
        id: 'PM_RUSH',
        label: isWeekend ? 'PM Weekend Peak' : 'PM Rush Hour',
        shortLabel: isWeekend ? 'PM PEAK' : 'PM RUSH',
        windowLabel: '16:00 – 20:30 PHT',
        isPeak: true,
        isOwl: false,
        railHeadwayMin: isWeekend ? 4.5 : 3.5,
        carouselHeadwayMin: isWeekend ? 4.5 : 3.5,
        ferryHeadwayMin: 35,
        provincialHeadwayMin: isWeekend ? 10 : 8,
        baseConfidence: 91,
      };
    }
    if (m >= 20 * 60 + 30 && m < 22 * 60 + 30) {
      return {
        id: 'LATE_EVENING',
        label: 'Late Evening',
        shortLabel: 'LATE EVENING',
        windowLabel: '20:30 – 22:30 PHT',
        isPeak: false,
        isOwl: false,
        railHeadwayMin: 8,
        carouselHeadwayMin: 8,
        ferryHeadwayMin: 60,
        provincialHeadwayMin: 16,
        baseConfidence: 93,
      };
    }
    return {
      id: 'OWL_SERVICE',
      label: 'Owl Service (Carousel Only)',
      shortLabel: 'OWL SERVICE',
      windowLabel: '22:30 – 04:30 PHT',
      isPeak: false,
      isOwl: true,
      railHeadwayMin: 0,
      carouselHeadwayMin: 17,
      ferryHeadwayMin: 0,
      provincialHeadwayMin: 30,
      baseConfidence: 89,
    };
  }

  public getEffectiveProvincialRoadSpeedKmh(
    roadType: 'expressway' | 'arterial',
    regime: DemandRegime,
    weather: WeatherCondition
  ): number {
    // 28 km/h NLEX/CAVITEX expressways vs 18 km/h Aguinaldo/Marcos/MacArthur arterial highways
    let speed = roadType === 'expressway' ? 28 : 18;
    if (regime.isPeak) {
      speed *= roadType === 'expressway' ? 0.8 : 0.72;
    } else if (regime.id === 'LATE_EVENING' || regime.id === 'EARLY_BIRD') {
      speed *= 1.12;
    }
    if (weather === 'rain') {
      speed *= 0.78;
    }
    return Number(speed.toFixed(1));
  }

  public getProvincialFeederMinutes(
    fromLat: number,
    fromLng: number,
    toLat: number,
    toLng: number,
    roadType: 'expressway' | 'arterial',
    regime: DemandRegime,
    weather: WeatherCondition
  ): { minutes: number; distanceKm: number } {
    const straightKm = haversineMeters(fromLat, fromLng, toLat, toLng) / 1000;
    const roadKm = straightKm * 1.18; // realistic highway curvature factor
    const speedKmh = this.getEffectiveProvincialRoadSpeedKmh(
      roadType,
      regime,
      weather
    );
    const minutes = Math.max(4, Math.round((roadKm / speedKmh) * 60));
    return {
      minutes,
      distanceKm: Number(roadKm.toFixed(1)),
    };
  }

  public getEffectiveCruiseSpeedKmh(
    lineId: LineId,
    regime: DemandRegime,
    weather: WeatherCondition
  ): number {
    const cfg = LINE_CONFIGS[lineId];
    if (cfg.mode === 'provincial') {
      return this.getEffectiveProvincialRoadSpeedKmh(
        cfg.roadType ?? 'arterial',
        regime,
        weather
      );
    }

    let speed = cfg.cruiseSpeedKmh;

    if (lineId === 'CAROUSEL') {
      speed =
        regime.isPeak && cfg.peakCruiseSpeedKmh
          ? cfg.peakCruiseSpeedKmh
          : cfg.cruiseSpeedKmh;
      if (weather === 'rain') {
        speed = speed * 0.75;
      }
    }

    if (lineId === 'FERRY') {
      if (weather === 'hyacinth') {
        speed = speed * 0.65;
      } else if (weather === 'rain') {
        speed = speed * 0.82;
      }
    }

    if (
      (lineId === 'LRT1' || lineId === 'MRT3' || lineId === 'LRT2') &&
      weather === 'rain'
    ) {
      speed = speed * 0.94;
    }

    return Number(speed.toFixed(1));
  }

  public getConfidenceScore(
    lineId: LineId,
    regime: DemandRegime,
    weather: WeatherCondition,
    isCalibrated: boolean
  ): { pct: number; label: string } {
    const cfg = LINE_CONFIGS[lineId];
    let pct = regime.baseConfidence;
    if (cfg.mode === 'provincial') {
      pct -= cfg.roadType === 'arterial' ? 6 : 3;
      if (regime.isPeak) pct -= 5;
    }
    if (weather === 'rain') {
      pct -=
        lineId === 'CAROUSEL'
          ? 14
          : lineId === 'FERRY'
          ? 16
          : cfg.mode === 'provincial'
          ? 12
          : 6;
    } else if (weather === 'hyacinth' && lineId === 'FERRY') {
      pct -= 20;
    }
    const ulatPen = ulatService.getLineDelayPenalty(lineId);
    pct -= ulatPen.confidencePenalty;

    if (isCalibrated) {
      pct = Math.min(98, pct + 4);
    }
    pct = Math.max(55, Math.min(98, pct));

    let label = 'Nominal';
    if (ulatPen.delayMin >= 7) {
      label = 'Ulat-Adjusted';
    } else if (
      weather === 'rain' &&
      (lineId === 'CAROUSEL' ||
        lineId === 'FERRY' ||
        cfg.mode === 'provincial')
    ) {
      label = 'Weather-Adjusted';
    } else if (weather === 'hyacinth' && lineId === 'FERRY') {
      label = 'Hyacinth-Adjusted';
    } else if (pct >= 93) {
      label = 'High';
    } else if (pct >= 84) {
      label = 'Good';
    } else {
      label = 'Moderate';
    }

    return { pct, label };
  }

  public getLineStatus(
    lineId: LineId,
    pht: PHTDateParts,
    weather: WeatherCondition
  ): LineOperationalStatus {
    const cfg = LINE_CONFIGS[lineId];
    const m = pht.minutesSinceMidnight;

    if (lineId === 'FERRY') {
      const withinHours = m >= cfg.openMinute && m <= cfg.closeMinute;
      if (pht.isSunday || !withinHours) {
        return {
          lineId,
          isOperational: false,
          statusCode: 'NO_FERRY_OPS',
          statusText: 'NO FERRY OPS (Mon–Sat, 7:00 AM – 5:30 PM)',
          advisoryText: pht.isSunday
            ? 'Pasig River Ferry is closed on Sundays.'
            : 'Outside 7:00 AM – 5:30 PM river operating window.',
          lastTripCountdownMin: null,
        };
      }
      const advisoryText =
        weather === 'hyacinth'
          ? 'Water Hyacinth Advisory: +10–15 min river transit delay; possible localized dock hold.'
          : weather === 'rain'
          ? 'Habagat Rain Caution: Moderate river current; boarding may pause during squalls.'
          : null;
      return {
        lineId,
        isOperational: true,
        statusCode: 'OPERATIONAL',
        statusText: 'OPERATIONAL · FREE WITH VALID ID',
        advisoryText,
        lastTripCountdownMin: Math.max(0, Math.round(cfg.closeMinute - m)),
      };
    }

    if (cfg.is24x7) {
      const regime = this.getDemandRegime(pht);
      return {
        lineId,
        isOperational: true,
        statusCode: regime.isOwl ? 'OWL_ONLY' : 'OPERATIONAL',
        statusText: regime.isOwl
          ? '24/7 OWL SERVICE ACTIVE'
          : 'OPERATIONAL · 24/7',
        advisoryText:
          weather === 'rain'
            ? 'Heavy Rain / Habagat: EDSA Carousel speeds reduced by 25%.'
            : null,
        lastTripCountdownMin: null,
      };
    }

    const isOpen = m >= cfg.openMinute && m <= cfg.closeMinute;
    if (!isOpen) {
      return {
        lineId,
        isOperational: false,
        statusCode: 'CLOSED',
        statusText:
          cfg.mode === 'provincial'
            ? 'LIMITED / OFF-HOURS DISPATCH'
            : 'CLOSED · USE EDSA CAROUSEL OWL',
        advisoryText:
          cfg.mode === 'provincial'
            ? 'Provincial corridor terminal gates closed for overnight hours.'
            : 'Rail gates closed for nightly maintenance.',
        lastTripCountdownMin: null,
      };
    }

    return {
      lineId,
      isOperational: true,
      statusCode: 'OPERATIONAL',
      statusText: 'OPERATIONAL',
      advisoryText:
        weather === 'rain'
          ? cfg.mode === 'provincial'
            ? 'Habagat Rain: Provincial highway traffic slowed (-22%).'
            : 'Habagat Rain: +3–4 min covered walkway & stair caution.'
          : null,
      lastTripCountdownMin: Math.max(0, Math.round(cfg.closeMinute - m)),
    };
  }

  public getTransferWalkMinutes(
    baseMinutes: number,
    isCovered: boolean,
    weather: WeatherCondition
  ): number {
    if (weather === 'rain') {
      return baseMinutes + (isCovered ? 1 : 4);
    }
    return baseMinutes;
  }

  private computeTrapezoidalRunSec(
    distanceM: number,
    cruiseSpeedKmh: number,
    accelMs2: number
  ): number {
    const v = cruiseSpeedKmh / 3.6;
    const dRamp = (v * v) / (2 * accelMs2);
    if (distanceM <= 2 * dRamp) {
      return 2 * Math.sqrt(distanceM / accelMs2);
    }
    const rampTime = (2 * v) / accelMs2;
    const cruiseDist = distanceM - 2 * dRamp;
    return rampTime + cruiseDist / v;
  }

  public getLineSegments(
    lineId: LineId,
    direction: 'forward' | 'backward',
    regime: DemandRegime,
    weather: WeatherCondition
  ): SegmentKinematics[] {
    const stations = STATIONS_BY_LINE[lineId];
    const verts = this.polylineCache.get(lineId) ?? [];
    const cfg = LINE_CONFIGS[lineId];
    const cruiseSpeedKmh = this.getEffectiveCruiseSpeedKmh(
      lineId,
      regime,
      weather
    );
    const cruiseSpeedMs = cruiseSpeedKmh / 3.6;

    const orderedStations =
      direction === 'forward' ? stations : [...stations].reverse();

    const segments: SegmentKinematics[] = [];

    for (let i = 0; i < orderedStations.length - 1; i++) {
      const fromSt = orderedStations[i];
      const toSt = orderedStations[i + 1];

      const fromIdx = verts.findIndex((v) => v.stationId === fromSt.id);
      const toIdx = verts.findIndex((v) => v.stationId === toSt.id);

      let sliceVerts: PolylineVertex[] = [];
      if (fromIdx <= toIdx) {
        sliceVerts = verts.slice(fromIdx, toIdx + 1);
      } else {
        sliceVerts = verts.slice(toIdx, fromIdx + 1).reverse();
      }

      let segDistM = 0;
      const normalizedVerts: PolylineVertex[] = [];
      for (let k = 0; k < sliceVerts.length; k++) {
        if (k > 0) {
          segDistM += haversineMeters(
            sliceVerts[k - 1].lat,
            sliceVerts[k - 1].lng,
            sliceVerts[k].lat,
            sliceVerts[k].lng
          );
        }
        normalizedVerts.push({
          lat: sliceVerts[k].lat,
          lng: sliceVerts[k].lng,
          cumDistM: segDistM,
          stationId: sliceVerts[k].stationId,
        });
      }

      // Provincial highways include road curvature multiplier (1.18x)
      const effectiveRoadDistM =
        cfg.mode === 'provincial' ? segDistM * 1.18 : segDistM;

      const runSec = this.computeTrapezoidalRunSec(
        effectiveRoadDistM,
        cruiseSpeedKmh,
        cfg.accelMs2
      );
      let dwellSec = toSt.dwellSeconds;
      if (weather === 'rain' && (lineId === 'CAROUSEL' || cfg.mode === 'provincial')) {
        dwellSec += 15;
      } else if (weather === 'hyacinth' && lineId === 'FERRY') {
        dwellSec += 25;
      }

      segments.push({
        fromStation: fromSt,
        toStation: toSt,
        distanceM: segDistM,
        runSec,
        dwellSec,
        cruiseSpeedMs,
        accelMs2: cfg.accelMs2,
        points: normalizedVerts,
      });
    }

    return segments;
  }

  public getStationDistanceKm(
    lineId: LineId,
    fromIndex: number,
    toIndex: number
  ): number {
    const verts = this.polylineCache.get(lineId) ?? [];
    const stations = STATIONS_BY_LINE[lineId];
    const sA = stations[fromIndex];
    const sB = stations[toIndex];
    if (!sA || !sB) return 0;
    const vA = verts.find((v) => v.stationId === sA.id);
    const vB = verts.find((v) => v.stationId === sB.id);
    if (!vA || !vB) return 0;
    return Math.abs(vB.cumDistM - vA.cumDistM) / 1000;
  }

  public getTravelTimeMinutesBetweenStations(
    lineId: LineId,
    fromIndex: number,
    toIndex: number,
    regime: DemandRegime,
    weather: WeatherCondition
  ): number {
    if (fromIndex === toIndex) return 0;
    const direction = toIndex > fromIndex ? 'forward' : 'backward';
    const segs = this.getLineSegments(lineId, direction, regime, weather);
    const stations = STATIONS_BY_LINE[lineId];
    const fromId = stations[fromIndex].id;
    const toId = stations[toIndex].id;

    let started = false;
    let totalSec = 0;
    for (const seg of segs) {
      if (seg.fromStation.id === fromId) {
        started = true;
      }
      if (started) {
        totalSec += seg.runSec + (seg.toStation.id === toId ? 0 : seg.dwellSec);
      }
      if (seg.toStation.id === toId) {
        break;
      }
    }
    return totalSec / 60;
  }

  public getHeadwaySec(lineId: LineId, regime: DemandRegime): number {
    const cfg = LINE_CONFIGS[lineId];
    if (cfg.mode === 'provincial') {
      return regime.provincialHeadwayMin * 60;
    }
    if (lineId === 'FERRY') {
      return regime.ferryHeadwayMin * 60;
    }
    if (lineId === 'CAROUSEL') {
      return regime.carouselHeadwayMin * 60;
    }
    return regime.railHeadwayMin * 60;
  }

  private getCalibrationKey(
    lineId: LineId,
    direction: 'forward' | 'backward'
  ): string {
    return `${lineId}__${direction}`;
  }

  public getCalibration(
    lineId: LineId,
    direction: 'forward' | 'backward'
  ): CalibrationRecord | null {
    return this.calibrations[this.getCalibrationKey(lineId, direction)] ?? null;
  }

  public clearCalibration(lineId?: LineId) {
    if (!lineId) {
      this.calibrations = {};
    } else {
      delete this.calibrations[this.getCalibrationKey(lineId, 'forward')];
      delete this.calibrations[this.getCalibrationKey(lineId, 'backward')];
    }
    this.saveCalibrations();
  }

  public calibrateVehicleAtStation(
    stationId: string,
    lineId: LineId,
    direction: 'forward' | 'backward',
    timestampMs: number,
    weather: WeatherCondition
  ): CalibrationRecord | null {
    const pht = getPHTParts(timestampMs);
    const regime = this.getDemandRegime(pht);
    const segs = this.getLineSegments(lineId, direction, regime, weather);
    if (segs.length === 0) return null;

    let targetCumSec = 0;
    if (segs[0].fromStation.id !== stationId) {
      for (const seg of segs) {
        targetCumSec += seg.runSec;
        if (seg.toStation.id === stationId) {
          break;
        }
        targetCumSec += seg.dwellSec;
      }
    }

    const headwaySec = Math.max(180, this.getHeadwaySec(lineId, regime));
    const secOfDay = pht.minutesSinceMidnight * 60;
    const rawPhase =
      ((targetCumSec - (secOfDay % headwaySec)) % headwaySec + headwaySec) %
      headwaySec;

    const record: CalibrationRecord = {
      lineId,
      direction,
      stationId,
      calibratedAtMs: timestampMs,
      phaseOffsetSec: rawPhase,
    };

    this.calibrations[this.getCalibrationKey(lineId, direction)] = record;
    this.saveCalibrations();
    return record;
  }

  public reportStationCrowd(
    stationId: string,
    level: CrowdLevel,
    timestampMs: number
  ) {
    this.crowdReports[stationId] = {
      stationId,
      level,
      reportedAtMs: timestampMs,
    };
    this.saveCrowdReports();
  }

  public getStationCrowd(
    stationId: string,
    regime: DemandRegime,
    isMajorHub?: boolean
  ): { level: CrowdLevel; isUserReported: boolean } {
    const rep = this.crowdReports[stationId];
    if (rep) {
      return { level: rep.level, isUserReported: true };
    }
    if (regime.id === 'AM_RUSH' || regime.id === 'PM_RUSH') {
      return {
        level: isMajorHub ? 'Siksikan' : 'Moderate',
        isUserReported: false,
      };
    }
    if (regime.id === 'MIDDAY' || regime.id === 'EARLY_BIRD') {
      return {
        level: isMajorHub ? 'Moderate' : 'Light',
        isUserReported: false,
      };
    }
    return { level: 'Light', isUserReported: false };
  }

  private sampleSegmentAtElapsed(
    seg: SegmentKinematics,
    elapsedInSegSec: number
  ): {
    lat: number;
    lng: number;
    bearingDeg: number;
    speedKmh: number;
    isDwelling: boolean;
    progress: number;
  } {
    if (elapsedInSegSec >= seg.runSec) {
      const last = seg.points[seg.points.length - 1];
      const prev = seg.points[Math.max(0, seg.points.length - 2)];
      return {
        lat: last.lat,
        lng: last.lng,
        bearingDeg: computeBearing(prev.lat, prev.lng, last.lat, last.lng),
        speedKmh: 0,
        isDwelling: true,
        progress: 1,
      };
    }

    const L = seg.distanceM;
    const progress = Math.max(0, Math.min(1, elapsedInSegSec / Math.max(1, seg.runSec)));
    const distCovered = L * progress;

    // Approximate trapezoidal speed curve relative to runSec
    const rampFrac = 0.14;
    let speedFactor = 1;
    if (progress < rampFrac) {
      speedFactor = progress / rampFrac;
    } else if (progress > 1 - rampFrac) {
      speedFactor = (1 - progress) / rampFrac;
    }
    const instSpeedMs = seg.cruiseSpeedMs * Math.max(0.15, speedFactor);

    let p0 = seg.points[0];
    let p1 = seg.points[seg.points.length - 1];
    for (let i = 0; i < seg.points.length - 1; i++) {
      if (
        distCovered >= seg.points[i].cumDistM &&
        distCovered <= seg.points[i + 1].cumDistM
      ) {
        p0 = seg.points[i];
        p1 = seg.points[i + 1];
        break;
      }
    }

    const span = Math.max(0.01, p1.cumDistM - p0.cumDistM);
    const frac = Math.max(0, Math.min(1, (distCovered - p0.cumDistM) / span));
    const lat = p0.lat + (p1.lat - p0.lat) * frac;
    const lng = p0.lng + (p1.lng - p0.lng) * frac;

    return {
      lat,
      lng,
      bearingDeg: computeBearing(p0.lat, p0.lng, p1.lat, p1.lng),
      speedKmh: Math.round(instSpeedMs * 3.6),
      isDwelling: false,
      progress,
    };
  }

  public getActiveVehicles(
    timestampMs: number,
    weather: WeatherCondition,
    enabledLines: Record<LineId, boolean>
  ): PredictedVehicle[] {
    const pht = getPHTParts(timestampMs);
    const regime = this.getDemandRegime(pht);
    const secOfDay = pht.minutesSinceMidnight * 60;
    const vehicles: PredictedVehicle[] = [];

    for (const lineId of NCR_LINE_IDS) {
      if (!enabledLines[lineId]) continue;
      const lineStatus = this.getLineStatus(lineId, pht, weather);
      if (!lineStatus.isOperational) continue;

      const cfg = LINE_CONFIGS[lineId];
      const headwaySec = this.getHeadwaySec(lineId, regime);
      if (headwaySec <= 0) continue;

      for (const direction of ['forward', 'backward'] as const) {
        const segs = this.getLineSegments(lineId, direction, regime, weather);
        if (segs.length === 0) continue;

        const totalTripSec = segs.reduce(
          (acc, s, idx) =>
            acc + s.runSec + (idx < segs.length - 1 ? s.dwellSec : 0),
          0
        );

        const cal = this.getCalibration(lineId, direction);
        const dirOffset = direction === 'backward' ? headwaySec * 0.45 : 0;
        const phaseOffset = cal ? cal.phaseOffsetSec : dirOffset;
        const { pct, label } = this.getConfidenceScore(
          lineId,
          regime,
          weather,
          Boolean(cal)
        );

        // Keep provincial corridor markers crisp (cap max units per direction)
        const numSlots = Math.min(
          cfg.mode === 'provincial' ? 2 : 12,
          Math.ceil(totalTripSec / headwaySec) + 1
        );
        const baseCycle = Math.floor((secOfDay + phaseOffset) / headwaySec);

        for (let slot = 0; slot < numSlots; slot++) {
          const tripIndex = baseCycle - slot;
          const departureSec = tripIndex * headwaySec - phaseOffset;
          const elapsed = secOfDay - departureSec;

          if (elapsed < 0 || elapsed > totalTripSec) continue;

          let acc = 0;
          let matchedSeg: SegmentKinematics | null = null;
          let elapsedInSeg = 0;

          for (let sIdx = 0; sIdx < segs.length; sIdx++) {
            const s = segs[sIdx];
            const segTotal =
              s.runSec + (sIdx < segs.length - 1 ? s.dwellSec : 0);
            if (elapsed <= acc + segTotal) {
              matchedSeg = s;
              elapsedInSeg = elapsed - acc;
              break;
            }
            acc += segTotal;
          }

          if (!matchedSeg) continue;

          const sample = this.sampleSegmentAtElapsed(matchedSeg, elapsedInSeg);
          const etaToNextSec = Math.max(
            0,
            Math.round(matchedSeg.runSec - elapsedInSeg)
          );

          const dirCode = direction === 'forward' ? 'SB' : 'NB';
          const ferryDirCode = direction === 'forward' ? 'EB' : 'WB';
          const prefix =
            lineId === 'FERRY'
              ? `FERRY-${ferryDirCode}`
              : lineId === 'CAROUSEL'
              ? `BRT-${dirCode}`
              : `${cfg.karatulaCode}-${dirCode}`;
          const vehicleNum = String((Math.abs(tripIndex) % 24) + 1).padStart(
            2,
            '0'
          );

          const crowd = this.getStationCrowd(
            matchedSeg.toStation.id,
            regime,
            matchedSeg.toStation.isMajorHub
          );

          let adherenceLabel = 'On Schedule';
          const ulatNext = ulatService.getStationDelayPenalty(matchedSeg.toStation.id);
          if (ulatNext.delayMin > 0) {
            adherenceLabel = `+${ulatNext.delayMin}m Ulat Delay (${matchedSeg.toStation.shortName})`;
          } else if (weather === 'rain' && (lineId === 'CAROUSEL' || cfg.mode === 'provincial')) {
            adherenceLabel = '+Rain Traffic Buffer';
          } else if (weather === 'hyacinth' && lineId === 'FERRY') {
            adherenceLabel = '+8m Hyacinth Slowdown';
          } else if (cal) {
            adherenceLabel = 'Calibrated Live';
          }

          const fleetInfo = getFleetMetadata(lineId, Math.abs(tripIndex) + slot);

          vehicles.push({
            id: `${prefix}-${vehicleNum}`,
            lineId,
            fleetKey: fleetInfo.fleetKey,
            fleetModel: fleetInfo.model,
            fleetShortBadge: fleetInfo.shortBadge,
            fleetSpecs: fleetInfo.specs,
            direction,
            directionLabel:
              direction === 'forward'
                ? cfg.directions.forwardLabel
                : cfg.directions.backwardLabel,
            destinationName:
              direction === 'forward'
                ? cfg.directions.forwardTerminus
                : cfg.directions.backwardTerminus,
            lat: sample.lat,
            lng: sample.lng,
            bearingDeg: sample.bearingDeg,
            speedKmh: sample.speedKmh,
            nextStation: matchedSeg.toStation,
            prevStation: matchedSeg.fromStation,
            segmentProgress: sample.progress,
            etaToNextSec,
            crowdLoad: crowd.level,
            adherenceLabel,
            confidencePct: pct,
            confidenceLabel: label,
            isCalibrated: Boolean(cal),
            isDwelling: sample.isDwelling,
          });
        }
      }
    }

    return vehicles;
  }

  public getVehicleUpcomingStops(
    vehicle: PredictedVehicle,
    timestampMs: number,
    weather: WeatherCondition
  ): UpcomingStopEta[] {
    const pht = getPHTParts(timestampMs);
    const regime = this.getDemandRegime(pht);
    const segs = this.getLineSegments(
      vehicle.lineId,
      vehicle.direction,
      regime,
      weather
    );
    if (segs.length === 0) return [];

    const startIdx = segs.findIndex(
      (s) => s.toStation.id === vehicle.nextStation.id
    );
    if (startIdx === -1) return [];

    const results: UpcomingStopEta[] = [];
    let cumSec = vehicle.isDwelling ? 0 : vehicle.etaToNextSec;

    results.push({
      station: segs[startIdx].toStation,
      etaSeconds: Math.max(0, Math.round(cumSec)),
      arrivalClockTime: getPHTParts(timestampMs + cumSec * 1000)
        .formattedTimeShort,
      isDwellingHere: vehicle.isDwelling,
    });

    for (let j = startIdx + 1; j < segs.length; j++) {
      const prevSeg = segs[j - 1];
      const currSeg = segs[j];
      const remainingDwell =
        j === startIdx + 1 && vehicle.isDwelling
          ? Math.max(10, prevSeg.dwellSec * 0.5)
          : prevSeg.dwellSec;
      cumSec += remainingDwell + currSeg.runSec;
      results.push({
        station: currSeg.toStation,
        etaSeconds: Math.max(0, Math.round(cumSec)),
        arrivalClockTime: getPHTParts(timestampMs + cumSec * 1000)
          .formattedTimeShort,
        isDwellingHere: false,
      });
    }

    return results;
  }

  public getNextArrivalsForStation(
    station: Station,
    timestampMs: number,
    weather: WeatherCondition,
    countPerDirection = 3
  ): {
    forward: StationArrivalPrediction[];
    backward: StationArrivalPrediction[];
    lineStatus: LineOperationalStatus;
  } {
    const pht = getPHTParts(timestampMs);
    const regime = this.getDemandRegime(pht);
    const lineStatus = this.getLineStatus(station.lineId, pht, weather);
    const cfg = LINE_CONFIGS[station.lineId];

    if (!lineStatus.isOperational) {
      return { forward: [], backward: [], lineStatus };
    }

    const headwaySec = this.getHeadwaySec(station.lineId, regime);
    const secOfDay = pht.minutesSinceMidnight * 60;
    const stations = STATIONS_BY_LINE[station.lineId];

    const computeDir = (
      direction: 'forward' | 'backward'
    ): StationArrivalPrediction[] => {
      if (direction === 'forward' && station.index === stations.length - 1) {
        return [];
      }
      if (direction === 'backward' && station.index === 0) {
        return [];
      }

      const segs = this.getLineSegments(
        station.lineId,
        direction,
        regime,
        weather
      );
      let travelFromTerminusSec = 0;
      if (segs[0] && segs[0].fromStation.id !== station.id) {
        for (const seg of segs) {
          travelFromTerminusSec += seg.runSec;
          if (seg.toStation.id === station.id) {
            break;
          }
          travelFromTerminusSec += seg.dwellSec;
        }
      }

      const cal = this.getCalibration(station.lineId, direction);
      const dirOffset = direction === 'backward' ? headwaySec * 0.45 : 0;
      const phaseOffset = cal ? cal.phaseOffsetSec : dirOffset;
      const { pct, label } = this.getConfidenceScore(
        station.lineId,
        regime,
        weather,
        Boolean(cal)
      );

      const minTripIdx = Math.ceil(
        (secOfDay - travelFromTerminusSec + phaseOffset) / headwaySec
      );

      const stationUlat = ulatService.getStationDelayPenalty(station.id);
      const ulatExtraSec = stationUlat.delayMin * 60;

      const results: StationArrivalPrediction[] = [];
      for (let k = 0; k < countPerDirection; k++) {
        const tripIdx = minTripIdx + k;
        const arrivalSec =
          tripIdx * headwaySec - phaseOffset + travelFromTerminusSec + ulatExtraSec;
        const etaSec = Math.max(0, Math.round(arrivalSec - secOfDay));
        const arrivalTs = timestampMs + etaSec * 1000;
        const arrivalPht = getPHTParts(arrivalTs);

        if (!cfg.is24x7 && arrivalPht.minutesSinceMidnight > cfg.closeMinute) {
          continue;
        }

        const dirCode = direction === 'forward' ? 'SB' : 'NB';
        const ferryDirCode = direction === 'forward' ? 'EB' : 'WB';
        const prefix =
          station.lineId === 'FERRY'
            ? `FERRY-${ferryDirCode}`
            : station.lineId === 'CAROUSEL'
            ? `BRT-${dirCode}`
            : `${cfg.karatulaCode}-${dirCode}`;
        const num = String((Math.abs(tripIdx) % 24) + 1).padStart(2, '0');
        const crowd = this.getStationCrowd(
          station.id,
          regime,
          station.isMajorHub
        );

        results.push({
          vehicleId: `${prefix}-${num}`,
          direction,
          directionLabel:
            direction === 'forward'
              ? cfg.directions.forwardLabel
              : cfg.directions.backwardLabel,
          terminusName:
            direction === 'forward'
              ? cfg.directions.forwardTerminus
              : cfg.directions.backwardTerminus,
          etaMinutes: Math.max(1, Math.round(etaSec / 60)),
          etaSeconds: etaSec,
          arrivalClockTime: arrivalPht.formattedTimeShort,
          confidencePct: Math.max(55, pct - stationUlat.confidencePenalty),
          confidenceLabel: stationUlat.delayMin > 0 ? 'Ulat-Adjusted' : label,
          crowdLoad: crowd.level,
          isCalibrated: Boolean(cal),
        });
      }

      return results;
    };

    return {
      forward: computeDir('forward'),
      backward: computeDir('backward'),
      lineStatus,
    };
  }
}

function getFleetMetadata(
  lineId: LineId,
  indexSeed: number
): { fleetKey: FleetSvgKey; model: string; shortBadge: string; specs: string } {
  if (lineId === 'LRT1') {
    const fleet: {
      fleetKey: FleetSvgKey;
      model: string;
      shortBadge: string;
      specs: string;
    }[] = [
      {
        fleetKey: 'lrt1_13000',
        model: 'LRTA 13000 Class (CAF 4th Gen)',
        shortBadge: 'CAF 13000',
        specs: '4-Car Articulated LRV · CAF Spain / Mitsubishi · 1,388 pax cap',
      },
      {
        fleetKey: 'lrt1_1200',
        model: '1200 Class (Nippon Sharyo 3rd Gen)',
        shortBadge: '1200 NS',
        specs: '4-Car Stainless Articulated LRV · Nippon Sharyo Japan · 1,350 pax',
      },
      {
        fleetKey: 'lrt1_1100',
        model: '1100 Class (Hyundai 2nd Gen)',
        shortBadge: '1100 HYD',
        specs: '4-Car LRV · Hyundai Precision / Adtranz · 1,350 pax cap',
      },
    ];
    return fleet[indexSeed % fleet.length];
  }

  if (lineId === 'LRT2') {
    const fleet: {
      fleetKey: FleetSvgKey;
      model: string;
      shortBadge: string;
      specs: string;
    }[] = [
      {
        fleetKey: 'lrt2_2000',
        model: '2000 Class (Rotem-Toshiba)',
        shortBadge: 'ROTEM 2000',
        specs: '4-Car Heavy Rail EMU · Hyundai Rotem / Toshiba · 1,628 pax cap',
      },
      {
        fleetKey: 'lrt2_2g',
        model: 'Hyundai Rotem 2G (Refurbished)',
        shortBadge: 'ROTEM 2G',
        specs: '4-Car Heavy Rail EMU · Refurbished HVAC & LED Sign · 1,628 pax cap',
      },
    ];
    return fleet[indexSeed % fleet.length];
  }

  if (lineId === 'MRT3') {
    const fleet: {
      fleetKey: FleetSvgKey;
      model: string;
      shortBadge: string;
      specs: string;
    }[] = [
      {
        fleetKey: 'mrt3_tatra',
        model: 'ČKD Tatra RT8D5 (3-Car)',
        shortBadge: 'ČKD RT8D5',
        specs: '3-Car Articulated LRV · ČKD Tatra Prague · Sumitomo Rehab · 1,182 pax',
      },
      {
        fleetKey: 'mrt3_crrc',
        model: 'CRRC Dalian (48-Seat)',
        shortBadge: 'CRRC',
        specs: '3-Car Modern LRV · CRRC Dalian 48-Seat Config · 1,050 pax cap',
      },
    ];
    return fleet[indexSeed % fleet.length];
  }

  if (lineId === 'CAROUSEL') {
    return {
      fleetKey: 'brt_yutong',
      model: 'Yutong ZK6122 / Hino BRT',
      shortBadge: 'YUTONG BRT',
      specs: '12m Low-Floor City Bus · EDSA Median Busway Spec · 80 pax cap',
    };
  }

  if (lineId === 'FERRY') {
    const boats: {
      fleetKey: FleetSvgKey;
      model: string;
      shortBadge: string;
      specs: string;
    }[] = [
      {
        fleetKey: 'ferry_cat',
        model: 'MMDA Catamaran Ferry (M/B Mutya ng Pasig)',
        shortBadge: 'MMDA CATAMARAN',
        specs: 'MMDA Catamaran Ferry · Twin-Hull Aluminum · 57–70 pax cap',
      },
      {
        fleetKey: 'ferry_cat',
        model: 'MMDA Catamaran Ferry (M/B Guadalupe)',
        shortBadge: 'MMDA CATAMARAN',
        specs: 'MMDA Catamaran Ferry · Twin-Hull Aluminum · 57–70 pax cap',
      },
    ];
    return boats[indexSeed % boats.length];
  }

  return {
    fleetKey: 'brt_yutong',
    model: `${LINE_CONFIGS[lineId].operator}`,
    shortBadge: LINE_CONFIGS[lineId].karatulaCode,
    specs: `Active Corridor Unit · ${LINE_CONFIGS[lineId].fareSummary}`,
  };
}

export const predictionEngine = new PredictionEngine();
