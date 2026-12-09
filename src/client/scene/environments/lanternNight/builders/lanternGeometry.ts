import * as THREE from 'three';

export function createSkyLanternGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.24, -0.55), // open bottom brass rim
    new THREE.Vector2(0.32, -0.44),
    new THREE.Vector2(0.42, -0.18),
    new THREE.Vector2(0.46, 0.14),  // widest upper belly
    new THREE.Vector2(0.42, 0.38),
    new THREE.Vector2(0.28, 0.51),
    new THREE.Vector2(0.01, 0.55)   // closed dome crown
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an ornate hexagonal brass-framed palace sky lantern with top/bottom crown caps
 * and a hanging silk tassel underneath (y spans [-0.88 .. +0.58]).
 */
export function createBrassLanternGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.015, -0.88), // tassel tip
    new THREE.Vector2(0.045, -0.68), // tassel bell
    new THREE.Vector2(0.02, -0.48),  // tassel cord
    new THREE.Vector2(0.24, -0.45),  // lower brass crown rim
    new THREE.Vector2(0.28, -0.37),
    new THREE.Vector2(0.38, -0.18),  // lower lantern belly
    new THREE.Vector2(0.41, 0.08),   // mid lantern belly
    new THREE.Vector2(0.36, 0.34),
    new THREE.Vector2(0.26, 0.44),   // upper brass crown rim
    new THREE.Vector2(0.18, 0.52),   // finial cap
    new THREE.Vector2(0.01, 0.58)
  ];
  const geo = new THREE.LatheGeometry(pts, 6);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Wave 10: Tall cylindrical Wish-Ribbon Sky Lantern geometry with a fluttering ribbon tail
 * hanging below y = -0.52 down to -1.35.
 */
export function createWishRibbonLanternGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.02, -1.35), // wish ribbon tip
    new THREE.Vector2(0.055, -0.95),
    new THREE.Vector2(0.04, -0.55), // ribbon attachment
    new THREE.Vector2(0.24, -0.52), // open bottom rim
    new THREE.Vector2(0.32, -0.20),
    new THREE.Vector2(0.35, 0.25),  // tall slender cylinder body
    new THREE.Vector2(0.31, 0.54),
    new THREE.Vector2(0.01, 0.64)   // soft dome crown
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted 3D floating lotus water lantern ("Đèn Hoa Đăng") merged into one clean BufferGeometry:
 * - Octagonal floating leaf base (y = 0..0.03)
 * - Outer & inner curved lotus petals
 * - Central wax candle + bright flame teardrop
 */
export function createHoaDangGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];

  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number
  ) => {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  };

  // 1. Octagonal floating leaf pad (y = 0.01)
  const baseR = 0.36;
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    pushTri(
      0, 0.014, 0,
      Math.cos(a0) * baseR, 0.008, Math.sin(a0) * baseR,
      Math.cos(a1) * baseR, 0.008, Math.sin(a1) * baseR
    );
  }

  // 2. Outer cupped lotus petal ring (10 softly curved, organic petals — zero harsh spikes)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const aL = a - 0.25;
    const aR = a + 0.25;
    const r0 = 0.11;
    const rMid = 0.28;
    const rTip = 0.35;
    const y0 = 0.022;
    const yMid = 0.095;
    const yTip = 0.145;

    pushTri(
      Math.cos(aL) * r0, y0, Math.sin(aL) * r0,
      Math.cos(aR) * r0, y0, Math.sin(aR) * r0,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid
    );
    pushTri(
      Math.cos(aL) * r0, y0, Math.sin(aL) * r0,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid,
      Math.cos(aL) * rMid, yMid, Math.sin(aL) * rMid
    );
    pushTri(
      Math.cos(aL) * rMid, yMid, Math.sin(aL) * rMid,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid,
      Math.cos(a) * rTip, yTip, Math.sin(a) * rTip
    );
  }

  // 3. Inner cupped lotus petal ring (8 petals, softly rounded upper silhouette)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const aL = a - 0.24;
    const aR = a + 0.24;
    const r0 = 0.08;
    const rMid = 0.18;
    const rTip = 0.21;
    const y0 = 0.032;
    const yMid = 0.135;
    const yTip = 0.195;

    pushTri(
      Math.cos(aL) * r0, y0, Math.sin(aL) * r0,
      Math.cos(aR) * r0, y0, Math.sin(aR) * r0,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid
    );
    pushTri(
      Math.cos(aL) * r0, y0, Math.sin(aL) * r0,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid,
      Math.cos(aL) * rMid, yMid, Math.sin(aL) * rMid
    );
    pushTri(
      Math.cos(aL) * rMid, yMid, Math.sin(aL) * rMid,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid,
      Math.cos(a) * rTip, yTip, Math.sin(a) * rTip
    );
  }

  // 4. Central candle flame octahedron (r = 0.044, y = 0.09..0.24)
  const fr = 0.044;
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2;
    const a1 = ((i + 1) / 4) * Math.PI * 2;
    pushTri(
      Math.cos(a0) * fr, 0.145, Math.sin(a0) * fr,
      Math.cos(a1) * fr, 0.145, Math.sin(a1) * fr,
      0, 0.245, 0
    );
    pushTri(
      Math.cos(a1) * fr, 0.145, Math.sin(a1) * fr,
      Math.cos(a0) * fr, 0.145, Math.sin(a0) * fr,
      0, 0.085, 0
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

/**
 * LanternNightScene ("Đêm Hoa Đăng & Đèn Trời")
 * Pitch-black ink night sky, colorless mirror-black water seamlessly blending into the void,
 * 420 rising golden sky lanterns + 420 rippled water reflections,
 * 180 floating lotus hoa đăng + 180 expanding concentric ripple rings + 180 underwater reflections,
 * drifting warm embers, a dark wooden lantern-release pier, and quiet silhouetted sampan boats.
 */