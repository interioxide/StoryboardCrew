import * as THREE from "three";

/**
 * Module-cached, low-poly sculpted 3D geometries (in real-world metres) and shared PBR materials
 * for bone-attached 3D crowd clothes, headwear, capes, footwear, weapons, shields, and accessories.
 * All geometries are built lazily once and reused across every crowd member for fast CPU rendering.
 */

const matCache = new Map<string, THREE.MeshStandardMaterial>();

export type GearFinish = "matte" | "fabric" | "leather" | "metal" | "wood" | "glow";

export function getCrowdGearMaterial(hex: string, finish: GearFinish = "fabric"): THREE.MeshStandardMaterial {
  const key = `${hex.toLowerCase()}:${finish}`;
  const hit = matCache.get(key);
  if (hit) return hit;

  let roughness = 0.78;
  let metalness = 0.04;
  let emissive = 0x000000;
  let emissiveIntensity = 0;

  if (finish === "metal") {
    roughness = 0.36;
    metalness = 0.58;
  } else if (finish === "leather") {
    roughness = 0.62;
    metalness = 0.08;
  } else if (finish === "wood") {
    roughness = 0.82;
    metalness = 0.02;
  } else if (finish === "matte") {
    roughness = 0.9;
    metalness = 0.0;
  } else if (finish === "glow") {
    roughness = 0.4;
    metalness = 0.0;
    emissive = new THREE.Color(hex).getHex();
    emissiveIntensity = 0.85;
  }

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
    side: finish === "fabric" ? THREE.DoubleSide : THREE.FrontSide,
  });
  matCache.set(key, mat);
  return mat;
}

const geoCache = new Map<string, THREE.BufferGeometry>();

function cachedGeo(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = build();
    geoCache.set(key, g);
  }
  return g;
}

/** Tapered sculpted 3D cape hanging from shoulders down the back (-Z), pivoting at y = 0. */
export function getSculptedCapeGeo(kind: "short" | "long"): THREE.BufferGeometry {
  return cachedGeo(`cape:${kind}`, () => {
    const len = kind === "long" ? 0.88 : 0.48;
    const topW = 0.36;
    const botW = kind === "long" ? 0.56 : 0.46;
    const shape = new THREE.Shape();
    shape.moveTo(-topW / 2, 0);
    shape.lineTo(topW / 2, 0);
    shape.quadraticCurveTo(botW * 0.52, -len * 0.55, botW / 2, -len);
    shape.quadraticCurveTo(0, -len - 0.04, -botW / 2, -len);
    shape.quadraticCurveTo(-botW * 0.52, -len * 0.55, -topW / 2, 0);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
    g.translate(0, 0, -0.012);
    return g;
  });
}

/** Sculpted lamellar / breastplate torso shell wrapping the ribcage. */
export function getArmorCuirassGeo(): THREE.BufferGeometry {
  return cachedGeo("armor:cuirass", () => {
    const pts = [
      new THREE.Vector2(0.145, -0.18),
      new THREE.Vector2(0.165, -0.08),
      new THREE.Vector2(0.185, 0.04),
      new THREE.Vector2(0.195, 0.14),
      new THREE.Vector2(0.165, 0.21),
      new THREE.Vector2(0.11, 0.23),
    ];
    const g = new THREE.LatheGeometry(pts, 12);
    g.scale(1.08, 1.0, 0.82);
    return g;
  });
}

