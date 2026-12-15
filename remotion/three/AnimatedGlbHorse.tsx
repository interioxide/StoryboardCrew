import React, { useEffect, useMemo, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { continueRender, delayRender, staticFile } from "remotion";
import { selectHorseClipName, type EquineGaitKinematics } from "../lib/animal3d";
import { harmonizeGlbMaterial } from "../lib/materials";
import { useRenderStyle } from "./RenderStyleContext";

export const ANIMATED_HORSE_MODEL_PATH = "models/horse-animated.glb";
/** Local rig height (before multiplying by ANIMAL_PRESETS.horse.defaultScale = 1.48). */
const LOCAL_HORSE_HEIGHT = 1.45;

type CachedHorseGlb = {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  normScale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
};

let cachedHorseGlb: CachedHorseGlb | null = null;
let pendingHorseLoad: Promise<CachedHorseGlb | null> | null = null;

function loadHorseGlbOnce(): Promise<CachedHorseGlb | null> {
  if (cachedHorseGlb) return Promise.resolve(cachedHorseGlb);
  if (pendingHorseLoad) return pendingHorseLoad;

  pendingHorseLoad = new Promise<CachedHorseGlb | null>(resolve => {
    const loader = new GLTFLoader();
    loader.load(
      staticFile(ANIMATED_HORSE_MODEL_PATH),
      gltf => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const normScale = LOCAL_HORSE_HEIGHT / Math.max(size.y, 0.001);
        cachedHorseGlb = {
          scene: root,
          animations: gltf.animations ?? [],
          normScale,
          offsetX: -center.x * normScale,
          offsetY: -box.min.y * normScale,
          offsetZ: -center.z * normScale,
        };
        resolve(cachedHorseGlb);
      },
      undefined,
      err => {
        console.warn("[AnimatedGlbHorse] Falling back to procedural EquineRig:", err);
        pendingHorseLoad = null;
        resolve(null);
      },
    );
  });
  return pendingHorseLoad;
}

export { selectHorseClipName };

function tintHorseMaterials(
  root: THREE.Object3D,
  coatHex: string,
  maneHex: string,
  harmonize: boolean,
): void {
  const coat = new THREE.Color(coatHex);
  const coatLight = coat.clone().lerp(new THREE.Color("#FFFFFF"), 0.14);
  const coatDark = coat.clone().multiplyScalar(0.76);
  const muzzle = coat.clone().lerp(new THREE.Color("#3D2E28"), 0.45);
  const mane = new THREE.Color(maneHex);
  const hooves = new THREE.Color("#241D18");

  root.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    // SkinnedMesh bones move outside the bind-pose bounding sphere during gallop.
    obj.frustumCulled = false;

    const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const clonedMats = srcMats.map(src => {
      const m = src.clone();
      if (m instanceof THREE.MeshStandardMaterial) {
        const name = (m.name || "").toLowerCase();
        if (name === "main") {
          m.color.copy(coat);
        } else if (name === "main_light") {
          m.color.copy(coatLight);
        } else if (name === "main_dark") {
          m.color.copy(coatDark);
        } else if (name === "hair") {
          m.color.copy(mane);
        } else if (name === "muzzle") {
          m.color.copy(muzzle);
        } else if (name === "hooves") {
          m.color.copy(hooves);
        }
        m.roughness = Math.max(m.roughness ?? 0.65, 0.58);
        m.metalness = Math.min(m.metalness ?? 0.05, 0.08);
        if (harmonize) {
          harmonizeGlbMaterial(m, null);
        }
        m.needsUpdate = true;
      }
      return m;
    });
    obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
  });
}

export const AnimatedGlbHorse: React.FC<{
  color: string;
  secondaryColor: string;
  behavior?: string;
  tSec: number;
  phaseOffset?: number;
  gaitOverride?: EquineGaitKinematics;
  tack?: boolean;
  saddleColor?: string;
  bardingColor?: string;
  fallback?: React.ReactNode;
}> = ({
  color,
  secondaryColor,
  behavior = "idle",
  tSec,
  phaseOffset = 0,
  gaitOverride,
  tack = false,
  saddleColor = "#5C3A24",
  bardingColor,
  fallback = null,
}) => {
  const { advance } = useThree();
  const { glbHarmonize } = useRenderStyle();
  const harmonize = glbHarmonize ?? true;

  const [asset, setAsset] = useState<CachedHorseGlb | null>(() => cachedHorseGlb);
  const [done, setDone] = useState<boolean>(() => Boolean(cachedHorseGlb));
  const [handle] = useState<number | null>(() => (cachedHorseGlb ? null : delayRender("load animated horse glb")));
  const releasedRef = useRef(false);

  useEffect(() => {
    if (cachedHorseGlb) {
      setAsset(cachedHorseGlb);
      setDone(true);
      return;
    }
    let active = true;
    loadHorseGlbOnce().then(loaded => {
      if (!active) return;
      setAsset(loaded);
      setDone(true);
    });
    return () => { active = false; };
  }, []);

  // Build an independent skinned clone + AnimationMixer for this horse instance.
  const instance = useMemo(() => {
    if (!asset) return null;
    const cloned = SkeletonUtils.clone(asset.scene);
    tintHorseMaterials(cloned, color, secondaryColor, harmonize);
    const mixer = new THREE.AnimationMixer(cloned);
    return { cloned, mixer, animations: asset.animations };
  }, [asset, color, secondaryColor, harmonize]);

  useEffect(() => {
    return () => {
      instance?.mixer.stopAllAction();
    };
  }, [instance]);

  // Deterministically evaluate the exact skeletal pose for the current Remotion frame.
  const clipName = useMemo(
    () => (instance ? selectHorseClipName(behavior, instance.animations.map(a => a.name)) : null),
    [instance, behavior],
  );

  if (instance && clipName) {
    const clip = instance.animations.find(a => a.name === clipName);
    if (clip && clip.duration > 0) {
      instance.mixer.stopAllAction();
      const action = instance.mixer.clipAction(clip);
      action.reset();
      action.enabled = true;
      action.setEffectiveWeight(1);
      action.play();
      const speedMul = behavior === "trot" ? 1.45 : behavior === "gallop" || behavior === "cavalry_charge" ? 1.15 : 1.0;
      const sampleTime = Math.abs(tSec * speedMul + phaseOffset) % clip.duration;
      instance.mixer.setTime(sampleTime);
      instance.cloned.updateMatrixWorld(true);
    }
  }

  useEffect(() => {
    if (!done || handle === null || releasedRef.current) return;
    releasedRef.current = true;
    const raf = requestAnimationFrame(() => {
      advance(Date.now());
      continueRender(handle);
    });
    return () => cancelAnimationFrame(raf);
  }, [done, instance, handle, advance]);

  if (!asset || !instance) {
    return <>{fallback}</>;
  }

  return (
    <group>
      <group
        position={[asset.offsetX, asset.offsetY, asset.offsetZ]}
        scale={[asset.normScale, asset.normScale, asset.normScale]}
      >
        <primitive object={instance.cloned} />
      </group>
    </group>
  );
};
