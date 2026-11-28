import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Gauge,
  Megaphone,
  Navigation,
  ShieldCheck,
  Target,
  TrainFront,
  Users,
  X,
} from 'lucide-react';
import {
  LINE_CONFIGS,
  LineId,
  PROVINCIAL_GATEWAY_LINKS,
  PROVINCIAL_LINE_IDS,
  STATIONS,
  STATION_BY_ID,
  TRANSFER_EDGES,
  WeatherCondition,
} from '../data/transitNetwork';
import {
  JEEPNEY_TERMINALS,
  JeepneyTerminal,
} from '../data/jeepneyTerminals';
import {
  PredictedVehicle,
  PredictionEngine,
  UpcomingStopEta,
} from '../engine/PredictionEngine';
import { ComputedRouteOption, LocationEndpoint } from '../engine/RoutePlanner';
import { ULAT_STATUS_META, UlatReport } from '../engine/UlatService';
import { buildVehicleSvgHtml } from './VehicleSvgIcons';

interface TransitMapProps {
  engine: PredictionEngine;
  enabledLines: Record<LineId, boolean>;
  showTerminals: boolean;
  effectiveTimestampMs: number;
  weather: WeatherCondition;
  calibrationVersion: number;
  ulatVersion: number;
  vehicles: PredictedVehicle[];
  selectedRoute: ComputedRouteOption | null;
  origin: LocationEndpoint;
  dest: LocationEndpoint;
  pickingField: 'origin' | 'dest' | null;
  onMapPickLocation: (lat: number, lng: number) => void;
  onCancelPick: () => void;
  selectedStationId: string | null;
  selectedVehicleId: string | null;
  selectedTerminalId: string | null;
  extraOverpassStops: JeepneyTerminal[];
  walkPathOrigin: LocationEndpoint | null;
  activeWalkTerminal: JeepneyTerminal | null;
  onSelectStation: (stationId: string) => void;
  onSelectVehicle: (vehicleId: string | null) => void;
  onSelectTerminal: (terminal: JeepneyTerminal) => void;
  ulatReports: UlatReport[];
  onOpenUlatModal: () => void;
}

const MANILA_CENTER: [number, number] = [14.585, 121.025];

function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

function createVehicleIcon(v: PredictedVehicle, isSelected: boolean): L.DivIcon {
  const cfg = LINE_CONFIGS[v.lineId];
  const svgHtml = buildVehicleSvgHtml(v.fleetKey);
  const selBorder = isSelected ? 'border-color:#D95D1E;box-shadow:0 0 0 2px #D95D1E;' : '';

  return L.divIcon({
    className: 'custom-vehicle-icon',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div class="vehicle-svg-wrap ${isSelected ? 'is-selected' : ''}" style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;cursor:pointer;">
      <div class="vehicle-svg-scale" style="display:flex;align-items:center;justify-content:center;">
        <div class="veh-svg-rotator" style="transform:rotate(${Math.round(
          v.bearingDeg
        )}deg);transform-origin:center center;">
          ${svgHtml}
        </div>
      </div>
      <div style="margin-top:2px;background:${cfg.color};color:${cfg.textColor};border:1px solid #1C1917;${selBorder}padding:0px 4px;font-family:'JetBrains Mono',monospace;font-size:9px;line-height:1.25;font-weight:700;white-space:nowrap;box-shadow:1px 1px 0px #1C1917;">
        ${v.fleetShortBadge}
      </div>
    </div>`,
  });
}

function buildVehicleTooltipHtml(v: PredictedVehicle): string {
  const cfg = LINE_CONFIGS[v.lineId];
  const etaText = v.isDwelling
    ? 'Boarding at platform'
    : `Next: ${v.nextStation.shortName} (${formatMmSs(v.etaToNextSec)})`;
  return `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;padding:3px 6px;max-width:240px;white-space:normal;">
    <div style="font-family:'Oswald',sans-serif;font-weight:700;color:${cfg.color};text-transform:uppercase;">${v.fleetModel}</div>
    <div style="font-size:10px;color:#44403C;">${v.fleetSpecs}</div>
    <div style="font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;color:#1C1917;margin-top:2px;">${etaText}</div>
  </div>`;
}

function createTerminalIcon(
  terminal: JeepneyTerminal,
  isSelected: boolean,
  isWalkTarget: boolean
): L.DivIcon {
  const isModern = terminal.puvType === 'modern';
  const bg = isModern ? '#15803D' : '#EAB308';
  const text = isModern ? '#FFFFFF' : '#1C1917';
  const ring =
    isSelected || isWalkTarget
      ? 'box-shadow: 0 0 0 3px #D95D1E, 2px 2px 0px #1C1917;'
      : 'box-shadow: 1.5px 1.5px 0px #1C1917;';

  return L.divIcon({
    className: 'custom-terminal-pin',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div style="transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:2px;background:${bg};color:${text};border:1.5px solid #1C1917;${ring}padding:1px 5px;border-radius:3px;font-family:'Oswald',sans-serif;font-size:10px;font-weight:700;white-space:nowrap;cursor:pointer;">
      <span>🚐</span>
      <span>${terminal.isOverpassSpot ? 'STOP' : 'JEEP'}</span>
    </div>`,
  });
}