/** Sculpted flared shoulder pauldron cap. */
export function getPauldronGeo(): THREE.BufferGeometry {
  return cachedGeo("armor:pauldron", () => {
    const g = new THREE.SphereGeometry(0.105, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
    g.scale(1.15, 0.85, 1.05);
    return g;
  });
}

/** Draped diagonal war-robe / sash lapel across the chest. */
export function getDiagonalRobeWrapGeo(): THREE.BufferGeometry {
  return cachedGeo("cloth:diag-wrap", () => new THREE.BoxGeometry(0.32, 0.36, 0.04));
}

/** Flared pleated skirt or armored tasset apron around Hips. */
export function getFlaredTassetGeo(longSkirt: boolean): THREE.BufferGeometry {
  return cachedGeo(`cloth:tasset:${longSkirt ? "long" : "short"}`, () => {
    const h = longSkirt ? 0.56 : 0.34;
    const pts = [
      new THREE.Vector2(longSkirt ? 0.27 : 0.22, -h),
      new THREE.Vector2(longSkirt ? 0.22 : 0.195, -h * 0.45),
      new THREE.Vector2(0.175, 0.02),
    ];
    const g = new THREE.LatheGeometry(pts, 12);
    g.scale(1.06, 1.0, 0.86);
    return g;
  });
}

/** Sculpted helmet dome + neck-guard geometries. */
export function getHelmetDomeGeo(): THREE.BufferGeometry {
  return cachedGeo("helm:dome", () => new THREE.SphereGeometry(0.145, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56));
}

export function getHelmetNeckGuardGeo(): THREE.BufferGeometry {
  return cachedGeo("helm:neck-guard", () => {
    const g = new THREE.CylinderGeometry(0.138, 0.172, 0.15, 10, 1, true, Math.PI * 0.55, Math.PI * 0.9);
    return g;
  });
}

export function getHelmetPlumeGeo(): THREE.BufferGeometry {
  return cachedGeo("helm:plume", () => {
    const pts = [
      new THREE.Vector2(0.015, 0),
      new THREE.Vector2(0.055, 0.06),
      new THREE.Vector2(0.048, 0.16),
      new THREE.Vector2(0.028, 0.26),
      new THREE.Vector2(0.008, 0.34),
    ];
    return new THREE.LatheGeometry(pts, 7);
  });
}

export function getConicalHatGeo(): THREE.BufferGeometry {
  return cachedGeo("hat:conical", () => new THREE.ConeGeometry(0.26, 0.13, 12));
}

export function getShieldGeo(kind: "round" | "kite" | "scutum" | "buckler"): THREE.BufferGeometry {
  return cachedGeo(`shield:${kind}`, () => {
    if (kind === "round" || kind === "buckler") {
      const r = kind === "buckler" ? 0.15 : 0.26;
      const g = new THREE.CylinderGeometry(r, r * 0.96, 0.032, 14);
      g.rotateZ(Math.PI / 2);
      return g;
    }
    if (kind === "scutum") {
      // Curved rectangular Roman scutum shield
      const g = new THREE.CylinderGeometry(0.32, 0.32, 0.64, 10, 1, true, -0.58, 1.16);
      g.rotateY(Math.PI / 2);
      return g;
    }
    // Kite shield (teardrop extruded)
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.28);
    sh.quadraticCurveTo(0.22, 0.26, 0.2, 0.04);
    sh.quadraticCurveTo(0.14, -0.22, 0, -0.36);
    sh.quadraticCurveTo(-0.14, -0.22, -0.2, 0.04);
    sh.quadraticCurveTo(-0.22, 0.26, 0, 0.28);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.028, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    return g;
  });
}

export function getShieldBossGeo(): THREE.BufferGeometry {
  return cachedGeo("shield:boss", () => new THREE.SphereGeometry(0.058, 8, 6));
}

export function getSpearShaftGeo(): THREE.BufferGeometry {
  return cachedGeo("weapon:spear-shaft", () => new THREE.CylinderGeometry(0.017, 0.019, 1.72, 6));
}

export function getLeafBladeGeo(): THREE.BufferGeometry {
  return cachedGeo("weapon:leaf-blade", () => {
    const pts = [
      new THREE.Vector2(0.012, 0),
      new THREE.Vector2(0.044, 0.08),
      new THREE.Vector2(0.036, 0.18),
      new THREE.Vector2(0.002, 0.3),
    ];
    const g = new THREE.LatheGeometry(pts, 4);
    g.scale(1.0, 1.0, 0.32);
    return g;
  });
}

export function getSwordBladeGeo(): THREE.BufferGeometry {
  return cachedGeo("weapon:sword-blade", () => {
    const g = new THREE.ConeGeometry(0.034, 0.72, 4);
    g.scale(1.0, 1.0, 0.28);
    return g;
  });
}

export function getBowStaveGeo(): THREE.BufferGeometry {
  return cachedGeo("weapon:bow-stave", () => new THREE.TorusGeometry(0.46, 0.016, 6, 14, Math.PI * 0.88));
}

export function getBootCuffGeo(): THREE.BufferGeometry {
  return cachedGeo("foot:boot-cuff", () => new THREE.CylinderGeometry(0.064, 0.072, 0.16, 8));
}

export function getGreaveGeo(): THREE.BufferGeometry {
  return cachedGeo("foot:greave", () => new THREE.CylinderGeometry(0.068, 0.056, 0.3, 8));
}

export function getQuiverGeo(): THREE.BufferGeometry {
  return cachedGeo("acc:quiver", () => new THREE.CylinderGeometry(0.052, 0.038, 0.44, 8));
}

export function getBackpackGeo(): THREE.BufferGeometry {
  return cachedGeo("acc:backpack", () => new THREE.BoxGeometry(0.26, 0.34, 0.14));
}

export function getBeltGeo(): THREE.BufferGeometry {
  return cachedGeo("acc:belt", () => new THREE.CylinderGeometry(0.168, 0.175, 0.068, 12));
}

export function getBeltPlaqueGeo(): THREE.BufferGeometry {
  return cachedGeo("acc:belt-plaque", () => new THREE.BoxGeometry(0.11, 0.12, 0.04));
}

export function getSashTailGeo(): THREE.BufferGeometry {
  return cachedGeo("acc:sash-tail", () => new THREE.BoxGeometry(0.065, 0.34, 0.022));
}
