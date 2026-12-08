import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  createWoodPlankMaterial,
  createWoodFurnitureMaterial,
  createFabricMaterial,
  createPlasterMaterial,
  createBrushedMetalMaterial,
  disposeMaterial,
} from './materials.js';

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

  const idLower = String(item.id || '').toLowerCase();

  // -------------------------------------------------------------------------
  // 1. FRIDGE — Samsung RB34C605CS9/EF Silver/Inox
  // -------------------------------------------------------------------------
  if (idLower.includes('fridge')) {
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

    // 3 tilted textured accent throw pillows (terracotta, warm cream, soft oat)
    const pillowTerracotta = createFabricMaterial('#b36a4e', { repeat: [2.5, 2.5], sheen: 0.7 });
    const pillowCream = createFabricMaterial('#eee6da', { repeat: [2.5, 2.5], sheen: 0.55 });
    const pillowOat = createFabricMaterial('#d9cbb8', { repeat: [2.5, 2.5], sheen: 0.6 });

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

    // Pillow 2 (Warm Cream) nestled cleanly in inner SE L-corner
    const p2 = addRoundedBox(
      grp,
      0.36,
      0.35,
      0.11,
      w / 2 - backT - 0.21,
      seatH + 0.155,
      d / 2 - backT - 0.15,
      pillowCream,
      0.044,
      3
    );
    p2.rotation.set(0.28, -0.58, -0.14);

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
  // 11. OAK-FRAMED ABSTRACT PAINTING (140 x 90 cm)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('painting') || idLower.includes('wall-art')) {
    const border = 0.038;
    const matBorder = 0.055;
    const frameMat = createWoodFurnitureMaterial(color || '#c8a882', { repeat: [1.5, 1.5], roughness: 0.48 });
    const backingMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.85, metalness: 0.02 });
    const passePartoutMat = createPlasterMaterial('#f5f0e6', { textured: false });

    // Mitered warm oak wood-grain frame (4 beveled bars)
    addRoundedBox(grp, w, border, d, 0, h - border / 2, 0, frameMat, 0.004, 2);
    addRoundedBox(grp, w, border, d, 0, border / 2, 0, frameMat, 0.004, 2);
    addRoundedBox(grp, border, Math.max(0.05, h - border * 2), d, -w / 2 + border / 2, h / 2, 0, frameMat, 0.004, 2);
    addRoundedBox(grp, border, Math.max(0.05, h - border * 2), d, w / 2 - border / 2, h / 2, 0, frameMat, 0.004, 2);

    // Recessed backing board
    const innerW = Math.max(0.08, w - border * 2);
    const innerH = Math.max(0.08, h - border * 2);
    addBox(grp, innerW, innerH, Math.max(0.006, d * 0.35), 0, h / 2, -d * 0.22, backingMat, false);

    // High-res 1024x680 painterly textured canvas
    const artTex = createAbstractPaintingTexture(ctx);
    const artMat = new THREE.MeshStandardMaterial({
      map: artTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const artW = Math.max(0.05, innerW - matBorder * 1.8);
    const artH = Math.max(0.05, innerH - matBorder * 1.8);
    addBox(grp, artW, artH, 0.005, 0, h / 2, d * 0.08, artMat, false);

    // Crisp off-white passe-partout mat border (4 strips framing the recessed canvas)
    const matZ = d * 0.20;
    const matT = 0.005;
    addBox(grp, innerW, matBorder, matT, 0, h - border - matBorder / 2, matZ, passePartoutMat, false);
    addBox(grp, innerW, matBorder, matT, 0, border + matBorder / 2, matZ, passePartoutMat, false);
    addBox(grp, matBorder, Math.max(0.04, innerH - matBorder * 2), matT, -innerW / 2 + matBorder / 2, h / 2, matZ, passePartoutMat, false);
    addBox(grp, matBorder, Math.max(0.04, innerH - matBorder * 2), matT, innerW / 2 - matBorder / 2, h / 2, matZ, passePartoutMat, false);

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
  // 13. READING LAMP — IKEA NYMÅNE Floor Lamp + Real Warm PointLight
  // -------------------------------------------------------------------------
  } else if (idLower.includes('reading-lamp') || idLower.includes('floor-lamp')) {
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

    // Warm textured linen drum shade with inner glow
    const shadeMat = createFabricMaterial('#f4ead8', {
      repeat: [3, 2],
      sheen: 0.5,
      side: THREE.DoubleSide,
    });
    shadeMat.side = THREE.DoubleSide;
    shadeMat.emissive = new THREE.Color(0xffc978);
    shadeMat.emissiveIntensity = 0.25;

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

    // Glowing warm bulb
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff5de,
      emissive: new THREE.Color(0xffcf82),
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 12), bulbMat);
    bulb.position.set(shadeX, shadeY + 0.015, shadeZ);
    grp.add(bulb);

    // Actual warm PointLight inside the shade (scaled smoothly by setLightingMood)
    const lampLight = new THREE.PointLight(0xffcb80, 0.35, 3.8, 1.8);
    lampLight.position.set(shadeX, shadeY - 0.02, shadeZ);
    grp.add(lampLight);

    ctx?.practicalLights?.push({
      type: 'lamp',
      light: lampLight,
      shadeMat,
      bulbMat,
    });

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
  } else if (idLower.includes('island')) {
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
  } else if (idLower.includes('kallax') || idLower.includes('bookshelf')) {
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
  // 28. ACOUSTIC PANEL (Felt + Oak Slats)
  // -------------------------------------------------------------------------
  } else if (idLower.includes('acoustic-panel')) {
    const feltMat = createFabricMaterial('#26282b', { pile: true, roughness: 0.96, sheen: 0.2 });
    const slatMat = createWoodFurnitureMaterial('#b88b5a', { repeat: [1, 3], roughness: 0.50 });
    addBox(grp, w, h, 0.012, 0, h / 2, -0.006, feltMat);
    const slatW = 0.028;
    const step = 0.048;
    const count = Math.floor(w / step);
    const startX = -((count - 1) * step) / 2;
    for (let i = 0; i < count; i++) {
      addRoundedBox(grp, slatW, h, 0.014, startX + i * step, h / 2, 0.007, slatMat, 0.002, 2);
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
  // 30. PENDANT LAMP
  // -------------------------------------------------------------------------
  } else if (idLower.includes('pendant-lamp') || idLower.includes('pendant-island')) {
    const shadeMat = createFabricMaterial('#f2e6d5', { repeat: [3, 2], sheen: 0.5, side: THREE.DoubleSide });
    shadeMat.side = THREE.DoubleSide;
    shadeMat.emissive = new THREE.Color(0xffc978);
    shadeMat.emissiveIntensity = 0.28;

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: new THREE.Color(0xffcf82),
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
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

    const pendLight = new THREE.PointLight(0xffcf85, 0.25, 3.6, 1.8);
    pendLight.position.set(0, 0.06, 0);
    grp.add(pendLight);
    ctx?.practicalLights?.push({
      type: 'pendant',
      light: pendLight,
      shadeMat,
      bulbMat,
    });

  // -------------------------------------------------------------------------
  // 31. TABLE LAMP / BEDSIDE LAMP
  // -------------------------------------------------------------------------
  } else if (idLower.includes('table-lamp') || idLower.includes('kallax-lamp') || idLower.includes('bedside-lamp')) {
    const baseMat = createPlasterMaterial(color || '#d8cfc2', { textured: true });
    const shadeMat = createFabricMaterial('#f4ead8', { repeat: [3, 2], sheen: 0.5, side: THREE.DoubleSide });
    shadeMat.side = THREE.DoubleSide;
    shadeMat.emissive = new THREE.Color(0xffc978);
    shadeMat.emissiveIntensity = 0.28;

    const base = new THREE.Mesh(createVaseGeometry(0.055, 0.078, 0.025, 0.165, 22), baseMat);
    base.castShadow = true;
    grp.add(base);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.122, 0.16, 24, 1, true), shadeMat);
    shade.position.set(0, 0.24, 0);
    shade.castShadow = true;
    grp.add(shade);

    const tblLight = new THREE.PointLight(0xffcb80, 0.25, 2.8, 1.8);
    tblLight.position.set(0, 0.22, 0);
    grp.add(tblLight);
    ctx?.practicalLights?.push({
      type: 'table-lamp',
      light: tblLight,
      shadeMat,
    });

  // -------------------------------------------------------------------------
  // 32. MIRROR / SPIEGEL
  // -------------------------------------------------------------------------
  } else if (idLower.includes('mirror') || idLower.includes('spiegel')) {
    const border = 0.032;
    const frameMat = createWoodFurnitureMaterial(color, { roughness: 0.46 });
    const mirrorMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.03,
      metalness: 0.96,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.5,
    });
    addRoundedBox(grp, w, border, d, 0, border / 2, 0, frameMat, 0.004, 2);
    addRoundedBox(grp, w, border, d, 0, h - border / 2, 0, frameMat, 0.004, 2);
    addRoundedBox(grp, border, h - 2 * border, d, -w / 2 + border / 2, h / 2, 0, frameMat, 0.004, 2);
    addRoundedBox(grp, border, h - 2 * border, d, w / 2 - border / 2, h / 2, 0, frameMat, 0.004, 2);
    addBox(grp, w - 2 * border, h - 2 * border, Math.max(0.006, d * 0.45), 0, h / 2, 0, mirrorMat, false);

  // -------------------------------------------------------------------------
  // 33. FALLBACK GENERIC ITEM
  // -------------------------------------------------------------------------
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
  const localTextures = [];
  const buildCtx = { practicalLights, localTextures };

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
        layerGroups.wall_paint.add(mesh);
      }
    }
  }

  // 2. Render Furniture & Appliance Items
  for (const item of items) {
    const layerName = item.layer || 'furniture';
    if (!layerGroups[layerName]) {
      const lg = new THREE.Group();
      lg.name = `Layer_${layerName}`;
      layerGroups[layerName] = lg;
      group.add(lg);
    }
    const shop = (item.shopping_item_id && shoppingMap.get(item.shopping_item_id)) || {};
    const itemGrp = createProceduralItemGroup(item, shop, buildCtx);
    if (shop && shop.included === false) {
      itemGrp.visible = false;
    }
    layerGroups[layerName].add(itemGrp);
    if (item.id) itemMeshes.set(item.id, itemGrp);
    if (item.shopping_item_id) {
      registerShoppingMesh(item.shopping_item_id, itemGrp);
      if (!itemMeshes.has(item.shopping_item_id)) {
        itemMeshes.set(item.shopping_item_id, itemGrp);
      }
    }
  }

  // 2b. Warm Under-Cabinet Kitchen LED Strip (when kitchen_appliances layer is present)
  if (layerGroups.kitchen_appliances) {
    const kitchenLights = new THREE.Group();
    kitchenLights.name = 'KitchenUnderCabinetLED';

    const stripStart = 6.40;
    const stripEnd = 8.10;
    const stripLen = stripEnd - stripStart;
    const stripMidX = (stripStart + stripEnd) / 2;

    const channelMat = createBrushedMetalMaterial('#cfd4da', { metalness: 0.78, roughness: 0.30 });
    const diffuserMat = new THREE.MeshStandardMaterial({
      color: 0xfff4df,
      emissive: new THREE.Color(0xffe4b8),
      emissiveIntensity: 0.48,
      roughness: 0.32,
      metalness: 0.0,
    });

    // Slim recessed aluminum LED profile + frosted warm diffuser strip (y = 1.445, z = 7.72)
    addBox(kitchenLights, stripLen, 0.008, 0.020, stripMidX, 1.447, 7.72, channelMat, false);
    addBox(kitchenLights, stripLen - 0.016, 0.004, 0.012, stripMidX, 1.443, 7.72, diffuserMat, false);

    // 2 soft warm PointLights casting realistic glow onto glossy backsplash tiles & grey-oak counter
    [6.78, 7.72].forEach((lx) => {
      const kLight = new THREE.PointLight(0xffe4b8, 0.28, 2.6, 1.8);
      kLight.position.set(lx, 1.39, 7.66);
      kitchenLights.add(kLight);
      practicalLights.push({
        type: 'kitchen',
        light: kLight,
        stripMat: diffuserMat,
      });
    });

    layerGroups.kitchen_appliances.add(kitchenLights);
  }

  // -------------------------------------------------------------------------
  // Lighting Mood Control (Day / Golden / Evening)
  // -------------------------------------------------------------------------
  const LIGHTING_PRESETS = {
    day: {
      lamp: { light: 0.30, shade: 0.22, bulb: 0.65, color: 0xffd699 },
      kitchen: { light: 0.28, strip: 0.45, color: 0xffe8c4 },
      pendant: { light: 0.25, shade: 0.24, bulb: 0.65, color: 0xffd699 },
      'table-lamp': { light: 0.22, shade: 0.24, bulb: 0.65, color: 0xffd699 },
    },
    golden: {
      lamp: { light: 1.25, shade: 0.72, bulb: 1.40, color: 0xffc675 },
      kitchen: { light: 0.85, strip: 1.15, color: 0xffe0ad },
      pendant: { light: 0.95, shade: 0.68, bulb: 1.35, color: 0xffc675 },
      'table-lamp': { light: 0.85, shade: 0.68, bulb: 1.35, color: 0xffc675 },
    },
    evening: {
      lamp: { light: 2.40, shade: 1.25, bulb: 2.20, color: 0xffb85c },
      kitchen: { light: 1.55, strip: 1.85, color: 0xffdaa0 },
      pendant: { light: 1.80, shade: 1.15, bulb: 2.00, color: 0xffb85c },
      'table-lamp': { light: 1.55, shade: 1.15, bulb: 2.00, color: 0xffb85c },
    },
  };

  function applyMoodToMaterial(mat, intensity) {
    if (!mat) return;
    if (mat.userData?._hlOrigInt !== undefined) {
      mat.userData._hlOrigInt = intensity;
    } else {
      mat.emissiveIntensity = intensity;
    }
  }

  function setLightingMood(mood = 'day') {
    const preset = LIGHTING_PRESETS[mood] || LIGHTING_PRESETS.day;
    for (const entry of practicalLights) {
      const cfg = preset[entry.type] || preset.lamp;
      if (entry.light) {
        entry.light.intensity = cfg.light;
        if (cfg.color) entry.light.color.setHex(cfg.color);
      }
      if (entry.shadeMat && typeof cfg.shade === 'number') {
        applyMoodToMaterial(entry.shadeMat, cfg.shade);
      }
      if (entry.bulbMat && typeof cfg.bulb === 'number') {
        applyMoodToMaterial(entry.bulbMat, cfg.bulb);
      }
      if (entry.stripMat && typeof cfg.strip === 'number') {
        applyMoodToMaterial(entry.stripMat, cfg.strip);
      }
    }
  }

  setLightingMood('day');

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
    setLightingMood,
    dispose,
  };
}
