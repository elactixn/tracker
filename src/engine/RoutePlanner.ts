import {
  CommuterType,
  LINE_CONFIGS,
  LineId,
  PROVINCIAL_GATEWAY_LINKS,
  ProvincialGatewayLink,
  STATIONS,
  STATIONS_BY_LINE,
  STATION_BY_ID,
  Station,
  TRANSFER_EDGES,
  WeatherCondition,
} from '../data/transitNetwork';
import { FareCalculator, FareQuote } from './FareCalculator';
import {
  DemandRegime,
  PHTDateParts,
  PredictionEngine,
  getPHTParts,
  haversineMeters,
  predictionEngine,
} from './PredictionEngine';
import { ulatService } from './UlatService';

export type RouteStrategy = 'fastest' | 'cheapest' | 'rainsafe';

export interface LocationEndpoint {
  kind: 'station' | 'custom';
  stationId?: string;
  label: string;
  shortLabel: string;
  lat: number;
  lng: number;
}

export interface RouteRideLeg {
  kind: 'ride';
  lineId: LineId;
  fromStation: Station;
  toStation: Station;
  directionLabel: string;
  terminusName: string;
  boardInstruction: string;
  boardLocation: string;
  alightLocation: string;
  stopCount: number;
  distanceKm: number;
  waitMinutes: number;
  rideMinutes: number;
  fare: FareQuote;
  polylineCoords: [number, number][];
  advisoryNote: string | null;
  isProvincialFeeder?: boolean;
  ulatDelayMin?: number;
}

export interface RouteTransferLeg {
  kind: 'transfer';
  fromStation: Station;
  toStation: Station;
  walkMinutes: number;
  description: string;
  walkthrough: string;
  isCovered: boolean;
  requiresTapOutReEnter: boolean;
}

export interface RouteAccessLeg {
  kind: 'access';
  mode: 'WALK' | 'TRICYCLE_JEEP';
  phase: 'first-mile' | 'last-mile';
  fromLabel: string;
  toLabel: string;
  fromCoords: [number, number];
  toCoords: [number, number];
  distanceM: number;
  minutes: number;
  farePeso: number;
  instruction: string;
  stationId: string;
}

export type RouteLeg = RouteRideLeg | RouteTransferLeg | RouteAccessLeg;

export interface LastTripAlert {
  severity: 'urgent' | 'missed';
  badgeText: string;
  detailText: string;
  lineId: LineId;
}

export interface ComputedRouteOption {
  id: string;
  strategy: RouteStrategy;
  badgeTitle: string;
  subtitle: string;
  totalMinutes: number;
  arrivalClockTime: string;
  beepTotal: number;
  sjtTotal: number;
  regularBeepTotal: number;
  transferCount: number;
  walkMinutesTotal: number;
  confidencePct: number;
  confidenceLabel: string;
  legs: RouteLeg[];
  usesFerry: boolean;
  usesProvincial: boolean;
  isPamilyaPassEligible: boolean;
  hasUlatBypassNote: boolean;
  lastTripAlert: LastTripAlert | null;
  signature: string;
}

interface GraphEdge {
  toId: string;
  kind: 'ride' | 'transfer' | 'feeder' | 'access';
  lineId?: LineId;
  minutes: number;
  costScore: number;
  rainSafeScore: number;
  transferWalkMin?: number;
  transferDesc?: string;
  transferWalkthrough?: string;
  isCovered?: boolean;
  gatewayLink?: ProvincialGatewayLink;
  feederDirection?: 'inbound' | 'outbound';
  feederDistanceKm?: number;
  accessInfo?: {
    mode: 'WALK' | 'TRICYCLE_JEEP';
    phase: 'first-mile' | 'last-mile';
    fromLabel: string;
    toLabel: string;
    fromCoords: [number, number];
    toCoords: [number, number];
    distanceM: number;
    farePeso: number;
    stationId: string;
  };
}

const CUSTOM_ORIGIN_NODE = '__CUSTOM_ORIGIN__';
const CUSTOM_DEST_NODE = '__CUSTOM_DEST__';

export function endpointFromStationId(stationId: string): LocationEndpoint {
  const st = STATION_BY_ID[stationId] ?? STATIONS[0];
  const cfg = LINE_CONFIGS[st.lineId];
  return {
    kind: 'station',
    stationId: st.id,
    label: `[${cfg.karatulaCode}] ${st.name}`,
    shortLabel: st.shortName,
    lat: st.lat,
    lng: st.lng,
  };
}

export class RoutePlanner {
  private engine: PredictionEngine;
  private fareCalc: FareCalculator;

  constructor(engine: PredictionEngine, fareCalc: FareCalculator) {
    this.engine = engine;
    this.fareCalc = fareCalc;
  }

  private computeAccessMetrics(
    distM: number,
    commuterType: CommuterType,
    weather: WeatherCondition
  ): {
    mode: 'WALK' | 'TRICYCLE_JEEP';
    minutes: number;
    farePeso: number;
  } {
    if (distM < 800) {
      const walkSpeedMPerMin = weather === 'rain' ? 58 : 72;
      return {
        mode: 'WALK',
        minutes: Math.max(2, Math.round(distM / walkSpeedMPerMin)),
        farePeso: 0,
      };
    }

    const roadKm = (distM / 1000) * 1.2;
    const speedKmh = weather === 'rain' ? 13 : 17;
    const minutes = Math.max(4, Math.round((roadKm / speedKmh) * 60));
    // Standard local tricycle / jeepney access ₱13–₱25 for short hops, scaling smoothly for outside-zone distances
    let regFare = 13;
    if (roadKm <= 2.2) regFare = 15;
    else if (roadKm <= 4.5) regFare = Math.min(25, Math.round(13 + (roadKm - 1) * 3.5));
    else regFare = Math.min(45, Math.round(20 + (roadKm - 4) * 2.5));

    const farePeso =
      commuterType === 'concession' ? Math.round(regFare * 0.8) : regFare;

    return {
      mode: 'TRICYCLE_JEEP',
      minutes,
      farePeso,
    };
  }

