'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useNavigationWorld } from '../navigation/NavigationWorldProvider';
import { useSharedCharacterRig } from './CharacterModel';
import { AnimationBlendController } from './AnimationBlendController';
import { AnimationStateMachine } from './AnimationStateMachine';
import { avatarGameplayState } from '../../avatar/avatarGameplayState';
import { worldStore } from '../../stores/worldStore';

const PEDESTRIAN_PATROL_NODES: [number, number, number][] = [
  [-14.5, 0.22, 14.5],
  [14.5, 0.22, 14.5],
  [26.5, 0.22, -26.5],
  [-26.5, 0.22, -26.5],
  [-26.5, 0.22, 26.5],
  [26.5, 0.22, 26.5],
  [-14.5, 0.22, -14.5],
  [14.5, 0.22, -14.5],
];

const _up = new THREE.Vector3(0, 1, 0);
const _targetQ = new THREE.Quaternion();

interface PedestrianActorProps {
  agentIndex: number;
  agentId: number;
  initialPos: [number, number, number];
}

const PedestrianActor: React.FC<PedestrianActorProps> = ({
  agentIndex,
  agentId,
  initialPos,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const { engine: navEngine } = useNavigationWorld();
  const { object, clips } = useSharedCharacterRig({
    variantIndex: agentIndex,
    isPlayer: false,
    lodTier: 'medium',
  });

  const blendRef = useRef<AnimationBlendController | null>(null);
  const fsmRef = useRef<AnimationStateMachine>(new AnimationStateMachine());
  const mixerAccumRef = useRef<number>(0);

  useEffect(() => {
    const blender = new AnimationBlendController(object, clips);
    blendRef.current = blender;
    return () => {
      blender.dispose();
      blendRef.current = null;
    };
  }, [object, clips]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    const crowd = navEngine?.getCrowdManager();
    if (!group || !crowd) return;

    const snapshots = crowd.getSnapshots();
    const snap = snapshots.find((s) => s.id === agentId);
    if (!snap) return;

    const [x, y, z] = snap.position;
    const [vx, , vz] = snap.velocity;
    const speed = Math.hypot(vx, vz);

    // Distance-based LOD culling & animation throttling
    const distToPlayer = Math.hypot(
      x - avatarGameplayState.posX,
      z - avatarGameplayState.posZ
    );

    if (distToPlayer > 72) {
      group.visible = false;
      return;
    }
    group.visible = true;
    group.position.set(x, y, z);

    if (speed > 0.12) {
      const yaw = Math.atan2(vx, vz);
      _targetQ.setFromAxisAngle(_up, yaw);
      group.quaternion.rotateTowards(_targetQ, Math.min(1, delta * 8.0));
    }

    // Throttle skeletal mixer updates for medium/far NPCs
    const minInterval = distToPlayer < 22 ? 0 : distToPlayer < 45 ? 1 / 30 : 1 / 15;
    mixerAccumRef.current += delta;
    if (mixerAccumRef.current < minInterval) return;

    const stepDt = mixerAccumRef.current;
    mixerAccumRef.current = 0;

    const animOut = fsmRef.current.update({
      horizontalSpeed: speed,
      verticalVelocity: 0,
      grounded: true,
      isSprinting: false,
      isAutoWalking: true,
      dt: stepDt,
    });

    if (blendRef.current) {
      blendRef.current.apply(animOut.clipKey, animOut.timeScale, animOut.crossfadeDuration);
      blendRef.current.update(stepDt);
    }

    // Reassign new patrol waypoint when waiting
    if (snap.state === 'waiting') {
      const nextNode =
        PEDESTRIAN_PATROL_NODES[(agentIndex + Math.floor(performance.now() / 1000)) % PEDESTRIAN_PATROL_NODES.length];
      crowd.setAgentTarget(agentId, nextNode);
    }
  });

  return (
    <group ref={groupRef} position={initialPos}>
      <primitive object={object} />
    </group>
  );
};

/**
 * Connects Recast NavigationCrowdManager to visible, distance-LOD-managed
 * pedestrian NPCs patrolling the 3x3 central district sidewalks and plazas.
 */
export const PedestrianCrowd: React.FC = () => {
  const { engine: navEngine, status } = useNavigationWorld();

  const spawnedAgents = useMemo(() => {
    if (!navEngine || status !== 'ready') return [];
    const crowd = navEngine.getCrowdManager();
    if (!crowd) return [];

    // Spawn 6 lightweight pedestrian agents if none are registered yet
    if (crowd.getAgentCount() === 0) {
      for (let i = 0; i < 6; i++) {
        const start = PEDESTRIAN_PATROL_NODES[i];
        const id = crowd.addPedestrian(start, 1.35 + (i % 3) * 0.1);
        const dest = PEDESTRIAN_PATROL_NODES[(i + 3) % PEDESTRIAN_PATROL_NODES.length];
        crowd.setAgentTarget(id, dest);
      }
    }

    return crowd.getSnapshots().map((s, idx) => ({
      agentIndex: idx,
      agentId: s.id,
      initialPos: s.position,
    }));
  }, [navEngine, status]);

  useEffect(() => {
    const prev = worldStore.getState().characterTelemetry;
    worldStore.getState().setCharacterTelemetry({
      ...prev,
      animatedCount: 1 + spawnedAgents.length,
    });
  }, [spawnedAgents.length]);

  if (spawnedAgents.length === 0) return null;

  return (
    <group name="recast-pedestrian-crowd">
      {spawnedAgents.map((a) => (
        <PedestrianActor
          key={a.agentId}
          agentIndex={a.agentIndex}
          agentId={a.agentId}
          initialPos={a.initialPos}
        />
      ))}
    </group>
  );
};
