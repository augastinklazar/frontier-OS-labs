import * as THREE from 'three';

/**
 * Deterministic PRNG (Mulberry32) so painterly terrain silhouettes are reproducible and sharp.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createValueNoise1D(seed: number, length = 256): (x: number) => number {
  const rand = mulberry32(seed);
  const table = new Float32Array(length);
  for (let i = 0; i < length; i++) table[i] = rand();

  return (x: number) => {
    const wrapped = ((x % length) + length) % length;
    const i0 = Math.floor(wrapped);
    const i1 = (i0 + 1) % length;
    const f = wrapped - i0;
    const u = f * f * (3 - 2 * f);
    return table[i0] * (1 - u) + table[i1] * u;
  };
}

function fbm1D(noise: (x: number) => number, x: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += noise(x * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return value / norm;
}

/**
 * Shared normalized coordinates (0..1 across layer UV) for the foreground campfire & hanging lantern.
 * Used by both the procedural foreground silhouette painter and the GLSL lighting/ember shaders
 * so the flame, lantern filament, and rim-lighting align pixel-for-pixel.
 */
export const FOREGROUND_ANCHORS = {
  campfireU: 0.715,
  campfireV: 0.145, // distance from bottom (0 = bottom, 1 = top)
  lanternU: 0.772,
  lanternV: 0.272,
};

export interface RidgeTextureSet {
  farMountains: THREE.CanvasTexture;
  midMesas: THREE.CanvasTexture;
  nearPines: THREE.CanvasTexture;
  foregroundCamp: THREE.CanvasTexture;
  estimatedVramMB: number;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to acquire 2D canvas context for procedural ridge texture.');
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, maxAnisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  // Data-encoded RGBA (R=painterly shade, G=rim/fire mask, B=wind sway, A=silhouette)
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Layer 0: Distant Grizzlies alpine range & sweeping western skyline.
 * Proportioned so ~55% of the viewport showcases the dynamic sky, clouds, and Milky Way.
 * R channel = soft atmospheric ridge shading & subtle sunlit snowfields (no low-poly triangles)
 * G channel = upper crest rim mask
 */
function buildFarMountainsCanvas(width: number, height: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(width, height);
  const noiseA = createValueNoise1D(101);
  const noiseB = createValueNoise1D(209);
  const noiseC = createValueNoise1D(307);

  // Back-most faint alpine sierra peaks
  const backHeights = new Float32Array(width);
  const frontHeights = new Float32Array(width);

  for (let x = 0; x < width; x++) {
    const u = x / width;
    // Majestic Grizzlies sierra crest on the left, open canyon pass center, distant ridge far-right
    const leftMassif = Math.exp(-Math.pow((u - 0.19) / 0.17, 2)) * 0.27;
    const midSpur = Math.exp(-Math.pow((u - 0.36) / 0.10, 2)) * 0.16;
    const farRightRange = Math.exp(-Math.pow((u - 0.87) / 0.19, 2)) * 0.22;

    // Sharp ridged multifractal peaks (1 - |2n - 1|) for natural alpine geology
    const ridged1 = 1.0 - Math.abs(fbm1D(noiseA, u * 11, 5) * 2.0 - 1.0);
    const ridged2 = 1.0 - Math.abs(fbm1D(noiseB, u * 28, 4) * 2.0 - 1.0);
    const crags = (fbm1D(noiseC, u * 64, 3) - 0.5) * 0.025;

    backHeights[x] = Math.max(
      0.16,
      Math.min(0.62, 0.18 + leftMassif + midSpur + farRightRange + ridged1 * 0.11 + ridged2 * 0.04 + crags),
    );

    // Secondary softer sub-ridge tucked slightly lower for painterly depth separation
    const subLeft = Math.exp(-Math.pow((u - 0.14) / 0.18, 2)) * 0.19;
    const subRight = Math.exp(-Math.pow((u - 0.82) / 0.22, 2)) * 0.16;
    frontHeights[x] = Math.max(
      0.14,
      Math.min(0.52, 0.15 + subLeft + subRight + (fbm1D(noiseB, u * 14 + 5.2, 4)) * 0.10),
    );
  }

  // Paint distant back sierra band (brighter sunlit alpine haze in R)
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x < width; x += 2) {
    ctx.lineTo(x, height * (1 - backHeights[x]));
  }
  ctx.lineTo(width, height * (1 - backHeights[width - 1]));
  ctx.lineTo(width, height);
  ctx.closePath();