  private buildAdjacency(
    origin: LocationEndpoint,
    dest: LocationEndpoint,
    pht: PHTDateParts,
    regime: DemandRegime,
    weather: WeatherCondition,
    commuterType: CommuterType
  ): Map<string, GraphEdge[]> {
    const adj = new Map<string, GraphEdge[]>();
    for (const s of STATIONS) {
      adj.set(s.id, []);
    }

    const originStationId = origin.kind === 'station' ? origin.stationId : undefined;
    const destStationId = dest.kind === 'station' ? dest.stationId : undefined;

    const allLineIds = Object.keys(LINE_CONFIGS) as LineId[];
    const operationalStationIds = new Set<string>();

    for (const lineId of allLineIds) {
      const cfg = LINE_CONFIGS[lineId];
      const status = this.engine.getLineStatus(lineId, pht, weather);
      if (!status.isOperational && cfg.mode !== 'provincial') continue;

      const stations = STATIONS_BY_LINE[lineId];
      for (const st of stations) {
        operationalStationIds.add(st.id);
      }

      for (let i = 0; i < stations.length - 1; i++) {
        const a = stations[i];
        const b = stations[i + 1];

        const minForward = this.engine.getTravelTimeMinutesBetweenStations(
          lineId,
          i,
          i + 1,
          regime,
          weather
        );
        const minBackward = this.engine.getTravelTimeMinutesBetweenStations(
          lineId,
          i + 1,
          i,
          regime,
          weather
        );

        // Apply active Bayanihan Ulat delay penalties at reported stations
        const ulatA = ulatService.getStationDelayPenalty(a.id).delayMin;
        const ulatB = ulatService.getStationDelayPenalty(b.id).delayMin;

        const hopFare =
          lineId === 'FERRY'
            ? 0
            : lineId === 'CAROUSEL'
            ? commuterType === 'concession'
              ? 2.4
              : 3.0
            : lineId === 'LRT2' || lineId === 'MRT3'
            ? 1.1
            : cfg.mode === 'provincial'
            ? 4.5
            : commuterType === 'concession'
            ? 1.0
            : 2.0;

        const rainPenalty =
          weather === 'rain'
            ? lineId === 'CAROUSEL'
              ? 1.6
              : lineId === 'FERRY'
              ? 2.4
              : cfg.mode === 'provincial'
              ? 1.45
              : 0.85
            : lineId === 'FERRY' && weather === 'hyacinth'
            ? 2.2
            : 1.0;

        adj.get(a.id)?.push({
          toId: b.id,
          kind: 'ride',
          lineId,
          minutes: minForward + ulatB * 0.55,
          costScore: hopFare * 3 + (minForward + ulatB * 0.55) * 0.15,
          rainSafeScore: minForward * rainPenalty + ulatB * 0.55,
        });

        adj.get(b.id)?.push({
          toId: a.id,
          kind: 'ride',
          lineId,
          minutes: minBackward + ulatA * 0.55,
          costScore: hopFare * 3 + (minBackward + ulatA * 0.55) * 0.15,
          rainSafeScore: minBackward * rainPenalty + ulatA * 0.55,
        });
      }
    }

    // Add NCR walking transfer edges
    for (const tx of TRANSFER_EDGES) {
      const fromSt = STATION_BY_ID[tx.fromStationId];
      const toSt = STATION_BY_ID[tx.toStationId];
      if (!fromSt || !toSt) continue;

      const fromStatus = this.engine.getLineStatus(fromSt.lineId, pht, weather);
      const toStatus = this.engine.getLineStatus(toSt.lineId, pht, weather);

      const isEscoltaEndpointWalk =
        (tx.fromStationId === 'LRT1-11' &&
          tx.toStationId === 'FERRY-01' &&
          (originStationId === 'FERRY-01' || destStationId === 'FERRY-01') &&
          fromStatus.isOperational) ||
        (tx.toStationId === 'LRT1-11' &&
          tx.fromStationId === 'FERRY-01' &&
          (originStationId === 'FERRY-01' || destStationId === 'FERRY-01') &&
          toStatus.isOperational);

      if ((!fromStatus.isOperational || !toStatus.isOperational) && !isEscoltaEndpointWalk) {
        continue;
      }

      const walkMin = this.engine.getTransferWalkMinutes(
        tx.walkMinutes,
        tx.isCovered,
        weather
      );

      const ulatTo = ulatService.getStationDelayPenalty(toSt.id).delayMin;
      const ulatFrom = ulatService.getStationDelayPenalty(fromSt.id).delayMin;

      const waitPenaltyTo = isEscoltaEndpointWalk
        ? 0
        : Math.min(18, this.engine.getHeadwaySec(toSt.lineId, regime) / 120) + 1.5;
      const waitPenaltyFrom = isEscoltaEndpointWalk
        ? 0
        : Math.min(18, this.engine.getHeadwaySec(fromSt.lineId, regime) / 120) + 1.5;

      const transferFarePenaltyTo =
        toSt.lineId === 'FERRY'
          ? 0
          : toSt.lineId === 'LRT2' || toSt.lineId === 'MRT3'
          ? 7
          : 15;
      const transferFarePenaltyFrom =
        fromSt.lineId === 'FERRY'
          ? 0
          : fromSt.lineId === 'LRT2' || fromSt.lineId === 'MRT3'
          ? 7
          : 15;

      const exposedPenalty =
        weather === 'rain' && !tx.isCovered ? 28 : tx.isCovered ? 4 : 10;

      adj.get(fromSt.id)?.push({
        toId: toSt.id,
        kind: 'transfer',
        minutes: walkMin + waitPenaltyTo + ulatTo,
        costScore: transferFarePenaltyTo + walkMin * 0.5,
        rainSafeScore: walkMin + waitPenaltyTo + exposedPenalty + 12 + ulatTo,
        transferWalkMin: walkMin,
        transferDesc: tx.description,
        transferWalkthrough: tx.walkthrough,
        isCovered: tx.isCovered,
      });

      adj.get(toSt.id)?.push({
        toId: fromSt.id,
        kind: 'transfer',
        minutes: walkMin + waitPenaltyFrom + ulatFrom,
        costScore: transferFarePenaltyFrom + walkMin * 0.5,
        rainSafeScore: walkMin + waitPenaltyFrom + exposedPenalty + 12 + ulatFrom,
        transferWalkMin: walkMin,
        transferDesc: tx.description,
        transferWalkthrough: tx.walkthrough,
        isCovered: tx.isCovered,
      });
    }

    // Add Provincial Gateway Feeder Links
    for (const gw of PROVINCIAL_GATEWAY_LINKS) {
      const provSt = STATION_BY_ID[gw.corridorHubStationId];
      const ncrSt = STATION_BY_ID[gw.gatewayStationId];
      if (!provSt || !ncrSt) continue;

      const ncrStatus = this.engine.getLineStatus(ncrSt.lineId, pht, weather);
      if (!ncrStatus.isOperational) continue;

      const { minutes, distanceKm } = this.engine.getProvincialFeederMinutes(
        provSt.lat,
        provSt.lng,
        ncrSt.lat,
        ncrSt.lng,
        gw.roadType,
        regime,
        weather
      );

      const walkAtGw = this.engine.getTransferWalkMinutes(
        gw.walkMinutesAtGateway,
        Boolean(gw.coveredGateway),
        weather
      );

      const fareQuote = this.fareCalc.calculateProvincialFeederFare(
        gw,
        distanceKm,
        commuterType
      );

      const p2pWaitPenalty = gw.isExpressP2P ? 6 : 3;
      const rainMultiplier =
        weather === 'rain' && !gw.coveredGateway ? 1.45 : 1.05;

      const ulatNcr = ulatService.getStationDelayPenalty(ncrSt.id).delayMin;
      const ulatProv = ulatService.getStationDelayPenalty(provSt.id).delayMin;

      adj.get(provSt.id)?.push({
        toId: ncrSt.id,
        kind: 'feeder',
        lineId: gw.corridorId,
        minutes: minutes + walkAtGw + p2pWaitPenalty + ulatNcr,
        costScore: fareQuote.beepFare * 2.1 + minutes * 0.25,
        rainSafeScore:
          (minutes + walkAtGw) * rainMultiplier +
          (gw.coveredGateway ? 2 : 10) +
          ulatNcr,
        gatewayLink: gw,
        feederDirection: 'inbound',
        feederDistanceKm: distanceKm,
      });

      adj.get(ncrSt.id)?.push({
        toId: provSt.id,
        kind: 'feeder',
        lineId: gw.corridorId,
        minutes: minutes + walkAtGw + p2pWaitPenalty + ulatProv,
        costScore: fareQuote.beepFare * 2.1 + minutes * 0.25,
        rainSafeScore:
          (minutes + walkAtGw) * rainMultiplier +
          (gw.coveredGateway ? 2 : 10) +
          ulatProv,
        gatewayLink: gw,
        feederDirection: 'outbound',
        feederDistanceKm: distanceKm,
      });
    }

    // Outside-Zone First-Mile / Last-Mile Access Links
    const activeStations = STATIONS.filter((s) => operationalStationIds.has(s.id));

    if (origin.kind === 'custom') {
      adj.set(CUSTOM_ORIGIN_NODE, []);
      const ranked = activeStations
        .map((st) => ({
          st,
          distM: haversineMeters(origin.lat, origin.lng, st.lat, st.lng),
        }))
        .sort((a, b) => a.distM - b.distM)
        .slice(0, 4);

      for (const { st, distM } of ranked) {
        const access = this.computeAccessMetrics(distM, commuterType, weather);
        const ulatSt = ulatService.getStationDelayPenalty(st.id).delayMin;
        adj.get(CUSTOM_ORIGIN_NODE)?.push({
          toId: st.id,
          kind: 'access',
          minutes: access.minutes + ulatSt,
          costScore: access.farePeso * 2.2 + access.minutes * 0.4,
          rainSafeScore:
            access.minutes * (weather === 'rain' && access.mode === 'WALK' ? 1.8 : 1.1) +
            ulatSt,
          accessInfo: {
            mode: access.mode,
            phase: 'first-mile',
            fromLabel: origin.shortLabel,
            toLabel: `${st.name} (${LINE_CONFIGS[st.lineId].karatulaCode})`,
            fromCoords: [origin.lat, origin.lng],
            toCoords: [st.lat, st.lng],
            distanceM: Math.round(distM),
            farePeso: access.farePeso,
            stationId: st.id,
          },
        });
      }
    }

    if (dest.kind === 'custom') {
      adj.set(CUSTOM_DEST_NODE, []);
      const ranked = activeStations
        .map((st) => ({
          st,
          distM: haversineMeters(dest.lat, dest.lng, st.lat, st.lng),
        }))
        .sort((a, b) => a.distM - b.distM)
        .slice(0, 4);

      for (const { st, distM } of ranked) {
        const access = this.computeAccessMetrics(distM, commuterType, weather);
        adj.get(st.id)?.push({
          toId: CUSTOM_DEST_NODE,
          kind: 'access',
          minutes: access.minutes,
          costScore: access.farePeso * 2.2 + access.minutes * 0.4,
          rainSafeScore:
            access.minutes * (weather === 'rain' && access.mode === 'WALK' ? 1.8 : 1.1),
          accessInfo: {
            mode: access.mode,
            phase: 'last-mile',
            fromLabel: `${st.name} (${LINE_CONFIGS[st.lineId].karatulaCode})`,
            toLabel: dest.shortLabel,
            fromCoords: [st.lat, st.lng],
            toCoords: [dest.lat, dest.lng],
            distanceM: Math.round(distM),
            farePeso: access.farePeso,
            stationId: st.id,
          },
        });
      }
    }

    return adj;
  }

