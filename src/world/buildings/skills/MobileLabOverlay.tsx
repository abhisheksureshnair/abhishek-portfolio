'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  ArrowLeft,
  Smartphone,
  Layers,
  Cpu,
  ExternalLink,
  Network,
  Play,
  MapPin,
  Bell,
  ShieldCheck,
  Navigation,
  ChevronLeft,
  RefreshCw,
} from 'lucide-react';
import { worldStore } from '../../stores/worldStore';

type MobileTab = 'simulator' | 'react-native' | 'flutter' | 'apps' | 'architecture';
type SimScreen = 'map' | 'stops' | 'student';

const TRAQINN_STOPS = [
  { id: 1, name: 'Oakridge Gate', eta: '07:42 AM', status: 'Completed' },
  { id: 2, name: 'Central Avenue Stop', eta: '07:50 AM', status: 'Approaching' },
  { id: 3, name: 'Lakeside Park', eta: '07:58 AM', status: 'Upcoming' },
  { id: 4, name: 'School Campus Drop-Off', eta: '08:10 AM', status: 'Destination' },
];

const ARCHITECTURE_STAGES = [
  { step: 1, label: 'Mobile Application', detail: 'User taps "Refresh Bus Location" in TraqInn client.' },
  { step: 2, label: 'Authentication', detail: 'Attaches Firebase/JWT bearer token to request headers.' },
  { step: 3, label: 'REST API', detail: 'GET /api/v1/routes/active validated at API gateway.' },
  { step: 4, label: 'Backend', detail: 'Node.js service queries latest GPS & stop state.' },
  { step: 5, label: 'Database', detail: 'Fetches route coordinates and pickup status record.' },
  { step: 6, label: 'Response', detail: '200 OK JSON payload returned to mobile client.' },
  { step: 7, label: 'Updated Mobile UI', detail: 'Map marker & ETA card re-render smoothly.' },
];

const VERIFIED_MOBILE_APPS = [
  {
    title: 'Vehicle Tracking System (VTS)',
    stack: 'Flutter • React Native • Google Maps API • WebSockets • GPS',
    description:
      'Fleet monitoring application providing live GPS tracking, route history, route playback trails, and geofencing alerts. Core mobile codebase migrated from React Native to Flutter.',
  },
  {
    title: 'Telemedicine Application',
    stack: 'React Native • Bluetooth BLE • Socket.IO • WebSockets',
    description:
      'Healthcare application enabling doctor-patient communication, real-time consultation signaling, and Bluetooth BLE medical-device vitals capture across Android and iOS.',
  },
  {
    title: 'SafeNet',
    stack: 'React Native • Android Platform APIs • Device Admin • Accessibility',
    description:
      'Parental control and device management application featuring screen-time policies, app restrictions, and usage telemetry via Android platform APIs.',
  },
  {
    title: 'Bluetooth Debugger',
    stack: 'React Native • react-native-ble-manager • Bluetooth BLE',
    description:
      'Hardware diagnostics utility for scanning nearby BLE peripherals, monitoring live RSSI signal strength, and inspecting GATT services and characteristics.',
  },
];

