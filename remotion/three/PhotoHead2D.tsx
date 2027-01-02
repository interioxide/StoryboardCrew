import React, { useEffect, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { useInkWeight } from "./RenderStyleContext";
import { computePhotoHeadLayout, PHOTO_HEAD_INK, PHOTO_HEAD_OUTLINE_PAD, type PhotoHeadPhoto, type PhotoHeadPick } from "../lib/photoHead";

export type PhotoHead2DProps = {
  /** Every photo this character can show (staged paths inside Remotion `publicDir`); all load before the first capture. */
  photos: ReadonlyMap<PhotoHeadPick["photo"], PhotoHeadPhoto>;
  /** The photo to show on this frame, and its mirror sign. */
  pick: PhotoHeadPick;
  /** Show the matching 2D character ink borderline (`OUTLINE_PAD = 0.025`) around the cutout (default true). */
  outline?: boolean;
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
function buildOutlineTexture(key: string, tex: THREE.Texture, planeW: number, planeH: number, pad: number): THREE.CanvasTexture | null {
  const cached = outlineCache.get(key);
  if (cached) return cached;
  const img = tex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img) return null;
  const iw = (img as { width?: number }).width ?? 0;
  const ih = (img as { height?: number }).height ?? 0;
  if (iw <= 0 || ih <= 0) return null;

  // Dilate in rig units -> exact border width regardless of source PNG resolution.
  const padX = Math.max(2, Math.ceil((pad / Math.max(0.01, planeW)) * iw));
  const padY = Math.max(2, Math.ceil((pad / Math.max(0.01, planeH)) * ih));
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

const photoUrl = (src: string) => (/^https?:\/\//i.test(src) || src.startsWith("data:") ? src : staticFile(src));

/**
 * Renders a cropped real-life face+hair PNG cutout on the 2D character's head bone at `PHOTO_HEAD_Z`.
 * Loads the character's whole photo set under one `delayRender`, so a swap never captures a blank or stale face;
 * the texture comes straight from the cache for the current pick, and a photo that failed to load shows the main one.
 * Triggers R3F's `advance()` after decoding so `@remotion/three` + `PostFx` (`useFrame` priority 1) paints before capture.
 */
export const PhotoHead2D: React.FC<PhotoHead2DProps> = ({ photos, pick, outline = true }) => {
  const { advance, invalidate } = useThree();
  const main = photos.get("main")!;
  const urls = [...new Set([...photos.values()].map(p => photoUrl(p.src)))].join("\n");
  const [, setLoads] = useState(0);
  const [handle] = useState(() =>
    urls.split("\n").every(u => textureCache.has(u)) ? null : delayRender(`photoHead:${main.src}`));
  const released = useRef(false);

  useEffect(() => {
    let active = true;
    const release = () => {
      if (handle === null || released.current) return;
      released.current = true;
      continueRender(handle);
    };
    const paint = () => {
      invalidate();
      try { advance(performance.now()); } catch { /* ignore */ }
    };
    void Promise.allSettled(urls.split("\n").map(loadPhotoTexture)).then(() => {
      if (!active) return;
      setLoads(n => n + 1);
      // Two frames: React commits the new textures, then `@remotion/three` manual-advance mode paints them.
      requestAnimationFrame(() => {
        paint();
        requestAnimationFrame(() => { paint(); release(); });
      });
    });
    return () => { active = false; };
  }, [urls, handle, advance, invalidate]);
  // Never leave the render waiting on a head that is no longer mounted.
  useEffect(() => () => {
    if (handle !== null && !released.current) { released.current = true; continueRender(handle); }
  }, [handle]);

  const pad = PHOTO_HEAD_OUTLINE_PAD * useInkWeight();
  const picked = photos.get(pick.photo) ?? main;
  const photo = textureCache.has(photoUrl(picked.src)) ? picked : main;
  const url = photoUrl(photo.src);
  const tex = textureCache.get(url) ?? null;
  const img = tex?.image as { width?: number; height?: number } | undefined;
  const layout = computePhotoHeadLayout({
    ...photo,
    width: img?.width ?? photo.width,
    height: img?.height ?? photo.height,
    facingFlip: pick.facingFlip,
  });
  const outlineTex = outline && tex
    ? buildOutlineTexture(`${url}:${layout.planeW.toFixed(3)}x${layout.planeH.toFixed(3)}:${pad}`, tex, layout.planeW, layout.planeH, pad)
    : null;

  return (
    <group position={[layout.posX, layout.posY, layout.posZ]} scale={[layout.scaleX, 1, 1]}>
      {outline && (
        <mesh position={[0, 0, -0.002]} renderOrder={9}>
          <planeGeometry args={[layout.planeW + pad * 2, layout.planeH + pad * 2]} />
          <meshBasicMaterial
            key={outlineTex?.uuid ?? "none"}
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
          key={tex?.uuid ?? "none"}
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