  private runDijkstra(
    originNodeId: string,
    destNodeId: string,
    adj: Map<string, GraphEdge[]>,
    strategy: RouteStrategy
  ): { pathIds: string[]; edgesUsed: GraphEdge[] } | null {
    const dist = new Map<string, number>();
    const prev = new Map<string, { nodeId: string; edge: GraphEdge } | null>();
    const visited = new Set<string>();

    for (const id of adj.keys()) {
      dist.set(id, Infinity);
      prev.set(id, null);
    }
    dist.set(originNodeId, 0);

    const queue: string[] = [originNodeId];

    while (queue.length > 0) {
      queue.sort(
        (a, b) => (dist.get(a) ?? Infinity) - (dist.get(b) ?? Infinity)
      );
      const u = queue.shift()!;
      if (visited.has(u)) continue;
      visited.add(u);

      if (u === destNodeId) break;

      const uDist = dist.get(u) ?? Infinity;
      const neighbors = adj.get(u) ?? [];

      for (const edge of neighbors) {
        if (visited.has(edge.toId)) continue;
        const weight =
          strategy === 'fastest'
            ? edge.minutes
            : strategy === 'cheapest'
            ? edge.costScore
            : edge.rainSafeScore;

        const alt = uDist + weight;
        if (alt < (dist.get(edge.toId) ?? Infinity)) {
          dist.set(edge.toId, alt);
          prev.set(edge.toId, { nodeId: u, edge });
          queue.push(edge.toId);
        }
      }
    }

    if ((dist.get(destNodeId) ?? Infinity) === Infinity) return null;

    const pathIds: string[] = [];
    const edgesUsed: GraphEdge[] = [];
    let curr: string | null = destNodeId;

    while (curr) {
      pathIds.unshift(curr);
      const p = prev.get(curr);
      if (!p) break;
      edgesUsed.unshift(p.edge);
      curr = p.nodeId;
    }

    return { pathIds, edgesUsed };
  }

