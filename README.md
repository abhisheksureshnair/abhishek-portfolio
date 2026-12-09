# Abhishek S Nair — Interactive 3D Developer Universe

**Software Developer** · Web · Mobile · AI Applications · Systems

[![Next.js](https://img.shields.io/badge/Next.js-16.3.4-black?logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19.2.8-61DAFB?logo=react)](https://react.dev)
[![Three.js](https://img.shields.io/badge/Three.js-0.182.0-black?logo=three.js)](https://threejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-4-38BDF8?logo=tailwindcss)](https://tailwindcss.com)

---

## Portfolio Experiences

1. **Classic Portfolio (`/`)**: Fast, accessible, WebGL-free portfolio showcasing experience, skills, projects, and resume/contact links.
2. **Story View (`/story` / `/experience`)**: Scrollytelling career journey without WebGL initialization overhead.
3. **3D Open World (`/world`)**: Interactive coastal metropolis built with React Three Fiber, Three.js, Jolt Physics WASM, and Recast Navigation WASM.
4. **GitHub Code Nexus (`/github-universe`)**: Animated developer profile explorer backed by `/api/github`.

---

## Engine Architecture

```mermaid
flowchart TD
  App["Next.js 16.3.4 App Router"] --> Classic["Classic Portfolio (/) & Story (/story) — No WebGL"]
  App --> World["3D World (/world) — React Three Fiber + Three.js 0.182.0"]
  World --> Core["WorldEngine & WorldEngineProvider (Lifecycle & 8 Hz Streaming)"]
  Core --> Streaming["ChunkManager & StreamingScheduler (100x 80m Chunks, 24m Hysteresis)"]
  Core --> Spatial["WorldSpatialGrid (O(1) Cell Lookups) & LODManager"]
  Core --> Physics["JoltPhysicsEngine (jolt-physics/wasm-compat 1.1.2, 60 Hz CharacterVirtual)"]
  Core --> Nav["RecastNavigationEngine (0.44.0, 2,439-poly NavMesh, 6 Crowd Agents)"]
  Core --> Char["CharacterAnimation (Three.js AnimationMixer + FSM)"]
  Core --> Assets["AssetCache, PBR MaterialRegistry & InstancedBoxBatch"]
  Core --> Terrain["FastNoiseLite 1.1.1 Coastal Terrain + Gerstner Ocean + 462 Veg"]
  Core --> VFX["Three.js Pooled Particle Renderer (750 max) + Optional Effekseer Adapter"]
```

### Subsystem Classification
- **Active Engine Subsystems**:
  - **Physics**: `jolt-physics` `1.1.2` (`wasm-compat`, single-threaded) driving `CharacterVirtual` player collision, raycast camera obstruction, 93 base static colliders, and chunk-streamed Zone A colliders.
  - **Navigation**: `@recast-navigation/core` + `@recast-navigation/generators` `0.44.0` (`2,439` polygons across exterior `[-145m, +145m]`, HQ interior, and Skills Tower interior) + `152`-lane directed vehicle graph (`30/30` validated routes).
  - **Character & Animation**: `Three.js` `AnimationMixer` + deterministic `AnimationStateMachine` (`Idle`, `Walk`, `Run`, velocity-scaled `Sprint`, airborne/landing fallbacks).
  - **Assets & Rendering**: Shared `AssetCache`, `14+` PBR materials (`MaterialRegistry`), `Meshoptimizer` `1.3.0` decoder, and `InstancedBoxBatch`/`InstancedCylinderBatch` facade batching.
  - **Terrain & VFX**: `fastnoise-lite` `1.1.1` coastal terrain (`4` chunks), Gerstner ocean shader, `462` instanced coastal vegetation items, and `Three.js` pooled particle system (`max 750` particles).
- **Optional / Dev-Only Integrations**:
  - `EffekseerForWebGL 1.70e` adapter (`EffekseerEngine.ts`) — runtime binaries/effects are not bundled; VFX runs on the verified `three-points` pooled renderer.
  - `@el4cteo/fast-anything` — global dev-only profiler (never bundled into browser code).
- **Architectural References Only (Not Installed)**:
  - Godot, Terrain3D, and Voxel Tools are architectural references only and are not runtime dependencies.

---

## World Configuration & Playable Coverage

- **Total Visual City**: `361` blocks (`375` buildings) across `[-395m, +395m]` partitioned into `100` (`10×10`) `80m×80m` chunks.
- **Verified Playable Region**: `49` urban blocks (`[-145m, +145m]`, central `9` landmarks + `40` surrounding Zone A blocks), bounded by Jolt perimeter walls at `±145.4m`.
- **Visual Scenery Only**: Outer Zone B and coastal beaches outside `±145m` are visual scenery and remain outside playable bounds.
- **Walkable Interiors**: Developer HQ and Skills & Technology Tower; other landmarks open interactive portfolio overlays.

---

## Controls & Quality Presets

- **Movement**: `W/A/S/D` or Arrow keys to walk, `Shift` to sprint, `E` to interact/enter landmarks, `R` to reset camera, `Esc` to release pointer lock.
- **Mobile**: On-screen virtual controls and touch gestures.
- **Quality Presets**: `Auto`, `Low`, `Medium`, `High` (scales DPR, shadows, ocean/vegetation density, animation cadence, and VFX particle budget without altering Jolt physics or Recast navigation correctness).

---

## Commands

```bash
# Install dependencies
npm install

# Development server
npm run dev

# TypeScript & ESLint checks
npx tsc --noEmit
npm run lint

# Production build (webpack mode)
npm run build

# Start production server
npm run start
```

### Benchmark Reproduction
1. Run `npm run build` and `npx next start -p 3005`.
2. Launch hardware-accelerated Chrome with `--enable-webgl --ignore-gpu-blocklist` at `1280×720` (`high` quality) and measure `/`, `/story`, `/experience`, and `/world` via Chrome DevTools / CDP.

---

## Asset Licensing & Known Limitations

- **Active Character Model (`Soldier.glb`)**: Meshopt/WebP-optimized from Three.js examples (`derived from Adobe Mixamo Vanguard`). **Commercial redistribution clearance is unresolved**; replace with a verified CC0 or custom-rigged GLB before commercial redistribution.
- **Known Limitations**:
  - `49` of `361` city blocks are physically explorable; outer Zone B and coastline are visual-only.
  - Mobile HUD elements can crowd narrow viewports (`390px` width) when optional diagnostics are toggled open.
  - `npm audit` could not reach the npm advisory endpoint in this offline/sandboxed environment (`403 Forbidden`).

---

## Deployment

Compatible with Vercel and Node.js production hosting using `next build --webpack`. No `SharedArrayBuffer` or `COOP`/`COEP` headers are required because Jolt and Recast run single-threaded `wasm-compat` builds.
