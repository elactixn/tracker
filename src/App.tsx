import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  CommuterType,
  LineId,
  NcrLineId,
  ProvinceRegion,
  STATION_BY_ID,
  WeatherCondition,
} from './data/transitNetwork';
import {
  JeepneyTerminal,
  fetchOverpassLoadingStops,
  findNearestTerminals,
} from './data/jeepneyTerminals';
import {
  LineOperationalStatus,
  getPHTParts,
  haversineMeters,
  predictionEngine,
} from './engine/PredictionEngine';
import {
  LocationEndpoint,
  endpointFromStationId,
  routePlanner,
} from './engine/RoutePlanner';
import { UlatStatusType, ulatService } from './engine/UlatService';
import { TopHeader } from './components/TopHeader';
import { TimeSimulatorBar } from './components/TimeSimulatorBar';
import { CommuterPanel } from './components/CommuterPanel';
import { TransitMap } from './components/TransitMap';
import { StationInspector } from './components/StationInspector';
import { TerminalInspector } from './components/TerminalInspector';
import { SaanSasakayModal } from './components/SaanSasakayModal';
import { UlatModal } from './components/UlatModal';
import { UlatFeedDrawer } from './components/UlatFeedDrawer';

function decodeEndpointParam(
  raw: string | null,
  fallbackStationId: string
): LocationEndpoint {
  if (!raw) return endpointFromStationId(fallbackStationId);
  if (STATION_BY_ID[raw]) return endpointFromStationId(raw);
  if (raw.startsWith('custom:')) {
    const rest = raw.slice('custom:'.length);
    const firstColon = rest.indexOf(':');
    const coordStr = firstColon === -1 ? rest : rest.slice(0, firstColon);
    const labelPart =
      firstColon === -1 ? 'Pinned Location' : rest.slice(firstColon + 1);
    const [latStr, lngStr] = coordStr.split(',');
    const lat = parseFloat(latStr);
    const lng = parseFloat(lngStr);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const cleanLabel =
        labelPart.trim() || `Pinned (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
      return {
        kind: 'custom',
        label: `📍 ${cleanLabel}`,
        shortLabel: cleanLabel,
        lat,
        lng,
      };
    }
  }
  return endpointFromStationId(fallbackStationId);
}

function encodeEndpointParam(ep: LocationEndpoint): string {
  if (ep.kind === 'station' && ep.stationId) {
    return ep.stationId;
  }
  return `custom:${ep.lat.toFixed(4)},${ep.lng.toFixed(4)}:${ep.shortLabel}`;
}

function endpointFromTerminal(terminal: JeepneyTerminal): LocationEndpoint {
  return {
    kind: 'custom',
    label: `🚐 ${terminal.name}`,
    shortLabel: terminal.name,
    lat: terminal.lat,
    lng: terminal.lng,
  };
}

function buildSimulatedTimestampMs(
  baseNowMs: number,
  targetDayOfWeek: number,
  targetMinuteOfDay: number
): number {
  const basePht = getPHTParts(baseNowMs);
  const currentDay = basePht.dayOfWeek;
  let dayDelta = targetDayOfWeek - currentDay;
  if (dayDelta < 0) dayDelta += 7;

  const phtLocalMidnightMs =
    Date.UTC(basePht.year, basePht.month, basePht.day, 0, 0, 0) -
    8 * 3600 * 1000;
  return (
    phtLocalMidnightMs +
    dayDelta * 24 * 3600 * 1000 +
    targetMinuteOfDay * 60 * 1000
  );
}

export default function App() {
  const [realNowMs, setRealNowMs] = useState<number>(() => Date.now());
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulatorOpen, setSimulatorOpen] = useState<boolean>(false);
  const [simDayOfWeek, setSimDayOfWeek] = useState<number>(() =>
    getPHTParts(Date.now()).dayOfWeek
  );
  const [simMinuteOfDay, setSimMinuteOfDay] = useState<number>(() =>
    Math.floor(getPHTParts(Date.now()).minutesSinceMidnight / 5) * 5
  );
  const [simAnchorRealMs, setSimAnchorRealMs] = useState<number>(() =>
    Date.now()
  );

  const [weather, setWeather] = useState<WeatherCondition>('fair');
  const [commuterType, setCommuterType] = useState<CommuterType>('regular');
  const [enabledNcrLines, setEnabledNcrLines] = useState<
    Record<NcrLineId, boolean>
  >({
    LRT1: true,
    LRT2: true,
    MRT3: true,
    CAROUSEL: true,
    FERRY: true,
  });
  const [enabledProvinces, setEnabledProvinces] = useState<
    Record<ProvinceRegion, boolean>
  >({
    CAVITE: true,
    RIZAL: true,
    BULACAN: true,
  });
  const [showTerminals, setShowTerminals] = useState<boolean>(true);

  const enabledLines = useMemo<Record<LineId, boolean>>(
    () => ({
      ...enabledNcrLines,
      CAV_AG: enabledProvinces.CAVITE,
      CAV_CX: enabledProvinces.CAVITE,
      CAV_ML: enabledProvinces.CAVITE,
      RIZ_MH: enabledProvinces.RIZAL,
      RIZ_OE: enabledProvinces.RIZAL,
      RIZ_SM: enabledProvinces.RIZAL,
      BUL_MA: enabledProvinces.BULACAN,
      BUL_SJ: enabledProvinces.BULACAN,
      BUL_NL: enabledProvinces.BULACAN,
    }),
    [enabledNcrLines, enabledProvinces]
  );

  const [origin, setOrigin] = useState<LocationEndpoint>(() => {
    if (typeof window === 'undefined') return endpointFromStationId('CAV-AG-02');
    const params = new URLSearchParams(window.location.search);
    return decodeEndpointParam(params.get('from'), 'CAV-AG-02');
  });
  const [dest, setDest] = useState<LocationEndpoint>(() => {
    if (typeof window === 'undefined') return endpointFromStationId('LRT2-10');
    const params = new URLSearchParams(window.location.search);
    return decodeEndpointParam(params.get('to'), 'LRT2-10');
  });
  const [pickingField, setPickingField] = useState<'origin' | 'dest' | null>(
    null
  );

  // Sync ?from=...&to=... deep link query parameters cleanly without changing subpath
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      params.set('from', encodeEndpointParam(origin));
      params.set('to', encodeEndpointParam(dest));
      const nextUrl = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore history API restrictions
    }
  }, [origin, dest]);

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(
    null
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    null
  );
  const [selectedTerminal, setSelectedTerminal] =
    useState<JeepneyTerminal | null>(null);

  // Saan Sasakay? (Nearest Jeepney Terminal & Karatula Finder)
  const [saanSasakayOpen, setSaanSasakayOpen] = useState<boolean>(false);
  const [saanSasakayRole, setSaanSasakayRole] = useState<'origin' | 'dest'>(
    'origin'
  );
  const [overpassStops, setOverpassStops] = useState<JeepneyTerminal[]>([]);
  const [isLoadingOverpass, setIsLoadingOverpass] = useState<boolean>(false);
  const [activeWalkTerminal, setActiveWalkTerminal] =
    useState<JeepneyTerminal | null>(null);

  const saanSasakayTarget = saanSasakayRole === 'origin' ? origin : dest;

  // Fetch Overpass loading spots within 1.2km whenever Saan Sasakay target changes
  useEffect(() => {
    const ctrl = new AbortController();
    setIsLoadingOverpass(true);

    fetchOverpassLoadingStops(
      saanSasakayTarget.lat,
      saanSasakayTarget.lng,
      ctrl.signal
    )
      .then((stops) => {
        setOverpassStops(stops);
        const topResults = findNearestTerminals(
          saanSasakayTarget.lat,
          saanSasakayTarget.lng,
          stops,
          3
        );
        // Automatically show walk path when user searches/pins a custom outside location
        if (saanSasakayTarget.kind === 'custom' && topResults[0]) {
          setActiveWalkTerminal(topResults[0].terminal);
        }
      })
      .finally(() => {
        setIsLoadingOverpass(false);
      });

    return () => ctrl.abort();
  }, [saanSasakayTarget]);

  const nearestTerminals = useMemo(
    () =>
      findNearestTerminals(
        saanSasakayTarget.lat,
        saanSasakayTarget.lng,
        overpassStops,
        3
      ),
    [saanSasakayTarget.lat, saanSasakayTarget.lng, overpassStops]
  );

  const [calibrationVersion, setCalibrationVersion] = useState<number>(0);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState<boolean>(true);

  // Bayanihan Ulat states
  const [ulatVersion, setUlatVersion] = useState<number>(0);
  const [ulatModalOpen, setUlatModalOpen] = useState<boolean>(false);
  const [ulatDefaultStationId, setUlatDefaultStationId] = useState<
    string | null
  >(null);
  const [ulatFeedOpen, setUlatFeedOpen] = useState<boolean>(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRealNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return ulatService.subscribe(() => {
      setUlatVersion((v) => v + 1);
    });
  }, []);

  const effectiveTimestampMs = useMemo(() => {
    if (!isSimulating) return realNowMs;
    const baseSimMs = buildSimulatedTimestampMs(
      simAnchorRealMs,
      simDayOfWeek,
      simMinuteOfDay
    );
    const elapsedSinceSet = Math.max(0, realNowMs - simAnchorRealMs);
    return baseSimMs + elapsedSinceSet;
  }, [isSimulating, realNowMs, simAnchorRealMs, simDayOfWeek, simMinuteOfDay]);

  const pht = useMemo(
    () => getPHTParts(effectiveTimestampMs),
    [effectiveTimestampMs]
  );

  const regime = useMemo(() => predictionEngine.getDemandRegime(pht), [pht]);

  const ulatReports = useMemo(
    () => ulatService.getActiveReports(realNowMs),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [Math.floor(realNowMs / 15000), ulatVersion]
  );

  const lineStatuses = useMemo<Record<LineId, LineOperationalStatus>>(
    () => ({
      LRT1: predictionEngine.getLineStatus('LRT1', pht, weather),
      LRT2: predictionEngine.getLineStatus('LRT2', pht, weather),
      MRT3: predictionEngine.getLineStatus('MRT3', pht, weather),
      CAROUSEL: predictionEngine.getLineStatus('CAROUSEL', pht, weather),
      FERRY: predictionEngine.getLineStatus('FERRY', pht, weather),
      CAV_AG: predictionEngine.getLineStatus('CAV_AG', pht, weather),
      CAV_CX: predictionEngine.getLineStatus('CAV_CX', pht, weather),
      CAV_ML: predictionEngine.getLineStatus('CAV_ML', pht, weather),
      RIZ_MH: predictionEngine.getLineStatus('RIZ_MH', pht, weather),
      RIZ_OE: predictionEngine.getLineStatus('RIZ_OE', pht, weather),
      RIZ_SM: predictionEngine.getLineStatus('RIZ_SM', pht, weather),
      BUL_MA: predictionEngine.getLineStatus('BUL_MA', pht, weather),
      BUL_SJ: predictionEngine.getLineStatus('BUL_SJ', pht, weather),
      BUL_NL: predictionEngine.getLineStatus('BUL_NL', pht, weather),
    }),
    [pht, weather]
  );

  const vehicles = useMemo(
    () =>
      predictionEngine.getActiveVehicles(
        effectiveTimestampMs,
        weather,
        enabledLines
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [effectiveTimestampMs, weather, enabledLines, calibrationVersion, ulatVersion]
  );

  const routes = useMemo(() => {
    return routePlanner.findRoutes(
      origin,
      dest,
      effectiveTimestampMs,
      weather,
      commuterType
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    origin,
    dest,
    Math.floor(effectiveTimestampMs / 30000),
    weather,
    commuterType,
    calibrationVersion,
    ulatVersion,
  ]);

  const activeSelectedRouteId = useMemo(() => {
    if (routes.length === 0) return null;
    if (selectedRouteId && routes.some((r) => r.id === selectedRouteId)) {
      return selectedRouteId;
    }
    return routes[0].id;
  }, [routes, selectedRouteId]);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === activeSelectedRouteId) ?? null,
    [routes, activeSelectedRouteId]
  );

  const selectedStation = selectedStationId
    ? STATION_BY_ID[selectedStationId] ?? null
    : null;

  const selectedStationUlat = useMemo(() => {
    if (!selectedStationId) return null;
    return ulatReports.find((r) => r.stationId === selectedStationId) ?? null;
  }, [selectedStationId, ulatReports]);

  const selectedTerminalWalkStats = useMemo(() => {
    if (!selectedTerminal) return null;
    const distanceM = Math.round(
      haversineMeters(
        saanSasakayTarget.lat,
        saanSasakayTarget.lng,
        selectedTerminal.lat,
        selectedTerminal.lng
      )
    );
    return {
      distanceM,
      walkMinutes: Math.max(1, Math.round(distanceM / 75)),
    };
  }, [selectedTerminal, saanSasakayTarget]);

  const handleToggleNcrLine = useCallback((lineId: NcrLineId) => {
    setEnabledNcrLines((prev) => ({
      ...prev,
      [lineId]: !prev[lineId],
    }));
  }, []);

  const handleToggleProvince = useCallback((region: ProvinceRegion) => {
    setEnabledProvinces((prev) => ({
      ...prev,
      [region]: !prev[region],
    }));
  }, []);

  const handleSelectDay = useCallback((day: number) => {
    setIsSimulating(true);
    setSimDayOfWeek(day);
    setSimAnchorRealMs(Date.now());
  }, []);

  const handleSelectMinute = useCallback((min: number) => {
    setIsSimulating(true);
    setSimMinuteOfDay(min);
    setSimAnchorRealMs(Date.now());
  }, []);

  const handleApplyPreset = useCallback((day: number, min: number) => {
    setIsSimulating(true);
    setSimDayOfWeek(day);
    setSimMinuteOfDay(min);
    setSimAnchorRealMs(Date.now());
  }, []);

  const handleResetLive = useCallback(() => {
    setIsSimulating(false);
    const nowPht = getPHTParts(Date.now());
    setSimDayOfWeek(nowPht.dayOfWeek);
    setSimMinuteOfDay(Math.floor(nowPht.minutesSinceMidnight / 5) * 5);
  }, []);

  const handleOriginChange = useCallback((ep: LocationEndpoint) => {
    setOrigin(ep);
    setSaanSasakayRole('origin');
    if (ep.kind === 'station') setActiveWalkTerminal(null);
  }, []);

  const handleDestChange = useCallback((ep: LocationEndpoint) => {
    setDest(ep);
    setSaanSasakayRole('dest');
    if (ep.kind === 'station') setActiveWalkTerminal(null);
  }, []);

  const handleSwapEndpoints = useCallback(() => {
    setOrigin(dest);
    setDest(origin);
  }, [origin, dest]);

  const handleTogglePickField = useCallback((field: 'origin' | 'dest') => {
    setPickingField((prev) => (prev === field ? null : field));
  }, []);

  const handleMapPickLocation = useCallback(
    (lat: number, lng: number) => {
      if (!pickingField) return;
      const endpoint: LocationEndpoint = {
        kind: 'custom',
        label: `📍 Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        shortLabel: `Pinned (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
        lat,
        lng,
      };
      if (pickingField === 'origin') {
        setOrigin(endpoint);
        setSaanSasakayRole('origin');
      } else {
        setDest(endpoint);
        setSaanSasakayRole('dest');
      }
      setPickingField(null);
    },
    [pickingField]
  );

  const handleOpenUlatModal = useCallback((stationId?: string | null) => {
    setUlatDefaultStationId(stationId ?? null);
    setUlatModalOpen(true);
  }, []);

  const handleSubmitUlat = useCallback(
    (stationId: string, statusType: UlatStatusType, note: string) => {
      ulatService.submitReport(stationId, statusType, note, realNowMs);
      if (statusType === 'arrived') {
        const st = STATION_BY_ID[stationId];
        if (st) {
          predictionEngine.calibrateVehicleAtStation(
            st.id,
            st.lineId,
            'forward',
            effectiveTimestampMs,
            weather
          );
          setCalibrationVersion((v) => v + 1);
        }
      }
      setUlatVersion((v) => v + 1);
    },
    [realNowMs, effectiveTimestampMs, weather]
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F5F1E8] text-[#1C1917]">
      {/* Top Karatula Header */}
      <TopHeader
        pht={pht}
        regime={regime}
        isSimulating={isSimulating}
        weather={weather}
        onWeatherChange={setWeather}
        enabledNcrLines={enabledNcrLines}
        onToggleNcrLine={handleToggleNcrLine}
        enabledProvinces={enabledProvinces}
        onToggleProvince={handleToggleProvince}
        showTerminals={showTerminals}
        onToggleTerminals={() => setShowTerminals((s) => !s)}
        onToggleSimulator={() => setSimulatorOpen((o) => !o)}
        simulatorOpen={simulatorOpen}
        ulatReports={ulatReports}
        realNowMs={realNowMs}
        onOpenUlatFeed={() => setUlatFeedOpen(true)}
      />

      {/* Collapsible Time-Travel / Rush Hour Simulator */}
      <TimeSimulatorBar
        isOpen={simulatorOpen}
        isSimulating={isSimulating}
        simDayOfWeek={simDayOfWeek}
        simMinuteOfDay={simMinuteOfDay}
        onSelectDay={handleSelectDay}
        onSelectMinute={handleSelectMinute}
        onApplyPreset={handleApplyPreset}
        onResetLive={handleResetLive}
      />

      {/* Main Split-Screen Command View */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row relative">
        {/* Desktop Left Commuter Panel (No-Scroll Layout) */}
        <section
          aria-label="Paano Pumunta Route Finder & Fares"
          className="hidden lg:block w-[430px] xl:w-[470px] h-full border-r-2 border-[#1C1917] shrink-0 overflow-hidden"
        >
          <CommuterPanel
            origin={origin}
            dest={dest}
            onOriginChange={handleOriginChange}
            onDestChange={handleDestChange}
            onSwapEndpoints={handleSwapEndpoints}
            pickingField={pickingField}
            onTogglePickField={handleTogglePickField}
            commuterType={commuterType}
            onCommuterTypeChange={setCommuterType}
            routes={routes}
            selectedRouteId={activeSelectedRouteId}
            onSelectRoute={setSelectedRouteId}
            lineStatuses={lineStatuses}
            pht={pht}
            weather={weather}
            nearestTerminalSummary={nearestTerminals[0] ?? null}
            onOpenSaanSasakay={() => setSaanSasakayOpen(true)}
            onInspectStation={(id) => {
              setSelectedVehicleId(null);
              setSelectedTerminal(null);
              setSelectedStationId(id);
            }}
          />
        </section>

        {/* Full-Height Leaflet Map Viewport */}
        <section
          aria-label="Mega Manila Transit Map"
          className="flex-1 h-full relative min-h-0"
        >
          <TransitMap
            engine={predictionEngine}
            enabledLines={enabledLines}
            showTerminals={showTerminals}
            effectiveTimestampMs={effectiveTimestampMs}
            weather={weather}
            calibrationVersion={calibrationVersion}
            ulatVersion={ulatVersion}
            vehicles={vehicles}
            selectedRoute={selectedRoute}
            origin={origin}
            dest={dest}
            pickingField={pickingField}
            onMapPickLocation={handleMapPickLocation}
            onCancelPick={() => setPickingField(null)}
            selectedStationId={selectedStationId}
            selectedVehicleId={selectedVehicleId}
            selectedTerminalId={selectedTerminal?.id ?? null}
            extraOverpassStops={overpassStops}
            walkPathOrigin={activeWalkTerminal ? saanSasakayTarget : null}
            activeWalkTerminal={activeWalkTerminal}
            onSelectStation={(id) => {
              setSelectedTerminal(null);
              setSelectedStationId(id);
            }}
            onSelectVehicle={(id) => {
              if (id) {
                setSelectedStationId(null);
                setSelectedTerminal(null);
              }
              setSelectedVehicleId(id);
            }}
            onSelectTerminal={(term) => {
              setSelectedStationId(null);
              setSelectedVehicleId(null);
              setSelectedTerminal(term);
            }}
            ulatReports={ulatReports}
            onOpenUlatModal={() => handleOpenUlatModal(selectedStationId)}
          />

          {/* Station Inspector Drawer Overlay */}
          {selectedStation && (
            <div className="absolute top-3 right-3 left-3 sm:left-auto sm:right-14 z-[500] flex justify-end pointer-events-none">
              <div className="pointer-events-auto w-full sm:w-auto">
                <StationInspector
                  station={selectedStation}
                  timestampMs={effectiveTimestampMs}
                  realNowMs={realNowMs}
                  weather={weather}
                  engine={predictionEngine}
                  vehicles={vehicles}
                  latestUlat={selectedStationUlat}
                  onClose={() => setSelectedStationId(null)}
                  onSetOrigin={(id) => {
                    handleOriginChange(endpointFromStationId(id));
                    setSelectedStationId(null);
                  }}
                  onSetDestination={(id) => {
                    handleDestChange(endpointFromStationId(id));
                    setSelectedStationId(null);
                  }}
                  onSelectTransferStation={(id) => setSelectedStationId(id)}
                  onCalibrationChanged={() =>
                    setCalibrationVersion((v) => v + 1)
                  }
                  onOpenReportModal={(id) => handleOpenUlatModal(id)}
                />
              </div>
            </div>
          )}

          {/* Jeepney Terminal Karatula Board Overlay */}
          {selectedTerminal && (
            <div className="absolute top-3 right-3 left-3 sm:left-auto sm:right-14 z-[500] flex justify-end pointer-events-none">
              <div className="pointer-events-auto w-full sm:w-auto">
                <TerminalInspector
                  terminal={selectedTerminal}
                  commuterType={commuterType}
                  walkDistanceM={selectedTerminalWalkStats?.distanceM}
                  walkMinutes={selectedTerminalWalkStats?.walkMinutes}
                  onClose={() => setSelectedTerminal(null)}
                  onSetOrigin={(term) => {
                    handleOriginChange(endpointFromTerminal(term));
                    setSelectedTerminal(null);
                  }}
                  onSetDestination={(term) => {
                    handleDestChange(endpointFromTerminal(term));
                    setSelectedTerminal(null);
                  }}
                  onShowWalkPath={(term) => {
                    setActiveWalkTerminal(term);
                    setSelectedTerminal(null);
                  }}
                  onInspectHubStation={(hubStationId) => {
                    setSelectedTerminal(null);
                    setSelectedStationId(hubStationId);
                  }}
                />
              </div>
            </div>
          )}
        </section>

        {/* Mobile Collapsible Bottom Sheet */}
        <section
          aria-label="Mobile Commuter Planner"
          className={`lg:hidden fixed bottom-0 left-0 right-0 z-[550] bg-[#F5F1E8] border-t-2 border-[#1C1917] flex flex-col transition-transform duration-200 ${
            mobileSheetExpanded ? 'h-[58vh]' : 'h-[48px]'
          }`}
        >
          <button
            type="button"
            onClick={() => setMobileSheetExpanded((e) => !e)}
            className="w-full h-[48px] px-4 bg-[#1C1917] text-[#FFFDF9] flex items-center justify-between shrink-0 cursor-pointer"
          >
            <span className="font-display text-xs font-bold uppercase tracking-wider">
              Paano Pumunta? · {routes.length}{' '}
              {routes.length === 1 ? 'Route' : 'Routes'}
            </span>
            <span className="flex items-center gap-1 text-xs font-mono-tabular">
              {selectedRoute ? `${selectedRoute.totalMinutes}m` : ''}
              {mobileSheetExpanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </span>
          </button>

          {mobileSheetExpanded && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <CommuterPanel
                origin={origin}
                dest={dest}
                onOriginChange={handleOriginChange}
                onDestChange={handleDestChange}
                onSwapEndpoints={handleSwapEndpoints}
                pickingField={pickingField}
                onTogglePickField={(field) => {
                  handleTogglePickField(field);
                  setMobileSheetExpanded(false);
                }}
                commuterType={commuterType}
                onCommuterTypeChange={setCommuterType}
                routes={routes}
                selectedRouteId={activeSelectedRouteId}
                onSelectRoute={(id) => {
                  setSelectedRouteId(id);
                }}
                lineStatuses={lineStatuses}
                pht={pht}
                weather={weather}
                nearestTerminalSummary={nearestTerminals[0] ?? null}
                onOpenSaanSasakay={() => setSaanSasakayOpen(true)}
                onInspectStation={(id) => {
                  setMobileSheetExpanded(false);
                  setSelectedTerminal(null);
                  setSelectedStationId(id);
                }}
              />
            </div>
          )}
        </section>
      </main>

      {/* Saan Sasakay? Nearest Terminal & Karatula Modal */}
      <SaanSasakayModal
        isOpen={saanSasakayOpen}
        targetRole={saanSasakayRole}
        onChangeTargetRole={setSaanSasakayRole}
        origin={origin}
        dest={dest}
        nearestResults={nearestTerminals}
        isLoadingOverpass={isLoadingOverpass}
        activeWalkTerminalId={activeWalkTerminal?.id ?? null}
        commuterType={commuterType}
        onSelectWalkTerminal={(term) => {
          setActiveWalkTerminal(term);
        }}
        onInspectTerminal={(term) => {
          setSelectedStationId(null);
          setSelectedVehicleId(null);
          setSelectedTerminal(term);
        }}
        onClose={() => setSaanSasakayOpen(false)}
      />

      {/* Bayanihan Ulat Quick Report Modal */}
      <UlatModal
        isOpen={ulatModalOpen}
        defaultStationId={ulatDefaultStationId}
        pht={pht}
        onClose={() => setUlatModalOpen(false)}
        onSubmit={handleSubmitUlat}
      />

      {/* Bayanihan Ulat Live Feed Drawer */}
      <UlatFeedDrawer
        isOpen={ulatFeedOpen}
        reports={ulatReports}
        nowMs={realNowMs}
        onClose={() => setUlatFeedOpen(false)}
        onToggleHelpful={(id) => {
          ulatService.toggleHelpful(id);
          setUlatVersion((v) => v + 1);
        }}
        onInspectStation={(id) => {
          setSelectedVehicleId(null);
          setSelectedTerminal(null);
          setSelectedStationId(id);
        }}
        onOpenReportModal={() => {
          setUlatFeedOpen(false);
          handleOpenUlatModal(selectedStationId);
        }}
      />
    </div>
  );
}
