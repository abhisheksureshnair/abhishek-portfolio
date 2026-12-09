import type JoltNS from 'jolt-physics';

export const COLLISION_LAYERS = {
  STATIC_GROUND: 0,
  STATIC_EXTERIOR: 1,
  STATIC_HQ_INTERIOR: 2,
  STATIC_SKILLS_INTERIOR: 3,
  PLAYER_CHARACTER: 4,
  PLAYER_HQ_INTERIOR: 5,
  PLAYER_SKILLS_INTERIOR: 6,
  VEHICLE: 7,
  PEDESTRIAN: 8,
  INTERACTABLE_TRIGGER: 9,
  NUM_OBJECT_LAYERS: 10,
} as const;

export const BROAD_PHASE_LAYERS = {
  NON_MOVING: 0,
  MOVING: 1,
  NUM_BP_LAYERS: 2,
} as const;

export interface JoltLayerSetup {
  objectFilter: JoltNS.ObjectLayerPairFilterTable;
  bpInterface: JoltNS.BroadPhaseLayerInterfaceTable;
  objectVsBpFilter: JoltNS.ObjectVsBroadPhaseLayerFilterTable;
  destroy: () => void;
}

/**
 * Configures Jolt's ObjectLayerPairFilterTable and BroadPhaseLayerInterfaceTable
 * with explicit layer separation for ground, exterior, HQ interior, Skills interior,
 * player character, vehicles, pedestrians, and triggers.
 */
export function configureJoltLayerFilters(Jolt: typeof JoltNS): JoltLayerSetup {
  const numObj = COLLISION_LAYERS.NUM_OBJECT_LAYERS;
  const numBp = BROAD_PHASE_LAYERS.NUM_BP_LAYERS;

  const objectFilter = new Jolt.ObjectLayerPairFilterTable(numObj);

  // Player (Exterior) collides with ground, exterior, vehicles, pedestrians, triggers
  objectFilter.EnableCollision(COLLISION_LAYERS.PLAYER_CHARACTER, COLLISION_LAYERS.STATIC_GROUND);
  objectFilter.EnableCollision(COLLISION_LAYERS.PLAYER_CHARACTER, COLLISION_LAYERS.STATIC_EXTERIOR);
  objectFilter.EnableCollision(COLLISION_LAYERS.PLAYER_CHARACTER, COLLISION_LAYERS.VEHICLE);
  objectFilter.EnableCollision(COLLISION_LAYERS.PLAYER_CHARACTER, COLLISION_LAYERS.PEDESTRIAN);
  objectFilter.EnableCollision(COLLISION_LAYERS.PLAYER_CHARACTER, COLLISION_LAYERS.INTERACTABLE_TRIGGER);

  // Player (HQ Interior) collides with ground + HQ interior
  objectFilter.EnableCollision(COLLISION_LAYERS.PLAYER_HQ_INTERIOR, COLLISION_LAYERS.STATIC_GROUND);
  objectFilter.EnableCollision(COLLISION_LAYERS.PLAYER_HQ_INTERIOR, COLLISION_LAYERS.STATIC_HQ_INTERIOR);

  // Player (Skills Interior) collides with Skills interior floor & obstacles
  objectFilter.EnableCollision(COLLISION_LAYERS.PLAYER_SKILLS_INTERIOR, COLLISION_LAYERS.STATIC_SKILLS_INTERIOR);

  // Vehicles collide with ground, exterior buildings, other vehicles, pedestrians, and player
  objectFilter.EnableCollision(COLLISION_LAYERS.VEHICLE, COLLISION_LAYERS.STATIC_GROUND);
  objectFilter.EnableCollision(COLLISION_LAYERS.VEHICLE, COLLISION_LAYERS.STATIC_EXTERIOR);
  objectFilter.EnableCollision(COLLISION_LAYERS.VEHICLE, COLLISION_LAYERS.VEHICLE);
  objectFilter.EnableCollision(COLLISION_LAYERS.VEHICLE, COLLISION_LAYERS.PEDESTRIAN);

  // Pedestrians collide with ground, exterior buildings, and other pedestrians
  objectFilter.EnableCollision(COLLISION_LAYERS.PEDESTRIAN, COLLISION_LAYERS.STATIC_GROUND);
  objectFilter.EnableCollision(COLLISION_LAYERS.PEDESTRIAN, COLLISION_LAYERS.STATIC_EXTERIOR);
  objectFilter.EnableCollision(COLLISION_LAYERS.PEDESTRIAN, COLLISION_LAYERS.PEDESTRIAN);

  const bpInterface = new Jolt.BroadPhaseLayerInterfaceTable(numObj, numBp);
  const bpNonMoving = new Jolt.BroadPhaseLayer(BROAD_PHASE_LAYERS.NON_MOVING);
  const bpMoving = new Jolt.BroadPhaseLayer(BROAD_PHASE_LAYERS.MOVING);

  bpInterface.MapObjectToBroadPhaseLayer(COLLISION_LAYERS.STATIC_GROUND, bpNonMoving);
  bpInterface.MapObjectToBroadPhaseLayer(COLLISION_LAYERS.STATIC_EXTERIOR, bpNonMoving);
  bpInterface.MapObjectToBroadPhaseLayer(COLLISION_LAYERS.STATIC_HQ_INTERIOR, bpNonMoving);
  bpInterface.MapObjectToBroadPhaseLayer(COLLISION_LAYERS.STATIC_SKILLS_INTERIOR, bpNonMoving);
  bpInterface.MapObjectToBroadPhaseLayer(COLLISION_LAYERS.INTERACTABLE_TRIGGER, bpNonMoving);
  bpInterface.MapObjectToBroadPhaseLayer(COLLISION_LAYERS.PLAYER_CHARACTER, bpMoving);
  bpInterface.MapObjectToBroadPhaseLayer(COLLISION_LAYERS.PLAYER_HQ_INTERIOR, bpMoving);
  bpInterface.MapObjectToBroadPhaseLayer(COLLISION_LAYERS.PLAYER_SKILLS_INTERIOR, bpMoving);
  bpInterface.MapObjectToBroadPhaseLayer(COLLISION_LAYERS.VEHICLE, bpMoving);
  bpInterface.MapObjectToBroadPhaseLayer(COLLISION_LAYERS.PEDESTRIAN, bpMoving);

  const objectVsBpFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(
    bpInterface,
    numBp,
    objectFilter,
    numObj
  );

  Jolt.destroy(bpNonMoving);
  Jolt.destroy(bpMoving);

  return {
    objectFilter,
    bpInterface,
    objectVsBpFilter,
    destroy: () => {
      Jolt.destroy(objectVsBpFilter);
      Jolt.destroy(bpInterface);
      Jolt.destroy(objectFilter);
    },
  };
}
