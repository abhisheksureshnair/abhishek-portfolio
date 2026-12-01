'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Compass, Maximize2, X, Navigation, ZoomIn, ZoomOut } from 'lucide-react';
import { useWorldStore, worldStore } from '../stores/worldStore';
import { avatarGameplayState } from '../avatar/avatarGameplayState';
import {
  getCityBlocks,
  getCityIntersections,
  getCityRoadSegments,
} from '../layout/cityLayoutConfig';
import { COASTLINE_VERTICES } from '../island/islandCoastline';
import {
  computePedestrianWaypointRoute,
  getMinimapBuildingMarkers,
  type MinimapBuildingMarker,
  type MinimapRouteResult,
} from './minimapNavigation';

const _scratchFwd = new THREE.Vector3();

// Static city offscreen canvas bounds (covers [-165, 165] Zone A + immediate surroundings)
const STATIC_WORLD_SPAN = 330; // meters
const STATIC_CANVAS_SIZE = 512;

function buildStaticCityCanvas(markers: MinimapBuildingMarker[]): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = STATIC_CANVAS_SIZE;
  canvas.height = STATIC_CANVAS_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const toPx = (wx: number, wz: number): [number, number] => {
    const half = STATIC_WORLD_SPAN / 2;
    return [
      ((wx + half) / STATIC_WORLD_SPAN) * STATIC_CANVAS_SIZE,
      ((wz + half) / STATIC_WORLD_SPAN) * STATIC_CANVAS_SIZE,
    ];
  };
  const scalePx = STATIC_CANVAS_SIZE / STATIC_WORLD_SPAN;

  // Background
  ctx.fillStyle = '#060a14';
  ctx.fillRect(0, 0, STATIC_CANVAS_SIZE, STATIC_CANVAS_SIZE);

  // Island Coastline outline (if visible within outer view)
  if (COASTLINE_VERTICES.length > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    COASTLINE_VERTICES.forEach((v, idx) => {
      const [px, py] = toPx(v.x, v.z);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // City Blocks (sidewalk plinths & buildable footprints)
  const blocks = getCityBlocks();
  blocks.forEach((b) => {
    const [bx, by] = toPx(b.outerBounds.minX, b.outerBounds.minZ);
    const bw = (b.outerBounds.maxX - b.outerBounds.minX) * scalePx;
    const bd = (b.outerBounds.maxZ - b.outerBounds.minZ) * scalePx;
    ctx.fillStyle = b.isProtectedDistrict ? '#131d33' : '#0d1424';
    ctx.fillRect(bx, by, bw, bd);
    ctx.strokeStyle = b.isProtectedDistrict
      ? 'rgba(56, 189, 248, 0.22)'
      : 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bd);

    // Inner building footprint
    const [fx, fy] = toPx(b.buildableBounds.minX, b.buildableBounds.minZ);
    const fw = (b.buildableBounds.maxX - b.buildableBounds.minX) * scalePx;
    const fd = (b.buildableBounds.maxZ - b.buildableBounds.minZ) * scalePx;
    ctx.fillStyle = b.isProtectedDistrict ? '#1a2744' : '#111a2e';
    ctx.fillRect(fx, fy, fw, fd);
  });

  // Road Segments & Intersections
  const roads = getCityRoadSegments();
  ctx.fillStyle = '#1e293b';
  roads.forEach((r) => {
    const [rx, ry] = toPx(r.bounds.minX, r.bounds.minZ);
    const rw = (r.bounds.maxX - r.bounds.minX) * scalePx;
    const rd = (r.bounds.maxZ - r.bounds.minZ) * scalePx;
    ctx.fillRect(rx, ry, rw, rd);
  });

  const intersections = getCityIntersections();
  intersections.forEach((inter) => {
    const [ix, iy] = toPx(inter.bounds.minX, inter.bounds.minZ);
    const iw = inter.size * scalePx;
    ctx.fillRect(ix, iy, iw, iw);
  });

  // Highlighted Portfolio Building Footprints
  markers.forEach((m) => {
    const [mx, my] = toPx(m.center[0] - 11.8, m.center[1] - 11.8);
    const sz = 23.6 * scalePx;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(mx, my, sz, sz);
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(mx, my, sz, sz);
  });

  return canvas;
}

function getLiveAvatarPose(): { x: number; z: number; headingRad: number } {
  const pos = (typeof window !== 'undefined' && (window as any).__avatarPos) as
    | THREE.Vector3
    | undefined;
  const quat = (typeof window !== 'undefined' && (window as any).__avatarQuat) as
    | THREE.Quaternion
    | undefined;
  const phase = worldStore.getState().hqInteriorPhase;

  let x = pos?.x ?? 0;
  let z = pos?.z ?? 13.8;
  let headingRad = Math.PI; // default North (-Z)

  if (phase === 'inside') {
    const { forward } = avatarGameplayState.getCameraVectors();
    headingRad = Math.atan2(forward.x, -forward.z);
  } else if (quat) {
    _scratchFwd.set(0, 0, 1).applyQuaternion(quat);
    headingRad = Math.atan2(_scratchFwd.x, -_scratchFwd.z);
  }

  return { x, z, headingRad };
}

export const CityMinimapHUD: React.FC = () => {
  const cameraMode = useWorldStore((s) => s.cameraMode);
  const hqInteriorPhase = useWorldStore((s) => s.hqInteriorPhase);
  const activeInteriorBuilding = useWorldStore((s) => s.activeInteriorBuilding);
  const hqExpandedPanel = useWorldStore((s) => s.hqExpandedPanel);
  const isInteracting = useWorldStore((s) => s.isInteracting);

  const markers = useMemo(() => getMinimapBuildingMarkers(), []);
  const staticCityCanvas = useMemo(() => buildStaticCityCanvas(markers), [markers]);

  const [selectedWaypoint, setSelectedWaypoint] = useState<MinimapBuildingMarker | null>(null);
  const [distanceMeters, setDistanceMeters] = useState<number>(0);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [mapZoom, setMapZoom] = useState<number>(1.0);
  const [mapPan, setMapPan] = useState<{ x: number; z: number }>({ x: 0, z: 0 });
  const isDraggingRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const miniCanvasRef = useRef<HTMLCanvasElement>(null);
  const fullCanvasRef = useRef<HTMLCanvasElement>(null);
  const routeCacheRef = useRef<{
    waypointId: string | null;
    originX: number;
    originZ: number;
    route: MinimapRouteResult | null;
  }>({ waypointId: null, originX: 0, originZ: 0, route: null });

  const selectWaypoint = (marker: MinimapBuildingMarker | null) => {
    setSelectedWaypoint(marker);
    if (!marker) {
      routeCacheRef.current = { waypointId: null, originX: 0, originZ: 0, route: null };
      setDistanceMeters(0);
      return;
    }
    const pose = getLiveAvatarPose();
    const route = computePedestrianWaypointRoute(
      pose.x,
      pose.z,
      marker.portal[0],
      marker.portal[1]
    );
    routeCacheRef.current = {
      waypointId: marker.id,
      originX: pose.x,
      originZ: pose.z,
      route,
    };
    setDistanceMeters(Math.round(route.distanceMeters));
  };

  const openExpandedMap = () => {
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    worldStore.getState().setIsInteracting(true);
    setMapPan({ x: 0, z: 0 });
    setMapZoom(1.0);
    setIsExpanded(true);
  };

  const closeExpandedMap = () => {
    setIsExpanded(false);
    worldStore.getState().setIsInteracting(false);
  };

  // Optional 'M' shortcut to toggle Full-City Map
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'm' && cameraMode === 'avatar' && hqExpandedPanel === null) {
        e.preventDefault();
        if (isExpanded) closeExpandedMap();
        else openExpandedMap();
      } else if (e.key === 'Escape' && isExpanded) {
        e.preventDefault();
        closeExpandedMap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cameraMode, hqExpandedPanel, isExpanded]);

  // Lightweight 20Hz HUD canvas render loop (zero per-frame React state updates)
  useEffect(() => {
    if (cameraMode !== 'avatar') return;
    let rafId = 0;
    let lastDraw = 0;
    let lastDistReport = 0;

    const drawArrow = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      headingRad: number,
      size: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(headingRad);
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.72, size * 0.8);
      ctx.lineTo(0, size * 0.35);
      ctx.lineTo(-size * 0.72, size * 0.8);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    };

    const drawInterior = (ctx: CanvasRenderingContext2D, w: number, h: number, pose: { x: number; z: number; headingRad: number }) => {
      ctx.fillStyle = '#060a14';
      ctx.fillRect(0, 0, w, h);

      const isSkills = activeInteriorBuilding === 'skills';
      const bounds = isSkills
        ? { minX: -48.5, maxX: -31.5, minZ: -8.5, maxZ: 8.5 }
        : { minX: -8.2, maxX: 8.2, minZ: -1.4, maxZ: 9.2 };

      const spanX = bounds.maxX - bounds.minX;
      const spanZ = bounds.maxZ - bounds.minZ;
      const pad = 18;
      const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
      const offsetX = (w - spanX * scale) / 2;
      const offsetY = (h - spanZ * scale) / 2;

      const toPx = (wx: number, wz: number): [number, number] => [
        offsetX + (wx - bounds.minX) * scale,
        offsetY + (wz - bounds.minZ) * scale,
      ];

      // Floor outline
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(offsetX, offsetY, spanX * scale, spanZ * scale);
      ctx.strokeStyle = isSkills ? 'rgba(16, 185, 129, 0.5)' : 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(offsetX, offsetY, spanX * scale, spanZ * scale);

      if (isSkills) {
        // Central Tech Core
        const [cx, cy] = toPx(-40, 0);
        ctx.beginPath();
        ctx.arc(cx, cy, 1.35 * scale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
        ctx.fill();
        ctx.strokeStyle = '#22d3ee';
        ctx.stroke();

        // 4 Exhibition Zones
        const zones: [number, number, string, string][] = [
          [-44.2, -4.4, 'FE', '#38bdf8'],
          [-44.2, 4.4, 'MB', '#10b981'],
          [-36.8, -4.6, 'BE', '#f59e0b'],
          [-36.8, 4.6, 'AI', '#a78bfa'],
        ];
        zones.forEach(([zx, zz, lbl, col]) => {
          const [px, py] = toPx(zx, zz);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(px, py, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 9px monospace';
          ctx.fillText(lbl, px + 7, py + 3);
        });

        // East Exit
        const [ex, ey] = toPx(-31.8, 0);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(ex - 3, ey - 8, 6, 16);
      } else {
        // HQ Central Circular Platform
        const [cx, cy] = toPx(0, 3.8);
        ctx.beginPath();
        ctx.arc(cx, cy, 2.2 * scale, 0, Math.PI * 2);
        ctx.strokeStyle = '#38bdf8';
        ctx.stroke();

        // HQ Exhibit Points
        const exhibits: [number, number, string][] = [
          [0, -0.35, 'ID'],
          [-5.6, 1.8, 'FS'],
          [-6.0, 3.8, 'EC'],
          [-5.6, 5.8, 'VT'],
          [6.5, 2.4, 'JR'],
          [5.0, 5.7, 'TL'],
        ];
        exhibits.forEach(([ex, ez, lbl]) => {
          const [px, py] = toPx(ex, ez);
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 9px monospace';
          ctx.fillText(lbl, px + 6, py + 3);
        });

        // South Exit
        const [sx, sy] = toPx(0, 8.6);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(sx - 10, sy - 3, 20, 6);
      }

      const [ax, ay] = toPx(pose.x, pose.z);
      drawArrow(ctx, ax, ay, pose.headingRad, 7);
    };

    const drawExterior = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      pose: { x: number; z: number; headingRad: number },
      viewCenterX: number,
      viewCenterZ: number,
      viewSpanMeters: number
    ) => {
      ctx.fillStyle = '#060a14';
      ctx.fillRect(0, 0, w, h);

      if (staticCityCanvas) {
        const halfStatic = STATIC_WORLD_SPAN / 2;
        const srcScale = STATIC_CANVAS_SIZE / STATIC_WORLD_SPAN;
        const srcX = (viewCenterX - viewSpanMeters / 2 + halfStatic) * srcScale;
        const srcY = (viewCenterZ - viewSpanMeters / 2 + halfStatic) * srcScale;
        const srcSize = viewSpanMeters * srcScale;
        ctx.drawImage(staticCityCanvas, srcX, srcY, srcSize, srcSize, 0, 0, w, h);
      }

      const pxScale = w / viewSpanMeters;
      const toCanvas = (wx: number, wz: number): [number, number] => [
        w / 2 + (wx - viewCenterX) * pxScale,
        h / 2 + (wz - viewCenterZ) * pxScale,
      ];

      // Pedestrian A* Route
      const activeRoute = routeCacheRef.current.route;
      if (selectedWaypoint && activeRoute && activeRoute.points.length >= 2) {
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        activeRoute.points.forEach(([rx, rz], idx) => {
          const [cx, cy] = toCanvas(rx, rz);
          if (idx === 0) ctx.moveTo(cx, cy);
          else ctx.lineTo(cx, cy);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Building Markers
      markers.forEach((m) => {
        const [mx, my] = toCanvas(m.center[0], m.center[1]);
        if (mx < -18 || mx > w + 18 || my < -18 || my > h + 18) return;
        const isSel = selectedWaypoint?.id === m.id;
        ctx.beginPath();
        ctx.arc(mx, my, isSel ? 9 : 7, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? m.color : 'rgba(7, 11, 20, 0.92)';
        ctx.fill();
        ctx.strokeStyle = m.color;
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.stroke();

        ctx.fillStyle = isSel ? '#070b14' : '#f8fafc';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(m.shortCode, mx, my + 0.5);
      });

      // Waypoint Portal Target Ring
      if (selectedWaypoint) {
        const [tx, ty] = toCanvas(selectedWaypoint.portal[0], selectedWaypoint.portal[1]);
        ctx.beginPath();
        ctx.arc(tx, ty, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
      }

      // Live Player Directional Arrow
      const [ax, ay] = toCanvas(pose.x, pose.z);
      drawArrow(ctx, ax, ay, pose.headingRad, 7.5);
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < 50) return; // 20 Hz lightweight draw
      lastDraw = now;

      const pose = getLiveAvatarPose();

      // Recalculate pedestrian A* route only when avatar moves > 3.5m from previous origin
      if (selectedWaypoint && hqInteriorPhase === 'outside') {
        const movedSinceRoute = Math.hypot(
          pose.x - routeCacheRef.current.originX,
          pose.z - routeCacheRef.current.originZ
        );
        if (movedSinceRoute > 3.5) {
          const updated = computePedestrianWaypointRoute(
            pose.x,
            pose.z,
            selectedWaypoint.portal[0],
            selectedWaypoint.portal[1]
          );
          routeCacheRef.current = {
            waypointId: selectedWaypoint.id,
            originX: pose.x,
            originZ: pose.z,
            route: updated,
          };
        }
        if (now - lastDistReport > 250) {
          lastDistReport = now;
          const d = Math.round(
            Math.hypot(selectedWaypoint.portal[0] - pose.x, selectedWaypoint.portal[1] - pose.z)
          );
          setDistanceMeters((prev) => (prev !== d ? d : prev));
        }
      }

      if (miniCanvasRef.current) {
        const ctx = miniCanvasRef.current.getContext('2d');
        if (ctx) {
          const w = miniCanvasRef.current.width;
          const h = miniCanvasRef.current.height;
          if (hqInteriorPhase === 'inside') {
            drawInterior(ctx, w, h, pose);
          } else {
            drawExterior(ctx, w, h, pose, pose.x, pose.z, 125);
          }
        }
      }

      if (isExpanded && fullCanvasRef.current) {
        const ctx = fullCanvasRef.current.getContext('2d');
        if (ctx) {
          drawExterior(
            ctx,
            fullCanvasRef.current.width,
            fullCanvasRef.current.height,
            pose,
            mapPan.x,
            mapPan.z,
            240 / mapZoom
          );
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    cameraMode,
    hqInteriorPhase,
    activeInteriorBuilding,
    selectedWaypoint,
    markers,
    staticCityCanvas,
    isExpanded,
    mapZoom,
    mapPan,
  ]);

  if (cameraMode !== 'avatar') return null;

  const handleFullMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = fullCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const span = 240 / mapZoom;
    const pxScale = canvas.width / span;
    const wx = mapPan.x + (cx - canvas.width / 2) / pxScale;
    const wz = mapPan.z + (cy - canvas.height / 2) / pxScale;

    let closest: MinimapBuildingMarker | null = null;
    let bestD = 16;
    markers.forEach((m) => {
      const d = Math.hypot(m.center[0] - wx, m.center[1] - wz);
      if (d < bestD) {
        bestD = d;
        closest = m;
      }
    });
    if (closest) selectWaypoint(closest);
  };

  return (
    <>
      {/* Top-Right Compact GTA-Style Minimap */}
      {!isInteracting && hqExpandedPanel === null && (
        <div
          className="fixed top-3 right-3 sm:top-4 sm:right-4 z-30 flex flex-col items-end gap-1.5 pointer-events-auto select-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="relative rounded-2xl bg-slate-950/90 border border-cyan-400/35 shadow-2xl shadow-black/70 overflow-hidden">
            <canvas
              ref={miniCanvasRef}
              width={200}
              height={200}
              className="w-[138px] h-[138px] sm:w-[196px] sm:h-[196px] block cursor-pointer"
              onClick={openExpandedMap}
              title="Click to Expand Full City Map [M]"
            />

            {/* North / Mode Badge */}
            <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-slate-950/85 border border-white/15 text-[9px] font-mono font-bold text-cyan-300 flex items-center gap-1 pointer-events-none">
              <Compass className="w-2.5 h-2.5" />
              <span>
                {hqInteriorPhase === 'inside'
                  ? activeInteriorBuilding === 'skills'
                    ? 'SKILLS LAB'
                    : 'HQ INTERIOR'
                  : 'N'}
              </span>
            </div>

            {/* Expand Button */}
            {hqInteriorPhase === 'outside' && (
              <button
                onClick={openExpandedMap}
                className="absolute top-2 right-2 p-1 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-zinc-300 hover:text-white cursor-pointer"
                aria-label="Expand City Map"
                title="Expand City Map [M]"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Compact Destination Indicator */}
          {hqInteriorPhase === 'outside' && selectedWaypoint && (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-amber-400/40 shadow-lg text-[11px] font-mono text-slate-100 max-w-[210px]">
              <Navigation className="w-3 h-3 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="truncate font-bold text-white">{selectedWaypoint.label}</div>
                <div className="text-[10px] text-amber-300">Distance: {distanceMeters} m</div>
              </div>
              <button
                onClick={() => selectWaypoint(null)}
                className="p-0.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Clear Destination"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Expandable Full-City Map Modal */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md pointer-events-auto"
          onClick={closeExpandedMap}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-3xl bg-[#070b14]/95 border border-cyan-400/35 p-5 shadow-2xl text-slate-100 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-cyan-400">
                  PORTFOLIO METROPOLIS // INTERACTIVE NAVIGATION MAP
                </div>
                <h3 className="text-lg font-bold text-white">
                  Select a Building to Set Pedestrian Waypoint
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setMapZoom((z) => Math.min(2.2, z + 0.25))}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                  aria-label="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setMapZoom((z) => Math.max(0.65, z - 0.25))}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                  aria-label="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  onClick={closeExpandedMap}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                  aria-label="Close City Map"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              <div className="md:col-span-2 rounded-2xl overflow-hidden border border-white/10 bg-[#060a14]">
                <canvas
                  ref={fullCanvasRef}
                  width={520}
                  height={520}
                  onClick={handleFullMapClick}
                  onMouseDown={(e) => {
                    isDraggingRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
                  }}
                  onMouseMove={(e) => {
                    if (!isDraggingRef.current.active) return;
                    const dx = e.clientX - isDraggingRef.current.lastX;
                    const dy = e.clientY - isDraggingRef.current.lastY;
                    isDraggingRef.current.lastX = e.clientX;
                    isDraggingRef.current.lastY = e.clientY;
                    const scale = 240 / mapZoom / 520;
                    setMapPan((p) => ({
                      x: Math.max(-140, Math.min(140, p.x - dx * scale)),
                      z: Math.max(-140, Math.min(140, p.z - dy * scale)),
                    }));
                  }}
                  onMouseUp={() => {
                    isDraggingRef.current.active = false;
                  }}
                  onMouseLeave={() => {
                    isDraggingRef.current.active = false;
                  }}
                  className="w-full aspect-square block cursor-crosshair"
                />
              </div>

              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                <div className="text-[11px] font-mono uppercase text-zinc-400 font-bold">
                  Portfolio Buildings
                </div>
                {markers.map((m) => {
                  const isSel = selectedWaypoint?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => selectWaypoint(isSel ? null : m)}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-mono transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSel
                          ? 'bg-amber-500/20 border-amber-400 text-white font-bold'
                          : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <span className="truncate">{m.label}</span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0"
                        style={{ backgroundColor: `${m.color}25`, color: m.color }}
                      >
                        {m.shortCode}
                      </span>
                    </button>
                  );
                })}
                {selectedWaypoint && (
                  <button
                    onClick={() => selectWaypoint(null)}
                    className="w-full py-2 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs font-mono cursor-pointer"
                  >
                    Clear Waypoint
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
