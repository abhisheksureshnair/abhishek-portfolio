import React, { useMemo } from 'react';
import * as THREE from 'three';

interface StreetDirectoryBoardProps {
  title: string;
  subtitle: string;
  department?: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  accentColor?: string;
}

// Memory-cached canvas texture for crisp offline street directory boards
const directoryTextureCache = new Map<string, THREE.CanvasTexture>();

function getDirectoryTexture(
  title: string,
  subtitle: string,
  department: string,
  accentColor: string
): THREE.CanvasTexture {
  const cacheKey = `${title}|${subtitle}|${department}|${accentColor}`;
  if (directoryTextureCache.has(cacheKey)) {
    return directoryTextureCache.get(cacheKey)!;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // 1. Dark executive brushed titanium panel background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 768);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(0.5, '#1e293b');
    bgGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 768);

    // 2. Outer beveled chamfer border
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 752);

    // Subtle inner glowing border
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, 480, 736);

    // 3. Top Accent Header Banner
    ctx.fillStyle = accentColor;
    ctx.fillRect(20, 20, 472, 10);

    // Top District Badge
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('METROPOLITAN PORTFOLIO DISTRICT', 256, 70);

    // Divider Line
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 95);
    ctx.lineTo(472, 95);
    ctx.stroke();

    // 4. Building Icon / Glyph Frame
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(206, 125, 100, 100, 16);
    ctx.fill();
    ctx.stroke();

    // Stylized Building Landmark Emblem
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(230, 165, 52, 45);
    ctx.fillStyle = accentColor;
    ctx.fillRect(242, 145, 28, 20);
    // Windows on emblem
    ctx.fillStyle = '#090d16';
    ctx.fillRect(236, 175, 10, 10);
    ctx.fillRect(252, 175, 10, 10);
    ctx.fillRect(268, 175, 10, 10);
    ctx.fillRect(236, 192, 10, 10);
    ctx.fillRect(252, 192, 10, 10);
    ctx.fillRect(268, 192, 10, 10);

    // 5. Primary Landmark Title
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 12;
    ctx.fillText(title, 256, 285);
    ctx.shadowBlur = 0;

    // 6. Subtitle / Discipline
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, 256, 335);

    // 7. Department / Function Tag
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(department, 256, 375);

    // Divider
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(50, 410);
    ctx.lineTo(462, 410);
    ctx.stroke();

    // 8. Public Access & Directory Points
    const directoryItems = [
      '• Level 1: Public Reception & Atrium',
      '• Level 2: Engineering & Development Suites',
      '• Level 3: Architecture & Systems Research',
      '• Executive Sky Terrace & Observation Deck',
    ];

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '19px system-ui, -apple-system, sans-serif';
    directoryItems.forEach((item, idx) => {
      ctx.fillText(item, 60, 460 + idx * 42);
    });

    // 9. Bottom Footer: Pedestrian Wayfinding Badge
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(50, 650);
    ctx.lineTo(462, 650);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
    ctx.fillText('PEDESTRIAN WAYFINDING • ACCESSIBLE ENTRANCE', 256, 685);

    ctx.fillStyle = accentColor;
    ctx.font = '14px monospace';
    ctx.fillText('PORTFOLIO DOWNTOWN DISTRICT // GPS VERIFIED', 256, 715);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipMapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  directoryTextureCache.set(cacheKey, texture);
  return texture;
}

// Shared static geometries & materials across all directory boards
const _dirPlinthGeo = new THREE.BoxGeometry(0.92, 0.12, 0.36);
const _dirFlangeGeo = new THREE.BoxGeometry(0.84, 0.015, 0.28);
const _dirPostGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.25, 16);
const _dirHousingGeo = new THREE.BoxGeometry(0.76, 1.05, 0.08);
const _dirFaceGeo = new THREE.PlaneGeometry(0.70, 0.98);
const _dirHoodGeo = new THREE.BoxGeometry(0.78, 0.04, 0.12);
const _dirLedGeo = new THREE.BoxGeometry(0.68, 0.01, 0.02);

