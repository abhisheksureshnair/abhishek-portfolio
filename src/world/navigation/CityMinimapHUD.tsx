'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Compass,
  Maximize2,
  Minimize2,
  Map as MapIcon,
  X,
  Navigation,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
  LocateFixed,
} from 'lucide-react';
import { useWorldStore, worldStore } from '../stores/worldStore';
import { avatarGameplayState } from '../avatar/avatarGameplayState';
import { getCityRoadNetwork } from '../WorldConfig';
import {
  getCityBlocks,
  getCityIntersections,
  getCityRoadSegments,
  getCityCrosswalks,
} from '../layout/cityLayoutConfig';
import { COASTLINE_VERTICES } from '../island/islandCoastline';
import { getPedestrianGraph } from './pedestrianGraph';
import {
  computeBuildingEntranceRoute,
  computeRemainingRouteDistance,
  distancePointToRoute,
  getMinimapBuildingMarkers,
  type MinimapBuildingMarker,
  type MinimapRouteResult,
} from './minimapNavigation';

const _scratchFwd = new THREE.Vector3();

// Dual cached static layers: high-res street detail ([-170, 170]) & full island ([-480, 480])
const DETAIL_WORLD_SPAN = 340;
const FULL_WORLD_SPAN = 960;
const STATIC_CANVAS_SIZE = 1024;

