import React, { useEffect, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { computePhotoHeadLayout, PHOTO_HEAD_INK, PHOTO_HEAD_OUTLINE_PAD } from "../lib/photoHead";

export type PhotoHead2DProps = {
  /** Staged relative path inside Remotion `publicDir` (e.g. `heads/rizal.png`). */
  src: string;
  /** Natural PNG width in pixels. */
  width: number;
  /** Natural PNG height in pixels. */
  height: number;
  /** Normalized bottom-up chin/neck anchor ratio (0 = bottom edge, 0.5 = mid-height). */
  anchorY: number;
  scale?: number;
  offsetX?: number;
  offsetY?: number;
  flipX?: boolean;
  /** Show the matching 2D character ink borderline (`OUTLINE_PAD = 0.025`) around the cutout (default true). */
  outline?: boolean;
  /** Character facing flip (1 or -1). */
  facingFlip?: number;
};

const textureCache = new Map<string, THREE.Texture>();

function loadPhotoTexture(url: string): Promise<THREE.Texture> {
  const cached = textureCache.get(url);
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      tex => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        textureCache.set(url, tex);
        resolve(tex);
      },
      undefined,
      err => reject(err),
    );
  });
}

const outlineCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates a solid `#1D1D1F` ink silhouette texture dilated by `PHOTO_HEAD_OUTLINE_PAD`
 * in exact head-local rig units so the border width matches the 2D character head (`OUTLINE_PAD`).
 */
function buildOutlineTexture(key: string, tex: THREE.Texture, planeW: number, planeH: number): THREE.CanvasTexture | null {
  const cached = outlineCache.get(key);
  if (cached) return cached;
  const img = tex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img) return null;
  const iw = (img as { width?: number }).width ?? 0;
  const ih = (img as { height?: number }).height ?? 0;
  if (iw <= 0 || ih <= 0) return null;

  // Dilate in rig units -> exact border width regardless of source PNG resolution.
  const padX = Math.max(2, Math.ceil((PHOTO_HEAD_OUTLINE_PAD / Math.max(0.01, planeW)) * iw));
  const padY = Math.max(2, Math.ceil((PHOTO_HEAD_OUTLINE_PAD / Math.max(0.01, planeH)) * ih));
  const cw = iw + padX * 2;
  const ch = ih + padY * 2;

  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  // Stamp the cutout around a smooth circle of radius (padX, padY).
  const steps = 24;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(img as CanvasImageSource, padX + Math.cos(a) * padX, padY + Math.sin(a) * padY, iw, ih);
  }
  ctx.drawImage(img as CanvasImageSource, padX, padY, iw, ih);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = PHOTO_HEAD_INK;
  ctx.fillRect(0, 0, cw, ch);

  const out = new THREE.CanvasTexture(c);
  out.colorSpace = THREE.SRGBColorSpace;
  out.generateMipmaps = true;
  out.minFilter = THREE.LinearMipmapLinearFilter;
  out.magFilter = THREE.LinearFilter;
  out.needsUpdate = true;
  outlineCache.set(key, out);
  return out;
}

/**
 * Renders a cropped real-life face+hair PNG cutout on the 2D character's head bone at `PHOTO_HEAD_Z`.
 * Always mounts the mesh synchronously and triggers R3F's `advance()` after texture decode so
 * `@remotion/three` + `PostFx` (`useFrame` priority 1) always paints the photo head before capture.
 */
export const PhotoHead2D: React.FC<PhotoHead2DProps> = ({
  src, width, height, anchorY, scale, offsetX, offsetY, flipX, outline = true, facingFlip = 1,
}) => {
  const { advance, invalidate } = useThree();
  const matRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const outMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const url = /^https?:\/\//i.test(src) || src.startsWith("data:") ? src : staticFile(src);
  const [tex, setTex] = useState<THREE.Texture | null>(() => textureCache.get(url) ?? null);
  const [handle] = useState(() => (textureCache.get(url) ? null : delayRender(`photoHead:${src}`)));

  const img = tex?.image as { width?: number; height?: number } | undefined;
  const layout = computePhotoHeadLayout({
    width: img?.width ?? width,
    height: img?.height ?? height,
    anchorY,
    scale,
    offsetX,
    offsetY,
    flipX,
    facingFlip,
  });

  const outlineKey = `${url}:${layout.planeW.toFixed(3)}x${layout.planeH.toFixed(3)}`;
  const outlineTex = outline && tex ? buildOutlineTexture(outlineKey, tex, layout.planeW, layout.planeH) : null;

  useEffect(() => {
    let active = true;
    const paintAndContinue = (loaded: THREE.Texture | null) => {
      if (loaded && matRef.current) {
        matRef.current.map = loaded;
        matRef.current.opacity = 1;
        matRef.current.needsUpdate = true;
      }
      if (loaded && outline && outMatRef.current) {
        const ot = buildOutlineTexture(outlineKey, loaded, layout.planeW, layout.planeH);
        if (ot) {
          outMatRef.current.map = ot;
          outMatRef.current.opacity = 1;
          outMatRef.current.needsUpdate = true;
        }
      }
      // Force one render pass in `@remotion/three` manual-advance mode (required with `PostFx`).
      invalidate();
      try { advance(performance.now()); } catch { /* ignore */ }
      if (handle === null) return;
      requestAnimationFrame(() => {
        invalidate();
        try { advance(performance.now()); } catch { /* ignore */ }
        continueRender(handle);
      });
    };

    const hit = textureCache.get(url);
    if (hit) {
      setTex(hit);
      paintAndContinue(hit);
      return;
    }
    loadPhotoTexture(url)
      .then(loaded => {
        if (!active) return;
        setTex(loaded);
        paintAndContinue(loaded);
      })
      .catch(() => {
        paintAndContinue(null);
      });
    return () => { active = false; };
  }, [url, handle, advance, invalidate, outline, outlineKey, layout.planeW, layout.planeH]);

  return (
    <group position={[layout.posX, layout.posY, layout.posZ]} scale={[layout.scaleX, 1, 1]}>
      {outline && (
        <mesh position={[0, 0, -0.002]} renderOrder={9}>
          <planeGeometry args={[layout.planeW + PHOTO_HEAD_OUTLINE_PAD * 2, layout.planeH + PHOTO_HEAD_OUTLINE_PAD * 2]} />
          <meshBasicMaterial
            ref={outMatRef}
            map={outlineTex ?? undefined}
            transparent
            opacity={outlineTex ? 1 : 0}
            alphaTest={0.2}
            side={THREE.DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
      <mesh renderOrder={10}>
        <planeGeometry args={[layout.planeW, layout.planeH]} />
        <meshBasicMaterial
          ref={matRef}
          map={tex ?? undefined}
          transparent
          opacity={tex ? 1 : 0}
          alphaTest={0.05}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};