  const backGrad = ctx.createLinearGradient(0, height * 0.36, 0, height);
  backGrad.addColorStop(0, 'rgb(168, 120, 0)');
  backGrad.addColorStop(0.45, 'rgb(104, 42, 0)');
  backGrad.addColorStop(1, 'rgb(44, 0, 0)');
  ctx.fillStyle = backGrad;
  ctx.fill();

  // Soft painterly snow-ridge & sun-slope washes along back peaks
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  for (let x = 0; x < width; x += 2) {
    const y = height * (1 - backHeights[x]);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(245, 225, 0, 0.42)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Paint slightly closer sub-ridge with deeper tone for seamless painterly layering
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x < width; x += 2) {
    ctx.lineTo(x, height * (1 - frontHeights[x]));
  }
  ctx.lineTo(width, height * (1 - frontHeights[width - 1]));
  ctx.lineTo(width, height);
  ctx.closePath();

  const frontGrad = ctx.createLinearGradient(0, height * 0.46, 0, height);
  frontGrad.addColorStop(0, 'rgb(112, 65, 0)');
  frontGrad.addColorStop(0.55, 'rgb(62, 20, 0)');
  frontGrad.addColorStop(1, 'rgb(28, 0, 0)');
  ctx.fillStyle = frontGrad;
  ctx.fill();

  return canvas;
}

/**
 * Helper to sculpt an authentic flat-topped stepped New Austin sandstone mesa / butte
 * with sheer cliff cap-rock and wide eroded talus apron (never a rounded bell curve).
 */
function evaluateMesaProfile(
  u: number,
  center: number,
  capHalfWidth: number,
  heightVal: number,
  talusSpread: number,
  ledgeOffset: number,
): number {
  const d = Math.abs(u - center);
  if (d <= capHalfWidth) {
    // Crisp flat-topped sandstone plateau with tiny natural cap tilt
    return heightVal * (1.0 - (u - center) * 0.25);
  }
  const edgeDist = d - capHalfWidth;
  // Sheer upper cliff wall dropping sharply into a mid-cliff bench, then gradual talus slope
  const cliffWall = Math.exp(-Math.pow(edgeDist / (talusSpread * 0.22), 2.2)) * heightVal * 0.62;
  const talusApron = Math.exp(-Math.pow(edgeDist / talusSpread, 1.45)) * heightVal * (0.38 + ledgeOffset);
  return cliffWall + talusApron;
}

/**
 * Layer 1: Iconic New Austin / Heartlands wide stepped sandstone mesas & canyon bluffs.
 */
