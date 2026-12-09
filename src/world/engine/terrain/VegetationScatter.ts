import { getCoastlineRadius, getCoastlineZone } from '../../island/islandCoastline';
import { TerrainHeightfield } from './TerrainHeightfield';
import { TerrainQualityLevel, VegetationInstance } from './TerrainTypes';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministically scatters coastal trees, palms, rocks, and shrubs
 * strictly outside the protected urban city footprint (|x|,|z| > 406m),
 * above water, and below steep cliff thresholds.
 */
export function generateCoastalVegetation(
  heightfield: TerrainHeightfield,
  quality: TerrainQualityLevel,
  seed = 4062026
): VegetationInstance[] {
  const rng = mulberry32(seed + 77);
  const maxAttempts = quality === 'low' ? 220 : quality === 'medium' ? 420 : 680;
  const urbanClearance = heightfield.config.urbanProtectedHalfExtent + 5.0;
  const instances: VegetationInstance[] = [];

  for (let i = 0; i < maxAttempts; i++) {
    const angle = rng() * Math.PI * 2;
    const cosT = Math.cos(angle);
    const sinT = Math.sin(angle);

    const minR = urbanClearance / Math.max(Math.abs(cosT), Math.abs(sinT), 0.001);
    const maxR = getCoastlineRadius(angle) - 4.0;
    if (maxR <= minR + 4.0) continue;

    const r = minR + rng() * (maxR - minR);
    const x = cosT * r;
    const z = sinT * r;

    const sample = heightfield.sample(x, z);
    if (sample.isProtectedUrban) continue;
    if (sample.height < 0.25) continue;
    if (sample.slopeDeg > 32.0) continue;

    const zone = getCoastlineZone(angle);
    let type: VegetationInstance['type'] = 'shrub';
    const roll = rng();

    if (sample.surface === 'rock' || sample.surface === 'cliff' || (zone === 'rocky_headland' && roll < 0.55)) {
      type = 'rock';
    } else if (zone === 'sandy_beach' || sample.surface === 'sand') {
      type = roll < 0.65 ? 'palm' : 'shrub';
    } else if (roll < 0.32) {
      type = 'tree';
    } else if (roll < 0.52) {
      type = 'palm';
    } else if (roll < 0.68) {
      type = 'rock';
    } else {
      type = 'shrub';
    }

    instances.push({
      type,
      x,
      y: sample.height,
      z,
      scale: 0.75 + rng() * 0.65,
      rotationY: rng() * Math.PI * 2,
    });
  }

  return instances;
}