function buildStaticLayerCanvas(
  worldSpan: number,
  markers: MinimapBuildingMarker[],
  includeDetailedPaths: boolean
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = STATIC_CANVAS_SIZE;
  canvas.height = STATIC_CANVAS_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = worldSpan / 2;
  const scalePx = STATIC_CANVAS_SIZE / worldSpan;
  const toPx = (wx: number, wz: number): [number, number] => [
    (wx + half) * scalePx,
    (wz + half) * scalePx,
  ];

  // Deep ocean / backdrop
  ctx.fillStyle = '#050a14';
  ctx.fillRect(0, 0, STATIC_CANVAS_SIZE, STATIC_CANVAS_SIZE);

  // Island Coastline landmass
  if (COASTLINE_VERTICES.length > 0) {
    ctx.save();
    ctx.beginPath();
    COASTLINE_VERTICES.forEach((v, idx) => {
      const [px, py] = toPx(v.x, v.z);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = '#091120';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = includeDetailedPaths ? 2.0 : 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // City Roads & Intersections (clearly contrasting dark asphalt)
  const roads = getCityRoadSegments();
  ctx.fillStyle = '#182235';
  roads.forEach((r) => {
    if (Math.abs(r.center[0]) > half + 40 || Math.abs(r.center[1]) > half + 40) return;
    const [rx, ry] = toPx(r.bounds.minX, r.bounds.minZ);
    const rw = (r.bounds.maxX - r.bounds.minX) * scalePx;
    const rd = (r.bounds.maxZ - r.bounds.minZ) * scalePx;
    ctx.fillRect(rx, ry, rw, rd);

    if (includeDetailedPaths) {
      // Crisp dashed road centerline
      ctx.save();
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      if (r.orientation === 'north-south') {
        const [cx, cy0] = toPx(r.center[0], r.bounds.minZ + 2);
        const [, cy1] = toPx(r.center[0], r.bounds.maxZ - 2);
        ctx.moveTo(cx, cy0);
        ctx.lineTo(cx, cy1);
      } else {
        const [cx0, cy] = toPx(r.bounds.minX + 2, r.center[1]);
        const [cx1] = toPx(r.bounds.maxX - 2, r.center[1]);
        ctx.moveTo(cx0, cy);
        ctx.lineTo(cx1, cy);
      }
      ctx.stroke();
      ctx.restore();
    }
  });

  const intersections = getCityIntersections();
  ctx.fillStyle = '#1d293f';
  intersections.forEach((inter) => {
    if (Math.abs(inter.center[0]) > half + 40 || Math.abs(inter.center[1]) > half + 40) return;
    const [ix, iy] = toPx(inter.bounds.minX, inter.bounds.minZ);
    const iw = inter.size * scalePx;
    ctx.fillRect(ix, iy, iw, iw);
  });

  // Crosswalk stripes on detail layer
  if (includeDetailedPaths) {
    const crosswalks = getCityCrosswalks();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    crosswalks.forEach((cw) => {
      if (Math.abs(cw.center[0]) > half || Math.abs(cw.center[1]) > half) return;
      cw.stripes.forEach((st) => {
        const [sx, sy] = toPx(st.center[0] - st.size[0] / 2, st.center[1] - st.size[1] / 2);
        ctx.fillRect(sx, sy, st.size[0] * scalePx, st.size[1] * scalePx);
      });
    });
  }

  // City Blocks (sidewalk borders + inner buildable footprints)
  const blocks = getCityBlocks();
  blocks.forEach((b) => {
    if (Math.abs(b.center[0]) > half + 40 || Math.abs(b.center[1]) > half + 40) return;
    const [bx, by] = toPx(b.outerBounds.minX, b.outerBounds.minZ);
    const bw = (b.outerBounds.maxX - b.outerBounds.minX) * scalePx;
    const bd = (b.outerBounds.maxZ - b.outerBounds.minZ) * scalePx;
    ctx.fillStyle = b.isProtectedDistrict ? '#1b2842' : '#10192b';
    ctx.fillRect(bx, by, bw, bd);
    ctx.strokeStyle = b.isProtectedDistrict
      ? 'rgba(56, 189, 248, 0.35)'
      : 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = includeDetailedPaths ? 1.5 : 1;
    ctx.strokeRect(bx, by, bw, bd);

    const [fx, fy] = toPx(b.buildableBounds.minX, b.buildableBounds.minZ);
    const fw = (b.buildableBounds.maxX - b.buildableBounds.minX) * scalePx;
    const fd = (b.buildableBounds.maxZ - b.buildableBounds.minZ) * scalePx;
    ctx.fillStyle = b.isProtectedDistrict ? '#0f172a' : '#142038';
    ctx.fillRect(fx, fy, fw, fd);
  });

  // Walkable Pedestrian Sidewalk & Entrance Paths
  if (includeDetailedPaths) {
    const pedGraph = getPedestrianGraph(getCityRoadNetwork());
    ctx.save();
    pedGraph.edges.forEach((edge) => {
      const n1 = pedGraph.nodes.get(edge.from);
      const n2 = pedGraph.nodes.get(edge.to);
      if (!n1 || !n2) return;
      const [x1, y1] = toPx(n1.x, n1.z);
      const [x2, y2] = toPx(n2.x, n2.z);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      if (edge.isEntrance) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 2.0;
      } else if (edge.isCrosswalk) {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.38)';
        ctx.lineWidth = 1.6;
      } else {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
        ctx.lineWidth = 1.4;
      }
      ctx.stroke();
    });
    ctx.restore();
  }

  // Highlighted Portfolio Building Footprints & Entrance Thresholds
  markers.forEach((m) => {
    const [mx, my] = toPx(m.center[0] - 11.8, m.center[1] - 11.8);
    const sz = 23.6 * scalePx;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(mx, my, sz, sz);
    ctx.strokeStyle = m.color;
    ctx.lineWidth = includeDetailedPaths ? 2.2 : 1.4;
    ctx.strokeRect(mx, my, sz, sz);

    // Small door notch at actual entrance position
    const [ex, ey] = toPx(m.entrance[0], m.entrance[1]);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(ex, ey, includeDetailedPaths ? 3.5 : 2.2, 0, Math.PI * 2);
    ctx.fill();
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

  const x = pos?.x ?? avatarGameplayState.posX ?? 0;
  const z = pos?.z ?? avatarGameplayState.posZ ?? 13.8;
  let headingRad = 0; // 0 = North (-Z) on north-up minimap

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
  const isSceneReady = useWorldStore((s) => s.isSceneReady);
  const isWorldRevealed = useWorldStore((s) => s.isWorldRevealed);

  const markers = useMemo(() => getMinimapBuildingMarkers(), []);
  const staticDetailCanvas = useMemo(
    () => buildStaticLayerCanvas(DETAIL_WORLD_SPAN, markers, true),
    [markers]
  );
  const staticFullCanvas = useMemo(
    () => buildStaticLayerCanvas(FULL_WORLD_SPAN, markers, false),
    [markers]
  );

  const [selectedWaypoint, setSelectedWaypoint] = useState<MinimapBuildingMarker | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [distanceMeters, setDistanceMeters] = useState<number>(0);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth < 640
  );
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [mapZoom, setMapZoom] = useState<number>(1.0);
  const [mapPan, setMapPan] = useState<{ x: number; z: number }>({ x: 0, z: 0 });

  // Refs used inside RAF loop so pan/zoom/collapse never restart the render loop
  const mapZoomRef = useRef<number>(1.0);
  const mapPanRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const isExpandedRef = useRef<boolean>(false);
  const isCollapsedRef = useRef<boolean>(false);
  const smoothTrackRef = useRef<{ initialized: boolean; x: number; z: number }>({
    initialized: false,
    x: 0,
    z: 13.8,
  });

  useEffect(() => {
    mapZoomRef.current = mapZoom;
  }, [mapZoom]);
  useEffect(() => {
    mapPanRef.current = mapPan;
  }, [mapPan]);
  useEffect(() => {
    isExpandedRef.current = isExpanded;
  }, [isExpanded]);
  useEffect(() => {
    isCollapsedRef.current = isCollapsed;
  }, [isCollapsed]);

  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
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

  const selectWaypoint = useCallback((marker: MinimapBuildingMarker | null) => {
    setSelectedWaypoint(marker);
    if (!marker) {
      routeCacheRef.current = { waypointId: null, originX: 0, originZ: 0, route: null };
      setDistanceMeters(0);
      setRouteError(null);
      worldStore.getState().setActiveNavigation(null, [], null);
      return;
    }

    const pose = getLiveAvatarPose();
    const route = computeBuildingEntranceRoute(pose.x, pose.z, marker.id);
    routeCacheRef.current = {
      waypointId: marker.id,
      originX: pose.x,
      originZ: pose.z,
      route,
    };

    if (!route.valid) {
      setRouteError(route.error || 'No valid pedestrian route');
      setDistanceMeters(0);
      worldStore.getState().setActiveNavigation(marker.id, [], route.error || 'Route unavailable');
    } else {
      setRouteError(null);
      setDistanceMeters(Math.round(route.distanceMeters));
      worldStore.getState().setActiveNavigation(marker.id, route.points, null);
    }
  }, []);

  const openExpandedMap = useCallback(() => {
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    worldStore.getState().setIsInteracting(true);
    setMapPan({ x: 0, z: 0 });
    setMapZoom(1.0);
    setIsExpanded(true);
  }, []);

  const closeExpandedMap = useCallback(() => {
    setIsExpanded(false);
    worldStore.getState().setIsInteracting(false);
  }, []);

  // Keyboard 'M' shortcut to toggle Full-City Map & Escape to close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'm' && cameraMode === 'avatar' && hqExpandedPanel === null) {
        e.preventDefault();
        if (isExpandedRef.current) closeExpandedMap();
        else openExpandedMap();
      } else if (e.key === 'Escape' && isExpandedRef.current) {
        e.preventDefault();
        closeExpandedMap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cameraMode, hqExpandedPanel, openExpandedMap, closeExpandedMap]);

  // Lightweight 20Hz HUD canvas render loop (cached static layer + small constant-size icons)
  useEffect(() => {
    if (cameraMode !== 'avatar') return;
    let rafId = 0;
    let lastDraw = 0;
    let lastDistReport = 0;

    const drawArrow = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      headingRad: number
    ) => {
      // Constant 14px tall directional arrow (within 12-16px spec)
      const tip = 7.0;
      const wing = 5.2;
      const tail = 3.2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(headingRad);
      ctx.beginPath();
      ctx.moveTo(0, -tip);
      ctx.lineTo(wing, tip * 0.85);
      ctx.lineTo(0, tail);
      ctx.lineTo(-wing, tip * 0.85);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    };

    const drawInterior = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      pose: { x: number; z: number; headingRad: number }
    ) => {
      ctx.fillStyle = '#050a14';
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

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(offsetX, offsetY, spanX * scale, spanZ * scale);
      ctx.strokeStyle = isSkills ? 'rgba(16, 185, 129, 0.5)' : 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(offsetX, offsetY, spanX * scale, spanZ * scale);

      if (isSkills) {
        const [cx, cy] = toPx(-40, 0);
        ctx.beginPath();
        ctx.arc(cx, cy, 1.35 * scale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
        ctx.fill();
        ctx.strokeStyle = '#22d3ee';
        ctx.stroke();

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
          ctx.arc(px, py, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 8px monospace';
          ctx.fillText(lbl, px + 6, py + 3);
        });

        const [ex, ey] = toPx(-31.8, 0);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(ex - 2.5, ey - 7, 5, 14);
      } else {
        const [cx, cy] = toPx(0, 3.8);
        ctx.beginPath();
        ctx.arc(cx, cy, 2.2 * scale, 0, Math.PI * 2);
        ctx.strokeStyle = '#38bdf8';
        ctx.stroke();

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
          ctx.arc(px, py, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 8px monospace';
          ctx.fillText(lbl, px + 5, py + 3);
        });

        const [sx, sy] = toPx(0, 8.6);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(sx - 8, sy - 2.5, 16, 5);
      }

      const [ax, ay] = toPx(pose.x, pose.z);
      drawArrow(ctx, ax, ay, pose.headingRad);
    };

    const drawExterior = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      pose: { x: number; z: number; headingRad: number },
      viewCenterX: number,
      viewCenterZ: number,
      viewSpanMeters: number,
      isFullMap: boolean
    ) => {
      ctx.fillStyle = '#050a14';
      ctx.fillRect(0, 0, w, h);

      // Pick appropriate pre-rendered static layer for crispness at current zoom
      const useDetailLayer = viewSpanMeters <= DETAIL_WORLD_SPAN && staticDetailCanvas;
      const staticCanvas = useDetailLayer ? staticDetailCanvas : staticFullCanvas;
      const staticSpan = useDetailLayer ? DETAIL_WORLD_SPAN : FULL_WORLD_SPAN;

      if (staticCanvas) {
        const halfStatic = staticSpan / 2;
        const srcScale = STATIC_CANVAS_SIZE / staticSpan;
        const srcX = (viewCenterX - viewSpanMeters / 2 + halfStatic) * srcScale;
        const srcY = (viewCenterZ - viewSpanMeters / 2 + halfStatic) * srcScale;
        const srcSize = viewSpanMeters * srcScale;

        // Safely clip source rectangle to static canvas bounds
        const sx = Math.max(0, srcX);
        const sy = Math.max(0, srcY);
        const ex = Math.min(STATIC_CANVAS_SIZE, srcX + srcSize);
        const ey = Math.min(STATIC_CANVAS_SIZE, srcY + srcSize);
        if (ex > sx && ey > sy) {
          const dx = ((sx - srcX) / srcSize) * w;
          const dy = ((sy - srcY) / srcSize) * h;
          const dw = ((ex - sx) / srcSize) * w;
          const dh = ((ey - sy) / srcSize) * h;
          ctx.drawImage(staticCanvas, sx, sy, ex - sx, ey - sy, dx, dy, dw, dh);
        }
      }

      const pxScale = w / viewSpanMeters;
      const toCanvas = (wx: number, wz: number): [number, number] => [
        w / 2 + (wx - viewCenterX) * pxScale,
        h / 2 + (wz - viewCenterZ) * pxScale,
      ];

      // Active Pedestrian A* Route (thin highlighted line to actual entrance)
      const activeRoute = routeCacheRef.current.route;
      if (selectedWaypoint && activeRoute?.valid && activeRoute.points.length >= 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.92)';
        ctx.lineWidth = isFullMap ? 2.6 : 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        activeRoute.points.forEach(([rx, rz], idx) => {
          const [cx, cy] = toCanvas(rx, rz);
          if (idx === 0) ctx.moveTo(cx, cy);
          else ctx.lineTo(cx, cy);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Small, constant-size Building Markers (10-12px diameter, independent of zoom)
      markers.forEach((m) => {
        const [mx, my] = toCanvas(m.center[0], m.center[1]);
        if (mx < -16 || mx > w + 16 || my < -16 || my > h + 16) return;
        const isSel = selectedWaypoint?.id === m.id;
        const radius = isFullMap ? (isSel ? 7.5 : 6.0) : isSel ? 6.0 : 5.0; // 10-12px normal, 12-15px selected

        ctx.beginPath();
        ctx.arc(mx, my, radius, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? m.color : 'rgba(6, 11, 22, 0.92)';
        ctx.fill();
        ctx.strokeStyle = m.color;
        ctx.lineWidth = isSel ? 2.0 : 1.4;
        ctx.stroke();

        ctx.fillStyle = isSel ? '#050a14' : '#f1f5f9';
        ctx.font = isFullMap ? 'bold 7.5px monospace' : 'bold 6.5px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(m.shortCode, mx, my + 0.4);
      });

      // Selected Destination Entrance Beacon (14-18px ring at the actual door approach)
      if (selectedWaypoint) {
        const [tx, ty] = toCanvas(selectedWaypoint.approach[0], selectedWaypoint.approach[1]);
        ctx.save();
        ctx.beginPath();
        ctx.arc(tx, ty, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(tx, ty, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        ctx.restore();
      }

      // Live Player Directional Arrow (14px constant size)
      const [ax, ay] = toCanvas(pose.x, pose.z);
      drawArrow(ctx, ax, ay, pose.headingRad);
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < 50) return; // 20Hz lightweight update
      const dtSec = lastDraw === 0 ? 0.05 : Math.min(0.2, (now - lastDraw) / 1000);
      lastDraw = now;

      const pose = getLiveAvatarPose();

      // Smooth player tracking without jitter (snap on first mount or teleport)
      if (!smoothTrackRef.current.initialized) {
        smoothTrackRef.current = { initialized: true, x: pose.x, z: pose.z };
      } else {
        const jump = Math.hypot(pose.x - smoothTrackRef.current.x, pose.z - smoothTrackRef.current.z);
        if (jump > 8.0) {
          smoothTrackRef.current.x = pose.x;
          smoothTrackRef.current.z = pose.z;
        } else {
          const alpha = 1.0 - Math.exp(-14.0 * dtSec);
          smoothTrackRef.current.x += (pose.x - smoothTrackRef.current.x) * alpha;
          smoothTrackRef.current.z += (pose.z - smoothTrackRef.current.z) * alpha;
        }
      }

      // Event-driven route recalculation: only when deviating >3.2m off route or route invalid
      if (selectedWaypoint && hqInteriorPhase === 'outside') {
        const curRoute = routeCacheRef.current.route;
        const offRoute =
          !curRoute ||
          !curRoute.valid ||
          distancePointToRoute(pose.x, pose.z, curRoute.points) > 3.2;

        if (offRoute) {
          const updated = computeBuildingEntranceRoute(pose.x, pose.z, selectedWaypoint.id);
          routeCacheRef.current = {
            waypointId: selectedWaypoint.id,
            originX: pose.x,
            originZ: pose.z,
            route: updated,
          };
          if (updated.valid) {
            setRouteError(null);
            worldStore.getState().setActiveNavigation(selectedWaypoint.id, updated.points, null);
          } else {
            setRouteError(updated.error || 'No walkable route found');
            worldStore
              .getState()
              .setActiveNavigation(selectedWaypoint.id, [], updated.error || 'Route unavailable');
          }
        }

        if (now - lastDistReport > 250) {
          lastDistReport = now;
          const activePts = routeCacheRef.current.route?.points;
          const rem =
            activePts && activePts.length >= 2
              ? Math.round(computeRemainingRouteDistance(pose.x, pose.z, activePts))
              : Math.round(
                  Math.hypot(
                    selectedWaypoint.approach[0] - pose.x,
                    selectedWaypoint.approach[1] - pose.z
                  )
                );
          setDistanceMeters((prev) => (prev !== rem ? rem : prev));
        }
      }

      if (!isCollapsedRef.current && miniCanvasRef.current) {
        const ctx = miniCanvasRef.current.getContext('2d');
        if (ctx) {
          const w = miniCanvasRef.current.width;
          const h = miniCanvasRef.current.height;
          if (hqInteriorPhase === 'inside') {
            drawInterior(ctx, w, h, pose);
          } else {
            drawExterior(
              ctx,
              w,
              h,
              pose,
              smoothTrackRef.current.x,
              smoothTrackRef.current.z,
              115,
              false
            );
          }
        }
      }

      if (isExpandedRef.current && fullCanvasRef.current) {
        const ctx = fullCanvasRef.current.getContext('2d');
        if (ctx) {
          const pan = mapPanRef.current;
          const zoom = mapZoomRef.current;
          drawExterior(
            ctx,
            fullCanvasRef.current.width,
            fullCanvasRef.current.height,
            pose,
            pan.x,
            pan.z,
            260 / zoom,
            true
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
    staticDetailCanvas,
    staticFullCanvas,
  ]);

  if (cameraMode !== 'avatar') return null;

  const handleFullMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current.moved) return;
    const canvas = fullCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const span = 260 / mapZoom;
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

  const handleFullMapWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    setMapZoom((z) => Math.max(0.55, Math.min(2.6, Number((z + delta).toFixed(2)))));
  };

  return (
    <>
      {/* Top-Right Compact GTA-Style Minimap */}
      {!isInteracting && hqExpandedPanel === null && isSceneReady && isWorldRevealed && (
        <div
          className="fixed top-14 right-3 sm:top-4 sm:right-4 z-30 flex flex-col items-end gap-1.5 pointer-events-auto select-none"
          onClick={(e) => e.stopPropagation()}
        >
          {isCollapsed ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/90 backdrop-blur-md border border-cyan-400/35 shadow-xl text-[11px] font-mono text-cyan-300">
              <Compass className="w-3.5 h-3.5" />
              <span className="font-bold">RADAR</span>
              {selectedWaypoint && (
                <span className="text-amber-300 font-bold">• {distanceMeters}m</span>
              )}
              <button
                onClick={openExpandedMap}
                className="p-1 rounded hover:bg-white/10 text-zinc-300 hover:text-white cursor-pointer"
                aria-label="Open Full Map"
                title="Open Full Map [M]"
              >
                <MapIcon className="w-3 h-3" />
              </button>
              <button
                onClick={() => setIsCollapsed(false)}
                className="p-1 rounded hover:bg-white/10 text-zinc-300 hover:text-white cursor-pointer"
                aria-label="Restore Minimap"
                title="Restore Minimap"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="relative rounded-2xl bg-slate-950/88 backdrop-blur-md border border-cyan-400/35 shadow-2xl shadow-black/75 overflow-hidden">
              <canvas
                ref={miniCanvasRef}
                width={216}
                height={216}
                className="w-[132px] h-[132px] sm:w-[216px] sm:h-[216px] block cursor-pointer"
                onClick={openExpandedMap}
                title="Click to Expand Full City Map [M]"
              />

              {/* Compact North / Mode Badge */}
              <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-slate-950/85 border border-white/15 text-[9px] font-mono font-bold text-cyan-300 flex items-center gap-1 pointer-events-none">
                <Compass className="w-2.5 h-2.5" />
                <span>
                  {hqInteriorPhase === 'inside'
                    ? activeInteriorBuilding === 'skills'
                      ? 'SKILLS'
                      : 'HQ'
                    : 'N'}
                </span>
              </div>

              {/* Compact Top-Right Controls: Collapse & Expand */}
              <div className="absolute top-2 right-2 flex items-center gap-1">
                <button
                  onClick={() => setIsCollapsed(true)}
                  className="p-1 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-zinc-300 hover:text-white cursor-pointer"
                  aria-label="Collapse Minimap"
                  title="Collapse Minimap"
                >
                  <Minimize2 className="w-3 h-3" />
                </button>
                {hqInteriorPhase === 'outside' && (
                  <button
                    onClick={openExpandedMap}
                    className="p-1 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-zinc-300 hover:text-white cursor-pointer"
                    aria-label="Expand City Map"
                    title="Expand City Map [M]"
                  >
                    <Maximize2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Compact Destination & Route Status Bar */}
          {hqInteriorPhase === 'outside' && selectedWaypoint && (
            <div
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/90 backdrop-blur-md border shadow-lg text-[11px] font-mono text-slate-100 w-[156px] sm:w-[216px] ${
                routeError ? 'border-rose-400/50' : 'border-amber-400/40'
              }`}
            >
              {routeError ? (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              ) : (
                <Navigation className="w-3 h-3 text-amber-400 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold text-white text-[10px]">
                  {selectedWaypoint.label}
                </div>
                <div className={`text-[10px] truncate ${routeError ? 'text-rose-300' : 'text-amber-300'}`}>
                  {routeError ? 'Route unavailable' : `${distanceMeters} m to entrance`}
                </div>
              </div>
              <button
                onClick={() => selectWaypoint(null)}
                className="p-0.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer shrink-0"
                aria-label="Clear Destination"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Expandable Full-City Map Modal [M] */}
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
                  Select a Building to Route to its Entrance
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    const pose = getLiveAvatarPose();
                    setMapPan({ x: pose.x, z: pose.z });
                  }}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                  aria-label="Center on Player"
                  title="Center on Player"
                >
                  <LocateFixed className="w-4 h-4 text-cyan-300" />
                </button>
                <button
                  onClick={() => setMapZoom((z) => Math.min(2.6, Number((z + 0.25).toFixed(2))))}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                  aria-label="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setMapZoom((z) => Math.max(0.55, Number((z - 0.25).toFixed(2))))}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                  aria-label="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  onClick={closeExpandedMap}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                  aria-label="Close City Map"
                  title="Close [M / Esc]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {routeError && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs font-mono flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{routeError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              <div className="md:col-span-2 rounded-2xl overflow-hidden border border-white/10 bg-[#050a14]">
                <canvas
                  ref={fullCanvasRef}
                  width={540}
                  height={540}
                  onClick={handleFullMapClick}
                  onWheel={handleFullMapWheel}
                  onMouseDown={(e) => {
                    dragStateRef.current = {
                      active: true,
                      moved: false,
                      startX: e.clientX,
                      startY: e.clientY,
                      lastX: e.clientX,
                      lastY: e.clientY,
                    };
                  }}
                  onMouseMove={(e) => {
                    if (!dragStateRef.current.active) return;
                    const dx = e.clientX - dragStateRef.current.lastX;
                    const dy = e.clientY - dragStateRef.current.lastY;
                    if (
                      Math.hypot(
                        e.clientX - dragStateRef.current.startX,
                        e.clientY - dragStateRef.current.startY
                      ) > 5
                    ) {
                      dragStateRef.current.moved = true;
                    }
                    dragStateRef.current.lastX = e.clientX;
                    dragStateRef.current.lastY = e.clientY;
                    const scale = 260 / mapZoom / 540;
                    setMapPan((p) => ({
                      x: Math.max(-220, Math.min(220, p.x - dx * scale)),
                      z: Math.max(-220, Math.min(220, p.z - dy * scale)),
                    }));
                  }}
                  onMouseUp={() => {
                    dragStateRef.current.active = false;
                  }}
                  onMouseLeave={() => {
                    dragStateRef.current.active = false;
                  }}
                  className="w-full aspect-square block cursor-grab active:cursor-grabbing"
                />
              </div>

              <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
                <div className="flex items-center justify-between text-[11px] font-mono uppercase text-zinc-400 font-bold">
                  <span>Portfolio Districts</span>
                  {selectedWaypoint && !routeError && (
                    <span className="text-amber-300">{distanceMeters}m</span>
                  )}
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