  private getLegPolyline(
    lineId: LineId,
    fromIdx: number,
    toIdx: number
  ): [number, number][] {
    const fullLineCoords = this.engine.getLinePolylineCoords(lineId);
    const stations = STATIONS_BY_LINE[lineId];
    const fromSt = stations[fromIdx];
    const toSt = stations[toIdx];
    if (!fromSt || !toSt) return [];

    const startIdx = fullLineCoords.findIndex(
      ([lat, lng]) =>
        Math.abs(lat - fromSt.lat) < 1e-5 && Math.abs(lng - fromSt.lng) < 1e-5
    );
    const endIdx = fullLineCoords.findIndex(
      ([lat, lng]) =>
        Math.abs(lat - toSt.lat) < 1e-5 && Math.abs(lng - toSt.lng) < 1e-5
    );

    if (startIdx === -1 || endIdx === -1) {
      return [
        [fromSt.lat, fromSt.lng],
        [toSt.lat, toSt.lng],
      ];
    }

    if (startIdx <= endIdx) {
      return fullLineCoords.slice(startIdx, endIdx + 1);
    }
    return fullLineCoords.slice(endIdx, startIdx + 1).reverse();
  }

  private buildNcrBoardInstruction(
    lineId: LineId,
    directionLabel: string,
    terminusName: string
  ): string {
    const cfg = LINE_CONFIGS[lineId];
    if (lineId === 'FERRY') {
      return `BOARD: MMDA Pasig River Ferry — ${directionLabel} (${terminusName})`;
    }
    if (lineId === 'CAROUSEL') {
      return `BOARD: EDSA Carousel Bus — ${directionLabel} ("${terminusName}")`;
    }
    return `BOARD: ${cfg.karatulaCode} ${directionLabel} (${terminusName})`;
  }

