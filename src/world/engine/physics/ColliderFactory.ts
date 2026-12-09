import type JoltNS from 'jolt-physics';
import { COLLISION_LAYERS } from './CollisionLayers';
import { ColliderShapeDescriptor, PhysicsBodyDescriptor } from './PhysicsTypes';
import { getCityRoadNetwork } from '../../WorldConfig';
import { getDistrictFreeRoamNavigator } from '../../avatar/districtFreeRoamNavigator';
import { EXPANDED_PLAYABLE_BOUNDS } from '../core/EngineConfig';

/**
 * Creates a Jolt Shape from a ColliderShapeDescriptor and immediately destroys
 * the temporary ShapeSettings object to avoid WASM heap leaks.
 */
export function createJoltShape(Jolt: typeof JoltNS, desc: ColliderShapeDescriptor): JoltNS.Shape {
  if (desc.type === 'box') {
    const [hx, hy, hz] = desc.halfExtents ?? [0.5, 0.5, 0.5];
    const halfExt = new Jolt.Vec3(hx, hy, hz);
    const settings = new Jolt.BoxShapeSettings(halfExt, 0.02);
    const result = settings.Create();
    const shape = result.Get();
    Jolt.destroy(settings);
    Jolt.destroy(halfExt);
    return shape;
  }

  if (desc.type === 'cylinder') {
    const halfH = desc.halfHeight ?? 1.0;
    const radius = desc.radius ?? 0.5;
    const settings = new Jolt.CylinderShapeSettings(halfH, radius, 0.02);
    const result = settings.Create();
    const shape = result.Get();
    Jolt.destroy(settings);
    return shape;
  }

  if (desc.type === 'capsule') {
    const halfH = desc.halfHeight ?? 0.525;
    const radius = desc.radius ?? 0.35;
    const settings = new Jolt.CapsuleShapeSettings(halfH, radius);
    const result = settings.Create();
    const shape = result.Get();
    Jolt.destroy(settings);
    return shape;
  }

  const radius = desc.radius ?? 0.5;
  const settings = new Jolt.SphereShapeSettings(radius);
  const result = settings.Create();
  const shape = result.Get();
  Jolt.destroy(settings);
  return shape;
}

/**
 * Generates optimized primitive collision descriptors (boxes & cylinders)
 * for ground, sidewalks, district boundaries, building exteriors, and interiors.
 */
