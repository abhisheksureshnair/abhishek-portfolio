'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getCivilianPreset } from './CivilianAppearance';
import { CivilianModel, CivilianRigRefs } from './CivilianModel';
import {
  getPedestrianBudget,
  PedestrianAgentState,
  PedestrianNavSystem,
} from '../navigation/PedestrianNavSystem';
import { usePhysicsWorld } from '../physics/PhysicsWorldProvider';
import { avatarGameplayState } from '../../avatar/avatarGameplayState';
import { useWorldStore, worldStore } from '../../stores/worldStore';

const _up = new THREE.Vector3(0, 1, 0);
const _targetQ = new THREE.Quaternion();

interface CivilianActorProps {
  agent: PedestrianAgentState;
}

const CivilianActor: React.FC<CivilianActorProps> = ({ agent }) => {
  const groupRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  const rigRefs = useMemo<CivilianRigRefs>(
    () => ({
      torso: torsoRef,
      head: headRef,
      leftArm: leftArmRef,
      rightArm: rightArmRef,
      leftLeg: leftLegRef,
      rightLeg: rightLegRef,
    }),
    []
  );

  const preset = useMemo(() => getCivilianPreset(agent.presetIndex), [agent.presetIndex]);
  const animClockRef = useRef<number>(agent.phaseOffset);
  const accumRef = useRef<number>(0);
  const [simplified, setSimplified] = React.useState(false);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    if (!agent.active) {
      group.visible = false;
      return;
    }

    const distToPlayer = Math.hypot(
      agent.x - avatarGameplayState.posX,
      agent.z - avatarGameplayState.posZ
    );

    if (distToPlayer > 55) {
      group.visible = false;
      return;
    }
    if (distToPlayer > 30 && !simplified) {
      setSimplified(true);
    } else if (distToPlayer < 26 && simplified) {
      setSimplified(false);
    }

    group.visible = true;
    group.position.set(agent.x, agent.y, agent.z);

    _targetQ.setFromAxisAngle(_up, agent.heading);
    group.quaternion.rotateTowards(_targetQ, Math.min(1, delta * 9.0));

    // Distance-based animation update throttling
    const minInterval = distToPlayer < 22 ? 0 : distToPlayer < 45 ? 1 / 30 : 1 / 15;
    accumRef.current += delta;
    if (accumRef.current < minInterval) return;

    const stepDt = accumRef.current;
    accumRef.current = 0;

    const speed = agent.speed;
    const isMoving = speed > 0.08;
    const strideFreq = isMoving ? 3.8 + speed * 2.2 : 1.4;
    animClockRef.current += stepDt * strideFreq;

    const swingAmp = isMoving ? Math.min(0.65, speed * 0.42) : 0.02;
    const stride = Math.sin(animClockRef.current) * swingAmp;

    if (leftLegRef.current) leftLegRef.current.rotation.x = stride;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -stride;
    if (leftArmRef.current) leftArmRef.current.rotation.x = -stride * 0.75;
    if (rightArmRef.current) rightArmRef.current.rotation.x = stride * 0.75;
    if (torsoRef.current) {
      torsoRef.current.position.y = 0.88 + (isMoving ? Math.abs(Math.cos(animClockRef.current)) * 0.025 : Math.sin(animClockRef.current) * 0.008);
      torsoRef.current.rotation.x = isMoving ? Math.min(0.08, speed * 0.04) : 0;
    }
  });

  return (
    <group ref={groupRef} position={[agent.x, agent.y, agent.z]}>
      <CivilianModel preset={preset} rigRefs={rigRefs} simplified={simplified} />
    </group>
  );
};

/**
 * Manages pooled, diverse civilian NPCs navigating strictly along sidewalks,
 * plazas, and designated crosswalks with Jolt player-collision capsules.
 */
export const PedestrianCrowd: React.FC = () => {
  const { engine: physicsEngine, status: physicsStatus } = usePhysicsWorld();
  const effectiveQuality = useWorldStore((s) => s.effectiveQuality);
  const navSystem = useMemo(() => new PedestrianNavSystem(18), []);
  const telemetryAccumRef = useRef(0);
  const npcSyncPayload = useMemo(
    () =>
      navSystem.agents.map((a) => ({
        id: `npc-civ-${a.id}`,
        x: a.x,
        y: a.y,
        z: a.z,
        active: a.active,
      })),
    [navSystem]
  );

  useFrame((_, delta) => {
    const t0 = performance.now();
    const budget = getPedestrianBudget(effectiveQuality);
    navSystem.setActiveBudget(budget);

    const px = avatarGameplayState.posX;
    const pz = avatarGameplayState.posZ;
    navSystem.step(delta, px, pz);

    let nearCount = 0;
    for (let i = 0; i < navSystem.agents.length; i++) {
      const a = navSystem.agents[i];
      const slot = npcSyncPayload[i];
      const dist = Math.hypot(a.x - px, a.z - pz);
      const isNear = a.active && dist < 35;
      slot.x = a.x;
      slot.y = a.y;
      slot.z = a.z;
      slot.active = isNear;
      if (a.active && dist <= 72) nearCount++;
    }

    if (physicsEngine && physicsStatus === 'ready') {
      physicsEngine.syncNpcBodies(npcSyncPayload);
    }

    telemetryAccumRef.current += delta;
    if (telemetryAccumRef.current >= 1.0) {
      telemetryAccumRef.current = 0;
      const updateMs = parseFloat((performance.now() - t0).toFixed(2));
      worldStore.getState().setCharacterTelemetry({
        animatedCount: 1 + nearCount,
        updateMs,
      });
    }
  });

  return (
    <group name="civilian_pedestrian_crowd">
      {navSystem.agents.map((agent) => (
        <CivilianActor key={`civ-npc-${agent.id}`} agent={agent} />
      ))}
    </group>
  );
};
