'use client';

import React, { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { QualityTier } from '../types/kingdom.types';

interface PostProcessingRigProps {
  quality: QualityTier;
}

/**
 * Restrained golden-hour post-processing pipeline using Three.js EffectComposer:
 * - Selective UnrealBloomPass (high threshold 0.92 so only sun, lanterns, and foam glow)
 * - OutputPass for ACESFilmic tone mapping + sRGB output
 * Automatically bypassed on 'low' quality for mobile performance.
 */
export const PostProcessingRig: React.FC<PostProcessingRigProps> = ({ quality }) => {
  const { gl, scene, camera, size } = useThree();
  const enabled = quality !== 'low';

  const composer = useMemo(() => {
    if (!enabled) return null;
    const comp = new EffectComposer(gl);
    comp.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.5 : 1.25));
    comp.setSize(size.width, size.height);

    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      0.22, // restrained strength
      0.42, // soft radius
      0.92  // high threshold: only emissive lanterns, sun disc & bright foam bloom
    );
    const outputPass = new OutputPass();

    comp.addPass(renderPass);
    comp.addPass(bloomPass);
    comp.addPass(outputPass);
    return comp;
  }, [enabled, gl, scene, camera, quality, size.width, size.height]);

  useEffect(() => {
    if (!composer) return;
    composer.setSize(size.width, size.height);
  }, [composer, size.width, size.height]);

  useEffect(() => {
    return () => {
      composer?.dispose();
    };
  }, [composer]);

  useFrame(() => {
    if (composer) {
      composer.render();
    }
  }, 1);

  return null;
};