export function buildWorldCollisionDescriptors(): PhysicsBodyDescriptor[] {
  const network = getCityRoadNetwork();
  const nav = getDistrictFreeRoamNavigator(network);
  const descriptors: PhysicsBodyDescriptor[] = [];

  // 1. Continuous Ground & Sidewalk Base Slab (top surface at y = 0.22m, matching avatar ground)
  // Using a single thick static box covers roads, sidewalks, and coastal district terrain cleanly.
  descriptors.push({
    id: 'world-ground-slab',
    name: 'District Ground & Road Base',
    zone: 'ground',
    layer: COLLISION_LAYERS.STATIC_GROUND,
    motionType: 'static',
    position: [0, -0.28, 0],
    shape: { type: 'box', halfExtents: [160, 0.5, 160] },
    friction: 0.8,
  });

  // HQ Interior Central Raised Podium (top surface at y = 0.28m, radius 2.22m at [0, 3.8])
  descriptors.push({
    id: 'hq-interior-podium',
    name: 'HQ Interior Central Podium',
    zone: 'hq_interior',
    layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR,
    motionType: 'static',
    position: [0, 0.03, 3.8],
    shape: { type: 'cylinder', radius: 2.22, halfHeight: 0.25 },
    friction: 0.8,
  });

  // Skills Interior Floor Slab (top surface at y = 0.255m)
  descriptors.push({
    id: 'skills-interior-floor',
    name: 'Skills Interior Floor',
    zone: 'skills_interior',
    layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR,
    motionType: 'static',
    position: [-40.0, -0.245, 0],
    shape: { type: 'box', halfExtents: [9.0, 0.5, 9.0] },
    friction: 0.8,
  });

  // 2. Expanded Playable District Perimeter Boundary Walls (49 blocks: Central + Zone A [-145, +145])
  const wallHalfThickness = 1.0;
  const wallHalfHeight = 3.0;
  const minX = EXPANDED_PLAYABLE_BOUNDS.minX - nav.avatarRadius;
  const maxX = EXPANDED_PLAYABLE_BOUNDS.maxX + nav.avatarRadius;
  const minZ = EXPANDED_PLAYABLE_BOUNDS.minZ - nav.avatarRadius;
  const maxZ = EXPANDED_PLAYABLE_BOUNDS.maxZ + nav.avatarRadius;
  const spanX = (maxX - minX) / 2 + wallHalfThickness * 2;
  const spanZ = (maxZ - minZ) / 2 + wallHalfThickness * 2;

  descriptors.push(
    {
      id: 'district-wall-west',
      name: 'District West Boundary',
      zone: 'exterior',
      layer: COLLISION_LAYERS.STATIC_EXTERIOR,
      motionType: 'static',
      position: [minX - wallHalfThickness, wallHalfHeight, 0],
      shape: { type: 'box', halfExtents: [wallHalfThickness, wallHalfHeight, spanZ] },
    },
    {
      id: 'district-wall-east',
      name: 'District East Boundary',
      zone: 'exterior',
      layer: COLLISION_LAYERS.STATIC_EXTERIOR,
      motionType: 'static',
      position: [maxX + wallHalfThickness, wallHalfHeight, 0],
      shape: { type: 'box', halfExtents: [wallHalfThickness, wallHalfHeight, spanZ] },
    },
    {
      id: 'district-wall-north',
      name: 'District North Boundary',
      zone: 'exterior',
      layer: COLLISION_LAYERS.STATIC_EXTERIOR,
      motionType: 'static',
      position: [0, wallHalfHeight, minZ - wallHalfThickness],
      shape: { type: 'box', halfExtents: [spanX, wallHalfHeight, wallHalfThickness] },
    },
    {
      id: 'district-wall-south',
      name: 'District South Boundary',
      zone: 'exterior',
      layer: COLLISION_LAYERS.STATIC_EXTERIOR,
      motionType: 'static',
      position: [0, wallHalfHeight, maxZ + wallHalfThickness],
      shape: { type: 'box', halfExtents: [spanX, wallHalfHeight, wallHalfThickness] },
    }
  );

  // 3. Exterior Building AABBs & Cylinders (from authoritative navigator colliders)
  for (const box of nav.colliders) {
    const hx = Math.max(0.05, (box.maxX - box.minX) / 2);
    const hz = Math.max(0.05, (box.maxZ - box.minZ) / 2);
    const hy = 4.0;
    descriptors.push({
      id: box.id,
      name: box.name,
      zone: 'exterior',
      layer: COLLISION_LAYERS.STATIC_EXTERIOR,
      motionType: 'static',
      position: [(box.minX + box.maxX) / 2, hy, (box.minZ + box.maxZ) / 2],
      shape: { type: 'box', halfExtents: [hx, hy, hz] },
    });
  }

  for (const cyl of nav.circleColliders) {
    const hy = 3.0;
    descriptors.push({
      id: cyl.id,
      name: cyl.name,
      zone: 'exterior',
      layer: COLLISION_LAYERS.STATIC_EXTERIOR,
      motionType: 'static',
      position: [cyl.x, hy, cyl.z],
      shape: { type: 'cylinder', radius: Math.max(0.05, cyl.radius), halfHeight: hy },
    });
  }

  // 4. HQ Interior Perimeter Walls & Exhibits
  descriptors.push(
    {
      id: 'hq-int-wall-west',
      name: 'HQ Interior West Wall',
      zone: 'hq_interior',
      layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR,
      motionType: 'static',
      position: [-8.6, 3.0, 3.55],
      shape: { type: 'box', halfExtents: [0.5, 3.0, 6.0] },
    },
    {
      id: 'hq-int-wall-east',
      name: 'HQ Interior East Wall',
      zone: 'hq_interior',
      layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR,
      motionType: 'static',
      position: [8.6, 3.0, 3.55],
      shape: { type: 'box', halfExtents: [0.5, 3.0, 6.0] },
    },
    {
      id: 'hq-int-wall-north',
      name: 'HQ Interior North Wall',
      zone: 'hq_interior',
      layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR,
      motionType: 'static',
      position: [0, 3.0, -1.8],
      shape: { type: 'box', halfExtents: [9.0, 3.0, 0.5] },
    },
    {
      id: 'hq-int-wall-south',
      name: 'HQ Interior South Wall',
      zone: 'hq_interior',
      layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR,
      motionType: 'static',
      position: [0, 3.0, 8.9],
      shape: { type: 'box', halfExtents: [9.0, 3.0, 0.5] },
    },
    {
      id: 'hq-int-identity-monolith',
      name: 'Identity Atrium Monolith',
      zone: 'hq_interior',
      layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR,
      motionType: 'static',
      position: [0, 2.0, -0.5],
      shape: { type: 'box', halfExtents: [2.8, 2.0, 0.45] },
    },
    {
      id: 'hq-int-journey-wall',
      name: 'Professional Journey Timeline',
      zone: 'hq_interior',
      layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR,
      motionType: 'static',
      position: [6.975, 2.0, 2.4],
      shape: { type: 'box', halfExtents: [0.775, 2.0, 2.0] },
    },
    { id: 'hq-int-revolving-drum', name: 'HQ Interior Revolving Drum', zone: 'hq_interior', layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR, motionType: 'static', position: [0, 2.0, 8.6], shape: { type: 'cylinder', radius: 1.3, halfHeight: 2.0 } },
    { id: 'hq-int-col-west', name: 'West Perimeter Pilaster', zone: 'hq_interior', layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR, motionType: 'static', position: [-7.6, 2.0, 4.5], shape: { type: 'cylinder', radius: 0.32, halfHeight: 2.0 } },
    { id: 'hq-int-col-east', name: 'East Perimeter Pilaster', zone: 'hq_interior', layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR, motionType: 'static', position: [7.6, 2.0, 4.5], shape: { type: 'cylinder', radius: 0.32, halfHeight: 2.0 } },
    { id: 'hq-int-proj-flowsync', name: 'FlowSync Plinth', zone: 'hq_interior', layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR, motionType: 'static', position: [-5.6, 1.5, 1.8], shape: { type: 'cylinder', radius: 0.65, halfHeight: 1.5 } },
    { id: 'hq-int-proj-echo', name: 'Echo Desktop AI Plinth', zone: 'hq_interior', layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR, motionType: 'static', position: [-6.0, 1.5, 3.8], shape: { type: 'cylinder', radius: 0.65, halfHeight: 1.5 } },
    { id: 'hq-int-proj-vts', name: 'VTS Plinth', zone: 'hq_interior', layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR, motionType: 'static', position: [-5.6, 1.5, 5.8], shape: { type: 'cylinder', radius: 0.65, halfHeight: 1.5 } },
    { id: 'hq-int-tech-lab', name: 'Technology Lab Table', zone: 'hq_interior', layer: COLLISION_LAYERS.STATIC_HQ_INTERIOR, motionType: 'static', position: [5.0, 1.5, 5.7], shape: { type: 'cylinder', radius: 0.95, halfHeight: 1.5 } }
  );

  // 5. Skills Tower Interior Perimeter Walls & Exhibits
  descriptors.push(
    {
      id: 'skills-int-wall-west',
      name: 'Skills Interior West Wall',
      zone: 'skills_interior',
      layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR,
      motionType: 'static',
      position: [-48.95, 3.0, 0],
      shape: { type: 'box', halfExtents: [0.5, 3.0, 9.0] },
    },
    {
      id: 'skills-int-wall-east',
      name: 'Skills Interior East Wall',
      zone: 'skills_interior',
      layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR,
      motionType: 'static',
      position: [-31.05, 3.0, 0],
      shape: { type: 'box', halfExtents: [0.5, 3.0, 9.0] },
    },
    {
      id: 'skills-int-wall-north',
      name: 'Skills Interior North Wall',
      zone: 'skills_interior',
      layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR,
      motionType: 'static',
      position: [-40.0, 3.0, -8.95],
      shape: { type: 'box', halfExtents: [9.0, 3.0, 0.5] },
    },
    {
      id: 'skills-int-wall-south',
      name: 'Skills Interior South Wall',
      zone: 'skills_interior',
      layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR,
      motionType: 'static',
      position: [-40.0, 3.0, 8.95],
      shape: { type: 'box', halfExtents: [9.0, 3.0, 0.5] },
    },
    { id: 'skills-int-part-north', name: 'North Glass Partition', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-40.0, 2.0, -6.2], shape: { type: 'box', halfExtents: [0.15, 2.0, 1.2] } },
    { id: 'skills-int-part-south', name: 'South Glass Partition', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-40.0, 2.0, 6.2], shape: { type: 'box', halfExtents: [0.15, 2.0, 1.2] } },
    { id: 'skills-int-part-west', name: 'West Glass Partition', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-46.2, 2.0, 0], shape: { type: 'box', halfExtents: [1.2, 2.0, 0.15] } },
    { id: 'skills-int-core', name: 'Central Technology Core', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-40.0, 2.0, 0], shape: { type: 'cylinder', radius: 1.35, halfHeight: 2.0 } },
    { id: 'skills-int-frontend', name: 'Frontend Zone', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-44.2, 1.5, -4.4], shape: { type: 'cylinder', radius: 1.05, halfHeight: 1.5 } },
    { id: 'skills-int-mobile', name: 'Mobile Zone', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-44.2, 1.5, 4.4], shape: { type: 'cylinder', radius: 1.05, halfHeight: 1.5 } },
    { id: 'skills-int-backend', name: 'Backend Zone', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-36.8, 1.5, -4.6], shape: { type: 'cylinder', radius: 1.05, halfHeight: 1.5 } },
    { id: 'skills-int-ai', name: 'Python & AI Zone', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-36.8, 1.5, 4.6], shape: { type: 'cylinder', radius: 1.05, halfHeight: 1.5 } },
    { id: 'skills-int-col-nw', name: 'NW Column', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-47.8, 2.0, -7.8], shape: { type: 'cylinder', radius: 0.35, halfHeight: 2.0 } },
    { id: 'skills-int-col-sw', name: 'SW Column', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-47.8, 2.0, 7.8], shape: { type: 'cylinder', radius: 0.35, halfHeight: 2.0 } },
    { id: 'skills-int-col-ne', name: 'NE Column', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-32.2, 2.0, -7.8], shape: { type: 'cylinder', radius: 0.35, halfHeight: 2.0 } },
    { id: 'skills-int-col-se', name: 'SE Column', zone: 'skills_interior', layer: COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, motionType: 'static', position: [-32.2, 2.0, 7.8], shape: { type: 'cylinder', radius: 0.35, halfHeight: 2.0 } }
  );

  return descriptors;
}
