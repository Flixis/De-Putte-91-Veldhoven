import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  createWoodPlankMaterial,
  createWoodFurnitureMaterial,
  createButcherBlockMaterial,
  createFabricMaterial,
  createPlasterMaterial,
  createBrushedMetalMaterial,
  disposeMaterial,
} from './materials.js';
import { createProceduralItemGroup as createLegacyItemGroup } from './additions-builder.js';
import { dimmerFlux, warmDim } from './lamp-light.js';
import { addKitchenModel } from './kitchen-models.js';
import { addLoungeModel } from './lounge-models.js';

// ---------------------------------------------------------------------------
// Deterministic PRNG & Geometry / Canvas Helpers
// ---------------------------------------------------------------------------

function createSeededRandom(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tintHex(hex, factor = 0.85) {
  const c = new THREE.Color(hex || '#c8bfb2');
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function registerLocalTexture(ctx, tex) {
  if (ctx?.localTextures && tex) {
    ctx.localTextures.push(tex);
  }
  return tex;
}

function safeRoundedBox(w, h, d, segments = 3, radius = 0.015) {
  const sw = Math.max(0.002, w);
  const sh = Math.max(0.002, h);
  const sd = Math.max(0.002, d);
  const maxR = Math.min(sw, sh, sd) * 0.45;
  const r = Math.max(0.0004, Math.min(radius, maxR));
  return new RoundedBoxGeometry(sw, sh, sd, segments, r);
}

function addBox(parent, w, h, d, x, y, z, mat, castShadow = true) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.001, w), Math.max(0.001, h), Math.max(0.001, d)),
    mat
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addRoundedBox(parent, w, h, d, x, y, z, mat, radius = 0.015, segments = 3, castShadow = true) {
  const mesh = new THREE.Mesh(safeRoundedBox(w, h, d, segments, radius), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addHandleBar(parent, width, thickness, depth, x, y, z, mat, vertical = false, dirZ = 1) {
  const standoffLen = Math.max(0.010, depth * 0.75);
  const barThick = Math.max(0.007, thickness);
  if (vertical) {
    addRoundedBox(parent, barThick, width, barThick, x, y, z + dirZ * standoffLen, mat, barThick * 0.35, 2, false);
    const offset = Math.max(0.02, width * 0.38);
    [-offset, offset].forEach((oy) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(barThick * 0.38, barThick * 0.38, standoffLen, 8),
        mat
      );
      post.rotation.x = Math.PI / 2;
      post.position.set(x, y + oy, z + dirZ * (standoffLen / 2));
      parent.add(post);
    });
  } else {
    addRoundedBox(parent, width, barThick, barThick, x, y, z + dirZ * standoffLen, mat, barThick * 0.35, 2, false);
    const offset = Math.max(0.02, width * 0.38);
    [-offset, offset].forEach((ox) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(barThick * 0.38, barThick * 0.38, standoffLen, 8),
        mat
      );
      post.rotation.x = Math.PI / 2;
      post.position.set(x + ox, y, z + dirZ * (standoffLen / 2));
      parent.add(post);
    });
  }
}

/**
 * Smoothly tapered wooden trunk / branch tube along a CatmullRomCurve3.
 */
function createTaperedTubeGeometry(curve, tubularSegments = 18, radiusStart = 0.022, radiusEnd = 0.006, radialSegments = 8) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const uvs = [];
  const indices = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    const r = radiusStart + (radiusEnd - radiusStart) * Math.pow(t, 0.85);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);
      n.copy(N).multiplyScalar(cosV * r);
      b.copy(B).multiplyScalar(sinV * r);
      positions.push(p.x + n.x + b.x, p.y + n.y + b.y, p.z + n.z + b.z);
      uvs.push(j / radialSegments, t * 3.0);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const bIdx = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, bIdx, d);
      indices.push(bIdx, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved lanceolate olive / ficus leaf BufferGeometry with subtle longitudinal arch and midrib V-cup.
 */
function createOliveLeafGeometry(length = 0.088, width = 0.030) {
  const segsL = 6;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segsL; i++) {
    const t = i / segsL; // 0 = petiole base, 1 = pointed tip
    const z = t * length;
    // Pointed organic leaf silhouette
    const halfW = width * 0.5 * Math.sin(Math.pow(t, 0.82) * Math.PI);
    // Gentle arch rising then drooping slightly at tip
    const archY = Math.sin(t * Math.PI) * length * 0.14 - t * t * length * 0.10;
    const cupY = halfW * 0.22;

    // Left edge, center midrib, right edge
    positions.push(-halfW, archY + cupY, z);
    uvs.push(0, t);
    positions.push(0, archY, z);
    uvs.push(0.5, t);
    positions.push(halfW, archY + cupY, z);
    uvs.push(1, t);
  }

  for (let i = 0; i < segsL; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    // Left half
    indices.push(row + 0, next + 0, row + 1);
    indices.push(row + 1, next + 0, next + 1);
    // Right half
    indices.push(row + 1, next + 1, row + 2);
    indices.push(row + 2, next + 1, next + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth undulating wave-pleated curtain fabric panel BufferGeometry.
 */
function createWaveCurtainGeometry(width, height, pleats = 5.5, depth = 0.044, segsX = 84, segsY = 22) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY; // 0 = bottom hem, 1 = top rod header
    const y = (v - 0.5) * height;
    // Subtle natural gravity widening toward floor hem
    const amp = depth * (1.10 - 0.20 * v);
    const flare = 1.0 + (1.0 - v) * 0.045;
    const sway = Math.sin(v * Math.PI) * 0.008;

    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const x = (u - 0.5) * width * flare;
      const wave = Math.sin(u * pleats * Math.PI * 2) * amp;
      const subWave = Math.sin(u * pleats * Math.PI * 4 + 0.6) * amp * 0.10 * (1 - v);
      const z = wave + subWave + sway;

      positions.push(x, y, z);
      uvs.push(u * 1.4, v * 3.4);
    }
  }

  const stride = segsX + 1;
  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth ceramic planter pot LatheGeometry with footed base, subtle belly, rolled rim, and inner lip.
 */
function createCeramicPotGeometry(bottomR, bellyR, topR, height, segments = 32) {
  const rimT = Math.max(0.010, topR * 0.085);
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(bottomR * 0.92, 0),
    new THREE.Vector2(bottomR, height * 0.04),
    new THREE.Vector2(bottomR + (bellyR - bottomR) * 0.55, height * 0.28),
    new THREE.Vector2(bellyR, height * 0.62),
    new THREE.Vector2(topR + rimT * 0.25, height * 0.90),
    new THREE.Vector2(topR + rimT * 0.35, height * 0.97),
    new THREE.Vector2(topR, height),
    new THREE.Vector2(topR - rimT, height),
    new THREE.Vector2(topR - rimT * 1.15, height * 0.94),
    new THREE.Vector2(topR - rimT * 1.25, height * 0.78),
  ];
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * Sculpted ceramic vase LatheGeometry.
 */
function createVaseGeometry(baseR, bellyR, neckR, height, segments = 24) {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(baseR, 0),
    new THREE.Vector2(bellyR, height * 0.36),
    new THREE.Vector2(bellyR * 0.88, height * 0.64),
    new THREE.Vector2(neckR, height * 0.84),
    new THREE.Vector2(neckR * 1.18, height * 0.97),
    new THREE.Vector2(neckR * 1.05, height),
    new THREE.Vector2(neckR * 0.82, height),
    new THREE.Vector2(neckR * 0.78, height * 0.82),
  ];
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * Beveled round oak tabletop LatheGeometry with bullnose/chamfered rim.
 */
function createRoundTabletopGeometry(radius, thickness, segments = 40) {
  const bevel = Math.min(0.006, thickness * 0.24);
  const halfT = thickness / 2;
  const pts = [
    new THREE.Vector2(0.001, -halfT),
    new THREE.Vector2(radius - bevel * 1.4, -halfT),
    new THREE.Vector2(radius - bevel * 0.3, -halfT + bevel * 0.6),
    new THREE.Vector2(radius, -halfT + bevel * 1.3),
    new THREE.Vector2(radius, halfT - bevel),
    new THREE.Vector2(radius - bevel * 0.45, halfT - bevel * 0.2),
    new THREE.Vector2(radius - bevel * 1.2, halfT),
    new THREE.Vector2(0.001, halfT),
  ];
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * GLADOM hollow raised-rim steel tray top LatheGeometry.
 */
function createRaisedRimTrayGeometry(radius, rimHeight = 0.024, wallThick = 0.004, segments = 36) {
  const innerR = Math.max(0.02, radius - wallThick);
  const baseT = 0.005;
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(radius - 0.004, 0),
    new THREE.Vector2(radius, 0.004),
    new THREE.Vector2(radius, rimHeight - 0.003),
    new THREE.Vector2(radius - wallThick * 0.4, rimHeight),
    new THREE.Vector2(innerR + wallThick * 0.2, rimHeight),
    new THREE.Vector2(innerR, rimHeight - 0.003),
    new THREE.Vector2(innerR, baseT + 0.002),
    new THREE.Vector2(innerR - 0.003, baseT),
    new THREE.Vector2(0.001, baseT),
  ];
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * High-res 1024x680 modern Dutch warm painterly abstract canvas texture.
 */
function createAbstractPaintingTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');
  const rand = createSeededRandom(91042);

  // Warm unbleached linen ground
  const bgGrad = ctx.createLinearGradient(0, 0, 1024, 680);
  bgGrad.addColorStop(0, '#f6efe2');
  bgGrad.addColorStop(0.55, '#f0e5d3');
  bgGrad.addColorStop(1, '#e9dcc7');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 680);

  // Subtle linen canvas weave texture
  ctx.strokeStyle = 'rgba(135, 114, 90, 0.055)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 1024; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 680);
    ctx.stroke();
  }
  for (let y = 0; y < 680; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Soft warm sand underpainting wash on upper-left & lower-right
  ctx.save();
  ctx.fillStyle = 'rgba(216, 194, 165, 0.45)';
  ctx.beginPath();
  ctx.ellipse(270, 220, 230, 145, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(225, 206, 180, 0.42)';
  ctx.beginPath();
  ctx.ellipse(760, 490, 210, 130, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Organic terracotta semi-circle arch (layered painterly fill)
  const drawPainterlyArch = (cx, cy, r, startAng, endAng, baseColors) => {
    baseColors.forEach((col, i) => {
      ctx.save();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx + (i - 1) * 5, cy + (i - 1) * 3, r - i * 4, startAng, endAng);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  };
  drawPainterlyArch(315, 545, 225, Math.PI, 0, [
    'rgba(186, 94, 62, 0.35)',
    '#c66947',
    'rgba(208, 117, 79, 0.48)',
  ]);

  // Subtle impasto dry-brush streaks inside terracotta arch
  ctx.save();
  ctx.beginPath();
  ctx.arc(315, 545, 220, Math.PI, 0);
  ctx.clip();
  for (let i = 0; i < 48; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(235, 160, 120, 0.14)' : 'rgba(135, 55, 32, 0.12)';
    ctx.lineWidth = 3 + rand() * 8;
    const yy = 330 + rand() * 215;
    ctx.beginPath();
    ctx.moveTo(90 + rand() * 40, yy);
    ctx.quadraticCurveTo(315, yy - 18 + rand() * 36, 540 - rand() * 40, yy + (rand() - 0.5) * 20);
    ctx.stroke();
  }
  ctx.restore();

  // Warm ochre organic vertical rounded monolith on right
  ctx.save();
  ctx.fillStyle = '#d39b43';
  ctx.beginPath();
  ctx.roundRect(575, 190, 215, 360, [108, 108, 22, 22]);
  ctx.fill();
  // Painterly glaze inside ochre shape
  ctx.fillStyle = 'rgba(229, 184, 96, 0.45)';
  ctx.beginPath();
  ctx.roundRect(592, 206, 178, 324, [92, 92, 16, 16]);
  ctx.fill();
  for (let i = 0; i < 36; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(168, 112, 34, 0.12)' : 'rgba(248, 222, 154, 0.16)';
    ctx.lineWidth = 2 + rand() * 6;
    const xx = 582 + rand() * 200;
    ctx.beginPath();
    ctx.moveTo(xx, 210 + rand() * 40);
    ctx.lineTo(xx + (rand() - 0.5) * 18, 535 - rand() * 30);
    ctx.stroke();
  }
  ctx.restore();

  // Soft ivory negative-space organic pebble overlap
  ctx.save();
  ctx.fillStyle = 'rgba(245, 238, 226, 0.82)';
  ctx.beginPath();
  ctx.ellipse(530, 420, 74, 98, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sweeping burnt-sienna brushstroke with layered bristle striations
  ctx.save();
  ctx.lineCap = 'round';
  for (let b = -6; b <= 6; b++) {
    ctx.strokeStyle = b % 2 === 0 ? 'rgba(164, 68, 40, 0.42)' : 'rgba(130, 48, 26, 0.26)';
    ctx.lineWidth = 10 - Math.abs(b) * 0.7;
    ctx.beginPath();
    ctx.moveTo(118, 232 + b * 2.4);
    ctx.bezierCurveTo(320, 72 + b * 2.8, 560, 128 + b * 2.2, 745, 272 + b * 2.0);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp deep-navy accent cross-stroke echoing the living room curtains
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1e3148';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(548, 148);
  ctx.quadraticCurveTo(725, 295, 895, 185);
  ctx.stroke();
  // Fine secondary calligraphic charcoal ink accent
  ctx.strokeStyle = 'rgba(30, 49, 72, 0.75)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(185, 515);
  ctx.quadraticCurveTo(435, 365, 675, 488);
  ctx.stroke();
  ctx.restore();

  // Subtle organic paper grain speckle
  ctx.fillStyle = 'rgba(95, 76, 58, 0.04)';
  for (let i = 0; i < 1400; i++) {
    ctx.fillRect(rand() * 1024, rand() * 680, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * Shared painterly helpers for fine linen weave and organic archival paper speckle.
 */
function drawLinenWeave(ctx, w, h, step = 4, alpha = 0.05, colorRgb = '132, 114, 92') {
  ctx.save();
  ctx.strokeStyle = `rgba(${colorRgb}, ${alpha})`;
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPaperSpeckle(ctx, w, h, rand, count = 1400, color = 'rgba(95, 78, 60, 0.042)') {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const s = rand() > 0.72 ? 2.2 : 1.4;
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
  ctx.restore();
}

/**
 * High-res 1024x620 Serene Dutch Coastal / Organic Horizon Landscape (art-bedroom).
 * Calming Yin palette: misty warm-cream sky, undulating sage-green, muted eucalyptus,
 * soft clay-terracotta horizon ribbon, warm dune sand, horizontal dry-brush strokes & linen weave.
 */
function createBedroomCoastalArtTexture(ctxRegistry) {
  const W = 1024;
  const H = 620;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const rand = createSeededRandom(91102);

  // Soft misty warm-cream coastal sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  skyGrad.addColorStop(0, '#f7f2e8');
  skyGrad.addColorStop(0.52, '#efe8da');
  skyGrad.addColorStop(1, '#e4ddd0');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle luminous veiled coastal sun diffusion off-center left
  const mistGlow = ctx.createRadialGradient(340, 148, 12, 340, 148, 255);
  mistGlow.addColorStop(0, 'rgba(255, 251, 243, 0.68)');
  mistGlow.addColorStop(0.5, 'rgba(248, 240, 226, 0.28)');
  mistGlow.addColorStop(1, 'rgba(248, 240, 226, 0)');
  ctx.fillStyle = mistGlow;
  ctx.fillRect(0, 0, W, 380);

  // Soft misty horizontal cloud washes in sky
  for (let i = 0; i < 24; i++) {
    const cy = 38 + rand() * 195;
    const cx = rand() * W;
    const rx = 110 + rand() * 210;
    const ry = 12 + rand() * 26;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(182, 193, 180, 0.11)' : 'rgba(255, 252, 246, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helper for undulating painterly horizon bands with dry-brush strokes
  const drawHorizonBand = (pts, baseTop, baseBot, strokeLight, strokeDark, strokeCount = 46) => {
    const traceCurve = () => {
      ctx.beginPath();
      ctx.moveTo(-20, H + 20);
      ctx.lineTo(-20, pts[0][1]);
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        const mx = (x0 + x1) * 0.5;
        ctx.bezierCurveTo(mx, y0, mx, y1, x1, y1);
      }
      ctx.lineTo(W + 20, H + 20);
      ctx.closePath();
    };

    const minY = Math.min(...pts.map((p) => p[1]));
    const grad = ctx.createLinearGradient(0, minY, 0, Math.min(H, minY + 175));
    grad.addColorStop(0, baseTop);
    grad.addColorStop(1, baseBot);

    ctx.save();
    traceCurve();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.clip();

    // Delicate horizontal dry-brush impasto striations following the rolling strata
    ctx.lineCap = 'round';
    for (let i = 0; i < strokeCount; i++) {
      const yy = minY + 6 + rand() * 145;
      const sx = -10 + rand() * (W * 0.65);
      const len = 140 + rand() * 380;
      ctx.strokeStyle = i % 2 === 0 ? strokeLight : strokeDark;
      ctx.lineWidth = 2 + rand() * 7.5;
      ctx.beginPath();
      ctx.moveTo(sx, yy);
      ctx.quadraticCurveTo(
        sx + len * 0.5,
        yy + (rand() - 0.5) * 14,
        sx + len,
        yy + (rand() - 0.5) * 10
      );
      ctx.stroke();
    }
    ctx.restore();
  };

  // Band 1: Distant misty eucalyptus horizon ridge (#a3b09f)
  drawHorizonBand(
    [
      [0, 268],
      [230, 238],
      [510, 274],
      [780, 246],
      [1044, 264],
    ],
    '#b8c3b5',
    '#9aa996',
    'rgba(235, 240, 232, 0.24)',
    'rgba(128, 144, 126, 0.14)',
    40
  );

  // Soft sea-mist veil hugging the distant eucalyptus crest
  const veilGrad = ctx.createLinearGradient(0, 224, 0, 318);
  veilGrad.addColorStop(0, 'rgba(244, 238, 228, 0.42)');
  veilGrad.addColorStop(0.55, 'rgba(244, 238, 228, 0.16)');
  veilGrad.addColorStop(1, 'rgba(244, 238, 228, 0)');
  ctx.fillStyle = veilGrad;
  ctx.fillRect(0, 224, W, 94);

  // Band 2: Layered undulating sage-green coastal ridge (#879886)
  drawHorizonBand(
    [
      [0, 336],
      [270, 356],
      [560, 312],
      [835, 342],
      [1044, 318],
    ],
    '#93a492',
    '#788b78',
    'rgba(182, 196, 178, 0.24)',
    'rgba(92, 110, 93, 0.16)',
    58
  );

  // Band 3: Soft clay-terracotta rolling horizon ribbon
  drawHorizonBand(
    [
      [0, 412],
      [295, 392],
      [605, 434],
      [860, 408],
      [1044, 426],
    ],
    '#cf9b80',
    '#b98166',
    'rgba(236, 202, 178, 0.24)',
    'rgba(148, 88, 64, 0.15)',
    50
  );

  // Band 4: Warm Dutch dune sand foreground (#d6c5ad)
  drawHorizonBand(
    [
      [0, 488],
      [260, 508],
      [540, 472],
      [815, 502],
      [1044, 482],
    ],
    '#dfd0b9',
    '#cbb79c',
    'rgba(248, 240, 226, 0.34)',
    'rgba(176, 152, 122, 0.18)',
    64
  );

  // Gentle secondary sunlit sand fold near bottom
  drawHorizonBand(
    [
      [0, 562],
      [340, 540],
      [680, 574],
      [1044, 550],
    ],
    '#e4d7c3',
    '#d2bfa5',
    'rgba(252, 247, 237, 0.30)',
    'rgba(166, 144, 118, 0.14)',
    34
  );

  // Subtle horizontal atmospheric scumbling strokes unifying the horizons
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    const yy = 235 + rand() * 340;
    const xx = rand() * (W * 0.72);
    const len = 90 + rand() * 260;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(247, 241, 230, 0.16)' : 'rgba(135, 152, 134, 0.08)';
    ctx.lineWidth = 1.5 + rand() * 3.5;
    ctx.beginPath();
    ctx.moveTo(xx, yy);
    ctx.lineTo(xx + len, yy + (rand() - 0.5) * 4);
    ctx.stroke();
  }
  ctx.restore();

  // Tactile linen canvas weave & fine pigment grain
  drawLinenWeave(ctx, W, H, 4, 0.052, '126, 112, 95');
  drawPaperSpeckle(ctx, W, H, rand, 1500, 'rgba(104, 92, 78, 0.038)');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * High-res 1024x600 Modern Bauhaus & Motorsport Architectural Study (art-office).
 * Deep charcoal-ink (#1d2026), warm walnut/amber (#c87d41), soft cream-ivory (#f1eadf),
 * and brushed gold geometric composition with architectural arcs & sweeping GP contour motif.
 */
function createOfficeBauhausArtTexture(ctxRegistry) {
  const W = 1024;
  const H = 600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const rand = createSeededRandom(91203);

  // Soft cream-ivory studio archival ground (#f1eadf)
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#f4eee4');
  bgGrad.addColorStop(0.55, '#f1eadf');
  bgGrad.addColorStop(1, '#e8dfd0');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural cream-sand geometric ground block on right
  ctx.fillStyle = 'rgba(222, 210, 192, 0.48)';
  ctx.fillRect(584, 52, 384, 496);

  // Left-center deep charcoal-ink Bauhaus monolith (#1d2026) with crisp semicircular cutaway
  ctx.save();
  ctx.fillStyle = '#1d2026';
  ctx.beginPath();
  ctx.roundRect(56, 52, 368, 496, [12, 4, 4, 12]);
  ctx.fill();

  // Subtle matte charcoal dry-brush gouache depth inside ink block
  ctx.beginPath();
  ctx.roundRect(56, 52, 368, 496, [12, 4, 4, 12]);
  ctx.clip();
  for (let i = 0; i < 42; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(54, 60, 72, 0.20)' : 'rgba(14, 16, 20, 0.24)';
    ctx.lineWidth = 4 + rand() * 14;
    const xx = 56 + rand() * 368;
    ctx.beginPath();
    ctx.moveTo(xx, 40);
    ctx.lineTo(xx + (rand() - 0.5) * 26, 560);
    ctx.stroke();
  }
  ctx.restore();

  // Negative-space cream-ivory semicircular architectural cutout carving the charcoal block
  ctx.save();
  ctx.fillStyle = '#f1eadf';
  ctx.beginPath();
  ctx.arc(424, 212, 98, Math.PI * 0.5, Math.PI * 1.5, false);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Warm walnut/amber Bauhaus quarter-arch & lower structural block (#c87d41)
  ctx.save();
  const amberGrad = ctx.createLinearGradient(424, 280, 675, 548);
  amberGrad.addColorStop(0, '#d78c4e');
  amberGrad.addColorStop(0.55, '#c87d41');
  amberGrad.addColorStop(1, '#a9622d');
  ctx.fillStyle = amberGrad;
  ctx.beginPath();
  ctx.moveTo(424, 548);
  ctx.lineTo(424, 316);
  ctx.arc(424, 548, 232, -Math.PI * 0.5, 0, false);
  ctx.closePath();
  ctx.fill();

  // Painterly walnut grain / gouache glaze inside amber arch
  ctx.clip();
  for (let i = 0; i < 36; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 198, 144, 0.16)' : 'rgba(128, 66, 24, 0.15)';
    ctx.lineWidth = 2.5 + rand() * 7;
    const yy = 318 + rand() * 230;
    ctx.beginPath();
    ctx.moveTo(420, yy);
    ctx.lineTo(660, yy + (rand() - 0.5) * 16);
    ctx.stroke();
  }
  ctx.restore();

  // Secondary vertical Bauhaus charcoal & warm-walnut architectural columns on right
  ctx.save();
  ctx.fillStyle = '#252932';
  ctx.beginPath();
  ctx.roundRect(754, 96, 78, 412, [39, 39, 6, 6]);
  ctx.fill();

  ctx.fillStyle = '#c87d41';
  ctx.beginPath();
  ctx.roundRect(856, 274, 88, 234, [44, 44, 8, 8]);
  ctx.fill();
  ctx.restore();

  // Brushed-gold focal geometric disc balancing the upper-right
  ctx.save();
  const goldGrad = ctx.createLinearGradient(586, 128, 694, 236);
  goldGrad.addColorStop(0, '#e5c984');
  goldGrad.addColorStop(0.5, '#c9a45c');
  goldGrad.addColorStop(1, '#a7813c');
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.arc(640, 182, 54, 0, Math.PI * 2);
  ctx.fill();
  // Subtle concentric brushed-gold ring inside disc
  ctx.strokeStyle = 'rgba(248, 234, 196, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(640, 182, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Crisp minimal architectural compass arcs & Bauhaus hairline drafting geometry
  ctx.save();
  ctx.strokeStyle = 'rgba(29, 32, 38, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(424, 316, 286, -Math.PI * 0.42, Math.PI * 0.28);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(201, 164, 92, 0.58)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(640, 182, 118, Math.PI * 0.08, Math.PI * 1.38);
  ctx.stroke();

  // Crisp architectural datum lines & minimalist tick marks
  ctx.strokeStyle = 'rgba(29, 32, 38, 0.20)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(56, 316);
  ctx.lineTo(968, 316);
  ctx.moveTo(424, 52);
  ctx.lineTo(424, 548);
  ctx.stroke();

  // Crisp ivory geometric hairline arcs over the deep charcoal monolith
  ctx.strokeStyle = 'rgba(241, 234, 223, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(244, 316, 134, -Math.PI * 0.85, Math.PI * 0.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(244, 316, 94, Math.PI * 0.15, Math.PI * 1.25);
  ctx.stroke();
  ctx.restore();

  // Signature sweeping fine-line Grand-Prix circuit / aerodynamic contour motif
  const drawCircuitRibbon = (dy, strokeStyle, width) => {
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(92, 462 + dy);
    ctx.bezierCurveTo(185, 456 + dy, 212, 336 + dy, 314, 304 + dy);
    ctx.bezierCurveTo(428, 268 + dy, 456, 404 + dy, 568, 366 + dy);
    ctx.bezierCurveTo(682, 326 + dy, 678, 178 + dy, 796, 152 + dy);
    ctx.bezierCurveTo(862, 138 + dy, 914, 158 + dy, 946, 126 + dy);
    ctx.stroke();
    ctx.restore();
  };

  // Harmonic parallel aerodynamic airflow contours
  drawCircuitRibbon(-18, 'rgba(200, 125, 65, 0.50)', 1.7);
  drawCircuitRibbon(-9, 'rgba(241, 234, 223, 0.72)', 2.1);
  drawCircuitRibbon(11, 'rgba(29, 32, 38, 0.44)', 1.8);
  drawCircuitRibbon(21, 'rgba(201, 164, 92, 0.44)', 1.3);

  // Primary luminous brushed-gold sweeping GP streamline
  drawCircuitRibbon(0, '#cfa95e', 5.0);
  drawCircuitRibbon(0, 'rgba(249, 235, 194, 0.85)', 1.6);

  // Precision motorsport chicane apex ring & tangent crosshair markers
  const drawApexMarker = (ax, ay, r, ringColor, dotColor) => {
    ctx.save();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(ax, ay, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(ax, ay, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawApexMarker(314, 304, 13, '#e2c27e', '#f1eadf');
  drawApexMarker(568, 366, 11, '#1d2026', '#c9a45c');
  drawApexMarker(796, 152, 12, '#e2c27e', '#f1eadf');

  // Subtle Bauhaus calibration bars in bottom-left of charcoal monolith
  ctx.fillStyle = 'rgba(241, 234, 223, 0.55)';
  ctx.fillRect(92, 506, 46, 3.5);
  ctx.fillStyle = '#c9a45c';
  ctx.fillRect(146, 506, 18, 3.5);
  ctx.fillStyle = 'rgba(200, 125, 65, 0.85)';
  ctx.fillRect(172, 506, 10, 3.5);

  // Subtle matte lithograph tooth & fine speckle
  drawLinenWeave(ctx, W, H, 5, 0.026, '112, 102, 88');
  drawPaperSpeckle(ctx, W, H, rand, 1300, 'rgba(72, 64, 54, 0.036)');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * High-res 680x920 Welcoming Botanical Olive Branch & Terracotta Vessel Study (art-hallway).
 * Warm cotton-rag cream ground, hand-painted sculptural terracotta stoneware vase,
 * graceful arching olive branch with layered sage/olive leaves & warm shadow wash.
 */
function createHallwayBotanicalArtTexture(ctxRegistry) {
  const W = 680;
  const H = 920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const rand = createSeededRandom(91304);

  // Warm textured cotton-rag cream paper ground
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#f7f1e6');
  bgGrad.addColorStop(0.55, '#f2e9da');
  bgGrad.addColorStop(1, '#eae0ce');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle warm watercolor sand wash grounding the lower third
  const baseWash = ctx.createRadialGradient(340, 770, 30, 340, 770, 330);
  baseWash.addColorStop(0, 'rgba(216, 195, 168, 0.42)');
  baseWash.addColorStop(0.65, 'rgba(224, 206, 182, 0.18)');
  baseWash.addColorStop(1, 'rgba(224, 206, 182, 0)');
  ctx.fillStyle = baseWash;
  ctx.fillRect(0, 440, W, 480);

  // Soft sunlit wall shadow wash cast gently behind olive branch toward upper-right
  ctx.save();
  ctx.fillStyle = 'rgba(154, 140, 122, 0.11)';
  ctx.beginPath();
  ctx.ellipse(412, 348, 175, 215, 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(176, 154, 128, 0.12)';
  ctx.beginPath();
  ctx.ellipse(396, 675, 132, 92, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Soft grounding contact shadow wash under terracotta vessel
  for (let s = 0; s < 3; s++) {
    ctx.fillStyle = `rgba(116, 92, 72, ${0.14 - s * 0.035})`;
    ctx.beginPath();
    ctx.ellipse(348 + s * 10, 804, 108 + s * 28, 18 + s * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helper to evaluate a cubic Bézier point and tangent angle at t in [0, 1]
  const evalCubic = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
    const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
    return { x, y, angle: Math.atan2(dy, dx) };
  };

  // Painterly lanceolate olive leaf helper
  const drawOliveLeaf = (lx, ly, angle, len, wid, fillCol, veinCol, alpha = 0.9) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;

    // Tiny petiole stem
    ctx.strokeStyle = '#6c5c49';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len * 0.14, 0);
    ctx.stroke();

    // Lanceolate painterly leaf blade
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.moveTo(len * 0.10, 0);
    ctx.bezierCurveTo(len * 0.36, -wid * 0.95, len * 0.78, -wid * 0.68, len, 0);
    ctx.bezierCurveTo(len * 0.78, wid * 0.68, len * 0.36, wid * 0.95, len * 0.10, 0);
    ctx.closePath();
    ctx.fill();

    // Soft sunlit upper-half watercolor glaze
    ctx.fillStyle = 'rgba(232, 238, 224, 0.18)';
    ctx.beginPath();
    ctx.moveTo(len * 0.14, 0);
    ctx.bezierCurveTo(len * 0.42, -wid * 0.82, len * 0.78, -wid * 0.56, len * 0.96, 0);
    ctx.closePath();
    ctx.fill();

    // Delicate pale central midrib vein
    ctx.strokeStyle = veinCol;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(len * 0.12, 0);
    ctx.lineTo(len * 0.90, 0);
    ctx.stroke();

    ctx.restore();
  };

  // Botanical olive branches emerging from vessel neck (328, 560)
  const branches = [
    // Primary gracefully arching main olive branch sweeping high to upper-right
    {
      pts: [[328, 562], [278, 398], [338, 224], [478, 118]],
      w0: 6.2,
      w1: 2.0,
      leaves: 16,
      tStart: 0.14,
      lenBase: 56,
    },
    // Secondary branch arching toward upper-left
    {
      pts: [[316, 488], [238, 386], [184, 302], [134, 224]],
      w0: 4.6,
      w1: 1.6,
      leaves: 12,
      tStart: 0.16,
      lenBase: 50,
    },
    // Welcoming cascading lower-right sprig balancing the composition
    {
      pts: [[336, 524], [428, 492], [492, 444], [548, 390]],
      w0: 4.4,
      w1: 1.5,
      leaves: 11,
      tStart: 0.18,
      lenBase: 48,
    },
    // Inner airy mid-right twig
    {
      pts: [[312, 348], [386, 312], [448, 286], [506, 256]],
      w0: 3.4,
      w1: 1.3,
      leaves: 9,
      tStart: 0.18,
      lenBase: 44,
    },
  ];

  const leafPalette = ['#55674d', '#6b7e62', '#829478', '#98a78e', '#4a5b43', '#a6b39d'];

  // Draw tapered organic woody branches
  branches.forEach((br) => {
    const [p0, p1, p2, p3] = br.pts;
    ctx.save();
    ctx.lineCap = 'round';
    const segs = 28;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const a = evalCubic(p0, p1, p2, p3, t0);
      const b = evalCubic(p0, p1, p2, p3, t1);
      ctx.strokeStyle = i % 3 === 0 ? '#6e5e4b' : '#58493a';
      ctx.lineWidth = br.w0 + (br.w1 - br.w0) * t0;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  });

  // Back-layer muted silver-sage leaves for botanical depth
  branches.forEach((br) => {
    const [p0, p1, p2, p3] = br.pts;
    for (let i = 0; i < br.leaves; i++) {
      const t = br.tStart + ((1 - br.tStart) * i) / Math.max(1, br.leaves - 1);
      const pt = evalCubic(p0, p1, p2, p3, t);
      const side = i % 2 === 0 ? 1 : -1;
      const spread = (0.48 + rand() * 0.34) * side;
      const scale = 1.0 - t * 0.24 + (rand() - 0.5) * 0.14;
      const len = br.lenBase * scale;
      const wid = len * (0.27 + rand() * 0.05);
      const col = leafPalette[Math.floor(rand() * leafPalette.length)];
      drawOliveLeaf(pt.x, pt.y, pt.angle + spread, len, wid, col, 'rgba(222, 228, 214, 0.45)', 0.88);
    }
    // Terminal tip leaf
    const tip = evalCubic(p0, p1, p2, p3, 1.0);
    drawOliveLeaf(
      tip.x,
      tip.y,
      tip.angle + (rand() - 0.5) * 0.12,
      br.lenBase * 0.78,
      br.lenBase * 0.22,
      '#788b6e',
      'rgba(232, 238, 224, 0.5)',
      0.92
    );
  });

  // Delicate small hand-painted olives tucked near key branch axils
  const oliveSpots = [
    { br: 0, t: 0.36, side: 1, col: '#849269' },
    { br: 0, t: 0.58, side: -1, col: '#614f54' },
    { br: 0, t: 0.74, side: 1, col: '#8c9a71' },
    { br: 1, t: 0.48, side: -1, col: '#7f8d65' },
    { br: 2, t: 0.46, side: 1, col: '#5c4b50' },
    { br: 3, t: 0.54, side: -1, col: '#88966d' },
  ];
  oliveSpots.forEach(({ br, t, side, col }) => {
    const [p0, p1, p2, p3] = branches[br].pts;
    const pt = evalCubic(p0, p1, p2, p3, t);
    const ox = pt.x + Math.cos(pt.angle + side * 1.1) * 14;
    const oy = pt.y + Math.sin(pt.angle + side * 1.1) * 14;
    ctx.save();
    ctx.strokeStyle = '#635342';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(ox, oy);
    ctx.stroke();

    ctx.translate(ox, oy);
    ctx.rotate(pt.angle + side * 0.6);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(246, 244, 236, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-2.5, -1.8, 3.0, 1.8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Hand-painted sculptural terracotta stoneware vase at the base (drawn over stem bases)
  const vx = 328;
  // Sculptural stoneware loop handle on left shoulder
  ctx.save();
  ctx.strokeStyle = '#b45e3d';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(vx - 44, 594);
  ctx.bezierCurveTo(vx - 118, 598, vx - 122, 694, vx - 78, 706);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226, 152, 118, 0.48)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(vx - 50, 596);
  ctx.bezierCurveTo(vx - 110, 602, vx - 114, 688, vx - 82, 700);
  ctx.stroke();
  ctx.restore();

  // Main sculptural stoneware amphora silhouette
  const traceVase = () => {
    ctx.beginPath();
    ctx.moveTo(vx - 52, 558);
    ctx.bezierCurveTo(vx - 44, 578, vx - 46, 596, vx - 68, 616);
    ctx.bezierCurveTo(vx - 116, 662, vx - 114, 742, vx - 68, 792);
    ctx.quadraticCurveTo(vx - 58, 804, vx - 42, 804);
    ctx.lineTo(vx + 42, 804);
    ctx.quadraticCurveTo(vx + 58, 804, vx + 68, 792);
    ctx.bezierCurveTo(vx + 114, 742, vx + 116, 662, vx + 68, 616);
    ctx.bezierCurveTo(vx + 46, 596, vx + 44, 578, vx + 52, 558);
    ctx.closePath();
  };

  ctx.save();
  traceVase();
  const vaseGrad = ctx.createLinearGradient(vx - 112, 600, vx + 112, 770);
  vaseGrad.addColorStop(0, '#dd926e');
  vaseGrad.addColorStop(0.32, '#c7704c');
  vaseGrad.addColorStop(0.72, '#ad5838');
  vaseGrad.addColorStop(1, '#8b4128');
  ctx.fillStyle = vaseGrad;
  ctx.fill();
  ctx.clip();

  // Hand-thrown horizontal pottery wheel-glaze striations & warm highlights
  for (let i = 0; i < 40; i++) {
    const yy = 562 + rand() * 240;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 192, 160, 0.16)' : 'rgba(110, 46, 26, 0.14)';
    ctx.lineWidth = 2 + rand() * 6;
    ctx.beginPath();
    ctx.moveTo(vx - 120, yy);
    ctx.quadraticCurveTo(vx, yy + 7 + (rand() - 0.5) * 6, vx + 120, yy);
    ctx.stroke();
  }

  // Soft sunlit terracotta highlight cheek on upper-left belly
  const cheekGrad = ctx.createRadialGradient(vx - 46, 668, 6, vx - 46, 668, 78);
  cheekGrad.addColorStop(0, 'rgba(248, 206, 178, 0.42)');
  cheekGrad.addColorStop(1, 'rgba(248, 206, 178, 0)');
  ctx.fillStyle = cheekGrad;
  ctx.fillRect(vx - 125, 580, 170, 190);

  // Subtle kiln-fired mineral stoneware speckles
  ctx.fillStyle = 'rgba(72, 34, 22, 0.22)';
  for (let i = 0; i < 160; i++) {
    ctx.fillRect(vx - 110 + rand() * 220, 560 + rand() * 242, 1.8, 1.8);
  }
  ctx.restore();

  // Rolled terracotta mouth lip & dark shadowed interior
  ctx.save();
  ctx.fillStyle = '#53291b';
  ctx.beginPath();
  ctx.ellipse(vx, 558, 52, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cf7c58';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(vx, 558, 52, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Cotton-rag paper weave & gentle tactile grain
  drawLinenWeave(ctx, W, H, 4, 0.042, '138, 120, 98');
  drawPaperSpeckle(ctx, W, H, rand, 1450, 'rgba(102, 84, 66, 0.042)');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * High-res 680x880 Mediterranean Warm Geometric Still-Life (art-dining).
 * Warm ochre sun circle, stylized cream & rust-terracotta ceramic carafe/bowl forms,
 * delicate deep-navy botanical stem linework, and warm sand/greige overlapping organic shapes.
 */
function createDiningStillLifeArtTexture(ctxRegistry) {
  const W = 680;
  const H = 880;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const rand = createSeededRandom(91405);

  // Warm Mediterranean plaster-linen ground
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#f5eee2');
  bgGrad.addColorStop(0.55, '#efe5d4');
  bgGrad.addColorStop(1, '#e6d9c5');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Overlapping warm greige-taupe architectural arch tying to the kitchen/dining palette
  ctx.save();
  ctx.fillStyle = 'rgba(206, 194, 178, 0.78)';
  ctx.beginPath();
  ctx.roundRect(74, 108, 376, 566, [188, 188, 12, 12]);
  ctx.fill();

  // Painterly plaster brush strokes inside warm greige arch
  ctx.clip();
  for (let i = 0; i < 42; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(234, 224, 208, 0.24)' : 'rgba(164, 150, 134, 0.14)';
    ctx.lineWidth = 4 + rand() * 12;
    const xx = 74 + rand() * 376;
    ctx.beginPath();
    ctx.moveTo(xx, 108);
    ctx.lineTo(xx + (rand() - 0.5) * 28, 674);
    ctx.stroke();
  }
  ctx.restore();

  // Soft warm sand organic overlapping pebble shape on right-middle
  ctx.save();
  ctx.fillStyle = 'rgba(226, 205, 176, 0.62)';
  ctx.beginPath();
  ctx.ellipse(498, 466, 124, 152, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Luminous warm ochre sun circle in upper-right
  ctx.save();
  const sunX = 478;
  const sunY = 224;
  const sunR = 102;
  const sunGrad = ctx.createRadialGradient(sunX - 20, sunY - 18, 14, sunX, sunY, sunR);
  sunGrad.addColorStop(0, '#e8be68');
  sunGrad.addColorStop(0.65, '#d89f42');
  sunGrad.addColorStop(1, '#c68a32');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 32; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(250, 224, 156, 0.20)' : 'rgba(166, 108, 30, 0.14)';
    ctx.lineWidth = 3 + rand() * 7;
    const yy = sunY - sunR + rand() * (sunR * 2);
    ctx.beginPath();
    ctx.moveTo(sunX - sunR, yy);
    ctx.quadraticCurveTo(sunX, yy + (rand() - 0.5) * 18, sunX + sunR, yy);
    ctx.stroke();
  }
  ctx.restore();

  // Grounding warm sand & taupe tabletop band along lower quarter
  ctx.save();
  ctx.fillStyle = '#d8c5ac';
  ctx.beginPath();
  ctx.roundRect(46, 654, W - 92, 156, [18, 18, 12, 12]);
  ctx.fill();
  ctx.fillStyle = '#c5b29a';
  ctx.fillRect(46, 738, W - 92, 72);
  // Subtle dry-brush tabletop sheen
  for (let i = 0; i < 28; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 234, 218, 0.22)' : 'rgba(148, 130, 108, 0.14)';
    ctx.lineWidth = 2.5 + rand() * 6;
    const yy = 660 + rand() * 144;
    ctx.beginPath();
    ctx.moveTo(54 + rand() * 90, yy);
    ctx.lineTo(W - 54 - rand() * 90, yy);
    ctx.stroke();
  }
  ctx.restore();

  // Delicate deep-navy botanical stem linework rising from carafe across the ochre sun
  ctx.save();
  ctx.strokeStyle = '#1d3149';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Primary sweeping botanical stem
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(234, 396);
  ctx.bezierCurveTo(236, 304, 318, 224, 466, 174);
  ctx.bezierCurveTo(512, 158, 548, 132, 574, 104);
  ctx.stroke();

  // Secondary upright delicate stem
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(246, 398);
  ctx.bezierCurveTo(286, 336, 344, 312, 412, 294);
  ctx.stroke();

  // Minimalist deep-navy line-drawn botanical leaves along stems
  const drawNavyLeaf = (x, y, ang, len, wid, filled = false) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.34, -wid, len * 0.76, -wid * 0.8, len, 0);
    ctx.bezierCurveTo(len * 0.76, wid * 0.8, len * 0.34, wid, 0, 0);
    if (filled) {
      ctx.fillStyle = 'rgba(29, 49, 73, 0.88)';
      ctx.fill();
    } else {
      ctx.strokeStyle = '#1d3149';
      ctx.lineWidth = 2.3;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len * 0.86, 0);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
  };

  drawNavyLeaf(270, 314, -1.45, 52, 15, false);
  drawNavyLeaf(308, 268, -0.35, 58, 16, true);
  drawNavyLeaf(358, 226, -1.25, 56, 15, false);
  drawNavyLeaf(414, 196, -0.18, 60, 16, false);
  drawNavyLeaf(468, 173, -1.08, 54, 14, true);
  drawNavyLeaf(516, 148, -0.22, 48, 13, false);
  drawNavyLeaf(566, 110, -0.75, 44, 12, true);
  drawNavyLeaf(326, 324, 0.42, 48, 14, false);
  drawNavyLeaf(376, 306, -0.72, 46, 13, true);
  drawNavyLeaf(410, 294, -0.20, 42, 12, false);

  // Subtle floating navy seed buds
  [
    [336, 188],
    [442, 244],
    [544, 190],
  ].forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#1d3149';
    ctx.fill();
  });
  ctx.restore();

  // Soft cast shadows beneath still-life vessels
  ctx.fillStyle = 'rgba(116, 98, 80, 0.22)';
  ctx.beginPath();
  ctx.ellipse(254, 712, 92, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(446, 728, 118, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stylized tall cream ceramic carafe on left-center (cx = 238, y = 384..710)
  const cx = 238;
  // Ceramic loop handle on left
  ctx.save();
  ctx.strokeStyle = '#e5dac7';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 28, 434);
  ctx.bezierCurveTo(cx - 102, 444, cx - 108, 566, cx - 64, 594);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(166, 148, 126, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 32, 440);
  ctx.bezierCurveTo(cx - 94, 452, cx - 98, 560, cx - 68, 588);
  ctx.stroke();
  ctx.restore();

  // Carafe body
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - 34, 384);
  ctx.lineTo(cx - 26, 466);
  ctx.bezierCurveTo(cx - 88, 512, cx - 98, 636, cx - 64, 706);
  ctx.quadraticCurveTo(cx, 718, cx + 64, 706);
  ctx.bezierCurveTo(cx + 98, 636, cx + 88, 512, cx + 26, 466);
  ctx.lineTo(cx + 34, 384);
  ctx.closePath();

  const carafeGrad = ctx.createLinearGradient(cx - 92, 460, cx + 92, 690);
  carafeGrad.addColorStop(0, '#faf5ec');
  carafeGrad.addColorStop(0.45, '#f2e9da');
  carafeGrad.addColorStop(0.82, '#dfd2bd');
  carafeGrad.addColorStop(1, '#ccbda5');
  ctx.fillStyle = carafeGrad;
  ctx.fill();
  ctx.clip();

  // Soft ceramic stoneware glaze brushwork & subtle mineral flecks
  for (let i = 0; i < 28; i++) {
    const yy = 392 + rand() * 316;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 253, 248, 0.35)' : 'rgba(165, 148, 126, 0.14)';
    ctx.lineWidth = 2 + rand() * 5;
    ctx.beginPath();
    ctx.moveTo(cx - 100, yy);
    ctx.lineTo(cx + 100, yy + (rand() - 0.5) * 8);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(128, 110, 92, 0.20)';
  for (let i = 0; i < 120; i++) {
    ctx.fillRect(cx - 88 + rand() * 176, 390 + rand() * 318, 1.8, 1.8);
  }
  ctx.restore();

  // Carafe mouth rim
  ctx.fillStyle = '#5c4b3c';
  ctx.beginPath();
  ctx.ellipse(cx, 384, 34, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#efe6d6';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Stylized warm ochre & sand fruit forms nestled inside the terracotta bowl
  const bx = 442;
  ctx.save();
  // Warm ochre citrus
  const f1 = ctx.createRadialGradient(bx - 36, 566, 6, bx - 28, 574, 42);
  f1.addColorStop(0, '#edd086');
  f1.addColorStop(1, '#cf943a');
  ctx.fillStyle = f1;
  ctx.beginPath();
  ctx.arc(bx - 28, 576, 40, 0, Math.PI * 2);
  ctx.fill();

  // Warm sand-peach fig/fruit
  const f2 = ctx.createRadialGradient(bx + 32, 572, 6, bx + 38, 582, 36);
  f2.addColorStop(0, '#f3e5cf');
  f2.addColorStop(1, '#d3b895');
  ctx.fillStyle = f2;
  ctx.beginPath();
  ctx.arc(bx + 36, 582, 35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Wide stylized rust-terracotta footed ceramic bowl overlapping foreground right
  ctx.save();
  // Pedestal foot
  ctx.fillStyle = '#97452a';
  ctx.beginPath();
  ctx.moveTo(bx - 52, 694);
  ctx.lineTo(bx + 52, 694);
  ctx.lineTo(bx + 62, 726);
  ctx.lineTo(bx - 62, 726);
  ctx.closePath();
  ctx.fill();

  // Deep hemispherical bowl body
  ctx.beginPath();
  ctx.moveTo(bx - 134, 588);
  ctx.lineTo(bx + 134, 588);
  ctx.bezierCurveTo(bx + 128, 676, bx + 74, 706, bx, 706);
  ctx.bezierCurveTo(bx - 74, 706, bx - 128, 676, bx - 134, 588);
  ctx.closePath();

  const bowlGrad = ctx.createLinearGradient(bx - 134, 588, bx + 134, 695);
  bowlGrad.addColorStop(0, '#d87d5a');
  bowlGrad.addColorStop(0.4, '#bd5e3e');
  bowlGrad.addColorStop(0.8, '#9f472b');
  bowlGrad.addColorStop(1, '#853820');
  ctx.fillStyle = bowlGrad;
  ctx.fill();
  ctx.clip();

  // Painterly terracotta brush texture on bowl
  for (let i = 0; i < 28; i++) {
    const yy = 592 + rand() * 112;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(246, 186, 152, 0.18)' : 'rgba(96, 36, 18, 0.16)';
    ctx.lineWidth = 2.5 + rand() * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 140, yy);
    ctx.quadraticCurveTo(bx, yy + 10, bx + 140, yy);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp sunlit rim highlight on terracotta bowl
  ctx.strokeStyle = 'rgba(242, 182, 148, 0.58)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(bx - 132, 589);
  ctx.lineTo(bx + 132, 589);
  ctx.stroke();

  // Delicate deep-navy calligraphic accent flourish sweeping lightly across the lower composition
  ctx.save();
  ctx.strokeStyle = 'rgba(29, 49, 73, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(112, 742);
  ctx.quadraticCurveTo(324, 694, 578, 756);
  ctx.stroke();
  ctx.restore();

  // Tactile linen canvas weave & fine pigment grain
  drawLinenWeave(ctx, W, H, 4, 0.048, '132, 114, 92');
  drawPaperSpeckle(ctx, W, H, rand, 1400, 'rgba(98, 80, 62, 0.04)');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * Luminous 512x1024 studio reflection tint map for high-gloss mirrors so they catch
 * soft north daylight and warm 2700K interior bounce even at glancing angles.
 */
function createMirrorReflectionTintTexture(ctxRegistry) {
  const W = 512;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // High-key silver-glass reflection base (cool north sky top -> warm 2700K bedroom glow bottom)
  const baseGrad = ctx.createLinearGradient(0, 0, W * 0.45, H);
  baseGrad.addColorStop(0, '#eef5fc');
  baseGrad.addColorStop(0.36, '#f6f8fb');
  baseGrad.addColorStop(0.72, '#f9f5ee');
  baseGrad.addColorStop(1, '#f4ebe0');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // Soft diagonal architectural studio window-sheen highlight bands
  ctx.save();
  ctx.translate(W * 0.5, H * 0.36);
  ctx.rotate(-0.46);
  const sheen1 = ctx.createLinearGradient(0, -140, 0, 140);
  sheen1.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheen1.addColorStop(0.45, 'rgba(255, 255, 255, 0.52)');
  sheen1.addColorStop(0.58, 'rgba(255, 253, 248, 0.32)');
  sheen1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen1;
  ctx.fillRect(-W, -140, W * 2, 280);

  const sheen2 = ctx.createLinearGradient(0, 165, 0, 275);
  sheen2.addColorStop(0, 'rgba(255, 248, 236, 0)');
  sheen2.addColorStop(0.5, 'rgba(255, 248, 236, 0.36)');
  sheen2.addColorStop(1, 'rgba(255, 248, 236, 0)');
  ctx.fillStyle = sheen2;
  ctx.fillRect(-W, 165, W * 2, 110);
  ctx.restore();

  // Subtle warm 2700K bedside lamp bounce glow near lower-right
  const warmGlow = ctx.createRadialGradient(W * 0.78, H * 0.74, 18, W * 0.78, H * 0.74, 290);
  warmGlow.addColorStop(0, 'rgba(255, 241, 218, 0.34)');
  warmGlow.addColorStop(1, 'rgba(255, 241, 218, 0)');
  ctx.fillStyle = warmGlow;
  ctx.fillRect(0, 0, W, H);

  // Subtle crisp silver-bevel edge vignette
  const edgeGrad = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.32, W * 0.5, H * 0.5, H * 0.62);
  edgeGrad.addColorStop(0, 'rgba(205, 216, 228, 0)');
  edgeGrad.addColorStop(1, 'rgba(196, 208, 222, 0.16)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * Helper to create a beveled rectangular hollow frame ExtrudeGeometry centered in Z,
 * spanning x in [-w/2, +w/2], y in [0, h], with exact inner opening (w - 2*border) x (h - 2*border).
 */
function createBeveledRectFrameGeometry(
  w,
  h,
  border,
  totalDepth,
  bevelSize = 0.003,
  bevelThick = 0.003,
  bevelSegments = 2
) {
  const bs = Math.min(bevelSize, border * 0.28);
  const bt = Math.min(bevelThick, totalDepth * 0.28);
  const coreD = Math.max(0.002, totalDepth - 2 * bt);

  const ox = Math.max(0.01, w / 2 - bs);
  const oy0 = bs;
  const oy1 = Math.max(oy0 + 0.01, h - bs);

  const ix = Math.max(0.004, w / 2 - border + bs);
  const iy0 = border - bs;
  const iy1 = Math.max(iy0 + 0.01, h - border + bs);

  const shape = new THREE.Shape();
  shape.moveTo(-ox, oy0);
  shape.lineTo(ox, oy0);
  shape.lineTo(ox, oy1);
  shape.lineTo(-ox, oy1);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-ix, iy0);
  hole.lineTo(-ix, iy1);
  hole.lineTo(ix, iy1);
  hole.lineTo(ix, iy0);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: coreD,
    bevelEnabled: true,
    bevelThickness: bt,
    bevelSize: bs,
    bevelSegments,
    curveSegments: 1,
  });
  geo.translate(0, 0, -coreD / 2);
  return geo;
}

/**
 * Helper to create a semi-circular top-arched THREE.Shape (CCW) or clockwise hole THREE.Path.
 * Semi-circle centered at (0, archCenterY) with radius = halfW, straight sides down to bottomY.
 */
function createArchShape(halfW, bottomY, archCenterY) {
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, bottomY);
  shape.lineTo(halfW, bottomY);
  shape.lineTo(halfW, archCenterY);
  shape.absarc(0, archCenterY, halfW, 0, Math.PI, false);
  shape.closePath();
  return shape;
}

function createArchHolePath(halfW, bottomY, archCenterY) {
  const hole = new THREE.Path();
  hole.moveTo(-halfW, bottomY);
  hole.lineTo(-halfW, archCenterY);
  hole.absarc(0, archCenterY, halfW, Math.PI, 0, true);
  hole.lineTo(halfW, bottomY);
  hole.closePath();
  return hole;
}

/**
 * Helper to create a sculpted beveled arched frame ExtrudeGeometry centered in Z.
 * Final post-bevel outer profile spans [-outerHalfW, +outerHalfW] with bottom at outerBottomY
 * and arch apex at archCenterY + outerHalfW; inner opening spans [-innerHalfW, +innerHalfW]
 * with bottom at innerBottomY and inner arch radius innerHalfW.
 */
function createBeveledArchFrameGeometry(
  outerHalfW,
  outerBottomY,
  innerHalfW,
  innerBottomY,
  archCenterY,
  totalDepth,
  bevelSize = 0.004,
  bevelThick = 0.004,
  bevelSegments = 3,
  curveSegments = 48
) {
  const bandW = Math.max(0.003, outerHalfW - innerHalfW);
  const bs = Math.min(bevelSize, bandW * 0.28);
  const bt = Math.min(bevelThick, totalDepth * 0.28);
  const coreD = Math.max(0.0015, totalDepth - 2 * bt);

  const shape = createArchShape(outerHalfW - bs, outerBottomY + bs, archCenterY);
  const hole = createArchHolePath(innerHalfW + bs, innerBottomY - bs, archCenterY);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: coreD,
    bevelEnabled: true,
    bevelThickness: bt,
    bevelSize: bs,
    bevelSegments,
    curveSegments,
  });
  geo.translate(0, 0, -coreD / 2);
  return geo;
}

/**
 * Normalizes XY planar UVs of a ShapeGeometry or ExtrudeGeometry into [0, 1] x [0, 1].
 */
function normalizePlanarUVs(geo, minX, maxX, minY, maxY) {
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  if (!posAttr || !uvAttr) return geo;
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  for (let i = 0; i < posAttr.count; i++) {
    const u = (posAttr.getX(i) - minX) / spanX;
    const v = (posAttr.getY(i) - minY) / spanY;
    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;
  return geo;
}

/**
 * High-res 512x512 transparent silkscreen graphic overlay for ETNA KIF360ZT 60 cm induction cooktop.
 */
function createCooktopGraphicTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Subtle metallic ceramic perimeter bevel highlight
  ctx.strokeStyle = 'rgba(200, 212, 224, 0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 500);

  // Helper for crisp white induction cooking zone rings
  const drawZone = (cx, cy, r, flex = false) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.lineWidth = 3.2;
    ctx.setLineDash(flex ? [14, 8] : []);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Inner center crosshair + subtle inner ring
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.lineTo(cx + 10, cy);
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy + 10);
    ctx.stroke();
    ctx.restore();
  };

  // Left Flexzone pair (rear-left + front-left)
  drawZone(146, 138, 68, true);
  drawZone(146, 316, 68, true);

  // Flexzone bridge brackets connecting the two left zones
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 175);
  ctx.lineTo(54, 175);
  ctx.lineTo(54, 279);
  ctx.lineTo(64, 279);
  ctx.moveTo(228, 175);
  ctx.lineTo(238, 175);
  ctx.lineTo(238, 279);
  ctx.lineTo(228, 279);
  ctx.stroke();
  // Small bridge symbol
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLEX', 146, 232);

  // Right zones (large rear-right + medium front-right)
  drawZone(368, 146, 82, false);
  drawZone(368, 326, 58, false);

  // Front-center touch slider control bar
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.42)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(102, 418, 308, 44, 8);
  ctx.stroke();

  // Slider ticks
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  for (let i = 0; i < 11; i++) {
    const sx = 176 + i * 16;
    const sh = 6 + i * 1.1;
    ctx.fillRect(sx, 446 - sh, 3.2, sh);
  }
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('−', 156, 446);
  ctx.fillText('+', 356, 446);
  ctx.fillText('⏻', 124, 446);
  ctx.fillText('P', 388, 446);

  // Subtle glowing red standby LED dots for the 4 zones
  const ledCoords = [
    [182, 428],
    [226, 428],
    [286, 428],
    [330, 428],
  ];
  ledCoords.forEach(([lx, ly]) => {
    const grad = ctx.createRadialGradient(lx, ly, 1, lx, ly, 8);
    grad.addColorStop(0, 'rgba(255, 92, 92, 0.95)');
    grad.addColorStop(0.5, 'rgba(239, 68, 68, 0.55)');
    grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.arc(lx, ly, 2.3, 0, Math.PI * 2);
    ctx.fill();
  });

  // Crisp ETNA wordmark near front bezel
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  ctx.letterSpacing = '4px';
  ctx.textAlign = 'center';
  ctx.fillText('E T N A', 256, 492);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * Crisp Samsung microwave LED control panel texture (12:30 ice-blue clock + touch icons).
 */
function createMicrowavePanelTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#151920';
  ctx.fillRect(0, 0, 160, 384);

  // Glossy LED window
  ctx.fillStyle = '#090c11';
  ctx.beginPath();
  ctx.roundRect(16, 26, 128, 56, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ice-blue LED 12:30 readout
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 34px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('12:30', 80, 56);
  ctx.shadowBlur = 0;

  // Touch icon grid
  const labels = ['MW', 'GRILL', 'COMBI', 'SLIM FRY', 'DEFROST', 'ECO'];
  ctx.font = '600 11px system-ui, sans-serif';
  for (let i = 0; i < 6; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = 18 + col * 66;
    const by = 104 + row * 34;
    ctx.fillStyle = '#202630';
    ctx.beginPath();
    ctx.roundRect(bx, by, 58, 24, 4);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(labels[i], bx + 29, by + 13);
  }

  // Stop & Start bars near bottom
  ctx.fillStyle = '#262d38';
  ctx.beginPath();
  ctx.roundRect(22, 314, 116, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('STOP / ECO', 80, 327);

  ctx.fillStyle = '#1e3a5f';
  ctx.beginPath();
  ctx.roundRect(22, 346, 116, 26, 5);
  ctx.fill();
  ctx.fillStyle = '#93c5fd';
  ctx.fillText('START / +30s', 80, 360);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * Stamped rear cooling louver texture for Samsung microwave (-Z back face).
 */
function createRearMicrowaveVentsTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e5e7ea';
  ctx.fillRect(0, 0, 256, 160);

  // Subtle stamped perimeter recess border
  ctx.strokeStyle = '#c5c9cf';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 140);

  // Left cooling louver grille slots
  for (let row = 0; row < 6; row++) {
    const y = 32 + row * 14;
    ctx.fillStyle = '#68707a';
    ctx.beginPath();
    ctx.roundRect(26, y, 76, 5, 2);
    ctx.fill();
    ctx.fillStyle = '#f8f9fb';
    ctx.fillRect(26, y + 5, 76, 1.5);
  }

  // Right exhaust fan circular vent perforations
  const cx = 192;
  const cy = 78;
  for (let r = 10; r <= 34; r += 8) {
    const count = Math.round((2 * Math.PI * r) / 8);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      ctx.fillStyle = '#5c6470';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tiny spec label badge
  ctx.fillStyle = '#d4d8de';
  ctx.fillRect(108, 114, 42, 22);
  ctx.fillStyle = '#7c8591';
  ctx.fillRect(113, 119, 32, 3);
  ctx.fillRect(113, 126, 24, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * Crisp Samsung RB34C605CS9/EF upper door LED temperature display texture.
 */
function createFridgeDisplayTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#141820';
  ctx.beginPath();
  ctx.roundRect(8, 22, 240, 66, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle brushed SAMSUNG text above display
  ctx.fillStyle = 'rgba(215, 222, 230, 0.85)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('S A M S U N G', 128, 15);

  // Ice-blue temperature readouts: 3°C | -18°C
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 28px "Courier New", monospace';
  ctx.fillText('3°', 78, 63);
  ctx.fillText('-18°', 176, 63);
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.fillRect(126, 36, 2, 38);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * Crisp Beko BDFN26440MG Manhattan Grey dishwasher fascia texture.
 */
function createDishwasherFasciaTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#252a32';
  ctx.fillRect(0, 0, 512, 96);

  // Left Beko wordmark + power button
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('beko', 22, 56);

  // Subtle program buttons left of center pocket handle
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const bx = 92 + i * 24;
    ctx.beginPath();
    ctx.roundRect(bx, 38, 16, 18, 3);
    ctx.stroke();
  }

  // Right glossy LED display window with ice-blue time readout 1:45
  ctx.fillStyle = '#0c1017';
  ctx.beginPath();
  ctx.roundRect(354, 24, 92, 44, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
  ctx.stroke();

  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 26px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('1:45', 400, 55);
  ctx.shadowBlur = 0;

  // Start button circle on far right
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(476, 46, 12, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * Registers an emissive or translucent halo material with the lighting mood system.
 */
function registerEmissive(ctx, mat, role = 'led', baseOpacity = 1.0) {
  if (ctx?.emissiveAccents && mat) {
    ctx.emissiveAccents.push({ mat, role, baseOpacity });
  }
  return mat;
}

/**
 * Creates a clean 2700K warm LED diffuser material registered with `emissiveAccents`.
 */
function createWarmLedMaterial(ctx, role = 'led', baseHex = 0xfff0d6, emissiveHex = 0xffb35c) {
  const mat = new THREE.MeshStandardMaterial({
    color: baseHex,
    emissive: new THREE.Color(emissiveHex),
    emissiveIntensity: 0.14,
    roughness: 0.28,
    metalness: 0.0,
  });
  return registerEmissive(ctx, mat, role);
}

/**
 * Soft radial 2700K glow halo texture for TV bias wall-wash, underglow & lamp pools.
 */
function createRadialGlowTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(255, 206, 138, 1.0)');
  grad.addColorStop(0.32, 'rgba(255, 178, 92, 0.62)');
  grad.addColorStop(0.68, 'rgba(255, 152, 62, 0.20)');
  grad.addColorStop(1.0, 'rgba(255, 140, 48, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * Soft vertical fade-out light-beam gradient for plant uplight cone & plinth floor graze.
 */
function createBeamConeTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  // Bottom (v=0 -> canvas y=128) bright at fixture, top (v=1 -> canvas y=0) fades softly to 0
  const grad = ctx.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0.0, 'rgba(255, 205, 132, 0.92)');
  grad.addColorStop(0.28, 'rgba(255, 180, 96, 0.45)');
  grad.addColorStop(0.65, 'rgba(255, 160, 72, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 148, 56, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * Fine breathable dark woven mesh texture for ergonomic office chair backrest.
 */
function createMeshBackrestTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1d2026';
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const offset = ((y / 4) % 2) * 2;
      ctx.fillStyle = '#343944';
      ctx.fillRect((x + offset) % 128, y, 2, 2);
      ctx.fillStyle = '#121519';
      ctx.fillRect((x + offset + 2) % 128, y + 1, 1.5, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * High-res 1024x432 21:9 dark-mode studio workspace texture for the 34" ultrawide desk monitor.
 */
function createUltrawideWorkspaceTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 432;
  const ctx = canvas.getContext('2d');

  // Deep obsidian architectural night wallpaper
  const bg = ctx.createLinearGradient(0, 0, 1024, 432);
  bg.addColorStop(0, '#0a0f1a');
  bg.addColorStop(0.5, '#121826');
  bg.addColorStop(1, '#1a1622');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 432);

  // Subtle warm amber-slate atmospheric ribbon across wallpaper
  const waveGrad = ctx.createRadialGradient(540, 220, 30, 540, 220, 420);
  waveGrad.addColorStop(0, 'rgba(255, 174, 88, 0.22)');
  waveGrad.addColorStop(0.55, 'rgba(72, 108, 165, 0.14)');
  waveGrad.addColorStop(1, 'rgba(10, 15, 26, 0)');
  ctx.fillStyle = waveGrad;
  ctx.fillRect(0, 0, 1024, 432);

  // Slim translucent top status bar
  ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
  ctx.fillRect(0, 0, 1024, 22);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('Studio OS   File   Edit   View   Terminal', 14, 15);
  ctx.textAlign = 'right';
  ctx.fillText('Wi-Fi   2700K   21:42', 1010, 15);
  ctx.textAlign = 'left';

  // Left floating dark-mode IDE / code window
  ctx.fillStyle = 'rgba(17, 22, 33, 0.94)';
  ctx.beginPath();
  ctx.roundRect(26, 36, 560, 344, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.20)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Window header + traffic dots
  ctx.fillStyle = 'rgba(26, 33, 48, 0.95)';
  ctx.beginPath();
  ctx.roundRect(26, 36, 560, 26, [10, 10, 0, 0]);
  ctx.fill();
  ['#f87171', '#fbbf24', '#34d399'].forEach((c, idx) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(44 + idx * 14, 49, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
  ctx.font = '500 11px monospace';
  ctx.fillText('additions-builder.js — De-Putte-91', 98, 53);

  // Sidebar file explorer
  ctx.fillStyle = 'rgba(13, 17, 26, 0.85)';
  ctx.fillRect(27, 62, 114, 317);
  for (let i = 0; i < 11; i++) {
    ctx.fillStyle = i === 3 ? 'rgba(255, 178, 92, 0.22)' : 'transparent';
    ctx.fillRect(32, 74 + i * 24, 102, 18);
    ctx.fillStyle = i === 3 ? '#fcd34d' : 'rgba(148, 163, 184, 0.55)';
    ctx.fillRect(42, 80 + i * 24, 52 + ((i * 19) % 34), 6);
  }

  // Crisp syntax-highlighted code lines
  const tokenColors = ['#f59e0b', '#60a5fa', '#a78bfa', '#34d399', '#e2e8f0', '#94a3b8'];
  for (let row = 0; row < 16; row++) {
    const y = 78 + row * 18;
    const indent = ((row % 5) === 0 ? 0 : (row % 3 === 0 ? 2 : 1)) * 18;
    let cx = 158 + indent;
    const segs = 2 + (row % 4);
    for (let s = 0; s < segs; s++) {
      const segW = 24 + ((row * 29 + s * 43) % 72);
      if (cx + segW > 568) break;
      ctx.fillStyle = tokenColors[(row + s * 2) % tokenColors.length];
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.roundRect(cx, y, segW, 6, 3);
      ctx.fill();
      cx += segW + 10;
    }
  }
  ctx.globalAlpha = 1.0;

  // Right floating dark architectural 3D / telemetry studio dashboard window
  ctx.fillStyle = 'rgba(18, 24, 36, 0.92)';
  ctx.beginPath();
  ctx.roundRect(606, 36, 392, 344, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.20)';
  ctx.stroke();

  ctx.fillStyle = 'rgba(28, 35, 50, 0.95)';
  ctx.beginPath();
  ctx.roundRect(606, 36, 392, 26, [10, 10, 0, 0]);
  ctx.fill();
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('De Putte 91 — Floorplan & Lighting Telemetry', 622, 53);

  // Subtle floorplan schematic inside right preview panel
  ctx.strokeStyle = 'rgba(255, 184, 102, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(632, 82, 340, 152);
  ctx.beginPath();
  ctx.moveTo(760, 82);
  ctx.lineTo(760, 234);
  ctx.moveTo(860, 82);
  ctx.lineTo(860, 178);
  ctx.moveTo(760, 178);
  ctx.lineTo(972, 178);
  ctx.stroke();
  [
    [694, 152],
    [810, 130],
    [915, 132],
    [915, 206],
  ].forEach(([gx, gy]) => {
    const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, 24);
    g.addColorStop(0, 'rgba(255, 192, 108, 0.85)');
    g.addColorStop(1, 'rgba(255, 168, 72, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, 24, 0, Math.PI * 2);
    ctx.fill();
  });

  // Lower subtle audio/system telemetry curve card
  ctx.fillStyle = 'rgba(12, 16, 25, 0.88)';
  ctx.beginPath();
  ctx.roundRect(632, 252, 340, 108, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const px = 648 + (i / 32) * 308;
    const py = 312 + Math.sin(i * 0.48) * 18 + Math.cos(i * 0.21) * 12;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Translucent minimalist bottom dock
  ctx.fillStyle = 'rgba(15, 20, 32, 0.82)';
  ctx.beginPath();
  ctx.roundRect(352, 392, 320, 30, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.stroke();
  const dockColors = ['#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#38bdf8', '#fb923c', '#94a3b8'];
  dockColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(374 + i * 36, 399, 18, 16, 4);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * High-res 1024x320 32:9 super-ultrawide atmospheric night-circuit GT3 racing cockpit texture.
 */
function createSimRacingScreenTexture(ctxRegistry) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // Deep twilight-night circuit sky
  const sky = ctx.createLinearGradient(0, 0, 0, 152);
  sky.addColorStop(0, '#070b18');
  sky.addColorStop(0.65, '#121c33');
  sky.addColorStop(1, '#2d2224');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 154);

  // Subtle warm golden sunset/floodlight horizon band
  const horizonGlow = ctx.createRadialGradient(540, 146, 15, 540, 146, 380);
  horizonGlow.addColorStop(0, 'rgba(255, 172, 86, 0.42)');
  horizonGlow.addColorStop(0.5, 'rgba(210, 118, 56, 0.16)');
  horizonGlow.addColorStop(1, 'rgba(10, 14, 24, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 40, 1024, 140);

  // Dark distant grandstands & treeline silhouette
  ctx.fillStyle = '#0c111d';
  ctx.fillRect(0, 134, 1024, 24);
  ctx.fillStyle = '#151c2c';
  ctx.fillRect(140, 122, 220, 18);
  ctx.fillRect(670, 124, 210, 16);

  // Trackside 2700K floodlight towers + warm atmospheric bloom halos
  const towerPositions = [110, 260, 415, 625, 765, 910];
  towerPositions.forEach((tx, idx) => {
    const height = idx === 2 || idx === 3 ? 52 : 76;
    const ty = 140 - height;
    ctx.strokeStyle = 'rgba(65, 78, 98, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tx, 142);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    const r = idx === 2 || idx === 3 ? 28 : 42;
    const bloom = ctx.createRadialGradient(tx, ty, 2, tx, ty, r);
    bloom.addColorStop(0, 'rgba(255, 232, 184, 0.98)');
    bloom.addColorStop(0.28, 'rgba(255, 178, 92, 0.58)');
    bloom.addColorStop(1, 'rgba(255, 145, 50, 0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Circuit runoff grass & dark gravel shoulders
  ctx.fillStyle = '#10151c';
  ctx.fillRect(0, 148, 1024, 172);

  // Sweeping night asphalt circuit curving gently into right-hand apex
  const roadGrad = ctx.createLinearGradient(0, 148, 0, 320);
  roadGrad.addColorStop(0, '#171b24');
  roadGrad.addColorStop(0.5, '#1e232e');
  roadGrad.addColorStop(1, '#12161e');
  ctx.fillStyle = roadGrad;
  ctx.beginPath();
  ctx.moveTo(458, 148);
  ctx.lineTo(598, 148);
  ctx.quadraticCurveTo(750, 215, 1024, 286);
  ctx.lineTo(1024, 320);
  ctx.lineTo(0, 320);
  ctx.lineTo(0, 276);
  ctx.quadraticCurveTo(295, 205, 458, 148);
  ctx.closePath();
  ctx.fill();

  // Warm floodlight specular streaks smeared across damp night asphalt
  [360, 480, 560, 680].forEach((rx) => {
    const refl = ctx.createLinearGradient(rx, 152, rx + (rx - 512) * 0.45, 285);
    refl.addColorStop(0, 'rgba(255, 184, 96, 0.24)');
    refl.addColorStop(1, 'rgba(255, 160, 68, 0.0)');
    ctx.strokeStyle = refl;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(rx, 152);
    ctx.lineTo(rx + (rx - 512) * 0.55, 285);
    ctx.stroke();
  });

  // Crisp red-and-white racing apex kerbs on left & right circuit borders
  for (let i = 0; i < 16; i++) {
    const t0 = i / 16;
    const t1 = (i + 1) / 16;
    const lx0 = 458 * (1 - t0) + 18 * t0;
    const ly0 = 148 + t0 * 145;
    const lx1 = 458 * (1 - t1) + 18 * t1;
    const ly1 = 148 + t1 * 145;
    ctx.strokeStyle = i % 2 === 0 ? '#d43a34' : '#ece7de';
    ctx.lineWidth = 4 + t0 * 8;
    ctx.beginPath();
    ctx.moveTo(lx0, ly0);
    ctx.lineTo(lx1, ly1);
    ctx.stroke();

    const rx0 = 598 * (1 - t0) + 995 * t0;
    const ry0 = 148 + t0 * 145;
    const rx1 = 598 * (1 - t1) + 995 * t1;
    const ry1 = 148 + t1 * 145;
    ctx.strokeStyle = i % 2 === 0 ? '#ece7de' : '#d43a34';
    ctx.beginPath();
    ctx.moveTo(rx0, ry0);
    ctx.lineTo(rx1, ry1);
    ctx.stroke();
  }

  // Distant rival GT3 car glowing crimson tail-light ribbons ahead at apex
  const tailY = 166;
  ctx.fillStyle = '#090b10';
  ctx.beginPath();
  ctx.roundRect(512, tailY - 12, 46, 18, 4);
  ctx.fill();
  [520, 550].forEach((tx) => {
    const tg = ctx.createRadialGradient(tx, tailY - 3, 1, tx, tailY - 3, 16);
    tg.addColorStop(0, 'rgba(255, 68, 68, 0.95)');
    tg.addColorStop(0.5, 'rgba(220, 38, 38, 0.45)');
    tg.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(tx, tailY - 3, 16, 0, Math.PI * 2);
    ctx.fill();
  });

  // Carbon-fiber GT3 cockpit A-pillars & top sunstrip framing peripheral view
  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, 1024, 18);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(74, 0);
  ctx.lineTo(28, 320);
  ctx.lineTo(0, 320);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1024, 0);
  ctx.lineTo(950, 0);
  ctx.lineTo(996, 320);
  ctx.lineTo(1024, 320);
  ctx.closePath();
  ctx.fill();

  // Sculpted lower dark Alcantara dashboard cowl
  ctx.fillStyle = '#0b0d12';
  ctx.beginPath();
  ctx.moveTo(0, 320);
  ctx.lineTo(0, 276);
  ctx.quadraticCurveTo(512, 232, 1024, 276);
  ctx.lineTo(1024, 320);
  ctx.closePath();
  ctx.fill();

  // Centered glowing MoTeC-style GT3 digital telemetry display
  ctx.fillStyle = '#070a10';
  ctx.beginPath();
  ctx.roundRect(412, 246, 200, 64, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // RPM shift LED strip across top of telemetry dash
  const rpmColors = ['#22c55e', '#22c55e', '#22c55e', '#eab308', '#eab308', '#f97316', '#ef4444', '#ef4444'];
  rpmColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(426 + i * 22, 252, 16, 5);
  });

  // Center gear + speed + lap delta telemetry
  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('4', 512, 294);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 18px monospace';
  ctx.fillText('218', 456, 286);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.fillText('KM/H', 456, 299);
  ctx.fillStyle = '#34d399';
  ctx.font = '700 13px monospace';
  ctx.fillText('-0.24', 568, 283);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 10px monospace';
  ctx.fillText('1:42.8', 568, 299);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return registerLocalTexture(ctxRegistry, tex);
}

/**
 * True cylindrical curved screen BufferGeometry for 49" 32:9 super-ultrawide monitor.
 * By default (`facingBack = false`), front face normal points toward `-Z` (driver)
 * and edges wrap toward `-Z`, with `u = 0..1` reading cleanly left-to-right from the driver seat.
 */
function createCurvedScreenGeometry(arcWidth, height, radius, segsX = 36, segsY = 2, facingBack = false) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const totalAngle = arcWidth / radius;

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY;
    const y = (v - 0.5) * height;
    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const theta = (u - 0.5) * totalAngle;
      // u=0 -> +X (driver's left when facing +Z), u=1 -> -X (driver's right)
      const x = -radius * Math.sin(theta);
      const z = radius * Math.cos(theta) - radius;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segsX + 1;
  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      if (!facingBack) {
        indices.push(a, b, d, a, d, c);
      } else {
        indices.push(a, d, b, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Watertight closed curved slab BufferGeometry for the 49" curved monitor chassis/bezel.
 * Front surface sits at `radius` (center at z=0), rear surface sits at `radius + thickness`.
 */
function createCurvedSlabGeometry(arcWidth, height, radius, thickness, segsX = 36) {
  const positions = [];
  const indices = [];
  const totalAngle = arcWidth / radius;
  const rFront = radius;
  const rBack = radius + thickness;
  const halfH = height / 2;

  const pushQuad = (p0, p1, p2, p3) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const pt = (r, theta, y) => [
    -r * Math.sin(theta),
    y,
    r * Math.cos(theta) - rFront,
  ];

  const addCurvedFace = (r, flip) => {
    const base = positions.length / 3;
    for (let iy = 0; iy <= 1; iy++) {
      const y = iy === 0 ? -halfH : halfH;
      for (let ix = 0; ix <= segsX; ix++) {
        const theta = (ix / segsX - 0.5) * totalAngle;
        positions.push(...pt(r, theta, y));
      }
    }
    const stride = segsX + 1;
    for (let ix = 0; ix < segsX; ix++) {
      const a = base + ix;
      const b = a + 1;
      const c = base + stride + ix;
      const d = c + 1;
      if (!flip) indices.push(a, b, d, a, d, c);
      else indices.push(a, d, b, a, c, d);
    }
  };

  addCurvedFace(rFront, false);
  addCurvedFace(rBack, true);

  for (let ix = 0; ix < segsX; ix++) {
    const t0 = (ix / segsX - 0.5) * totalAngle;
    const t1 = ((ix + 1) / segsX - 0.5) * totalAngle;
    pushQuad(
      pt(rFront, t0, halfH),
      pt(rFront, t1, halfH),
      pt(rBack, t1, halfH),
      pt(rBack, t0, halfH)
    );
    pushQuad(
      pt(rBack, t0, -halfH),
      pt(rBack, t1, -halfH),
      pt(rFront, t1, -halfH),
      pt(rFront, t0, -halfH)
    );
  }

  const tL = -totalAngle * 0.5;
  const tR = totalAngle * 0.5;
  pushQuad(
    pt(rBack, tL, -halfH),
    pt(rFront, tL, -halfH),
    pt(rFront, tL, halfH),
    pt(rBack, tL, halfH)
  );
  pushQuad(
    pt(rFront, tR, -halfH),
    pt(rBack, tR, -halfH),
    pt(rBack, tR, halfH),
    pt(rFront, tR, halfH)
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Realistic hardcover book with colored spine/covers and slightly recessed cream page block.
 */
function addHardcoverBook(parent, w, h, d, x, y, z, coverMat, pageMat, rotX = 0, rotY = 0, rotZ = 0) {
  const bGrp = new THREE.Group();
  // Cover boards + spine (slightly larger than page block)
  addRoundedBox(bGrp, w, h, d, 0, 0, 0, coverMat, Math.min(0.003, w * 0.2), 2, true);
  // Cream paper block peeking from top/bottom/fore-edge
  addBox(bGrp, Math.max(0.004, w - 0.005), Math.max(0.004, h - 0.006), Math.max(0.004, d - 0.005), 0, 0, 0.0035, pageMat, false);
  bGrp.position.set(x, y, z);
  bGrp.rotation.set(rotX, rotY, rotZ);
  parent.add(bGrp);
  return bGrp;
}

/**
 * Mini ceramic pot + instanced curved botanical leaves with optional trailing vine stems.
 */
function addMiniPottedPlant(parent, x, y, z, scale = 1.0, trailing = true) {
  const pGrp = new THREE.Group();
  const potH = 0.095 * scale;
  const potMat = createPlasterMaterial('#e6dfd2', { textured: true });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x2b2017, roughness: 0.96 });

  const pot = new THREE.Mesh(
    createCeramicPotGeometry(0.036 * scale, 0.056 * scale, 0.052 * scale, potH, 20),
    potMat
  );
  pot.castShadow = true;
  pot.receiveShadow = true;
  pGrp.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044 * scale, 0.042 * scale, 0.012 * scale, 16),
    soilMat
  );
  soil.position.set(0, potH - 0.014 * scale, 0);
  pGrp.add(soil);

  const rand = createSeededRandom(Math.round((x * 131 + y * 57 + z * 97) * 1000) + 42);
  const leafGeo = createOliveLeafGeometry(0.055 * scale, 0.026 * scale);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const leafCount = trailing ? 30 : 20;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  const dummy = new THREE.Object3D();
  const palette = [
    new THREE.Color('#3b5d37'),
    new THREE.Color('#4c7544'),
    new THREE.Color('#5f8a52'),
    new THREE.Color('#324f2f'),
  ];

  // Upright leafy crown
  const crownCount = trailing ? 20 : 20;
  for (let i = 0; i < crownCount; i++) {
    const angle = (i / crownCount) * Math.PI * 2 + rand() * 0.4;
    const rad = (0.008 + rand() * 0.032) * scale;
    const ly = potH + (0.005 + rand() * 0.068) * scale;
    dummy.position.set(Math.cos(angle) * rad, ly, Math.sin(angle) * rad);
    dummy.rotation.set(
      -0.35 + (rand() - 0.5) * 0.65,
      angle + Math.PI / 2,
      (rand() - 0.5) * 0.5
    );
    const sc = 0.75 + rand() * 0.55;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, palette[i % palette.length]);
  }

  // Delicate trailing vines draping gently over front/side shelf edge
  if (trailing) {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b5835, roughness: 0.8 });
    const trailDefs = [
      { dirX: 0.35, dirZ: 0.94, len: 0.14 * scale },
      { dirX: -0.55, dirZ: 0.83, len: 0.11 * scale },
    ];
    let idx = crownCount;
    trailDefs.forEach((tr) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tr.dirX * 0.02 * scale, potH, tr.dirZ * 0.02 * scale),
        new THREE.Vector3(tr.dirX * 0.06 * scale, potH + 0.015 * scale, tr.dirZ * 0.06 * scale),
        new THREE.Vector3(tr.dirX * 0.095 * scale, potH - tr.len * 0.45, tr.dirZ * 0.095 * scale),
        new THREE.Vector3(tr.dirX * 0.11 * scale, potH - tr.len, tr.dirZ * 0.11 * scale),
      ]);
      const stem = new THREE.Mesh(createTaperedTubeGeometry(curve, 10, 0.003 * scale, 0.0015 * scale, 5), stemMat);
      pGrp.add(stem);
      const ptsPerTrail = 5;
      for (let k = 0; k < ptsPerTrail && idx < leafCount; k++) {
        const t = 0.25 + (k / (ptsPerTrail - 1)) * 0.72;
        const pt = curve.getPointAt(t);
        dummy.position.copy(pt);
        dummy.rotation.set(
          0.55 + rand() * 0.45,
          Math.atan2(tr.dirX, tr.dirZ) + (k % 2 === 0 ? 0.65 : -0.65),
          (rand() - 0.5) * 0.35
        );
        const sc = (0.85 - t * 0.28) * (0.9 + rand() * 0.25);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        inst.setColorAt(idx, palette[(idx + 1) % palette.length]);
        idx++;
      }
    });
  }

  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.castShadow = true;
  inst.receiveShadow = true;
  pGrp.add(inst);

  pGrp.position.set(x, y, z);
  parent.add(pGrp);
  return pGrp;
}

/**
 * Procedural flat-weave herringbone & geometric end-border runner textures (color + weave bump).
 * Automatically aligns stripes to the runner's short ends regardless of X/Z orientation.
 */
function createFlatWeaveRunnerTextures(ctxRegistry, baseHex = '#cfc4b4', longAlongX = true) {
  const L = 1024;
  const S = 512;
  const cw = longAlongX ? L : S;
  const ch = longAlongX ? S : L;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = cw;
  colorCanvas.height = ch;
  const c = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = cw;
  bumpCanvas.height = ch;
  const b = bumpCanvas.getContext('2d');

  const setupCtx = (ctx2d) => {
    ctx2d.save();
    if (!longAlongX) {
      ctx2d.translate(S, 0);
      ctx2d.rotate(Math.PI / 2);
    }
  };
  setupCtx(c);
  setupCtx(b);

  const baseColor = new THREE.Color(baseHex || '#cfc4b4');
  const hexInt = baseColor.getHex();
  const br = (hexInt >> 16) & 255;
  const bg = (hexInt >> 8) & 255;
  const bb = hexInt & 255;
  const clampB = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const rgb = (r, g, bl, a = 1) =>
    a < 1 ? `rgba(${clampB(r)},${clampB(g)},${clampB(bl)},${a})` : `rgb(${clampB(r)},${clampB(g)},${clampB(bl)})`;

  const rand = createSeededRandom((hexInt ^ 0x5f3759df) >>> 0);

  // Base woven ground
  c.fillStyle = rgb(br, bg, bb);
  c.fillRect(0, 0, L, S);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, L, S);

  // Fine flat-weave herringbone twill chevrons running along the runner's length (L)
  const colCount = 16;
  const colH = S / colCount; // 32 px per herringbone band
  const twillStep = 8;
  for (let ci = 0; ci < colCount; ci++) {
    const y0 = ci * colH;
    const dir = ci % 2 === 0 ? 1 : -1;
    c.save();
    b.save();
    c.beginPath();
    c.rect(0, y0, L, colH);
    c.clip();
    b.beginPath();
    b.rect(0, y0, L, colH);
    b.clip();

    for (let u = -colH; u < L + colH; u += twillStep) {
      const alt = Math.round(u / twillStep) % 2 === 0;
      const jitter = (rand() - 0.5) * 9;
      const delta = alt ? 13 + jitter : -15 + jitter;
      c.strokeStyle = rgb(br + delta, bg + delta * 0.96, bb + delta * 0.92, 0.72);
      c.lineWidth = 3.2;
      c.beginPath();
      if (dir > 0) {
        c.moveTo(u, y0);
        c.lineTo(u + colH, y0 + colH);
      } else {
        c.moveTo(u + colH, y0);
        c.lineTo(u, y0 + colH);
      }
      c.stroke();

      const bv = alt ? 172 : 96;
      b.strokeStyle = `rgb(${bv},${bv},${bv})`;
      b.lineWidth = 3.0;
      b.beginPath();
      if (dir > 0) {
        b.moveTo(u, y0);
        b.lineTo(u + colH, y0 + colH);
      } else {
        b.moveTo(u + colH, y0);
        b.lineTo(u, y0 + colH);
      }
      b.stroke();
    }
    c.restore();
    b.restore();
  }

  // Subtle organic warp & weft yarn slubs across the entire body
  for (let y = 0; y < S; y += 4) {
    const dY = (rand() - 0.5) * 14;
    c.fillStyle = rgb(br + dY, bg + dY, bb + dY, 0.24);
    c.fillRect(0, y, L, 1.5);
  }
  for (let x = 0; x < L; x += 4) {
    const dX = (rand() - 0.5) * 16;
    c.fillStyle = rgb(br + dX, bg + dX, bb + dX, 0.22);
    c.fillRect(x, 0, 1.5, S);
    const bv = clampB(128 + dX * 2.1);
    b.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    b.fillRect(x, 0, 1.5, S);
  }

  // Subtle woven selvedge side borders along the two long edges
  const sideBorder = 12;
  c.fillStyle = rgb(br * 0.87, bg * 0.86, bb * 0.84, 0.78);
  c.fillRect(0, 0, L, sideBorder);
  c.fillRect(0, S - sideBorder, L, sideBorder);
  c.fillStyle = rgb(br * 0.74, bg * 0.72, bb * 0.70, 0.65);
  c.fillRect(0, sideBorder, L, 2.5);
  c.fillRect(0, S - sideBorder - 2.5, L, 2.5);

  // Subtle darker geometric woven border stripes at both short ends
  const darkStripe = rgb(br * 0.58, bg * 0.56, bb * 0.54, 0.88);
  const midStripe = rgb(br * 0.69, bg * 0.67, bb * 0.64, 0.84);
  const lightYarn = rgb(br + 26, bg + 24, bb + 20, 0.85);
  const hemTone = rgb(br * 0.82, bg * 0.81, bb * 0.79, 0.90);

  const drawEndBorder = (fromRight) => {
    const mapX = (x, width) => (fromRight ? L - x - width : x);

    // Woven end-hem binding strip
    c.fillStyle = hemTone;
    c.fillRect(mapX(0, 22), 0, 22, S);
    b.fillStyle = '#9e9e9e';
    b.fillRect(mapX(0, 22), 0, 22, S);

    // Overcast hem stitch dashes
    c.fillStyle = lightYarn;
    const stitchX = mapX(21, 3);
    for (let y = 6; y < S - 6; y += 12) {
      c.fillRect(stitchX, y, 3, 6);
    }

    // Outer narrow accent stripe
    c.fillStyle = darkStripe;
    c.fillRect(mapX(36, 9), sideBorder, 9, S - sideBorder * 2);

    // Main geometric woven diamond-dash band
    const bandX = mapX(56, 34);
    c.fillStyle = midStripe;
    c.fillRect(bandX, sideBorder, 34, S - sideBorder * 2);
    c.fillStyle = darkStripe;
    c.fillRect(mapX(56, 4), sideBorder, 4, S - sideBorder * 2);
    c.fillRect(mapX(86, 4), sideBorder, 4, S - sideBorder * 2);

    // Repeating woven lozenge motif along the main border band
    const cx = bandX + 17;
    for (let y = sideBorder + 14; y < S - sideBorder - 10; y += 22) {
      c.fillStyle = lightYarn;
      c.beginPath();
      c.moveTo(cx, y - 7);
      c.lineTo(cx + 9, y);
      c.lineTo(cx, y + 7);
      c.lineTo(cx - 9, y);
      c.closePath();
      c.fill();

      c.fillStyle = darkStripe;
      c.fillRect(cx - 2.5, y - 2.5, 5, 5);
    }

    // Companion inner pinstripe
    c.fillStyle = darkStripe;
    c.fillRect(mapX(102, 7), sideBorder, 7, S - sideBorder * 2);

    // Re-impress fine cross-weft threads over stripes so they read as woven yarn, not paint
    for (let y = 0; y < S; y += 4) {
      c.fillStyle = rgb(br, bg, bb, 0.14);
      c.fillRect(mapX(22, 92), y, 92, 1.2);
    }
  };

  drawEndBorder(false);
  drawEndBorder(true);

  c.restore();
  b.restore();

  const mapTex = registerLocalTexture(ctxRegistry, new THREE.CanvasTexture(colorCanvas));
  mapTex.colorSpace = THREE.SRGBColorSpace;
  mapTex.anisotropy = 8;

  const bumpTex = registerLocalTexture(ctxRegistry, new THREE.CanvasTexture(bumpCanvas));
  bumpTex.colorSpace = THREE.NoColorSpace;
  bumpTex.anisotropy = 4;

  return { map: mapTex, bumpMap: bumpTex };
}

/**
 * Fine light-filtering woven linen texture for translucent roller blinds.
 * Kept high-luminance (~0.95) so material color tinting stays accurate.
 */
function createRollerBlindFabricTexture(ctxRegistry) {
  const SIZE = 256;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const c = canvas.getContext('2d');
  const rand = createSeededRandom(44219);

  c.fillStyle = '#f6f5f2';
  c.fillRect(0, 0, SIZE, SIZE);

  // Delicate horizontal linen weft slubs
  for (let y = 0; y < SIZE; y += 3) {
    const shade = 232 + Math.round(rand() * 20);
    c.fillStyle = `rgb(${shade},${shade - 1},${shade - 3})`;
    c.fillRect(0, y, SIZE, 1.5);
  }
  // Fine vertical warp weave threads
  for (let x = 0; x < SIZE; x += 4) {
    const shade = 236 + Math.round(rand() * 16);
    c.fillStyle = `rgba(${shade},${shade},${shade - 2},0.42)`;
    c.fillRect(x, 0, 1.2, SIZE);
  }

  const tex = registerLocalTexture(ctxRegistry, new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Smooth footed stoneware centerpiece bowl LatheGeometry with rolled rim and concave cavity.
 */
function createSculptedBowlGeometry(outerR = 0.13, height = 0.09, footR = 0.058, wallT = 0.009, segments = 36) {
  const innerR = Math.max(0.02, outerR - wallT);
  const floorY = Math.max(0.012, height * 0.24);
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(footR * 0.94, 0),
    new THREE.Vector2(footR, height * 0.11),
    new THREE.Vector2(footR + (outerR - footR) * 0.48, height * 0.30),
    new THREE.Vector2(outerR * 0.94, height * 0.60),
    new THREE.Vector2(outerR, height * 0.88),
    new THREE.Vector2(outerR - wallT * 0.22, height * 0.98),
    new THREE.Vector2(outerR - wallT * 0.55, height),
    new THREE.Vector2(innerR + wallT * 0.12, height * 0.97),
    new THREE.Vector2(innerR, height * 0.84),
    new THREE.Vector2(innerR * 0.84, height * 0.52),
    new THREE.Vector2(footR * 0.72, floorY + 0.006),
    new THREE.Vector2(0.001, floorY),
  ];
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * Beveled rounded-rectangle chopping board ExtrudeGeometry with centered pill finger cutout.
 * Spans x in [-w/2, +w/2], y in [0, h], z in [-thickness/2, +thickness/2].
 */
function createChoppingBoardGeometry(w = 0.34, h = 0.24, thickness = 0.022) {
  const bevel = Math.min(0.003, thickness * 0.16);
  const hw = Math.max(0.04, w / 2 - bevel);
  const bh = Math.max(0.04, h - bevel * 2);
  const r = Math.min(0.020, hw * 0.28, bh * 0.22);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, bevel);
  shape.lineTo(hw - r, bevel);
  shape.quadraticCurveTo(hw, bevel, hw, bevel + r);
  shape.lineTo(hw, bevel + bh - r);
  shape.quadraticCurveTo(hw, bevel + bh, hw - r, bevel + bh);
  shape.lineTo(-hw + r, bevel + bh);
  shape.quadraticCurveTo(-hw, bevel + bh, -hw, bevel + bh - r);
  shape.lineTo(-hw, bevel + r);
  shape.quadraticCurveTo(-hw, bevel, -hw + r, bevel);

  // Pill-shaped finger-grip cutout near top center
  const slotW = Math.min(0.072, w * 0.24);
  const slotR = 0.011;
  const slotCY = h - 0.032;
  const straightHalf = Math.max(0.006, slotW / 2 - slotR);
  const hole = new THREE.Path();
  hole.absarc(-straightHalf, slotCY, slotR, Math.PI * 0.5, Math.PI * 1.5, false);
  hole.lineTo(straightHalf, slotCY - slotR);
  hole.absarc(straightHalf, slotCY, slotR, -Math.PI * 0.5, Math.PI * 0.5, false);
  hole.lineTo(-straightHalf, slotCY + slotR);
  shape.holes.push(hole);

  const coreDepth = Math.max(0.004, thickness - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: coreDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.translate(0, 0, -coreDepth / 2);
  normalizePlanarUVs(geo, -w / 2, w / 2, 0, h);
  geo.computeVertexNormals();
  return geo;
}

// Upholstered pill shape, optionally bent around the sitter (curve = metres the ends come forward)
function createPillGeometry(width, height, thickness, curve = 0) {
  const r = Math.min(height, width) * 0.48;
  const x = width / 2;
  const y = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(x, y - r);
  shape.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-x + r, y);
  shape.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-x, -y + r);
  shape.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  const pts = shape.getSpacedPoints(96).slice(0, -1);
  // Concentric outline rings, front then back, so the bend and the padding stay smooth
  const front = [[0, 0], [0.2, 0], [0.4, 0.01], [0.6, 0.03], [0.78, 0.08], [0.9, 0.17], [0.97, 0.31], [1, 0.5]];
  const rings = [...front, ...front.slice(0, -1).reverse().map(([k, t]) => [k, 1 - t])];
  const pos = [];
  const idx = [];
  rings.forEach(([k, t]) => {
    pts.forEach((p) => pos.push(p.x * k, p.y * k, (t - 0.5) * thickness));
  });
  const n = pts.length;
  for (let a = 0; a < rings.length - 1; a++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      idx.push(a * n + i, a * n + j, (a + 1) * n + i, a * n + j, (a + 1) * n + j, (a + 1) * n + i);
    }
  }
  for (let i = 0; i < pos.length; i += 3) pos[i + 2] += curve * (pos[i] / x) ** 2;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((v, i) => (i % 3 === 0 ? [v / width + 0.5, pos[i + 1] / height + 0.5] : [])), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Potted plant whose vines hang over the front edge (local +Z). */
function addTrailingPlant(parent, w, drop, color, seed) {
  const rnd = createSeededRandom(seed * 97);
  const pot = new THREE.Mesh(createCeramicPotGeometry(0.05, 0.066, 0.068, 0.12), new THREE.MeshStandardMaterial({ color: 0xb5653f, roughness: 0.75 }));
  pot.castShadow = true;
  parent.add(pot);
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x5a6b3a, roughness: 0.8 });
  const leaves = [0.85, 1.1, 1.4].map((k) => new THREE.MeshStandardMaterial({ color: tintHex(color, k), roughness: 0.6, side: THREE.DoubleSide }));
  const leafGeo = createOliveLeafGeometry(0.062, 0.046);
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9 - 0.5) * Math.PI * 1.15;
    const reach = 0.13 + rnd() * 0.05;
    const x = Math.sin(a) * w * 0.62;
    const fall = i % 3 === 0 ? 0.06 : drop * (0.35 + rnd() * 0.6);
    const z = Math.max(0.05, Math.cos(a) * reach + 0.06);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.1, 0),
      new THREE.Vector3(x * 0.4, 0.17, z * 0.5),
      new THREE.Vector3(x * 0.85, 0.08, z),
      new THREE.Vector3(x, 0.05 - fall * 0.5, z + 0.02),
      new THREE.Vector3(x * 1.05 + (rnd() - 0.5) * 0.04, 0.04 - fall, z + 0.01),
    ]);
    parent.add(new THREE.Mesh(createTaperedTubeGeometry(curve, 16, 0.003, 0.0015, 5), vineMat));
    const n = 7 + Math.round(fall * 18);
    for (let j = 1; j <= n; j++) {
      const leaf = new THREE.Mesh(leafGeo.clone(), leaves[Math.floor(rnd() * 3)]);
      leaf.position.copy(curve.getPointAt(j / n));
      leaf.rotation.set(0.5 + rnd() * 0.7, a + (j % 2 ? 0.9 : -0.9) + (rnd() - 0.5) * 0.5, 0, 'YXZ');
      leaf.castShadow = true;
      parent.add(leaf);
    }
  }
}

/** Wall rail with five hooks holding mugs and utensils. */
function addHookRail(parent, w, h, color) {
  const metal = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.4 });
  const wood = createWoodFurnitureMaterial('#b98d5e', { roughness: 0.6 });
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, w, 16), metal);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, h, 0.04);
  parent.add(rail);
  for (const x of [-1, 1]) addBox(parent, 0.014, 0.03, 0.045, x * w * 0.46, h, 0.02, metal);
  [-0.38, -0.19, 0, 0.19, 0.38].forEach((k, i) => {
    const x = k * w;
    addBox(parent, 0.005, 0.05, 0.005, x, h - 0.028, 0.049, metal);
    if (i < 3) {
      const glaze = new THREE.MeshStandardMaterial({ color: [0xb5653f, 0xe9dfcc, 0x4c6350][i], roughness: 0.35, side: THREE.DoubleSide });
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.075, 28, 1, true), glaze);
      mug.position.set(x + 0.01, h - 0.105, 0.055);
      const base = new THREE.Mesh(new THREE.CircleGeometry(0.034, 28), glaze);
      base.rotation.x = Math.PI / 2;
      base.position.set(x + 0.01, h - 0.142, 0.055);
      const ear = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.005, 10, 20), glaze);
      ear.position.set(x - 0.028, h - 0.1, 0.055);
      parent.add(mug, base, ear);
    } else {
      addRoundedBox(parent, 0.016, 0.19, 0.008, x, h - 0.14, 0.052, wood, 0.003, 2);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.028, 20, 14), wood);
      head.scale.set(1, 1.35, 0.3);
      head.position.set(x, h - 0.25, 0.052);
      parent.add(head);
    }
  });
}

/** Lamp glass that follows the day/evening lighting presets. */
function createGlowMaterial(ctx, color, emissiveHex, role = 'shade') {
  const mat = new THREE.MeshStandardMaterial({
    color, roughness: 0.25, emissive: new THREE.Color(emissiveHex), emissiveIntensity: 0.14,
  });
  return registerEmissive(ctx, mat, role);
}

function createHaloMaterial(ctx, strength) {
  const mat = new THREE.MeshBasicMaterial({
    map: createRadialGlowTexture(ctx), color: 0xffb35c, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  return registerEmissive(ctx, mat, 'halo', strength);
}

function addGlowDisk(parent, ctx, size) {
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(size, size), createHaloMaterial(ctx, 0.4));
  disk.rotation.x = -Math.PI / 2;
  disk.position.y = 0.004;
  parent.add(disk);
}

function addMoodLight(parent, ctx, role, x, y, z, range) {
  const light = new THREE.PointLight(0xffb45c, 0.12, range, 1.7);
  light.position.set(x, y, z);
  parent.add(light);
  ctx?.practicalLights?.push({ type: role, role, light });
}

/** LED strip against a wall: thin diffuser, glow on the wall and one soft light. */
function addMoodLedStrip(parent, w, ctx, idLower) {
  addBox(parent, w, 0.006, 0.01, 0, 0, 0.012, createWarmLedMaterial(ctx, 'led'), false);
  if (idLower.includes('cabinets')) return; // the kitchen's own under-cabinet light covers this one
  const up = idLower.includes('headboard') || idLower.includes('sofa');
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.7, up ? 1.0 : 0.7), createHaloMaterial(ctx, 0.32));
  halo.position.set(0, up ? 0.2 : -0.2, 0.004);
  parent.add(halo);
  addMoodLight(parent, ctx, up ? 'bedroom' : 'kitchen', 0, up ? 0.35 : -0.2, 0.55, 3);
}

/** White base cabinet with oak-look worktop; one door pair with drawer, or three drawers when narrow. */
function addWorktopCabinet(parent, w, d, h, plinthMat) {
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f6f4, roughness: 0.34, metalness: 0.03 });
  const oak = createWoodFurnitureMaterial('#b98d5e', { repeat: [1.6, 1], roughness: 0.5 });
  const plinth = 0.12;
  const top = 0.03;
  const frontT = 0.02;
  const bodyH = h - plinth - top;
  const bodyW = w - 0.02;
  addBox(parent, bodyW, plinth, d - 0.08, 0, plinth / 2, -0.03, plinthMat);
  addRoundedBox(parent, bodyW, bodyH, d - frontT - 0.02, 0, plinth + bodyH / 2, -frontT / 2 - 0.01, white, 0.004, 2);
  addRoundedBox(parent, w, top, d, 0, h - top / 2, 0, oak, 0.008, 3);
  const front = (x, y, fw, fh) => {
    addRoundedBox(parent, fw - 0.006, fh - 0.006, frontT, x, y, d / 2 - frontT / 2 - 0.01, white, 0.004, 2);
    addHandleBar(parent, Math.min(0.16, fw * 0.4), 0.011, 0.024, x, y + fh / 2 - 0.045, d / 2 - 0.01, plinthMat, false);
  };
  const drawerH = bodyH * 0.24;
  if (w < 0.6) {
    const rest = (bodyH - drawerH) / 2;
    front(0, plinth + bodyH - drawerH / 2, bodyW, drawerH);
    front(0, plinth + rest * 1.5, bodyW, rest);
    front(0, plinth + rest / 2, bodyW, rest);
    return;
  }
  for (const side of [-1, 1]) {
    const x = (side * bodyW) / 4;
    if (side < 0) front(x, plinth + bodyH - drawerH / 2, bodyW / 2, drawerH);
    const doorH = side < 0 ? bodyH - drawerH : bodyH;
    front(x, plinth + doorH / 2, bodyW / 2, doorH);
  }
}

/** Floating shelf with some crockery of your own (not in the budget). */
function addDressedWallShelf(parent, w, d, h, color, low) {
  addRoundedBox(parent, w, h, d, 0, h / 2, 0, createWoodFurnitureMaterial(color, { repeat: [1.6, 0.6], roughness: 0.5 }), 0.004, 2);
  const cream = new THREE.MeshStandardMaterial({ color: 0xe9dfcc, roughness: 0.4 });
  const clay = new THREE.MeshStandardMaterial({ color: 0xa5583a, roughness: 0.55 });
  const bowl = (r, bh) => new THREE.LatheGeometry(
    [[0.001, 0], [r * 0.45, 0], [r * 0.8, bh * 0.4], [r, bh], [r * 0.94, bh], [r * 0.72, bh * 0.45], [0.001, bh * 0.14]]
      .map(([x, y]) => new THREE.Vector2(x, y)), 36);
  const put = (geo, mat, x, y, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, h + y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  if (low) {
    for (let i = 0; i < 3; i++) put(bowl(0.075, 0.06), i === 1 ? clay : cream, -0.02, i * 0.028);
    for (let i = 0; i < 4; i++) put(new THREE.CylinderGeometry(0.105, 0.085, 0.014, 40), cream, 0.3, 0.007 + i * 0.015);
  } else {
    const plate = put(new THREE.CylinderGeometry(0.13, 0.11, 0.016, 44), clay, -0.28, 0.13, -0.085);
    plate.rotation.x = Math.PI / 2 - 0.14;
    put(bowl(0.1, 0.09), cream, 0.05, 0);
    put(createVaseGeometry(0.03, 0.055, 0.024, 0.2, 28), clay, 0.36, 0);
  }
}

// Dining chair with an oval seat and a wrap-around rounded back. Back at local -Z.
function addRoundShellChair(parent, w, d, h, color) {
  const fabric = createFabricMaterial(color, { repeat: [2.5, 2.5], sheen: 0.5 });
  fabric.side = THREE.DoubleSide;
  const legMat = new THREE.MeshStandardMaterial({ color: 0xcdbfa9, roughness: 0.5, metalness: 0.2 });
  const seatY = 0.49;
  const seat = new THREE.Mesh(new THREE.SphereGeometry(0.5, 36, 18), fabric);
  seat.scale.set(w * 0.9, 0.085, d * 0.86);
  seat.position.set(0, seatY - 0.04, 0.02);
  const backH = h - seatY + 0.05;
  const back = new THREE.Mesh(createPillGeometry(w * 0.94, backH, 0.055, 0.1), fabric);
  back.position.set(0, h - backH / 2, -d * 0.4);
  back.rotation.x = -0.1;
  [seat, back].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
  });
  const up = new THREE.Vector3(0, 1, 0);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const top = new THREE.Vector3(sx * w * 0.27, seatY - 0.05, sz * d * 0.24);
    const foot = new THREE.Vector3(sx * w * 0.42, 0, sz * d * 0.44);
    const dir = top.clone().sub(foot);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, dir.length(), 12), legMat);
    leg.position.copy(top).add(foot).multiplyScalar(0.5);
    leg.quaternion.setFromUnitVectors(up, dir.normalize());
    leg.castShadow = true;
    parent.add(leg);
  });
}

function addRattanPendant(parent, w, h, color, cordMat, ctx) {
  const r = w / 2;
  const shadeH = 0.14;
  const rattan = createFabricMaterial(color, { repeat: [14, 3], roughness: 0.8, sheen: 0.1 });
  rattan.side = THREE.DoubleSide;
  rattan.emissive = new THREE.Color(0xffb866);
  rattan.emissiveIntensity = 0.1;
  registerEmissive(ctx, rattan, 'shade');
  const dome = [[r * 0.94, 0], [r, 0.18], [r * 0.95, 0.42], [r * 0.78, 0.7], [r * 0.5, 0.9], [r * 0.2, 0.99], [0.02, 1]]
    .map(([x, y]) => new THREE.Vector2(x, y * shadeH));
  const shade = new THREE.Mesh(new THREE.LatheGeometry(dome, 48), rattan);
  shade.castShadow = true;
  parent.add(shade);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: new THREE.Color(0xffbe6a), emissiveIntensity: 0.22 });
  registerEmissive(ctx, bulbMat, 'bulb');
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 18, 14), bulbMat);
  bulb.position.y = 0.06;
  parent.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, h - shadeH, 8), cordMat);
  cord.position.y = shadeH + (h - shadeH) / 2;
  parent.add(cord);
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 20), cordMat);
  mount.position.y = h - 0.025;
  parent.add(mount);
  if ((ctx?.practicalLights?.length || 0) < 12) {
    const light = new THREE.PointLight(0xffb45c, 0.12, 4.2, 1.7);
    parent.add(light);
    ctx?.practicalLights?.push({ type: 'pendant', role: 'pendant', light, shadeMat: rattan, bulbMat });
  }
}

// ---------------------------------------------------------------------------
// Procedural Furniture & Appliance Builder
// ---------------------------------------------------------------------------

function createProceduralItemGroup(item, shop, ctx) {
  const grp = new THREE.Group();
  const s = item.size_mm || shop.dimensions_mm || { w: 800, d: 800, h: 800 };
  const w = (s.w || 800) / 1000;
  const h = (s.h || 800) / 1000;
  const d = (s.d || 800) / 1000;
  const color = item.color_hex || shop.color_hex || '#c8bfb2';

  const mainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.52,
    metalness: 0.06,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.44, metalness: 0.28 });
  const matteBlackSteel = createBrushedMetalMaterial('#1c1f24', { metalness: 0.45, roughness: 0.44 });
  const chromeMat = createBrushedMetalMaterial('#e2e7ec', { metalness: 0.92, roughness: 0.14 });
  const brushedSteelMat = createBrushedMetalMaterial('#cfd5dc', { metalness: 0.86, roughness: 0.24 });
  const metalMat = brushedSteelMat;

  const idLower = String(item.id || '').toLowerCase();

  // Delegate v1-specific custom models (gaming desk/PC/sim, hallway doormat/shoe-rack, bedside gadgets, boiling-water tap)
  if (
    idLower.includes('boiling-water-tap') ||
    idLower.includes('nest-hub') ||
    idLower.includes('phone') ||
    idLower.includes('nightstand-plant') ||
    idLower.includes('small-plant') ||
    idLower.includes('alex') ||
    idLower.includes('butcher-block') ||
    idLower.includes('dual-monitor') ||
    idLower.includes('gaming-pc') ||
    idLower.includes('gaming-chair') ||
    idLower.includes('sim-rig') ||
    idLower.includes('sim-curved-monitor') ||
    idLower.includes('doormat') ||
    idLower.includes('shoe-rack')
  ) {
    return createLegacyItemGroup(item, shop);
  }

  // -------------------------------------------------------------------------
  // 0. ROUND SHAPES — curved chairs, rattan pendant, round rug, tray, vase, globe lamps
  // -------------------------------------------------------------------------
  if (addKitchenModel(grp, idLower, { w, d, h, color, ctx }, { registerEmissive, addMoodLight })) {
    // Kitchen, see kitchen-models.js
  } else if (addLoungeModel(grp, idLower, { w, h, color, ctx })) {
    // Living room, see lounge-models.js
  } else if (idLower.includes('round-chair')) {
    addRoundShellChair(grp, w, d, h, color);
  } else if (idLower.includes('trailing-greens')) {
    addTrailingPlant(grp, w, h, color, idLower.length);
    if (idLower.includes('window')) {
      const cord = 2.64 - (item.position_m?.y || 0);
      const cordMat = new THREE.MeshStandardMaterial({ color: 0xcbb58d, roughness: 0.9 });
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, cord, 6), cordMat);
      line.position.y = cord / 2;
      grp.add(line);
    }
  } else if (idLower.includes('hook-rail')) {
    addHookRail(grp, w, h, color);
  } else if (idLower.includes('green-cushion')) {
    const velvet = createFabricMaterial(color, { repeat: [2, 2], sheen: 0.7 });
    const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.5, 40, 28), velvet);
    // Squash a ball into a soft square with pulled-out corners.
    const p = cushion.geometry.attributes.position;
    const soft = (v) => Math.sign(v) * Math.pow(Math.abs(v) * 2, 0.5) * 0.5;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, soft(p.getX(i)) * w, soft(p.getY(i)) * h, p.getZ(i) * d);
    cushion.geometry.computeVertexNormals();
    cushion.position.y = h * 0.47;
    cushion.rotation.x = -0.3;
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    grp.add(cushion);
  } else if (idLower.includes('rattan-pendant')) {
    addRattanPendant(grp, w, h, color, matteBlackSteel, ctx);
  } else if (idLower.includes('worktop-cabinet')) {
    addWorktopCabinet(grp, w, d, h, matteBlackSteel);
  } else if (idLower.includes('wall-shelf')) {
    addDressedWallShelf(grp, w, d, h, color, idLower.includes('low'));
  } else if (idLower.includes('led-mood')) {
    addMoodLedStrip(grp, w, ctx, idLower);
  } else if (idLower.includes('donut-lamp')) {
    const tube = w * 0.17;
    const glass = createGlowMaterial(ctx, color, 0xff6a1a, 'amber');
    const ring = new THREE.Mesh(new THREE.TorusGeometry(w / 2 - tube, tube, 24, 56), glass);
    ring.position.y = w / 2;
    ring.castShadow = true;
    grp.add(ring);
    addMoodLight(grp, ctx, 'lamp', 0, w / 2, 0.22, 3);
  } else if (idLower.includes('portable-lamp')) {
    const brass = createBrushedMetalMaterial(color, { metalness: 0.5, roughness: 0.3 });
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.45, 0.018, 36), brass);
    foot.position.y = 0.009;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, h * 0.66, 16), brass);
    stem.position.y = h * 0.33;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(w / 2, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2),
      createGlowMaterial(ctx, '#f6f1e6', 0xffb866)
    );
    dome.material.side = THREE.DoubleSide;
    dome.scale.y = (h * 0.36) / (w / 2);
    dome.position.y = h * 0.64;
    [foot, stem, dome].forEach((m) => { m.castShadow = true; grp.add(m); });
    addGlowDisk(grp, ctx, w * 5);
    if (idLower.includes('hall')) addMoodLight(grp, ctx, 'lamp', 0.12, h, 0, 3);
  } else if (idLower.includes('candle-lamp')) {
    const metal = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1 });
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.5, h * 0.28, 36), metal);
    foot.position.y = h * 0.14;
    const glow = new THREE.Mesh(new THREE.CapsuleGeometry(w * 0.2, h * 0.3, 10, 24), createGlowMaterial(ctx, '#f3dcb4', 0xffb866));
    glow.position.y = h * 0.56;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.24, w * 0.32, h * 0.08, 32), metal);
    cap.position.y = h * 0.93;
    [foot, glow, cap].forEach((m) => { m.castShadow = true; grp.add(m); });
    for (const side of [-1, 1]) addBox(grp, 0.005, h * 0.65, 0.005, side * w * 0.27, h * 0.6, 0, metal, false);
    addGlowDisk(grp, ctx, w * 4);
  } else if (idLower.includes('walnut-tray')) {
    const r = w / 2;
    const tray = new THREE.Mesh(
      new THREE.LatheGeometry(
        [[0.001, 0], [r - 0.004, 0], [r, 0.004], [r, 0.036], [r - 0.006, 0.036], [r - 0.008, 0.010], [0.001, 0.008]]
          .map(([x, y]) => new THREE.Vector2(x, y)),
        56
      ),
      createWoodFurnitureMaterial(color, { repeat: [1.5, 1.5], roughness: 0.42 })
    );
    // Leans back against the wall, open side to the room (+Z)
    tray.rotation.x = Math.PI / 2 - 0.16;
    tray.position.set(0, r * Math.cos(0.16) + 0.004, -0.03);
    tray.castShadow = true;
    tray.receiveShadow = true;
    grp.add(tray);
  } else if (idLower.includes('bubble-vase')) {
    const r = w / 2;
    const profile = [
      [0.001, 0], [r * 0.52, 0], [r * 0.54, 0.17], [r * 0.9, 0.23], [r, 0.33], [r * 0.9, 0.43], [r * 0.52, 0.5],
      [r * 0.9, 0.56], [r, 0.66], [r * 0.9, 0.76], [r * 0.56, 0.83], [r * 0.54, 1], [r * 0.46, 1], [r * 0.46, 0.84],
    ].map(([x, y]) => new THREE.Vector2(x, y * h));
    const glaze = new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
    const vase = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), glaze);
    vase.castShadow = true;
    grp.add(vase);
  } else if (idLower.includes('globe-lamp')) {
    const glass = new THREE.MeshStandardMaterial({
      color, roughness: 0.25, emissive: new THREE.Color(0xffb866), emissiveIntensity: 0.14,
    });
    registerEmissive(ctx, glass, 'shade');
    const globe = new THREE.Mesh(new THREE.SphereGeometry(w / 2, 40, 28), glass);
    globe.scale.y = h / w;
    globe.position.y = h / 2;
    globe.castShadow = true;
    grp.add(globe);
  } else if (idLower.includes('fridge')) {
    const inoxMat = createBrushedMetalMaterial(tintHex(color, 0.86), { metalness: 0.72, roughness: 0.30, envMapIntensity: 0.72 });
    const sideMat = createBrushedMetalMaterial(tintHex(color, 0.74), { metalness: 0.52, roughness: 0.40, envMapIntensity: 0.62 });
    const plinthH = 0.036;
    const bodyH = Math.max(0.4, h - plinthH);
    const doorT = 0.056;
    const carcassD = Math.max(0.1, d - doorT);
    const seamY = plinthH + bodyH * 0.37;
    const gapH = 0.022;

    // Recessed dark base plinth
    addBox(grp, w - 0.024, plinthH, d - 0.05, 0, plinthH / 2, -0.015, darkMat);

    // Main brushed metallic cabinet carcass
    addRoundedBox(grp, w, bodyH, carcassD, 0, plinthH + bodyH / 2, -doorT / 2, sideMat, 0.008, 2);

    // Lower freezer door (beveled)
    const freezerH = Math.max(0.2, seamY - gapH / 2 - plinthH - 0.004);
    addRoundedBox(
      grp,
      w - 0.004,
      freezerH,
      doorT,
      0,
      plinthH + 0.004 + freezerH / 2,
      d / 2 - doorT / 2,
      inoxMat,
      0.010,
      3
    );

    // Recessed dark pocket-handle groove between freezer & fridge doors
    addBox(grp, w - 0.012, gapH, 0.028, 0, seamY, d / 2 - 0.018, darkMat);
    addBox(grp, w - 0.018, 0.004, 0.012, 0, seamY + gapH / 2 - 0.002, d / 2 - 0.008, brushedSteelMat, false);

    // Upper fridge door (beveled)
    const fridgeBottom = seamY + gapH / 2;
    const fridgeH = Math.max(0.3, h - 0.004 - fridgeBottom);
    addRoundedBox(
      grp,
      w - 0.004,
      fridgeH,
      doorT,
      0,
      fridgeBottom + fridgeH / 2,
      d / 2 - doorT / 2,
      inoxMat,
      0.010,
      3
    );

    // Subtle top hinge cap
    addRoundedBox(grp, 0.055, 0.018, 0.055, w / 2 - 0.036, h + 0.005, d / 2 - 0.042, darkMat, 0.004, 2, false);

    // Slim dark LED temperature display (3° / -18°) on upper fridge door
    const dispTex = createFridgeDisplayTexture(ctx);
    const dispMat = new THREE.MeshStandardMaterial({
      map: dispTex,
      roughness: 0.14,
      metalness: 0.12,
      emissive: new THREE.Color(0x1e3a5f),
      emissiveMap: dispTex,
      emissiveIntensity: 0.45,
    });
    const dispMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.048), dispMat);
    dispMesh.position.set(0, plinthH + bodyH * 0.77, d / 2 + 0.0012);
    grp.add(dispMesh);

  // -------------------------------------------------------------------------
  // 2. DISHWASHER — Beko BDFN26440MG Manhattan Grey
  // -------------------------------------------------------------------------
  } else if (idLower.includes('dishwasher')) {
    const bodyMat = createBrushedMetalMaterial(color, { metalness: 0.65, roughness: 0.34 });
    const fasciaMat = createBrushedMetalMaterial('#242930', { metalness: 0.42, roughness: 0.36 });
    const plinthH = 0.092;
    const doorH = Math.max(0.3, h - plinthH);
    const fasciaH = 0.114;
    const lowerDoorH = Math.max(0.2, doorH - fasciaH - 0.006);

    // Recessed dark toe-kick plinth
    addBox(grp, w - 0.024, plinthH, d - 0.065, 0, plinthH / 2, -0.022, darkMat);

    // Main carcass
    addBox(grp, w - 0.006, doorH - 0.004, d - 0.036, 0, plinthH + doorH / 2, -0.018, bodyMat);

    // Beveled Manhattan Grey steel lower door panel
    addRoundedBox(
      grp,
      w - 0.004,
      lowerDoorH,
      0.034,
      0,
      plinthH + lowerDoorH / 2,
      d / 2 - 0.017,
      bodyMat,
      0.006,
      2
    );

    // Crisp horizontal shadow line below control fascia
    addBox(grp, w - 0.008, 0.006, 0.020, 0, plinthH + lowerDoorH + 0.003, d / 2 - 0.012, darkMat, false);

    // Dark upper control fascia
    const fasciaY = h - fasciaH / 2;
    addRoundedBox(grp, w - 0.004, fasciaH, 0.036, 0, fasciaY, d / 2 - 0.018, fasciaMat, 0.005, 2);

    // High-res control panel silkscreen & glowing ice-blue LED time readout (1:45)
    const fasciaTex = createDishwasherFasciaTexture(ctx);
    const fasciaFaceMat = new THREE.MeshStandardMaterial({
      map: fasciaTex,
      roughness: 0.22,
      metalness: 0.18,
      emissive: new THREE.Color(0x285f8c),
      emissiveMap: fasciaTex,
      emissiveIntensity: 0.45,
    });
    const fasciaFace = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.024, fasciaH - 0.014), fasciaFaceMat);
    fasciaFace.position.set(0, fasciaY, d / 2 + 0.0008);
    grp.add(fasciaFace);

    // Central recessed pocket handle & brushed trim lip
    addBox(grp, 0.165, 0.034, 0.014, 0, fasciaY - 0.010, d / 2 - 0.002, darkMat, false);
    addRoundedBox(grp, 0.172, 0.008, 0.012, 0, fasciaY - 0.028, d / 2 + 0.004, brushedSteelMat, 0.002, 2, false);

  // -------------------------------------------------------------------------
  // 3. COOKTOP — ETNA KIF360ZT 60 cm Black Glass Induction
  // -------------------------------------------------------------------------
  } else if (idLower.includes('washing-machine') || idLower.includes('wasmachine')) {
    // Front-loading washing machine (slightly oversize shell by 4-6 mm to cleanly cover Base wm placeholder without z-fighting)
    const cw = w + 0.008;
    const ch = h + 0.004;
    const cd = d + 0.012;
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.28, metalness: 0.08 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.32, metalness: 0.05 });
    const glassDoorMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.72,
    });
    const drumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 });
    const plinthH = 0.045;
    const topH = 0.026;
    const bodyH = ch - plinthH - topH;

    // Recessed plinth & main casing
    addBox(grp, cw - 0.016, plinthH, cd - 0.03, 0, plinthH / 2, -0.008, darkMat);
    addBox(grp, cw, bodyH, cd, 0, plinthH + bodyH / 2, 0, bodyMat);
    // Beveled top worktop plate
    addBox(grp, cw + 0.004, topH, cd + 0.004, 0, ch - topH / 2, 0, topMat);

    // Upper control panel fascia
    const panelH = 0.13;
    const panelY = ch - topH - panelH / 2;
    addBox(grp, cw * 0.98, 0.004, 0.008, 0, ch - topH - panelH, cd / 2 + 0.002, darkMat);
    // Detergent drawer (left)
    addBox(grp, cw * 0.30, panelH * 0.72, 0.010, -cw * 0.31, panelY, cd / 2 + 0.003, topMat);
    addBox(grp, cw * 0.16, 0.014, 0.012, -cw * 0.31, panelY - 0.022, cd / 2 + 0.005, metalMat);
    // Central rotary program dial
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.022, 24), metalMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, panelY, cd / 2 + 0.010);
    grp.add(dial);
    const dialCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 24), darkMat);
    dialCap.rotation.x = Math.PI / 2;
    dialCap.position.set(0, panelY, cd / 2 + 0.011);
    grp.add(dialCap);
    // Digital LED display panel (right)
    addBox(grp, cw * 0.30, panelH * 0.52, 0.008, cw * 0.28, panelY, cd / 2 + 0.003, darkMat);
    addBox(grp, 0.055, 0.020, 0.005, cw * 0.26, panelY, cd / 2 + 0.007, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

    // Circular front-loading porthole door
    const doorY = plinthH + (bodyH - panelH) * 0.50;
    const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.028, 32), darkMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.set(0, doorY, cd / 2 + 0.012);
    grp.add(outerRing);
    const chromeRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.014, 12, 32), metalMat);
    chromeRing.position.set(0, doorY, cd / 2 + 0.024);
    grp.add(chromeRing);
    const drumBg = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.016, 28), drumMat);
    drumBg.rotation.x = Math.PI / 2;
    drumBg.position.set(0, doorY, cd / 2 + 0.014);
    grp.add(drumBg);
    const glassPane = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.012, 28), glassDoorMat);
    glassPane.rotation.x = Math.PI / 2;
    glassPane.position.set(0, doorY, cd / 2 + 0.025);
    grp.add(glassPane);
    // Door handle recess on right side
    addBox(grp, 0.024, 0.075, 0.016, 0.195, doorY + 0.02, cd / 2 + 0.024, metalMat);
  } else if (idLower.includes('dryer') || idLower.includes('droger')) {
    // Heat-pump tumble dryer (matching 60x60x85 front-loader with tinted door & filter grille)
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.28, metalness: 0.08 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.32, metalness: 0.05 });
    const glassDoorMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.10,
      metalness: 0.25,
      transparent: true,
      opacity: 0.85,
    });
    const plinthH = 0.045;
    const topH = 0.026;
    const bodyH = h - plinthH - topH;

    // Optional stacking kit collar (tussenstuk) when stacked on top of a washing machine
    if ((item.position_m?.y || 0) > 0.5) {
      addBox(grp, w + 0.012, 0.024, d + 0.012, 0, -0.008, 0, topMat);
      addBox(grp, w * 0.88, 0.008, 0.016, 0, -0.008, d / 2 + 0.006, darkMat); // pull-out folding tray lip
    }

    addBox(grp, w - 0.016, plinthH, d - 0.03, 0, plinthH / 2, -0.008, darkMat);
    addBox(grp, w, bodyH, d, 0, plinthH + bodyH / 2, 0, bodyMat);
    addBox(grp, w + 0.004, topH, d + 0.004, 0, h - topH / 2, 0, topMat);

    // Control fascia
    const panelH = 0.13;
    const panelY = h - topH - panelH / 2;
    addBox(grp, w * 0.98, 0.004, 0.008, 0, h - topH - panelH, d / 2 + 0.002, darkMat);
    // Water condensation tank drawer (left)
    addBox(grp, w * 0.32, panelH * 0.72, 0.010, -w * 0.30, panelY, d / 2 + 0.003, topMat);
    addBox(grp, w * 0.18, 0.014, 0.012, -w * 0.30, panelY - 0.022, d / 2 + 0.005, darkMat);
    // Center rotary program dial
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.022, 24), darkMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, panelY, d / 2 + 0.010);
    grp.add(dial);
    // Digital LED display (right, warm amber indicator)
    addBox(grp, w * 0.30, panelH * 0.52, 0.008, w * 0.28, panelY, d / 2 + 0.003, darkMat);
    addBox(grp, 0.055, 0.020, 0.005, w * 0.26, panelY, d / 2 + 0.007, new THREE.MeshBasicMaterial({ color: 0xf59e0b }));

    // Large tinted circular dryer door
    const doorY = plinthH + (bodyH - panelH) * 0.52;
    const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.030, 32), darkMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.set(0, doorY, d / 2 + 0.013);
    grp.add(outerRing);
    const glassPane = new THREE.Mesh(new THREE.CylinderGeometry(0.190, 0.190, 0.014, 28), glassDoorMat);
    glassPane.rotation.x = Math.PI / 2;
    glassPane.position.set(0, doorY, d / 2 + 0.026);
    grp.add(glassPane);
    // Lower-left heat-pump condenser filter flap
    addBox(grp, 0.18, 0.09, 0.008, -w * 0.28, plinthH + 0.065, d / 2 + 0.002, topMat);
    addBox(grp, 0.16, 0.004, 0.010, -w * 0.28, plinthH + 0.11, d / 2 + 0.003, darkMat);
  } else if (idLower.includes('freezer') || idLower.includes('vriezer') || idLower.includes('vrieskast')) {
    // Separate upright freestanding freezer
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.26, metalness: 0.15 });
    const plinthH = 0.04;
    const bodyH = h - plinthH;
    // Recessed dark base plinth
    addBox(grp, w - 0.02, plinthH, d - 0.04, 0, plinthH / 2, -0.01, darkMat);
    // Main freezer cabinet
    addBox(grp, w, bodyH, d - 0.04, 0, plinthH + bodyH / 2, -0.02, bodyMat);
    // Full-height insulated door panel
    addBox(grp, w - 0.006, bodyH - 0.012, 0.042, 0, plinthH + bodyH / 2, d / 2 - 0.021, bodyMat);
    // Subtle dark gasket seam around door
    addBox(grp, w - 0.002, bodyH - 0.006, 0.008, 0, plinthH + bodyH / 2, d / 2 - 0.044, darkMat);
    // Top temperature display strip (-18°C ice-blue LED)
    addBox(grp, 0.12, 0.028, 0.008, 0, h - 0.055, d / 2 + 0.002, darkMat);
    addBox(grp, 0.045, 0.012, 0.006, 0, h - 0.055, d / 2 + 0.006, new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
    // Handle: horizontal recessed/bar handle at top for compact table-model (<= 1.0 m), vertical bar handle for tall upright
    if (h <= 1.05) {
      addBox(grp, w * 0.42, 0.016, 0.018, 0, h - 0.095, d / 2 + 0.022, metalMat);
      addBox(grp, 0.018, 0.016, 0.024, -w * 0.19, h - 0.095, d / 2 + 0.010, metalMat);
      addBox(grp, 0.018, 0.016, 0.024, w * 0.19, h - 0.095, d / 2 + 0.010, metalMat);
    } else {
      const handleH = Math.min(0.42, bodyH * 0.34);
      const handleY = Math.min(h - 0.32, plinthH + bodyH * 0.68);
      addBox(grp, 0.018, handleH, 0.018, -w / 2 + 0.045, handleY, d / 2 + 0.028, metalMat);
      addBox(grp, 0.018, 0.018, 0.032, -w / 2 + 0.045, handleY + handleH / 2 - 0.02, d / 2 + 0.012, metalMat);
      addBox(grp, 0.018, 0.018, 0.032, -w / 2 + 0.045, handleY - handleH / 2 + 0.02, d / 2 + 0.012, metalMat);
    }
  } else if (idLower.includes('drying-rack') || idLower.includes('droogrek') || idLower.includes('wasrek')) {
    // Foldable X-frame clothes drying rack (wasrek) with parallel drying rods & a couple of draped towels/shirts
    const frameMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.35, metalness: 0.35 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.30, metalness: 0.55 });
    const cloth1Mat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.90 });
    const cloth2Mat = new THREE.MeshStandardMaterial({ color: 0xd6cbbd, roughness: 0.90 });
    const frameY = h * 0.88;
    const halfW = w * 0.48;
    const halfD = d * 0.46;

    // X-crossed tubular legs (front & back)
    const legLen = Math.hypot(w * 0.56, frameY);
    const legAngle = Math.atan2(w * 0.56, frameY);
    [-halfD, halfD].forEach((lz) => {
      const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, legLen, 10), frameMat);
      legA.position.set(0, frameY / 2, lz);
      legA.rotation.z = legAngle;
      grp.add(legA);

      const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, legLen, 10), frameMat);
      legB.position.set(0, frameY / 2, lz);
      legB.rotation.z = -legAngle;
      grp.add(legB);

      // Dark foot caps
      [-w * 0.28, w * 0.28].forEach((fx) => {
        addBox(grp, 0.028, 0.018, 0.024, fx, 0.009, lz, darkMat);
      });
    });
    // Cross-bars joining front/back legs at bottom & center pivot
    addBox(grp, 0.014, 0.014, d * 0.92, -w * 0.28, 0.025, 0, frameMat);
    addBox(grp, 0.014, 0.014, d * 0.92, w * 0.28, 0.025, 0, frameMat);
    addBox(grp, 0.014, 0.014, d * 0.94, 0, frameY * 0.50, 0, darkMat);

    // Main horizontal top frame rectangle
    addBox(grp, w * 0.66, 0.016, 0.016, 0, frameY, -halfD, frameMat);
    addBox(grp, w * 0.66, 0.016, 0.016, 0, frameY, halfD, frameMat);
    addBox(grp, 0.016, 0.016, d * 0.92, -w * 0.33, frameY, 0, frameMat);
    addBox(grp, 0.016, 0.016, d * 0.92, w * 0.33, frameY, 0, frameMat);

    // Parallel drying wires across main bed
    const numWires = 8;
    for (let i = 1; i < numWires; i += 1) {
      const wz = -halfD + (i / numWires) * (halfD * 2);
      addBox(grp, w * 0.64, 0.005, 0.005, 0, frameY, wz, wireMat);
    }

    // Two slightly angled side wings (vleugels)
    [-1, 1].forEach((side) => {
      const wingGrp = new THREE.Group();
      wingGrp.position.set(side * w * 0.33, frameY, 0);
      wingGrp.rotation.z = side * 0.22;
      const wingLen = w * 0.19;
      addBox(wingGrp, wingLen, 0.014, 0.014, side * wingLen / 2, 0, -halfD, frameMat);
      addBox(wingGrp, wingLen, 0.014, 0.014, side * wingLen / 2, 0, halfD, frameMat);
      addBox(wingGrp, 0.014, 0.014, d * 0.92, side * wingLen, 0, 0, frameMat);
      for (let i = 1; i <= 3; i += 1) {
        const wx = side * (i / 4) * wingLen;
        addBox(wingGrp, 0.005, 0.005, d * 0.90, wx, 0, 0, wireMat);
      }
      grp.add(wingGrp);
    });

    // Subtle draped towel & shirt for instant visual recognition
    addBox(grp, 0.28, 0.34, 0.018, -0.14, frameY - 0.17, -halfD * 0.35, cloth1Mat);
    addBox(grp, 0.24, 0.28, 0.016, 0.16, frameY - 0.14, halfD * 0.30, cloth2Mat);
  } else if (idLower.includes('cooktop')) {
    const glassH = 0.014;
    const recessH = Math.max(0.010, h - glassH);

    // Recessed under-counter induction chassis tucked cleanly inside countertop cutout
    addBox(grp, w - 0.04, recessH, d - 0.04, 0, -recessH / 2, 0, darkMat, false);

    // Ultra-glossy beveled black ceramic glass slab sitting proud above countertop
    const glassTopMat = new THREE.MeshPhysicalMaterial({
      color: 0x07090d,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 0.65,
      clearcoatRoughness: 0.05,
      envMapIntensity: 0.38,
    });
    addRoundedBox(grp, w, glassH, d, 0, glassH / 2 + 0.001, 0, glassTopMat, 0.003, 2, false);

    // High-res 512x512 transparent silkscreen graphics (4 zones, Flexzone bridges, ETNA, slider)
    const hobTex = createCooktopGraphicTexture(ctx);
    const hobGraphicMat = new THREE.MeshBasicMaterial({
      map: hobTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const hobPlane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.012, d - 0.012), hobGraphicMat);
    hobPlane.rotation.x = -Math.PI / 2;
    hobPlane.position.set(0, glassH + 0.0018, 0);
    grp.add(hobPlane);

    // Subtle glowing red standby LED dots along front-center slider
    const redLedMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
    const ledGeo = new THREE.CircleGeometry(0.0032, 10);
    ledGeo.rotateX(-Math.PI / 2);
    [-0.084, -0.034, 0.034, 0.084].forEach((lx) => {
      const dot = new THREE.Mesh(ledGeo, redLedMat);
      dot.position.set(lx, glassH + 0.0022, (d - 0.012) * 0.336);
      grp.add(dot);
    });

  // -------------------------------------------------------------------------
  // 4. CORNER COUCH — IKEA FRIHETEN Warm Beige L-Sofa
  // -------------------------------------------------------------------------
  } else if (idLower.includes('corner-couch') || idLower.includes('l-sofa')) {
    const sofaMat = createFabricMaterial(color, { repeat: [4, 4], sheen: 0.6 });
    const legWoodMat = createWoodFurnitureMaterial('#342317', { roughness: 0.48 });

    const seatD = Math.min(0.86, w * 0.57);
    const chaiseD = Math.min(0.86, d * 0.39);
    const legH = 0.055;
    const baseH = 0.165;
    const cushionH = 0.195;
    const seatH = legH + baseH + cushionH; // ~0.415 m
    const backT = 0.175;
    const armT = 0.155;
    const armH = Math.min(0.64, h * 0.75);
    const frameTopY = Math.max(seatH + 0.24, h - 0.09);

    // 6 subtle recessed dark-oak tapered legs under corners
    const legGeo = new THREE.CylinderGeometry(0.022, 0.015, legH, 12);
    const legPts = [
      [w / 2 - 0.08, -d / 2 + 0.08],
      [w / 2 - seatD + 0.08, -d / 2 + 0.08],
      [w / 2 - 0.08, d / 2 - 0.08],
      [w / 2 - seatD + 0.08, d / 2 - chaiseD + 0.08],
      [-w / 2 + 0.08, d / 2 - chaiseD + 0.08],
      [-w / 2 + 0.08, d / 2 - 0.08],
    ];
    legPts.forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, legWoodMat);
      leg.position.set(lx, legH / 2, lz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      grp.add(leg);
    });

    // Fully upholstered main base deck (East section)
    const mainX = w / 2 - seatD / 2;
    addRoundedBox(grp, seatD, baseH, d, mainX, legH + baseH / 2, 0, sofaMat, 0.022, 3);

    // Fully upholstered South chaise return base deck
    const chaiseW = Math.max(0.05, w - seatD);
    if (chaiseW > 0.05) {
      const chaiseX = -w / 2 + chaiseW / 2;
      const chaiseZ = d / 2 - chaiseD / 2;
      addRoundedBox(grp, chaiseW + 0.04, baseH, chaiseD, chaiseX + 0.02, legH + baseH / 2, chaiseZ, sofaMat, 0.022, 3);
    }

    // Fully upholstered East outer backrest shell (NO black frame!)
    const shellH = frameTopY - legH;
    addRoundedBox(grp, backT, shellH, d, w / 2 - backT / 2, legH + shellH / 2, 0, sofaMat, 0.032, 3);

    // Fully upholstered South outer backrest shell
    const southBackW = w - backT;
    if (southBackW > 0.05) {
      addRoundedBox(
        grp,
        southBackW + 0.04,
        shellH,
        backT,
        -w / 2 + southBackW / 2 + 0.02,
        legH + shellH / 2,
        d / 2 - backT / 2,
        sofaMat,
        0.032,
        3
      );
    }

    // Smoothly beveled upholstered North armrest
    const armTotalH = armH - legH;
    addRoundedBox(
      grp,
      seatD,
      armTotalH,
      armT,
      mainX,
      legH + armTotalH / 2,
      -d / 2 + armT / 2,
      sofaMat,
      0.038,
      3
    );

    // 3 plush rounded main seat cushions (East section, sitting cleanly between North arm & South back)
    const seatSpanZ = Math.max(0.4, d - armT - backT);
    const seatDepthX = Math.max(0.35, seatD - backT + 0.03);
    const mainCushionX = w / 2 - backT - seatDepthX / 2 + 0.015;
    const cushionZStart = -d / 2 + armT;
    const mainCushionD = seatSpanZ / 3;
    for (let i = 0; i < 3; i++) {
      const cz = cushionZStart + mainCushionD * (i + 0.5);
      addRoundedBox(
        grp,
        seatDepthX,
        cushionH,
        mainCushionD - 0.014,
        mainCushionX,
        legH + baseH + cushionH / 2 - 0.005,
        cz,
        sofaMat,
        0.046,
        3
      );
    }

    // Plush rounded South chaise cushion
    if (chaiseW > 0.05) {
      const chaiseSeatD = Math.max(0.35, chaiseD - backT + 0.025);
      const chaiseX = -w / 2 + chaiseW / 2;
      const chaiseSeatZ = d / 2 - backT - chaiseSeatD / 2 + 0.01;
      addRoundedBox(
        grp,
        chaiseW + 0.02,
        cushionH,
        chaiseSeatD,
        chaiseX,
        legH + baseH + cushionH / 2 - 0.005,
        chaiseSeatZ,
        sofaMat,
        0.048,
        3
      );
    }

    // Plump slightly reclined back cushions along East backrest
    const backCushH = Math.max(0.28, h - seatH + 0.02);
    const backCushT = 0.165;
    for (let i = 0; i < 3; i++) {
      const cz = cushionZStart + mainCushionD * (i + 0.5);
      const bc = addRoundedBox(
        grp,
        backCushT,
        backCushH,
        mainCushionD - 0.024,
        w / 2 - backT - backCushT * 0.42,
        seatH + backCushH * 0.46,
        cz,
        sofaMat,
        0.05,
        3
      );
      bc.rotation.z = -0.14; // leans naturally back against East backrest
    }

    // Plump slightly reclined back cushion along South chaise backrest
    if (chaiseW > 0.25) {
      const sCushW = Math.max(0.35, chaiseW + 0.06);
      const sbc = addRoundedBox(
        grp,
        sCushW,
        backCushH * 0.96,
        backCushT,
        -w / 2 + sCushW / 2 + 0.02,
        seatH + backCushH * 0.44,
        d / 2 - backT - backCushT * 0.42,
        sofaMat,
        0.05,
        3
      );
      sbc.rotation.x = 0.14; // leans naturally back against South backrest
    }

    // 3 tilted textured accent throw pillows + deep navy woven lumbar accent pillow
    const pillowTerracotta = createFabricMaterial('#b36a4e', { repeat: [2.5, 2.5], sheen: 0.7 });
    const pillowCream = createFabricMaterial('#eee6da', { repeat: [2.5, 2.5], sheen: 0.55 });
    const pillowOat = createFabricMaterial('#d9cbb8', { repeat: [2.5, 2.5], sheen: 0.6 });
    const pillowNavy = createFabricMaterial('#1e3148', { repeat: [3, 3], sheen: 0.65 });

    // Pillow 1 (Terracotta) nestled snugly into NE arm/back corner
    const p1 = addRoundedBox(
      grp,
      0.11,
      0.34,
      0.36,
      w / 2 - backT - 0.14,
      seatH + 0.155,
      -d / 2 + armT + 0.20,
      pillowTerracotta,
      0.044,
      3
    );
    p1.rotation.set(0.14, -0.34, -0.28);

    // Pillow 2 (Warm Cream) nestled cleanly diagonally across the inner SE L-corner
    const p2 = addRoundedBox(
      grp,
      0.36,
      0.35,
      0.11,
      w / 2 - backT - 0.19,
      seatH + 0.16,
      d / 2 - backT - 0.17,
      pillowCream,
      0.044,
      3
    );
    p2.rotation.set(0.24, 0.68, -0.05);

    // Pillow 2b (Deep Navy Woven Lumbar #1e3148) nestled neatly in front of the warm cream corner pillow,
    // subtly echoing the north dark-navy living room curtains into the seating zone
    const pNavy = addRoundedBox(
      grp,
      0.40,
      0.22,
      0.095,
      w / 2 - backT - 0.27,
      seatH + 0.105,
      d / 2 - backT - 0.26,
      pillowNavy,
      0.038,
      3
    );
    pNavy.rotation.set(0.18, 0.66, -0.03);

    // Pillow 3 (Soft Oat) nestled snugly against South chaise backrest
    const p3 = addRoundedBox(
      grp,
      0.34,
      0.32,
      0.11,
      -w / 2 + 0.36,
      seatH + 0.145,
      d / 2 - backT - 0.14,
      pillowOat,
      0.042,
      3
    );
    p3.rotation.set(0.30, 0.16, 0.06);

    // Softly draped folded knit throw blanket over the West front edge of the chaise
    if (chaiseW > 0.2) {
      const throwMat = createFabricMaterial('#c4a98c', { repeat: [4, 4], sheen: 0.72 });
      const blanketGrp = new THREE.Group();
      const bW = Math.min(0.46, chaiseW * 0.76);
      const chaiseFrontZ = d / 2 - chaiseD;
      const bX = -w / 2 + bW / 2 + 0.07;

      // Top folded layer on chaise cushion
      addRoundedBox(blanketGrp, bW, 0.028, 0.40, 0, 0.012, 0.19, throwMat, 0.012, 3);
      // Soft cylindrical draped fold over chaise front lip
      const foldCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, bW - 0.01, 14), throwMat);
      foldCyl.rotation.z = Math.PI / 2;
      foldCyl.position.set(0, 0.004, -0.008);
      foldCyl.castShadow = true;
      foldCyl.receiveShadow = true;
      blanketGrp.add(foldCyl);
      // Cascading vertical drop down front face of chaise
      const drop = addRoundedBox(blanketGrp, bW - 0.015, 0.26, 0.024, 0, -0.125, -0.022, throwMat, 0.010, 3);
      drop.rotation.x = -0.04;
      // Subtle folded hem crease near bottom of drop
      addRoundedBox(blanketGrp, bW - 0.02, 0.016, 0.030, 0, -0.245, -0.026, throwMat, 0.007, 2, false);

      blanketGrp.position.set(bX, seatH + 0.005, chaiseFrontZ - 0.018);
      blanketGrp.rotation.y = 0.05;
      grp.add(blanketGrp);
    }

  // -------------------------------------------------------------------------
  // 5. STANDARD SOFA (e.g., 3-seat sofa in demo scene)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('sofa')) {
    const sofaMat = createFabricMaterial(color, { repeat: [4, 4], sheen: 0.6 });
    const legWoodMat = createWoodFurnitureMaterial('#3b281a', { roughness: 0.48 });
    const legH = 0.09;
    const baseH = h * 0.20;
    const cushH = h * 0.19;
    const seatH = legH + baseH + cushH;
    const armW = Math.min(0.16, w * 0.09);
    const backT = Math.min(0.18, d * 0.20);

    const legGeo = new THREE.CylinderGeometry(0.022, 0.014, legH, 12);
    [
      [-w / 2 + 0.09, -d / 2 + 0.09],
      [w / 2 - 0.09, -d / 2 + 0.09],
      [-w / 2 + 0.09, d / 2 - 0.09],
      [w / 2 - 0.09, d / 2 - 0.09],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, legWoodMat);
      leg.position.set(lx, legH / 2, lz);
      leg.castShadow = true;
      grp.add(leg);
    });

    addRoundedBox(grp, w, baseH, d, 0, legH + baseH / 2, 0, sofaMat, 0.022, 3);
    addRoundedBox(grp, w, h - legH - 0.06, backT, 0, legH + (h - legH - 0.06) / 2, -d / 2 + backT / 2, sofaMat, 0.032, 3);
    const armH = Math.min(0.62, h * 0.74) - legH;
    addRoundedBox(grp, armW, armH, d, -w / 2 + armW / 2, legH + armH / 2, 0, sofaMat, 0.035, 3);
    addRoundedBox(grp, armW, armH, d, w / 2 - armW / 2, legH + armH / 2, 0, sofaMat, 0.035, 3);

    const innerW = Math.max(0.4, w - 2 * armW);
    const cushCount = w >= 1.8 ? 3 : 2;
    const cw = innerW / cushCount;
    const backCushH = Math.max(0.24, h - seatH + 0.02);
    for (let i = 0; i < cushCount; i++) {
      const cx = -innerW / 2 + cw * (i + 0.5);
      addRoundedBox(grp, cw - 0.014, cushH, d - backT + 0.02, cx, legH + baseH + cushH / 2, backT / 2 + 0.01, sofaMat, 0.042, 3);
      const bc = addRoundedBox(grp, cw - 0.02, backCushH, 0.15, cx, seatH + backCushH * 0.45, -d / 2 + backT + 0.06, sofaMat, 0.045, 3);
      bc.rotation.x = -0.14;
    }

    const accentMat = createFabricMaterial('#d9cbb8', { repeat: [2.5, 2.5], sheen: 0.6 });
    [-1, 1].forEach((side) => {
      const pil = addRoundedBox(grp, 0.34, 0.32, 0.12, side * (innerW / 2 - 0.22), seatH + 0.15, -d / 2 + backT + 0.20, accentMat, 0.045, 3);
      pil.rotation.set(-0.2, side * 0.42, side * 0.12);
    });

  // -------------------------------------------------------------------------
  // 6. BED — Upholstered Double Bed with Plump Duvet, Pillows & Foot Throw
  // -------------------------------------------------------------------------
  } else if (/(^|-)bed($|-)/.test(idLower)) {
    const frameFabric = createFabricMaterial(color, { repeat: [4, 4], sheen: 0.55 });
    const linenWhite = createFabricMaterial('#f4f1ea', { repeat: [4, 4], sheen: 0.38 });
    const duvetMat = createFabricMaterial('#ede7dc', { repeat: [4, 4], sheen: 0.45 });
    const pillowMat = createFabricMaterial('#faf7f2', { repeat: [3, 3], sheen: 0.40 });
    const accentPillowMat = createFabricMaterial('#b8896c', { repeat: [2.5, 2.5], sheen: 0.62 });
    const throwMat = createFabricMaterial('#b5a28c', { repeat: [4, 2], sheen: 0.65 });
    const legWood = createWoodFurnitureMaterial('#3a271a', { roughness: 0.48 });

    const legH = 0.065;
    const frameH = Math.max(0.18, h * 0.24);
    const mattressH = 0.21;
    const mattressY = legH + frameH + mattressH / 2 - 0.03;
    const mattressTopY = mattressY + mattressH / 2;

    // 4 tapered dark wood legs
    const legGeo = new THREE.CylinderGeometry(0.025, 0.017, legH, 12);
    [
      [-w / 2 + 0.09, -d / 2 + 0.09],
      [w / 2 - 0.09, -d / 2 + 0.09],
      [-w / 2 + 0.09, d / 2 - 0.09],
      [w / 2 - 0.09, d / 2 - 0.09],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, legWood);
      leg.position.set(lx, legH / 2, lz);
      leg.castShadow = true;
      grp.add(leg);
    });

    // Upholstered beveled bed frame
    addRoundedBox(grp, w, frameH, d, 0, legH + frameH / 2, 0, frameFabric, 0.028, 3);

    // Tall upholstered headboard with vertical quilted channels
    const headT = 0.11;
    const headH = Math.max(0.45, h - legH);
    addRoundedBox(grp, w, headH, headT, 0, legH + headH / 2, -d / 2 + headT / 2, frameFabric, 0.030, 3);
    const panelCount = 4;
    const pW = (w - 0.08) / panelCount;
    for (let i = 0; i < panelCount; i++) {
      const px = -w / 2 + 0.04 + pW * (i + 0.5);
      addRoundedBox(
        grp,
        pW - 0.014,
        headH * 0.72,
        0.036,
        px,
        legH + headH * 0.58,
        -d / 2 + headT + 0.008,
        frameFabric,
        0.016,
        2
      );
    }

    // Thick rounded white linen mattress
    const matW = w * 0.93;
    const matD = d * 0.90;
    addRoundedBox(grp, matW, mattressH, matD, 0, mattressY, headT * 0.45, linenWhite, 0.040, 3);

    // Plump duvet covering lower 72% of mattress + folded top cuff
    const duvetD = matD * 0.71;
    const duvetZ = headT * 0.45 + (matD - duvetD) / 2 + 0.01;
    addRoundedBox(grp, matW + 0.04, 0.11, duvetD, 0, mattressTopY + 0.028, duvetZ, duvetMat, 0.045, 3);
    // Soft folded top edge cuff of duvet
    addRoundedBox(grp, matW + 0.045, 0.055, 0.22, 0, mattressTopY + 0.068, duvetZ - duvetD / 2 + 0.10, linenWhite, 0.026, 3);

    // 2 plush angled sleeping pillows
    [-w * 0.23, w * 0.23].forEach((px) => {
      const pil = addRoundedBox(
        grp,
        w * 0.39,
        0.135,
        0.42,
        px,
        mattressTopY + 0.095,
        -d / 2 + headT + 0.24,
        pillowMat,
        0.055,
        3
      );
      pil.rotation.x = 0.28;
    });

    // 2 smaller warm terracotta/sand decorative throw pillows in front
    [-w * 0.19, w * 0.19].forEach((px, idx) => {
      const ap = addRoundedBox(
        grp,
        w * 0.27,
        0.105,
        0.28,
        px,
        mattressTopY + 0.09,
        -d / 2 + headT + 0.44,
        accentPillowMat,
        0.042,
        3
      );
      ap.rotation.set(0.42, idx === 0 ? 0.12 : -0.12, 0);
    });

    // Folded knit foot throw blanket draped over foot of bed & both sides
    const throwZ = d / 2 - 0.34;
    addRoundedBox(grp, matW + 0.07, 0.032, 0.48, 0, mattressTopY + 0.088, throwZ, throwMat, 0.014, 3);
    [-1, 1].forEach((side) => {
      const sideDrape = addRoundedBox(
        grp,
        0.028,
        0.24,
        0.46,
        side * (matW / 2 + 0.032),
        mattressTopY - 0.025,
        throwZ,
        throwMat,
        0.011,
        2
      );
      sideDrape.rotation.z = side * 0.04;
    });

  // -------------------------------------------------------------------------
  // 7a. FLAT-WEAVE STRIPED RUNNER (Hallway & Kitchen Runners)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('runner')) {
    const longAlongX = w >= d;
    const runnerTex = createFlatWeaveRunnerTextures(ctx, color, longAlongX);
    const sheenTint = new THREE.Color(color || '#cfc4b4').lerp(new THREE.Color(0xfaf8f5), 0.35);
    const runnerMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: runnerTex.map,
      bumpMap: runnerTex.bumpMap,
      bumpScale: 0.0045,
      roughness: 0.93,
      metalness: 0.0,
      sheen: 0.42,
      sheenRoughness: 0.86,
      sheenColor: sheenTint,
    });
    const rugH = Math.max(0.008, Math.min(0.015, h || 0.010));
    addRoundedBox(grp, w, rugH, d, 0, 0.008 + rugH / 2, 0, runnerMat, Math.min(0.003, rugH * 0.32), 2, false);

  // -------------------------------------------------------------------------
  // 7. RUG — IKEA STOENSE Low-Pile Ecru Rug
  // -------------------------------------------------------------------------
  } else if (idLower.includes('rug') || idLower.includes('carpet') || idLower.includes('vloerkleed')) {
    const rugMat = createFabricMaterial(color, {
      repeat: [6, 6],
      pile: true,
      roughness: 0.96,
      sheen: 0.45,
    });
    const rugH = Math.max(0.012, h);
    // Flooring top surface is at y = 0.008 m, so sit cleanly on top with soft beveled edges
    addRoundedBox(grp, w, rugH, d, 0, 0.008 + rugH / 2, 0, rugMat, Math.min(0.004, rugH * 0.35), 2, false);

  // -------------------------------------------------------------------------
  // 8. WARDROBE — IKEA PAX / FORSAND Matte White
  // -------------------------------------------------------------------------
  } else if (idLower.includes('wardrobe')) {
    const cabMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.36,
      metalness: 0.03,
    });
    const plinthH = 0.075;
    const bodyH = Math.max(0.4, h - plinthH);
    const doorT = 0.022;

    // Recessed plinth
    addBox(grp, w - 0.016, plinthH, d - 0.05, 0, plinthH / 2, -0.02, cabMat);
    // Carcass body
    addBox(grp, w, bodyH, d - doorT, 0, plinthH + bodyH / 2, -doorT / 2, cabMat);
    // Crisp dark shadow recess behind doors
    addBox(grp, w - 0.008, bodyH - 0.008, 0.006, 0, plinthH + bodyH / 2, d / 2 - doorT, darkMat, false);

    // Individual 50 cm PAX doors with crisp bevels & paired brushed vertical handles
    const doorCount = Math.max(2, Math.round(w / 0.50));
    const doorW = w / doorCount;
    for (let i = 0; i < doorCount; i++) {
      const dx = -w / 2 + doorW * (i + 0.5);
      addRoundedBox(
        grp,
        doorW - 0.005,
        bodyH - 0.006,
        doorT,
        dx,
        plinthH + bodyH / 2,
        d / 2 - doorT / 2,
        cabMat,
        0.004,
        2
      );
      // Pair handles neatly toward shared meeting seams
      const pairSide = i % 2 === 0 ? 1 : -1;
      const hx = dx + pairSide * (doorW / 2 - 0.042);
      addHandleBar(grp, 0.28, 0.011, 0.026, hx, plinthH + bodyH * 0.47, d / 2, brushedSteelMat, true);
    }

  // -------------------------------------------------------------------------
  // 9. TV STAND — 160 cm Black Tempered Glass & Mirror-Chrome Steel
  // -------------------------------------------------------------------------
  } else if (idLower.includes('tv-stand') || idLower.includes('media-console') || idLower.includes('lowboard')) {
    const glossGlass = new THREE.MeshPhysicalMaterial({
      color: 0x07090c,
      roughness: 0.07,
      metalness: 0.05,
      clearcoat: 0.72,
      clearcoatRoughness: 0.05,
      envMapIntensity: 0.42,
    });
    const glossBody = new THREE.MeshPhysicalMaterial({
      color: 0x0d1015,
      roughness: 0.16,
      metalness: 0.06,
      clearcoat: 0.65,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.45,
    });
    const chromeSteel = createBrushedMetalMaterial('#e4e9ee', { metalness: 0.95, roughness: 0.10 });

    const footH = 0.042;
    const midY = h * 0.56;
    const glassT = 0.016;
    const drawerUnitH = Math.max(0.12, midY - footH);

    // 4 cylindrical chrome steel feet with flanged collars
    const footGeo = new THREE.CylinderGeometry(0.018, 0.016, footH, 16);
    const footCollarGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.007, 16);
    [
      [-w / 2 + 0.065, -d / 2 + 0.065],
      [w / 2 - 0.065, -d / 2 + 0.065],
      [-w / 2 + 0.065, d / 2 - 0.065],
      [w / 2 - 0.065, d / 2 - 0.065],
    ].forEach(([lx, lz]) => {
      const f = new THREE.Mesh(footGeo, chromeSteel);
      f.position.set(lx, footH / 2, lz);
      f.castShadow = true;
      grp.add(f);
      const fc = new THREE.Mesh(footCollarGeo, chromeSteel);
      fc.position.set(lx, footH - 0.0035, lz);
      grp.add(fc);
    });

    // Lower glossy-black drawer carcass
    addRoundedBox(grp, w - 0.02, drawerUnitH, d - 0.024, 0, footH + drawerUnitH / 2, -0.004, glossBody, 0.005, 2);

    // 3 flush glossy-black drawer fronts with crisp shadow reveals & slim brushed-chrome handles
    const panelW = (w - 0.032) / 3;
    for (let i = 0; i < 3; i++) {
      const px = -w / 2 + 0.016 + panelW * (i + 0.5);
      addRoundedBox(
        grp,
        panelW - 0.008,
        drawerUnitH - 0.014,
        0.018,
        px,
        footH + drawerUnitH / 2,
        d / 2 - 0.011,
        glossBody,
        0.004,
        2
      );
      addHandleBar(
        grp,
        Math.min(0.18, panelW * 0.38),
        0.010,
        0.022,
        px,
        footH + drawerUnitH * 0.72,
        d / 2 - 0.002,
        chromeSteel,
        false
      );
    }

    // Middle beveled tempered black glass slab
    addRoundedBox(grp, w, glassT, d, 0, midY + glassT / 2, 0, glossGlass, 0.003, 2);

    // Sleek low-profile black media box (Apple TV / receiver) centered on middle shelf
    const mediaBoxH = 0.036;
    const mediaY = midY + glassT + mediaBoxH / 2;
    addRoundedBox(grp, 0.28, mediaBoxH, 0.16, 0, mediaY, 0.02, matteBlackSteel, 0.007, 2);
    // Tiny standby white LED dot
    const ledDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.003, 10),
      new THREE.MeshBasicMaterial({ color: 0xe2f1ff })
    );
    ledDot.position.set(0.10, mediaY - 0.002, 0.1005);
    grp.add(ledDot);

    // 6 mirror-polished chrome cylindrical pillars with top/bottom machined flanged collars
    const topGlassBottom = h - glassT;
    const midGlassTop = midY + glassT;
    const pillarH = Math.max(0.04, topGlassBottom - midGlassTop);
    const pillarGeo = new THREE.CylinderGeometry(0.017, 0.017, pillarH, 20);
    const collarGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.008, 20);
    const xCoords = [-w / 2 + 0.075, 0, w / 2 - 0.075];
    const zCoords = [-d / 2 + 0.065, d / 2 - 0.065];
    for (const px of xCoords) {
      for (const pz of zCoords) {
        const pillar = new THREE.Mesh(pillarGeo, chromeSteel);
        pillar.position.set(px, midGlassTop + pillarH / 2, pz);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        grp.add(pillar);

        const cBot = new THREE.Mesh(collarGeo, chromeSteel);
        cBot.position.set(px, midGlassTop + 0.004, pz);
        grp.add(cBot);

        const cTop = new THREE.Mesh(collarGeo, chromeSteel);
        cTop.position.set(px, topGlassBottom - 0.004, pz);
        grp.add(cTop);
      }
    }

    // Top beveled tempered black glass slab
    addRoundedBox(grp, w, glassT, d, 0, h - glassT / 2, 0, glossGlass, 0.003, 2);

  // -------------------------------------------------------------------------
  // 10. WALL-MOUNTED 55" OLED TV
  // -------------------------------------------------------------------------
  } else if (idLower.includes('tv-f-wall') || idLower.endsWith('-tv')) {
    const bezelMat = createBrushedMetalMaterial('#14171c', { metalness: 0.55, roughness: 0.34, envMapIntensity: 0.55 });
    const oledScreenMat = new THREE.MeshPhysicalMaterial({
      color: 0x080a0f,
      roughness: 0.09,
      metalness: 0.05,
      clearcoat: 0.65,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.38,
    });

    const panelT = 0.014;
    const panelZ = d / 2 - panelT / 2;

    // Ultra-thin anodized black aluminum OLED bezel frame
    addRoundedBox(grp, w, h, panelT, 0, h / 2, panelZ, bezelMat, 0.003, 2);

    // Glossy anti-glare OLED screen panel recessed inside razor-thin 8 mm bezel
    const screenW = Math.max(0.1, w - 0.016);
    const screenH = Math.max(0.1, h - 0.020);
    addBox(grp, screenW, screenH, 0.003, 0, h / 2 + 0.002, panelZ + panelT / 2 + 0.001, oledScreenMat, false);

    // Subtle tiny standby power LED on lower chin
    const standby = new THREE.Mesh(
      new THREE.CircleGeometry(0.0035, 10),
      new THREE.MeshBasicMaterial({ color: 0xf87171 })
    );
    standby.position.set(0, 0.007, panelZ + panelT / 2 + 0.0028);
    grp.add(standby);

    // Authentic slim lower-rear electronics housing (classic OLED step profile)
    addRoundedBox(grp, w * 0.78, h * 0.44, 0.022, 0, h * 0.30, panelZ - panelT / 2 - 0.010, darkMat, 0.006, 2);

    // Realistic VESA wall-mount bracket behind the TV reaching toward -d/2
    const bracketZ = -d / 2 + 0.008;
    addBox(grp, w * 0.44, 0.075, 0.012, 0, h * 0.50, bracketZ, matteBlackSteel, false);
    [-w * 0.16, w * 0.16].forEach((vx) => {
      addBox(grp, 0.024, h * 0.42, 0.016, vx, h * 0.48, bracketZ + 0.012, matteBlackSteel, false);
    });

  // -------------------------------------------------------------------------
  // 11. CURATED MULTI-ROOM ARTWORK GALLERY (OAK & MATTE-BLACK FRAMED ART)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('painting') || idLower.includes('wall-art') || idLower.includes('art-')) {
    const hasExplicitColor = Boolean(item.color_hex || shop.color_hex);
    const frameColorHex = hasExplicitColor
      ? color
      : idLower.includes('art-office')
        ? '#1f2226'
        : '#c8a882';
    const fc = new THREE.Color(frameColorHex);
    const fcHex = fc.getHex();
    const sr = ((fcHex >> 16) & 255) / 255;
    const sg = ((fcHex >> 8) & 255) / 255;
    const sb = (fcHex & 255) / 255;
    const srgbLuma = sr * 0.299 + sg * 0.587 + sb * 0.114;
    const srgbMax = Math.max(sr, sg, sb);
    const srgbMin = Math.min(sr, sg, sb);
    const srgbSat = srgbMax > 0 ? (srgbMax - srgbMin) / srgbMax : 0;
    const isDarkMetalFrame = srgbLuma < 0.26 && srgbSat < 0.35;

    const totalD = Math.max(0.024, d);
    const minDim = Math.min(w, h);
    const border = isDarkMetalFrame
      ? Math.min(0.020, minDim * 0.036)
      : Math.min(0.036, minDim * 0.048);
    const matBorder = Math.max(0.036, Math.min(0.056, minDim * 0.062));

    const frameMat = isDarkMetalFrame
      ? createBrushedMetalMaterial(frameColorHex, { metalness: 0.55, roughness: 0.34 })
      : createWoodFurnitureMaterial(frameColorHex, { repeat: [1.5, 1.5], roughness: 0.48 });
    const backingMat = new THREE.MeshStandardMaterial({ color: 0x2d2621, roughness: 0.86, metalness: 0.02 });
    const passePartoutMat = createPlasterMaterial('#f6f1e7', { textured: false, roughness: 0.88 });
    const glazingMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.065,
      roughness: 0.04,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.15,
      depthWrite: false,
    });

    // Sculpted mitered/beveled gallery frame (oak or slim matte-black aluminum)
    const frameGeo = createBeveledRectFrameGeometry(
      w,
      h,
      border,
      totalD,
      isDarkMetalFrame ? 0.0016 : 0.0032,
      isDarkMetalFrame ? 0.0018 : 0.0032,
      isDarkMetalFrame ? 2 : 3
    );
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    grp.add(frameMesh);

    const innerW = Math.max(0.08, w - border * 2);
    const innerH = Math.max(0.08, h - border * 2);

    // Solid dark recessed backing board sealing the rear cavity
    const backT = Math.max(0.004, totalD * 0.22);
    addBox(grp, innerW + 0.006, innerH + 0.006, backT, 0, h / 2, -totalD * 0.34, backingMat, false);

    // Select bespoke curated room artwork texture by idLower
    let artTex;
    if (idLower.includes('art-bedroom') || (idLower.includes('bedroom') && !idLower.includes('painting'))) {
      artTex = createBedroomCoastalArtTexture(ctx);
    } else if (idLower.includes('art-office') || (idLower.includes('office') && !idLower.includes('painting'))) {
      artTex = createOfficeBauhausArtTexture(ctx);
    } else if (idLower.includes('art-hallway') || idLower.includes('art-hal') || idLower.includes('hallway')) {
      artTex = createHallwayBotanicalArtTexture(ctx);
    } else if (idLower.includes('art-dining') || idLower.includes('art-kitchen') || idLower.includes('dining')) {
      artTex = createDiningStillLifeArtTexture(ctx);
    } else {
      artTex = createAbstractPaintingTexture(ctx);
    }

    const artMat = new THREE.MeshStandardMaterial({
      map: artTex,
      roughness: 0.66,
      metalness: 0.02,
    });

    // Recessed painterly canvas tucked cleanly behind passe-partout window
    const artW = Math.max(0.05, innerW - matBorder * 2);
    const artH = Math.max(0.05, innerH - matBorder * 2);
    const artZ = -totalD * 0.10;
    addBox(grp, artW + 0.012, artH + 0.012, 0.003, 0, h / 2, artZ, artMat, false);

    // Crisp off-white museum passe-partout mat with 45°-beveled inner window cut
    const matGeo = createBeveledRectFrameGeometry(
      innerW + 0.004,
      innerH + 0.004,
      matBorder + 0.002,
      0.005,
      0.0014,
      0.0014,
      1
    );
    const matMesh = new THREE.Mesh(matGeo, passePartoutMat);
    matMesh.position.set(0, border - 0.002, totalD * 0.10);
    matMesh.castShadow = false;
    matMesh.receiveShadow = true;
    grp.add(matMesh);

    // Subtle recessed museum anti-reflective protective glass pane
    const glassMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(innerW + 0.002, innerH + 0.002),
      glazingMat
    );
    glassMesh.position.set(0, h / 2, totalD * 0.32);
    glassMesh.castShadow = false;
    glassMesh.receiveShadow = false;
    grp.add(glassMesh);

  // -------------------------------------------------------------------------
  // 12a. COFFEE TABLE — IKEA LISTERBY Ø 80 cm Oak (or oblong in demo)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('coffee-table')) {
    const oakMat = createWoodFurnitureMaterial(color, { repeat: [1.5, 1.5], roughness: 0.44 });
    const topT = 0.030;
    const r = Math.min(w, d) / 2;
    const scaleX = w / (2 * r);
    const scaleZ = d / (2 * r);

    // Smoothly beveled round/oval oak tabletop
    const topMesh = new THREE.Mesh(createRoundTabletopGeometry(r, topT, 40), oakMat);
    topMesh.position.set(0, h - topT / 2, 0);
    topMesh.scale.set(scaleX, 1, scaleZ);
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    grp.add(topMesh);

    // Subtle recessed oak under-apron ring
    const apronMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.74, r * 0.74, 0.028, 32, 1, true),
      oakMat
    );
    apronMesh.position.set(0, h - topT - 0.014, 0);
    apronMesh.scale.set(scaleX, 1, scaleZ);
    grp.add(apronMesh);

    // 4 tapered splayed matching oak legs
    const legH = Math.max(0.05, h - topT);
    const legGeo = new THREE.CylinderGeometry(0.019, 0.012, legH, 16);
    const legRad = r * 0.72;
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(legGeo, oakMat);
      leg.position.set(Math.cos(angle) * legRad * scaleX, legH / 2, Math.sin(angle) * legRad * scaleZ);
      leg.rotation.z = -Math.cos(angle) * 0.075;
      leg.rotation.x = Math.sin(angle) * 0.075;
      leg.castShadow = true;
      leg.receiveShadow = true;
      grp.add(leg);
    }

    // Recessed LISTERBY slatted oak lower shelf at y = 0.14
    const shelfY = 0.14;
    const shelfR = r * 0.72;
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(shelfR, 0.010, 10, 36), oakMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.set(0, shelfY, 0);
    rimRing.scale.set(scaleX, scaleZ, 1);
    rimRing.castShadow = true;
    rimRing.receiveShadow = true;
    grp.add(rimRing);

    const slatCount = 9;
    const slatStep = (shelfR * 1.72) / slatCount;
    for (let i = 0; i < slatCount; i++) {
      const sz = -shelfR * 0.86 + (i + 0.5) * slatStep;
      const chord = Math.sqrt(Math.max(0.001, shelfR * shelfR - sz * sz)) * 2 * scaleX;
      if (chord > 0.06) {
        addRoundedBox(grp, chord - 0.01, 0.012, 0.022, 0, shelfY, sz * scaleZ, oakMat, 0.003, 2);
      }
    }

    // Lived-in styling on lower shelf: 2 stacked hardcover art books
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf2ebdd, roughness: 0.85 });
    const artBook1 = createFabricMaterial('#6d7d6a', { repeat: [2, 2], sheen: 0.35 });
    const artBook2 = createFabricMaterial('#c8b094', { repeat: [2, 2], sheen: 0.35 });
    addHardcoverBook(grp, 0.24, 0.024, 0.19, -0.02, shelfY + 0.018, 0.01, artBook1, pageMat, 0, 0.18, 0);
    addHardcoverBook(grp, 0.21, 0.020, 0.16, -0.01, shelfY + 0.040, 0.00, artBook2, pageMat, 0, -0.08, 0);

    // Lived-in styling on tabletop: cork coaster + matte stoneware coffee mug + small ceramic bowl
    const coasterMat = createWoodFurnitureMaterial('#b38b61', { roughness: 0.82 });
    const mugMat = createPlasterMaterial('#efe8dc', { textured: false });
    const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x2c1b10, roughness: 0.15, metalness: 0.05 });

    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.005, 20), coasterMat);
    coaster.position.set(0.14 * scaleX, h + 0.0025, -0.09 * scaleZ);
    grp.add(coaster);

    const mugGrp = new THREE.Group();
    const mugBody = new THREE.Mesh(createCeramicPotGeometry(0.034, 0.038, 0.037, 0.085, 20), mugMat);
    mugBody.castShadow = true;
    mugGrp.add(mugBody);
    const coffeeDisk = new THREE.Mesh(new THREE.CircleGeometry(0.032, 16), coffeeMat);
    coffeeDisk.rotation.x = -Math.PI / 2;
    coffeeDisk.position.y = 0.072;
    mugGrp.add(coffeeDisk);
    const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 8, 16, Math.PI), mugMat);
    mugHandle.rotation.z = -Math.PI / 2;
    mugHandle.position.set(0.036, 0.044, 0);
    mugGrp.add(mugHandle);
    mugGrp.position.set(0.14 * scaleX, h + 0.005, -0.09 * scaleZ);
    mugGrp.rotation.y = 0.6;
    grp.add(mugGrp);

    // Small matte terracotta catch-all stoneware dish on opposite side
    const bowlMat = createPlasterMaterial('#b97355', { textured: true });
    const bowl = new THREE.Mesh(createCeramicPotGeometry(0.052, 0.078, 0.082, 0.032, 24), bowlMat);
    bowl.position.set(-0.14 * scaleX, h, 0.10 * scaleZ);
    bowl.castShadow = true;
    grp.add(bowl);

  // -------------------------------------------------------------------------
  // 12b. SIDE TABLE — IKEA GLADOM Black Powder-Coated Tray Table
  // -------------------------------------------------------------------------
  } else if (idLower.includes('side-table')) {
    const steelMat = createBrushedMetalMaterial(color, { metalness: 0.34, roughness: 0.46 });
    const r = Math.min(w, d) / 2;
    const rimH = 0.025;
    const trayBottomY = h - rimH;

    // Authentic hollow raised-rim removable tray top (LatheGeometry!)
    const trayMesh = new THREE.Mesh(createRaisedRimTrayGeometry(r, rimH, 0.0045, 36), steelMat);
    trayMesh.position.set(0, trayBottomY, 0);
    trayMesh.castShadow = true;
    trayMesh.receiveShadow = true;
    grp.add(trayMesh);

    // Slim tubular support ring directly under the removable tray
    const supportRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.90, 0.0065, 8, 32), steelMat);
    supportRing.rotation.x = Math.PI / 2;
    supportRing.position.set(0, trayBottomY - 0.006, 0);
    grp.add(supportRing);

    // 4 slim tubular splayed steel legs + lower X cross-brace
    const legH = Math.max(0.05, trayBottomY - 0.004);
    const legGeo = new THREE.CylinderGeometry(0.0075, 0.0075, legH, 12);
    const topR = r * 0.88;
    const botR = r * 0.96;
    const crossY = 0.14;
    const crossRatio = crossY / legH;
    const crossR = botR + (topR - botR) * crossRatio;

    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const midR = (topR + botR) / 2;
      const leg = new THREE.Mesh(legGeo, steelMat);
      leg.position.set(Math.cos(angle) * midR, legH / 2, Math.sin(angle) * midR);
      const tilt = Math.atan2(botR - topR, legH);
      leg.rotation.z = -Math.cos(angle) * tilt;
      leg.rotation.x = Math.sin(angle) * tilt;
      leg.castShadow = true;
      grp.add(leg);
    }

    // Lower X cross-brace connecting diagonally opposite legs
    const braceLen = crossR * 2;
    const braceGeo = new THREE.CylinderGeometry(0.006, 0.006, braceLen, 10);
    [Math.PI / 4, -Math.PI / 4].forEach((rotY) => {
      const brace = new THREE.Mesh(braceGeo, steelMat);
      brace.rotation.z = Math.PI / 2;
      brace.rotation.y = rotY;
      brace.position.set(0, crossY, 0);
      grp.add(brace);
    });

  // -------------------------------------------------------------------------
  // 13. READING LAMP / OFFICE LAMP — IKEA NYMÅNE Floor Lamp
  // -------------------------------------------------------------------------
  } else if (
    idLower.includes('reading-lamp') ||
    idLower.includes('floor-lamp') ||
    idLower.includes('office-lamp')
  ) {
    const isOfficeLamp = idLower.includes('office-lamp');
    const lampMetal = createBrushedMetalMaterial(color, { metalness: 0.45, roughness: 0.42 });
    const brassAccent = createBrushedMetalMaterial('#c9a45c', { metalness: 0.86, roughness: 0.26 });

    // Weighted beveled round steel base (LatheGeometry)
    const basePts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.148, 0),
      new THREE.Vector2(0.145, 0.014),
      new THREE.Vector2(0.125, 0.025),
      new THREE.Vector2(0.032, 0.030),
      new THREE.Vector2(0.018, 0.044),
      new THREE.Vector2(0.001, 0.044),
    ];
    const base = new THREE.Mesh(new THREE.LatheGeometry(basePts, 28), lampMetal);
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    // Slender vertical pole + subtle brass joint collar
    const poleTopY = Math.max(0.6, h * 0.78);
    const poleH = poleTopY - 0.038;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, poleH, 14), lampMetal);
    pole.position.set(0, 0.038 + poleH / 2, -0.045);
    pole.castShadow = true;
    grp.add(pole);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.042, 14), brassAccent);
    collar.position.set(0, poleTopY, -0.045);
    grp.add(collar);

    // Gracefully arched brass/black swan neck (TubeGeometry along CatmullRomCurve3)
    const shadeX = 0;
    const shadeY = h * 0.85;
    const shadeZ = 0.16;
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, poleTopY + 0.01, -0.045),
      new THREE.Vector3(0, h * 0.94, -0.025),
      new THREE.Vector3(0, h * 0.99, 0.065),
      new THREE.Vector3(shadeX, shadeY + 0.095, shadeZ),
    ]);
    const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 24, 0.0085, 10, false), brassAccent);
    neck.castShadow = true;
    grp.add(neck);

    // Brass bulb socket holder
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.020, 0.042, 14), brassAccent);
    socket.position.set(shadeX, shadeY + 0.068, shadeZ);
    grp.add(socket);

    // Warm textured linen drum shade with inner 2700K glow
    const shadeMat = createFabricMaterial('#f4ead8', {
      repeat: [3, 2],
      sheen: 0.5,
      side: THREE.DoubleSide,
    });
    shadeMat.side = THREE.DoubleSide;
    shadeMat.emissive = new THREE.Color(0xffb866);
    shadeMat.emissiveIntensity = 0.14;
    registerEmissive(ctx, shadeMat, 'shade');

    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.148, 0.195, 28, 1, true), shadeMat);
    shade.position.set(shadeX, shadeY, shadeZ);
    shade.castShadow = true;
    grp.add(shade);

    // Top & bottom thin rolled metal trim rings on the shade
    const topTrim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.003, 8, 28), lampMetal);
    topTrim.rotation.x = Math.PI / 2;
    topTrim.position.set(shadeX, shadeY + 0.097, shadeZ);
    grp.add(topTrim);

    const botTrim = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.003, 8, 28), lampMetal);
    botTrim.rotation.x = Math.PI / 2;
    botTrim.position.set(shadeX, shadeY - 0.097, shadeZ);
    grp.add(botTrim);

    // Glowing warm 2700K bulb
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff4dc,
      emissive: new THREE.Color(0xffbe6a),
      emissiveIntensity: 0.22,
      roughness: 0.2,
    });
    registerEmissive(ctx, bulbMat, 'bulb');
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 12), bulbMat);
    bulb.position.set(shadeX, shadeY + 0.015, shadeZ);
    grp.add(bulb);

    if (!isOfficeLamp) {
      // Actual warm 2700K PointLight inside reading-lamp shade
      const lampLight = new THREE.PointLight(0xffb45c, 0.12, 4.8, 1.7);
      lampLight.position.set(shadeX, shadeY - 0.02, shadeZ);
      grp.add(lampLight);

      ctx?.practicalLights?.push({
        type: 'reading-lamp',
        role: 'reading-lamp',
        light: lampLight,
        shadeMat,
        bulbMat,
      });
    } else {
      // Soft translucent 2700K downward light cone (saves a WebGL PointLight slot in compact office!)
      const beamTex = createBeamConeTexture(ctx);
      const coneMat = new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xffb662,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      registerEmissive(ctx, coneMat, 'halo', 0.34);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.14, 0.56, 20, 1, true), coneMat);
      cone.rotation.x = Math.PI; // narrow bright end up at shade rim, wide transparent end downward
      cone.position.set(shadeX, shadeY - 0.37, shadeZ);
      grp.add(cone);
    }

  // -------------------------------------------------------------------------
  // 14. TALL PLANT — 1.75 m Indoor Olive / Ficus Tree (Lathe Pot + Instanced Leaves)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('tall-plant') || idLower.includes('floor-plant')) {
    const potH = 0.38;
    const potMat = createPlasterMaterial(color || '#d9cfc1', { textured: true });
    const pot = new THREE.Mesh(createCeramicPotGeometry(0.125, 0.185, 0.178, potH, 32), potMat);
    pot.castShadow = true;
    pot.receiveShadow = true;
    grp.add(pot);

    // Dark potting soil mound
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x2b2017, roughness: 0.96 });
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.152, 0.028, 24), soilMat);
    soil.position.set(0, potH - 0.032, 0);
    soil.receiveShadow = true;
    grp.add(soil);

    // 3 organic curved multi-forked woody trunks + secondary branches
    const barkMat = createWoodFurnitureMaterial('#6a533e', { repeat: [1, 3], roughness: 0.86 });
    const scaleH = h / 1.75;
    const branchSpecs = [
      // Main tall trunk
      {
        pts: [
          [0.00, 0.34, 0.00],
          [-0.02, 0.65 * scaleH, 0.02],
          [0.01, 1.02 * scaleH, -0.02],
          [-0.02, 1.42 * scaleH, 0.03],
        ],
        r0: 0.024,
        r1: 0.007,
        leafCount: 34,
        spread: 0.16,
      },
      // Main trunk fork A (upper east)
      {
        pts: [
          [0.00, 0.94 * scaleH, -0.01],
          [0.10, 1.18 * scaleH, -0.06],
          [0.18, 1.44 * scaleH, -0.10],
        ],
        r0: 0.013,
        r1: 0.004,
        leafCount: 28,
        spread: 0.14,
      },
      // Main trunk fork B (upper west-south)
      {
        pts: [
          [-0.01, 1.06 * scaleH, 0.00],
          [-0.12, 1.26 * scaleH, 0.09],
          [-0.20, 1.48 * scaleH, 0.14],
        ],
        r0: 0.012,
        r1: 0.004,
        leafCount: 26,
        spread: 0.14,
      },
      // Secondary leaning trunk (southeast)
      {
        pts: [
          [0.03, 0.34, 0.02],
          [0.08, 0.68 * scaleH, 0.06],
          [0.14, 1.04 * scaleH, 0.11],
          [0.19, 1.26 * scaleH, 0.15],
        ],
        r0: 0.019,
        r1: 0.005,
        leafCount: 28,
        spread: 0.14,
      },
      // Secondary fork (mid-north)
      {
        pts: [
          [0.09, 0.78 * scaleH, 0.07],
          [0.04, 1.02 * scaleH, -0.12],
          [0.02, 1.22 * scaleH, -0.18],
        ],
        r0: 0.010,
        r1: 0.004,
        leafCount: 24,
        spread: 0.13,
      },
      // Third shorter lower trunk (west-north)
      {
        pts: [
          [-0.04, 0.34, -0.02],
          [-0.11, 0.62 * scaleH, -0.06],
          [-0.19, 0.94 * scaleH, -0.09],
          [-0.23, 1.12 * scaleH, -0.11],
        ],
        r0: 0.017,
        r1: 0.005,
        leafCount: 26,
        spread: 0.13,
      },
      // Lower crown accent twig (south-west)
      {
        pts: [
          [-0.09, 0.64 * scaleH, -0.04],
          [-0.12, 0.84 * scaleH, 0.10],
          [-0.14, 1.00 * scaleH, 0.16],
        ],
        r0: 0.009,
        r1: 0.004,
        leafCount: 22,
        spread: 0.12,
      },
    ];

    const branchCurves = branchSpecs.map((spec) => {
      const curve = new THREE.CatmullRomCurve3(spec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const tube = new THREE.Mesh(createTaperedTubeGeometry(curve, 16, spec.r0, spec.r1, 8), barkMat);
      tube.castShadow = true;
      tube.receiveShadow = true;
      grp.add(tube);
      return { curve, spec };
    });

    // InstancedMesh of ~188 individual curved botanical olive/ficus leaves
    const totalLeaves = branchSpecs.reduce((sum, sp) => sum + sp.leafCount, 0);
    const leafGeo = createOliveLeafGeometry(0.092, 0.031);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.50,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const leavesInst = new THREE.InstancedMesh(leafGeo, leafMat, totalLeaves);
    const rand = createSeededRandom(202691);
    const dummy = new THREE.Object3D();
    const leafPalette = [
      new THREE.Color('#3b5936'), // deep olive
      new THREE.Color('#4b6d41'), // mid botanical green
      new THREE.Color('#648352'), // sunlit warm olive
      new THREE.Color('#779166'), // silvery-sage olive highlight
    ];

    let idx = 0;
    const maxRadius = Math.max(0.24, w * 0.52);
    for (const { curve, spec } of branchCurves) {
      for (let i = 0; i < spec.leafCount; i++) {
        const t = 0.42 + rand() * 0.58;
        const pt = curve.getPointAt(t);
        const azimuth = rand() * Math.PI * 2;
        const dist = (0.015 + rand() * spec.spread) * (0.65 + 0.5 * t);
        const lx = THREE.MathUtils.clamp(pt.x + Math.cos(azimuth) * dist, -maxRadius, maxRadius);
        const lz = THREE.MathUtils.clamp(pt.z + Math.sin(azimuth) * dist, -maxRadius, maxRadius);
        const ly = Math.min(h - 0.03, pt.y + (rand() - 0.35) * spec.spread * 0.95);

        dummy.position.set(lx, ly, lz);
        dummy.rotation.set(
          -0.25 + (rand() - 0.5) * 1.15,
          azimuth + (rand() - 0.5) * 0.9,
          (rand() - 0.5) * 0.75
        );
        const sc = 0.78 + rand() * 0.55;
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        leavesInst.setMatrixAt(idx, dummy.matrix);

        // Upper/outer leaves catch more sun -> brighter olive tone
        const colorIdx = ly > h * 0.72
          ? (rand() > 0.35 ? 2 : 3)
          : (rand() > 0.45 ? 1 : 0);
        leavesInst.setColorAt(idx, leafPalette[colorIdx]);
        idx++;
      }
    }
    leavesInst.instanceMatrix.needsUpdate = true;
    if (leavesInst.instanceColor) leavesInst.instanceColor.needsUpdate = true;
    leavesInst.castShadow = true;
    leavesInst.receiveShadow = true;
    grp.add(leavesInst);

  // -------------------------------------------------------------------------
  // 15. CURTAINS — 260 cm Wave-Pleated Dark Navy Drapes + Matte-Black Rod
  // -------------------------------------------------------------------------
  } else if (idLower.includes('curtain')) {
    const rodMat = createBrushedMetalMaterial('#1b1d22', { metalness: 0.65, roughness: 0.38 });
    const railY = h - 0.030;

    // Slim matte-black metal curtain rod
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, w + 0.06, 16), rodMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, railY, 0);
    rail.castShadow = true;
    grp.add(rail);

    // Sculpted end finials
    const finialPts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.014, 0),
      new THREE.Vector2(0.022, 0.012),
      new THREE.Vector2(0.022, 0.024),
      new THREE.Vector2(0.012, 0.034),
      new THREE.Vector2(0.001, 0.036),
    ];
    const finialGeo = new THREE.LatheGeometry(finialPts, 16);
    [-1, 1].forEach((side) => {
      const fin = new THREE.Mesh(finialGeo, rodMat);
      fin.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      fin.position.set(side * (w / 2 + 0.025), railY, 0);
      grp.add(fin);
    });

    // 3 wall brackets toward -Z with circular mounting rosettes
    [-w * 0.42, 0, w * 0.42].forEach((bx) => {
      addBox(grp, 0.014, 0.018, 0.072, bx, railY, -0.036, rodMat, false);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 14), rodMat);
      plate.rotation.x = Math.PI / 2;
      plate.position.set(bx, railY, -0.072);
      grp.add(plate);
    });

    // Wave-pleated heavy drapery fabric material
    const fabricMat = createFabricMaterial(color, {
      repeat: [4, 6],
      sheen: 0.7,
      side: THREE.DoubleSide,
    });
    fabricMat.side = THREE.DoubleSide;

    const drapeH = Math.max(0.25, h - 0.056);
    const drapeY = 0.014 + drapeH / 2;
    const panelW = Math.min(0.46, w * 0.21);
    const panelGeo = createWaveCurtainGeometry(panelW, drapeH, 5.5, 0.044, 84, 22);
    const ringGeo = new THREE.TorusGeometry(0.018, 0.0028, 8, 16);

    [-1, 1].forEach((side) => {
      const centerX = side < 0 ? -w / 2 + panelW / 2 + 0.02 : w / 2 - panelW / 2 - 0.02;
      const drape = new THREE.Mesh(panelGeo, fabricMat);
      drape.position.set(centerX, drapeY, 0.008);
      if (side > 0) drape.scale.x = -1; // mirror pleat phase symmetrically
      drape.castShadow = true;
      drape.receiveShadow = true;
      grp.add(drape);

      // Curtain rings threaded along rod across each panel
      const ringCount = 8;
      for (let i = 0; i < ringCount; i++) {
        const rx = centerX - panelW * 0.46 + (i / (ringCount - 1)) * panelW * 0.92;
        const ring = new THREE.Mesh(ringGeo, rodMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(rx, railY, 0);
        grp.add(ring);
      }
    });

    // Bedroom layered inner translucent sheer voile panel behind main rod
    if (idLower.includes('bedroom-curtain')) {
      const sheerW = Math.max(0.4, w - 0.56);
      const sheerZ = -0.028;

      // Slim inner sheer voile track/rod mounted behind main rod
      const innerRodMat = createBrushedMetalMaterial('#e5e3de', { metalness: 0.42, roughness: 0.34 });
      const innerRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, sheerW + 0.06, 12),
        innerRodMat
      );
      innerRail.rotation.z = Math.PI / 2;
      innerRail.position.set(0, railY - 0.002, sheerZ);
      grp.add(innerRail);

      // Soft translucent off-white voile wave-pleated curtain spanning the window opening
      const voileMat = new THREE.MeshPhysicalMaterial({
        color: 0xf7f4ee,
        transparent: true,
        opacity: 0.44,
        roughness: 0.92,
        metalness: 0.0,
        sheen: 0.35,
        sheenRoughness: 0.85,
        sheenColor: new THREE.Color(0xffffff),
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const sheerPleats = Math.max(7, Math.round(sheerW * 7.5));
      const sheerGeo = createWaveCurtainGeometry(sheerW, drapeH, sheerPleats, 0.018, 96, 20);
      const sheerMesh = new THREE.Mesh(sheerGeo, voileMat);
      sheerMesh.position.set(0, drapeY, sheerZ);
      sheerMesh.castShadow = false;
      sheerMesh.receiveShadow = true;
      grp.add(sheerMesh);
    }

  // -------------------------------------------------------------------------
  // 15a. ROLLER BLIND — Translucent Daylight-Filtering Office Roller Blind
  // -------------------------------------------------------------------------
  } else if (idLower.includes('blind')) {
    const cassetteH = 0.045;
    const cassetteD = 0.045;
    const cassetteY = h - cassetteH / 2;

    const cassetteMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f1,
      roughness: 0.36,
      metalness: 0.18,
    });
    const endCapMat = new THREE.MeshStandardMaterial({
      color: 0xe9e8e3,
      roughness: 0.42,
      metalness: 0.10,
    });

    // Slim matte-white aluminum top cassette headrail (w x 0.045 x 0.045 m)
    addRoundedBox(grp, w, cassetteH, cassetteD, 0, cassetteY, 0, cassetteMat, 0.005, 2);
    [-1, 1].forEach((side) => {
      addRoundedBox(grp, 0.008, cassetteH + 0.002, cassetteD + 0.002, side * (w / 2 - 0.002), cassetteY, 0, endCapMat, 0.002, 2, false);
    });
    // Subtle rear top mounting clips toward window frame (-Z)
    [-w * 0.38, w * 0.38].forEach((bx) => {
      addBox(grp, 0.022, 0.016, 0.014, bx, cassetteY + 0.012, -cassetteD / 2 - 0.005, brushedSteelMat, false);
    });

    // Translucent finely woven linen-beige blind sheet dropping cleanly down to y = 0.02
    const sheetW = Math.max(0.10, w - 0.022);
    const sheetTopY = h - cassetteH + 0.004;
    const sheetBotY = 0.02;
    const sheetH = Math.max(0.08, sheetTopY - sheetBotY);
    const sheetZ = -0.008;

    const blindTex = createRollerBlindFabricTexture(ctx);
    const blindSheetMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color || '#e7dfd1'),
      map: blindTex,
      transparent: true,
      opacity: 0.78,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.25,
      sheenRoughness: 0.85,
      side: THREE.DoubleSide,
    });
    const sheetMesh = new THREE.Mesh(new THREE.PlaneGeometry(sheetW, sheetH), blindSheetMat);
    sheetMesh.position.set(0, sheetBotY + sheetH / 2, sheetZ);
    sheetMesh.castShadow = false;
    sheetMesh.receiveShadow = true;
    grp.add(sheetMesh);

    // Slim brushed-aluminum bottom weight bar at y = 0.015
    addRoundedBox(grp, sheetW + 0.006, 0.014, 0.012, 0, 0.015, sheetZ, brushedSteelMat, 0.004, 2);
    [-1, 1].forEach((side) => {
      addRoundedBox(grp, 0.006, 0.015, 0.013, side * (sheetW / 2 + 0.004), 0.015, sheetZ, endCapMat, 0.002, 2, false);
    });

    // Subtle vertical beaded chrome pull chain loop hanging cleanly on the right side
    const chainX = w / 2 - 0.014;
    const chainZ = 0.008;
    const chainTopY = h - cassetteH + 0.004;
    const chainBotY = Math.max(0.16, Math.min(chainTopY - 0.18, h * 0.28));
    const chainLen = Math.max(0.12, chainTopY - chainBotY);
    const strandSpread = 0.0045;

    // Fine metallic inner loop cord strands
    [-strandSpread, strandSpread].forEach((ox) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0007, 0.0007, chainLen, 6), chromeMat);
      cord.position.set(chainX + ox, chainBotY + chainLen / 2, chainZ);
      grp.add(cord);
    });
    // Small bottom return loop + slim weighted chrome cord tensioner
    const botLoop = new THREE.Mesh(new THREE.TorusGeometry(strandSpread, 0.0008, 6, 12, Math.PI), chromeMat);
    botLoop.rotation.z = Math.PI;
    botLoop.position.set(chainX, chainBotY, chainZ);
    grp.add(botLoop);
    const weightDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0052, 0.024, 12), chromeMat);
    weightDrop.position.set(chainX, chainBotY + 0.018, chainZ);
    grp.add(weightDrop);

    // Instanced metallic chrome beads along both vertical chain strands
    const beadPitch = 0.014;
    const beadsPerStrand = Math.max(4, Math.floor(chainLen / beadPitch));
    const beadGeo = new THREE.SphereGeometry(0.0021, 6, 5);
    const beadInst = new THREE.InstancedMesh(beadGeo, chromeMat, beadsPerStrand * 2);
    const beadDummy = new THREE.Object3D();
    let bIdx = 0;
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const sx = chainX + (sIdx === 0 ? -strandSpread : strandSpread);
      for (let i = 0; i < beadsPerStrand; i++) {
        const by = chainBotY + 0.006 + (i / beadsPerStrand) * (chainLen - 0.010);
        beadDummy.position.set(sx, by, chainZ);
        beadDummy.updateMatrix();
        beadInst.setMatrixAt(bIdx++, beadDummy.matrix);
      }
    }
    beadInst.instanceMatrix.needsUpdate = true;
    grp.add(beadInst);

  // -------------------------------------------------------------------------
  // 15b. OFFICE DESK — IKEA KARLBY Walnut Butcher Block + 2x ALEX Drawers + Studio Setup + 2700K LEDs
  // -------------------------------------------------------------------------
  } else if (idLower.includes('office-desk') || idLower.includes('karlby')) {
    const karlbyMat = createButcherBlockMaterial(color || '#5e3e27', {
      repeat: [1.6, 1.0],
      roughness: 0.36,
    });
    const alexMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#25282e'),
      roughness: 0.48,
      metalness: 0.06,
    });
    const recessMat = new THREE.MeshStandardMaterial({
      color: 0x111317,
      roughness: 0.72,
      metalness: 0.05,
    });
    const brassMat = createBrushedMetalMaterial('#c9a255', { metalness: 0.86, roughness: 0.26 });
    const walnutAccentMat = createWoodFurnitureMaterial(color || '#5e3e27', {
      repeat: [1.2, 1.2],
      roughness: 0.40,
    });
    const deskLedMat = createWarmLedMaterial(ctx, 'led', 0xfff2da, 0xffb35c);
    const subtleLedMat = createWarmLedMaterial(ctx, 'led-subtle', 0xffefd4, 0xffae54);
    const keyGlowMat = createWarmLedMaterial(ctx, 'rpm', 0xffedd0, 0xffb560);

    const slabT = 0.038;
    const riserH = 0.020;
    const alexH = Math.max(0.50, h - slabT - riserH);
    const alexW = Math.min(0.36, w * 0.24);
    const alexD = Math.min(0.58, d - 0.035);
    const alexZ = -d / 2 + alexD / 2 + 0.014;
    const leftAlexX = Math.max(-w / 2 + alexW / 2 + 0.01, -w / 2 + 0.20);
    const rightAlexX = Math.min(w / 2 - alexW / 2 - 0.01, w / 2 - 0.20);

    // 2x IKEA ALEX 5-Drawer Units (charcoal #25282e) + 2 cm matte-black furniture risers
    const drawerRatios = [0.232, 0.232, 0.232, 0.152, 0.152]; // bottom 3 deeper, top 2 shallower
    const riserGeo = new THREE.CylinderGeometry(0.014, 0.014, riserH, 14);
    const washerGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.003, 14);

    [leftAlexX, rightAlexX].forEach((ax) => {
      const unitGrp = new THREE.Group();
      unitGrp.position.set(ax, 0, alexZ);

      // Subtle low base pad
      addBox(unitGrp, alexW - 0.016, 0.014, alexD - 0.024, 0, 0.007, -0.004, recessMat, false);

      // Main ALEX carcass behind drawer fronts
      const frontT = 0.018;
      const bodyH = alexH - 0.014;
      addRoundedBox(unitGrp, alexW, bodyH, alexD - frontT, 0, 0.014 + bodyH / 2, -frontT / 2, alexMat, 0.004, 2);

      // Recessed dark shadow plane behind drawer gaps & top finger-pull cutouts
      addBox(unitGrp, alexW - 0.012, bodyH - 0.012, 0.006, 0, 0.014 + bodyH / 2, alexD / 2 - frontT, recessMat, false);

      // 5 crisp beveled drawer fronts with authentic recessed top finger-pull cutouts
      const gap = 0.0045;
      const innerH = bodyH - 0.024;
      const availH = innerH - gap * (drawerRatios.length - 1);
      let cursorY = 0.014 + 0.012;
      const drawerW = alexW - 0.010;
      const cutoutW = Math.min(0.115, drawerW * 0.34);
      const cutoutH = 0.021;
      const cheekW = (drawerW - cutoutW) * 0.5;

      for (let i = 0; i < drawerRatios.length; i++) {
        const dh = availH * drawerRatios[i];
        const lowerH = Math.max(0.03, dh - cutoutH);
        const zFront = alexD / 2 - frontT / 2;

        // Main lower drawer face
        addRoundedBox(unitGrp, drawerW, lowerH, frontT, 0, cursorY + lowerH / 2, zFront, alexMat, 0.003, 2);
        // Left & right upper cheek strips framing the centered IKEA ALEX finger-pull cutout
        addRoundedBox(
          unitGrp,
          cheekW,
          cutoutH + 0.003,
          frontT,
          -(cutoutW / 2 + cheekW / 2),
          cursorY + lowerH + cutoutH / 2 - 0.001,
          zFront,
          alexMat,
          0.003,
          2
        );
        addRoundedBox(
          unitGrp,
          cheekW,
          cutoutH + 0.003,
          frontT,
          cutoutW / 2 + cheekW / 2,
          cursorY + lowerH + cutoutH / 2 - 0.001,
          zFront,
          alexMat,
          0.003,
          2
        );
        // Dark interior shadow reveal inside finger-pull slot
        addBox(
          unitGrp,
          cutoutW + 0.006,
          cutoutH - 0.002,
          0.008,
          0,
          cursorY + lowerH + cutoutH / 2,
          alexD / 2 - frontT + 0.003,
          recessMat,
          false
        );

        cursorY += dh + gap;
      }

      // 4 subtle matte-black steel risers creating the iconic floating-countertop gap
      const rxOff = alexW / 2 - 0.048;
      const rzOff = alexD / 2 - 0.055;
      [
        [-rxOff, -rzOff],
        [rxOff, -rzOff],
        [-rxOff, rzOff],
        [rxOff, rzOff],
      ].forEach(([rx, rz]) => {
        const riser = new THREE.Mesh(riserGeo, matteBlackSteel);
        riser.position.set(rx, alexH + riserH / 2, rz);
        riser.castShadow = true;
        unitGrp.add(riser);

        const wBot = new THREE.Mesh(washerGeo, brushedSteelMat);
        wBot.position.set(rx, alexH + 0.0015, rz);
        unitGrp.add(wBot);
        const wTop = new THREE.Mesh(washerGeo, brushedSteelMat);
        wTop.position.set(rx, alexH + riserH - 0.0015, rz);
        unitGrp.add(wTop);
      });

      grp.add(unitGrp);
    });

    // IKEA KARLBY Walnut Butcher Block Countertop (186 x 63.5 x 3.8 cm)
    addRoundedBox(grp, w, slabT, d, 0, h - slabT / 2, 0, karlbyMat, 0.005, 3);

    // Sleek matte-black SIGNUM-style under-desk cable management tray underneath rear KARLBY slab
    const trayW = Math.min(0.72, Math.max(0.42, w - alexW * 2 - 0.16));
    const trayH = 0.06;
    const trayD = 0.14;
    const trayY = h - 0.08;
    const trayZ = -d / 2 + 0.14;
    const trayGrp = new THREE.Group();
    trayGrp.position.set(0, trayY, trayZ);
    // Open wire-rack bottom plate + angled retaining lips (front & rear)
    addRoundedBox(trayGrp, trayW, 0.005, trayD - 0.02, 0, -trayH / 2 + 0.004, 0, matteBlackSteel, 0.002, 2, false);
    [-1, 1].forEach((side) => {
      const lip = addRoundedBox(trayGrp, trayW, trayH * 0.62, 0.005, 0, -0.008, side * (trayD / 2 - 0.006), matteBlackSteel, 0.002, 2, false);
      lip.rotation.x = side * 0.18;
      // Upper longitudinal SIGNUM steel rim wire
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, trayW, 8), matteBlackSteel);
      wire.rotation.z = Math.PI / 2;
      wire.position.set(0, trayH / 2 - 0.012, side * (trayD / 2 - 0.002));
      trayGrp.add(wire);
    });
    // Cross ribs & 2 vertical top mounting brackets bolted neatly up to KARLBY underside
    const slabBotRelY = h - slabT - trayY;
    [-trayW * 0.34, trayW * 0.34].forEach((bx) => {
      addBox(trayGrp, 0.018, 0.004, trayD, bx, -trayH / 2 + 0.006, 0, matteBlackSteel, false);
      const hangerH = Math.max(0.012, slabBotRelY + trayH / 2);
      addBox(trayGrp, 0.018, hangerH, 0.006, bx, -trayH / 2 + hangerH / 2, -trayD / 2 + 0.012, matteBlackSteel, false);
      addBox(trayGrp, 0.024, 0.005, 0.044, bx, slabBotRelY - 0.002, -trayD / 2 + 0.022, matteBlackSteel, false);
    });
    // Neatly concealed matte-black surge power strip tucked cleanly inside tray
    addRoundedBox(trayGrp, Math.min(0.38, trayW * 0.62), 0.028, 0.056, -0.04, -trayH / 2 + 0.020, 0, recessMat, 0.004, 2, false);
    grp.add(trayGrp);

    // Full-width 2700K warm LED diffuser strips (rear edge + under rear/front overhang)
    const ledLen = Math.max(0.4, w - 0.06);
    // Rear edge aluminum channel + diffuser (z = -d/2)
    addBox(grp, ledLen + 0.01, 0.010, 0.008, 0, h - slabT * 0.5, -d / 2 - 0.002, matteBlackSteel, false);
    addBox(grp, ledLen, 0.007, 0.005, 0, h - slabT * 0.5, -d / 2 - 0.006, deskLedMat, false);
    // Under-rear LED strip washing downward toward wall/floor
    addBox(grp, ledLen, 0.005, 0.010, 0, h - slabT - 0.003, -d / 2 + 0.022, deskLedMat, false);
    // Subtle front under-lip warm strip between ALEX drawer units
    const frontStripW = Math.max(0.4, rightAlexX - leftAlexX - alexW - 0.04);
    addBox(grp, frontStripW, 0.004, 0.008, 0, h - slabT - 0.003, d / 2 - 0.032, subtleLedMat, false);

    // Soft warm rear wall-wash halo plane behind KARLBY rear edge
    const deskGlowTex = createRadialGlowTexture(ctx);
    const deskWallHaloMat = new THREE.MeshBasicMaterial({
      map: deskGlowTex,
      color: 0xffae54,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    registerEmissive(ctx, deskWallHaloMat, 'halo', 0.42);
    const deskWallHalo = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.08, 0.52), deskWallHaloMat);
    deskWallHalo.position.set(0, h - 0.04, -d / 2 - 0.009);
    grp.add(deskWallHalo);

    // --- Studio Desk Setup on top of KARLBY (y = h) ---
    const focusX = w >= 1.5 ? -0.10 : 0.0; // slight shift left to balance right-hand PC tower
    const riserW = Math.min(0.90, w * 0.52);
    const riserD = 0.22;
    const riserShelfH = 0.09;
    const riserZ = -d / 2 + riserD / 2 + 0.055;

    // Walnut & matte-black monitor riser shelf (0.90 x 0.22 x 0.09 m)
    const shelfT = 0.018;
    const legShelfH = riserShelfH - shelfT;
    addRoundedBox(grp, riserW, shelfT, riserD, focusX, h + riserShelfH - shelfT / 2, riserZ, karlbyMat, 0.003, 2);
    [-riserW / 2 + 0.065, riserW / 2 - 0.065].forEach((lx) => {
      addRoundedBox(grp, 0.012, legShelfH, riserD - 0.025, focusX + lx, h + legShelfH / 2, riserZ, matteBlackSteel, 0.002, 2);
    });
    // Slim under-shelf storage tray
    addBox(grp, riserW * 0.52, 0.006, riserD - 0.05, focusX, h + legShelfH * 0.52, riserZ + 0.008, matteBlackSteel, false);

    // --- Feng Shui Desk Polish on top of the Walnut Monitor Riser ---
    const riserTop = h + riserShelfH;
    const riserSideOffset = Math.min(0.34, riserW * 0.38);

    // 1. Discreet angled brushed-brass round Feng Shui desk mirror (Ø 11.5 cm) on left end of riser,
    //    angled slightly toward the chair so it softly reflects the office doorway behind
    const deskMirrorGrp = new THREE.Group();
    deskMirrorGrp.position.set(focusX - riserSideOffset, riserTop, riserZ + 0.036);
    deskMirrorGrp.rotation.y = 0.34;

    const mirrorR = 0.0575; // Ø 11.5 cm
    const mirrorBase = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.034, 0.006, 24), brassMat);
    mirrorBase.position.y = 0.003;
    mirrorBase.castShadow = true;
    mirrorBase.receiveShadow = true;
    deskMirrorGrp.add(mirrorBase);

    const mirrorStemH = 0.036;
    const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0030, 0.0036, mirrorStemH, 12), brassMat);
    mirrorStem.position.y = 0.006 + mirrorStemH / 2;
    mirrorStem.castShadow = true;
    deskMirrorGrp.add(mirrorStem);

    const mirrorPivot = new THREE.Group();
    mirrorPivot.position.set(0, 0.006 + mirrorStemH + mirrorR * 0.92, 0);
    mirrorPivot.rotation.x = -0.10; // gentle upward tilt toward seated eye level

    const mirrorRim = new THREE.Mesh(new THREE.TorusGeometry(mirrorR, 0.0038, 12, 36), brassMat);
    mirrorRim.castShadow = true;
    mirrorPivot.add(mirrorRim);

    const mirrorBack = new THREE.Mesh(new THREE.CylinderGeometry(mirrorR, mirrorR, 0.004, 32), brassMat);
    mirrorBack.rotation.x = Math.PI / 2;
    mirrorBack.position.z = -0.0022;
    mirrorPivot.add(mirrorBack);

    const deskMirrorTintTex = createMirrorReflectionTintTexture(ctx);
    const deskMirrorGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6edf4,
      map: deskMirrorTintTex,
      metalness: 0.96,
      roughness: 0.025,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.55,
    });
    const mirrorFace = new THREE.Mesh(new THREE.CircleGeometry(mirrorR - 0.002, 32), deskMirrorGlassMat);
    mirrorFace.position.z = 0.0012;
    mirrorPivot.add(mirrorFace);

    deskMirrorGrp.add(mirrorPivot);
    grp.add(deskMirrorGrp);

    // 2. Small trailing ceramic potted Pothos plant on right end of walnut monitor riser (living Wood energy)
    addMiniPottedPlant(grp, focusX + riserSideOffset, riserTop, riserZ + 0.056, 0.85, true);

    // Sleek desk-clamped matte-black monitor arm + 34" Ultrawide Studio Monitor (0.81 x 0.36 m)
    const armClampZ = -d / 2 + 0.028;
    addRoundedBox(grp, 0.075, 0.024, 0.075, focusX, h + 0.012, armClampZ, matteBlackSteel, 0.004, 2);
    const armPost = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.36, 14), matteBlackSteel);
    armPost.position.set(focusX, h + 0.19, armClampZ);
    armPost.castShadow = true;
    grp.add(armPost);

    const monW = Math.min(0.81, w * 0.48);
    const monH = 0.36;
    const monY = h + 0.35;
    const monZ = -d / 2 + 0.165;

    // Articulated arm strut + VESA plate
    const armStrut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.015, 0.16, 12),
      matteBlackSteel
    );
    armStrut.rotation.x = Math.PI / 2 - 0.22;
    armStrut.position.set(focusX, monY - 0.02, (armClampZ + monZ) * 0.5);
    grp.add(armStrut);
    addRoundedBox(grp, 0.11, 0.11, 0.016, focusX, monY, monZ - 0.018, matteBlackSteel, 0.003, 2, false);

    // Ultrawide matte-black monitor body + slim bezels
    addRoundedBox(grp, monW, monH, 0.022, focusX, monY, monZ, matteBlackSteel, 0.005, 2);
    // Dark-mode 21:9 studio workspace display plane
    const deskScreenTex = createUltrawideWorkspaceTexture(ctx);
    const deskScreenMat = new THREE.MeshStandardMaterial({
      map: deskScreenTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: deskScreenTex,
      emissiveIntensity: 0.28,
      roughness: 0.16,
      metalness: 0.06,
    });
    registerEmissive(ctx, deskScreenMat, 'screen');
    const deskScreen = new THREE.Mesh(new THREE.PlaneGeometry(monW - 0.016, monH - 0.022), deskScreenMat);
    deskScreen.position.set(focusX, monY + 0.003, monZ + 0.0118);
    grp.add(deskScreen);

    // Matte-black Monitor Light Bar clipped to top center + 2700K downward LED strip
    const barW = Math.min(0.45, monW * 0.58);
    const barY = monY + monH / 2 + 0.014;
    const barZ = monZ + 0.018;
    const lightBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, barW, 16), matteBlackSteel);
    lightBar.rotation.z = Math.PI / 2;
    lightBar.position.set(focusX, barY, barZ);
    lightBar.castShadow = true;
    grp.add(lightBar);
    // Counterweighted top clip mount
    addRoundedBox(grp, 0.048, 0.030, 0.064, focusX, barY - 0.006, monZ - 0.012, matteBlackSteel, 0.004, 2, false);
    // Continuous 2700K downward LED diffuser on underside of monitor light bar
    addBox(grp, barW - 0.024, 0.004, 0.012, focusX, barY - 0.0115, barZ, deskLedMat, false);

    // Rear-monitor 2700K bias LED strip
    addBox(grp, monW * 0.78, 0.012, 0.006, focusX, monY + 0.02, monZ - 0.014, deskLedMat, false);

    // Large charcoal felt desk mat (0.90 x 0.40 m)
    const matW = Math.min(0.90, w * 0.52);
    const matD = Math.min(0.38, d * 0.62);
    const feltDeskMat = createFabricMaterial('#2b2e34', { repeat: [4, 2], roughness: 0.94, sheen: 0.18 });
    addRoundedBox(grp, matW, 0.004, matD, focusX, h + 0.002, d / 2 - matD / 2 - 0.035, feltDeskMat, 0.002, 2, false);

    // Compact 75% matte-black mechanical keyboard + subtle warm 2700K under-keycap glow strip
    const kbGrp = new THREE.Group();
    const kbW = 0.32;
    const kbD = 0.132;
    kbGrp.position.set(focusX - 0.07, h + 0.012, d / 2 - 0.165);
    kbGrp.rotation.x = 0.09;
    addRoundedBox(kbGrp, kbW, 0.016, kbD, 0, 0, 0, matteBlackSteel, 0.004, 2);
    // Warm 2700K keycap plate glow strip peeking under keycaps
    addBox(kbGrp, kbW - 0.018, 0.003, kbD - 0.018, 0, 0.009, 0, keyGlowMat, false);
    // Keycap cluster rows (dark charcoal PBT + warm terracotta Esc/Enter accent + brass volume knob)
    const keycapMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.58, metalness: 0.05 });
    const accentKeyMat = new THREE.MeshStandardMaterial({ color: 0xb66246, roughness: 0.52, metalness: 0.05 });
    for (let r = 0; r < 5; r++) {
      const kz = -kbD * 0.37 + r * 0.0235;
      addRoundedBox(kbGrp, kbW - 0.024, 0.009, 0.018, 0, 0.014, kz, keycapMat, 0.002, 2, false);
    }
    addRoundedBox(kbGrp, 0.018, 0.010, 0.018, -kbW * 0.42, 0.0145, -kbD * 0.37, accentKeyMat, 0.002, 2, false);
    addRoundedBox(kbGrp, 0.036, 0.010, 0.018, kbW * 0.32, 0.0145, 0.010, accentKeyMat, 0.002, 2, false);
    const kbKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 14), brassMat);
    kbKnob.position.set(kbW * 0.43, 0.015, -kbD * 0.37);
    kbGrp.add(kbKnob);
    grp.add(kbGrp);

    // Ergonomic sculpted wireless mouse
    const mouseGrp = new THREE.Group();
    mouseGrp.position.set(focusX + 0.22, h + 0.004, d / 2 - 0.16);
    addRoundedBox(mouseGrp, 0.066, 0.032, 0.114, 0, 0.016, 0, darkMat, 0.015, 3);
    const scrollWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12), brushedSteelMat);
    scrollWheel.rotation.z = Math.PI / 2;
    scrollWheel.position.set(0, 0.029, -0.028);
    mouseGrp.add(scrollWheel);
    grp.add(mouseGrp);

    // Pair of sleek matte-black & walnut studio bookshelf speakers with brass-cone woofers
    const spkOffsets = [
      { x: focusX - riserW / 2 - 0.10, rotY: 0.24 },
      { x: focusX + riserW / 2 + 0.10, rotY: -0.24 },
    ];
    const spkZ = -d / 2 + 0.15;
    spkOffsets.forEach(({ x: sx, rotY }) => {
      if (Math.abs(sx) > w / 2 - 0.08) return;
      const spk = new THREE.Group();
      spk.position.set(sx, h, spkZ);
      spk.rotation.y = rotY;
      // Acoustic isolation foam wedge pad
      addRoundedBox(spk, 0.132, 0.014, 0.158, 0, 0.007, 0, recessMat, 0.003, 2, false);
      // Matte-black speaker enclosure + walnut side cheeks
      addRoundedBox(spk, 0.136, 0.225, 0.165, 0, 0.126, 0, matteBlackSteel, 0.007, 2);
      [-0.068, 0.068].forEach((sideX) => {
        addRoundedBox(spk, 0.009, 0.215, 0.156, sideX, 0.126, 0, walnutAccentMat, 0.003, 2, false);
      });
      // Recessed brass-cone woofer + dark rubber surround + dome tweeter
      const wooferSurround = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.006, 10, 24), recessMat);
      wooferSurround.position.set(0, 0.095, 0.083);
      spk.add(wooferSurround);
      const wooferCone = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.014, 0.012, 22), brassMat);
      wooferCone.rotation.x = Math.PI / 2;
      wooferCone.position.set(0, 0.095, 0.079);
      spk.add(wooferCone);
      const dustCap = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), recessMat);
      dustCap.scale.set(1, 1, 0.5);
      dustCap.position.set(0, 0.095, 0.085);
      spk.add(dustCap);
      // Silk-dome tweeter + brass trim ring
      const tweetRing = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0025, 8, 20), brassMat);
      tweetRing.position.set(0, 0.184, 0.0835);
      spk.add(tweetRing);
      const tweetDome = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), darkMat);
      tweetDome.scale.set(1, 1, 0.45);
      tweetDome.position.set(0, 0.184, 0.082);
      spk.add(tweetDome);
      grp.add(spk);
    });

    // Matte-black mid-tower PC case on right side (x = +0.72) with walnut front slats, tinted glass & 2700K interior LED
    if (w >= 1.55) {
      const pcX = Math.min(w / 2 - 0.14, 0.72);
      const pcW = 0.215;
      const pcH = 0.445;
      const pcD = 0.435;
      const pcZ = -0.025;
      const pcGrp = new THREE.Group();
      pcGrp.position.set(pcX, h, pcZ);

      // 4 machined rubberized feet
      [
        [-pcW * 0.36, -pcD * 0.38],
        [pcW * 0.36, -pcD * 0.38],
        [-pcW * 0.36, pcD * 0.38],
        [pcW * 0.36, pcD * 0.38],
      ].forEach(([fx, fz]) => {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.016, 12), recessMat);
        foot.position.set(fx, 0.008, fz);
        pcGrp.add(foot);
      });

      // Open-left matte-black chassis (bottom, top, right, back, front frame)
      const baseY = 0.016;
      const chH = pcH - baseY;
      addRoundedBox(pcGrp, pcW, 0.018, pcD, 0, baseY + 0.009, 0, matteBlackSteel, 0.003, 2); // bottom
      addRoundedBox(pcGrp, pcW, 0.018, pcD, 0, pcH - 0.009, 0, matteBlackSteel, 0.003, 2); // top
      addBox(pcGrp, 0.014, chH - 0.02, pcD - 0.01, pcW / 2 - 0.007, baseY + chH / 2, 0, matteBlackSteel); // right solid panel
      addBox(pcGrp, pcW - 0.01, chH - 0.02, 0.016, 0, baseY + chH / 2, -pcD / 2 + 0.008, matteBlackSteel); // rear
      addBox(pcGrp, pcW - 0.01, chH - 0.02, 0.016, 0, baseY + chH / 2, pcD / 2 - 0.008, recessMat); // front mesh core

      // Fractal-North-style vertical walnut front slats on +Z face
      const slatCnt = 7;
      for (let i = 0; i < slatCnt; i++) {
        const sx = -pcW * 0.39 + (i / (slatCnt - 1)) * (pcW * 0.78);
        addRoundedBox(pcGrp, 0.013, chH - 0.036, 0.012, sx, baseY + chH / 2, pcD / 2 + 0.002, walnutAccentMat, 0.002, 2, false);
      }

      // Internal hardware silhouettes visible through tinted glass (-X side): PSU shroud, GPU, CPU cooler
      addBox(pcGrp, pcW - 0.03, 0.095, pcD - 0.04, 0.004, baseY + 0.062, 0, recessMat, false); // PSU shroud
      addRoundedBox(pcGrp, 0.115, 0.046, 0.25, 0.015, baseY + 0.19, 0.01, darkMat, 0.005, 2, false); // GPU block
      addRoundedBox(pcGrp, 0.105, 0.115, 0.095, 0.02, baseY + 0.30, -0.07, darkMat, 0.005, 2, false); // CPU tower

      // Subtle warm 2700K interior ambient LED strips (top + vertical front-inner spine)
      addBox(pcGrp, 0.008, 0.008, pcD - 0.08, -pcW / 2 + 0.022, pcH - 0.026, 0, deskLedMat, false);
      addBox(pcGrp, 0.008, chH - 0.14, 0.008, -pcW / 2 + 0.024, baseY + chH * 0.56, pcD / 2 - 0.032, subtleLedMat, false);

      // Smoked tinted tempered glass side panel on -X face (facing desk & room!)
      const pcGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x11151d,
        roughness: 0.08,
        metalness: 0.08,
        transparent: true,
        opacity: 0.42,
        clearcoat: 0.85,
        clearcoatRoughness: 0.06,
      });
      const glassPanel = new THREE.Mesh(new THREE.BoxGeometry(0.006, chH - 0.036, pcD - 0.032), pcGlassMat);
      glassPanel.position.set(-pcW / 2 + 0.003, baseY + chH / 2, 0);
      pcGrp.add(glassPanel);

      grp.add(pcGrp);
    }

    // 1 soft warm 2700K PointLight above/behind the KARLBY desk (role 'desk')
    const deskLight = new THREE.PointLight(0xffb158, 0.14, 4.8, 1.7);
    deskLight.position.set(0, h + 0.38, -d * 0.25);
    grp.add(deskLight);

    ctx?.practicalLights?.push({
      type: 'desk',
      role: 'desk',
      light: deskLight,
      stripMat: deskLedMat,
    });

  // -------------------------------------------------------------------------
  // 16a. ROUND DINING TABLE — IKEA LISABO Ø105 (ash veneer, 4 splayed legs)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('dining-table-round')) {
    const woodMat = createWoodFurnitureMaterial(color, { repeat: [2, 2], roughness: 0.46 });
    const radius = Math.max(0.2, Math.min(w, d) / 2);
    const topT = 0.03;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius - 0.004, topT, 48), woodMat);
    top.position.set(0, h - topT / 2, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    grp.add(top);
    const legH = Math.max(0.1, h - topT);
    const legGeo = new THREE.CylinderGeometry(0.022, 0.016, legH, 12);
    const legR = radius * 0.62;
    [0, 1, 2, 3].forEach((i) => {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(Math.cos(a) * legR, legH / 2, Math.sin(a) * legR);
      // splay each leg slightly outward
      leg.rotation.set(Math.sin(a) * 0.06, 0, -Math.cos(a) * 0.06);
      leg.castShadow = true;
      grp.add(leg);
    });

  // -------------------------------------------------------------------------
  // 16. DINING TABLE / DESK
  // -------------------------------------------------------------------------
  } else if (idLower.includes('table') || idLower.includes('desk')) {
    const woodMat = createWoodFurnitureMaterial(color, { repeat: [2, 1.2], roughness: 0.46 });
    const topT = 0.036;
    addRoundedBox(grp, w, topT, d, 0, h - topT / 2, 0, woodMat, 0.006, 2);
    // Recessed under-apron frame
    addBox(grp, w - 0.14, 0.042, d - 0.14, 0, h - topT - 0.021, 0, matteBlackSteel, false);
    const legH = Math.max(0.1, h - topT);
    const legGeo = new THREE.CylinderGeometry(0.024, 0.016, legH, 14);
    [
      [-w / 2 + 0.075, -d / 2 + 0.075, 0.05, -0.05],
      [w / 2 - 0.075, -d / 2 + 0.075, -0.05, -0.05],
      [-w / 2 + 0.075, d / 2 - 0.075, 0.05, 0.05],
      [w / 2 - 0.075, d / 2 - 0.075, -0.05, 0.05],
    ].forEach(([lx, lz, rz, rx]) => {
      const leg = new THREE.Mesh(legGeo, matteBlackSteel);
      leg.position.set(lx, legH / 2, lz);
      leg.rotation.set(rx, 0, rz);
      leg.castShadow = true;
      grp.add(leg);
    });

  // -------------------------------------------------------------------------
  // 17. NIGHTSTAND — IKEA STORKLINTA Dark-Brown Oak 2-Drawer
  // -------------------------------------------------------------------------
  } else if (idLower.includes('nightstand')) {
    const oakMat = createWoodFurnitureMaterial(color, { repeat: [1.5, 1.5], roughness: 0.46 });
    const darkOakRecess = createWoodFurnitureMaterial(tintHex(color, 0.55), { roughness: 0.65 });
    const plinthH = 0.055;
    const topT = 0.022;
    const bodyH = Math.max(0.15, h - plinthH - topT);
    const drawerT = 0.020;

    // Recessed plinth
    addBox(grp, w - 0.03, plinthH, d - 0.05, 0, plinthH / 2, -0.015, darkOakRecess);
    // Main cabinet carcass
    addRoundedBox(grp, w, bodyH, d - drawerT, 0, plinthH + bodyH / 2, -drawerT / 2, oakMat, 0.005, 2);
    // Cleanly beveled top slab
    addRoundedBox(grp, w + 0.006, topT, d + 0.004, 0, h - topT / 2, 0, oakMat, 0.004, 2);

    // 2 beveled drawer fronts with authentic STORKLINTA recessed top-edge finger pulls
    const drawerH = (bodyH - 0.024) / 2;
    for (let i = 0; i < 2; i++) {
      const dy = plinthH + 0.006 + i * (drawerH + 0.012) + drawerH / 2;
      // Dark recessed pull groove along top edge of each drawer
      addBox(grp, w - 0.018, 0.016, 0.014, 0, dy + drawerH / 2 - 0.004, d / 2 - drawerT + 0.004, darkOakRecess, false);
      // Beveled wood drawer front (slightly lower at top for finger grip)
      addRoundedBox(grp, w - 0.008, drawerH - 0.014, drawerT, 0, dy - 0.007, d / 2 - drawerT / 2, oakMat, 0.004, 2);
    }

  // -------------------------------------------------------------------------
  // 18. READING CHAIR — IKEA STRANDMON Terracotta Wingback Armchair
  // -------------------------------------------------------------------------
  } else if (idLower.includes('reading-chair') || idLower.includes('armchair') || idLower.includes('lounge-chair')) {
    const chairMat = createFabricMaterial(color, { repeat: [3, 3], sheen: 0.65 });
    const buttonMat = createFabricMaterial(tintHex(color, 0.78), { repeat: [2, 2], sheen: 0.50 });
    const walnutMat = createWoodFurnitureMaterial('#3d2718', { roughness: 0.42 });

    const legH = 0.22;
    const armW = 0.11;

    // 4 tapered splayed dark-walnut wooden legs
    const legGeo = new THREE.CylinderGeometry(0.024, 0.014, legH, 16);
    [
      [-w / 2 + 0.095, -d / 2 + 0.115, 0.10, -0.10],
      [w / 2 - 0.095, -d / 2 + 0.115, -0.10, -0.10],
      [-w / 2 + 0.095, d / 2 - 0.115, 0.10, 0.10],
      [w / 2 - 0.095, d / 2 - 0.115, -0.10, 0.10],
    ].forEach(([lx, lz, rz, rx]) => {
      const leg = new THREE.Mesh(legGeo, walnutMat);
      leg.position.set(lx, legH / 2, lz);
      leg.rotation.set(rx, 0, rz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      grp.add(leg);
    });

    // Rounded beveled upholstered seat base
    addRoundedBox(grp, w - 0.05, 0.135, d * 0.84, 0, 0.285, -0.02, chairMat, 0.032, 3);

    // Plump rounded seat cushion sitting between scrolled arms
    const cushionW = Math.max(0.24, w - armW * 2 - 0.01);
    const cushionD = d * 0.73;
    addRoundedBox(grp, cushionW, 0.14, cushionD, 0, 0.415, 0.055, chairMat, 0.048, 3);

    // Contoured reclined high wingback backrest
    const backH = Math.max(0.30, h - 0.42);
    const backPivot = new THREE.Group();
    backPivot.position.set(0, 0.41, -d / 2 + 0.17);
    backPivot.rotation.x = -0.21;

    // Outer backrest shell
    addRoundedBox(backPivot, w - 0.07, backH, 0.13, 0, backH / 2, 0, chairMat, 0.042, 3);
    // Pillowed contoured inner back cushion (lumbar + upper headrest crest)
    addRoundedBox(backPivot, w - 0.15, backH * 0.86, 0.075, 0, backH * 0.49, 0.068, chairMat, 0.036, 3);

    // 3 subtle tufted fabric buttons across mid-upper backrest
    const btnGeo = new THREE.SphereGeometry(0.014, 12, 10);
    btnGeo.scale(1, 1, 0.48);
    [-0.145, 0, 0.145].forEach((bx) => {
      const dimple = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 12), buttonMat);
      dimple.rotation.x = Math.PI / 2;
      dimple.position.set(bx, backH * 0.56, 0.104);
      backPivot.add(dimple);

      const btn = new THREE.Mesh(btnGeo, buttonMat);
      btn.position.set(bx, backH * 0.56, 0.107);
      backPivot.add(btn);
    });

    // Graceful sculpted wingback "ears" (beveled ExtrudeGeometry curves)
    const wingH = Math.max(0.22, h - 0.58);
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.16, 0.04, 0.22, wingH * 0.36);
    wingShape.quadraticCurveTo(0.24, wingH * 0.78, 0.12, wingH * 0.98);
    wingShape.quadraticCurveTo(0.04, wingH * 1.02, 0, wingH * 0.96);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.015,
      bevelSegments: 3,
      curveSegments: 14,
    });
    // Orient shape so +X of shape extends along +Z (forward) and extrusion is centered along X
    wingGeo.rotateY(-Math.PI / 2);
    wingGeo.translate(0.021, 0, 0);

    const wingBaseY = 0.14;
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(wingGeo, chairMat);
      wing.position.set(side * (w / 2 - 0.045), wingBaseY, 0.02);
      wing.rotation.y = side * 0.17;
      wing.castShadow = true;
      wing.receiveShadow = true;
      backPivot.add(wing);
    });

    grp.add(backPivot);

    // Rounded scrolled armrests on left and right
    const armLen = d * 0.72;
    const armZ = 0.02;
    [-1, 1].forEach((side) => {
      const ax = side * (w / 2 - armW / 2);
      addRoundedBox(grp, armW, 0.165, armLen, ax, 0.50, armZ, chairMat, 0.028, 3);

      const roll = new THREE.Mesh(new THREE.CylinderGeometry(armW * 0.56, armW * 0.56, armLen, 18), chairMat);
      roll.rotation.x = Math.PI / 2;
      roll.position.set(ax + side * 0.008, 0.59, armZ);
      roll.castShadow = true;
      roll.receiveShadow = true;
      grp.add(roll);

      // Soft domed front scroll cap
      const cap = new THREE.Mesh(new THREE.SphereGeometry(armW * 0.56, 14, 12), chairMat);
      cap.scale.set(1, 1, 0.45);
      cap.position.set(ax + side * 0.008, 0.59, armZ + armLen / 2);
      cap.castShadow = true;
      grp.add(cap);
    });

  // -------------------------------------------------------------------------
  // 18b. OFFICE CHAIR — Ergonomic Mesh High-Back Task Chair
  // -------------------------------------------------------------------------
  } else if (idLower.includes('office-chair') || idLower.includes('desk-chair')) {
    const seatFabric = createFabricMaterial(color || '#2b2f36', { repeat: [3, 3], sheen: 0.45 });
    const meshTex = createMeshBackrestTexture(ctx);
    const meshBackMat = new THREE.MeshStandardMaterial({
      map: meshTex,
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    const armPadMat = new THREE.MeshStandardMaterial({ color: 0x22252b, roughness: 0.62, metalness: 0.08 });

    // 5-spoke matte-black cast-aluminum spider base + dual-wheel swivel casters
    const hubY = 0.095;
    const baseRadius = Math.min(0.31, Math.min(w, d) * 0.48);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.055, 18), matteBlackSteel);
    hub.position.set(0, hubY, 0);
    hub.castShadow = true;
    grp.add(hub);

    const wheelGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.014, 16);
    wheelGeo.rotateZ(Math.PI / 2);

    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + Math.PI / 5;
      const spokeLen = baseRadius - 0.025;
      const spokeGrp = new THREE.Group();
      spokeGrp.rotation.y = angle;

      // Tapered cast-aluminum leg arm sloping gently down from hub to caster
      const arm = addRoundedBox(spokeGrp, 0.032, 0.024, spokeLen, 0, hubY - 0.012, spokeLen * 0.5 + 0.02, matteBlackSteel, 0.008, 2);
      arm.rotation.x = 0.095;

      // Dual-wheel caster assembly resting cleanly on floor
      const cz = baseRadius;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.032, 10), matteBlackSteel);
      stem.position.set(0, 0.052, cz);
      spokeGrp.add(stem);

      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.038, 12, 1, false, 0, Math.PI), matteBlackSteel);
      hood.rotation.z = Math.PI / 2;
      hood.position.set(0, 0.034, cz);
      spokeGrp.add(hood);

      [-0.015, 0.015].forEach((wx) => {
        const wheel = new THREE.Mesh(wheelGeo, darkMat);
        wheel.position.set(wx, 0.026, cz);
        wheel.castShadow = true;
        spokeGrp.add(wheel);
      });

      grp.add(spokeGrp);
    }

    // Telescoping chrome & matte-black gas-lift pneumatic column + under-seat tilt mechanism
    const seatBaseY = 0.425;
    const outerSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.19, 16), matteBlackSteel);
    outerSleeve.position.set(0, 0.18, 0);
    outerSleeve.castShadow = true;
    grp.add(outerSleeve);

    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 16), chromeMat);
    piston.position.set(0, 0.33, 0);
    grp.add(piston);

    // Under-seat synchro-tilt mechanism housing + height lever paddle
    addRoundedBox(grp, 0.16, 0.058, 0.22, 0, seatBaseY - 0.026, -0.01, matteBlackSteel, 0.010, 2);
    const leverRod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 8), matteBlackSteel);
    leverRod.rotation.z = Math.PI / 2;
    leverRod.position.set(-0.14, seatBaseY - 0.032, 0.03);
    grp.add(leverRod);
    addRoundedBox(grp, 0.048, 0.010, 0.028, -0.21, seatBaseY - 0.032, 0.03, armPadMat, 0.003, 2, false);

    // Beveled charcoal woven-fabric ergonomic seat cushion with waterfall front edge (+Z)
    const seatW = Math.min(0.50, w * 0.78);
    const seatD = Math.min(0.47, d * 0.74);
    const seatH = 0.068;
    addRoundedBox(grp, seatW - 0.02, 0.020, seatD - 0.03, 0, seatBaseY + 0.006, 0.01, matteBlackSteel, 0.008, 2);
    addRoundedBox(grp, seatW, seatH, seatD, 0, seatBaseY + 0.044, 0.015, seatFabric, 0.026, 3);
    // Waterfall front lip roll
    const frontRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, seatW - 0.03, 14), seatFabric);
    frontRoll.rotation.z = Math.PI / 2;
    frontRoll.position.set(0, seatBaseY + 0.038, 0.015 + seatD / 2 - 0.012);
    grp.add(frontRoll);

    // Sculpted rear J-bar spine + curved matte-black frame + mesh high backrest (at local -Z)
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, seatBaseY - 0.025, -0.05),
      new THREE.Vector3(0, seatBaseY - 0.015, -seatD / 2 - 0.04),
      new THREE.Vector3(0, seatBaseY + 0.18, -seatD / 2 - 0.065),
      new THREE.Vector3(0, seatBaseY + 0.42, -seatD / 2 - 0.095),
    ]);
    const spine = new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 20, 0.022, 10, false), matteBlackSteel);
    spine.castShadow = true;
    grp.add(spine);

    const backPivot = new THREE.Group();
    const backStartY = seatBaseY + 0.07;
    const backH = Math.max(0.46, h - backStartY - 0.14);
    backPivot.position.set(0, backStartY, -seatD / 2 - 0.01);
    backPivot.rotation.x = -0.14;

    const backW = seatW * 0.90;
    const frameT = 0.026;
    // Matte-black sculpted outer backrest perimeter frame
    addRoundedBox(backPivot, frameT, backH, 0.030, -backW / 2, backH / 2, 0, matteBlackSteel, 0.010, 2);
    addRoundedBox(backPivot, frameT, backH, 0.030, backW / 2, backH / 2, 0, matteBlackSteel, 0.010, 2);
    addRoundedBox(backPivot, backW + frameT, frameT, 0.030, 0, backH, 0, matteBlackSteel, 0.010, 2);
    addRoundedBox(backPivot, backW + frameT, frameT, 0.030, 0, 0.015, 0, matteBlackSteel, 0.010, 2);

    // Breathable curved dark woven mesh backrest panel
    const meshPanel = new THREE.Mesh(new THREE.BoxGeometry(backW - 0.018, backH - 0.024, 0.010), meshBackMat);
    meshPanel.position.set(0, backH / 2, 0.004);
    meshPanel.castShadow = true;
    meshPanel.receiveShadow = true;
    backPivot.add(meshPanel);

    // Adjustable contoured lumbar support pad across lower backrest
    addRoundedBox(backPivot, backW - 0.06, 0.105, 0.028, 0, backH * 0.28, -0.014, matteBlackSteel, 0.012, 2);
    addRoundedBox(backPivot, backW - 0.10, 0.088, 0.024, 0, backH * 0.28, 0.016, armPadMat, 0.010, 2);

    // Contoured ergonomic headrest perched on twin curved matte-black stalks
    [-0.055, 0.055].forEach((hx) => {
      addRoundedBox(backPivot, 0.016, 0.085, 0.016, hx, backH + 0.042, -0.008, matteBlackSteel, 0.004, 2);
    });
    const headRest = addRoundedBox(backPivot, 0.27, 0.125, 0.046, 0, backH + 0.115, 0.015, seatFabric, 0.022, 3);
    headRest.rotation.x = 0.18;

    grp.add(backPivot);

    // T-shaped padded armrests on left & right
    const armX = seatW / 2 + 0.042;
    const armTopY = seatBaseY + 0.24;
    [-1, 1].forEach((side) => {
      // Curved cast-aluminum under-seat bracket to vertical armrest stem
      addRoundedBox(grp, 0.085, 0.020, 0.036, side * (seatW / 2 - 0.01), seatBaseY - 0.018, 0.01, matteBlackSteel, 0.006, 2);
      addRoundedBox(grp, 0.024, armTopY - seatBaseY + 0.015, 0.038, side * armX, (seatBaseY + armTopY) * 0.5 - 0.005, 0.01, matteBlackSteel, 0.007, 2);
      // Soft-touch beveled T-armrest pad
      addRoundedBox(grp, 0.084, 0.024, 0.245, side * armX, armTopY + 0.012, 0.035, armPadMat, 0.010, 3);
    });

  // -------------------------------------------------------------------------
  // 18c. RACING SIM — 80/20 Aluminum Cockpit + 49" Curved Super-Ultrawide + 2700K Ambient LEDs
  //      Local +Z = FRONT (pedals, wheelbase, 49" curved monitor)
  //      Local -Z = REAR  (carbon-shell racing bucket seat)
  // -------------------------------------------------------------------------
  } else if (
    idLower.includes('racing-sim') ||
    idLower.includes('sim-rig') ||
    idLower.includes('cockpit')
  ) {
    const aluBlack = createBrushedMetalMaterial('#1a1d23', { metalness: 0.64, roughness: 0.36 });
    const gussetMat = createBrushedMetalMaterial('#2a2f38', { metalness: 0.72, roughness: 0.32 });
    const carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0x16191f,
      roughness: 0.26,
      metalness: 0.20,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
    });
    const alcantaraMat = createFabricMaterial('#22252b', { repeat: [4, 4], roughness: 0.92, sheen: 0.70 });
    const alcantaraMid = createFabricMaterial('#2d3139', { repeat: [4, 4], roughness: 0.90, sheen: 0.65 });
    const racingAccentMat = new THREE.MeshStandardMaterial({ color: 0xb83a2c, roughness: 0.44, metalness: 0.18 });
    const simLedMat = createWarmLedMaterial(ctx, 'led', 0xfff0d4, 0xffae52);
    const rpmGreenMat = createWarmLedMaterial(ctx, 'rpm', 0xdcfce7, 0x22c55e);
    const rpmAmberMat = createWarmLedMaterial(ctx, 'rpm', 0xfef3c7, 0xf59e0b);
    const rpmRedMat = createWarmLedMaterial(ctx, 'rpm', 0xfee2e2, 0xef4444);

    const rigW = 0.58;
    const rigL = Math.min(1.36, Math.max(1.22, d - 0.04));
    const railX = rigW / 2 - 0.020; // ±0.27 m
    const footH = 0.032;
    const railH = 0.080;
    const railW = 0.040;
    const railY = footH + railH / 2; // 0.072 m (top at 0.112 m)

    // 1. 80/20 Anodized Matte-Black Extruded Aluminum Chassis
    // 6 heavy vibration-isolation rubber leveling feet
    [-rigL / 2 + 0.06, 0, rigL / 2 - 0.06].forEach((fz) => {
      [-railX, railX].forEach((fx) => {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, footH, 14), darkMat);
        foot.position.set(fx, footH / 2, fz);
        foot.castShadow = true;
        grp.add(foot);
      });
    });

    // Dual heavy 40x80 mm longitudinal side rails + subtle machined T-slot channel reveals
    [-railX, railX].forEach((rx) => {
      addRoundedBox(grp, railW, railH, rigL, rx, railY, 0, aluBlack, 0.003, 2);
      const outerSign = Math.sign(rx);
      [-0.018, 0.018].forEach((slotOffY) => {
        addBox(grp, 0.003, 0.007, rigL - 0.02, rx + outerSign * (railW / 2 + 0.0005), railY + slotOffY, 0, gussetMat, false);
      });
    });

    // Front, mid-front, mid-rear & rear 40x80 mm crossbars + die-cast corner gusset brackets
    const crossSpan = rigW - railW * 2;
    [-rigL / 2 + 0.025, -0.18, 0.22, rigL / 2 - 0.025].forEach((cz) => {
      addRoundedBox(grp, crossSpan, railH, railW, 0, railY, cz, aluBlack, 0.003, 2);
      [-1, 1].forEach((sx) => {
        addBox(grp, 0.036, 0.036, 0.036, sx * (railX - 0.036), railY, cz + (cz > 0 ? -0.034 : 0.034), gussetMat, false);
      });
    });

    // Dual 40x40 mm seat slider rails (z = -0.58..-0.22)
    [-0.19, 0.19].forEach((sx) => {
      addRoundedBox(grp, 0.040, 0.040, 0.44, sx, footH + railH + 0.020, -0.40, aluBlack, 0.003, 2);
    });

    // Upright Wheelbase Tower Uprights + Rigid Tilted CNC Wheel Deck (z = +0.20)
    const towerZ = 0.22;
    const towerH = 0.62;
    const towerTopY = footH + railH + towerH; // ~0.732 m
    [-railX, railX].forEach((rx) => {
      addRoundedBox(grp, railW, towerH, 0.080, rx, footH + railH + towerH / 2, towerZ, aluBlack, 0.003, 2);
      // Heavy bolted base gusset plates
      addRoundedBox(grp, 0.012, 0.11, 0.16, rx + Math.sign(rx) * 0.024, footH + railH + 0.04, towerZ, gussetMat, 0.002, 2, false);
    });
    // Upper horizontal wheelbase crossbar + tilted wheel deck plate
    addRoundedBox(grp, crossSpan, 0.060, 0.045, 0, towerTopY - 0.055, towerZ, aluBlack, 0.003, 2);
    const wheelDeck = addRoundedBox(grp, crossSpan + 0.02, 0.014, 0.22, 0, towerTopY - 0.068, towerZ - 0.02, gussetMat, 0.003, 2);
    wheelDeck.rotation.x = 0.20; // tilts upward toward driver at -Z

    // Side-mounted Aluminum Arm on Driver's Right (-X) for Sequential Shifter & Handbrake
    const armY = 0.46;
    addRoundedBox(grp, 0.040, 0.040, 0.44, -railX, armY, 0.02, aluBlack, 0.003, 2);
    addRoundedBox(grp, 0.040, armY - (footH + railH), 0.040, -railX, (armY + footH + railH) * 0.5, -0.16, aluBlack, 0.003, 2);
    // Sequential shifter turret + brushed chrome rod + Delrin knob
    addRoundedBox(grp, 0.072, 0.088, 0.115, -railX - 0.025, armY + 0.060, -0.02, gussetMat, 0.005, 2);
    const shiftRod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.165, 10), chromeMat);
    shiftRod.position.set(-railX - 0.025, armY + 0.175, -0.02);
    grp.add(shiftRod);
    const shiftKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.013, 0.062, 14), darkMat);
    shiftKnob.position.set(-railX - 0.025, armY + 0.265, -0.02);
    grp.add(shiftKnob);
    // Hydraulic-style Rally Handbrake right next to shifter
    addRoundedBox(grp, 0.045, 0.075, 0.095, -railX + 0.032, armY + 0.055, 0.06, gussetMat, 0.004, 2);
    const hbCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.026, 12), racingAccentMat);
    hbCollar.position.set(-railX + 0.032, armY + 0.105, 0.06);
    grp.add(hbCollar);
    const hbLever = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.20, 10), brushedSteelMat);
    hbLever.rotation.x = -0.24;
    hbLever.position.set(-railX + 0.032, armY + 0.20, 0.04);
    grp.add(hbLever);
    const hbGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.095, 12), alcantaraMat);
    hbGrip.rotation.x = -0.24;
    hbGrip.position.set(-railX + 0.032, armY + 0.275, 0.022);
    grp.add(hbGrip);

    // 2. Carbon-Shell Racing Bucket Seat (rear, z ≈ -0.44)
    const seatGrp = new THREE.Group();
    seatGrp.position.set(0, footH + railH + 0.040, -0.44);
    // Steel side-mount bucket brackets
    [-0.215, 0.215].forEach((bx) => {
      addRoundedBox(seatGrp, 0.008, 0.105, 0.34, bx, 0.052, 0.02, matteBlackSteel, 0.002, 2);
    });
    // Seat pan carbon outer cradle + reclined Alcantara cushion & thigh bolsters
    const panGrp = new THREE.Group();
    panGrp.position.set(0, 0.075, 0.08);
    panGrp.rotation.x = -0.14; // tilts front edge slightly up under thighs
    addRoundedBox(panGrp, 0.44, 0.055, 0.45, 0, -0.015, 0, carbonMat, 0.020, 2);
    addRoundedBox(panGrp, 0.35, 0.058, 0.42, 0, 0.024, 0.01, alcantaraMid, 0.022, 3);
    // Deep thigh side bolsters
    [-0.205, 0.205].forEach((bx) => {
      const thigh = addRoundedBox(panGrp, 0.075, 0.135, 0.43, bx, 0.068, 0.0, alcantaraMat, 0.028, 3);
      thigh.rotation.z = Math.sign(bx) * 0.18;
    });
    seatGrp.add(panGrp);

    // Reclined carbon bucket backrest shell (leans toward -Z)
    const backGrp = new THREE.Group();
    backGrp.position.set(0, 0.075, -0.11);
    backGrp.rotation.x = -0.27;
    const seatBackH = 0.80;
    // Gloss dark carbon-fiber rear outer shell
    addRoundedBox(backGrp, 0.45, seatBackH, 0.052, 0, seatBackH / 2, -0.026, carbonMat, 0.028, 3);
    // Segmented stitched Alcantara center lumbar/spine inserts
    addRoundedBox(backGrp, 0.28, 0.22, 0.048, 0, 0.16, 0.016, alcantaraMid, 0.020, 3);
    addRoundedBox(backGrp, 0.28, 0.24, 0.046, 0, 0.40, 0.014, alcantaraMid, 0.020, 3);
    addRoundedBox(backGrp, 0.25, 0.17, 0.052, 0, 0.70, 0.020, alcantaraMat, 0.024, 3); // integrated headrest pad
    // Subtle dark-red racing accent stripe along center & shoulder wing trim
    addBox(backGrp, 0.018, 0.44, 0.008, 0, 0.28, 0.039, racingAccentMat, false);

    // Deep sculpted torso & shoulder wing bolsters wrapping forward (+Z)
    [-1, 1].forEach((side) => {
      const torso = addRoundedBox(backGrp, 0.088, 0.48, 0.16, side * 0.215, 0.26, 0.052, alcantaraMat, 0.032, 3);
      torso.rotation.y = side * -0.22;
      const shoulder = addRoundedBox(backGrp, 0.095, 0.22, 0.14, side * 0.235, 0.56, 0.045, alcantaraMat, 0.032, 3);
      shoulder.rotation.y = side * -0.28;
      // Iconic 4-point racing harness shoulder cutouts with silver/red eyelets
      addRoundedBox(backGrp, 0.078, 0.044, 0.068, side * 0.085, 0.56, -0.002, gussetMat, 0.012, 2, false);
      addRoundedBox(backGrp, 0.056, 0.024, 0.074, side * 0.085, 0.56, -0.002, darkMat, 0.006, 2, false);
      addBox(backGrp, 0.082, 0.005, 0.010, side * 0.085, 0.584, 0.030, racingAccentMat, false);
    });
    seatGrp.add(backGrp);
    grp.add(seatGrp);

    // 3. Direct-Drive Wheelbase & Realistic GT3 Formula-Style Steering Wheel
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(0, towerTopY + 0.008, towerZ - 0.02);
    wheelPivot.rotation.x = 0.20;

    // Compact direct-drive servo motor block + brushed cooling fins
    addRoundedBox(wheelPivot, 0.132, 0.132, 0.205, 0, 0, 0, aluBlack, 0.010, 3);
    for (let f = 0; f < 5; f++) {
      const fy = -0.042 + f * 0.021;
      [-0.067, 0.067].forEach((fx) => {
        addBox(wheelPivot, 0.005, 0.007, 0.175, fx, fy, 0, brushedSteelMat, false);
      });
    }
    // Front quick-release shaft & machined gold/red locking collar extending toward driver (-Z)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.105, 18), brushedSteelMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, -0.145);
    wheelPivot.add(shaft);
    const qrCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.034, 18), racingAccentMat);
    qrCollar.rotation.x = Math.PI / 2;
    qrCollar.position.set(0, 0, -0.165);
    wheelPivot.add(qrCollar);

    // GT3 / D-Shaped Formula Steering Wheel at z = -0.205 (facing driver at -Z!)
    const rimGrp = new THREE.Group();
    rimGrp.position.set(0, 0, -0.205);
    // Carbon central GT3 faceplate
    addRoundedBox(rimGrp, 0.22, 0.125, 0.018, 0, 0, 0, carbonMat, 0.014, 2);
    // Sculpted top & flat-bottom rim crossbars
    addRoundedBox(rimGrp, 0.18, 0.022, 0.026, 0, 0.115, -0.004, carbonMat, 0.008, 2);
    addRoundedBox(rimGrp, 0.17, 0.022, 0.026, 0, -0.112, -0.004, carbonMat, 0.008, 2);
    // Curved Alcantara left & right butterfly steering grips
    const gripArcGeo = new THREE.TorusGeometry(0.118, 0.017, 10, 18, Math.PI * 0.72);
    const gripL = new THREE.Mesh(gripArcGeo, alcantaraMat);
    gripL.rotation.z = -Math.PI * 0.36;
    gripL.position.set(0.022, 0, -0.004);
    rimGrp.add(gripL);
    const gripR = new THREE.Mesh(gripArcGeo, alcantaraMat);
    gripR.rotation.z = Math.PI - Math.PI * 0.36;
    gripR.position.set(-0.022, 0, -0.004);
    rimGrp.add(gripR);
    // Brushed aluminum magnetic paddle shifters tucked behind wheel (+Z side)
    [-0.088, 0.088].forEach((px) => {
      addRoundedBox(rimGrp, 0.048, 0.056, 0.005, px, 0.010, 0.022, brushedSteelMat, 0.003, 2, false);
    });
    // Tactile colorful rotary encoders & pushbuttons on driver-facing side (-Z)
    const btnColors = [0xef4444, 0xf59e0b, 0x38bdf8, 0x22c55e, 0xe2e8f0, 0xf97316];
    [
      [-0.072, 0.024],
      [-0.072, -0.016],
      [0.072, 0.024],
      [0.072, -0.016],
      [-0.036, -0.036],
      [0.036, -0.036],
    ].forEach(([bx, by], idx) => {
      const bMat = new THREE.MeshStandardMaterial({ color: btnColors[idx], roughness: 0.35, metalness: 0.2 });
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.010, 10), bMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(bx, by, -0.011);
      rimGrp.add(btn);
    });
    // Glowing RPM shift LED bar across top brow of steering faceplate
    const rpmStripMats = [rpmGreenMat, rpmGreenMat, rpmAmberMat, rpmAmberMat, rpmRedMat];
    rpmStripMats.forEach((rm, idx) => {
      addBox(rimGrp, 0.016, 0.006, 0.004, -0.040 + idx * 0.020, 0.048, -0.010, rm, false);
    });
    wheelPivot.add(rimGrp);
    grp.add(wheelPivot);

    // 4. Angled Pedal Tray & 3-Pedal Brushed Aluminum Load-Cell Pedal Set (y ≈ 0.14..0.38, z ≈ +0.52)
    const pedalGrp = new THREE.Group();
    pedalGrp.position.set(0, footH + railH + 0.038, 0.50);
    pedalGrp.rotation.x = -0.26; // angled upward toward front (+Z)
    // Heavy black slotted pedal tray + brushed aluminum heel rest plate
    addRoundedBox(pedalGrp, rigW - 0.06, 0.014, 0.34, 0, 0, 0, aluBlack, 0.003, 2);
    addRoundedBox(pedalGrp, 0.38, 0.010, 0.13, 0, 0.012, -0.09, brushedSteelMat, 0.003, 2);

    // 3 distinct machined brushed-steel pedals: Throttle (-X, right), Load-Cell Brake (0), Clutch (+X, left)
    const pedalSpecs = [
      { x: -0.118, plateW: 0.048, plateH: 0.125, armH: 0.21, isBrake: false }, // Throttle
      { x: 0.0, plateW: 0.066, plateH: 0.095, armH: 0.20, isBrake: true },     // Load-cell Brake
      { x: 0.118, plateW: 0.056, plateH: 0.095, armH: 0.20, isBrake: false },  // Clutch
    ];
    pedalSpecs.forEach((p) => {
      // Base pivot clevis block
      addRoundedBox(pedalGrp, 0.044, 0.042, 0.075, p.x, 0.028, 0.055, gussetMat, 0.004, 2);
      // Machined brushed-steel pedal arm
      const arm = addRoundedBox(pedalGrp, 0.016, p.armH, 0.024, p.x, 0.032 + p.armH / 2, 0.052, brushedSteelMat, 0.003, 2);
      arm.rotation.x = 0.22;
      // Brushed-aluminum machined pedal faceplate facing driver (-Z)
      const face = addRoundedBox(pedalGrp, p.plateW, p.plateH, 0.010, p.x, 0.055 + p.armH * 0.72, 0.068, brushedSteelMat, 0.003, 2);
      face.rotation.x = 0.12;
      // Load-cell hydraulic elastomer damper cylinder behind brake pedal
      if (p.isBrake) {
        const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.095, 14), racingAccentMat);
        damper.rotation.x = Math.PI / 2 - 0.18;
        damper.position.set(p.x, 0.11, 0.115);
        pedalGrp.add(damper);
        const springRod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.065, 10), chromeMat);
        springRod.rotation.x = Math.PI / 2 - 0.18;
        springRod.position.set(p.x, 0.12, 0.075);
        pedalGrp.add(springRod);
      }
    });
    grp.add(pedalGrp);

    // 5. Freestanding 80/20 Monitor Stand + True CURVED 49" 32:9 Super-Ultrawide Gaming Monitor
    const standX = 0.42;
    const standZ = 0.60;
    const standH = 1.06;
    [-standX, standX].forEach((sx) => {
      // Floor T-legs + leveling feet
      addRoundedBox(grp, 0.040, 0.040, 0.54, sx, 0.032, standZ - 0.04, aluBlack, 0.003, 2);
      // Tall vertical 40x80 mm monitor stand upright
      addRoundedBox(grp, 0.040, standH, 0.080, sx, 0.032 + standH / 2, standZ, aluBlack, 0.003, 2);
      addBox(grp, 0.036, 0.048, 0.048, sx, 0.075, standZ - 0.055, gussetMat, false);
    });
    // Horizontal upper monitor crossbar + VESA clamp bracket
    const monY = 0.96;
    const monZ = 0.54;
    addRoundedBox(grp, standX * 2 + 0.08, 0.080, 0.040, 0, monY, standZ, aluBlack, 0.003, 2);
    addRoundedBox(grp, 0.14, 0.14, 0.042, 0, monY, monZ + 0.038, gussetMat, 0.004, 2);

    // True curved 49" 32:9 super-ultrawide display (1.19 x 0.36 m, R = 1.45 m ergonomic arc)
    const monW = Math.min(1.19, Math.max(1.06, w));
    const monH = 0.36;
    const curveR = 1.45;
    const monGrp = new THREE.Group();
    monGrp.position.set(0, monY, monZ);

    // Watertight curved matte-black outer chassis/bezel
    const curvedChassisGeo = createCurvedSlabGeometry(monW + 0.016, monH + 0.020, curveR + 0.004, 0.024, 36);
    const curvedChassis = new THREE.Mesh(curvedChassisGeo, matteBlackSteel);
    curvedChassis.castShadow = true;
    curvedChassis.receiveShadow = true;
    monGrp.add(curvedChassis);

    // Sculpted rear center electronics core on +Z back
    addRoundedBox(monGrp, 0.26, 0.17, 0.026, 0, 0, 0.028, darkMat, 0.008, 2);

    // True curved glowing GT3 night-circuit 32:9 screen facing driver (-Z)
    const simScreenTex = createSimRacingScreenTexture(ctx);
    const simScreenMat = new THREE.MeshStandardMaterial({
      map: simScreenTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: simScreenTex,
      emissiveIntensity: 0.30,
      roughness: 0.14,
      metalness: 0.06,
    });
    registerEmissive(ctx, simScreenMat, 'screen');
    const curvedScreenGeo = createCurvedScreenGeometry(monW - 0.006, monH - 0.008, curveR, 36, 2, false);
    const curvedScreen = new THREE.Mesh(curvedScreenGeo, simScreenMat);
    curvedScreen.position.z = -0.0012;
    monGrp.add(curvedScreen);

    // Curved 2700K rear bias LED strip hugging the back (+Z) of the 49" curved monitor!
    const rearBiasGeo = createCurvedScreenGeometry(monW * 0.82, 0.018, curveR + 0.030, 28, 1, true);
    const rearBias = new THREE.Mesh(rearBiasGeo, simLedMat);
    rearBias.position.z = 0.027;
    monGrp.add(rearBias);

    grp.add(monGrp);

    // 6. 2700K Underglow LED Strips along underside of both 80/20 side rails + warm floor aura
    const underLen = rigL - 0.14;
    [-railX, railX].forEach((rx) => {
      addBox(grp, 0.014, 0.005, underLen, rx, footH - 0.002, 0, simLedMat, false);
    });
    const simFloorGlowTex = createRadialGlowTexture(ctx);
    const simFloorHaloMat = new THREE.MeshBasicMaterial({
      map: simFloorGlowTex,
      color: 0xffa84c,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    registerEmissive(ctx, simFloorHaloMat, 'halo', 0.46);
    const simFloorHalo = new THREE.Mesh(new THREE.PlaneGeometry(rigW + 0.46, rigL + 0.24), simFloorHaloMat);
    simFloorHalo.rotation.x = -Math.PI / 2;
    simFloorHalo.position.set(0, 0.013, 0);
    grp.add(simFloorHalo);

    // 1 soft warm 2700K PointLight above sim/studio (-0.25, 1.95, -0.25, role 'sim')
    const simLight = new THREE.PointLight(0xffaf54, 0.10, 5.2, 1.65);
    simLight.position.set(-0.25, 1.95, -0.25);
    grp.add(simLight);

    ctx?.practicalLights?.push({
      type: 'sim',
      role: 'sim',
      light: simLight,
      stripMat: simLedMat,
    });

  // -------------------------------------------------------------------------
  // 19. BAR STOOLS / CHAIRS — Tapered Metal Legs + Woven Charcoal Cushion & Reclined Back
  // -------------------------------------------------------------------------
  } else if (idLower.includes('stool') || idLower.includes('chair')) {
    const cushionMat = createFabricMaterial(color, { repeat: [2.5, 2.5], sheen: 0.5 });
    const seatY = Math.min(h * 0.72, 0.65);
    const topX = Math.max(0.05, w * 0.38);
    const topZ = Math.max(0.05, d * 0.35);
    const botX = Math.max(0.06, w * 0.45);
    const botZ = Math.max(0.06, d * 0.42);

    // 4 tapered splayed matte-black tubular legs
    const legGeo = new THREE.CylinderGeometry(0.0125, 0.009, seatY, 12);
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([sx, sz]) => {
      const mx = sx * (topX + botX) * 0.5;
      const mz = sz * (topZ + botZ) * 0.5;
      const leg = new THREE.Mesh(legGeo, matteBlackSteel);
      leg.position.set(mx, seatY / 2, mz);
      leg.rotation.z = -sx * Math.atan2(botX - topX, seatY);
      leg.rotation.x = sz * Math.atan2(botZ - topZ, seatY);
      leg.castShadow = true;
      grp.add(leg);
    });

    // Perimeter tubular footrest bars at y = 0.22 aligned cleanly to splayed legs
    const footY = 0.22;
    const fRatio = footY / seatY;
    const fx = botX + (topX - botX) * fRatio;
    const fz = botZ + (topZ - botZ) * fRatio;
    const barXGeo = new THREE.CylinderGeometry(0.0075, 0.0075, fx * 2, 10);
    barXGeo.rotateZ(Math.PI / 2);
    const barZGeo = new THREE.CylinderGeometry(0.0075, 0.0075, fz * 2, 10);
    barZGeo.rotateX(Math.PI / 2);

    [-fz, fz].forEach((pz) => {
      const b = new THREE.Mesh(barXGeo, matteBlackSteel);
      b.position.set(0, footY, pz);
      grp.add(b);
    });
    [-fx, fx].forEach((px) => {
      const b = new THREE.Mesh(barZGeo, matteBlackSteel);
      b.position.set(px, footY, 0);
      grp.add(b);
    });

    // Under-seat metal bracket
    addBox(grp, topX * 1.9, 0.018, topZ * 1.9, 0, seatY - 0.009, 0, matteBlackSteel, false);

    // Plush beveled woven-fabric seat cushion
    const seatThick = 0.064;
    addRoundedBox(grp, w * 0.92, seatThick, d * 0.88, 0, seatY + seatThick / 2, 0.01, cushionMat, 0.024, 3);

    // Ergonomically slightly reclined curved/beveled upholstered low backrest at local -Z
    const backH = Math.max(0.11, h - seatY - seatThick - 0.01);
    const backPivot = new THREE.Group();
    backPivot.position.set(0, seatY + seatThick * 0.6, -d * 0.38);
    backPivot.rotation.x = -0.14;

    // 2 slim matte-black steel backrest struts
    [-w * 0.26, w * 0.26].forEach((sx) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, backH * 0.72, 10), matteBlackSteel);
      strut.position.set(sx, backH * 0.34, -0.015);
      backPivot.add(strut);
    });

    // Main curved upholstered backrest shell + gentle side wrap bolsters
    addRoundedBox(backPivot, w * 0.84, backH, 0.052, 0, backH * 0.56, 0.01, cushionMat, 0.022, 3);
    [-1, 1].forEach((side) => {
      const ear = addRoundedBox(
        backPivot,
        0.056,
        backH * 0.86,
        0.095,
        side * (w * 0.41),
        backH * 0.52,
        0.042,
        cushionMat,
        0.022,
        2
      );
      ear.rotation.y = side * 0.28;
    });
    grp.add(backPivot);

  // -------------------------------------------------------------------------
  // 20. FLOATING GREY-OAK KITCHEN ISLAND (130 x 80 cm)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('island') && !idLower.includes('pendant') && !idLower.includes('stool')) {
    const topT = 0.052;
    const oakMat = createWoodFurnitureMaterial('#8f8274', { repeat: [2, 1.2], roughness: 0.46 });

    // Thick beveled weathered grey-oak tabletop
    addRoundedBox(grp, w, topT, d, 0, h - topT / 2, 0, oakMat, 0.007, 3);

    // Recessed matte-black powder-coated steel structural apron
    const apronW = Math.max(0.2, w - 0.08);
    const apronD = Math.max(0.2, d - 0.38);
    addRoundedBox(grp, apronW, 0.046, apronD, 0.01, h - topT - 0.023, 0, matteBlackSteel, 0.004, 2);

    // Crisp welded matte-black steel U-frame leg (40x40 mm square tube profile) on West end
    const legX = -w / 2 + 0.035;
    const legH = Math.max(0.1, h - topT);
    const legZOffset = Math.max(0.06, d / 2 - 0.085);
    const tube = 0.040;
    addRoundedBox(grp, tube, legH, tube, legX, legH / 2, legZOffset, matteBlackSteel, 0.004, 2);
    addRoundedBox(grp, tube, legH, tube, legX, legH / 2, -legZOffset, matteBlackSteel, 0.004, 2);
    addRoundedBox(grp, tube, 0.032, legZOffset * 2 + tube, legX, 0.016, 0, matteBlackSteel, 0.004, 2);
    addRoundedBox(grp, tube, 0.032, legZOffset * 2 + tube, legX, legH - 0.016, 0, matteBlackSteel, 0.004, 2);

    // Deep navy matte sculpted stoneware centerpiece bowl (Ø 26 cm x 9 cm) + 3 warm organic ceramic/citrus spheres
    const bowlGrp = new THREE.Group();
    bowlGrp.position.set(Math.min(0.18, w * 0.22), h, 0.04);
    const navyBowlMat = createPlasterMaterial('#1e3148', {
      textured: true,
      repeat: [2, 2],
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0.45,
    });
    const bowlMesh = new THREE.Mesh(createSculptedBowlGeometry(0.13, 0.09, 0.058, 0.009, 36), navyBowlMat);
    bowlMesh.castShadow = true;
    bowlMesh.receiveShadow = true;
    bowlGrp.add(bowlMesh);

    const orbSpecs = [
      { hex: '#d99a4a', r: 0.038, pos: [-0.038, 0.058, 0.020], scale: [1.04, 0.93, 1.0] },
      { hex: '#c87042', r: 0.036, pos: [0.038, 0.056, 0.015], scale: [1.0, 0.94, 1.05] },
      { hex: '#e5b869', r: 0.035, pos: [0.002, 0.060, -0.036], scale: [1.03, 0.95, 0.98] },
    ];
    orbSpecs.forEach((orb) => {
      const orbMat = createPlasterMaterial(orb.hex, {
        textured: false,
        roughness: 0.62,
        metalness: 0.02,
        envMapIntensity: 0.42,
      });
      const orbMesh = new THREE.Mesh(new THREE.SphereGeometry(orb.r, 22, 18), orbMat);
      orbMesh.scale.set(orb.scale[0], orb.scale[1], orb.scale[2]);
      orbMesh.position.set(orb.pos[0], orb.pos[1], orb.pos[2]);
      orbMesh.castShadow = true;
      orbMesh.receiveShadow = true;
      bowlGrp.add(orbMesh);
    });
    grp.add(bowlGrp);

  // -------------------------------------------------------------------------
  // 21. WHITE KITCHEN COLUMN CABINET (60 x 60 x 135 cm)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('column')) {
    const whiteCabMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f5f6f4'),
      roughness: 0.34,
      metalness: 0.03,
    });
    const oakTopMat = createWoodFurnitureMaterial('#8f8274', { repeat: [1.1, 1.1], roughness: 0.46 });
    const plinthH = 0.12;
    const topT = 0.036;
    const bodyH = Math.max(0.2, h - plinthH - topT);
    const frontT = 0.020;

    // Recessed matte-black plinth
    addBox(grp, w - 0.04, plinthH, d - 0.06, 0.01, plinthH / 2, -0.015, matteBlackSteel);

    // Clean smooth flush matte-white cabinet carcass (flush on back & sides)
    addRoundedBox(grp, w, bodyH, d - frontT, 0, plinthH + bodyH / 2, -frontT / 2, whiteCabMat, 0.004, 2);

    // Matching beveled weathered grey-oak top slab
    addRoundedBox(grp, w + 0.004, topT, d + 0.004, 0, h - topT / 2, 0, oakTopMat, 0.005, 3);

    // Dark recessed shadow plane behind front doors
    addBox(grp, w - 0.012, bodyH - 0.010, 0.006, 0, plinthH + bodyH / 2, d / 2 - frontT, darkMat, false);

    // 2-tier pull-out waste drawer (lower) + upper cabinet door on +Z face
    const gap = 0.008;
    const lowerH = (bodyH - gap * 2) * 0.55;
    const upperH = (bodyH - gap * 2) * 0.45;
    const lowerY = plinthH + gap / 2 + lowerH / 2;
    const upperY = plinthH + gap * 1.5 + lowerH + upperH / 2;

    addRoundedBox(grp, w - 0.006, lowerH, frontT, 0, lowerY, d / 2 - frontT / 2, whiteCabMat, 0.004, 2);
    addRoundedBox(grp, w - 0.006, upperH, frontT, 0, upperY, d / 2 - frontT / 2, whiteCabMat, 0.004, 2);

    // Brushed stainless standoff bar handles
    const handleW = Math.min(0.22, w * 0.36);
    addHandleBar(grp, handleW, 0.011, 0.024, 0, plinthH + lowerH - 0.048, d / 2, brushedSteelMat, false);
    addHandleBar(grp, handleW, 0.011, 0.024, 0, plinthH + lowerH + 0.062, d / 2, brushedSteelMat, false);

  // -------------------------------------------------------------------------
  // 22. MICROWAVE — Samsung MC28H5015AW White (Front + Stamped Rear Housing)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('microwave')) {
    const casingMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color || '#f2f3f5'),
      roughness: 0.24,
      metalness: 0.08,
    });
    const glassDoorMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a0d13,
      roughness: 0.06,
      metalness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.35,
    });
    const footH = 0.012;
    const bodyH = Math.max(0.18, h - footH);

    // 4 small rubber feet
    [
      [-w * 0.42, -d * 0.38],
      [w * 0.42, -d * 0.38],
      [-w * 0.42, d * 0.38],
      [w * 0.42, d * 0.38],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, footH, 12), darkMat);
      foot.position.set(fx, footH / 2, fz);
      grp.add(foot);
    });

    // Crisp beveled white enamel outer casing
    addRoundedBox(grp, w, bodyH, d - 0.014, 0, footH + bodyH / 2, -0.002, casingMat, 0.010, 3);

    // Left beveled door frame + recessed dark cavity + glossy tinted glass window
    const doorW = w * 0.72;
    const doorH = bodyH * 0.90;
    const doorX = -w * 0.125;
    const doorY = footH + bodyH * 0.50;
    addRoundedBox(grp, doorW, doorH, 0.016, doorX, doorY, d / 2 - 0.004, casingMat, 0.006, 2);
    // Subtle dark cavity interior behind viewing window
    addBox(grp, doorW * 0.76, doorH * 0.74, 0.006, doorX - 0.012, doorY, d / 2 + 0.002, darkMat, false);
    // Glossy tinted viewing glass
    addRoundedBox(grp, doorW * 0.80, doorH * 0.78, 0.006, doorX - 0.012, doorY, d / 2 + 0.005, glassDoorMat, 0.003, 2, false);

    // Sleek vertical silver/white door handle with standoffs
    addHandleBar(grp, doorH * 0.74, 0.013, 0.024, doorX + doorW * 0.41, doorY, d / 2 + 0.004, brushedSteelMat, true);

    // Right-hand dark control panel with crisp ice-blue LED clock (12:30)
    const panelW = w * 0.22;
    const panelX = w * 0.37;
    addRoundedBox(grp, panelW, doorH, 0.012, panelX, doorY, d / 2 - 0.002, darkMat, 0.004, 2);
    const panelTex = createMicrowavePanelTexture(ctx);
    const panelMat = new THREE.MeshStandardMaterial({
      map: panelTex,
      roughness: 0.20,
      metalness: 0.12,
      emissive: new THREE.Color(0x285c8a),
      emissiveMap: panelTex,
      emissiveIntensity: 0.50,
    });
    const panelPlane = new THREE.Mesh(new THREE.PlaneGeometry(panelW - 0.010, doorH - 0.012), panelMat);
    panelPlane.position.set(panelX, doorY, d / 2 + 0.005);
    grp.add(panelPlane);

    // Machined brushed-chrome rotary selector dial
    const dialBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.008, 22), chromeMat);
    dialBezel.rotation.x = Math.PI / 2;
    dialBezel.position.set(panelX, footH + bodyH * 0.36, d / 2 + 0.008);
    grp.add(dialBezel);

    const dialKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.016, 22), brushedSteelMat);
    dialKnob.rotation.x = Math.PI / 2;
    dialKnob.position.set(panelX, footH + bodyH * 0.36, d / 2 + 0.014);
    grp.add(dialKnob);

    // Authentic stamped rear magnetron housing & cooling louver vents on -Z back face (visible from living room!)
    const rearW = w * 0.88;
    const rearH = bodyH * 0.78;
    addRoundedBox(grp, rearW, rearH, 0.018, 0, doorY, -d / 2 - 0.002, casingMat, 0.006, 2);
    const ventTex = createRearMicrowaveVentsTexture(ctx);
    const ventMat = new THREE.MeshStandardMaterial({ map: ventTex, roughness: 0.45, metalness: 0.25 });
    const ventPlane = new THREE.Mesh(new THREE.PlaneGeometry(rearW - 0.024, rearH - 0.024), ventMat);
    ventPlane.rotation.y = Math.PI;
    ventPlane.position.set(0, doorY, -d / 2 - 0.012);
    grp.add(ventPlane);

    // Two small rear wall-spacer bumpers + cord grommet
    [-rearW * 0.38, rearW * 0.38].forEach((bx) => {
      const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.012, 10), darkMat);
      bumper.rotation.x = Math.PI / 2;
      bumper.position.set(bx, footH + 0.045, -d / 2 - 0.014);
      grp.add(bumper);
    });

  // -------------------------------------------------------------------------
  // 23. BOILING WATER TAP — HOTTO Quadro Chrome / Howat Mat Zwart
  // -------------------------------------------------------------------------
  } else if (
    idLower.includes('boiling-water-tap') ||
    idLower.includes('kokendwater') ||
    idLower.includes('quooker') ||
    idLower.includes('howat')
  ) {
    const boilerY = 0.14;
    const luma = mainMat.color.r * 0.299 + mainMat.color.g * 0.587 + mainMat.color.b * 0.114;
    const isMatteBlack = luma < 0.35;
    const faucetMat = isMatteBlack
      ? createBrushedMetalMaterial(color, { metalness: 0.38, roughness: 0.42 })
      : createBrushedMetalMaterial('#e6ebf0', { metalness: 0.94, roughness: 0.12 });
    const brassMat = createBrushedMetalMaterial('#c8a042', { metalness: 0.84, roughness: 0.28 });
    const boilerMat = createBrushedMetalMaterial(isMatteBlack ? '#252930' : '#cfd5dc', {
      metalness: 0.60,
      roughness: 0.34,
    });

    // Compact rounded under-sink boiler tank
    addRoundedBox(grp, w, h, d, 0, boilerY + h / 2, 0, boilerMat, 0.028, 3);
    // Top brass compression fittings
    [-w * 0.22, w * 0.22].forEach((fx) => {
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.024, 6), brassMat);
      nut.position.set(fx, boilerY + h + 0.012, 0);
      grp.add(nut);
      // Curved flexible braided supply hose rising cleanly under sink
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(fx, boilerY + h + 0.022, 0),
        new THREE.Vector3(fx * 0.95, boilerY + h + 0.16, 0.025),
        new THREE.Vector3(fx * 0.35, 0.87, 0.075),
      ]);
      const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 14, 0.0055, 8, false), brushedSteelMat);
      grp.add(hose);
    });

    // Countertop 3-in-1 Boiling Water Faucet at (0, 0.896, +0.087)
    const tapY = 0.896;
    const tapZ = 0.087;

    // Cylindrical escutcheon base collar
    const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.026, 0.036, 20), faucetMat);
    baseCollar.position.set(0, tapY + 0.018, tapZ);
    baseCollar.castShadow = true;
    grp.add(baseCollar);

    // Knurled matte-black safety ring at base of spout
    const safetyRing = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.018, 24), matteBlackSteel);
    safetyRing.position.set(0, tapY + 0.045, tapZ);
    grp.add(safetyRing);
    // Subtle ribbed knurl rings around safety collar
    [-0.005, 0, 0.005].forEach((ky) => {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.0252, 0.0014, 6, 24), darkMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(0, tapY + 0.045 + ky, tapZ);
      grp.add(rib);
    });

    // Smooth arched/L-profile gooseneck spout via TubeGeometry along CatmullRomCurve3
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, tapY + 0.052, tapZ),
      new THREE.Vector3(0, tapY + 0.245, tapZ),
      new THREE.Vector3(0, tapY + 0.292, tapZ - 0.025),
      new THREE.Vector3(0, tapY + 0.295, tapZ - 0.115),
      new THREE.Vector3(0, tapY + 0.278, tapZ - 0.152),
      new THREE.Vector3(0, tapY + 0.238, tapZ - 0.158),
    ]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 32, 0.0105, 14, false), faucetMat);
    spout.castShadow = true;
    grp.add(spout);

    // Subtle aerator nozzle ring at tip
    const aerator = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.010, 0.012, 16), darkMat);
    aerator.position.set(0, tapY + 0.235, tapZ - 0.158);
    grp.add(aerator);

    // Slim side mixer lever on +X with cylindrical pivot hub
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 14), faucetMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(0.022, tapY + 0.088, tapZ);
    grp.add(hub);

    const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0055, 0.068, 10), faucetMat);
    lever.rotation.z = -Math.PI / 2 + 0.28;
    lever.position.set(0.052, tapY + 0.098, tapZ);
    grp.add(lever);

  // -------------------------------------------------------------------------
  // 24. KALLAX 4x4 OPEN OAK BOOKSHELF DIVIDER (Richly Styled Across 7 Cubbies)
  // -------------------------------------------------------------------------
  } else if ((idLower.includes('kallax') && !idLower.includes('lamp')) || idLower.includes('bookshelf')) {
    const oakMat = createWoodFurnitureMaterial(color, { repeat: [2, 2], roughness: 0.50 });
    const outerT = 0.040;
    const innerT = 0.020;
    const cols = 4;
    const rows = 4;
    const innerW = w - 2 * outerT;
    const innerH = h - 2 * outerT;
    const cellW = (innerW - (cols - 1) * innerT) / cols;
    const cellH = (innerH - (rows - 1) * innerT) / rows;

    // Thick beveled outer oak frame (open back for room divider)
    addRoundedBox(grp, w, outerT, d, 0, outerT / 2, 0, oakMat, 0.004, 2);
    addRoundedBox(grp, w, outerT, d, 0, h - outerT / 2, 0, oakMat, 0.004, 2);
    addRoundedBox(grp, outerT, innerH, d, -w / 2 + outerT / 2, h / 2, 0, oakMat, 0.004, 2);
    addRoundedBox(grp, outerT, innerH, d, w / 2 - outerT / 2, h / 2, 0, oakMat, 0.004, 2);

    // Slim inner 4x4 dividers
    for (let c = 1; c < cols; c++) {
      const cx = -innerW / 2 + c * cellW + (c - 0.5) * innerT;
      addBox(grp, innerT, innerH, d - 0.004, cx, h / 2, 0, oakMat);
    }
    for (let r = 1; r < rows; r++) {
      const ry = outerT + r * cellH + (r - 0.5) * innerT;
      addBox(grp, innerW, innerT, d - 0.004, 0, ry, 0, oakMat);
    }

    const cubbyBase = (col, row) => ({
      x: -innerW / 2 + (col + 0.5) * cellW + col * innerT,
      y: outerT + row * (cellH + innerT),
    });

    // 2 woven DRÖNA fabric storage boxes in bottom cubbies (0, 0) & (2, 0)
    const dronaMat = createFabricMaterial('#e4dac9', { repeat: [3, 3], sheen: 0.4 });
    [[0, 0], [2, 0]].forEach(([col, row]) => {
      const { x, y } = cubbyBase(col, row);
      const bw = cellW - 0.016;
      const bh = cellH - 0.018;
      const bd = d - 0.022;
      addRoundedBox(grp, bw, bh, bd, x, y + bh / 2 + 0.002, 0, dronaMat, 0.008, 2);
      // Finger-pull metal grommets on BOTH +Z and -Z faces (room divider!)
      [-1, 1].forEach((side) => {
        const grommet = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.003, 8, 16), brushedSteelMat);
        grommet.position.set(x, y + bh * 0.58, side * (bd / 2 + 0.002));
        grp.add(grommet);
        const hole = new THREE.Mesh(new THREE.CircleGeometry(0.014, 14), darkMat);
        hole.position.set(x, y + bh * 0.58, side * (bd / 2 + 0.001));
        if (side < 0) hole.rotation.y = Math.PI;
        grp.add(hole);
      });
    });

    // Thoughtful book styling across 4 cubbies (upright + horizontal stacks with cream pages)
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf2ebdd, roughness: 0.85 });
    const bookMats = ['#233447', '#9e4f3b', '#536954', '#d6cab6', '#3b332d', '#c49445'].map(
      (hex) => new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: 0.72, metalness: 0.02 })
    );

    // Upright book stacks with natural height variation & casual leaning end book
    [
      { col: 0, row: 1, count: 5, offset: 0 },
      { col: 2, row: 2, count: 4, offset: 2 },
      { col: 1, row: 3, count: 5, offset: 4 },
    ].forEach(({ col, row, count, offset }) => {
      const { x, y } = cubbyBase(col, row);
      let cursorX = x - cellW * 0.36;
      for (let b = 0; b < count; b++) {
        const bw = 0.024 + (b % 2) * 0.008;
        const bh = Math.min(cellH * 0.78, 0.18 + ((b + offset) % 4) * 0.024);
        const bd = d * 0.56 + (b % 2) * 0.025;
        const isLast = b === count - 1;
        const lean = isLast ? -0.18 : 0;
        const bx = cursorX + bw / 2 + (isLast ? 0.022 : 0);
        addHardcoverBook(grp, bw, bh, bd, bx, y + bh / 2 + 0.002, 0, bookMats[(b + offset) % bookMats.length], pageMat, 0, 0, lean);
        cursorX += bw + 0.004;
      }
    });

    // Horizontal coffee-table book stack + decorative wooden orb in cubby (3, 1)
    {
      const { x, y } = cubbyBase(3, 1);
      addHardcoverBook(grp, cellW * 0.76, 0.026, d * 0.62, x, y + 0.015, 0, bookMats[0], pageMat, 0, 0.06, 0);
      addHardcoverBook(grp, cellW * 0.68, 0.024, d * 0.56, x - 0.006, y + 0.041, 0.005, bookMats[3], pageMat, 0, -0.08, 0);
      addHardcoverBook(grp, cellW * 0.60, 0.020, d * 0.50, x + 0.004, y + 0.064, -0.004, bookMats[1], pageMat, 0, 0.04, 0);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 14), createWoodFurnitureMaterial('#5a402c', { roughness: 0.42 }));
      orb.position.set(x + 0.01, y + 0.110, 0);
      orb.castShadow = true;
      grp.add(orb);
    }

    // Sculpted matte stoneware ceramic vases in cubby (1, 1) & (3, 2)
    {
      const { x, y } = cubbyBase(1, 1);
      const vaseMat1 = createPlasterMaterial('#e2d9ca', { textured: true });
      const vaseMat2 = createPlasterMaterial('#b3684c', { textured: true });
      const v1 = new THREE.Mesh(createVaseGeometry(0.042, 0.064, 0.028, 0.20, 22), vaseMat1);
      v1.position.set(x - 0.042, y, -0.01);
      v1.castShadow = true;
      grp.add(v1);
      const v2 = new THREE.Mesh(createVaseGeometry(0.032, 0.048, 0.020, 0.13, 20), vaseMat2);
      v2.position.set(x + 0.052, y, 0.025);
      v2.castShadow = true;
      grp.add(v2);
    }

    // Detailed potted trailing green plant in upper cubby (2, 3)
    {
      const { x, y } = cubbyBase(2, 3);
      addMiniPottedPlant(grp, x, y, 0.02, 1.05, true);
    }

  // -------------------------------------------------------------------------
  // 25. SLATWALL / LATTENWAND
  // -------------------------------------------------------------------------
  } else if (idLower.includes('slatwall') || idLower.includes('lattenwand')) {
    const oakMat = createWoodFurnitureMaterial(color, { repeat: [1, 3], roughness: 0.50 });
    const railH = 0.04;
    const slatW = 0.045;
    const slatD = Math.min(d, 0.095);
    const step = 0.10;
    const slatH = Math.max(0.1, h - 2 * railH);

    addRoundedBox(grp, w, railH, slatD + 0.01, 0, railH / 2, 0, matteBlackSteel, 0.004, 2);
    addRoundedBox(grp, w, railH, slatD + 0.01, 0, h - railH / 2, 0, matteBlackSteel, 0.004, 2);

    const count = Math.max(2, Math.floor((w - slatW) / step) + 1);
    const span = (count - 1) * step;
    for (let i = 0; i < count; i++) {
      const sx = -span / 2 + i * step;
      addRoundedBox(grp, slatW, slatH, slatD, sx, railH + slatH / 2, 0, oakMat, 0.004, 2);
    }

  // -------------------------------------------------------------------------
  // 26. PLANT SIDEBOARD
  // -------------------------------------------------------------------------
  } else if (idLower.includes('plant-sideboard') || idLower.includes('sideboard-plants')) {
    const oakMat = createWoodFurnitureMaterial(color, { repeat: [2, 1.5], roughness: 0.48 });
    const legH = 0.14;
    const cabTop = 0.82;
    const cabH = cabTop - legH;

    [
      [-w / 2 + 0.055, -d / 2 + 0.055],
      [w / 2 - 0.055, -d / 2 + 0.055],
      [-w / 2 + 0.055, d / 2 - 0.055],
      [w / 2 - 0.055, d / 2 - 0.055],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.011, legH, 12), matteBlackSteel);
      leg.position.set(lx, legH / 2, lz);
      leg.castShadow = true;
      grp.add(leg);
    });

    addRoundedBox(grp, w, cabH, d, 0, legH + cabH / 2, 0, oakMat, 0.006, 2);

    const doorW = w / 3;
    for (const side of [1, -1]) {
      const zFace = side * (d / 2 + 0.004);
      for (let i = 1; i < 3; i++) {
        addBox(grp, 0.006, cabH - 0.02, 0.005, -w / 2 + i * doorW, legH + cabH / 2, zFace, darkMat, false);
      }
      for (let i = 0; i < 3; i++) {
        const hx = -w / 2 + (i + 0.5) * doorW + (i === 0 ? 0.12 : -0.12);
        addHandleBar(grp, 0.14, 0.010, 0.020, hx, legH + cabH * 0.58, side * (d / 2), matteBlackSteel, true, side);
      }
    }

    [-w * 0.32, 0, w * 0.32].forEach((px, idx) => {
      addMiniPottedPlant(grp, px, cabTop, 0, idx === 1 ? 1.85 : 1.55, idx !== 1);
    });

  // -------------------------------------------------------------------------
  // 27. MOSSLANDA PICTURE LEDGE
  // -------------------------------------------------------------------------
  } else if (idLower.includes('mosslanda') || idLower.includes('picture-ledge')) {
    const oakMat = createWoodFurnitureMaterial('#c8a477', { repeat: [2, 1], roughness: 0.50 });
    const frameMat = createWoodFurnitureMaterial('#c29b6c', { roughness: 0.48 });
    const matteMat = createPlasterMaterial('#f5f0e6', { textured: false });

    addRoundedBox(grp, w, 0.055, d, 0, 0.0275, 0, oakMat, 0.004, 2);
    const artSpecs = [
      { x: -w * 0.30, aw: 0.38, ah: 0.48, c1: '#efe5d6', c2: '#b86346', c3: '#1e3148' },
      { x: 0, aw: 0.44, ah: 0.54, c1: '#f3eadc', c2: '#cf9541', c3: '#8c5a3c' },
      { x: w * 0.31, aw: 0.36, ah: 0.44, c1: '#e6d8c5', c2: '#9a533b', c3: '#d4a238' },
    ];
    for (const spec of artSpecs) {
      const fGroup = new THREE.Group();
      const fw = spec.aw;
      const fh = spec.ah;
      const fd = 0.022;
      addRoundedBox(fGroup, fw, fh, fd, 0, fh / 2, 0, frameMat, 0.003, 2);
      addBox(fGroup, fw - 0.03, fh - 0.03, 0.004, 0, fh / 2, fd / 2 + 0.001, matteMat, false);
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 320;
      const c2d = canvas.getContext('2d');
      c2d.fillStyle = spec.c1;
      c2d.fillRect(0, 0, 256, 320);
      c2d.fillStyle = spec.c2;
      c2d.beginPath();
      c2d.arc(128, 140, 74, 0, Math.PI * 2);
      c2d.fill();
      c2d.fillStyle = spec.c3;
      c2d.beginPath();
      c2d.roundRect(48, 212, 160, 44, 10);
      c2d.fill();
      const tex = registerLocalTexture(ctx, new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      const artMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.0 });
      addBox(fGroup, fw - 0.08, fh - 0.08, 0.003, 0, fh / 2, fd / 2 + 0.004, artMat, false);
      fGroup.position.set(spec.x, 0.056, 0.005);
      fGroup.rotation.x = -0.06;
      grp.add(fGroup);
    }

  // -------------------------------------------------------------------------
  // 28. ACOUSTIC PANEL (Dark Felt + Walnut/Oak Wood Slats + 2700K Edge LEDs)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('acoustic-panel')) {
    const feltMat = createFabricMaterial('#222428', { pile: true, roughness: 0.96, sheen: 0.18 });
    const slatMat = createWoodFurnitureMaterial(color || '#5e3e27', { repeat: [1, 3], roughness: 0.46 });
    const edgeLedMat = createWarmLedMaterial(ctx, 'led-subtle', 0xffefd4, 0xffad52);

    addBox(grp, w, h, 0.012, 0, h / 2, -0.006, feltMat);
    const slatW = 0.028;
    const step = 0.048;
    const count = Math.floor(w / step);
    const startX = -((count - 1) * step) / 2;
    for (let i = 0; i < count; i++) {
      addRoundedBox(grp, slatW, h, 0.014, startX + i * step, h / 2, 0.007, slatMat, 0.002, 2);
    }

    // Subtle vertical 2700K warm edge LED strips along both side edges of the acoustic panel
    const ledH = Math.max(0.2, h - 0.04);
    const beamTex = createBeamConeTexture(ctx);
    const edgeHaloMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: 0xffaa4e,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    registerEmissive(ctx, edgeHaloMat, 'halo', 0.36);

    [-1, 1].forEach((side) => {
      const ex = side * (w / 2 + 0.004);
      addBox(grp, 0.006, ledH, 0.008, ex, h / 2, -0.002, matteBlackSteel, false);
      addBox(grp, 0.005, ledH - 0.01, 0.006, ex + side * 0.002, h / 2, -0.001, edgeLedMat, false);
      // Soft side wall-graze halo fading outward from vertical LED edge
      const graze = new THREE.Mesh(new THREE.PlaneGeometry(ledH, 0.14), edgeHaloMat);
      graze.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      graze.position.set(ex + side * 0.072, h / 2, -0.009);
      grp.add(graze);
    });

  // -------------------------------------------------------------------------
  // 28a. HALLWAY SHELF — Floating Oak Entry Ming Tang Console Ledge + Valet Styling
  // -------------------------------------------------------------------------
  } else if (idLower.includes('hallway-shelf')) {
    const shelfH = 0.045;
    const oakMat = createWoodFurnitureMaterial(color || '#c8a882', { repeat: [1.8, 1.0], roughness: 0.44 });
    const brassMat = createBrushedMetalMaterial('#c9a45c', { metalness: 0.88, roughness: 0.24, envMapIntensity: 1.25 });

    // Thick beveled warm natural oak floating console plank (y = 0..0.045)
    addRoundedBox(grp, w, shelfH, d, 0, shelfH / 2, 0, oakMat, 0.005, 3);
    // Subtle recessed matte-black lower wall mounting rail
    addRoundedBox(grp, Math.max(0.12, w - 0.08), 0.016, 0.018, 0, -0.008, -d / 2 + 0.012, matteBlackSteel, 0.002, 2, false);

    // 1. Left: Shallow brushed-brass valet key dish (LatheGeometry, Ø 13 cm) + sculptural keys
    const dishR = Math.min(0.065, Math.max(0.042, d * 0.38));
    const dishX = -Math.min(w * 0.30, Math.max(0.14, w / 2 - dishR - 0.04));
    const dishPts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(dishR * 0.56, 0),
      new THREE.Vector2(dishR * 0.78, 0.005),
      new THREE.Vector2(dishR, 0.016),
      new THREE.Vector2(dishR - 0.002, 0.019),
      new THREE.Vector2(dishR - 0.005, 0.017),
      new THREE.Vector2(dishR * 0.72, 0.007),
      new THREE.Vector2(0.001, 0.005),
    ];
    const dishMesh = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 32), brassMat);
    dishMesh.position.set(dishX, shelfH, 0.008);
    dishMesh.castShadow = true;
    dishMesh.receiveShadow = true;
    grp.add(dishMesh);

    // Subtle house keys resting casually inside the brass valet dish
    const keyGrp = new THREE.Group();
    keyGrp.position.set(dishX + 0.004, shelfH + 0.007, 0.010);
    keyGrp.rotation.y = 0.42;
    const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0014, 8, 18), brushedSteelMat);
    keyRing.rotation.x = Math.PI / 2;
    keyGrp.add(keyRing);
    [
      { rotY: 0.25, mat: matteBlackSteel },
      { rotY: -0.35, mat: brassMat },
    ].forEach((k) => {
      const blade = new THREE.Group();
      blade.rotation.y = k.rotY;
      addBox(blade, 0.032, 0.0025, 0.006, 0.022, 0, 0, k.mat, false);
      keyGrp.add(blade);
    });
    grp.add(keyGrp);

    // 2. Right: Sculpted matte-cream ceramic reed diffuser vase + thin natural wooden reeds
    const diffuserX = Math.min(w * 0.30, Math.max(0.14, w / 2 - 0.075));
    const creamCeramicMat = createPlasterMaterial('#ede5d8', {
      textured: true,
      repeat: [2, 2],
      roughness: 0.80,
      metalness: 0.02,
    });
    const diffuserVase = new THREE.Mesh(createVaseGeometry(0.028, 0.042, 0.015, 0.115, 24), creamCeramicMat);
    diffuserVase.position.set(diffuserX, shelfH, -0.006);
    diffuserVase.castShadow = true;
    diffuserVase.receiveShadow = true;
    grp.add(diffuserVase);

    const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.0155, 0.0022, 8, 20), brassMat);
    neckCollar.rotation.x = Math.PI / 2;
    neckCollar.position.set(diffuserX, shelfH + 0.112, -0.006);
    grp.add(neckCollar);

    const reedMat = createWoodFurnitureMaterial('#b89468', { roughness: 0.65 });
    const reedGeo = new THREE.CylinderGeometry(0.0013, 0.0015, 0.21, 6);
    const reedAngles = [
      [0.18, 0.10],
      [-0.16, 0.14],
      [0.10, -0.19],
      [-0.20, -0.11],
      [0.04, 0.21],
      [-0.08, -0.16],
    ];
    reedAngles.forEach(([rx, rz]) => {
      const reed = new THREE.Mesh(reedGeo, reedMat);
      reed.position.set(diffuserX, shelfH + 0.145, -0.006);
      reed.rotation.set(rx, 0, rz);
      reed.castShadow = true;
      grp.add(reed);
    });

    // 3. Center: Small leaning linen-bound pocket notebook resting near rear wall edge
    const nbCoverMat = createFabricMaterial('#9ba492', { repeat: [2, 2], roughness: 0.90, sheen: 0.35 });
    const nbPageMat = new THREE.MeshStandardMaterial({ color: 0xf2eadc, roughness: 0.88 });
    const nbH = 0.155;
    const nbW = 0.112;
    const nbD = 0.016;
    const nbZ = -d / 2 + Math.min(0.036, d * 0.24);
    const nbGrp = addHardcoverBook(grp, nbW, nbH, nbD, -0.01, shelfH + nbH * 0.49, nbZ, nbCoverMat, nbPageMat, -0.20, 0.08, 0);
    // Subtle deep-navy elastic closure band echoing the apartment accent palette
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x1e3148, roughness: 0.78 });
    addBox(nbGrp, 0.006, nbH + 0.002, nbD + 0.002, nbW * 0.30, 0, 0, bandMat, false);

  // -------------------------------------------------------------------------
  // 28b. HALLWAY COAT RACK — Beveled Oak Rail + 5 Turned Brass Pegs + Top Mail Ledge
  // -------------------------------------------------------------------------
  } else if (idLower.includes('coatrack') || idLower.includes('coat-rack')) {
    const railH = 0.085;
    const railT = 0.022;
    const revealT = 0.005;
    const ledgeD = Math.max(0.11, d * 0.92);
    const ledgeT = 0.018;
    // Anchor rear wall-mount reveal cleanly behind local z=0 (~16 mm wall standoff)
    // so wall-anchored items (e.g. 2 cm off wall face) sit flush with zero wall clipping
    const backZ = -0.016;

    const oakMat = createWoodFurnitureMaterial(color || '#c8a882', { repeat: [1.8, 0.7], roughness: 0.44 });
    const brassMat = createBrushedMetalMaterial('#c9a45c', { metalness: 0.88, roughness: 0.24, envMapIntensity: 1.25 });

    // Recessed matte-black architectural shadow reveal backing
    addBox(grp, Math.max(0.12, w - 0.014), railH - 0.010, revealT, 0, railH / 2, backZ + revealT / 2, matteBlackSteel, false);

    // Clean beveled oak wall-mount rail (w x 0.085 x 0.022 m)
    const railZ = backZ + revealT + railT / 2;
    addRoundedBox(grp, w, railH, railT, 0, railH / 2, railZ, oakMat, 0.004, 3);

    // Compact slim top mail/hat ledge (d = 0.11 m) along top edge
    addRoundedBox(grp, w, ledgeT, ledgeD, 0, railH + ledgeT / 2, backZ + 0.002 + ledgeD / 2, oakMat, 0.003, 2);

    // 5 evenly spaced turned brushed-brass coat pegs projecting cleanly forward (+Z) with rounded tip knobs
    const pegPts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.0125, 0),
      new THREE.Vector2(0.0125, 0.004),
      new THREE.Vector2(0.0070, 0.007),
      new THREE.Vector2(0.0058, 0.044),
      new THREE.Vector2(0.0095, 0.050),
      new THREE.Vector2(0.0125, 0.056),
      new THREE.Vector2(0.0112, 0.063),
      new THREE.Vector2(0.0065, 0.067),
      new THREE.Vector2(0.001, 0.068),
    ];
    const pegGeo = new THREE.LatheGeometry(pegPts, 20);
    const pegCount = 5;
    const pegSpan = Math.max(0.20, w - 0.14);
    const pegFrontZ = backZ + revealT + railT - 0.001;
    for (let i = 0; i < pegCount; i++) {
      const px = -pegSpan / 2 + (i / (pegCount - 1)) * pegSpan;
      const peg = new THREE.Mesh(pegGeo, brassMat);
      peg.rotation.x = Math.PI / 2 - 0.07; // slight upward angle for coats & bags
      peg.position.set(px, railH * 0.50, pegFrontZ);
      peg.castShadow = true;
      peg.receiveShadow = true;
      grp.add(peg);
    }

  // -------------------------------------------------------------------------
  // 28c. KITCHEN STYLING — Wood Element Bridge (Walnut Board + Utensil Crock + Fresh Herbs)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('kitchen-styling')) {
    const walnutBoardMat = createButcherBlockMaterial('#5e3e27', { repeat: [1.0, 0.8], roughness: 0.38 });
    const stonewareBlackMat = createPlasterMaterial('#1f2227', {
      textured: true,
      repeat: [2, 2],
      roughness: 0.78,
      metalness: 0.05,
    });
    const beechMat = createWoodFurnitureMaterial('#d4b58c', { roughness: 0.50 });
    const oakUtensilMat = createWoodFurnitureMaterial('#b88f60', { roughness: 0.48 });
    const ashUtensilMat = createWoodFurnitureMaterial('#c8a477', { roughness: 0.48 });

    // 1. Oiled Walnut Chopping Board (34 x 24 x 2.2 cm) with pill finger cutout, leaning gently against back tile (+Z)
    const boardGeo = createChoppingBoardGeometry(0.34, 0.24, 0.022);
    const boardMesh = new THREE.Mesh(boardGeo, walnutBoardMat);
    boardMesh.position.set(0.015, 0.001, 0.105);
    boardMesh.rotation.set(0.14, -0.05, 0);
    boardMesh.castShadow = true;
    boardMesh.receiveShadow = true;
    grp.add(boardMesh);

    // 2. Matte-Black Stoneware Utensil Crock (Ø 11 cm x 16 cm) + 3 natural beech/oak wooden utensils
    const crockGrp = new THREE.Group();
    crockGrp.position.set(-0.14, 0, 0.032);
    const crockPts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.048, 0),
      new THREE.Vector2(0.052, 0.010),
      new THREE.Vector2(0.056, 0.075),
      new THREE.Vector2(0.055, 0.148),
      new THREE.Vector2(0.054, 0.159),
      new THREE.Vector2(0.050, 0.160),
      new THREE.Vector2(0.047, 0.155),
      new THREE.Vector2(0.046, 0.024),
      new THREE.Vector2(0.001, 0.022),
    ];
    const crockMesh = new THREE.Mesh(new THREE.LatheGeometry(crockPts, 28), stonewareBlackMat);
    crockMesh.castShadow = true;
    crockMesh.receiveShadow = true;
    crockGrp.add(crockMesh);

    // Utensil A: Natural beech wooden mixing spoon
    const spoonGrp = new THREE.Group();
    spoonGrp.position.set(-0.012, 0.045, 0.008);
    spoonGrp.rotation.set(0.09, 0.22, 0.16);
    const spoonStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0056, 0.20, 10), beechMat);
    spoonStem.position.y = 0.10;
    spoonStem.castShadow = true;
    spoonGrp.add(spoonStem);
    const spoonHead = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 12), beechMat);
    spoonHead.scale.set(0.88, 1.32, 0.28);
    spoonHead.position.y = 0.215;
    spoonHead.castShadow = true;
    spoonGrp.add(spoonHead);
    crockGrp.add(spoonGrp);

    // Utensil B: Oiled oak flat wooden spatula / turner
    const spatGrp = new THREE.Group();
    spatGrp.position.set(0.014, 0.045, -0.006);
    spatGrp.rotation.set(-0.07, -0.35, -0.17);
    addRoundedBox(spatGrp, 0.012, 0.19, 0.006, 0, 0.095, 0, oakUtensilMat, 0.002, 2);
    addRoundedBox(spatGrp, 0.044, 0.076, 0.005, 0, 0.215, 0, oakUtensilMat, 0.002, 2);
    // Subtle dark slot accent lines on turner paddle
    [-0.009, 0.009].forEach((sx) => {
      addBox(spatGrp, 0.004, 0.036, 0.006, sx, 0.216, 0, darkMat, false);
    });
    crockGrp.add(spatGrp);

    // Utensil C: Warm ash angled risotto paddle
    const paddleGrp = new THREE.Group();
    paddleGrp.position.set(0.002, 0.045, -0.014);
    paddleGrp.rotation.set(-0.15, 0.48, 0.06);
    const padStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0052, 0.185, 10), ashUtensilMat);
    padStem.position.y = 0.092;
    padStem.castShadow = true;
    paddleGrp.add(padStem);
    addRoundedBox(paddleGrp, 0.034, 0.064, 0.0055, 0, 0.20, 0, ashUtensilMat, 0.002, 2);
    crockGrp.add(paddleGrp);

    grp.add(crockGrp);

    // 3. Fresh ceramic potted culinary herb right beside the walnut board (Wood bridge between Water & Fire)
    addMiniPottedPlant(grp, 0.15, 0, -0.02, 0.85, false);

  // -------------------------------------------------------------------------
  // 28d. BATH MAT / DUCKBOARD — Oiled Teak Slatted Spa Duckboard Mat
  // -------------------------------------------------------------------------
  } else if (idLower.includes('bath-mat') || idLower.includes('duckboard')) {
    const slatsAlongX = w >= d;
    const longDim = Math.max(w, d);
    const shortDim = Math.min(w, d);

    const battenH = 0.010;
    const slatH = 0.014;
    const slatCount = 8;
    const gap = 0.010; // 10 mm drainage gaps between slats
    const slatW = Math.max(0.016, (shortDim - gap * (slatCount - 1)) / slatCount);

    const rubberBattenMat = new THREE.MeshStandardMaterial({
      color: 0x1c1e22,
      roughness: 0.88,
      metalness: 0.04,
    });
    const teakMat = createWoodFurnitureMaterial(color || '#9a6840', {
      repeat: [1.5, 0.5],
      rotate90: !slatsAlongX,
      roughness: 0.42,
    });

    // 3 dark non-slip rubberized lower runner battens (h = 0.010 m)
    const battenSpan = Math.max(0.10, shortDim - 0.036);
    const battenThick = 0.030;
    [-longDim * 0.37, 0, longDim * 0.37].forEach((offset) => {
      if (slatsAlongX) {
        addRoundedBox(grp, battenThick, battenH, battenSpan, offset, battenH / 2, 0, rubberBattenMat, 0.002, 2, false);
      } else {
        addRoundedBox(grp, battenSpan, battenH, battenThick, 0, battenH / 2, offset, rubberBattenMat, 0.002, 2, false);
      }
    });

    // 8 evenly spaced beveled oiled warm-teak wood slats (h = 0.014 m, 10 mm drainage gaps)
    const slatY = battenH + slatH / 2;
    const startPos = -shortDim / 2 + slatW / 2;
    for (let i = 0; i < slatCount; i++) {
      const pos = startPos + i * (slatW + gap);
      if (slatsAlongX) {
        addRoundedBox(grp, longDim, slatH, slatW, 0, slatY, pos, teakMat, 0.003, 2);
      } else {
        addRoundedBox(grp, slatW, slatH, longDim, pos, slatY, 0, teakMat, 0.003, 2);
      }
    }

  // -------------------------------------------------------------------------
  // 29. WALL SHELF
  // -------------------------------------------------------------------------
  } else if (idLower.includes('wall-shelf')) {
    const oakMat = createWoodFurnitureMaterial('#c5a47e', { repeat: [2, 1], roughness: 0.48 });
    addRoundedBox(grp, w, 0.038, d, 0, 0.019, 0, oakMat, 0.004, 2);
    const vaseMat1 = createPlasterMaterial('#dfd4c4', { textured: true });
    const vaseMat2 = createPlasterMaterial('#ad694b', { textured: true });
    const v1 = new THREE.Mesh(createVaseGeometry(0.036, 0.052, 0.022, 0.16, 20), vaseMat1);
    v1.position.set(-w * 0.25, 0.038, 0);
    v1.castShadow = true;
    grp.add(v1);
    const v2 = new THREE.Mesh(createVaseGeometry(0.028, 0.042, 0.018, 0.11, 18), vaseMat2);
    v2.position.set(-w * 0.12, 0.038, 0.02);
    v2.castShadow = true;
    grp.add(v2);
    addMiniPottedPlant(grp, w * 0.28, 0.038, 0.01, 0.95, true);

  // -------------------------------------------------------------------------
  // 29b. ARCHITECTURAL CEILING DRUM LIGHT (ceiling-lounge / ceiling-office / ceiling-bedroom)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('ceiling-')) {
    const brassMat = createBrushedMetalMaterial('#c9a45c', { metalness: 0.86, roughness: 0.25 });
    const r = Math.min(w, d) * 0.5;
    const canopyH = 0.022;
    const drumH = Math.max(0.09, Math.min(0.16, h - canopyH - 0.014));
    const drumCenterY = drumH * 0.5 + 0.006;

    // Brushed-brass ceiling canopy plate mounted cleanly flush to ceiling (y = h)
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.46, r * 0.50, canopyH, 28), brassMat);
    canopy.position.set(0, h - canopyH / 2, 0);
    grp.add(canopy);

    // Subtle brass stem collar connecting ceiling canopy to drum shade
    const stemH = Math.max(0.014, h - canopyH - (drumH + 0.006));
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, stemH + 0.015, 16), brassMat);
    stem.position.set(0, h - canopyH - stemH / 2, 0);
    grp.add(stem);

    // Warm woven-linen outer drum cylinder
    const shadeMat = createFabricMaterial(color || '#f3e6d0', {
      repeat: [4, 1.4],
      sheen: 0.45,
      side: THREE.DoubleSide,
    });
    shadeMat.side = THREE.DoubleSide;
    shadeMat.emissive = new THREE.Color(0xffb662);
    shadeMat.emissiveIntensity = 0.14;
    registerEmissive(ctx, shadeMat, 'shade');

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, drumH, 36, 1, true), shadeMat);
    drum.position.set(0, drumCenterY, 0);
    drum.castShadow = true;
    grp.add(drum);

    // Subtle brushed-brass upper & lower perimeter trim rings
    const ringGeo = new THREE.TorusGeometry(r, 0.0045, 10, 36);
    [drumCenterY + drumH / 2, drumCenterY - drumH / 2].forEach((ry) => {
      const ring = new THREE.Mesh(ringGeo, brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, ry, 0);
      grp.add(ring);
    });

    // Frosted translucent warm-2700K bottom diffuser disk
    const diffuserMat = createWarmLedMaterial(ctx, 'led', 0xfff3de, 0xffba66);
    const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.005, r - 0.005, 0.008, 36), diffuserMat);
    diffuser.position.set(0, 0.010, 0);
    grp.add(diffuser);

    // Subtle upper warm ceiling glow halo disk
    const ceilGlowTex = createRadialGlowTexture(ctx);
    const ceilHaloMat = new THREE.MeshBasicMaterial({
      map: ceilGlowTex,
      color: 0xffb35c,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    registerEmissive(ctx, ceilHaloMat, 'halo', 0.48);
    const ceilHalo = new THREE.Mesh(new THREE.PlaneGeometry(r * 3.4, r * 3.4), ceilHaloMat);
    ceilHalo.rotation.x = Math.PI / 2;
    ceilHalo.position.set(0, h - 0.004, 0);
    grp.add(ceilHalo);

    const lampRole = ['bedroom', 'lounge', 'office'].find((room) => idLower.includes(room)) || 'hall';
    addMoodLight(grp, ctx, lampRole, 0, -0.06, 0, 6.2);

  // -------------------------------------------------------------------------
  // 29c. LINEAR ISLAND LED PENDANT BAR (pendant-island-bar / linear-pendant)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('pendant-island-bar') || idLower.includes('linear-pendant')) {
    const barMetal = createBrushedMetalMaterial(color || '#1f2226', { metalness: 0.50, roughness: 0.38 });
    const brassMat = createBrushedMetalMaterial('#c9a45c', { metalness: 0.86, roughness: 0.25 });
    const barLedMat = createWarmLedMaterial(ctx, 'led', 0xfff3dd, 0xffb660);

    const barW = Math.max(0.85, w);
    const barH = 0.042;
    const barD = Math.min(0.056, Math.max(0.038, d * 0.52));
    const cableX = barW * 0.34;

    // Matte-black ceiling canopy bar flush at y = h
    const canopyW = barW * 0.78;
    const canopyH = 0.026;
    addRoundedBox(grp, canopyW, canopyH, 0.064, 0, h - canopyH / 2, 0, barMetal, 0.004, 2);

    // 2 ultra-slim matte-black vertical suspension cables + brushed-brass cable grips
    const cableLen = Math.max(0.10, h - canopyH - barH);
    const cableGeo = new THREE.CylinderGeometry(0.0022, 0.0022, cableLen, 8);
    const bushingGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.018, 12);
    [-cableX, cableX].forEach((cx) => {
      const cable = new THREE.Mesh(cableGeo, barMetal);
      cable.position.set(cx, barH + cableLen / 2, 0);
      grp.add(cable);

      const topBush = new THREE.Mesh(bushingGeo, brassMat);
      topBush.position.set(cx, h - canopyH - 0.006, 0);
      grp.add(topBush);

      const botBush = new THREE.Mesh(bushingGeo, brassMat);
      botBush.position.set(cx, barH + 0.008, 0);
      grp.add(botBush);
    });

    // Sleek matte-black extruded linear bar at y = 0..barH with brushed-brass endcaps & trim
    addRoundedBox(grp, barW - 0.024, barH, barD, 0, barH / 2, 0, barMetal, 0.005, 2);
    [-barW / 2 + 0.008, barW / 2 - 0.008].forEach((ex) => {
      addRoundedBox(grp, 0.016, barH + 0.002, barD + 0.002, ex, barH / 2, 0, brassMat, 0.004, 2);
    });
    // Slim brushed-brass side reveal accent lines
    [-barD / 2 - 0.001, barD / 2 + 0.001].forEach((sz) => {
      addBox(grp, barW - 0.036, 0.005, 0.002, 0, barH * 0.56, sz, brassMat, false);
    });

    // Continuous frosted 2700K downward LED diffuser bar + subtle upward cove diffuser
    addBox(grp, barW - 0.040, 0.006, barD * 0.68, 0, 0.002, 0, barLedMat, false);
    addBox(grp, barW - 0.080, 0.004, barD * 0.36, 0, barH + 0.001, 0, barLedMat, false);

    // 1 soft warm 2700K PointLight beneath linear bar illuminating floating grey-oak island (role 'island')
    const islandLight = new THREE.PointLight(0xffb35c, 0.12, 5.0, 1.65);
    islandLight.position.set(0, -0.05, 0);
    grp.add(islandLight);

    ctx?.practicalLights?.push({
      type: 'island',
      role: 'island',
      light: islandLight,
      stripMat: barLedMat,
    });

  // -------------------------------------------------------------------------
  // 29d. TV REAR 2700K BIAS LED FRAME (tv-led-strip / bias-led)
  //      Centered vertically around local y = 0 so it aligns cleanly with TV center!
  // -------------------------------------------------------------------------
  } else if (idLower.includes('tv-led-strip') || idLower.includes('bias-led')) {
    const tvLedMat = createWarmLedMaterial(ctx, 'led', 0xfff0d4, 0xffad52);
    const frameW = Math.max(0.24, w);
    const frameH = Math.max(0.20, h);
    const stripThick = 0.014;
    const stripZ = 0.002;

    // 4-sided warm 2700K perimeter LED diffuser bars on slim dark aluminum backing
    addBox(grp, frameW, stripThick, 0.007, 0, frameH / 2 - stripThick / 2, stripZ, tvLedMat, false);
    addBox(grp, frameW, stripThick, 0.007, 0, -frameH / 2 + stripThick / 2, stripZ, tvLedMat, false);
    addBox(grp, stripThick, frameH - stripThick * 2, 0.007, -frameW / 2 + stripThick / 2, 0, stripZ, tvLedMat, false);
    addBox(grp, stripThick, frameH - stripThick * 2, 0.007, frameW / 2 - stripThick / 2, 0, stripZ, tvLedMat, false);

    // Soft warm golden radial halo plane washing across greige TV wall behind 55" OLED TV
    const glowTex = createRadialGlowTexture(ctx);
    const haloMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xffa446,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    registerEmissive(ctx, haloMat, 'halo', 0.62);
    const haloPlane = new THREE.Mesh(new THREE.PlaneGeometry(frameW * 1.52, frameH * 1.68), haloMat);
    haloPlane.position.set(0, 0, -0.007);
    grp.add(haloPlane);

    // 1 subtle warm 2700K PointLight washing warm golden bias glow onto greige TV wall (role 'tv-bias')
    const tvBiasLight = new THREE.PointLight(0xffa94d, 0.05, 3.8, 1.8);
    tvBiasLight.position.set(0, 0, 0.14);
    grp.add(tvBiasLight);

    ctx?.practicalLights?.push({
      type: 'tv-bias',
      role: 'tv-bias',
      light: tvBiasLight,
      stripMat: tvLedMat,
    });

  // -------------------------------------------------------------------------
  // 29e. ARCHITECTURAL FLOOR PLANT UPLIGHT (plant-uplight / uplight)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('plant-uplight') || idLower.includes('uplight')) {
    const bodyMetal = createBrushedMetalMaterial(color || '#1e2024', { metalness: 0.52, roughness: 0.40 });
    const brassMat = createBrushedMetalMaterial('#c9a45c', { metalness: 0.86, roughness: 0.25 });

    // Weighted circular matte-black floor base + subtle brass trim ring
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.016, 22), bodyMetal);
    base.position.set(0, 0.008, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0025, 8, 24), brassMat);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.set(0, 0.016, 0);
    grp.add(baseRing);

    // Aimed spotlight head pivot gently angled toward (+X, +Y, +Z) into indoor olive tree canopy
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.038, 0);
    headPivot.rotation.y = Math.PI * 0.25;

    // Twin vertical yoke ears + brass thumbscrews
    [-0.046, 0.046].forEach((yx) => {
      addRoundedBox(headPivot, 0.008, 0.052, 0.018, yx, 0.004, 0, bodyMetal, 0.002, 2);
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.010, 12), brassMat);
      screw.rotation.z = Math.PI / 2;
      screw.position.set(yx + Math.sign(yx) * 0.007, 0.018, 0);
      headPivot.add(screw);
    });

    // Angled cylindrical spotlight barrel (Ø 9 cm x 14 cm)
    const barrelGrp = new THREE.Group();
    barrelGrp.position.set(0, 0.022, 0);
    barrelGrp.rotation.x = 0.30; // tilts upward toward +Z (combined with rotY=45° -> aims toward olive tree!)

    const barrelH = Math.min(0.145, Math.max(0.11, h - 0.035));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.042, barrelH, 24), bodyMetal);
    barrel.position.set(0, barrelH * 0.42, 0);
    barrel.castShadow = true;
    barrelGrp.add(barrel);

    // Brushed-brass upper bezel lip framing recessed GU10 lens
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.004, 10, 24), brassMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(0, barrelH * 0.92, 0);
    barrelGrp.add(bezel);

    // Glowing recessed 2700K GU10 LED lens disk
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: new THREE.Color(0xffbd68),
      emissiveIntensity: 0.22,
      roughness: 0.15,
    });
    registerEmissive(ctx, lensMat, 'bulb');
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.037, 20), lensMat);
    lens.rotation.x = -Math.PI / 2;
    lens.position.set(0, barrelH * 0.89, 0);
    barrelGrp.add(lens);

    // Subtle translucent warm 2700K upward light cone washing olive tree canopy
    const beamTex = createBeamConeTexture(ctx);
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: 0xffb35c,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    registerEmissive(ctx, beamMat, 'halo', 0.42);
    const beamCone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.038, 0.72, 22, 1, true), beamMat);
    beamCone.position.set(0, barrelH * 0.90 + 0.36, 0);
    barrelGrp.add(beamCone);

    headPivot.add(barrelGrp);
    grp.add(headPivot);

  // -------------------------------------------------------------------------
  // 30. PENDANT LAMP (Classic Drum Pendant)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('pendant-lamp') || idLower.includes('pendant-island')) {
    const shadeMat = createFabricMaterial('#f2e6d5', { repeat: [3, 2], sheen: 0.5, side: THREE.DoubleSide });
    shadeMat.side = THREE.DoubleSide;
    shadeMat.emissive = new THREE.Color(0xffb866);
    shadeMat.emissiveIntensity = 0.14;
    registerEmissive(ctx, shadeMat, 'shade');

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: new THREE.Color(0xffbe6a),
      emissiveIntensity: 0.22,
      roughness: 0.2,
    });
    registerEmissive(ctx, bulbMat, 'bulb');

    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 18), matteBlackSteel);
    mount.position.set(0, h - 0.0125, 0);
    grp.add(mount);
    const cordLen = Math.max(0.1, h - 0.22);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, cordLen, 8), matteBlackSteel);
    cord.position.set(0, 0.22 + cordLen / 2, 0);
    grp.add(cord);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.22, 0.22, 28, 1, true), shadeMat);
    shade.position.set(0, 0.11, 0);
    shade.castShadow = true;
    grp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), bulbMat);
    bulb.position.set(0, 0.11, 0);
    grp.add(bulb);

    const activeLights = ctx?.practicalLights?.length || 0;
    if (activeLights < 12) {
      const pendLight = new THREE.PointLight(0xffb45c, 0.12, 4.2, 1.7);
      pendLight.position.set(0, 0.06, 0);
      grp.add(pendLight);
      ctx?.practicalLights?.push({
        type: 'pendant',
        role: 'pendant',
        light: pendLight,
        shadeMat,
        bulbMat,
      });
    }

  // -------------------------------------------------------------------------
  // 31. TABLE LAMP / BEDSIDE LAMP / KALLAX LAMP (Upgraded 2700K Warm Linen + Brass Collar)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('table-lamp') || idLower.includes('kallax-lamp') || idLower.includes('bedside-lamp')) {
    const baseMat = createPlasterMaterial(color || '#d6c7b4', { textured: true });
    const brassMat = createBrushedMetalMaterial('#c9a45c', { metalness: 0.86, roughness: 0.26 });
    const shadeMat = createFabricMaterial('#f5ebda', { repeat: [3, 2], sheen: 0.52, side: THREE.DoubleSide });
    shadeMat.side = THREE.DoubleSide;
    shadeMat.emissive = new THREE.Color(0xffb866);
    shadeMat.emissiveIntensity = 0.14;
    registerEmissive(ctx, shadeMat, 'shade');

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff4dd,
      emissive: new THREE.Color(0xffc06c),
      emissiveIntensity: 0.22,
      roughness: 0.18,
    });
    registerEmissive(ctx, bulbMat, 'bulb');

    const scaleR = Math.min(w, d) / 0.24;
    const baseH = h * 0.49;
    const shadeH = h * 0.46;
    const shadeTopR = Math.min(w, d) * 0.36;
    const shadeBotR = Math.min(w, d) * 0.49;
    const shadeCenterY = h - shadeH / 2 - 0.008;

    // Sculpted textured ceramic vase base
    const base = new THREE.Mesh(
      createVaseGeometry(0.048 * scaleR, 0.072 * scaleR, 0.022 * scaleR, baseH, 24),
      baseMat
    );
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    // Subtle brushed-brass neck collar + stem + bulb socket
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.020 * scaleR, 0.024 * scaleR, 0.022, 18), brassMat);
    collar.position.set(0, baseH + 0.008, 0);
    grp.add(collar);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, shadeH * 0.55, 10), brassMat);
    stem.position.set(0, baseH + shadeH * 0.25, 0);
    grp.add(stem);

    // Warm glowing 2700K bulb nestled inside the linen shade
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.024 * Math.max(0.82, scaleR), 14, 12), bulbMat);
    bulb.position.set(0, shadeCenterY - 0.005, 0);
    grp.add(bulb);

    // Warm woven-linen tapered drum shade + rolled brass top/bottom trim rings
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(shadeTopR, shadeBotR, shadeH, 28, 1, true), shadeMat);
    shade.position.set(0, shadeCenterY, 0);
    shade.castShadow = true;
    grp.add(shade);

    const topRing = new THREE.Mesh(new THREE.TorusGeometry(shadeTopR, 0.0028, 8, 28), brassMat);
    topRing.rotation.x = Math.PI / 2;
    topRing.position.set(0, shadeCenterY + shadeH / 2, 0);
    grp.add(topRing);

    const botRing = new THREE.Mesh(new THREE.TorusGeometry(shadeBotR, 0.0028, 8, 28), brassMat);
    botRing.rotation.x = Math.PI / 2;
    botRing.position.set(0, shadeCenterY - shadeH / 2, 0);
    grp.add(botRing);

    // Soft warm surface light-pool halo around base (emissive glow without spending a WebGL PointLight slot!)
    const poolTex = createRadialGlowTexture(ctx);
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      color: 0xffb35c,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    registerEmissive(ctx, poolMat, 'halo', 0.44);
    const poolDisk = new THREE.Mesh(new THREE.PlaneGeometry(shadeBotR * 4.2, shadeBotR * 4.2), poolMat);
    poolDisk.rotation.x = -Math.PI / 2;
    poolDisk.position.set(0, 0.004, 0);
    grp.add(poolDisk);

  // -------------------------------------------------------------------------
  // 32. MIRROR / SPIEGEL (SCULPTED ARCHED DRESSING MIRROR & BEVELED RECTANGULAR)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('mirror') || idLower.includes('spiegel')) {
    const totalD = Math.max(0.026, d);
    const frameMat = createWoodFurnitureMaterial(color || '#c8a882', { repeat: [1.4, 1.4], roughness: 0.44 });
    const brassBeadMat = createBrushedMetalMaterial('#c9a45c', {
      metalness: 0.88,
      roughness: 0.24,
      envMapIntensity: 1.25,
    });
    const backingMat = new THREE.MeshStandardMaterial({
      color: 0x26221f,
      roughness: 0.88,
      metalness: 0.04,
    });
    const mirrorTintTex = createMirrorReflectionTintTexture(ctx);
    const mirrorMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6edf4,
      map: mirrorTintTex,
      // The scene has no environment map, so a fully metallic mirror would render black
      metalness: 0.25,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.55,
    });

    const isTallArched = idLower.includes('arch');

    if (isTallArched) {
      // Sculpted Arched Full-Length Scandinavian Dressing Mirror
      const halfW = w / 2;
      const archCenterY = h - halfW;
      const frameBorder = Math.min(0.034, w * 0.068);
      const brassW = Math.min(0.0055, frameBorder * 0.22);

      const oakOpenHalfW = Math.max(0.04, halfW - frameBorder);
      const oakOpenBottomY = frameBorder;
      const mirrorOpenHalfW = Math.max(0.03, oakOpenHalfW - brassW);
      const mirrorOpenBottomY = oakOpenBottomY + brassW;

      // 1. Sculpted beveled arched outer oak frame
      const outerFrameGeo = createBeveledArchFrameGeometry(
        halfW,
        0,
        oakOpenHalfW,
        oakOpenBottomY,
        archCenterY,
        totalD,
        Math.min(0.0045, frameBorder * 0.16),
        Math.min(0.0045, totalD * 0.16),
        3,
        48
      );
      const outerFrameMesh = new THREE.Mesh(outerFrameGeo, frameMat);
      outerFrameMesh.castShadow = true;
      outerFrameMesh.receiveShadow = true;
      grp.add(outerFrameMesh);

      // 2. Subtle inner brushed-brass bead accent trim nestled cleanly inside the oak arch
      const brassTotalD = totalD * 0.18;
      const brassGeo = createBeveledArchFrameGeometry(
        oakOpenHalfW + 0.0025,
        oakOpenBottomY - 0.0025,
        mirrorOpenHalfW,
        mirrorOpenBottomY,
        archCenterY,
        brassTotalD,
        0.0012,
        Math.min(0.0013, brassTotalD * 0.26),
        2,
        48
      );
      const brassMesh = new THREE.Mesh(brassGeo, brassBeadMat);
      brassMesh.position.z = totalD * 0.22;
      brassMesh.castShadow = false;
      brassMesh.receiveShadow = true;
      grp.add(brassMesh);

      // 3. Recessed arched high-gloss reflective mirror plate
      const glassHalfW = mirrorOpenHalfW + 0.004;
      const glassBottomY = mirrorOpenBottomY - 0.004;
      const glassDepth = totalD * 0.20;
      const glassShape = createArchShape(glassHalfW, glassBottomY, archCenterY);
      const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
        depth: glassDepth,
        bevelEnabled: false,
        curveSegments: 48,
      });
      glassGeo.translate(0, 0, -glassDepth / 2);
      normalizePlanarUVs(glassGeo, -glassHalfW, glassHalfW, glassBottomY, archCenterY + glassHalfW);
      const mirrorMesh = new THREE.Mesh(glassGeo, mirrorMat);
      mirrorMesh.position.z = 0;
      mirrorMesh.castShadow = false;
      mirrorMesh.receiveShadow = true;
      grp.add(mirrorMesh);

      // 4. Solid dark arched backing board sealing the rear cleanly from any angle
      const backHalfW = oakOpenHalfW + 0.006;
      const backBottomY = oakOpenBottomY - 0.006;
      const backDepth = totalD * 0.28;
      const backShape = createArchShape(backHalfW, backBottomY, archCenterY);
      const backGeo = new THREE.ExtrudeGeometry(backShape, {
        depth: backDepth,
        bevelEnabled: false,
        curveSegments: 40,
      });
      backGeo.translate(0, 0, -backDepth / 2);
      const backMesh = new THREE.Mesh(backGeo, backingMat);
      backMesh.position.z = -totalD * 0.30;
      backMesh.castShadow = false;
      backMesh.receiveShadow = true;
      grp.add(backMesh);
    } else {
      // Beveled Rectangular Framed Mirror (h <= w * 1.4)
      const frameBorder = Math.min(0.032, Math.min(w, h) * 0.075);
      const brassW = Math.min(0.005, frameBorder * 0.20);
      const innerW = Math.max(0.06, w - frameBorder * 2);
      const innerH = Math.max(0.06, h - frameBorder * 2);

      // 1. Beveled rectangular outer oak frame
      const outerFrameGeo = createBeveledRectFrameGeometry(
        w,
        h,
        frameBorder,
        totalD,
        Math.min(0.004, frameBorder * 0.16),
        Math.min(0.004, totalD * 0.16),
        3
      );
      const outerFrameMesh = new THREE.Mesh(outerFrameGeo, frameMat);
      outerFrameMesh.castShadow = true;
      outerFrameMesh.receiveShadow = true;
      grp.add(outerFrameMesh);

      // 2. Subtle inner brushed-brass bead trim
      const brassTotalD = totalD * 0.18;
      const brassGeo = createBeveledRectFrameGeometry(
        innerW + 0.004,
        innerH + 0.004,
        brassW + 0.002,
        brassTotalD,
        0.0011,
        Math.min(0.0012, brassTotalD * 0.26),
        2
      );
      const brassMesh = new THREE.Mesh(brassGeo, brassBeadMat);
      brassMesh.position.set(0, frameBorder - 0.002, totalD * 0.22);
      brassMesh.castShadow = false;
      brassMesh.receiveShadow = true;
      grp.add(brassMesh);

      // 3. Recessed high-gloss reflective mirror plate
      const glassW = Math.max(0.04, innerW - brassW * 2 + 0.008);
      const glassH = Math.max(0.04, innerH - brassW * 2 + 0.008);
      addBox(grp, glassW, glassH, totalD * 0.20, 0, h / 2, 0, mirrorMat, false);

      // 4. Solid dark backing board
      addBox(grp, innerW + 0.008, innerH + 0.008, totalD * 0.28, 0, h / 2, -totalD * 0.30, backingMat, false);
    }

  // -------------------------------------------------------------------------
  // 33. FALLBACK GENERIC ITEM
  // -------------------------------------------------------------------------
  // -------------------------------------------------------------------------
  // LAB CORNER (v7) — pegboard, bench instruments, soldering gear. Front = local +Z.
  // -------------------------------------------------------------------------
  } else if (idLower.includes('pegboard')) {
    const holeCanvas = document.createElement('canvas');
    holeCanvas.width = 256;
    holeCanvas.height = 128;
    const hc = holeCanvas.getContext('2d');
    hc.fillStyle = color;
    hc.fillRect(0, 0, 256, 128);
    hc.fillStyle = '#4a4640';
    for (let gx = 8; gx < 256; gx += 16) {
      for (let gy = 8; gy < 128; gy += 16) {
        hc.fillRect(gx - 2, gy - 4, 4, 8);
      }
    }
    const holeTex = new THREE.CanvasTexture(holeCanvas);
    holeTex.colorSpace = THREE.SRGBColorSpace;
    holeTex.wrapS = holeTex.wrapT = THREE.RepeatWrapping;
    holeTex.repeat.set(w / 0.5, h / 0.25);
    const boardMat = new THREE.MeshStandardMaterial({ map: holeTex, roughness: 0.7, metalness: 0.02 });
    addRoundedBox(grp, w, h, 0.012, 0, h / 2, 0, boardMat, 0.003, 2);
    // Hanging tools: pliers, cutters, solder spool, probe leads
    const toolY = h * 0.62;
    [-0.42, -0.34, -0.26].forEach((tx, i) => {
      addBox(grp, 0.018, 0.17 - i * 0.02, 0.012, tx, toolY, 0.02, i === 1 ? darkMat : matteBlackSteel, false);
    });
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 20), chromeMat);
    spool.rotation.x = Math.PI / 2;
    spool.position.set(-0.08, toolY, 0.035);
    grp.add(spool);
    const leadMat = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 });
    const leadMat2 = new THREE.MeshStandardMaterial({ color: 0x1f1f1f, roughness: 0.6 });
    addBox(grp, 0.01, 0.30, 0.01, 0.12, toolY - 0.05, 0.02, leadMat, false);
    addBox(grp, 0.01, 0.30, 0.01, 0.15, toolY - 0.05, 0.02, leadMat2, false);
    addRoundedBox(grp, 0.22, 0.09, 0.08, 0.36, h * 0.28, 0.045, darkMat, 0.006, 2);
  } else if (idLower.includes('oscilloscope')) {
    addRoundedBox(grp, w, h, d, 0, h / 2, 0, mainMat, 0.01, 2);
    const scopeScreen = new THREE.MeshStandardMaterial({
      color: 0x0b1a24,
      emissive: new THREE.Color('#1f6f8b'),
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });
    addBox(grp, w * 0.55, h * 0.7, 0.004, -w * 0.18, h * 0.52, d / 2 + 0.002, scopeScreen, false);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 14), darkMat);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(w * 0.2 + c * 0.032, h * 0.28 + r * 0.04, d / 2 + 0.006);
        grp.add(knob);
      }
    }
  } else if (idLower.includes('bench-psu')) {
    addRoundedBox(grp, w, h, d, 0, h / 2, 0, mainMat, 0.008, 2);
    const segMat = new THREE.MeshStandardMaterial({
      color: 0x1a0d05,
      emissive: new THREE.Color('#ff7a1a'),
      emissiveIntensity: 0.7,
    });
    addBox(grp, w * 0.7, 0.022, 0.004, 0, h * 0.78, d / 2 + 0.002, segMat, false);
    addBox(grp, w * 0.7, 0.022, 0.004, 0, h * 0.62, d / 2 + 0.002, segMat, false);
    [-0.03, 0.03].forEach((kx) => {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.016, 16), darkMat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(kx, h * 0.38, d / 2 + 0.008);
      grp.add(knob);
    });
    const jackRed = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.5 });
    [[-0.035, jackRed], [0.035, darkMat]].forEach(([jx, m]) => {
      const jack = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 12), m);
      jack.rotation.x = Math.PI / 2;
      jack.position.set(jx, h * 0.15, d / 2 + 0.006);
      grp.add(jack);
    });
  } else if (idLower.includes('soldering-station')) {
    addRoundedBox(grp, w * 0.6, h * 0.8, d, -w * 0.2, h * 0.4, 0, mainMat, 0.008, 2);
    const tempMat = new THREE.MeshStandardMaterial({
      color: 0x05100a,
      emissive: new THREE.Color('#2ecc71'),
      emissiveIntensity: 0.6,
    });
    addBox(grp, w * 0.4, 0.02, 0.004, -w * 0.2, h * 0.55, d / 2 + 0.002, tempMat, false);
    // Iron holder cone + iron
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.08, 16, 1, true), chromeMat);
    holder.position.set(w * 0.3, 0.05, 0);
    holder.rotation.z = 0.5;
    grp.add(holder);
    const iron = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.17, 12), darkMat);
    iron.position.set(w * 0.33, 0.08, 0);
    iron.rotation.z = 0.5;
    grp.add(iron);
    const sponge = new THREE.MeshStandardMaterial({ color: 0xd4b86a, roughness: 0.9 });
    addBox(grp, 0.05, 0.012, 0.05, w * 0.3, 0.006, d * 0.3, sponge, false);
  } else if (idLower.includes('fume-extractor')) {
    addRoundedBox(grp, w, h * 0.12, d, 0, h * 0.06, 0, mainMat, 0.006, 2);
    addRoundedBox(grp, w, h * 0.8, 0.06, 0, h * 0.12 + h * 0.4, -d * 0.2, mainMat, 0.008, 2);
    const filterMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.95 });
    addBox(grp, w * 0.8, h * 0.62, 0.004, 0, h * 0.12 + h * 0.4, -d * 0.2 + 0.032, filterMat, false);
  } else {
    addRoundedBox(grp, w, h, d, 0, h / 2, 0, mainMat, 0.008, 2);
  }

  const pos = item.position_m || { x: 0, y: 0, z: 0 };
  grp.position.set(pos.x || 0, pos.y || 0, pos.z || 0);
  if (item.rotation_deg) {
    grp.rotation.y = (item.rotation_deg * Math.PI) / 180;
  }

  const tagData = {
    sceneItemId: item.id,
    shoppingItemId: item.shopping_item_id || null,
    sceneItem: item,
    shoppingItem: shop || null,
  };
  grp.userData = { ...tagData };
  grp.traverse((child) => {
    if (child.isMesh) {
      child.userData = { ...tagData };
    }
  });

  return grp;
}

// ---------------------------------------------------------------------------
// Main Scene Additions Builder
// ---------------------------------------------------------------------------

/**
 * Builds the View New additions scene graph from sceneData, shoppingData, and baseData.
 */
/**
 * Joins the still parts of one item that share a material into one mesh, so the GPU gets
 * far fewer draw calls. Transparent, instanced and mirrored parts stay separate.
 */
function mergeStaticMeshes(root) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const buckets = new Map();
  root.traverseVisible((o) => {
    const g = o.geometry;
    const mat = o.material;
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.children.length) return;
    if (!mat || Array.isArray(mat) || mat.transparent || !mat.visible) return;
    if (!g.attributes.normal || Object.keys(g.attributes).some((k) => !['position', 'normal', 'uv'].includes(k))) return;
    if (g.groups.length && g.drawRange.start) return;
    if (o.matrixWorld.determinant() <= 0) return;
    const key = `${mat.uuid}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    let verts = 0;
    let count = 0;
    for (const { geometry: g } of meshes) {
      verts += g.attributes.position.count;
      count += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(verts * 3);
    const nor = new Float32Array(verts * 3);
    const uv = new Float32Array(verts * 2);
    const idx = verts > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    let vo = 0;
    let io = 0;
    for (const o of meshes) {
      const g = o.geometry;
      const p = g.attributes.position;
      const m = o.matrixWorld.clone().premultiply(toRoot);
      nm.getNormalMatrix(m);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, (vo + i) * 3);
        v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize().toArray(nor, (vo + i) * 3);
        if (g.attributes.uv) {
          uv[(vo + i) * 2] = g.attributes.uv.getX(i);
          uv[(vo + i) * 2 + 1] = g.attributes.uv.getY(i);
        }
      }
      const n = g.index ? g.index.count : p.count;
      for (let i = 0; i < n; i++) idx[io + i] = vo + (g.index ? g.index.getX(i) : i);
      vo += p.count;
      io += n;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const first = meshes[0];
    const merged = new THREE.Mesh(geo, first.material);
    merged.name = first.name;
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    merged.renderOrder = first.renderOrder;
    merged.userData = first.userData;
    meshes.forEach((o) => {
      o.removeFromParent();
      o.geometry.dispose();
    });
    root.add(merged);
  }
}

/** Emissive roles that do not follow the lamps: monitors and the racing dash. */
const NOT_DIMMED = new Set(['screen', 'rpm']);

export function buildAdditions(sceneData = null, shoppingData = null, baseData = null) {
  const group = new THREE.Group();
  group.name = 'AdditionsNew';

  const layerSet = new Set(Array.isArray(sceneData?.layers) ? sceneData.layers : []);
  if (sceneData?.flooring) layerSet.add('flooring');
  const items = Array.isArray(sceneData?.items) ? sceneData.items : [];
  items.forEach((it) => {
    if (it.layer) layerSet.add(it.layer);
  });

  const layerGroups = {};
  for (const name of layerSet) {
    const lg = new THREE.Group();
    lg.name = `Layer_${name}`;
    layerGroups[name] = lg;
    group.add(lg);
  }

  const shoppingMap = new Map();
  const shopItems = Array.isArray(shoppingData?.items) ? shoppingData.items : [];
  for (const s of shopItems) {
    if (s.id) shoppingMap.set(s.id, s);
  }

  const itemMeshes = new Map();
  const shoppingItemMeshes = new Map();
  const practicalLights = [];
  const emissiveAccents = [];
  const localTextures = [];
  const buildCtx = { practicalLights, emissiveAccents, localTextures };

  function registerShoppingMesh(shoppingId, obj) {
    if (!shoppingId || !obj) return;
    if (!shoppingItemMeshes.has(shoppingId)) {
      shoppingItemMeshes.set(shoppingId, []);
    }
    shoppingItemMeshes.get(shoppingId).push(obj);
  }

  // 1. Render Flooring (per-room 1:1 oak click-PVC planks via createWoodPlankMaterial)
  if (sceneData?.flooring) {
    const floorCfg = sceneData.flooring;
    const floorRooms = Array.isArray(floorCfg.rooms)
      ? floorCfg.rooms
      : ['01 woonkamer', '02 slaapkamer', '03 slaapkamer', '04 hal'];
    const floorShop = shoppingMap.get(floorCfg.shopping_item_id) || null;
    const floorHex = floorCfg.color_hex || floorShop?.color_hex || '#cca87c';
    const floorGroup = new THREE.Group();
    const baseRooms = Array.isArray(baseData?.rooms) ? baseData.rooms : [];

    for (const roomId of floorRooms) {
      const roomDef = baseRooms.find((r) => r.id === roomId);
      const rects = Array.isArray(roomDef?.bounds) ? roomDef.bounds : [];
      for (const rect of rects) {
        const xMin = rect.x_min ?? rect.xMin;
        const xMax = rect.x_max ?? rect.xMax;
        const zMin = rect.z_min ?? rect.zMin;
        const zMax = rect.z_max ?? rect.zMax;
        const rw = xMax - xMin;
        const rd = zMax - zMin;
        if (!Number.isFinite(rw) || !Number.isFinite(rd) || rw <= 0 || rd <= 0) continue;

        const floorMat = createWoodPlankMaterial(floorHex, {
          repeat: [Math.max(1, rw * 0.72), Math.max(1, rd * 0.72)],
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.008, rd), floorMat);
        mesh.position.set((xMin + xMax) / 2, 0.004, (zMin + zMax) / 2);
        mesh.receiveShadow = true;
        mesh.userData = {
          sceneItemId: 'flooring',
          shoppingItemId: floorCfg.shopping_item_id,
          sceneItem: floorCfg,
          shoppingItem: floorShop,
        };
        floorGroup.add(mesh);
      }
    }

    if (!layerGroups.flooring) {
      layerGroups.flooring = new THREE.Group();
      layerGroups.flooring.name = 'Layer_flooring';
      group.add(layerGroups.flooring);
    }
    layerGroups.flooring.add(floorGroup);
    if (floorShop && floorShop.included === false) {
      floorGroup.visible = false;
    }
    if (floorCfg.shopping_item_id) {
      itemMeshes.set(floorCfg.shopping_item_id, floorGroup);
      registerShoppingMesh(floorCfg.shopping_item_id, floorGroup);
    }
    itemMeshes.set('flooring', floorGroup);
  }

  // 1b. Render Wall Paint / Wallpaper (architectural matte plaster via createPlasterMaterial)
  if (Array.isArray(sceneData?.wall_paint)) {
    if (!layerGroups.wall_paint) {
      layerGroups.wall_paint = new THREE.Group();
      layerGroups.wall_paint.name = 'Layer_wall_paint';
      group.add(layerGroups.wall_paint);
    }
    const h = 2.64;
    for (const wp of sceneData.wall_paint) {
      const mat = createPlasterMaterial(wp.color_hex || '#e5d9c8', {
        textured: Boolean(wp.textured),
      });
      const yMin = typeof wp.y_min === 'number' ? wp.y_min : 0;
      const yMax = typeof wp.y_max === 'number' ? wp.y_max : h;
      const segH = yMax - yMin;
      const midY = (yMin + yMax) / 2;
      if (segH <= 0) continue;

      let mesh = null;
      if (
        wp.wall === 'south' ||
        wp.wall === 'north' ||
        (typeof wp.z === 'number' && typeof wp.x_min === 'number' && typeof wp.x_max === 'number')
      ) {
        const lenX = wp.x_max - wp.x_min;
        if (lenX > 0) {
          const midX = (wp.x_min + wp.x_max) / 2;
          const posZ = typeof wp.z === 'number' ? wp.z : wp.wall === 'south' ? 7.931 : 0.004;
          mesh = new THREE.Mesh(new THREE.BoxGeometry(lenX, segH, 0.006), mat);
          mesh.position.set(midX, midY, posZ);
        }
      } else {
        const len = wp.z_max - wp.z_min;
        if (len > 0) {
          const midZ = (wp.z_min + wp.z_max) / 2;
          if (wp.wall === 'east') {
            mesh = new THREE.Mesh(new THREE.BoxGeometry(0.006, segH, len), mat);
            mesh.position.set(typeof wp.x === 'number' ? wp.x : 8.921, midY, midZ);
          } else if (wp.wall === 'west') {
            mesh = new THREE.Mesh(new THREE.BoxGeometry(0.006, segH, len), mat);
            mesh.position.set(typeof wp.x === 'number' ? wp.x : 5.518, midY, midZ);
          } else if (typeof wp.x === 'number') {
            mesh = new THREE.Mesh(new THREE.BoxGeometry(0.006, segH, len), mat);
            mesh.position.set(wp.x, midY, midZ);
          }
        }
      }
      if (mesh) {
        mesh.receiveShadow = true;
        mesh.userData.paintRole = wp.role || null;
        layerGroups.wall_paint.add(mesh);
      }
    }
  }

  // 2. Render Furniture & Appliance Items
  const placed = new Map(); // item object → what it added, so one item can be replaced on its own
  const shellKey = (data) => JSON.stringify([data?.flooring || null, data?.wall_paint || null]);
  const builtShell = shellKey(sceneData);
  const itemKey = (item, shop) => JSON.stringify([item, { ...shop, included: undefined, price_eur: undefined }]);

  function placeItem(item, shop) {
    const layerName = item.layer || 'furniture';
    if (!layerGroups[layerName]) {
      const lg = new THREE.Group();
      lg.name = `Layer_${layerName}`;
      layerGroups[layerName] = lg;
      group.add(lg);
    }
    const from = [practicalLights.length, emissiveAccents.length, localTextures.length];
    const itemGrp = createProceduralItemGroup(item, shop, buildCtx);
    mergeStaticMeshes(itemGrp);
    if (shop.included === false) itemGrp.visible = false;
    layerGroups[layerName].add(itemGrp);
    if (item.id) itemMeshes.set(item.id, itemGrp);
    if (item.shopping_item_id) {
      registerShoppingMesh(item.shopping_item_id, itemGrp);
      if (!itemMeshes.has(item.shopping_item_id)) itemMeshes.set(item.shopping_item_id, itemGrp);
    }
    const entry = {
      key: itemKey(item, shop),
      grp: itemGrp,
      lights: practicalLights.slice(from[0]),
      accents: emissiveAccents.slice(from[1]),
      textures: localTextures.slice(from[2]),
    };
    placed.set(item.id || itemGrp.uuid, entry);
    if (item.id && (item.lamp_label || entry.lights.length)) {
      const name = shop.name || item.id;
      addLamp(item.id, item.room, item.lamp_label || { nl: name, en: name }, !item.evening_off, entry);
    }
  }

  // Lamps that can be switched. `evening_off` on an item makes it start switched off, so the
  // smaller lamps set the mood. Screens are not lamps: they always stay on.
  const lamps = new Map();
  function addLamp(id, room, label, defaultOn, { lights, accents }) {
    lamps.set(id, { id, room, label, defaultOn, on: true, parts: [...lights, ...accents.filter((a) => !NOT_DIMMED.has(a.role))] });
    switchLamp(id, defaultOn);
  }
  function switchLamp(id, on) {
    const lamp = lamps.get(id);
    lamp.on = on;
    lamp.parts.forEach((p) => { p.off = !on; });
  }
  /** Applies the visitor's choices ({ id: on }); lamps without a choice get their default. */
  function setLamps(choices) {
    for (const { id, defaultOn } of lamps.values()) switchLamp(id, choices[id] ?? defaultOn);
  }
  function getLamps() {
    return [...lamps.values()]
      .filter(({ id }) => placed.get(id)?.grp.visible !== false)
      .map(({ id, room, label, on }) => ({ id, room, label, on }));
  }

  function dropFrom(list, gone) {
    const kept = list.filter((x) => !gone.includes(x));
    list.length = 0;
    list.push(...kept);
  }

  function removeItem(id) {
    const { grp, lights, accents, textures } = placed.get(id);
    grp.removeFromParent();
    dropFrom(practicalLights, lights);
    dropFrom(emissiveAccents, accents);
    dropFrom(localTextures, textures);
    for (const [k, obj] of itemMeshes) if (obj === grp) itemMeshes.delete(k);
    for (const [k, list] of shoppingItemMeshes) {
      dropFrom(list, [grp]);
      if (!list.length) shoppingItemMeshes.delete(k);
    }
    grp.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      [].concat(o.material).forEach(disposeMaterial);
    });
    textures.forEach((t) => t.dispose());
    placed.delete(id);
    lamps.delete(id);
  }

  /** Rebuilds only the items that changed. Returns false when floor or walls changed (full build needed). */
  function sync(nextScene, nextShopping) {
    const next = Array.isArray(nextScene?.items) ? nextScene.items : [];
    if (shellKey(nextScene) !== builtShell || next.some((it) => !it.id)) return false;
    const shops = new Map((nextShopping?.items || []).map((s) => [s.id, s]));
    const ids = new Set(next.map((it) => it.id));
    for (const id of [...placed.keys()]) if (!ids.has(id)) removeItem(id);
    for (const item of next) {
      const shop = shops.get(item.shopping_item_id) || {};
      const old = placed.get(item.id);
      if (old && old.key === itemKey(item, shop)) {
        // Unchanged, but the data may have been reloaded: point clicks at the current objects.
        old.grp.traverse((o) => {
          if (!o.userData.sceneItem) return;
          o.userData.sceneItem = item;
          if (shop.id) o.userData.shoppingItem = shop;
        });
        continue;
      }
      if (old) removeItem(item.id);
      placeItem(item, shop);
    }
    return true;
  }

  for (const item of items) placeItem(item, shoppingMap.get(item.shopping_item_id) || {});

  // 2b. Warm 2700K Under-Cabinet & Recessed Toe-Kick Plinth Kitchen LED Strips
  if (layerGroups.kitchen_appliances) {
    const from = [practicalLights.length, emissiveAccents.length];
    const kitchenLights = new THREE.Group();
    kitchenLights.name = 'KitchenUnderCabinetLED';

    const stripStart = 6.40;
    const stripEnd = 8.10;
    const stripLen = stripEnd - stripStart;
    const stripMidX = (stripStart + stripEnd) / 2;

    const channelMat = createBrushedMetalMaterial('#cfd4da', { metalness: 0.78, roughness: 0.30 });
    const diffuserMat = createWarmLedMaterial(buildCtx, 'led', 0xfff3dd, 0xffb560);
    const plinthDiffuserMat = createWarmLedMaterial(buildCtx, 'led', 0xfff2d8, 0xffb158);

    // Slim recessed aluminum LED profile + frosted warm 2700K under-cabinet diffuser (y = 1.445, z = 7.72)
    addBox(kitchenLights, stripLen, 0.008, 0.020, stripMidX, 1.447, 7.72, channelMat, false);
    addBox(kitchenLights, stripLen - 0.016, 0.004, 0.012, stripMidX, 1.443, 7.72, diffuserMat, false);

    // Sleek 2700K warm recessed toe-kick LED strip along base cabinet plinth (x = 6.36..8.12, y = 0.025, z = 7.405)
    const plinthStart = 6.36;
    const plinthEnd = 8.12;
    const plinthLen = plinthEnd - plinthStart;
    const plinthMidX = (plinthStart + plinthEnd) / 2;
    addBox(kitchenLights, plinthLen + 0.008, 0.007, 0.012, plinthMidX, 0.028, 7.409, channelMat, false);
    addBox(kitchenLights, plinthLen, 0.005, 0.008, plinthMidX, 0.025, 7.405, plinthDiffuserMat, false);

    // Subtle warm floor-graze halo spilling forward from toe-kick plinth LED
    const grazeTex = createBeamConeTexture(buildCtx);
    const plinthHaloMat = new THREE.MeshBasicMaterial({
      map: grazeTex,
      color: 0xffac52,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    registerEmissive(buildCtx, plinthHaloMat, 'halo', 0.45);
    const plinthGraze = new THREE.Mesh(new THREE.PlaneGeometry(plinthLen + 0.08, 0.28), plinthHaloMat);
    plinthGraze.rotation.x = -Math.PI / 2;
    plinthGraze.position.set(plinthMidX, 0.011, 7.265);
    kitchenLights.add(plinthGraze);

    // Single wide smooth 2700K PointLight illuminating backsplash & grey-oak counter (consolidated slot!)
    const kLight = new THREE.PointLight(0xffb560, 0.20, 4.8, 1.6);
    kLight.position.set(7.24, 1.38, 7.52);
    kitchenLights.add(kLight);
    practicalLights.push({
      type: 'kitchen',
      role: 'kitchen',
      light: kLight,
      stripMat: diffuserMat,
    });

    layerGroups.kitchen_appliances.add(kitchenLights);
    // Same label as the strip in the plan, so both share one switch.
    addLamp('kitchen-cabinet-light', '01 woonkamer', { nl: 'Ledstrip keukenkasten', en: 'Kitchen cabinet strip' }, true, {
      lights: practicalLights.slice(from[0]),
      accents: emissiveAccents.slice(from[1]),
    });
  }

  // -------------------------------------------------------------------------
  // Lamp levels: from day to evening, dimmed as one (2700K, warmer when dimmed)
  // -------------------------------------------------------------------------
  const LIGHTING_PRESETS = {
    day: {
      lights: {
        off: { intensity: 0, color: 0xffd699 },
        'reading-lamp': { intensity: 0.12, color: 0xffd292 },
        'tv-bias': { intensity: 0.05, color: 0xffc67d },
        island: { intensity: 0.14, color: 0xffd699 },
        kitchen: { intensity: 0.20, color: 0xffe0b2 },
        desk: { intensity: 0.14, color: 0xffd292 },
        sim: { intensity: 0.10, color: 0xffcf8c },
        bedroom: { intensity: 0.08, color: 0xffd699 },
        lounge: { intensity: 0.08, color: 0xffd699 },
        office: { intensity: 0.08, color: 0xffd699 },
        hall: { intensity: 0.08, color: 0xffd699 },
        lamp: { intensity: 0.12, color: 0xffd292 },
        pendant: { intensity: 0.12, color: 0xffd699 },
      },
      emissives: {
        off: { intensity: 0, color: 0xffd292 },
        led: { intensity: 0.12, color: 0xffcf88 },
        'led-subtle': { intensity: 0.08, color: 0xffc97e },
        shade: { intensity: 0.12, color: 0xffd292 },
        amber: { intensity: 0.1, color: 0xff6a1a },
        bulb: { intensity: 0.18, color: 0xffd89c },
        halo: { opacity: 0.0 },
        screen: { intensity: 0.24 },
        rpm: { intensity: 0.45 },
      },
    },
    evening: {
      lights: {
        off: { intensity: 0, color: 0xffd699 },
        'reading-lamp': { intensity: 1.85, color: 0xffb45a },
        'tv-bias': { intensity: 1.22, color: 0xffaa4e },
        island: { intensity: 1.75, color: 0xffb760 },
        kitchen: { intensity: 1.50, color: 0xffbc68 },
        desk: { intensity: 1.60, color: 0xffb358 },
        sim: { intensity: 1.45, color: 0xffb054 },
        bedroom: { intensity: 1.65, color: 0xffb65e },
        lounge: { intensity: 1.65, color: 0xffb65e },
        office: { intensity: 1.50, color: 0xffb65e },
        hall: { intensity: 1.20, color: 0xffb65e },
        lamp: { intensity: 1.80, color: 0xffb45a },
        pendant: { intensity: 1.65, color: 0xffb65e },
      },
      emissives: {
        off: { intensity: 0, color: 0xffd292 },
        led: { intensity: 1.38, color: 0xffb45a },
        'led-subtle': { intensity: 1.12, color: 0xffae52 },
        shade: { intensity: 1.18, color: 0xffb864 },
        amber: { intensity: 0.6, color: 0xff6a1a },
        bulb: { intensity: 1.40, color: 0xffc272 },
        halo: { opacity: 0.56 },
        screen: { intensity: 0.66 },
        rpm: { intensity: 1.18 },
      },
    },
  };

  function applyLampToMaterial(mat, intensity, color) {
    // A highlighted item gets its lamp values back when the highlight ends.
    if (mat.userData._hlOrigInt !== undefined) {
      mat.userData._hlOrigInt = intensity;
      if (color) mat.userData._hlOrigHex = color.getHex();
    } else {
      mat.emissiveIntensity = intensity;
      if (color) mat.emissive.copy(color);
    }
  }

  const dayColor = new THREE.Color();
  const lampColor = new THREE.Color();
  /**
   * @param {number} mix 0 = day, 1 = evening
   * @param {number} level dimmer position 0..1; screens do not follow it
   */
  function setLighting(mix, level) {
    const { day, evening } = LIGHTING_PRESETS;
    const flux = dimmerFlux(level);
    // A dimmed bulb gives little light but still looks bright itself.
    const glow = Math.pow(flux, 0.6);
    const blend = (a, b) => a + (b - a) * mix;
    const blendColor = (a, b) => dayColor.setHex(a).lerp(warmDim(lampColor.setHex(b), level), mix);
    for (const { role: lampRole, off, light } of practicalLights) {
      const role = off ? 'off' : lampRole;
      const from = day.lights[role] || day.lights.lamp;
      const to = evening.lights[role] || evening.lights.lamp;
      light.intensity = blend(from.intensity, to.intensity * flux);
      light.color.copy(blendColor(from.color, to.color));
      light.userData.role = role;
      light.userData.full = to.intensity;
    }
    for (const { mat, role: accentRole, baseOpacity, off } of emissiveAccents) {
      const role = off && accentRole !== 'halo' ? 'off' : accentRole;
      const from = day.emissives[role] || day.emissives.led;
      const to = evening.emissives[role] || evening.emissives.led;
      if (role === 'halo') {
        mat.opacity = off ? 0 : baseOpacity * blend(from.opacity, to.opacity * flux);
        mat.visible = mat.opacity > 0.002;
      } else {
        const color = from.color === undefined ? null : blendColor(from.color, to.color);
        applyLampToMaterial(mat, blend(from.intensity, to.intensity * (NOT_DIMMED.has(role) ? 1 : glow)), color);
      }
    }
  }

  setLighting(0, 1);

  // -------------------------------------------------------------------------
  // Highlighting, Visibility & Safe Disposal
  // -------------------------------------------------------------------------
  let highlightedId = null;

  function applyHighlight(obj, enable) {
    if (!obj) return;
    const seen = new Set();
    obj.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!mat || !mat.emissive || seen.has(mat)) continue;
        seen.add(mat);
        if (enable) {
          if (mat.userData._hlOrigHex === undefined) {
            mat.userData._hlOrigHex = mat.emissive.getHex();
            mat.userData._hlOrigInt = mat.emissiveIntensity;
          }
          mat.emissive.setHex(0x2a4a6e);
          mat.emissiveIntensity = Math.max(1.0, mat.emissiveIntensity || 1.0);
        } else if (mat.userData._hlOrigHex !== undefined) {
          mat.emissive.setHex(mat.userData._hlOrigHex);
          mat.emissiveIntensity = mat.userData._hlOrigInt;
          delete mat.userData._hlOrigHex;
          delete mat.userData._hlOrigInt;
        }
      }
    });
  }

  function highlightItem(id) {
    if (highlightedId && itemMeshes.has(highlightedId)) {
      applyHighlight(itemMeshes.get(highlightedId), false);
    }
    highlightedId = id || null;
    if (highlightedId && itemMeshes.has(highlightedId)) {
      applyHighlight(itemMeshes.get(highlightedId), true);
    }
  }

  function setLayerVisible(layerName, visible) {
    if (layerGroups[layerName]) {
      layerGroups[layerName].visible = Boolean(visible);
    }
  }

  function setItemVisible(shoppingItemId, visible) {
    const list = shoppingItemMeshes.get(shoppingItemId) || [];
    list.forEach((obj) => {
      obj.visible = Boolean(visible);
    });
  }

  function dispose() {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    group.traverse((obj) => {
      if (obj.isMesh) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat && !disposedMats.has(mat)) {
            disposedMats.add(mat);
            disposeMaterial(mat);
          }
        }
      }
    });
    for (const tex of localTextures) {
      tex?.dispose?.();
    }
    localTextures.length = 0;
  }

  return {
    group,
    layerGroups,
    itemMeshes,
    shoppingItemMeshes,
    setLayerVisible,
    setItemVisible,
    highlightItem,
    setLighting,
    getLamps,
    setLamps,
    sync,
    dispose,
  };
}
