'use client';

import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

export interface BoxInstanceSpec {
  position: [number, number, number];
  scale: [number, number, number];
  rotation?: [number, number, number];
}

const _unitBoxGeometry = new THREE.BoxGeometry(1, 1, 1);
const _unitCylinderGeometry = new THREE.CylinderGeometry(1, 1, 1, 12);
const _dummy = new THREE.Object3D();

interface InstancedBoxBatchProps {
  items: readonly BoxInstanceSpec[];
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
  frustumCulled?: boolean;
}

/**
 * Renders an arbitrary number of static axis-aligned or rotated box elements
 * (window mullions, facade fins, columns, roof trims, bollards) in a single draw call.
 */
export const InstancedBoxBatch: React.FC<InstancedBoxBatchProps> = ({
  items,
  material,
  castShadow = false,
  receiveShadow = false,
  frustumCulled = true,
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || items.length === 0) return;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      _dummy.position.set(it.position[0], it.position[1], it.position[2]);
      if (it.rotation) {
        _dummy.rotation.set(it.rotation[0], it.rotation[1], it.rotation[2]);
      } else {
        _dummy.rotation.set(0, 0, 0);
      }
      _dummy.scale.set(it.scale[0], it.scale[1], it.scale[2]);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[_unitBoxGeometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={frustumCulled}
    />
  );
};

interface InstancedCylinderBatchProps {
  items: readonly BoxInstanceSpec[];
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/**
 * Renders static cylindrical elements (columns, bollards, pillars) in a single draw call.
 */
export const InstancedCylinderBatch: React.FC<InstancedCylinderBatchProps> = ({
  items,
  material,
  castShadow = false,
  receiveShadow = false,
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || items.length === 0) return;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      _dummy.position.set(it.position[0], it.position[1], it.position[2]);
      if (it.rotation) {
        _dummy.rotation.set(it.rotation[0], it.rotation[1], it.rotation[2]);
      } else {
        _dummy.rotation.set(0, 0, 0);
      }
      _dummy.scale.set(it.scale[0], it.scale[1], it.scale[2]);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[_unitCylinderGeometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
};