export const MobileLabOverlay: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MobileTab>('simulator');

  // Smartphone Simulator state
  const [simScreen, setSimScreen] = useState<SimScreen>('map');
  const [screenHistory, setScreenHistory] = useState<SimScreen[]>([]);
  const [busProgress, setBusProgress] = useState<number>(42);
  const [isSimLoading, setIsSimLoading] = useState<boolean>(false);
  const [pickupConfirmed, setPickupConfirmed] = useState<boolean>(false);

  // React Native Station state
  const [rnPlatform, setRnPlatform] = useState<'android' | 'ios'>('android');

  // Flutter Station state
  const [selectedWidget, setSelectedWidget] = useState<
    'MaterialApp' | 'Scaffold' | 'AppBar' | 'MapBody' | 'BottomNav'
  >('MapBody');
  const [flutterTileCount, setFlutterTileCount] = useState<number>(2);

  // Architecture Flow state
  const [archStage, setArchStage] = useState<number>(0);
  const [isArchRunning, setIsArchRunning] = useState<boolean>(false);

  const close = () => worldStore.getState().setHqExpandedPanel(null);

  const navigateSim = (next: SimScreen) => {
    if (next === simScreen) return;
    setScreenHistory((prev) => [...prev, simScreen]);
    setSimScreen(next);
  };

  const goBackSim = () => {
    if (screenHistory.length === 0) return;
    const prev = screenHistory[screenHistory.length - 1];
    setScreenHistory((h) => h.slice(0, -1));
    setSimScreen(prev);
  };

  const simulateRefresh = () => {
    setIsSimLoading(true);
    window.setTimeout(() => {
      setBusProgress((p) => (p >= 88 ? 22 : p + 22));
      setIsSimLoading(false);
    }, 450);
  };

  const triggerArchFlow = () => {
    setArchStage(1);
    setIsArchRunning(true);
  };

  useEffect(() => {
    if (!isArchRunning) return;
    const id = window.setInterval(() => {
      setArchStage((prev) => {
        if (prev >= 7) {
          setIsArchRunning(false);
          return 7;
        }
        return prev + 1;
      });
    }, 520);
    return () => window.clearInterval(id);
  }, [isArchRunning]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape' || e.key.toLowerCase() === 'e') {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md pointer-events-auto"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-3xl bg-[#070b14]/95 border border-sky-400/35 p-5 sm:p-7 shadow-2xl shadow-black/80 text-slate-100 max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold tracking-widest uppercase text-sky-400">
              <Smartphone className="w-4 h-4" />
              <span>ZONE 02 // INTERACTIVE MOBILE DEVELOPMENT LAB</span>
            </div>
            <h2 className="text-lg sm:text-2xl font-bold text-white mt-0.5">
              React Native • Flutter • Published Mobile Systems
            </h2>
          </div>
          <button
            onClick={close}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Back to Exhibition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 py-3 border-b border-white/10">
          {[
            { id: 'simulator', label: '1. Smartphone Simulator', icon: Smartphone },
            { id: 'react-native', label: '2. React Native', icon: Layers },
            { id: 'flutter', label: '3. Flutter Widgets', icon: Cpu },
            { id: 'apps', label: '4. Published Apps', icon: ExternalLink },
            { id: 'architecture', label: '5. Mobile API Flow', icon: Network },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as MobileTab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-500/20 border border-sky-400 text-sky-200'
                    : 'bg-white/[0.03] border border-white/10 text-zinc-400 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="py-4 overflow-y-auto flex-1 space-y-4">
          {/* TAB 1: 3D Smartphone Simulator */}
          {activeTab === 'simulator' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
              {/* Realistic Phone Chassis */}
              <div className="mx-auto w-[270px] rounded-[36px] bg-gradient-to-b from-slate-400/30 to-slate-700/40 p-[3px] shadow-2xl">
                <div className="rounded-[34px] bg-[#060911] border border-white/10 p-3 space-y-2.5">
                  {/* Top Bezel & Camera Cutout */}
                  <div className="flex items-center justify-between px-2 pt-1 text-[10px] font-mono text-zinc-400">
                    <span>07:50</span>
                    <span className="w-3 h-3 rounded-full bg-slate-900 border border-slate-700" />
                    <span>5G</span>
                  </div>

                  {/* App Header with Back Button */}
                  <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-slate-900 border border-white/10">
                    <button
                      onClick={goBackSim}
                      disabled={screenHistory.length === 0}
                      className="p-1 rounded-lg bg-white/5 disabled:opacity-30 cursor-pointer"
                      aria-label="Back"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-bold text-white">TraqInn Demo</span>
                    <button
                      onClick={simulateRefresh}
                      className="p-1 rounded-lg bg-sky-500/20 text-sky-300 cursor-pointer"
                      aria-label="Refresh simulation"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSimLoading ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  {/* Scrollable Screen Viewport */}
                  <div className="h-[250px] overflow-y-auto rounded-2xl bg-slate-950 border border-white/10 p-3 space-y-2.5">
                    {isSimLoading ? (
                      <div className="h-full flex flex-col items-center justify-center text-xs font-mono text-sky-300 gap-2">
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>Fetching simulated telemetry...</span>
                      </div>
                    ) : simScreen === 'map' ? (
                      <>
                        <div className="relative h-28 rounded-xl bg-slate-900 border border-sky-400/30 overflow-hidden p-2">
                          <div className="text-[10px] font-mono text-sky-300">
                            Simulated Map Display
                          </div>
                          <div className="mt-5 h-1.5 rounded-full bg-slate-800 relative">
                            <div
                              className="h-full rounded-full bg-purple-500 transition-all"
                              style={{ width: `${busProgress}%` }}
                            />
                            <div
                              className="absolute -top-1.5 w-4 h-4 rounded-full bg-amber-400 border-2 border-slate-950 transition-all"
                              style={{ left: `calc(${busProgress}% - 8px)` }}
                            />
                          </div>
                          <div className="mt-5 flex justify-between text-[10px] font-mono text-zinc-400">
                            <span>Origin</span>
                            <span>Bus #{busProgress}</span>
                            <span>Campus</span>
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs space-y-1">
                          <div className="font-bold text-white">Next: Central Avenue Stop</div>
                          <div className="text-[11px] text-zinc-400">
                            Parent-facing route &amp; bus location view (simulated).
                          </div>
                        </div>
                        <button
                          onClick={simulateRefresh}
                          className="w-full py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-xs font-mono font-bold cursor-pointer"
                        >
                          Advance Simulated Bus
                        </button>
                      </>
                    ) : simScreen === 'stops' ? (
                      <div className="space-y-2">
                        {TRAQINN_STOPS.map((st) => (
                          <div
                            key={st.id}
                            className="p-2 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between text-[11px]"
                          >
                            <div>
                              <div className="font-bold text-white">{st.name}</div>
                              <div className="text-zinc-400 font-mono">{st.eta}</div>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 font-mono text-[10px]">
                              {st.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-2.5 text-xs">
                        <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
                          <div className="font-bold text-white">Student Pickup &amp; Drop-Off</div>
                          <p className="text-[11px] text-zinc-400">
                            Simulated parent workflow for boarding &amp; drop-off confirmation.
                          </p>
                        </div>
                        <button
                          onClick={() => setPickupConfirmed((v) => !v)}
                          className={`w-full py-2 rounded-xl border text-xs font-mono font-bold cursor-pointer ${
                            pickupConfirmed
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-purple-500/20 border-purple-400 text-purple-200'
                          }`}
                        >
                          {pickupConfirmed ? 'Pickup Confirmed (Simulated)' : 'Confirm Pickup'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Bottom Tab Navigation */}
                  <div className="grid grid-cols-3 gap-1 pt-1">
                    {(
                      [
                        { id: 'map', label: 'Map' },
                        { id: 'stops', label: 'Stops' },
                        { id: 'student', label: 'Student' },
                      ] as { id: SimScreen; label: string }[]
                    ).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => navigateSim(t.id)}
                        className={`py-1.5 rounded-xl text-[11px] font-mono cursor-pointer ${
                          simScreen === t.id
                            ? 'bg-sky-500/25 text-sky-200 font-bold border border-sky-400/40'
                            : 'text-zinc-400 hover:text-white bg-white/[0.03]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Simulator Notes */}
              <div className="space-y-3 text-xs">
                <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/30 space-y-1.5">
                  <div className="font-mono font-bold text-sky-300 uppercase">
                    Interactive Simulation Notice
                  </div>
                  <p className="text-zinc-300 leading-relaxed">
                    This simulator demonstrates the mobile workflows inspired by TraqInn SchoolBus (bus location tracking, route stops, and student pickup/drop-off). It runs locally in React state and is not connected to live production servers.
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="font-mono font-bold text-white">Supported Interactions</div>
                  <ul className="space-y-1 text-zinc-300 list-disc list-inside">
                    <li>Tab &amp; back-stack screen navigation</li>
                    <li>Simulated async loading &amp; refresh</li>
                    <li>Interactive route progress &amp; pickup state</li>
                    <li>Scrollable stop schedule list</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: React Native Station */}
          {activeTab === 'react-native' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono font-bold text-sky-300 uppercase">
                    Shared React Native Application → Native Platform Targets
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Single JavaScript/TypeScript application logic driving native Android &amp; iOS UI primitives.
                  </p>
                </div>
                <div className="flex gap-2">
                  {(['android', 'ios'] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setRnPlatform(p)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-mono border uppercase cursor-pointer ${
                        rnPlatform === p
                          ? 'bg-sky-500/25 border-sky-400 text-white font-bold'
                          : 'bg-slate-900 border-white/10 text-zinc-400'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
                  <div className="font-mono font-bold text-sky-300">
                    Target: {rnPlatform === 'android' ? 'Android (APK / Play Store)' : 'iOS (IPA / App Store)'}
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900 border border-white/10 space-y-1.5">
                    <div className="flex items-center gap-2 text-white font-semibold">
                      <Navigation className="w-3.5 h-3.5 text-sky-400" />
                      <span>Navigation &amp; REST APIs</span>
                    </div>
                    <p className="text-zinc-400">
                      Stack &amp; tab navigators manage screen history while REST clients fetch route, auth, and user payloads.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900 border border-white/10 space-y-1.5">
                    <div className="flex items-center gap-2 text-white font-semibold">
                      <Bell className="w-3.5 h-3.5 text-purple-400" />
                      <span>Push Notifications &amp; Permissions</span>
                    </div>
                    <p className="text-zinc-400">
                      {rnPlatform === 'android'
                        ? 'Uses Android runtime permissions (Location, Bluetooth, Notifications) and Device Admin / Accessibility APIs where required.'
                        : 'Uses iOS Info.plist permission prompts, APNs push tokens, and CoreLocation / CoreBluetooth frameworks.'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900 border border-white/10 space-y-1.5">
                    <div className="flex items-center gap-2 text-white font-semibold">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Location &amp; Maps Integration</span>
                    </div>
                    <p className="text-zinc-400">
                      Binds native map views and GPS coordinates for live vehicle tracking and geofencing alerts.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900/90 border border-sky-400/25 space-y-3">
                  <div className="font-mono text-[11px] text-sky-300">
                    Simulated {rnPlatform.toUpperCase()} Native Presentation
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">
                        {rnPlatform === 'android' ? 'Material Top Bar' : 'Cupertino Navigation Bar'}
                      </span>
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="text-zinc-400">
                      Native View Host:{' '}
                      <code className="text-sky-300">
                        {rnPlatform === 'android' ? 'android.widget / ViewGroup' : 'UIKit UIView'}
                      </code>
                    </div>
                    <div className="text-zinc-400">
                      Push Channel:{' '}
                      <code className="text-purple-300">
                        {rnPlatform === 'android' ? 'FCM (Firebase Cloud Messaging)' : 'APNs'}
                      </code>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Flutter Station */}
          {activeTab === 'flutter' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="font-mono font-bold text-purple-300 uppercase">
                  Flutter Widget Hierarchy (Dart + Skia/Impeller)
                </div>
                <p className="text-zinc-400">
                  Unlike React Native&apos;s native platform views, Flutter compiles Dart to native ARM code and renders its own widget tree directly via Skia/Impeller.
                </p>
                <div className="space-y-1.5 font-mono">
                  {(['MaterialApp', 'Scaffold', 'AppBar', 'MapBody', 'BottomNav'] as const).map(
                    (w) => (
                      <button
                        key={w}
                        onClick={() => setSelectedWidget(w)}
                        className={`w-full text-left px-3 py-1.5 rounded-lg border cursor-pointer ${
                          selectedWidget === w
                            ? 'bg-purple-500/25 border-purple-400 text-white font-bold'
                            : 'bg-slate-900 border-white/10 text-zinc-300'
                        }`}
                      >
                        {w}()
                      </button>
                    )
                  )}
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-zinc-300 font-mono">Stateful Telemetry Cards</span>
                  <button
                    onClick={() => setFlutterTileCount((c) => (c >= 4 ? 1 : c + 1))}
                    className="px-3 py-1 rounded-lg bg-purple-500/20 border border-purple-400/50 text-purple-200 font-mono cursor-pointer"
                  >
                    setState() ({flutterTileCount})
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-purple-400/30 space-y-2.5">
                <div className="font-mono text-purple-300 font-bold">
                  Flutter UI Preview ({selectedWidget})
                </div>
                <div
                  className={`p-3 rounded-2xl border space-y-2 ${
                    selectedWidget === 'MaterialApp' ? 'border-purple-400 bg-purple-950/20' : 'border-white/10 bg-slate-950'
                  }`}
                >
                  <div
                    className={`px-3 py-2 rounded-xl border font-mono ${
                      selectedWidget === 'AppBar' ? 'border-purple-400 bg-purple-500/20' : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    AppBar — Fleet Telemetry
                  </div>
                  <div
                    className={`p-2.5 rounded-xl border space-y-1.5 ${
                      selectedWidget === 'MapBody' || selectedWidget === 'Scaffold'
                        ? 'border-purple-400 bg-purple-500/15'
                        : 'border-white/10 bg-white/[0.02]'
                    }`}
                  >
                    <div className="font-mono text-[11px] text-zinc-300">StatefulWidget Cards</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {Array.from({ length: flutterTileCount }).map((_, idx) => (
                        <div
                          key={idx}
                          className="p-2 rounded-lg bg-slate-900 border border-white/10 font-mono text-[10px]"
                        >
                          GPS Node #{idx + 1}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div
                    className={`px-3 py-1.5 rounded-xl border font-mono text-[11px] ${
                      selectedWidget === 'BottomNav' ? 'border-purple-400 bg-purple-500/20' : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    BottomNavigationBar
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Actual Published & Verified Apps */}
          {activeTab === 'apps' && (
            <div className="space-y-4">
              {/* Featured Published App: TraqInn SchoolBus */}
              <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/35 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-sky-300 font-bold">
                      Published Mobile Application
                    </div>
                    <h3 className="text-base font-bold text-white">TraqInn SchoolBus</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href="https://play.google.com/store/apps/details?id=com.innspark.traqinnparent"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-mono font-bold"
                    >
                      <span>Google Play</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="https://apps.apple.com/in/app/traqinn-schoolbus/id6740975062"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-xs font-mono font-bold"
                    >
                      <span>App Store</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed">
                  School bus tracking and student transportation application providing bus location tracking, student pickup and drop-off workflows, route and stop information, map-based location display, and a parent-facing app experience.
                </p>
              </div>

              {/* Verified Portfolio Mobile Projects */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {VERIFIED_MOBILE_APPS.map((app) => (
                  <div
                    key={app.title}
                    className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1.5"
                  >
                    <div className="font-bold text-white text-xs">{app.title}</div>
                    <div className="text-[10px] font-mono text-purple-300">{app.stack}</div>
                    <p className="text-[11px] text-zinc-300 leading-snug">{app.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: Mobile Architecture Visualization */}
          {activeTab === 'architecture' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono font-bold text-purple-300 uppercase">
                    End-to-End Mobile Request Simulation
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Simulated client-to-database request cycle (not connected to a live backend).
                  </p>
                </div>
                <button
                  onClick={triggerArchFlow}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/60 text-purple-200 text-xs font-mono font-bold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Send Sample Request</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                {ARCHITECTURE_STAGES.map((st) => {
                  const isActive = archStage === st.step;
                  const isPassed = archStage > st.step;
                  return (
                    <div
                      key={st.step}
                      className={`p-3 rounded-2xl border space-y-1 transition-all ${
                        isActive
                          ? 'bg-sky-500/20 border-sky-400'
                          : isPassed
                          ? 'bg-purple-500/15 border-purple-400/40'
                          : 'bg-white/[0.02] border-white/10'
                      }`}
                    >
                      <div className="text-[10px] font-mono text-sky-300">0{st.step}</div>
                      <div className="text-xs font-bold text-white">{st.label}</div>
                      <p className="text-[11px] text-zinc-300 leading-snug">{st.detail}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-white/10 flex justify-end">
          <button
            onClick={close}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-xs font-mono font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Exhibition [ESC / E]</span>
          </button>
        </div>
      </div>
    </div>
  );
};