const _sharedDirDarkMetalMat = new THREE.MeshStandardMaterial({
  color: '#0f172a',
  roughness: 0.35,
  metalness: 0.85,
});
const _sharedDirGraniteMat = new THREE.MeshStandardMaterial({
  color: '#1e293b',
  roughness: 0.8,
  metalness: 0.15,
});
const _sharedDirStainlessMat = new THREE.MeshStandardMaterial({
  color: '#94a3b8',
  roughness: 0.25,
  metalness: 0.9,
});
const _sharedDirAcrylicMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.12,
  metalness: 0.1,
  transparent: true,
  opacity: 0.22,
});
const _luminaireMatCache = new Map<string, THREE.MeshStandardMaterial>();
function getLuminaireMat(accentColor: string): THREE.MeshStandardMaterial {
  let mat = _luminaireMatCache.get(accentColor);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: accentColor,
      emissiveIntensity: 1.5,
    });
    _luminaireMatCache.set(accentColor, mat);
  }
  return mat;
}

/**
 * Phase 2.2.1 — Reusable Street-Level Building Directory Board
 * Standing physical pedestal pylon placed on the sidewalk near building entrances.
 * Clean modern American urban design with zero network overhead.
 */
export const StreetDirectoryBoard: React.FC<StreetDirectoryBoardProps> = ({
  title,
  subtitle,
  department = 'PORTFOLIO RESEARCH FACILITY',
  position,
  rotation = [0, 0, 0],
  accentColor = '#38bdf8',
}) => {
  const texture = useMemo(
    () => getDirectoryTexture(title, subtitle, department, accentColor),
    [title, subtitle, department, accentColor]
  );

  const materials = useMemo(() => {
    return {
      darkAnodizedMetal: _sharedDirDarkMetalMat,
      granitePlinth: _sharedDirGraniteMat,
      stainlessPosts: _sharedDirStainlessMat,
      signFace: new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.4,
        metalness: 0.2,
      }),
      acrylicCover: _sharedDirAcrylicMat,
      topLuminaire: getLuminaireMat(accentColor),
    };
  }, [texture, accentColor]);

  return (
    <group position={position} rotation={rotation}>
      {/* 1. Base Granite Plinth (rests on sidewalk at ground level) */}
      <mesh position={[0, 0.06, 0]} geometry={_dirPlinthGeo} material={materials.granitePlinth} receiveShadow />

      {/* Stainless Base Flange Plate */}
      <mesh position={[0, 0.125, 0]} geometry={_dirFlangeGeo} material={materials.stainlessPosts} />

      {/* 2. Twin Structural Vertical Stanchions */}
      <mesh position={[-0.36, 0.75, 0]} geometry={_dirPostGeo} material={materials.stainlessPosts} />
      <mesh position={[0.36, 0.75, 0]} geometry={_dirPostGeo} material={materials.stainlessPosts} />

      {/* 3. Main Directory Tablet Frame (Oriented at comfortable reading angle) */}
      <group position={[0, 1.05, 0]}>
        {/* Dark Metal Enclosure Shell */}
        <mesh position={[0, 0, 0]} geometry={_dirHousingGeo} material={materials.darkAnodizedMetal} receiveShadow />

        {/* Front Information Display Face */}
        <mesh position={[0, 0, 0.042]} geometry={_dirFaceGeo} material={materials.signFace} />

        {/* Clear Protective Acrylic Glass Face */}
        <mesh position={[0, 0, 0.046]} geometry={_dirFaceGeo} material={materials.acrylicCover} />

        {/* Top Hood Overhead LED Luminaire Trough */}
        <mesh position={[0, 0.54, 0.04]} geometry={_dirHoodGeo} material={materials.darkAnodizedMetal} />
        {/* Downward LED Emitter Strip */}
        <mesh position={[0, 0.518, 0.06]} geometry={_dirLedGeo} material={materials.topLuminaire} />
      </group>
    </group>
  );
};