function buildMidMesasCanvas(width: number, height: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(width, height);
  const noiseA = createValueNoise1D(313);
  const noiseB = createValueNoise1D(419);

  const heights = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const u = x / width;
    let h = 0.16 + fbm1D(noiseA, u * 9, 4) * 0.08;

    // 1. Broad commanding sandstone mesa on the left-center (classic Twin Stack Pass silhouette)
    const leftMesa = evaluateMesaProfile(u, 0.21, 0.085, 0.21, 0.095, 0.08);
    // 2. Stepped lower shoulder flanking the left mesa
    const leftShoulder = evaluateMesaProfile(u, 0.34, 0.036, 0.115, 0.055, 0.06);
    // 3. Distant slender eroded spire / chimney rock in the central valley gap
    const spire = evaluateMesaProfile(u, 0.455, 0.011, 0.095, 0.032, 0.05);
    // 4. Sweeping wide canyon rim mesa on the right third framing the campfire below
    const rightMesa = evaluateMesaProfile(u, 0.785, 0.105, 0.205, 0.095, 0.09);

    h += Math.max(leftMesa, leftShoulder) + spire * 0.85 + rightMesa;
    // Fine stratified rock erosion micro-crags
    h += (fbm1D(noiseB, u * 54, 4) - 0.5) * 0.018;
    heights[x] = Math.max(0.12, Math.min(0.50, h));
  }

  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x < width; x += 2) {
    ctx.lineTo(x, height * (1 - heights[x]));
  }
  ctx.lineTo(width, height * (1 - heights[width - 1]));
  ctx.lineTo(width, height);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, height * 0.48, 0, height);
  grad.addColorStop(0, 'rgb(112, 62, 0)');
  grad.addColorStop(0.45, 'rgb(58, 18, 0)');
  grad.addColorStop(1, 'rgb(20, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Subtle horizontal sedimentary sandstone bands (characteristic of Red Dead's New Austin cliffs)
  for (let band = 0; band < 12; band++) {
    const y = height * (0.52 + band * 0.042);
    ctx.fillStyle = band % 2 === 0 ? 'rgba(175, 55, 0, 0.13)' : 'rgba(10, 0, 0, 0.18)';
    ctx.fillRect(0, y, width, height * 0.014);
  }

  // Soft vertical cliff couloirs & erosion shadows
  const rand = mulberry32(909);
  for (let i = 0; i < 80; i++) {
    const sx = rand() * width;
    const topY = height * (1 - heights[Math.floor(sx)]);
    const w = 6 + rand() * 24;
    const len = 28 + rand() * 110;
    const wash = ctx.createLinearGradient(sx, topY, sx, topY + len);
    if (rand() > 0.5) {
      wash.addColorStop(0, 'rgba(175, 85, 0, 0.18)');
      wash.addColorStop(1, 'rgba(175, 85, 0, 0)');
    } else {
      wash.addColorStop(0, 'rgba(10, 0, 0, 0.24)');
      wash.addColorStop(1, 'rgba(10, 0, 0, 0)');
    }
    ctx.fillStyle = wash;
    ctx.fillRect(sx - w * 0.5, topY, w, len);
  }

  // Sunlit mesa rim catchlight
  ctx.beginPath();
  for (let x = 0; x < width; x += 2) {
    const y = height * (1 - heights[x]);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(235, 195, 0, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();
  return canvas;
}

/**
 * Draws a single painterly western ponderosa pine / spruce tree silhouette.
 */
function drawPainterlyPine(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  treeHeight: number,
  treeWidth: number,
  rand: () => number,
  fillStyle: string,
  lean: number,
): void {
  const tiers = 5 + Math.floor(rand() * 4);
  ctx.fillStyle = fillStyle;

  ctx.beginPath();
  ctx.moveTo(x - treeWidth * 0.065, baseY + 6);
  ctx.lineTo(x + treeWidth * 0.065, baseY + 6);
  ctx.lineTo(x + lean * 0.6 + treeWidth * 0.018, baseY - treeHeight * 0.88);
  ctx.lineTo(x + lean * 0.6 - treeWidth * 0.018, baseY - treeHeight * 0.88);
  ctx.closePath();
  ctx.fill();

  for (let t = 0; t < tiers; t++) {
    const frac = t / tiers;
    const tierBottom = baseY - treeHeight * (0.15 + frac * 0.70);
    const tierTop = tierBottom - treeHeight * (0.27 - frac * 0.12);
    const span = treeWidth * (0.50 - frac * 0.36) * (0.85 + rand() * 0.30);
    const cx = x + lean * frac;

    ctx.beginPath();
    ctx.moveTo(cx, tierTop);
    ctx.lineTo(cx + span * 0.58, tierBottom - (tierBottom - tierTop) * 0.35);
    ctx.lineTo(cx + span, tierBottom + rand() * 3.5);
    ctx.lineTo(cx + span * 0.28, tierBottom - 2.5);
    ctx.lineTo(cx, tierBottom + 2);
    ctx.lineTo(cx - span * 0.28, tierBottom - 2.5);
    ctx.lineTo(cx - span, tierBottom + rand() * 3.5);
    ctx.lineTo(cx - span * 0.58, tierBottom - (tierBottom - tierTop) * 0.35);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Layer 2: Mid-near rolling pine ridge, dense ponderosa tree-line, and distant frontier ranch windmill.
 */
function buildNearPinesCanvas(width: number, height: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(width, height);
  const noiseA = createValueNoise1D(521);
  const rand = mulberry32(1899);

  const heights = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const u = x / width;
    const leftHill = Math.exp(-Math.pow((u - 0.11) / 0.27, 2)) * 0.135;
    const rightHill = Math.exp(-Math.pow((u - 0.89) / 0.23, 2)) * 0.115;
    const midRoll = fbm1D(noiseA, u * 7.5, 4) * 0.085;
    heights[x] = Math.max(0.09, Math.min(0.36, 0.105 + leftHill + rightHill + midRoll));
  }

  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x < width; x += 2) {
    ctx.lineTo(x, height * (1 - heights[x]));
  }
  ctx.lineTo(width, height * (1 - heights[width - 1]));
  ctx.lineTo(width, height);
  ctx.closePath();

  const hillGrad = ctx.createLinearGradient(0, height * 0.55, 0, height);
  hillGrad.addColorStop(0, 'rgb(84, 58, 12)');
  hillGrad.addColorStop(0.5, 'rgb(40, 22, 0)');
  hillGrad.addColorStop(1, 'rgb(16, 0, 0)');
  ctx.fillStyle = hillGrad;
  ctx.fill();

  // Weathered frontier ranch windmill silhouette on the far-left bluff
  const wmX = Math.floor(width * 0.155);
  const wmBaseY = height * (1 - heights[wmX]) + 4;
  ctx.strokeStyle = 'rgb(94, 82, 8)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(wmX - 9, wmBaseY);
  ctx.lineTo(wmX - 2.5, wmBaseY - 44);
  ctx.lineTo(wmX + 2.5, wmBaseY - 44);
  ctx.lineTo(wmX + 9, wmBaseY);
  ctx.moveTo(wmX - 6.5, wmBaseY - 15);
  ctx.lineTo(wmX + 6.5, wmBaseY - 15);
  ctx.moveTo(wmX - 4.5, wmBaseY - 30);
  ctx.lineTo(wmX + 4.5, wmBaseY - 30);
  ctx.stroke();

  const hubY = wmBaseY - 47;
  ctx.lineWidth = 1.5;
  for (let b = 0; b < 8; b++) {
    const ang = (b / 8) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.moveTo(wmX, hubY);
    ctx.lineTo(wmX + Math.cos(ang) * 13, hubY + Math.sin(ang) * 13);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgb(94, 82, 16)';
  ctx.beginPath();
  ctx.moveTo(wmX + 3, hubY);
  ctx.lineTo(wmX + 16, hubY - 3.5);
  ctx.lineTo(wmX + 16, hubY + 3.5);
  ctx.closePath();
  ctx.fill();

  // Dense multi-depth ponderosa pine forest cresting the rolling foothills
  const treeCount = 215;
  for (let i = 0; i < treeCount; i++) {
    const u = i / treeCount + (rand() - 0.5) * 0.011;
    const clampedU = Math.max(0.002, Math.min(0.998, u));
    if (Math.abs(clampedU - 0.155) < 0.015) continue;
    const valleyDip = 1.0 - Math.exp(-Math.pow((clampedU - 0.53) / 0.12, 2)) * 0.58;

    const tx = clampedU * width;
    const groundY = height * (1 - heights[Math.floor(tx)]);
    const treeH = (22 + rand() * 52) * valleyDip;
    const treeW = treeH * (0.34 + rand() * 0.18);
    const lean = (rand() - 0.5) * 5;

    const fireProx = Math.exp(-Math.pow((clampedU - FOREGROUND_ANCHORS.campfireU) / 0.22, 2));
    const rShade = Math.floor(42 + rand() * 44);
    const gRim = Math.floor(36 + fireProx * 125 + rand() * 26);
    const bSway = Math.floor(65 + rand() * 70);

    drawPainterlyPine(
      ctx,
      tx,
      groundY + 5,
      treeH,
      treeW,
      rand,
      `rgb(${rShade}, ${gRim}, ${bSway})`,
      lean,
    );
  }

  return canvas;
}

/**
 * Draws an angular, hand-sculpted western rock outcrop / crag (never a smooth spherical oval).
 */
function drawAngularRockOutcrop(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  rockW: number,
  rockH: number,
  fireDirection: 'left' | 'right',
): void {
  const pts: [number, number][] = [
    [cx - rockW * 0.54, baseY + 12],
    [cx - rockW * 0.48, baseY - rockH * 0.36],
    [cx - rockW * 0.26, baseY - rockH * 0.88],
    [cx + rockW * 0.05, baseY - rockH * 1.0],
    [cx + rockW * 0.30, baseY - rockH * 0.72],
    [cx + rockW * 0.48, baseY - rockH * 0.32],
    [cx + rockW * 0.55, baseY + 12],
  ];

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();

  ctx.fillStyle = 'rgb(24, 16, 0)';
  ctx.fill();
  ctx.clip();

  // Sharp angular catchlight facet facing the campfire
  ctx.beginPath();
  if (fireDirection === 'left') {
    ctx.moveTo(cx - rockW * 0.52, baseY + 12);
    ctx.lineTo(cx - rockW * 0.48, baseY - rockH * 0.36);
    ctx.lineTo(cx - rockW * 0.26, baseY - rockH * 0.88);
    ctx.lineTo(cx - rockW * 0.05, baseY - rockH * 0.96);
    ctx.lineTo(cx - rockW * 0.14, baseY - rockH * 0.28);
    ctx.lineTo(cx - rockW * 0.24, baseY + 12);
  } else {
    ctx.moveTo(cx + rockW * 0.52, baseY + 12);
    ctx.lineTo(cx + rockW * 0.48, baseY - rockH * 0.32);
    ctx.lineTo(cx + rockW * 0.30, baseY - rockH * 0.72);
    ctx.lineTo(cx + rockW * 0.05, baseY - rockH * 1.0);
    ctx.lineTo(cx + rockW * 0.12, baseY - rockH * 0.24);
    ctx.lineTo(cx + rockW * 0.26, baseY + 12);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(160, 225, 0, 0.55)';
  ctx.fill();
  ctx.restore();
}

/**
 * Draws an organic clustered tuft of western prairie grass & sagebrush plumes.
 */
function drawPrairieGrassTuft(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  fireProx: number,
  rand: () => number,
): void {
  const blades = 5 + Math.floor(rand() * 5);
  const gMask = Math.floor(34 + fireProx * 215);
  const rShade = Math.floor(32 + fireProx * 125 + rand() * 25);

  for (let b = 0; b < blades; b++) {
    const spread = ((b / (blades - 1)) - 0.5) * 2.0;
    const bladeH = (11 + rand() * 17) * scale * (1.0 - Math.abs(spread) * 0.22);
    const tipX = cx + spread * (10 + rand() * 11) * scale;
    const ctrlX = cx + spread * 4 * scale;
    const ctrlY = baseY - bladeH * 0.58;

    ctx.strokeStyle = `rgb(${rShade}, ${gMask}, 235)`;
    ctx.lineWidth = 0.9 + rand() * 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + spread * 2.5, baseY + 3);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, baseY - bladeH);
    ctx.stroke();
  }
}

/**
 * Layer 3: Foreground rocky camp overlook, weathered timber lantern post,
 * stacked campfire logs, hearth stones, camp log seat, angular rock crags, and tufted prairie grass.
 * Keeps the upper-left completely clean so the Now Playing parchment strip sits over open sky!
 */
function buildForegroundCampCanvas(width: number, height: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(width, height);
  const noiseA = createValueNoise1D(1899);
  const rand = mulberry32(4242);

  const ground = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const u = x / width;
    const leftOutcrop = Math.exp(-Math.pow((u - 0.04) / 0.15, 2)) * 0.135;
    const campShelf = Math.exp(-Math.pow((u - 0.72) / 0.23, 2)) * 0.068;
    const rightSlope = Math.exp(-Math.pow((u - 0.97) / 0.14, 2)) * 0.085;
    const crags = (fbm1D(noiseA, u * 22, 4) - 0.5) * 0.022;

    ground[x] = Math.max(0.045, Math.min(0.28, 0.065 + leftOutcrop + campShelf + rightSlope + crags));
  }

  // Paint foreground rocky terrain silhouette
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x < width; x += 2) {
    ctx.lineTo(x, height * (1 - ground[x]));
  }
  ctx.lineTo(width, height * (1 - ground[width - 1]));
  ctx.lineTo(width, height);
  ctx.closePath();

  const terrainGrad = ctx.createLinearGradient(0, height * 0.72, 0, height);
  terrainGrad.addColorStop(0, 'rgb(64, 52, 0)');
  terrainGrad.addColorStop(0.45, 'rgb(28, 18, 0)');
  terrainGrad.addColorStop(1, 'rgb(10, 0, 0)');
  ctx.fillStyle = terrainGrad;
  ctx.fill();

  // Warm campfire ground light wash on camp terrace (G channel)
  ctx.save();
  ctx.clip();
  const fireX = width * FOREGROUND_ANCHORS.campfireU;
  const fireY = height * (1 - FOREGROUND_ANCHORS.campfireV);
  const groundWash = ctx.createRadialGradient(fireX, fireY + 8, 8, fireX, fireY + 26, width * 0.26);
  groundWash.addColorStop(0, 'rgba(205, 255, 0, 0.95)');
  groundWash.addColorStop(0.42, 'rgba(130, 185, 0, 0.54)');
  groundWash.addColorStop(1, 'rgba(30, 0, 0, 0)');
  ctx.fillStyle = groundWash;
  ctx.fillRect(0, height * 0.65, width, height * 0.35);
  ctx.restore();

  // Graceful weathered western pine framing the bottom-left cliff corner (stays well clear of top-left Now Playing strip!)
  const leftPineX = width * 0.032;
  const leftPineBaseY = height * (1 - ground[Math.floor(leftPineX)]) + 14;
  drawPainterlyPine(ctx, leftPineX, leftPineBaseY, 178, 78, rand, 'rgb(22, 20, 48)', 4);
  drawPainterlyPine(ctx, width * 0.072, leftPineBaseY + 12, 118, 54, rand, 'rgb(26, 24, 58)', -3);

  // Hand-sculpted angular foreground rock outcrops (left & right flanks)
  const leftRockX = width * 0.12;
  drawAngularRockOutcrop(ctx, leftRockX, height * (1 - ground[Math.floor(leftRockX)]) + 6, 74, 30, 'right');
  const rightRockX = width * 0.875;
  drawAngularRockOutcrop(ctx, rightRockX, height * (1 - ground[Math.floor(rightRockX)]) + 6, 86, 36, 'left');
  const farRightRockX = width * 0.94;
  drawAngularRockOutcrop(ctx, farRightRockX, height * (1 - ground[Math.floor(farRightRockX)]) + 8, 64, 28, 'left');

  // Weathered camp log seat & wooden supply crate to the left of the campfire (u ≈ 0.635)
  const seatX = width * 0.632;
  const seatY = height * (1 - ground[Math.floor(seatX)]) + 3;
  ctx.fillStyle = 'rgb(30, 92, 0)';
  ctx.beginPath();
  ctx.roundRect(seatX - 28, seatY - 11, 56, 12, 4);
  ctx.fill();
  ctx.fillStyle = 'rgb(175, 250, 0)';
  ctx.fillRect(seatX + 14, seatY - 10, 14, 9);

  // Stacked split-log campfire teepee + stone hearth ring at FOREGROUND_ANCHORS.campfireU
  const pitBaseY = height * (1 - FOREGROUND_ANCHORS.campfireV) + 10;

  const drawLog = (x1: number, y1: number, x2: number, y2: number, w: number) => {
    ctx.strokeStyle = 'rgb(52, 220, 0)';
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = 'rgb(195, 255, 0)';
    ctx.lineWidth = w * 0.35;
    ctx.beginPath();
    ctx.moveTo(x1 + (x2 - x1) * 0.25, y1 + (y2 - y1) * 0.25);
    ctx.lineTo(x1 + (x2 - x1) * 0.75, y1 + (y2 - y1) * 0.75);
    ctx.stroke();
  };
  drawLog(fireX - 25, pitBaseY + 2, fireX + 15, pitBaseY - 17, 6.2);
  drawLog(fireX + 23, pitBaseY + 2, fireX - 13, pitBaseY - 18, 6.2);
  drawLog(fireX - 17, pitBaseY + 4, fireX + 21, pitBaseY - 7, 5.2);

  // Ring of hearth stones around the campfire base
  const stoneOffsets = [-27, -18, -9, 0, 10, 19, 28];
  for (const dx of stoneOffsets) {
    const sy = pitBaseY + 4 + (Math.abs(dx) < 12 ? 2.5 : 0);
    ctx.fillStyle = 'rgb(44, 198, 0)';
    ctx.beginPath();
    ctx.ellipse(fireX + dx, sy, 6.2, 4.2, dx * 0.02, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-hewn timber camp post & hanging wrought-iron storm lantern at FOREGROUND_ANCHORS.lanternU
  const lanternX = width * FOREGROUND_ANCHORS.lanternU;
  const lanternY = height * (1 - FOREGROUND_ANCHORS.lanternV);
  const postX = lanternX + 23;
  const postBaseY = height * (1 - ground[Math.floor(postX)]) + 16;
  const postTopY = lanternY - 24;

  ctx.fillStyle = 'rgb(34, 82, 0)';
  ctx.beginPath();
  ctx.moveTo(postX - 5, postBaseY);
  ctx.lineTo(postX + 6, postBaseY);
  ctx.lineTo(postX + 4, postTopY);
  ctx.lineTo(postX - 4, postTopY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgb(175, 255, 0)';
  ctx.fillRect(postX - 5, postTopY + 4, 2.5, postBaseY - postTopY - 8);

  ctx.strokeStyle = 'rgb(50, 178, 0)';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(postX + 4, postTopY + 7);
  ctx.lineTo(lanternX - 4, postTopY + 10);
  ctx.stroke();

  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(postX - 2, postTopY + 22);
  ctx.lineTo(lanternX + 9, postTopY + 9);
  ctx.stroke();

  // Iron hook & hanging storm lantern housing
  ctx.strokeStyle = 'rgb(45, 210, 26)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(lanternX, postTopY + 10);
  ctx.lineTo(lanternX, lanternY - 11);
  ctx.stroke();

  ctx.fillStyle = 'rgb(32, 198, 26)';
  ctx.beginPath();
  ctx.moveTo(lanternX - 7.5, lanternY - 5.5);
  ctx.lineTo(lanternX + 7.5, lanternY - 5.5);
  ctx.lineTo(lanternX + 4, lanternY - 12);
  ctx.lineTo(lanternX - 4, lanternY - 12);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.roundRect(lanternX - 6.5, lanternY + 6.5, 13, 4.5, 2);
  ctx.fill();

  ctx.strokeStyle = 'rgb(36, 212, 26)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(lanternX - 5.5, lanternY - 5.5);
  ctx.lineTo(lanternX - 5.5, lanternY + 6.5);
  ctx.moveTo(lanternX + 5.5, lanternY - 5.5);
  ctx.lineTo(lanternX + 5.5, lanternY + 6.5);
  ctx.stroke();

  // Clustered organic western prairie grass tufts & sagebrush along the overlook crest
  const tuftCount = 68;
  for (let i = 0; i < tuftCount; i++) {
    const u = 0.02 + (i / tuftCount) * 0.96 + (rand() - 0.5) * 0.015;
    // Keep immediate firepit stone ring & bench area clean
    if (Math.abs(u - FOREGROUND_ANCHORS.campfireU) < 0.042) continue;
    if (Math.abs(u - 0.632) < 0.022) continue;
    const gx = Math.max(4, Math.min(width - 4, u * width));
    const gy = height * (1 - ground[Math.floor(gx)]) + 3;
    const fireProx = Math.exp(-Math.pow((u - FOREGROUND_ANCHORS.campfireU) / 0.16, 2));
    const scale = 0.65 + rand() * 0.72;
    drawPrairieGrassTuft(ctx, gx, gy, scale, fireProx, rand);
  }

  return canvas;
}

export function createRidgeTextureSet(maxAnisotropy = 4): RidgeTextureSet {
  // 1536x512 RGBA8 = ~4.2 MB per texture with mipmaps (~16.8 MB total VRAM for all 4 layers)
  const width = 1536;
  const height = 512;

  const farMountains = finalizeTexture(buildFarMountainsCanvas(width, height), maxAnisotropy);
  const midMesas = finalizeTexture(buildMidMesasCanvas(width, height), maxAnisotropy);
  const nearPines = finalizeTexture(buildNearPinesCanvas(width, height), maxAnisotropy);
  const foregroundCamp = finalizeTexture(buildForegroundCampCanvas(width, height), maxAnisotropy);

  const estimatedVramMB = Number(((4 * width * height * 4 * 1.33) / (1024 * 1024)).toFixed(1));

  return {
    farMountains,
    midMesas,
    nearPines,
    foregroundCamp,
    estimatedVramMB,
    dispose: () => {
      farMountains.dispose();
      midMesas.dispose();
      nearPines.dispose();
      foregroundCamp.dispose();
    },
  };
}