function createStationIcon(
  color: string,
  isMajorHub: boolean,
  isHighlighted: boolean,
  endpointRole: 'origin' | 'dest' | null,
  isProvincial?: boolean
): L.DivIcon {
  if (endpointRole) {
    const label = endpointRole === 'origin' ? 'A' : 'B';
    const bg = endpointRole === 'origin' ? '#1C1917' : '#D95D1E';
    return L.divIcon({
      className: 'custom-station-endpoint',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
      html: `<div style="width:26px;height:26px;border-radius:9999px;background:${bg};color:#FFFDF9;border:2.5px solid #FFFDF9;box-shadow:0 0 0 2px #1C1917, 2px 2px 0px #1C1917;display:flex;align-items:center;justify-content:center;font-family:'Oswald',sans-serif;font-size:12px;font-weight:700;cursor:pointer;">${label}</div>`,
    });
  }

  if (isMajorHub && !isProvincial) {
    const size = isHighlighted ? 18 : 15;
    return L.divIcon({
      className: 'custom-hub-icon',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;cursor:pointer;">
        <div class="interchange-pulse-ring" style="border-color:${color};"></div>
        <div style="width:${size}px;height:${size}px;border-radius:9999px;background:#FFFDF9;border:3px solid #1C1917;box-shadow:0 0 0 2px ${color};display:flex;align-items:center;justify-content:center;">
          <div style="width:5px;height:5px;border-radius:9999px;background:${color};"></div>
        </div>
      </div>`,
    });
  }

  if (isProvincial) {
    const size = isHighlighted ? 13 : isMajorHub ? 11 : 9;
    return L.divIcon({
      className: 'custom-provincial-icon',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
      html: `<div style="width:18px;height:18px;display:flex;align-items:center;justify-content:center;cursor:pointer;">
        <div style="width:${size}px;height:${size}px;background:#FFFDF9;border:2.5px solid #B45309;box-shadow:0 0 0 1px #1C1917;"></div>
      </div>`,
    });
  }

  const size = isHighlighted ? 13 : 9;
  return L.divIcon({
    className: 'custom-station-icon',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    html: `<div style="width:16px;height:16px;display:flex;align-items:center;justify-content:center;cursor:pointer;">
      <div style="width:${size}px;height:${size}px;border-radius:9999px;background:#FFFDF9;border:2.5px solid ${color};box-shadow:0 0 0 1px #1C1917;"></div>
    </div>`,
  });
}

function createStepPinIcon(stepNumber: number, color: string): L.DivIcon {
  return L.divIcon({
    className: 'custom-step-pin',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:${color};color:#FFFFFF;border:2px solid #1C1917;box-shadow:2px 2px 0px #1C1917;display:flex;align-items:center;justify-content:center;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;cursor:pointer;">${stepNumber}</div>`,
  });
}

function createUlatBadgeIcon(emoji: string, bg: string): L.DivIcon {
  return L.divIcon({
    className: 'custom-ulat-badge',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div class="ulat-pulse-badge" style="transform:translate(4px,-20px);width:20px;height:20px;border-radius:9999px;background:${bg};border:1.5px solid #1C1917;display:flex;align-items:center;justify-content:center;font-size:11px;line-height:1;cursor:pointer;">${emoji}</div>`,
  });
}

export const TransitMap: React.FC<TransitMapProps> = ({
  engine,
  enabledLines,
  showTerminals,
  effectiveTimestampMs,
  weather,
  calibrationVersion,
  ulatVersion,
  vehicles,
  selectedRoute,
  origin,
  dest,
  pickingField,
  onMapPickLocation,
  onCancelPick,
  selectedStationId,
  selectedVehicleId,
  selectedTerminalId,
  extraOverpassStops,
  walkPathOrigin,
  activeWalkTerminal,
  onSelectStation,
  onSelectVehicle,
  onSelectTerminal,
  ulatReports,
  onOpenUlatModal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const linesLayerRef = useRef<L.LayerGroup | null>(null);
  const transfersLayerRef = useRef<L.LayerGroup | null>(null);
  const activeRouteLayerRef = useRef<L.LayerGroup | null>(null);
  const walkPathLayerRef = useRef<L.LayerGroup | null>(null);
  const stationsLayerRef = useRef<L.LayerGroup | null>(null);
  const terminalsLayerRef = useRef<L.LayerGroup | null>(null);
  const ulatLayerRef = useRef<L.LayerGroup | null>(null);
  const vehiclesLayerRef = useRef<L.LayerGroup | null>(null);
  const vehicleMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const vehicleBadgeStateRef = useRef<
    Map<string, { isSelected: boolean; shortBadge: string }>
  >(new Map());
  const lastFittedRouteIdRef = useRef<string | null>(null);

  const [isFollowingVehicle, setIsFollowingVehicle] = useState<boolean>(false);
  const [liveTelemetryVehicle, setLiveTelemetryVehicle] =
    useState<PredictedVehicle | null>(null);
  const [liveTelemetryTs, setLiveTelemetryTs] = useState<number>(
    effectiveTimestampMs
  );

  // Sync refs for 60fps rAF loop
  const simSyncRef = useRef({
    baseTs: effectiveTimestampMs,
    perfAtSync: typeof performance !== 'undefined' ? performance.now() : 0,
  });
  useEffect(() => {
    simSyncRef.current = {
      baseTs: effectiveTimestampMs,
      perfAtSync: performance.now(),
    };
  }, [effectiveTimestampMs, calibrationVersion, ulatVersion]);

  const liveConfigRef = useRef({
    engine,
    weather,
    enabledLines,
    selectedVehicleId,
    isFollowingVehicle,
    onSelectVehicle,
  });
  liveConfigRef.current = {
    engine,
    weather,
    enabledLines,
    selectedVehicleId,
    isFollowingVehicle,
    onSelectVehicle,
  };

  useEffect(() => {
    if (!selectedVehicleId) {
      setIsFollowingVehicle(false);
      setLiveTelemetryVehicle(null);
    }
  }, [selectedVehicleId]);

  // Initialize Leaflet Map once with keyless OpenStreetMap tiles
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: MANILA_CENTER,
      zoom: 11,
      minZoom: 9,
      maxZoom: 19,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    linesLayerRef.current = L.layerGroup().addTo(map);
    transfersLayerRef.current = L.layerGroup().addTo(map);
    activeRouteLayerRef.current = L.layerGroup().addTo(map);
    walkPathLayerRef.current = L.layerGroup().addTo(map);
    stationsLayerRef.current = L.layerGroup().addTo(map);
    terminalsLayerRef.current = L.layerGroup().addTo(map);
    ulatLayerRef.current = L.layerGroup().addTo(map);
    vehiclesLayerRef.current = L.layerGroup().addTo(map);

    map.on('dragstart', () => {
      setIsFollowingVehicle(false);
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Map click handler for "Pin on Map" picking mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleMapClick = (e: L.LeafletMouseEvent) => {
      if (!pickingField) return;
      onMapPickLocation(e.latlng.lat, e.latlng.lng);
    };

    map.on('click', handleMapClick);
    return () => {
      map.off('click', handleMapClick);
    };
  }, [pickingField, onMapPickLocation]);

  // Render transit lines, provincial corridors, & gateway links
  useEffect(() => {
    const linesLayer = linesLayerRef.current;
    const txLayer = transfersLayerRef.current;
    if (!linesLayer || !txLayer) return;

    linesLayer.clearLayers();
    txLayer.clearLayers();

    const orderedLines: LineId[] = [
      ...PROVINCIAL_LINE_IDS,
      'CAROUSEL',
      'FERRY',
      'LRT1',
      'LRT2',
      'MRT3',
    ];
    const dimBaseMap = Boolean(selectedRoute);

    for (const lineId of orderedLines) {
      if (!enabledLines[lineId]) continue;
      const cfg = LINE_CONFIGS[lineId];
      const coords = engine.getLinePolylineCoords(lineId);
      if (coords.length < 2) continue;

      const isProv = cfg.mode === 'provincial';

      L.polyline(coords, {
        color: '#1C1917',
        weight: isProv ? 5 : lineId === 'CAROUSEL' ? 6 : 7,
        opacity: dimBaseMap ? 0.12 : isProv ? 0.25 : 0.35,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(linesLayer);

      L.polyline(coords, {
        color: cfg.color,
        weight: isProv ? 3 : lineId === 'CAROUSEL' ? 3.5 : 4.5,
        opacity: dimBaseMap ? 0.28 : isProv ? 0.8 : 0.92,
        dashArray:
          lineId === 'CAROUSEL'
            ? '8 5'
            : isProv
            ? '6 4'
            : undefined,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(linesLayer);
    }

    for (const gw of PROVINCIAL_GATEWAY_LINKS) {
      if (!enabledLines[gw.corridorId]) continue;
      const provSt = STATION_BY_ID[gw.corridorHubStationId];
      const ncrSt = STATION_BY_ID[gw.gatewayStationId];
      if (!provSt || !ncrSt) continue;

      L.polyline(
        [
          [provSt.lat, provSt.lng],
          [ncrSt.lat, ncrSt.lng],
        ],
        {
          color: '#B45309',
          weight: 2.2,
          dashArray: '4 6',
          opacity: dimBaseMap ? 0.2 : 0.65,
        }
      ).addTo(txLayer);
    }

    for (const tx of TRANSFER_EDGES) {
      if (!tx.isMajorHub) continue;
      const a = STATION_BY_ID[tx.fromStationId];
      const b = STATION_BY_ID[tx.toStationId];
      if (!a || !b) continue;
      if (!enabledLines[a.lineId] || !enabledLines[b.lineId]) continue;

      L.polyline(
        [
          [a.lat, a.lng],
          [b.lat, b.lng],
        ],
        {
          color: '#1C1917',
          weight: 2,
          dashArray: '3 4',
          opacity: dimBaseMap ? 0.25 : 0.65,
        }
      ).addTo(txLayer);
    }
  }, [engine, enabledLines, selectedRoute]);

  // Render active selected route overlay + numbered step pins
  useEffect(() => {
    const activeLayer = activeRouteLayerRef.current;
    const map = mapRef.current;
    if (!activeLayer || !map) return;

    activeLayer.clearLayers();
    if (!selectedRoute) return;

    const allPoints: L.LatLngExpression[] = [];
    let stepNum = 0;

    for (const leg of selectedRoute.legs) {
      stepNum += 1;

      if (leg.kind === 'ride') {
        const cfg = LINE_CONFIGS[leg.lineId];
        if (leg.polylineCoords.length >= 2) {
          allPoints.push(...leg.polylineCoords);

          L.polyline(leg.polylineCoords, {
            color: '#1C1917',
            weight: 10,
            opacity: 0.9,
            lineJoin: 'round',
            lineCap: 'round',
          }).addTo(activeLayer);

          L.polyline(leg.polylineCoords, {
            color: cfg.color,
            weight: 6,
            opacity: 1,
            dashArray: leg.isProvincialFeeder ? '10 6' : undefined,
            lineJoin: 'round',
            lineCap: 'round',
          }).addTo(activeLayer);
        }

        const pin = L.marker([leg.fromStation.lat, leg.fromStation.lng], {
          icon: createStepPinIcon(stepNum, cfg.color),
          zIndexOffset: 950,
        });
        pin.bindTooltip(
          `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;padding:2px 5px;max-width:240px;white-space:normal;">
            <span style="color:${cfg.color};font-family:'Oswald',sans-serif;">STEP ${stepNum}</span> · ${leg.boardInstruction}
          </div>`,
          { direction: 'top', offset: [0, -10] }
        );
        pin.on('click', () => {
          onSelectVehicle(null);
          onSelectStation(leg.fromStation.id);
        });
        pin.addTo(activeLayer);
      } else if (leg.kind === 'access') {
        const pts: [number, number][] = [leg.fromCoords, leg.toCoords];
        allPoints.push(...pts);
        L.polyline(pts, {
          color: '#0E7C7B',
          weight: 4,
          dashArray: '5 6',
          opacity: 1,
        }).addTo(activeLayer);

        const accessPin = L.marker(leg.fromCoords, {
          icon: createStepPinIcon(stepNum, '#0E7C7B'),
          zIndexOffset: 945,
        });
        accessPin.bindTooltip(
          `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;padding:2px 5px;max-width:240px;white-space:normal;">
            <span style="color:#0E7C7B;font-family:'Oswald',sans-serif;">STEP ${stepNum} ACCESS</span> · ${leg.instruction}
          </div>`,
          { direction: 'top', offset: [0, -10] }
        );
        accessPin.addTo(activeLayer);
      } else {
        const pts: [number, number][] = [
          [leg.fromStation.lat, leg.fromStation.lng],
          [leg.toStation.lat, leg.toStation.lng],
        ];
        allPoints.push(...pts);
        L.polyline(pts, {
          color: '#D95D1E',
          weight: 4,
          dashArray: '6 6',
          opacity: 1,
        }).addTo(activeLayer);

        const txPin = L.marker([leg.fromStation.lat, leg.fromStation.lng], {
          icon: createStepPinIcon(stepNum, '#1C1917'),
          zIndexOffset: 940,
        });
        txPin.bindTooltip(
          `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;padding:2px 5px;max-width:240px;white-space:normal;">
            <span style="color:#D95D1E;font-family:'Oswald',sans-serif;">STEP ${stepNum} WALK</span> · ${leg.walkthrough}
          </div>`,
          { direction: 'top', offset: [0, -10] }
        );
        txPin.addTo(activeLayer);
      }
    }

    if (
      allPoints.length >= 2 &&
      lastFittedRouteIdRef.current !== selectedRoute.id
    ) {
      lastFittedRouteIdRef.current = selectedRoute.id;
      const bounds = L.latLngBounds(allPoints);
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 14 });
    }
  }, [selectedRoute, onSelectStation, onSelectVehicle]);

  // Render Saan Sasakay Walk Path dashed line between searched/pinned point and nearest Jeepney Terminal
  useEffect(() => {
    const walkLayer = walkPathLayerRef.current;
    const map = mapRef.current;
    if (!walkLayer || !map) return;

    walkLayer.clearLayers();
    if (!walkPathOrigin || !activeWalkTerminal) return;

    const pts: [number, number][] = [
      [walkPathOrigin.lat, walkPathOrigin.lng],
      [activeWalkTerminal.lat, activeWalkTerminal.lng],
    ];

    L.polyline(pts, {
      color: '#1C1917',
      weight: 6,
      dashArray: '6 6',
      opacity: 0.75,
    }).addTo(walkLayer);

    L.polyline(pts, {
      color: '#EAB308',
      weight: 3.5,
      dashArray: '6 6',
      opacity: 1,
    }).addTo(walkLayer);

    // Midpoint walking label
    const midLat = (walkPathOrigin.lat + activeWalkTerminal.lat) / 2;
    const midLng = (walkPathOrigin.lng + activeWalkTerminal.lng) / 2;
    const walkMarker = L.marker([midLat, midLng], {
      icon: L.divIcon({
        className: 'custom-walk-label',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<div style="transform:translate(-50%,-50%);background:#1C1917;color:#FACC15;border:1.5px solid #FFFDF9;padding:1px 6px;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:1px 1px 0px #1C1917;">🚶 Walk to 🚐</div>`,
      }),
      zIndexOffset: 920,
    });
    walkMarker.addTo(walkLayer);
  }, [walkPathOrigin, activeWalkTerminal]);

  // Render stations + custom A/B pins
  useEffect(() => {
    const stationsLayer = stationsLayerRef.current;
    if (!stationsLayer) return;

    stationsLayer.clearLayers();

    const originStationId =
      origin.kind === 'station' ? origin.stationId : undefined;
    const destStationId = dest.kind === 'station' ? dest.stationId : undefined;

    const routeStationIds = new Set<string>();
    if (selectedRoute) {
      for (const leg of selectedRoute.legs) {
        if (leg.kind === 'access') {
          routeStationIds.add(leg.stationId);
        } else {
          routeStationIds.add(leg.fromStation.id);
          routeStationIds.add(leg.toStation.id);
        }
      }
    }

    for (const st of STATIONS) {
      const isEndpoint = st.id === originStationId || st.id === destStationId;
      const onRoute = routeStationIds.has(st.id);
      if (!enabledLines[st.lineId] && !isEndpoint && !onRoute) continue;

      const cfg = LINE_CONFIGS[st.lineId];
      const endpointRole =
        st.id === originStationId
          ? 'origin'
          : st.id === destStationId
          ? 'dest'
          : null;
      const isHighlighted = st.id === selectedStationId;

      const marker = L.marker([st.lat, st.lng], {
        icon: createStationIcon(
          cfg.color,
          Boolean(st.isMajorHub),
          isHighlighted,
          endpointRole,
          st.isProvincial
        ),
        zIndexOffset: endpointRole ? 800 : st.isMajorHub ? 400 : 200,
      });

      marker.bindTooltip(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;padding:1px 4px;">
          <span style="color:${cfg.color};font-family:'Oswald',sans-serif;">${cfg.karatulaCode}</span> · ${st.name}
        </div>`,
        { direction: 'top', offset: [0, -8] }
      );

      marker.on('click', () => {
        if (pickingField) {
          onMapPickLocation(st.lat, st.lng);
          return;
        }
        onSelectVehicle(null);
        onSelectStation(st.id);
      });

      marker.addTo(stationsLayer);
    }

    if (origin.kind === 'custom') {
      const customOriginMarker = L.marker([origin.lat, origin.lng], {
        icon: createStationIcon('#1C1917', false, true, 'origin'),
        zIndexOffset: 850,
      });
      customOriginMarker.bindTooltip(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;padding:1px 4px;">
          <span style="font-family:'Oswald',sans-serif;">ORIGIN</span> · ${origin.shortLabel}
        </div>`,
        { direction: 'top', offset: [0, -10] }
      );
      customOriginMarker.addTo(stationsLayer);
    }

    if (dest.kind === 'custom') {
      const customDestMarker = L.marker([dest.lat, dest.lng], {
        icon: createStationIcon('#D95D1E', false, true, 'dest'),
        zIndexOffset: 850,
      });
      customDestMarker.bindTooltip(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;padding:1px 4px;">
          <span style="color:#D95D1E;font-family:'Oswald',sans-serif;">DEST</span> · ${dest.shortLabel}
        </div>`,
        { direction: 'top', offset: [0, -10] }
      );
      customDestMarker.addTo(stationsLayer);
    }
  }, [
    enabledLines,
    selectedRoute,
    origin,
    dest,
    selectedStationId,
    pickingField,
    onMapPickLocation,
    onSelectStation,
    onSelectVehicle,
  ]);

  // Render static Jeepney & Modern PUV Terminal Pins (no live moving jeepneys)
  useEffect(() => {
    const terminalsLayer = terminalsLayerRef.current;
    if (!terminalsLayer) return;

    terminalsLayer.clearLayers();
    if (!showTerminals && !activeWalkTerminal) return;

    const allTerminals = [...JEEPNEY_TERMINALS, ...extraOverpassStops];

    for (const term of allTerminals) {
      const isWalkTarget = activeWalkTerminal?.id === term.id;
      const isSelected = selectedTerminalId === term.id;
      if (!showTerminals && !isWalkTarget && !isSelected) continue;

      const marker = L.marker([term.lat, term.lng], {
        icon: createTerminalIcon(term, isSelected, isWalkTarget),
        zIndexOffset: isSelected || isWalkTarget ? 880 : 350,
      });

      marker.bindTooltip(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;padding:2px 5px;max-width:230px;white-space:normal;">
          <span>🚐 ${term.name}</span><br/>
          <span style="font-weight:500;color:#44403C;">${term.routes.length} Karatula route(s) · Click for signboard</span>
        </div>`,
        { direction: 'top', offset: [0, -10] }
      );

      marker.on('click', () => {
        if (pickingField) {
          onMapPickLocation(term.lat, term.lng);
          return;
        }
        onSelectVehicle(null);
        onSelectTerminal(term);
      });

      marker.addTo(terminalsLayer);
    }
  }, [
    showTerminals,
    extraOverpassStops,
    selectedTerminalId,
    activeWalkTerminal,
    pickingField,
    onMapPickLocation,
    onSelectTerminal,
    onSelectVehicle,
  ]);

  // Render pulsing Bayanihan Ulat status badges
  useEffect(() => {
    const ulatLayer = ulatLayerRef.current;
    if (!ulatLayer) return;

    ulatLayer.clearLayers();

    const latestByStation = new Map<string, UlatReport>();
    for (const rep of ulatReports) {
      if (!latestByStation.has(rep.stationId)) {
        latestByStation.set(rep.stationId, rep);
      }
    }

    for (const rep of latestByStation.values()) {
      const st = STATION_BY_ID[rep.stationId];
      if (!st || !enabledLines[st.lineId]) continue;

      const meta = ULAT_STATUS_META[rep.statusType];
      const badgeMarker = L.marker([st.lat, st.lng], {
        icon: createUlatBadgeIcon(meta.emoji, meta.badgeBg),
        zIndexOffset: 750,
      });

      badgeMarker.bindTooltip(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;padding:2px 5px;max-width:220px;white-space:normal;">
          <span>${meta.emoji} ${meta.shortLabel}</span> · ${st.shortName}<br/>
          <span style="font-weight:500;color:#44403C;">${rep.note}</span>
        </div>`,
        { direction: 'top', offset: [6, -18] }
      );

      badgeMarker.on('click', () => {
        onSelectVehicle(null);
        onSelectStation(st.id);
      });

      badgeMarker.addTo(ulatLayer);
    }
  }, [ulatReports, enabledLines, onSelectStation, onSelectVehicle]);

  // 60fps RequestAnimationFrame Marker Interpolation Loop for Mini-SVG Vehicles (NCR Rail/BRT/Ferry Only)
  useEffect(() => {
    let rafId = 0;
    let lastTelemetryReactSyncPerf = 0;
    let lastTooltipRefreshPerf = 0;

    const step = (nowPerf: number) => {
      const vehiclesLayer = vehiclesLayerRef.current;
      const map = mapRef.current;
      const cfg = liveConfigRef.current;

      if (vehiclesLayer && map) {
        const interpTs =
          simSyncRef.current.baseTs +
          (nowPerf - simSyncRef.current.perfAtSync);
        const activeVehicles = cfg.engine.getActiveVehicles(
          interpTs,
          cfg.weather,
          cfg.enabledLines
        );
        const activeIds = new Set(activeVehicles.map((v) => v.id));

        for (const [id, marker] of vehicleMarkersRef.current.entries()) {
          if (!activeIds.has(id)) {
            vehiclesLayer.removeLayer(marker);
            vehicleMarkersRef.current.delete(id);
            vehicleBadgeStateRef.current.delete(id);
          }
        }

        const shouldRefreshTooltips = nowPerf - lastTooltipRefreshPerf >= 1000;
        if (shouldRefreshTooltips) {
          lastTooltipRefreshPerf = nowPerf;
        }

        let trackedVehicle: PredictedVehicle | null = null;

        for (const v of activeVehicles) {
          const isSelected = v.id === cfg.selectedVehicleId;
          if (isSelected) trackedVehicle = v;

          const existing = vehicleMarkersRef.current.get(v.id);
          if (existing) {
            existing.setLatLng([v.lat, v.lng]);
            existing.setZIndexOffset(isSelected ? 1000 : 600);

            const prevState = vehicleBadgeStateRef.current.get(v.id);
            if (
              !prevState ||
              prevState.isSelected !== isSelected ||
              prevState.shortBadge !== v.fleetShortBadge
            ) {
              existing.setIcon(createVehicleIcon(v, isSelected));
              vehicleBadgeStateRef.current.set(v.id, {
                isSelected,
                shortBadge: v.fleetShortBadge,
              });
            } else {
              // Smoothly rotate the mini-SVG silhouette along track/river bearing
              const rotEl = existing
                .getElement()
                ?.querySelector('.veh-svg-rotator') as HTMLElement | null;
              if (rotEl) {
                rotEl.style.transform = `rotate(${Math.round(v.bearingDeg)}deg)`;
              }
            }

            if (shouldRefreshTooltips) {
              existing.setTooltipContent(buildVehicleTooltipHtml(v));
            }
          } else {
            const m = L.marker([v.lat, v.lng], {
              icon: createVehicleIcon(v, isSelected),
              zIndexOffset: isSelected ? 1000 : 600,
            });
            m.bindTooltip(buildVehicleTooltipHtml(v), {
              direction: 'top',
              offset: [0, -24],
            });
            m.on('click', () => {
              liveConfigRef.current.onSelectVehicle(v.id);
            });
            m.addTo(vehiclesLayer);
            vehicleMarkersRef.current.set(v.id, m);
            vehicleBadgeStateRef.current.set(v.id, {
              isSelected,
              shortBadge: v.fleetShortBadge,
            });
          }
        }

        if (cfg.isFollowingVehicle && trackedVehicle) {
          map.setView([trackedVehicle.lat, trackedVehicle.lng], map.getZoom(), {
            animate: false,
          });
        }

        if (trackedVehicle && nowPerf - lastTelemetryReactSyncPerf >= 250) {
          lastTelemetryReactSyncPerf = nowPerf;
          setLiveTelemetryVehicle(trackedVehicle);
          setLiveTelemetryTs(interpTs);
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const selectedVehicle = useMemo(() => {
    if (!selectedVehicleId) return null;
    if (liveTelemetryVehicle && liveTelemetryVehicle.id === selectedVehicleId) {
      return liveTelemetryVehicle;
    }
    return vehicles.find((v) => v.id === selectedVehicleId) ?? null;
  }, [selectedVehicleId, liveTelemetryVehicle, vehicles]);

  const upcomingStops: UpcomingStopEta[] = useMemo(() => {
    if (!selectedVehicle) return [];
    return engine.getVehicleUpcomingStops(
      selectedVehicle,
      liveTelemetryTs || effectiveTimestampMs,
      weather
    );
  }, [selectedVehicle, engine, liveTelemetryTs, effectiveTimestampMs, weather]);

  const handleRecenter = () => {
    setIsFollowingVehicle(false);
    mapRef.current?.setView(MANILA_CENTER, 11, { animate: true });
  };

  const handleToggleFollow = () => {
    if (!selectedVehicle) return;
    const next = !isFollowingVehicle;
    setIsFollowingVehicle(next);
    if (next && mapRef.current) {
      mapRef.current.setView(
        [selectedVehicle.lat, selectedVehicle.lng],
        Math.max(mapRef.current.getZoom(), 13),
        { animate: true }
      );
    }
  };

  return (
    <div className="relative w-full h-full">
      <div
        ref={containerRef}
        className={`w-full h-full ${pickingField ? 'cursor-crosshair' : ''}`}
        aria-label="Mega Manila Live Transit Map"
      />

      {/* Active Map Pick Banner */}
      {pickingField && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[460] karatula-card-sm bg-[#1C1917] text-[#FFFDF9] px-3 py-1.5 flex items-center gap-2.5 text-xs">
          <span className="font-display font-bold uppercase tracking-wide text-[#F59E0B]">
            📍 Click anywhere on map to set{' '}
            {pickingField === 'origin' ? 'Origin' : 'Destination'}
          </span>
          <button
            type="button"
            onClick={onCancelPick}
            className="px-1.5 py-0.5 bg-[#FFFDF9] text-[#1C1917] font-bold text-[10px] uppercase cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Recenter Mega Manila Control */}
      <button
        type="button"
        onClick={handleRecenter}
        title="Recenter Mega Manila"
        className="karatula-btn absolute top-3 left-3 z-[400] bg-[#FFFDF9] hover:bg-[#1C1917] hover:text-[#FFFDF9] px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
      >
        <Crosshair className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Mega Manila View</span>
      </button>

      {/* Map Legend Overlay */}
      <div className="hidden sm:flex absolute bottom-3 left-3 z-[400] karatula-card-sm px-2.5 py-1.5 items-center gap-3 text-[11px] font-medium text-[#1C1917]">
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 rounded-full border-2 border-[#1C1917] bg-[#FFFDF9] ring-2 ring-[#D95D1E]/60" />
          <span>Interchange Hub</span>
        </div>
        <span aria-hidden="true" className="text-[#78716C]">
          ·
        </span>
        <div className="flex items-center gap-1">
          <span className="px-1 bg-[#EAB308] border border-[#1C1917] text-[9px] font-display font-bold">
            🚐 JEEP
          </span>
          <span>Terminal</span>
        </div>
        <span aria-hidden="true" className="text-[#78716C]">
          ·
        </span>
        <div className="flex items-center gap-1">
          <span className="font-mono-tabular font-bold text-[#1C1917]">
            {vehicles.length}
          </span>
          <span>Live Rail/BRT/Ferry</span>
        </div>
      </div>

      {/* Floating "+ MAG-ULAT" Bayanihan Action Button */}
      <button
        type="button"
        onClick={onOpenUlatModal}
        title="Post Bayanihan Ulat Commuter Update"
        className="karatula-btn absolute bottom-6 right-3 z-[450] bg-[#D95D1E] hover:bg-[#B45309] text-white px-3 py-2 text-xs font-display font-bold uppercase tracking-wide flex items-center gap-1.5 cursor-pointer"
      >
        <Megaphone className="w-3.5 h-3.5" />
        <span>+ MAG-ULAT</span>
      </button>

      {/* Live Vehicle Telemetry Popover with Follow Lock & Seconds Countdown */}
      {selectedVehicle && (
        <div
          role="dialog"
          aria-label="Vehicle Telemetry"
          className="karatula-card absolute bottom-16 right-3 sm:top-3 sm:bottom-auto sm:right-14 z-[450] w-[295px] sm:w-[325px] overflow-hidden"
        >
          <div
            style={{
              backgroundColor: LINE_CONFIGS[selectedVehicle.lineId].color,
              color: LINE_CONFIGS[selectedVehicle.lineId].textColor,
            }}
            className="px-3 py-2 border-b-2 border-[#1C1917] flex items-start justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="font-mono-tabular text-[10px] uppercase tracking-wider opacity-90">
                {LINE_CONFIGS[selectedVehicle.lineId].karatulaCode} · LIVE TELEMETRY
              </div>
              <div className="font-display text-sm font-bold uppercase tracking-wide truncate">
                {selectedVehicle.fleetModel}
              </div>
              <div className="font-mono-tabular text-[10px] opacity-90">
                Unit {selectedVehicle.id}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleFollow}
                className={`px-2 py-1 border border-[#1C1917] text-[10px] font-display font-bold uppercase flex items-center gap-1 cursor-pointer transition-colors ${
                  isFollowingVehicle
                    ? 'bg-[#F59E0B] text-[#1C1917]'
                    : 'bg-[#1C1917]/35 hover:bg-[#1C1917]/60 text-white'
                }`}
                title="Lock camera smoothly onto this vehicle"
              >
                <Target className="w-3 h-3" />
                <span>{isFollowingVehicle ? 'Following' : 'Follow Unit'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsFollowingVehicle(false);
                  onSelectVehicle(null);
                }}
                aria-label="Close telemetry"
                className="p-1 bg-[#1C1917]/25 hover:bg-[#1C1917]/50 text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3 bg-[#FFFDF9] space-y-2 text-xs">
            <div className="bg-[#F5F1E8] border border-[#1C1917]/40 px-2 py-1 flex items-start gap-1.5 text-[10px]">
              <TrainFront className="w-3.5 h-3.5 text-[#1C1917] shrink-0 mt-0.5" />
              <span className="text-[#44403C] font-medium leading-snug">
                {selectedVehicle.fleetSpecs}
              </span>
            </div>

            <div className="bg-[#F5F1E8] border border-[#1C1917] p-2">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#1C1917] mb-1">
                <span className="truncate max-w-[120px]">
                  {selectedVehicle.prevStation.shortName}
                </span>
                <span className="font-mono-tabular text-[#D95D1E]">
                  {selectedVehicle.isDwelling
                    ? 'BOARDING'
                    : formatMmSs(selectedVehicle.etaToNextSec)}
                </span>
                <span className="truncate max-w-[120px] text-right">
                  {selectedVehicle.nextStation.shortName}
                </span>
              </div>
              <div className="relative h-2 bg-[#EAE4D7] border border-[#1C1917] overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.round(selectedVehicle.segmentProgress * 100)}%`,
                    backgroundColor: LINE_CONFIGS[selectedVehicle.lineId].color,
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[#57534E]">Direction</span>
              <span className="font-bold text-[#1C1917] text-right truncate">
                {selectedVehicle.directionLabel} →{' '}
                {selectedVehicle.destinationName}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-dashed border-[#1C1917]/35">
              <div>
                <div className="text-[10px] text-[#57534E] flex items-center gap-1">
                  <Gauge className="w-3 h-3" />
                  <span>Speed</span>
                </div>
                <div className="font-mono-tabular font-bold text-[#1C1917]">
                  {selectedVehicle.isDwelling
                    ? '0 km/h (Dwelling)'
                    : `${selectedVehicle.speedKmh} km/h`}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#57534E] flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  <span>Crowd Load</span>
                </div>
                <div className="font-bold text-[#1C1917]">
                  {selectedVehicle.crowdLoad}
                </div>
              </div>
            </div>

            {upcomingStops.length > 0 && (
              <div className="pt-1.5 border-t border-dashed border-[#1C1917]/35">
                <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#1C1917] mb-1 flex items-center gap-1">
                  <Navigation className="w-3 h-3" />
                  <span>
                    Upcoming Stops ETA ({upcomingStops.length} remaining)
                  </span>
                </div>
                <div className="max-h-[116px] overflow-y-auto manila-scroll space-y-1 pr-0.5">
                  {upcomingStops.map((stop, idx) => (
                    <button
                      key={`${stop.station.id}-${idx}`}
                      type="button"
                      onClick={() => onSelectStation(stop.station.id)}
                      className="w-full flex items-center justify-between gap-2 text-[11px] px-1.5 py-0.5 bg-[#F5F1E8] hover:bg-[#EAE4D7] border border-[#1C1917]/25 cursor-pointer text-left"
                    >
                      <span className="font-semibold text-[#1C1917] truncate">
                        {idx === 0 ? '▸ ' : ''}
                        {stop.station.shortName}
                      </span>
                      <span className="font-mono-tabular font-bold text-[#0055A5] shrink-0">
                        {stop.isDwellingHere
                          ? 'At Platform'
                          : formatMmSs(stop.etaSeconds)}{' '}
                        <span className="text-[9px] text-[#57534E] font-normal">
                          ({stop.arrivalClockTime})
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-1.5 border-t border-dashed border-[#1C1917]/35 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#1C1917]">
                {selectedVehicle.adherenceLabel}
              </span>
              <span className="font-mono-tabular text-[#44403C] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#1B8A3D]" />
                {selectedVehicle.confidencePct}%
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