  private materializeRoute(
    pathResult: { pathIds: string[]; edgesUsed: GraphEdge[] },
    strategy: RouteStrategy,
    timestampMs: number,
    pht: PHTDateParts,
    regime: DemandRegime,
    weather: WeatherCondition,
    commuterType: CommuterType
  ): ComputedRouteOption | null {
    const { pathIds, edgesUsed } = pathResult;
    if (edgesUsed.length === 0) return null;

    const legs: RouteLeg[] = [];
    const legBoardings: {
      lineId: LineId;
      boardMs: number;
      stationName: string;
    }[] = [];
    let i = 0;
    let runningTimeMs = timestampMs;
    let hasUlatBypassNote = false;

    while (i < edgesUsed.length) {
      const edge = edgesUsed[i];

      if (edge.kind === 'access' && edge.accessInfo) {
        const info = edge.accessInfo;
        const mins = Math.round(edge.minutes);
        runningTimeMs += mins * 60 * 1000;
        const distLabel =
          info.distanceM < 1000
            ? `${info.distanceM}m`
            : `${(info.distanceM / 1000).toFixed(1)} km`;

        legs.push({
          kind: 'access',
          mode: info.mode,
          phase: info.phase,
          fromLabel: info.fromLabel,
          toLabel: info.toLabel,
          fromCoords: info.fromCoords,
          toCoords: info.toCoords,
          distanceM: info.distanceM,
          minutes: mins,
          farePeso: info.farePeso,
          stationId: info.stationId,
          instruction:
            info.mode === 'WALK'
              ? `Walk ${distLabel} (${mins} min) from ${info.fromLabel} to ${info.toLabel}`
              : `Ride Tricycle / Local Jeepney (${distLabel}, ~${mins} min) from ${info.fromLabel} to ${info.toLabel}`,
        });
        i += 1;
        continue;
      }

      if (edge.kind === 'transfer') {
        const fromSt = STATION_BY_ID[pathIds[i]];
        const toSt = STATION_BY_ID[pathIds[i + 1]];
        const walkMin = edge.transferWalkMin ?? 5;
        runningTimeMs += walkMin * 60 * 1000;
        legs.push({
          kind: 'transfer',
          fromStation: fromSt,
          toStation: toSt,
          walkMinutes: walkMin,
          description: edge.transferDesc ?? `${walkMin} min walking transfer`,
          walkthrough:
            edge.transferWalkthrough ??
            `Walk from ${fromSt.name} to ${toSt.name} (${walkMin} min walk).`,
          isCovered: Boolean(edge.isCovered),
          requiresTapOutReEnter: true,
        });
        i += 1;
        continue;
      }

      if (edge.kind === 'feeder') {
        const gw = edge.gatewayLink!;
        const isInbound = edge.feederDirection === 'inbound';

        if (isInbound) {
          const startProvSt = STATION_BY_ID[pathIds[i]];
          const ncrGatewaySt = STATION_BY_ID[pathIds[i + 1]];

          const feederStats = this.engine.getProvincialFeederMinutes(
            startProvSt.lat,
            startProvSt.lng,
            ncrGatewaySt.lat,
            ncrGatewaySt.lng,
            gw.roadType,
            regime,
            weather
          );

          const waitMinutes = gw.isExpressP2P
            ? 8
            : Math.max(3, Math.round(regime.provincialHeadwayMin / 2));
          const ulatDelay = ulatService.getStationDelayPenalty(ncrGatewaySt.id).delayMin;
          if (ulatDelay > 0) hasUlatBypassNote = true;
          const rideMinutes = Math.max(5, feederStats.minutes + ulatDelay);
          legBoardings.push({
            lineId: gw.corridorId,
            boardMs: runningTimeMs,
            stationName: startProvSt.shortName,
          });
          runningTimeMs += (waitMinutes + rideMinutes) * 60 * 1000;

          const fare = this.fareCalc.calculateProvincialFeederFare(
            gw,
            feederStats.distanceKm,
            commuterType
          );

          legs.push({
            kind: 'ride',
            lineId: gw.corridorId,
            fromStation: startProvSt,
            toStation: ncrGatewaySt,
            directionLabel: 'Metro Manila Inbound',
            terminusName: gw.gatewayDisplayName,
            boardInstruction: `BOARD: ${gw.vehicleLabel} (${gw.inboundSignboard})`,
            boardLocation: `${startProvSt.name} Terminal / Stop`,
            alightLocation: gw.gatewayDisplayName,
            stopCount: 1,
            distanceKm: feederStats.distanceKm,
            waitMinutes,
            rideMinutes,
            fare,
            polylineCoords: [
              [startProvSt.lat, startProvSt.lng],
              [ncrGatewaySt.lat, ncrGatewaySt.lng],
            ],
            advisoryNote:
              weather === 'rain'
                ? 'Habagat Rain: Provincial road speed adjusted (-22%).'
                : null,
            isProvincialFeeder: true,
            ulatDelayMin: ulatDelay,
          });

          const nextEdgeAfter = edgesUsed[i + 1];
          if (
            i + 1 < edgesUsed.length &&
            nextEdgeAfter &&
            nextEdgeAfter.kind !== 'access'
          ) {
            const walkAtGw = this.engine.getTransferWalkMinutes(
              gw.walkMinutesAtGateway,
              Boolean(gw.coveredGateway),
              weather
            );
            const nextSt = STATION_BY_ID[pathIds[i + 2]];
            if (nextSt) {
              runningTimeMs += walkAtGw * 60 * 1000;
              legs.push({
                kind: 'transfer',
                fromStation: ncrGatewaySt,
                toStation: nextSt,
                walkMinutes: walkAtGw,
                description: `${walkAtGw} min gateway walk at ${ncrGatewaySt.shortName}`,
                walkthrough: gw.inboundWalkthrough,
                isCovered: Boolean(gw.coveredGateway),
                requiresTapOutReEnter: true,
              });
            }
          }

          i += 1;
          continue;
        }

        // Outbound feeder
        const startNcrSt = STATION_BY_ID[pathIds[i]];
        const provHubSt = STATION_BY_ID[pathIds[i + 1]];
        let endProvIdx = i + 1;
        while (
          endProvIdx < edgesUsed.length &&
          edgesUsed[endProvIdx].kind === 'ride' &&
          edgesUsed[endProvIdx].lineId === gw.corridorId
        ) {
          endProvIdx += 1;
        }
        const finalProvSt = STATION_BY_ID[pathIds[endProvIdx]];
        const corridorStopCount = Math.abs(
          finalProvSt.index - provHubSt.index
        );

        const corridorRideMin =
          corridorStopCount > 0
            ? Math.round(
                this.engine.getTravelTimeMinutesBetweenStations(
                  gw.corridorId,
                  provHubSt.index,
                  finalProvSt.index,
                  regime,
                  weather
                )
              )
            : 0;

        const corridorDistKm =
          corridorStopCount > 0
            ? this.engine.getStationDistanceKm(
                gw.corridorId,
                provHubSt.index,
                finalProvSt.index
              ) * 1.18
            : 0;

        const feederStats = this.engine.getProvincialFeederMinutes(
          startNcrSt.lat,
          startNcrSt.lng,
          provHubSt.lat,
          provHubSt.lng,
          gw.roadType,
          regime,
          weather
        );

        const totalDistKm = Number(
          (feederStats.distanceKm + corridorDistKm).toFixed(1)
        );
        const walkAtGw = this.engine.getTransferWalkMinutes(
          gw.walkMinutesAtGateway,
          Boolean(gw.coveredGateway),
          weather
        );

        if (legs.some((l) => l.kind === 'ride')) {
          legs.push({
            kind: 'transfer',
            fromStation: startNcrSt,
            toStation: provHubSt,
            walkMinutes: walkAtGw,
            description: `${walkAtGw} min walk to ${gw.vehicleLabel}`,
            walkthrough: gw.outboundWalkthrough,
            isCovered: Boolean(gw.coveredGateway),
            requiresTapOutReEnter: true,
          });
          runningTimeMs += walkAtGw * 60 * 1000;
        }

        const waitMinutes = gw.isExpressP2P
          ? 8
          : Math.max(3, Math.round(regime.provincialHeadwayMin / 2));
        const rideMinutes = Math.max(5, feederStats.minutes + corridorRideMin);
        legBoardings.push({
          lineId: gw.corridorId,
          boardMs: runningTimeMs,
          stationName: startNcrSt.shortName,
        });
        runningTimeMs += (waitMinutes + rideMinutes) * 60 * 1000;

        const corridorPolyline =
          corridorStopCount > 0
            ? this.getLegPolyline(
                gw.corridorId,
                provHubSt.index,
                finalProvSt.index
              )
            : [[provHubSt.lat, provHubSt.lng] as [number, number]];

        const fare = this.fareCalc.calculateProvincialFeederFare(
          gw,
          totalDistKm,
          commuterType
        );

        legs.push({
          kind: 'ride',
          lineId: gw.corridorId,
          fromStation: startNcrSt,
          toStation: finalProvSt,
          directionLabel: 'Provincial Outbound',
          terminusName: finalProvSt.name,
          boardInstruction: `BOARD: ${gw.vehicleLabel} (${gw.outboundSignboard})`,
          boardLocation: gw.gatewayDisplayName,
          alightLocation: `${finalProvSt.name} Stop`,
          stopCount: corridorStopCount + 1,
          distanceKm: totalDistKm,
          waitMinutes,
          rideMinutes,
          fare,
          polylineCoords: [
            [startNcrSt.lat, startNcrSt.lng],
            ...corridorPolyline,
          ],
          advisoryNote:
            weather === 'rain'
              ? 'Habagat Rain: Provincial road speed adjusted (-22%).'
              : null,
          isProvincialFeeder: true,
        });

        i = endProvIdx;
        continue;
      }

      // Standard ride leg
      const lineId = edge.lineId!;
      const startStation = STATION_BY_ID[pathIds[i]];
      let endIdx = i + 1;
      while (
        endIdx < edgesUsed.length &&
        edgesUsed[endIdx].kind === 'ride' &&
        edgesUsed[endIdx].lineId === lineId
      ) {
        endIdx += 1;
      }
      const endStation = STATION_BY_ID[pathIds[endIdx]];

      const nextEdge = edgesUsed[endIdx];
      if (
        nextEdge &&
        nextEdge.kind === 'feeder' &&
        nextEdge.feederDirection === 'inbound' &&
        nextEdge.gatewayLink?.corridorId === lineId
      ) {
        const gw = nextEdge.gatewayLink;
        const ncrGatewaySt = STATION_BY_ID[pathIds[endIdx + 1]];

        const corridorStopCount = Math.abs(
          endStation.index - startStation.index
        );
        const corridorRideMin = Math.round(
          this.engine.getTravelTimeMinutesBetweenStations(
            lineId,
            startStation.index,
            endStation.index,
            regime,
            weather
          )
        );
        const corridorDistKm =
          this.engine.getStationDistanceKm(
            lineId,
            startStation.index,
            endStation.index
          ) * 1.18;

        const feederStats = this.engine.getProvincialFeederMinutes(
          endStation.lat,
          endStation.lng,
          ncrGatewaySt.lat,
          ncrGatewaySt.lng,
          gw.roadType,
          regime,
          weather
        );

        const totalDistKm = Number(
          (corridorDistKm + feederStats.distanceKm).toFixed(1)
        );
        const waitMinutes = gw.isExpressP2P
          ? 8
          : Math.max(3, Math.round(regime.provincialHeadwayMin / 2));
        const ulatDelay = Math.max(
          ulatService.getStationDelayPenalty(startStation.id).delayMin,
          ulatService.getStationDelayPenalty(ncrGatewaySt.id).delayMin
        );
        if (ulatDelay > 0) hasUlatBypassNote = true;
        const rideMinutes = Math.max(
          5,
          corridorRideMin + feederStats.minutes + ulatDelay
        );
        legBoardings.push({
          lineId,
          boardMs: runningTimeMs,
          stationName: startStation.shortName,
        });
        runningTimeMs += (waitMinutes + rideMinutes) * 60 * 1000;

        const corridorPoly = this.getLegPolyline(
          lineId,
          startStation.index,
          endStation.index
        );

        const fare = this.fareCalc.calculateProvincialFeederFare(
          gw,
          totalDistKm,
          commuterType
        );

        legs.push({
          kind: 'ride',
          lineId,
          fromStation: startStation,
          toStation: ncrGatewaySt,
          directionLabel: 'Metro Manila Inbound',
          terminusName: gw.gatewayDisplayName,
          boardInstruction: `BOARD: ${gw.vehicleLabel} (${gw.inboundSignboard})`,
          boardLocation: `${startStation.name} Stop`,
          alightLocation: gw.gatewayDisplayName,
          stopCount: corridorStopCount + 1,
          distanceKm: totalDistKm,
          waitMinutes,
          rideMinutes,
          fare,
          polylineCoords: [
            ...corridorPoly,
            [ncrGatewaySt.lat, ncrGatewaySt.lng],
          ],
          advisoryNote:
            weather === 'rain'
              ? 'Habagat Rain: Provincial road speed adjusted (-22%).'
              : null,
          isProvincialFeeder: true,
          ulatDelayMin: ulatDelay,
        });

        const afterGwEdge = edgesUsed[endIdx + 1];
        if (
          endIdx + 1 < edgesUsed.length &&
          afterGwEdge &&
          afterGwEdge.kind !== 'access'
        ) {
          const walkAtGw = this.engine.getTransferWalkMinutes(
            gw.walkMinutesAtGateway,
            Boolean(gw.coveredGateway),
            weather
          );
          const nextSt = STATION_BY_ID[pathIds[endIdx + 2]];
          if (nextSt) {
            runningTimeMs += walkAtGw * 60 * 1000;
            legs.push({
              kind: 'transfer',
              fromStation: ncrGatewaySt,
              toStation: nextSt,
              walkMinutes: walkAtGw,
              description: `${walkAtGw} min gateway walk at ${ncrGatewaySt.shortName}`,
              walkthrough: gw.inboundWalkthrough,
              isCovered: Boolean(gw.coveredGateway),
              requiresTapOutReEnter: true,
            });
          }
        }

        i = endIdx + 1;
        continue;
      }

      if (startStation.id === endStation.id) {
        i = endIdx;
        continue;
      }

      const direction =
        endStation.index > startStation.index ? 'forward' : 'backward';
      const cfg = LINE_CONFIGS[lineId];

      const arrivals = this.engine.getNextArrivalsForStation(
        startStation,
        runningTimeMs,
        weather,
        1
      );
      const dirArrivals =
        direction === 'forward' ? arrivals.forward : arrivals.backward;
      const waitMinutes =
        dirArrivals.length > 0
          ? Math.min(25, Math.max(1, dirArrivals[0].etaMinutes))
          : Math.max(
              2,
              Math.round(this.engine.getHeadwaySec(lineId, regime) / 120)
            );

      const ulatDelay = Math.max(
        ulatService.getStationDelayPenalty(startStation.id).delayMin,
        ulatService.getStationDelayPenalty(endStation.id).delayMin
      );
      if (ulatDelay > 0) hasUlatBypassNote = true;

      const rideMinutes = Math.max(
        1,
        Math.round(
          this.engine.getTravelTimeMinutesBetweenStations(
            lineId,
            startStation.index,
            endStation.index,
            regime,
            weather
          )
        )
      );

      const distKm = Number(
        (
          this.engine.getStationDistanceKm(
            lineId,
            startStation.index,
            endStation.index
          ) * (cfg.mode === 'provincial' ? 1.18 : 1.04)
        ).toFixed(1)
      );

      legBoardings.push({
        lineId,
        boardMs: runningTimeMs,
        stationName: startStation.shortName,
      });
      runningTimeMs += (waitMinutes + rideMinutes) * 60 * 1000;

      const fare = this.fareCalc.calculateLegFare(
        lineId,
        startStation.index,
        endStation.index,
        commuterType,
        pht.isSunday
      );

      const lineStatus = this.engine.getLineStatus(lineId, pht, weather);
      const dirLabel =
        direction === 'forward'
          ? cfg.directions.forwardLabel
          : cfg.directions.backwardLabel;
      const termName =
        direction === 'forward'
          ? cfg.directions.forwardTerminus
          : cfg.directions.backwardTerminus;

      legs.push({
        kind: 'ride',
        lineId,
        fromStation: startStation,
        toStation: endStation,
        directionLabel: dirLabel,
        terminusName: termName,
        boardInstruction: this.buildNcrBoardInstruction(
          lineId,
          dirLabel,
          termName
        ),
        boardLocation: `${startStation.name} (${cfg.karatulaCode})`,
        alightLocation: `${endStation.name}`,
        stopCount: Math.abs(endStation.index - startStation.index),
        distanceKm: distKm,
        waitMinutes,
        rideMinutes,
        fare,
        polylineCoords: this.getLegPolyline(
          lineId,
          startStation.index,
          endStation.index
        ),
        advisoryNote: lineStatus.advisoryText,
        ulatDelayMin: ulatDelay,
      });

      i = endIdx;
    }

    const rideLegs = legs.filter((l): l is RouteRideLeg => l.kind === 'ride');
    const accessLegs = legs.filter(
      (l): l is RouteAccessLeg => l.kind === 'access'
    );
    if (rideLegs.length === 0 && accessLegs.length === 0) return null;

    const transferLegs = legs.filter(
      (l): l is RouteTransferLeg => l.kind === 'transfer'
    );

    const totalMinutes = legs.reduce((acc, l) => {
      if (l.kind === 'ride') return acc + l.waitMinutes + l.rideMinutes;
      if (l.kind === 'access') return acc + l.minutes;
      return acc + l.walkMinutes;
    }, 0);

    const walkMinutesTotal =
      transferLegs.reduce((acc, l) => acc + l.walkMinutes, 0) +
      accessLegs
        .filter((a) => a.mode === 'WALK')
        .reduce((acc, a) => acc + a.minutes, 0);

    const accessFareTotal = accessLegs.reduce((acc, a) => acc + a.farePeso, 0);

    const beepTotal = Number(
      (
        rideLegs.reduce((acc, l) => acc + l.fare.beepFare, 0) + accessFareTotal
      ).toFixed(2)
    );
    const sjtTotal = Number(
      (
        rideLegs.reduce((acc, l) => acc + l.fare.sjtFare, 0) + accessFareTotal
      ).toFixed(2)
    );
    const regularBeepTotal = Number(
      (
        rideLegs.reduce((acc, l) => acc + l.fare.regularBeepFare, 0) +
        accessFareTotal
      ).toFixed(2)
    );

    const arrivalPht = getPHTParts(timestampMs + totalMinutes * 60 * 1000);

    const confScores =
      rideLegs.length > 0
        ? rideLegs.map((l) =>
            this.engine.getConfidenceScore(
              l.lineId,
              regime,
              weather,
              Boolean(
                this.engine.getCalibration(
                  l.lineId,
                  l.toStation.index > l.fromStation.index
                    ? 'forward'
                    : 'backward'
                )
              )
            )
          )
        : [{ pct: 90, label: 'Access Only' }];

    const minConf = confScores.reduce(
      (min, curr) => (curr.pct < min.pct ? curr : min),
      confScores[0]
    );

    const signature = [
      ...accessLegs.map((a) => `${a.phase}:${a.stationId}`),
      ...rideLegs.map((l) => `${l.lineId}:${l.fromStation.id}->${l.toStation.id}`),
    ].join('|');

    const titles: Record<RouteStrategy, { badge: string; sub: string }> = {
      fastest: {
        badge: '⚡ PINAKAMABILIS',
        sub: 'Shortest predicted door-to-door time (Ulat-aware)',
      },
      cheapest: {
        badge: '💸 PINAKATIPID',
        sub: 'Lowest combined fare across rail, jeepney & ferry',
      },
      rainsafe: {
        badge: '☔ RAIN-SAFE',
        sub: 'Fewer transfers & prioritizes covered walkways',
      },
    };

    // Evaluate last-trip cutoff & "Alis Na!" departure countdown across ride legs
    let lastTripAlert: LastTripAlert | null = null;
    let minUrgentCutoff = Infinity;
    for (const lb of legBoardings) {
      const lCfg = LINE_CONFIGS[lb.lineId];
      if (lCfg.is24x7) continue;
      const boardPht = getPHTParts(lb.boardMs);
      const boardMin = boardPht.minutesSinceMidnight;
      const isAfterCutoff =
        boardMin < lCfg.openMinute || boardMin > lCfg.closeMinute;
      if (isAfterCutoff) {
        lastTripAlert = {
          severity: 'missed',
          lineId: lb.lineId,
          badgeText: `⚠️ MISSES LAST ${lCfg.karatulaCode} — SWITCHING TO CAROUSEL`,
          detailText: `Arrives at ${lb.stationName} after ${lCfg.karatulaCode} closing cutoff. Take EDSA Carousel 24/7 instead.`,
        };
        break;
      }
      const minsLeft = Math.max(0, Math.round(lCfg.closeMinute - boardMin));
      if (minsLeft <= 45 && minsLeft < minUrgentCutoff) {
        minUrgentCutoff = minsLeft;
        lastTripAlert = {
          severity: 'urgent',
          lineId: lb.lineId,
          badgeText: `🚨 LAST TRIP IN ${minsLeft} MINS`,
          detailText: `Alis na! Catch ${lCfg.karatulaCode} from ${lb.stationName} before last dispatch.`,
        };
      }
    }

    return {
      id: `route-${strategy}-${signature}`,
      strategy,
      badgeTitle: titles[strategy].badge,
      subtitle: titles[strategy].sub,
      totalMinutes,
      arrivalClockTime: arrivalPht.formattedTimeShort,
      beepTotal,
      sjtTotal,
      regularBeepTotal,
      transferCount: transferLegs.length,
      walkMinutesTotal,
      confidencePct: minConf.pct,
      confidenceLabel: minConf.label,
      legs,
      usesFerry: rideLegs.some((l) => l.lineId === 'FERRY'),
      usesProvincial: rideLegs.some(
        (l) => LINE_CONFIGS[l.lineId].mode === 'provincial'
      ),
      isPamilyaPassEligible: rideLegs.some((l) => l.fare.isPamilyaPassEligible),
      hasUlatBypassNote,
      lastTripAlert,
      signature,
    };
  }

  public findRoutes(
    origin: LocationEndpoint,
    dest: LocationEndpoint,
    timestampMs: number,
    weather: WeatherCondition,
    commuterType: CommuterType
  ): ComputedRouteOption[] {
    if (
      origin.kind === 'station' &&
      dest.kind === 'station' &&
      origin.stationId === dest.stationId
    ) {
      return [];
    }
    if (
      origin.kind === 'custom' &&
      dest.kind === 'custom' &&
      haversineMeters(origin.lat, origin.lng, dest.lat, dest.lng) < 80
    ) {
      return [];
    }

    const pht = getPHTParts(timestampMs);
    const regime = this.engine.getDemandRegime(pht);
    const adj = this.buildAdjacency(
      origin,
      dest,
      pht,
      regime,
      weather,
      commuterType
    );

    const originNodeId =
      origin.kind === 'station' ? origin.stationId! : CUSTOM_ORIGIN_NODE;
    const destNodeId =
      dest.kind === 'station' ? dest.stationId! : CUSTOM_DEST_NODE;

    const strategies: RouteStrategy[] = ['fastest', 'cheapest', 'rainsafe'];
    const options: ComputedRouteOption[] = [];
    const seenSignatures = new Set<string>();

    for (const strategy of strategies) {
      const res = this.runDijkstra(originNodeId, destNodeId, adj, strategy);
      if (!res) continue;

      const mat = this.materializeRoute(
        res,
        strategy,
        timestampMs,
        pht,
        regime,
        weather,
        commuterType
      );
      if (!mat) continue;

      if (!seenSignatures.has(mat.signature)) {
        seenSignatures.add(mat.signature);
        options.push(mat);
      }
    }

    if (options.length < 3 && options[0]) {
      const rideLegs = options[0].legs.filter(
        (l): l is RouteRideLeg => l.kind === 'ride'
      );
      const targetLineToPenalize =
        rideLegs[1]?.lineId ?? rideLegs[0]?.lineId;

      if (targetLineToPenalize) {
        const altAdj = new Map<string, GraphEdge[]>();
        for (const [k, edges] of adj.entries()) {
          altAdj.set(
            k,
            edges.map((e) =>
              e.lineId === targetLineToPenalize
                ? {
                    ...e,
                    minutes: e.minutes * 2.4,
                    costScore: e.costScore * 2.4,
                    rainSafeScore: e.rainSafeScore * 2.4,
                  }
                : e
            )
          );
        }
        const altStrategy: RouteStrategy =
          options.length === 1 ? 'cheapest' : 'rainsafe';
        const altRes = this.runDijkstra(
          originNodeId,
          destNodeId,
          altAdj,
          altStrategy
        );
        if (altRes) {
          const matAlt = this.materializeRoute(
            altRes,
            altStrategy,
            timestampMs,
            pht,
            regime,
            weather,
            commuterType
          );
          if (matAlt && !seenSignatures.has(matAlt.signature)) {
            seenSignatures.add(matAlt.signature);
            options.push(matAlt);
          }
        }
      }
    }

    // Check if origin/dest rail line is already closed and route fell back to EDSA Carousel
    let closedFallbackAlert: LastTripAlert | null = null;
    const candidateStations = [
      origin.kind === 'station' ? STATION_BY_ID[origin.stationId ?? ''] : null,
      dest.kind === 'station' ? STATION_BY_ID[dest.stationId ?? ''] : null,
    ];
    for (const st of candidateStations) {
      if (!st) continue;
      const stCfg = LINE_CONFIGS[st.lineId];
      if (stCfg.is24x7) continue;
      const stStatus = this.engine.getLineStatus(st.lineId, pht, weather);
      if (!stStatus.isOperational) {
        closedFallbackAlert = {
          severity: 'missed',
          lineId: st.lineId,
          badgeText: `⚠️ MISSES LAST ${stCfg.karatulaCode} — SWITCHING TO CAROUSEL`,
          detailText: `${stCfg.karatulaCode} gates are closed for the night; routed via 24/7 EDSA Carousel BRT.`,
        };
        break;
      }
    }

    if (closedFallbackAlert) {
      for (const opt of options) {
        if (!opt.lastTripAlert) {
          opt.lastTripAlert = closedFallbackAlert;
        }
      }
    }

    return options;
  }
}

export const fareCalculator = new FareCalculator(predictionEngine);
export const routePlanner = new RoutePlanner(predictionEngine, fareCalculator);
