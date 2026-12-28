import * as THREE from 'three';

/**
 * Procedural PBR texture, material, and PMREM environment factory
 * for De Putte 91, Veldhoven (Woning type G1).
 *
 * All generated procedural textures are deterministically seeded, seamlessly
 * tileable, cached by visual & UV parameters, and flagged with
 * `tex.userData.shared = true` so scene rebuilds never churn or destroy
 * shared GPU textures.
 */

// ---------------------------------------------------------------------------
// Internal caches & deterministic PRNG / periodic noise helpers
// ---------------------------------------------------------------------------

/** @type {Map<string, Record<string, HTMLCanvasElement>>} */
const canvasSetCache = new Map();

/** @type {Map<string, Record<string, THREE.CanvasTexture>>} */
const textureSetCache = new Map();

const MATERIAL_TEXTURE_SLOTS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'normalMap',
  'displacementMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'lightMap',
  'envMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'specularColorMap',
  'specularIntensityMap',
  'transmissionMap',
  'thicknessMap',
  'iridescenceMap',
  'iridescenceThicknessMap',
  'anisotropyMap',
];

/**
 * Deterministic 32-bit FNV-1a string hash for repeatable texture seeds.
 * @param {string} str
 * @returns {number}
 */
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Deterministic LCG pseudo-random generator returning floats in [0, 1).
 * @param {number} seed
 * @returns {() => number}
 */
function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Fast, allocation-free, 100% seamlessly tileable 2D periodic value noise.
 * Sampling coordinates `(x, y)` wrap modulo `(periodX, periodY)`.
 * @param {number} periodX
 * @param {number} periodY
 * @param {number} seed
 * @returns {(x: number, y: number) => number}
 */
function createPeriodicNoise(periodX, periodY, seed) {
  const rng = createRng(seed);
  const grid = new Float32Array(periodX * periodY);
  for (let i = 0; i < grid.length; i++) {
    grid[i] = rng();
  }
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % periodX) + periodX) % periodX;
    const y0 = ((yi % periodY) + periodY) % periodY;
    const x1 = x0 + 1 === periodX ? 0 : x0 + 1;
    const y1 = y0 + 1 === periodY ? 0 : y0 + 1;
    const row0 = y0 * periodX;
    const row1 = y1 * periodX;
    const a = grid[row0 + x0];
    const b = grid[row0 + x1];
    const c = grid[row1 + x0];
    const d = grid[row1 + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function clampByte(v) {
  const n = Math.round(v);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Normalizes hex string, number, or THREE.Color into a THREE.Color.
 * @param {string|number|THREE.Color|null|undefined} input
 * @param {string} fallbackHex
 * @returns {THREE.Color}
 */
function normalizeColor(input, fallbackHex) {
  if (input instanceof THREE.Color) {
    return input.clone();
  }
  if (typeof input === 'number' && Number.isFinite(input)) {
    return new THREE.Color(input);
  }
  if (typeof input === 'string' && input.trim().length > 0) {
    const trimmed = input.trim();
    try {
      return new THREE.Color(trimmed.startsWith('#') || trimmed.startsWith('rgb') || trimmed.startsWith('hsl') ? trimmed : `#${trimmed}`);
    } catch {
      return new THREE.Color(fallbackHex);
    }
  }
  return new THREE.Color(fallbackHex);
}

/**
 * Extracts exact sRGB 0..255 channel bytes from any color input,
 * preventing double-gamma darkening under Three.js ColorManagement.
 * @param {string|number|THREE.Color|null|undefined} input
 * @param {string} fallbackHex
 */
function parseSrgbColor(input, fallbackHex) {
  const color = normalizeColor(input, fallbackHex);
  const hexInt = color.getHex();
  return {
    r: (hexInt >> 16) & 255,
    g: (hexInt >> 8) & 255,
    b: hexInt & 255,
    hex: `#${color.getHexString()}`,
    color,
  };
}

/**
 * Resolves UV repeat from `opts.repeat` (`[rx, ry]` or scalar) and/or
 * `opts.repeatX` / `opts.repeatY`.
 */
function resolveRepeat(opts, defaultX, defaultY) {
  let rx = defaultX;
  let ry = defaultY;
  if (opts) {
    if (Array.isArray(opts.repeat) && opts.repeat.length >= 2) {
      if (Number.isFinite(opts.repeat[0])) rx = opts.repeat[0];
      if (Number.isFinite(opts.repeat[1])) ry = opts.repeat[1];
    } else if (typeof opts.repeat === 'number' && Number.isFinite(opts.repeat)) {
      rx = opts.repeat;
      ry = opts.repeat;
    }
    if (typeof opts.repeatX === 'number' && Number.isFinite(opts.repeatX)) rx = opts.repeatX;
    if (typeof opts.repeatY === 'number' && Number.isFinite(opts.repeatY)) ry = opts.repeatY;
  }
  return [rx, ry];
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function createSharedCanvasTexture(canvas, { source = null, srgb = false, repeatX = 1, repeatY = 1, rotate90 = false, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (rotate90) {
    tex.center.set(0.5, 0.5);
    tex.rotation = Math.PI * 0.5;
  }
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.userData = { ...(tex.userData || {}), shared: true };
  if (source) {
    // Same picture with another repeat: share the GPU upload instead of sending it again.
    tex.source = source;
    tex.version = 1;
  } else {
    tex.needsUpdate = true;
    canvas._threeSource = tex.source;
  }
  return tex;
}

// Drawing the pictures takes long on phones. Materials therefore start with a plain colour
// and get their real picture a moment later, a few at a time.
const pendingSets = new Map(); // visualKey → { build, sets: [{ slot: texture }] }
let onReady = null;
let filling = false;

/** Calls `fn` each time a delayed picture has been put on its materials. */
export function onTextureReady(fn) {
  onReady = fn;
}

/** For pictures loaded elsewhere: draw again now that one is there. */
export function notifyTextureReady() {
  onReady?.();
}

function fillNext() {
  const start = performance.now();
  while (pendingSets.size && performance.now() - start < 12) fillOne();
  onReady?.();
  filling = pendingSets.size > 0;
  if (filling) scheduleFill();
}

function fillOne() {
  const [visualKey, { build, sets }] = pendingSets.entries().next().value;
  pendingSets.delete(visualKey);
  const canvases = build();
  canvasSetCache.set(visualKey, canvases);
  for (const [slot, canvas] of Object.entries(canvases)) {
    if (!canvas._threeSource) {
      canvas._threeSource = new THREE.Source(canvas);
      canvas._threeSource.needsUpdate = true;
    }
    for (const set of sets) {
      set[slot].dispose();
      set[slot].source = canvas._threeSource;
      set[slot].version++;
    }
  }
}

function scheduleFill() {
  filling = true;
  setTimeout(fillNext, 25);
}

const PLAIN = { bumpMap: '#808080', roughnessMap: '#d8d8d8' };
function plainCanvas(color) {
  const key = `plain:${color}`;
  if (!canvasSetCache.has(key)) {
    const canvas = makeCanvas(1, 1);
    const c = canvas.getContext('2d');
    c.fillStyle = color;
    c.fillRect(0, 0, 1, 1);
    canvasSetCache.set(key, canvas);
  }
  return canvasSetCache.get(key);
}

/**
 * Two-level cache:
 * 1) Caches expensive procedural canvases by `visualKey`.
 * 2) Caches GPU `THREE.CanvasTexture` wrappers by `(visualKey, repeat, rotate90)`
 *    so different repeat/rotation configs never mutate each other while
 *    sharing underlying canvas data and reusing GPU textures across rebuilds.
 *
 * @param {string} visualKey
 * @param {() => Record<string, HTMLCanvasElement>} buildCanvases
 * @param {{ srgbKeys?: string[], repeatX: number, repeatY: number, rotate90?: boolean, anisotropy?: number }} config
 */
function getCachedTextureSet(visualKey, buildCanvases, config) {
  const {
    srgbKeys = ['map'],
    repeatX = 1,
    repeatY = 1,
    rotate90 = false,
    anisotropy = 8,
    plain = null,
  } = config;

  const fullKey = `${visualKey}|r=${repeatX.toFixed(3)},${repeatY.toFixed(3)}|rot=${rotate90 ? 1 : 0}|a=${anisotropy}`;
  const cachedTex = textureSetCache.get(fullKey);
  if (cachedTex) return cachedTex;

  let canvases = canvasSetCache.get(visualKey);
  let pending = null;
  if (!canvases && plain) {
    pending = pendingSets.get(visualKey) || { build: buildCanvases, sets: [] };
    pendingSets.set(visualKey, pending);
    canvases = Object.fromEntries(Object.entries({ ...PLAIN, ...plain }).filter(([, v]) => v).map(([k, v]) => [k, plainCanvas(v)]));
    if (!filling) scheduleFill();
  } else if (!canvases) {
    canvases = buildCanvases();
    canvasSetCache.set(visualKey, canvases);
  }

  const srgbSet = new Set(srgbKeys);
  const textures = {};
  for (const [slot, canvas] of Object.entries(canvases)) {
    textures[slot] = createSharedCanvasTexture(canvas, {
      source: canvas._threeSource,
      srgb: srgbSet.has(slot),
      repeatX,
      repeatY,
      rotate90,
      anisotropy,
    });
  }

  pending?.sets.push(textures);
  textureSetCache.set(fullKey, textures);
  return textures;
}

// ---------------------------------------------------------------------------
// 1. Apartment PMREM Environment Map
// ---------------------------------------------------------------------------

/**
 * Bakes a compact architectural apartment studio PMREM environment map
 * tailored to the north-facing apartment layout (`-Z` daylight windows).
 *
 * @param {THREE.WebGLRenderer} renderer
 * @param {'day'|'golden'|'evening'|'night'} [mood='day']
 * @returns {{ envMap: THREE.Texture, dispose: () => void }}
 */
export function createApartmentEnvMap(renderer, mood = 'day') {
  const normalizedMood =
    mood === 'golden' || mood === 'evening' || mood === 'night' ? mood : 'day';

  const presets = {
    day: {
      shell: { color: 0xdad6ce, intensity: 0.56 },
      northWindow: { color: 0xe8f3ff, intensity: 3.8 },
      northSkyStrip: { color: 0xcbe3ff, intensity: 2.5 },
      sunAccent: { color: 0xfff8eb, intensity: 2.2, pos: [-3.5, 2.4, -7.6], size: [4.2, 2.2] },
      ceiling: { color: 0xf7f9fc, intensity: 1.25 },
      floor: { color: 0xc9a374, intensity: 0.62 },
      eastFill: { color: 0xf2ece2, intensity: 0.92 },
      westFill: { color: 0xe0e8f4, intensity: 0.76 },
      southFill: { color: 0xe6e0d5, intensity: 0.68 },
      lamps: [
        { pos: [2.4, 1.8, 3.6], radius: 0.65, color: 0xffe4bc, intensity: 1.5 },
        { pos: [-1.8, 1.4, 4.4], radius: 0.55, color: 0xffedd2, intensity: 1.2 },
        { pos: [0.4, 0.2, 7.2], size: [4.4, 0.45], color: 0xfff0d8, intensity: 1.3 },
      ],
    },
    golden: {
      shell: { color: 0xd4bea6, intensity: 0.48 },
      northWindow: { color: 0xffd08a, intensity: 4.4 },
      northSkyStrip: { color: 0xb9c7e4, intensity: 1.4 },
      sunAccent: { color: 0xffb357, intensity: 6.8, pos: [-4.4, 1.3, -7.55], size: [3.6, 2.6] },
      ceiling: { color: 0xf9e5c9, intensity: 1.05 },
      floor: { color: 0xc28b52, intensity: 0.66 },
      eastFill: { color: 0xf6c999, intensity: 1.15 },
      westFill: { color: 0xd8c6b8, intensity: 0.58 },
      southFill: { color: 0xd9bfa5, intensity: 0.62 },
      lamps: [
        { pos: [2.4, 1.7, 3.5], radius: 0.75, color: 0xffb868, intensity: 3.4 },
        { pos: [-2.2, 1.3, 4.1], radius: 0.62, color: 0xffc680, intensity: 2.8 },
        { pos: [0.4, 0.2, 7.2], size: [4.4, 0.5], color: 0xffd398, intensity: 2.5 },
      ],
    },
    evening: {
      shell: { color: 0x3b3a46, intensity: 0.42 },
      northWindow: { color: 0x3b5f9e, intensity: 1.75 },
      northSkyStrip: { color: 0x223969, intensity: 1.15 },
      sunAccent: { color: 0x4b74b8, intensity: 1.4, pos: [0, 2.2, -7.55], size: [6.0, 2.0] },
      ceiling: { color: 0x7c6854, intensity: 0.58 },
      floor: { color: 0x6e5239, intensity: 0.45 },
      eastFill: { color: 0x8f6e50, intensity: 0.64 },
      westFill: { color: 0x4b566e, intensity: 0.48 },
      southFill: { color: 0x7d624a, intensity: 0.55 },
      lamps: [
        { pos: [2.4, 1.7, 3.4], radius: 0.85, color: 0xffaa4f, intensity: 5.4 },
        { pos: [-2.3, 1.2, 3.9], radius: 0.72, color: 0xffbc6e, intensity: 4.5 },
        { pos: [0.4, 0.2, 7.2], size: [4.6, 0.55], color: 0xffd08f, intensity: 3.4 },
      ],
    },
    night: {
      shell: { color: 0x111014, intensity: 0.24 },
      northWindow: { color: 0x0b152b, intensity: 0.42 },
      northSkyStrip: { color: 0x091122, intensity: 0.28 },
      sunAccent: { color: 0x283e66, intensity: 0.45, pos: [-1.8, 2.5, -7.55], size: [5.2, 2.0] },
      ceiling: { color: 0x5c4228, intensity: 0.55 },
      floor: { color: 0x5e3c1f, intensity: 0.52 },
      eastFill: { color: 0x6e4a28, intensity: 0.68 },
      westFill: { color: 0x3b2f28, intensity: 0.44 },
      southFill: { color: 0x7a4e26, intensity: 0.72 },
      lamps: [
        // Warm 2700K living/dining pendant & corner floor/bedside practical orbs
        { pos: [2.8, 2.2, 2.2], radius: 0.92, color: 0xffad52, intensity: 5.2 },
        { pos: [-3.4, 1.3, 3.6], radius: 0.78, color: 0xffb968, intensity: 4.4 },
        { pos: [-4.6, 0.7, -3.2], radius: 0.62, color: 0xff9d3d, intensity: 3.8 },
        { pos: [4.5, 0.6, -4.0], radius: 0.56, color: 0xff9d3d, intensity: 3.6 },
        // Warm 2700K linear LED strips (kitchen under-cabinet, east desk/TV cove, west wall wash, overhead)
        { pos: [0.6, 0.3, 7.35], size: [5.4, 0.52], rot: [0, Math.PI], color: 0xffb968, intensity: 4.8 },
        { pos: [7.35, 1.1, -0.6], size: [5.6, 0.46], rot: [0, -Math.PI * 0.5], color: 0xffad52, intensity: 4.6 },
        { pos: [-7.35, 1.4, 0.8], size: [4.8, 0.42], rot: [0, Math.PI * 0.5], color: 0xff9d3d, intensity: 3.7 },
        { pos: [1.8, 4.45, -0.8], size: [3.8, 0.75], rot: [Math.PI * 0.5, 0], color: 0xffb968, intensity: 4.2 },
      ],
    },
  };

  const cfg = presets[normalizedMood];
  const envScene = new THREE.Scene();

  const makeEmissiveMat = (hex, intensity, side = THREE.DoubleSide) => {
    const col = new THREE.Color(hex).multiplyScalar(intensity);
    return new THREE.MeshBasicMaterial({
      color: col,
      side,
      toneMapped: false,
    });
  };

  const addPanel = (w, h, px, py, pz, rx, ry, hex, intensity) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = makeEmissiveMat(hex, intensity, THREE.DoubleSide);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, 0);
    envScene.add(mesh);
    return mesh;
  };

  // Compact surrounding apartment studio enclosure (16 × 10 × 16)
  const shellGeo = new THREE.BoxGeometry(16, 10, 16);
  const shellMat = makeEmissiveMat(cfg.shell.color, cfg.shell.intensity, THREE.BackSide);
  envScene.add(new THREE.Mesh(shellGeo, shellMat));

  // North facade window bank (-Z): 3 architectural window panels with crisp mullions
  addPanel(3.4, 3.8, -4.4, 0.8, -7.75, 0, 0, cfg.northWindow.color, cfg.northWindow.intensity);
  addPanel(2.8, 3.8, -0.3, 0.8, -7.75, 0, 0, cfg.northWindow.color, cfg.northWindow.intensity);
  addPanel(4.0, 4.4, 4.2, 0.6, -7.75, 0, 0, cfg.northWindow.color, cfg.northWindow.intensity * 1.08);

  // Upper sky zenith bounce strip along north ceiling edge
  addPanel(13.0, 2.2, 0, 3.9, -6.9, Math.PI * 0.22, 0, cfg.northSkyStrip.color, cfg.northSkyStrip.intensity);

  // Directional sky / golden sun accent
  addPanel(
    cfg.sunAccent.size[0],
    cfg.sunAccent.size[1],
    cfg.sunAccent.pos[0],
    cfg.sunAccent.pos[1],
    cfg.sunAccent.pos[2],
    0,
    0,
    cfg.sunAccent.color,
    cfg.sunAccent.intensity
  );

  // Soft ceiling bounce panel (+Y)
  addPanel(12.5, 12.5, 0, 4.85, 0, Math.PI * 0.5, 0, cfg.ceiling.color, cfg.ceiling.intensity);

  // Warm oak floor bounce panel (-Y)
  addPanel(14.0, 14.0, 0, -4.85, 0, -Math.PI * 0.5, 0, cfg.floor.color, cfg.floor.intensity);

  // Side & south architectural plaster fill bounce panels
  addPanel(11.5, 6.2, 7.8, 0.4, 0, 0, -Math.PI * 0.5, cfg.eastFill.color, cfg.eastFill.intensity);
  addPanel(11.5, 6.2, -7.8, 0.4, 0, 0, Math.PI * 0.5, cfg.westFill.color, cfg.westFill.intensity);
  addPanel(12.0, 6.0, 0, 0.5, 7.8, 0, Math.PI, cfg.southFill.color, cfg.southFill.intensity);

  // Warm interior lamp glow elements (pendant/floor lamp orbs + kitchen light strip)
  for (const lamp of cfg.lamps) {
    if (lamp.radius) {
      const orbGeo = new THREE.SphereGeometry(lamp.radius, 12, 10);
      const orbMat = makeEmissiveMat(lamp.color, lamp.intensity, THREE.FrontSide);
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(lamp.pos[0], lamp.pos[1], lamp.pos[2]);
      envScene.add(orb);
    } else if (lamp.size) {
      const rx = lamp.rot ? lamp.rot[0] : 0;
      const ry = lamp.rot ? lamp.rot[1] : Math.PI;
      addPanel(lamp.size[0], lamp.size[1], lamp.pos[0], lamp.pos[1], lamp.pos[2], rx, ry, lamp.color, lamp.intensity);
    }
  }

  // Bake PMREM cubemap with smooth architectural pre-blur (sigma = 0.04)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileCubemapShader();
  const renderTarget = pmremGenerator.fromScene(envScene, 0.04);

  // Immediately dispose temporary envScene resources & PMREM generator
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m?.dispose());
      } else {
        obj.material?.dispose();
      }
    }
  });
  pmremGenerator.dispose();

  let disposed = false;
  return {
    envMap: renderTarget.texture,
    dispose() {
      if (disposed) return;
      disposed = true;
      renderTarget.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Click-PVC Staggered Oak Plank Flooring
// ---------------------------------------------------------------------------

function buildWoodPlankCanvases(baseRgb, seed) {
  const SIZE = 512;
  const ROWS = 8;
  const ROW_H = SIZE / ROWS; // 64 px per plank row

  const mapCanvas = makeCanvas(SIZE, SIZE);
  const bumpCanvas = makeCanvas(SIZE, SIZE);
  const roughCanvas = makeCanvas(SIZE, SIZE);

  const mapCtx = mapCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');
  const roughCtx = roughCanvas.getContext('2d');

  const mapImg = mapCtx.createImageData(SIZE, SIZE);
  const bumpImg = bumpCtx.createImageData(SIZE, SIZE);
  const roughImg = roughCtx.createImageData(SIZE, SIZE);

  const md = mapImg.data;
  const bd = bumpImg.data;
  const rd = roughImg.data;

  const rng = createRng(seed);

  // Periodic shared noise fields for fast organic oak grain & vessel pores
  const warpNoise = createPeriodicNoise(8, 16, seed + 101);
  const grainNoise = createPeriodicNoise(16, 64, seed + 202);
  const poreNoise = createPeriodicNoise(32, 256, seed + 303);
  const toneNoise = createPeriodicNoise(4, 16, seed + 404);

  // Staggered butt-joint positions: 2 staggered planks per row for authentic ~1.25m plank proportion
  const baseStaggers = [0.11, 0.37, 0.04, 0.29, 0.19, 0.44, 0.08, 0.33];
  const rows = [];

  for (let r = 0; r < ROWS; r++) {
    const j0 = Math.floor((baseStaggers[r] + (rng() - 0.5) * 0.04) * SIZE);
    const j1 = (j0 + 256 + Math.floor((rng() - 0.5) * 28)) % SIZE;
    const jointA = Math.min(j0, j1);
    const jointB = Math.max(j0, j1);

    const planks = [0, 1].map(() => {
      // Subtle per-plank warm/cool tone & grain character
      const lumaShift = 1.0 + (rng() - 0.5) * 0.11;
      const warmShift = (rng() - 0.5) * 9.0; // warm/cool heartwood nuance
      const hasKnot = rng() < 0.42;
      return {
        lumaShift,
        warmR: warmShift * 0.85,
        warmG: warmShift * 0.18,
        warmB: -warmShift * 0.9,
        phaseX: rng() * 16,
        phaseY: rng() * 64,
        ringFreq: 0.34 + rng() * 0.24,
        archAmp: 2.2 + rng() * 3.8,
        grainSlope: (rng() - 0.5) * 0.032,
        knot: hasKnot
          ? {
              x: rng() * SIZE,
              yLocal: ROW_H * (0.24 + rng() * 0.52),
              rx: 9 + rng() * 8,
              ry: 3.4 + rng() * 2.6,
              strength: 0.32 + rng() * 0.22,
            }
          : null,
      };
    });

    rows.push({ jointA, jointB, planks });
  }

  for (let y = 0; y < SIZE; y++) {
    const rowIdx = y >> 6; // Math.floor(y / 64)
    const yLocal = y & 63; // y % 64
    const row = rows[rowIdx];

    // Distance to horizontal plank micro-bevel seam
    const distH = Math.min(yLocal, ROW_H - 1 - yLocal);
    const rowOffset = y * SIZE;

    for (let x = 0; x < SIZE; x++) {
      // Which plank in this row owns (x, y)? Seamlessly wraps across 0/512
      const plankIdx = x >= row.jointA && x < row.jointB ? 0 : 1;
      const plank = row.planks[plankIdx];
      // Continuous distance along this plank from its starting butt-joint
      // so grain slope stays 100% seamless across x = 511 -> x = 0
      const xWithinPlank = plankIdx === 0
        ? (x - row.jointA)
        : (x >= row.jointB ? (x - row.jointB) : (x + SIZE - row.jointB));

      // Periodic distance to either vertical butt-joint in this row
      let dA = Math.abs(x - row.jointA);
      if (dA > 256) dA = SIZE - dA;
      let dB = Math.abs(x - row.jointB);
      if (dB > 256) dB = SIZE - dB;
      const distV = Math.min(dA, dB);

      const minSeamDist = Math.min(distH, distV);

      // Periodic normalized UVs
      const u = x / SIZE;
      const v = y / SIZE;

      // Subtle knot deflection around elliptical knot
      let knotDarken = 0;
      let knotDeflect = 0;
      if (plank.knot) {
        let kx = x - plank.knot.x;
        if (kx > 256) kx -= SIZE;
        else if (kx < -256) kx += SIZE;
        const ky = yLocal - plank.knot.yLocal;
        const nx = kx / plank.knot.rx;
        const ny = ky / plank.knot.ry;
        const dist2 = nx * nx + ny * ny;
        if (dist2 < 6.5) {
          const influence = Math.exp(-dist2 * 0.55);
          knotDeflect = (ky >= 0 ? 1 : -1) * influence * 3.8;
          if (dist2 < 1.35) {
            const kCore = 1 - smoothstep(0.0, 1.0, Math.sqrt(dist2));
            const kRing = Math.exp(-Math.pow((Math.sqrt(dist2) - 0.85) * 4.2, 2));
            knotDarken = (kCore * 0.85 + kRing * 0.45) * plank.knot.strength;
          }
        }
      }

      // Flowing longitudinal oak wood grain
      const wx = u * 8 + plank.phaseX;
      const wy = v * 16 + plank.phaseY;
      const warp = (warpNoise(wx, wy) - 0.5) * plank.archAmp;

      const yGrain = yLocal + xWithinPlank * plank.grainSlope + warp + knotDeflect;
      const ringVal = Math.sin(yGrain * plank.ringFreq + grainNoise(u * 16 + plank.phaseX, v * 64 + plank.phaseY) * 2.1);
      const growthBand = 0.5 + 0.5 * ringVal; // earlywood vs latewood

      // Fine longitudinal wood fibers & open oak pores
      const fineFiber = grainNoise(u * 16 + plank.phaseX * 0.7, (yGrain / SIZE) * 64 + plank.phaseY);
      const poreSample = poreNoise(u * 32 + plank.phaseX, v * 256 + plank.phaseY * 2);
      const poreGroove = poreSample < 0.16 ? (0.16 - poreSample) / 0.16 : 0;
      const broadTone = (toneNoise(u * 4 + plank.phaseX * 0.5, v * 16 + plank.phaseY) - 0.5) * 0.08;

      // Combine plank tone, grain bands, fibers, pores, and knot
      let shade = plank.lumaShift + broadTone;
      shade += (growthBand - 0.5) * 0.11;
      shade += (fineFiber - 0.5) * 0.075;
      shade -= poreGroove * 0.12;
      shade *= 1 - knotDarken;

      // Bump height [0..1] and roughness multiplier [0..1]
      let bumpH = 0.58 + (growthBand - 0.5) * 0.12 + (fineFiber - 0.5) * 0.14 - poreGroove * 0.30 - knotDarken * 0.26;
      let roughVal = 0.86 - (growthBand - 0.5) * 0.10 + poreGroove * 0.14 + knotDarken * 0.12;

      // Crisp micro-bevel V-groove plank seam lines
      if (minSeamDist < 2.5) {
        if (minSeamDist === 0) {
          shade *= 0.62;
          bumpH = 0.08;
          roughVal = 1.0;
        } else if (minSeamDist === 1) {
          shade *= 0.84;
          bumpH = 0.36;
          roughVal = 0.96;
        } else {
          // Subtle bevel shoulder highlight on upper/left edge
          const highlight = yLocal === 2 ? 1.03 : 0.96;
          shade *= highlight;
          bumpH = 0.54;
          roughVal = 0.90;
        }
      }

      const idx = (rowOffset + x) << 2;
      md[idx] = clampByte(baseRgb.r * shade + plank.warmR);
      md[idx + 1] = clampByte(baseRgb.g * shade + plank.warmG);
      md[idx + 2] = clampByte(baseRgb.b * shade + plank.warmB);
      md[idx + 3] = 255;

      const bv = clampByte(bumpH * 255);
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;

      const rv = clampByte(clamp(roughVal, 0.68, 1.0) * 255);
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  return { map: mapCanvas, bumpMap: bumpCanvas, roughnessMap: roughCanvas };
}

/**
 * Creates a procedural staggered click-PVC oak plank flooring material.
 *
 * @param {string|number|THREE.Color} [hexColor='#cca87c']
 * @param {object} [opts]
 * @returns {THREE.MeshStandardMaterial}
 */
export function createWoodPlankMaterial(hexColor = '#cca87c', opts = {}) {
  const base = parseSrgbColor(hexColor, '#cca87c');
  const [repeatX, repeatY] = resolveRepeat(opts, 3.2, 3.2);
  const rotate90 = Boolean(opts.rotate90);

  const visualKey = `woodPlank:${base.hex}`;
  const textures = getCachedTextureSet(
    visualKey,
    () => buildWoodPlankCanvases(base, hashString(visualKey)),
    {
      srgbKeys: ['map'],
      repeatX,
      repeatY,
      rotate90,
      plain: { map: base.hex },
      anisotropy: 8,
    }
  );

  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: opts.bumpScale ?? 0.008,
    roughnessMap: textures.roughnessMap,
    roughness: opts.roughness ?? 0.52,
    metalness: opts.metalness ?? 0.03,
    envMapIntensity: opts.envMapIntensity ?? 0.55,
  });
}

// ---------------------------------------------------------------------------
// 3. Continuous Furniture & Countertop Wood Material
// ---------------------------------------------------------------------------

// The grain is the slow part and does not depend on the colour, so two grains serve all woods.
const woodGrains = [];
function getWoodGrain(variant) {
  return (woodGrains[variant] ||= buildWoodGrain(hashString(`woodGrain:${variant}`)));
}

function buildWoodGrain(seed) {
  const SIZE = 512;

  const bumpCanvas = makeCanvas(SIZE, SIZE);
  const roughCanvas = makeCanvas(SIZE, SIZE);

  const bumpCtx = bumpCanvas.getContext('2d');
  const roughCtx = roughCanvas.getContext('2d');

  const bumpImg = bumpCtx.createImageData(SIZE, SIZE);
  const roughImg = roughCtx.createImageData(SIZE, SIZE);

  // Per pixel: fixed shade, shade that scales with contrast, warm pull
  const tone = new Float32Array(SIZE * SIZE * 3);
  const bd = bumpImg.data;
  const rd = roughImg.data;

  const rng = createRng(seed);

  // Seamless periodic multi-scale noise fields
  const cathedralWarp = createPeriodicNoise(4, 8, seed + 17);
  const midGrain = createPeriodicNoise(8, 32, seed + 37);
  const fineFibers = createPeriodicNoise(16, 128, seed + 73);
  const openPores = createPeriodicNoise(32, 256, seed + 113);
  const rayFlecks = createPeriodicNoise(24, 24, seed + 157);

  // Subtle pin-knots (2 small knots wrapping seamlessly across the tile)
  const knots = [0, 1].map(() => ({
    x: rng() * SIZE,
    y: rng() * SIZE,
    rx: 12 + rng() * 10,
    ry: 5 + rng() * 4,
    strength: 0.24 + rng() * 0.14,
  }));

  const TWO_PI = Math.PI * 2;
  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    const rowOffset = y * SIZE;

    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;

      // Knot distortion & dark heart
      let knotDeflect = 0;
      let knotDarken = 0;
      for (let k = 0; k < knots.length; k++) {
        const kn = knots[k];
        let dx = x - kn.x;
        let dy = y - kn.y;
        if (dx > 256) dx -= SIZE;
        else if (dx < -256) dx += SIZE;
        if (dy > 256) dy -= SIZE;
        else if (dy < -256) dy += SIZE;
        const nx = dx / kn.rx;
        const ny = dy / kn.ry;
        const d2 = nx * nx + ny * ny;
        if (d2 < 8.0) {
          const inf = Math.exp(-d2 * 0.45);
          knotDeflect += (dy >= 0 ? 1 : -1) * inf * 0.018;
          if (d2 < 1.4) {
            const dist = Math.sqrt(d2);
            const core = 1 - smoothstep(0.0, 1.0, dist);
            const rim = Math.exp(-Math.pow((dist - 0.82) * 4.0, 2));
            knotDarken = Math.max(knotDarken, (core * 0.8 + rim * 0.4) * kn.strength);
          }
        }
      }

      // Subtle straight-to-gently-flowing European oak grain (exact integer frequencies ensure seamless wrap!)
      const w1 = cathedralWarp(u * 4, v * 8) - 0.5;
      const w2 = midGrain(u * 8, v * 32) - 0.5;
      const ringCoord = (v + knotDeflect * 0.45) * 16.0 + w1 * 0.68 + w2 * 0.20;
      const ringWave = Math.sin(ringCoord * TWO_PI);
      const latewood = Math.pow(0.5 + 0.5 * ringWave, 1.35);

      const fine = fineFibers(u * 16, v * 128);
      const poreN = openPores(u * 32, v * 256);
      const pore = poreN < 0.12 ? (0.12 - poreN) / 0.12 : 0;

      // Delicate medullary oak ray flecks
      const rayN = rayFlecks(u * 24, v * 24);
      const rayHighlight = rayN > 0.86 ? (rayN - 0.86) / 0.14 * 0.035 : 0;

      // Calm, refined Scandinavian oak tone variation
      const knot = 1 - knotDarken * 0.45;
      const t = (rowOffset + x) * 3;
      tone[t] = (1 + w1 * 0.04 + rayHighlight) * knot;
      tone[t + 1] = ((latewood - 0.5) * 0.11 + (fine - 0.5) * 0.075 - pore * 0.1) * knot;

      // Slight rich dark-brown pull inside latewood & pores without crushing grey-oak
      tone[t + 2] = (latewood - 0.5) * 2.2;

      const idx = (rowOffset + x) << 2;
      const bumpH = clamp(
        0.58 + (latewood - 0.5) * 0.16 + (fine - 0.5) * 0.15 - pore * 0.34 - knotDarken * 0.22,
        0.05,
        0.95
      );
      const bv = clampByte(bumpH * 255);
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;

      // Satin wood sheen: latewood smoother (~0.76), open pores & knots more matte (~1.0)
      const roughVal = clamp(
        0.86 - (latewood - 0.5) * 0.14 - rayHighlight * 1.1 + pore * 0.16 + knotDarken * 0.12,
        0.70,
        1.0
      );
      const rv = clampByte(roughVal * 255);
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }

  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  return { tone, bumpMap: bumpCanvas, roughnessMap: roughCanvas };
}

function buildWoodFurnitureCanvases(baseRgb, seed) {
  const SIZE = 512;
  const { tone, bumpMap, roughnessMap } = getWoodGrain(seed % 2);
  const map = makeCanvas(SIZE, SIZE);
  const ctx = map.getContext('2d');
  const img = ctx.createImageData(SIZE, SIZE);
  const md = img.data; // clamps and rounds by itself
  // Relative tint warmth scales gently with base luminance so both dark walnut
  // (#422b1c), weathered grey-oak (#8f8172), and warm oak (#c5a47e) read richly
  const luma = (0.299 * baseRgb.r + 0.587 * baseRgb.g + 0.114 * baseRgb.b) / 255;
  const contrastGain = lerp(1.18, 0.92, clamp(luma, 0, 1));
  for (let i = 0, t = 0; i < md.length; i += 4, t += 3) {
    const shade = tone[t] + tone[t + 1] * contrastGain;
    const warmPull = tone[t + 2];
    md[i] = baseRgb.r * shade + warmPull * 0.6;
    md[i + 1] = baseRgb.g * shade + warmPull * 0.15;
    md[i + 2] = baseRgb.b * shade - warmPull * 0.55;
    md[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { map, bumpMap, roughnessMap };
}

/**
 * Creates a continuous rich wood grain PBR material for furniture, tabletops,
 * cabinetry, and oak/walnut countertops.
 *
 * @param {string|number|THREE.Color} [hexColor='#c5a47e']
 * @param {object} [opts]
 * @returns {THREE.MeshStandardMaterial}
 */
export function createWoodFurnitureMaterial(hexColor = '#c5a47e', opts = {}) {
  const base = parseSrgbColor(hexColor, '#c5a47e');
  const [repeatX, repeatY] = resolveRepeat(opts, 1, 1);
  const rotate90 = Boolean(opts.rotate90);

  const visualKey = `woodFurniture:${base.hex}`;
  const textures = getCachedTextureSet(
    visualKey,
    () => buildWoodFurnitureCanvases(base, hashString(visualKey)),
    {
      srgbKeys: ['map'],
      repeatX,
      repeatY,
      rotate90,
      plain: { map: base.hex },
      anisotropy: 8,
    }
  );

  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: opts.bumpScale ?? 0.006,
    roughnessMap: textures.roughnessMap,
    roughness: opts.roughness ?? 0.48,
    metalness: opts.metalness ?? 0.04,
    envMapIntensity: opts.envMapIntensity ?? 0.6,
  });
}

// ---------------------------------------------------------------------------
// 3B. IKEA KARLBY Walnut Butcher-Block Countertop / Desk Material
// ---------------------------------------------------------------------------

function buildButcherBlockCanvases(baseRgb, seed) {
  const SIZE = 512;
  const STAVES = 12;
  const STAVE_H = SIZE / STAVES; // ~42.67 px per narrow horizontal ~45 mm stave

  const mapCanvas = makeCanvas(SIZE, SIZE);
  const bumpCanvas = makeCanvas(SIZE, SIZE);
  const roughCanvas = makeCanvas(SIZE, SIZE);

  const mapCtx = mapCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');
  const roughCtx = roughCanvas.getContext('2d');

  const mapImg = mapCtx.createImageData(SIZE, SIZE);
  const bumpImg = bumpCtx.createImageData(SIZE, SIZE);
  const roughImg = roughCtx.createImageData(SIZE, SIZE);

  const md = mapImg.data;
  const bd = bumpImg.data;
  const rd = roughImg.data;

  const rng = createRng(seed);

  // Seamless periodic noise fields for authentic American black walnut grain & pores
  const warpNoise = createPeriodicNoise(8, 24, seed + 101);
  const grainNoise = createPeriodicNoise(16, 96, seed + 211);
  const poreNoise = createPeriodicNoise(32, 256, seed + 307);
  const toneNoise = createPeriodicNoise(4, 24, seed + 409);

  // Curated American walnut stave tone archetypes (espresso -> chocolate -> golden heartwood)
  const toneArchetypes = [
    { luma: 0.68, dr: -3, dg: -4, db: -3, weight: 0.14 }, // deep espresso-walnut
    { luma: 0.78, dr: -1, dg: -4, db: 2, weight: 0.13 },  // dark purplish-umber walnut
    { luma: 0.89, dr: 2, dg: -2, db: -3, weight: 0.18 },  // roasted chocolate walnut
    { luma: 1.00, dr: 2, dg: 0, db: -1, weight: 0.21 },   // classic walnut heartwood
    { luma: 1.12, dr: 6, dg: 2, db: -3, weight: 0.16 },   // warm chestnut-chocolate walnut
    { luma: 1.26, dr: 11, dg: 6, db: -1, weight: 0.12 },  // golden-brown heartwood
    { luma: 1.38, dr: 14, dg: 9, db: 2, weight: 0.06 },   // warm honey-walnut heartwood accent
  ];

  const pickToneIdx = (avoidA, avoidB) => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const roll = rng();
      let acc = 0;
      let chosen = 3;
      for (let i = 0; i < toneArchetypes.length; i++) {
        acc += toneArchetypes[i].weight;
        if (roll <= acc) {
          chosen = i;
          break;
        }
      }
      if (chosen !== avoidA && chosen !== avoidB) return chosen;
    }
    return (avoidA + 2) % toneArchetypes.length;
  };

  // Scale chroma offsets gently with base luminance so custom tints stay natural
  const baseLuma = (0.299 * baseRgb.r + 0.587 * baseRgb.g + 0.114 * baseRgb.b) / 255;
  const chromaScale = clamp(baseLuma / 0.27, 0.55, 1.35);

  // Well-staggered starting offsets for all 12 staves (including wrap row 11 -> 0)
  const baseOffsets = [0.06, 0.27, 0.14, 0.34, 0.03, 0.23, 0.11, 0.31, 0.19, 0.08, 0.29, 0.16];
  const rows = [];

  for (let r = 0; r < STAVES; r++) {
    const segCount = (r % 3 === 1) ? 2 : 3;
    const j0 = Math.floor((((baseOffsets[r] + (rng() - 0.5) * 0.035) % 1) + 1) % 1 * SIZE);
    let joints;
    if (segCount === 2) {
      const j1 = (j0 + Math.floor(SIZE * (0.44 + rng() * 0.12))) % SIZE;
      joints = [j0, j1].sort((a, b) => a - b);
    } else {
      const len0 = Math.floor(SIZE * (0.28 + rng() * 0.10));
      const len1 = Math.floor(SIZE * (0.29 + rng() * 0.10));
      const j1 = (j0 + len0) % SIZE;
      const j2 = (j1 + len1) % SIZE;
      joints = [j0, j1, j2].sort((a, b) => a - b);
    }

    const segments = [];
    for (let s = 0; s < joints.length; s++) {
      const avoidPrev = s > 0 ? segments[s - 1].toneIdx : -1;
      const avoidWrap = s === joints.length - 1 ? segments[0].toneIdx : -1;
      const toneIdx = pickToneIdx(avoidPrev, avoidWrap);
      const arch = toneArchetypes[toneIdx];
      const jitter = 1.0 + (rng() - 0.5) * 0.08;
      segments.push({
        start: joints[s],
        toneIdx,
        lumaShift: arch.luma * jitter,
        dr: arch.dr * chromaScale + (rng() - 0.5) * 3.0,
        dg: arch.dg * chromaScale + (rng() - 0.5) * 2.0,
        db: arch.db * chromaScale + (rng() - 0.5) * 2.0,
        phaseX: rng() * 16,
        phaseY: rng() * 48,
        ringFreq: 0.42 + rng() * 0.34,
        archAmp: 1.6 + rng() * 3.2,
        grainSlope: (rng() - 0.5) * 0.028,
        contrast: 0.85 + rng() * 0.35,
        roughBias: (rng() - 0.5) * 0.10, // subtle quartersawn vs flatsawn oil absorption
      });
    }

    rows.push({ joints, segments });
  }

  // Crisp 5-tooth interlocking finger-joint geometry along each stave height
  const TEETH = 5.0;
  const FINGER_AMP = 3.2; // ±1.6 px micro-finger-joint tooth amplitude
  const FINGER_SLOPE = (2.0 * FINGER_AMP * TEETH) / STAVE_H;
  const INV_FINGER_HYPOT = 1.0 / Math.hypot(1.0, FINGER_SLOPE);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    const staveFloat = v * STAVES;
    const staveIdx = Math.min(STAVES - 1, Math.floor(staveFloat));
    const yInStavePx = (staveFloat - staveIdx) * STAVE_H;
    const distH = Math.min(yInStavePx, STAVE_H - yInStavePx);
    const row = rows[staveIdx];
    const joints = row.joints;
    const nJoints = joints.length;

    // Interlocking triangular tooth displacement for finger-joint end seams
    const toothPhase = (yInStavePx / STAVE_H) * TEETH;
    const tri = 2.0 * Math.abs(toothPhase - Math.floor(toothPhase + 0.5)) - 0.5; // [-0.5, +0.5]
    const fingerOffset = tri * FINGER_AMP;

    const horizSeamT = 1.0 - smoothstep(0.45, 1.65, distH);
    const shoulderHighlight = yInStavePx >= 1.5 && yInStavePx < 2.7 ? 1.018 : 1.0;
    const rowOffset = y * SIZE;

    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;

      // Wrap-safe shifted X coordinate following the finger-joint tooth profile
      let xShifted = x - fingerOffset;
      if (xShifted < 0) xShifted += SIZE;
      else if (xShifted >= SIZE) xShifted -= SIZE;

      // Determine which walnut lamella owns this pixel
      let segIdx = nJoints - 1;
      for (let i = 0; i < nJoints - 1; i++) {
        if (xShifted >= joints[i] && xShifted < joints[i + 1]) {
          segIdx = i;
          break;
        }
      }
      const seg = row.segments[segIdx];

      // Continuous unwrapped distance from lamella start joint (seamless across x = 511 -> 0)
      const xWithinSeg = xShifted >= seg.start
        ? (xShifted - seg.start)
        : (xShifted + SIZE - seg.start);

      // True perpendicular distance to nearest finger-joint end seam
      let minDx = SIZE;
      for (let i = 0; i < nJoints; i++) {
        let dx = Math.abs(xShifted - joints[i]);
        if (dx > 256) dx = SIZE - dx;
        if (dx < minDx) minDx = dx;
      }
      const distV = minDx * INV_FINGER_HYPOT;
      const fingerSeamT = 1.0 - smoothstep(0.4, 1.45, distV);

      // Fine longitudinal American walnut wood grain inside this individual stave
      const warp = (warpNoise(u * 8 + seg.phaseX, v * 24 + seg.phaseY) - 0.5) * seg.archAmp;
      const yGrain = yInStavePx + xWithinSeg * seg.grainSlope + warp;
      const grainPerturb = grainNoise(u * 16 + seg.phaseX, v * 96 + seg.phaseY);
      const ringWave = Math.sin(yGrain * seg.ringFreq + grainPerturb * 2.4);
      const latewood = Math.pow(0.5 + 0.5 * ringWave, 1.55);

      const fineFiber = grainNoise(u * 16 + seg.phaseX * 0.6, (yGrain / SIZE) * 96 + seg.phaseY);
      const poreSample = poreNoise(u * 32 + seg.phaseX, v * 256 + seg.phaseY * 2);
      const poreGroove = poreSample < 0.14 ? (0.14 - poreSample) / 0.14 : 0;
      const chatoyance = (toneNoise(u * 4 + seg.phaseX * 0.5, v * 24 + seg.phaseY) - 0.5) * 0.10;

      // Combine stave tone, dark latewood streaks, silky fibers, and open walnut pores
      let shade = seg.lumaShift + chatoyance;
      shade -= (latewood - 0.38) * 0.19 * seg.contrast;
      shade += (fineFiber - 0.5) * 0.085;
      shade -= poreGroove * 0.16;
      shade *= shoulderHighlight;

      // Hand-oiled satin micro-relief & roughness modulation
      let bumpH = 0.60 - (latewood - 0.38) * 0.10 + (fineFiber - 0.5) * 0.10 - poreGroove * 0.28;
      let roughVal = 0.87 + seg.roughBias - (latewood - 0.38) * 0.11 - chatoyance * 0.35 + poreGroove * 0.16;

      // Apply subtle horizontal stave glue seam & crisp finger-joint end seam
      if (horizSeamT > 0.001) {
        shade *= lerp(1.0, 0.72, horizSeamT);
        bumpH = lerp(bumpH, 0.26, horizSeamT);
        roughVal = lerp(roughVal, 0.94, horizSeamT);
      }
      if (fingerSeamT > 0.001) {
        shade *= lerp(1.0, 0.66, fingerSeamT);
        bumpH = lerp(bumpH, 0.22, fingerSeamT);
        roughVal = lerp(roughVal, 0.96, fingerSeamT);
      }

      const grainWarm = -(latewood - 0.38) * 4.5;
      const idx = (rowOffset + x) << 2;
      md[idx] = clampByte(baseRgb.r * shade + seg.dr + grainWarm * 0.75);
      md[idx + 1] = clampByte(baseRgb.g * shade + seg.dg + grainWarm * 0.35);
      md[idx + 2] = clampByte(baseRgb.b * shade + seg.db - grainWarm * 0.30);
      md[idx + 3] = 255;

      const bv = clampByte(clamp(bumpH, 0.06, 0.96) * 255);
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;

      const rv = clampByte(clamp(roughVal, 0.72, 1.0) * 255);
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  return { map: mapCanvas, bumpMap: bumpCanvas, roughnessMap: roughCanvas };
}

/**
 * Creates a seamless IKEA KARLBY walnut butcher-block PBR material with
 * 12 staggered narrow horizontal walnut staves, rich American walnut color
 * variation, fine longitudinal wood grain, crisp finger-joint end seams,
 * subtle horizontal glue seams, and a hand-oiled satin sheen.
 *
 * @param {string|number|THREE.Color} [hexColor='#5e3e27']
 * @param {object} [opts]
 * @returns {THREE.MeshStandardMaterial}
 */
export function createButcherBlockMaterial(hexColor = '#5e3e27', opts = {}) {
  const base = parseSrgbColor(hexColor, '#5e3e27');
  const [repeatX, repeatY] = resolveRepeat(opts, 1, 1);
  const rotate90 = Boolean(opts.rotate90);

  const visualKey = `butcherBlock:${base.hex}`;
  const textures = getCachedTextureSet(
    visualKey,
    () => buildButcherBlockCanvases(base, hashString(visualKey)),
    {
      srgbKeys: ['map'],
      repeatX,
      repeatY,
      rotate90,
      plain: { map: base.hex },
      anisotropy: 8,
    }
  );

  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: opts.bumpScale ?? 0.0045,
    roughnessMap: textures.roughnessMap,
    roughness: opts.roughness ?? 0.36,
    metalness: opts.metalness ?? 0.04,
    envMapIntensity: opts.envMapIntensity ?? 0.72,
  });
}

// ---------------------------------------------------------------------------
// 4. Woven Upholstery Linen & Low-Pile Rug Fabric Material
// ---------------------------------------------------------------------------

function buildFabricCanvases(baseRgb, isPile, seed) {
  const SIZE = 256;

  const mapCanvas = makeCanvas(SIZE, SIZE);
  const bumpCanvas = makeCanvas(SIZE, SIZE);
  const mapCtx = mapCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');

  const mapImg = mapCtx.createImageData(SIZE, SIZE);
  const bumpImg = bumpCtx.createImageData(SIZE, SIZE);
  const md = mapImg.data;
  const bd = bumpImg.data;

  const rng = createRng(seed);

  if (isPile) {
    // Soft speckled low-pile wool / bouclé rug texture
    const broadPile = createPeriodicNoise(8, 8, seed + 11);
    const tuftMid = createPeriodicNoise(32, 32, seed + 29);
    const tuftFine = createPeriodicNoise(64, 64, seed + 53);
    const fiberMicro = createPeriodicNoise(128, 128, seed + 97);

    for (let y = 0; y < SIZE; y++) {
      const v = y / SIZE;
      const rowOffset = y * SIZE;
      for (let x = 0; x < SIZE; x++) {
        const u = x / SIZE;

        const nBroad = broadPile(u * 8, v * 8);
        const nMid = tuftMid(u * 32, v * 32);
        const nFine = tuftFine(u * 64, v * 64);
        const nMicro = fiberMicro(u * 128, v * 128);
        const fleck = rng();

        // Heathered low-pile wool mottling + soft tuft pockets
        let shade = 0.94 + (nBroad - 0.5) * 0.08 + (nMid - 0.5) * 0.11 + (nFine - 0.5) * 0.12 + (nMicro - 0.5) * 0.09;
        // Occasional soft natural lighter/darker wool speckles
        if (fleck > 0.92) shade += 0.07;
        else if (fleck < 0.07) shade -= 0.08;

        const warmTint = (nFine - 0.5) * 4.5;
        const idx = (rowOffset + x) << 2;
        md[idx] = clampByte(baseRgb.r * shade + warmTint);
        md[idx + 1] = clampByte(baseRgb.g * shade + warmTint * 0.4);
        md[idx + 2] = clampByte(baseRgb.b * shade - warmTint * 0.7);
        md[idx + 3] = 255;

        const bumpH = clamp(
          0.5 + (nMid - 0.5) * 0.34 + (nFine - 0.5) * 0.42 + (nMicro - 0.5) * 0.24,
          0.05,
          0.98
        );
        const bv = clampByte(bumpH * 255);
        bd[idx] = bv;
        bd[idx + 1] = bv;
        bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
  } else {
    // Crisp cross-hatch woven linen / Scandinavian upholstery weave (64 threads/tile = 4px/thread)
    const THREAD_PX = 4;
    const NUM_THREADS = SIZE / THREAD_PX; // 64

    const warpTone = new Float32Array(NUM_THREADS);
    const weftTone = new Float32Array(NUM_THREADS);
    const warpWarm = new Float32Array(NUM_THREADS);
    const weftWarm = new Float32Array(NUM_THREADS);

    for (let i = 0; i < NUM_THREADS; i++) {
      warpTone[i] = 1.0 + (rng() - 0.5) * 0.075;
      weftTone[i] = 0.985 + (rng() - 0.5) * 0.075;
      warpWarm[i] = (rng() - 0.5) * 3.5;
      weftWarm[i] = (rng() - 0.5) * 3.5;
    }

    const slubNoise = createPeriodicNoise(16, 16, seed + 41);
    const microFuzz = createPeriodicNoise(64, 64, seed + 83);

    for (let y = 0; y < SIZE; y++) {
      const v = y / SIZE;
      const weftIdx = y >> 2;
      const fy = (y & 3) / THREAD_PX; // 0, 0.25, 0.5, 0.75
      // Cylindrical yarn cross-section across thread width
      const weftProfile = Math.sin(((fy + 0.125) / 1.0) * Math.PI);
      const rowOffset = y * SIZE;

      for (let x = 0; x < SIZE; x++) {
        const u = x / SIZE;
        const warpIdx = x >> 2;
        const fx = (x & 3) / THREAD_PX;
        const warpProfile = Math.sin(((fx + 0.125) / 1.0) * Math.PI);

        // Classic basket/linen alternating over-under crossing
        const warpOnTop = ((warpIdx + weftIdx) & 1) === 0;
        const slub = (slubNoise(u * 16, v * 16) - 0.5) * 0.05;
        const fuzz = (microFuzz(u * 64, v * 64) - 0.5) * 0.04;

        let crown;
        let yarnTone;
        let yarnWarm;
        if (warpOnTop) {
          // Along-thread dip at edges where it dives under neighboring weft
          const alongArch = 0.72 + 0.28 * Math.sin(((fy + 0.125) / 1.0) * Math.PI);
          crown = warpProfile * alongArch;
          yarnTone = warpTone[warpIdx];
          yarnWarm = warpWarm[warpIdx];
        } else {
          const alongArch = 0.72 + 0.28 * Math.sin(((fx + 0.125) / 1.0) * Math.PI);
          crown = weftProfile * alongArch;
          yarnTone = weftTone[weftIdx];
          yarnWarm = weftWarm[weftIdx];
        }

        // Subtle crevice shading between threads
        const shade = yarnTone * (0.90 + crown * 0.14) + slub + fuzz;
        const idx = (rowOffset + x) << 2;
        md[idx] = clampByte(baseRgb.r * shade + yarnWarm);
        md[idx + 1] = clampByte(baseRgb.g * shade + yarnWarm * 0.3);
        md[idx + 2] = clampByte(baseRgb.b * shade - yarnWarm * 0.6);
        md[idx + 3] = 255;

        const bumpH = clamp(0.18 + crown * 0.74 + fuzz * 1.4, 0.05, 0.98);
        const bv = clampByte(bumpH * 255);
        bd[idx] = bv;
        bd[idx + 1] = bv;
        bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return { map: mapCanvas, bumpMap: bumpCanvas };
}

/**
 * Creates a physical fabric material (fine woven linen/upholstery or low-pile rug)
 * with realistic cloth sheen.
 *
 * @param {string|number|THREE.Color} [hexColor='#cfc2ae']
 * @param {object} [opts]
 * @returns {THREE.MeshPhysicalMaterial}
 */
export function createFabricMaterial(hexColor = '#cfc2ae', opts = {}) {
  const base = parseSrgbColor(hexColor, '#cfc2ae');
  const isPile = Boolean(opts.pile);
  const [repeatX, repeatY] = resolveRepeat(opts, 4, 4);

  const visualKey = `fabric:${isPile ? 'pile' : 'weave'}:${base.hex}`;
  const textures = getCachedTextureSet(
    visualKey,
    () => buildFabricCanvases(base, isPile, hashString(visualKey)),
    {
      srgbKeys: ['map'],
      repeatX,
      repeatY,
      plain: { map: base.hex, roughnessMap: null },
      anisotropy: 8,
    }
  );

  // Soft slightly lightened sheen color matching physical textile grazing bounce
  const sheenColor = base.color.clone().lerp(new THREE.Color(0xfaf8f5), 0.35);

  const params = {
    color: 0xffffff,
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: opts.bumpScale ?? 0.012,
    roughness: opts.roughness ?? 0.92,
    metalness: 0.0,
    sheen: opts.sheen ?? 0.55,
    sheenRoughness: opts.sheenRoughness ?? 0.78,
    sheenColor,
    envMapIntensity: opts.envMapIntensity ?? 0.35,
  };

  if (opts.side !== undefined) params.side = opts.side;
  if (opts.transparent !== undefined) params.transparent = opts.transparent;
  if (opts.opacity !== undefined) params.opacity = opts.opacity;

  return new THREE.MeshPhysicalMaterial(params);
}

// ---------------------------------------------------------------------------
// 5. Architectural Plaster / Fine Roller & Textured Wallpaper Material
// ---------------------------------------------------------------------------

function buildPlasterCanvases(textured, seed) {
  const SIZE = 256;

  const bumpCanvas = makeCanvas(SIZE, SIZE);
  const roughCanvas = makeCanvas(SIZE, SIZE);
  const bumpCtx = bumpCanvas.getContext('2d');
  const roughCtx = roughCanvas.getContext('2d');

  const bumpImg = bumpCtx.createImageData(SIZE, SIZE);
  const roughImg = roughCtx.createImageData(SIZE, SIZE);
  const bd = bumpImg.data;
  const rd = roughImg.data;

  // Periodic multi-scale plaster / paint roller micro-texture
  const trowelLow = createPeriodicNoise(4, 4, seed + 13);
  const rollerMid = createPeriodicNoise(24, 24, seed + 47);
  const mineralFine = createPeriodicNoise(64, 64, seed + 89);

  const TWO_PI = Math.PI * 2;

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    const rowOffset = y * SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;

      const low = trowelLow(u * 4, v * 4) - 0.5;
      const mid = rollerMid(u * 24, v * 24) - 0.5;
      const fine = mineralFine(u * 64, v * 64) - 0.5;

      let height;
      let roughVal;

      if (textured) {
        // Subtle Dutch woven renovlies / glasvlies wallpaper grain
        const weaveX = Math.sin(u * 64 * TWO_PI);
        const weaveY = Math.sin(v * 64 * TWO_PI);
        const crossWeave = (weaveX * weaveY) * 0.5 + (weaveX + weaveY) * 0.12;
        height = 0.5 + crossWeave * 0.22 + low * 0.14 + mid * 0.18 + fine * 0.10;
        roughVal = 0.94 + crossWeave * 0.04 + low * 0.06 + mid * 0.04;
      } else {
        // Ultra-subtle architectural latex roller & smooth plaster micro-relief
        height = 0.5 + low * 0.22 + mid * 0.24 + fine * 0.14;
        roughVal = 0.94 + low * 0.08 + mid * 0.05 + fine * 0.03;
      }

      const idx = (rowOffset + x) << 2;
      const bv = clampByte(clamp(height, 0.1, 0.9) * 255);
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;

      const rv = clampByte(clamp(roughVal, 0.86, 1.0) * 255);
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }

  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  return { bumpMap: bumpCanvas, roughnessMap: roughCanvas };
}

/**
 * Creates a refined matte architectural plaster / painted drywall material
 * (or subtle woven wallpaper when `opts.textured === true`).
 *
 * @param {string|number|THREE.Color} [hexColor='#f2efe9']
 * @param {object} [opts]
 * @returns {THREE.MeshStandardMaterial}
 */
export function createPlasterMaterial(hexColor = '#f2efe9', opts = {}) {
  const base = parseSrgbColor(hexColor, '#f2efe9');
  const textured = Boolean(opts.textured);
  const [repeatX, repeatY] = resolveRepeat(opts, 4, 4);

  const visualKey = `plaster:${textured ? 'woven' : 'smooth'}`;
  const textures = getCachedTextureSet(
    visualKey,
    () => buildPlasterCanvases(textured, hashString(visualKey)),
    {
      srgbKeys: [],
      repeatX,
      repeatY,
      anisotropy: 8,
    }
  );

  return new THREE.MeshStandardMaterial({
    color: base.color,
    bumpMap: textures.bumpMap,
    bumpScale: opts.bumpScale ?? (textured ? 0.005 : 0.003),
    roughnessMap: textures.roughnessMap,
    roughness: opts.roughness ?? 0.88,
    metalness: opts.metalness ?? 0.01,
    envMapIntensity: opts.envMapIntensity ?? 0.28,
  });
}

// ---------------------------------------------------------------------------
// 6. Glossy Ceramic Wall Tile & Satin Matte Floor Tile Material
// ---------------------------------------------------------------------------

function buildTileCanvases(tileRgb, groutRgb, isFloor, tileBaseRoughness, seed) {
  const SIZE = 512;
  const GRID = 4; // 4×4 square tiles per 512px texture (~200×200 mm architectural feel)
  const PITCH = SIZE / GRID; // 128 px per tile
  const GROUT_HALF = 2.0; // 4 px total recessed grout line
  const BEVEL_END = 5.2; // 3.2 px smooth ceramic cushioned edge

  const mapCanvas = makeCanvas(SIZE, SIZE);
  const bumpCanvas = makeCanvas(SIZE, SIZE);
  const roughCanvas = makeCanvas(SIZE, SIZE);
  const coatCanvas = makeCanvas(SIZE, SIZE);

  const mapCtx = mapCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');
  const roughCtx = roughCanvas.getContext('2d');
  const coatCtx = coatCanvas.getContext('2d');

  const mapImg = mapCtx.createImageData(SIZE, SIZE);
  const bumpImg = bumpCtx.createImageData(SIZE, SIZE);
  const roughImg = roughCtx.createImageData(SIZE, SIZE);
  const coatImg = coatCtx.createImageData(SIZE, SIZE);

  const md = mapImg.data;
  const bd = bumpImg.data;
  const rd = roughImg.data;
  const cd = coatImg.data;

  const rng = createRng(seed);

  // Subtle kiln-batch per-tile tonal variation across all 16 tiles
  const tileTones = [];
  for (let i = 0; i < GRID * GRID; i++) {
    tileTones.push({
      luma: 1.0 + (rng() - 0.5) * (isFloor ? 0.045 : 0.028),
      warm: (rng() - 0.5) * 2.4,
      phaseX: rng() * 6.28,
      phaseY: rng() * 6.28,
    });
  }

  const glazeWave = createPeriodicNoise(8, 8, seed + 23);
  const floorSpeckle = createPeriodicNoise(64, 64, seed + 59);
  const groutGrain = createPeriodicNoise(128, 128, seed + 97);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    const ty = y >> 7; // Math.floor(y / 128)
    const ly = y & 127; // 0..127
    const distY = Math.min(ly, PITCH - 1 - ly);
    const rowOffset = y * SIZE;

    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const tx = x >> 7;
      const lx = x & 127;
      const distX = Math.min(lx, PITCH - 1 - lx);
      const edgeDist = Math.min(distX, distY);

      const tile = tileTones[ty * GRID + tx];
      const idx = (rowOffset + x) << 2;

      // Blend factor: 0 inside grout bed, 1 on flat ceramic tile face
      const tileMask = smoothstep(GROUT_HALF - 0.4, GROUT_HALF + 0.8, edgeDist);
      const bevelT = smoothstep(GROUT_HALF, BEVEL_END, edgeDist);

      // Ceramic tile face appearance
      const wave = (glazeWave(u * 8, v * 8) - 0.5) * 0.022;
      const kilnRipple = Math.sin(lx * 0.05 + tile.phaseX) * Math.cos(ly * 0.05 + tile.phaseY) * 0.012;
      const porcelainGrain = isFloor ? (floorSpeckle(u * 64, v * 64) - 0.5) * 0.045 : 0;

      // Slight cushioned bevel shadowing near the grout edge
      const bevelShade = lerp(0.92, 1.0, bevelT);
      const tileShade = (tile.luma + wave + porcelainGrain) * bevelShade;

      const tr = tileRgb.r * tileShade + tile.warm;
      const tg = tileRgb.g * tileShade + tile.warm * 0.25;
      const tb = tileRgb.b * tileShade - tile.warm * 0.55;

      // Sandy recessed grout appearance
      const gGrain = (groutGrain(u * 128, v * 128) - 0.5) * 0.12;
      const groutDepthShade = lerp(0.90, 0.98, smoothstep(0, GROUT_HALF, edgeDist));
      const gr = groutRgb.r * (groutDepthShade + gGrain);
      const gg = groutRgb.g * (groutDepthShade + gGrain);
      const gb = groutRgb.b * (groutDepthShade + gGrain);

      md[idx] = clampByte(lerp(gr, tr, tileMask));
      md[idx + 1] = clampByte(lerp(gg, tg, tileMask));
      md[idx + 2] = clampByte(lerp(gb, tb, tileMask));
      md[idx + 3] = 255;

      // Bump height: recessed sandy grout (~0.16) -> rounded ceramic cushion -> subtly rippled face (~0.90)
      const groutBump = 0.15 + gGrain * 0.35;
      const faceBump = 0.90 + kilnRipple * 1.4 + wave * 0.6 + porcelainGrain * 0.4;
      const tileEdgeBump = lerp(0.42, faceBump, bevelT);
      const bumpH = lerp(groutBump, tileEdgeBump, tileMask);
      const bv = clampByte(clamp(bumpH, 0.04, 0.98) * 255);
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;

      // True PBR roughness: glossy ceramic face (~0.12–0.16) or satin floor (~0.42) vs matte cement grout (~0.88)
      const faceRough = clamp(tileBaseRoughness + wave * 0.8 + porcelainGrain * 0.5, 0.08, 0.65);
      const groutRough = clamp(0.88 + gGrain * 0.35, 0.82, 0.96);
      const roughVal = lerp(groutRough, faceRough, tileMask);
      const rv = clampByte(roughVal * 255);
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;

      // Clearcoat mask: full ceramic glaze on tile faces, zero glaze in grout lines
      const cv = clampByte(tileMask * 255);
      cd[idx] = cv;
      cd[idx + 1] = cv;
      cd[idx + 2] = cv;
      cd[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  coatCtx.putImageData(coatImg, 0, 0);

  return {
    map: mapCanvas,
    bumpMap: bumpCanvas,
    roughnessMap: roughCanvas,
    clearcoatMap: coatCanvas,
  };
}

/**
 * Creates a physical ceramic square tile material (4×4 grid = 200×200 mm feel)
 * with glossy ceramic faces and matte recessed grout lines, or satin matte
 * porcelain floor tiles when `opts.isFloor === true`.
 *
 * @param {object} [opts]
 * @returns {THREE.MeshPhysicalMaterial}
 */
export function createTileMaterial(opts = {}) {
  const options = typeof opts === 'string' ? { hexColor: opts } : (opts || {});
  const isFloor = Boolean(options.isFloor);
  const tileBase = parseSrgbColor(options.hexColor, '#f6f7f5');
  const groutBase = parseSrgbColor(options.groutColor, '#c8cdd2');
  const [repeatX, repeatY] = resolveRepeat(options, 4, 2.5);

  // Target tile-face roughness encoded directly into roughnessMap (with mat.roughness = 1.0)
  // so tile faces stay glossy (~0.14 / 0.16) or satin (~0.42) while grout lines stay truly matte (~0.88)
  const tileFaceRoughness = options.roughness ?? (isFloor ? 0.42 : 0.14);

  const visualKey = `tile:${isFloor ? 'floor' : 'wall'}:${tileBase.hex}:${groutBase.hex}:r=${tileFaceRoughness.toFixed(2)}`;
  const textures = getCachedTextureSet(
    visualKey,
    () => buildTileCanvases(tileBase, groutBase, isFloor, tileFaceRoughness, hashString(visualKey)),
    {
      srgbKeys: ['map'],
      repeatX,
      repeatY,
      anisotropy: 8,
    }
  );

  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: options.bumpScale ?? (isFloor ? 0.009 : 0.007),
    roughnessMap: textures.roughnessMap,
    roughness: 1.0,
    metalness: 0.02,
    clearcoat: options.clearcoat ?? (isFloor ? 0.25 : 0.85),
    clearcoatRoughness: options.clearcoatRoughness ?? (isFloor ? 0.22 : 0.09),
    clearcoatMap: textures.clearcoatMap,
    envMapIntensity: options.envMapIntensity ?? 0.85,
  });
}

// ---------------------------------------------------------------------------
// 7. Directional Brushed Metal Material
// ---------------------------------------------------------------------------

function buildBrushedMetalCanvases(seed) {
  const SIZE = 256;

  const roughCanvas = makeCanvas(SIZE, SIZE);
  const bumpCanvas = makeCanvas(SIZE, SIZE);
  const roughCtx = roughCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');

  const roughImg = roughCtx.createImageData(SIZE, SIZE);
  const bumpImg = bumpCtx.createImageData(SIZE, SIZE);
  const rd = roughImg.data;
  const bd = bumpImg.data;

  // Strongly anisotropic periodic noises (long along X, hairline-fine along Y)
  const broadBands = createPeriodicNoise(2, 32, seed + 19);
  const midStreaks = createPeriodicNoise(4, 128, seed + 53);
  const fineHairlines = createPeriodicNoise(8, 256, seed + 109);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    const rowOffset = y * SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;

      const b1 = broadBands(u * 2, v * 32);
      const b2 = midStreaks(u * 4, v * 128);
      const b3 = fineHairlines(u * 8, v * 256);

      const streak = b1 * 0.28 + b2 * 0.42 + b3 * 0.30; // [0..1]

      const idx = (rowOffset + x) << 2;
      // Modulate material.roughness smoothly between 72% and 100%
      const rv = clampByte(lerp(0.72, 1.0, streak) * 255);
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;

      const bv = clampByte(lerp(0.28, 0.72, streak) * 255);
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;
    }
  }

  roughCtx.putImageData(roughImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return { roughnessMap: roughCanvas, bumpMap: bumpCanvas };
}

/**
 * Creates a directional brushed metal PBR material (stainless steel,
 * brushed aluminum, hardware, appliances).
 *
 * @param {string|number|THREE.Color} [hexColor='#c8cdd3']
 * @param {object} [opts]
 * @returns {THREE.MeshStandardMaterial}
 */
export function createBrushedMetalMaterial(hexColor = '#c8cdd3', opts = {}) {
  const base = parseSrgbColor(hexColor, '#c8cdd3');
  const [repeatX, repeatY] = resolveRepeat(opts, 2, 2);
  const rotate90 = Boolean(opts.rotate90);

  const visualKey = 'brushedMetal:directional';
  const textures = getCachedTextureSet(
    visualKey,
    () => buildBrushedMetalCanvases(hashString(visualKey)),
    {
      srgbKeys: [],
      repeatX,
      repeatY,
      rotate90,
      anisotropy: 8,
    }
  );

  return new THREE.MeshStandardMaterial({
    color: base.color,
    metalness: opts.metalness ?? 0.86,
    roughness: opts.roughness ?? 0.26,
    roughnessMap: textures.roughnessMap,
    bumpMap: textures.bumpMap,
    bumpScale: opts.bumpScale ?? 0.003,
    envMapIntensity: opts.envMapIntensity ?? 1.15,
  });
}

// ---------------------------------------------------------------------------
// 8. Troweled Concrete Slab & Balcony Concrete Material
// ---------------------------------------------------------------------------

function buildConcreteCanvases(baseRgb, seed) {
  const SIZE = 256;

  const mapCanvas = makeCanvas(SIZE, SIZE);
  const bumpCanvas = makeCanvas(SIZE, SIZE);
  const mapCtx = mapCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');

  const mapImg = mapCtx.createImageData(SIZE, SIZE);
  const bumpImg = bumpCtx.createImageData(SIZE, SIZE);
  const md = mapImg.data;
  const bd = bumpImg.data;

  const rng = createRng(seed);

  // Seamless periodic concrete screed & aggregate noise octaves
  const cloudLow = createPeriodicNoise(4, 4, seed + 17);
  const trowelMid = createPeriodicNoise(10, 10, seed + 41);
  const gritMed = createPeriodicNoise(32, 32, seed + 79);
  const sandFine = createPeriodicNoise(96, 96, seed + 131);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    const rowOffset = y * SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;

      const cLow = cloudLow(u * 4, v * 4) - 0.5;
      // Subtle domain-warped trowel sweep
      const cMid = trowelMid(u * 10 + cLow * 1.4, v * 10 - cLow * 1.1) - 0.5;
      const cGrit = gritMed(u * 32, v * 32) - 0.5;
      const cSand = sandFine(u * 96, v * 96) - 0.5;

      // Occasional tiny mineral aggregate flecks & subtle pores
      const spec = rng();
      let speckShade = 0;
      let speckBump = 0;
      if (spec > 0.985) {
        speckShade = 0.055; // tiny pale quartz grain
        speckBump = 0.08;
      } else if (spec < 0.012) {
        speckShade = -0.095; // tiny concrete pinhole
        speckBump = -0.22;
      }

      const shade = 1.0 + cLow * 0.12 + cMid * 0.08 + cGrit * 0.055 + cSand * 0.045 + speckShade;
      const warmDrift = cLow * 3.0;

      const idx = (rowOffset + x) << 2;
      md[idx] = clampByte(baseRgb.r * shade + warmDrift);
      md[idx + 1] = clampByte(baseRgb.g * shade + warmDrift * 0.5);
      md[idx + 2] = clampByte(baseRgb.b * shade - warmDrift * 0.6);
      md[idx + 3] = 255;

      const bumpH = clamp(0.54 + cLow * 0.14 + cMid * 0.16 + cGrit * 0.20 + cSand * 0.22 + speckBump, 0.06, 0.95);
      const bv = clampByte(bumpH * 255);
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return { map: mapCanvas, bumpMap: bumpCanvas };
}

/**
 * Creates a subtle troweled sand-cement / precast concrete slab material.
 *
 * @param {string|number|THREE.Color} [hexColor='#9b9a96']
 * @param {object} [opts]
 * @returns {THREE.MeshStandardMaterial}
 */
export function createConcreteMaterial(hexColor = '#9b9a96', opts = {}) {
  const base = parseSrgbColor(hexColor, '#9b9a96');
  const [repeatX, repeatY] = resolveRepeat(opts, 4, 4);

  const visualKey = `concrete:${base.hex}`;
  const textures = getCachedTextureSet(
    visualKey,
    () => buildConcreteCanvases(base, hashString(visualKey)),
    {
      srgbKeys: ['map'],
      repeatX,
      repeatY,
      anisotropy: 8,
    }
  );

  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: opts.bumpScale ?? 0.008,
    roughness: opts.roughness ?? 0.90,
    metalness: opts.metalness ?? 0.02,
    envMapIntensity: opts.envMapIntensity ?? 0.25,
  });
}

// ---------------------------------------------------------------------------
// 9. Authentic Dutch Warm Red-Brown Brick Masonry Facade Material
// ---------------------------------------------------------------------------

function buildBrickCanvases(mortarRgb, seed) {
  const SIZE = 512;
  const COURSES = 16; // 32 px per course -> authentic Waalformaat scale with repeat [6, 4]
  const BRICKS_PER_ROW = 4; // 128 px per brick pitch (~4.5:1 Dutch Waalformaat brick face)
  const COURSE_H = SIZE / COURSES; // 32
  const BRICK_W = SIZE / BRICKS_PER_ROW; // 128
  const MORTAR_H = 5;
  const MORTAR_V = 5;

  const mapCanvas = makeCanvas(SIZE, SIZE);
  const bumpCanvas = makeCanvas(SIZE, SIZE);
  const mapCtx = mapCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');

  const mapImg = mapCtx.createImageData(SIZE, SIZE);
  const bumpImg = bumpCtx.createImageData(SIZE, SIZE);
  const md = mapImg.data;
  const bd = bumpImg.data;

  const rng = createRng(seed);

  // Curated Dutch handvorm red-brown / terracotta / umber / dark-clinker palette
  // matching the neighboring Land van Djept masonry facade
  const brickPalette = [
    [156, 82, 58],   // warm terracotta red-brown
    [164, 90, 63],   // sun-baked clay terracotta
    [140, 71, 51],   // classic Dutch russet red-brown
    [146, 82, 60],   // warm sienna brick
    [124, 72, 54],   // earthy umber brown
    [112, 69, 54],   // muted warm brown
    [172, 104, 72],  // occasional warm ochre-terracotta
    [82, 56, 46],    // sintered dark-clinker manganese brown
    [94, 60, 48],    // dark kiln-flashed clinker
  ];
  const paletteWeights = [0.18, 0.14, 0.17, 0.14, 0.12, 0.09, 0.05, 0.06, 0.05];

  const pickBrickRgb = () => {
    const roll = rng();
    let acc = 0;
    for (let i = 0; i < paletteWeights.length; i++) {
      acc += paletteWeights[i];
      if (roll <= acc) return brickPalette[i];
    }
    return brickPalette[0];
  };

  // Pre-generate per-brick color, kiln flash, and surface character
  const bricks = [];
  for (let row = 0; row < COURSES; row++) {
    const rowArr = [];
    for (let col = 0; col < BRICKS_PER_ROW; col++) {
      const baseCol = pickBrickRgb();
      const lumaJitter = 0.93 + rng() * 0.14;
      const rShift = (rng() - 0.5) * 10;
      const gShift = (rng() - 0.5) * 6;
      const bShift = (rng() - 0.5) * 6;
      rowArr.push({
        r: baseCol[0] * lumaJitter + rShift,
        g: baseCol[1] * lumaJitter + gShift,
        b: baseCol[2] * lumaJitter + bShift,
        flashDir: (rng() - 0.5) * 0.16, // subtle across-brick kiln color gradient
        heightBias: (rng() - 0.5) * 0.10,
      });
    }
    bricks.push(rowArr);
  }

  const clayLow = createPeriodicNoise(16, 16, seed + 31);
  const clayRough = createPeriodicNoise(64, 64, seed + 71);
  const sandGrain = createPeriodicNoise(128, 128, seed + 127);
  const edgeWobble = createPeriodicNoise(32, 32, seed + 193);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    const course = y >> 5; // Math.floor(y / 32)
    const yInCourse = y & 31;
    const isOddCourse = (course & 1) === 1;
    const xStagger = isOddCourse ? (BRICK_W >> 1) : 0; // Running half-bond
    const rowOffset = y * SIZE;

    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;

      // Subtle organic hand-molded brick edge irregularity (±1.2 px)
      const wobble = (edgeWobble(u * 32, v * 32) - 0.5) * 2.2;
      const sx = (x + xStagger) & 511;
      const col = sx >> 7; // Math.floor(sx / 128)
      const xInBrick = sx & 127;

      const brick = bricks[course][col];

      // Signed distances inside brick face from mortar boundaries
      const topDist = yInCourse - (MORTAR_H * 0.5) + wobble * 0.45;
      const botDist = (COURSE_H - MORTAR_H * 0.5) - yInCourse - wobble * 0.45;
      const leftDist = xInBrick - (MORTAR_V * 0.5) + wobble * 0.55;
      const rightDist = (BRICK_W - MORTAR_V * 0.5) - xInBrick - wobble * 0.55;

      const distInside = Math.min(topDist, botDist, leftDist, rightDist);
      const brickMask = smoothstep(-0.75, 1.15, distInside);

      // Clay brick texture
      const nLow = clayLow(u * 16, v * 16) - 0.5;
      const nClay = clayRough(u * 64, v * 64) - 0.5;
      const nSand = sandGrain(u * 128, v * 128) - 0.5;

      const xFrac = xInBrick / BRICK_W - 0.5;
      // Subtle kiln edge darkening on brick perimeter
      const edgeChar = smoothstep(0.0, 5.5, distInside);
      const brickShade = (0.89 + edgeChar * 0.11) + nLow * 0.14 + nClay * 0.11 + nSand * 0.06 + xFrac * brick.flashDir;

      const br = brick.r * brickShade;
      const bg = brick.g * brickShade;
      const bb = brick.b * brickShade;

      // Recessed light grey-beige sandy mortar joint
      // Smooth continuous ambient occlusion shadow directly beneath the upper brick's bottom lip
      const dBelowUpper = (yInCourse - (COURSE_H - MORTAR_H * 0.5) + COURSE_H) % COURSE_H;
      const underBrickAO = lerp(0.87, 1.0, smoothstep(0.0, MORTAR_H * 0.9, dBelowUpper));
      const mortarShade = underBrickAO + nLow * 0.07 + nSand * 0.13;
      const mr = mortarRgb.r * mortarShade;
      const mg = mortarRgb.g * mortarShade;
      const mb = mortarRgb.b * mortarShade;

      const idx = (rowOffset + x) << 2;
      md[idx] = clampByte(lerp(mr, br, brickMask));
      md[idx + 1] = clampByte(lerp(mg, bg, brickMask));
      md[idx + 2] = clampByte(lerp(mb, bb, brickMask));
      md[idx + 3] = 255;

      // Bump height: recessed sandy mortar (~0.18) vs raised hand-molded clay brick (~0.78 ± texture)
      const mortarBump = 0.18 + nSand * 0.16;
      const brickFaceBump = 0.78 + brick.heightBias + nLow * 0.12 + nClay * 0.18 + nSand * 0.10;
      const brickEdgeRounded = lerp(0.44, brickFaceBump, smoothstep(0.0, 3.0, distInside));
      const bumpH = lerp(mortarBump, brickEdgeRounded, brickMask);

      const bv = clampByte(clamp(bumpH, 0.04, 0.98) * 255);
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return { map: mapCanvas, bumpMap: bumpCanvas };
}

/**
 * Creates an authentic Dutch warm red-brown brick masonry facade material
 * matching the neighboring Land van Djept apartment building.
 *
 * @param {object} [opts]
 * @returns {THREE.MeshStandardMaterial}
 */
export function createBrickMaterial(opts = {}) {
  const options = opts || {};
  const mortarBase = parseSrgbColor(options.mortarColor, '#c9c4ba');
  const [repeatX, repeatY] = resolveRepeat(options, 6, 4);

  const visualKey = `brick:dutchWarm:${mortarBase.hex}`;
  const textures = getCachedTextureSet(
    visualKey,
    () => buildBrickCanvases(mortarBase, hashString(visualKey)),
    {
      srgbKeys: ['map'],
      repeatX,
      repeatY,
      anisotropy: 8,
    }
  );

  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: options.bumpScale ?? 0.018,
    roughness: options.roughness ?? 0.88,
    metalness: options.metalness ?? 0.02,
    envMapIntensity: options.envMapIntensity ?? 0.3,
  });
}

// ---------------------------------------------------------------------------
// 10. Safe Material & Owned Texture Disposal
// ---------------------------------------------------------------------------

/**
 * Safely disposes a material (or array of materials) and any owned textures
 * NOT flagged with `tex.userData?.shared === true`.
 *
 * @param {THREE.Material|THREE.Material[]|null|undefined} mat
 */
export function disposeMaterial(mat) {
  if (!mat) return;
  if (Array.isArray(mat)) {
    for (let i = 0; i < mat.length; i++) {
      disposeMaterial(mat[i]);
    }
    return;
  }

  const disposedTextures = new Set();
  for (let i = 0; i < MATERIAL_TEXTURE_SLOTS.length; i++) {
    const tex = mat[MATERIAL_TEXTURE_SLOTS[i]];
    if (
      tex &&
      typeof tex.dispose === 'function' &&
      !tex.userData?.shared &&
      !disposedTextures.has(tex)
    ) {
      disposedTextures.add(tex);
      tex.dispose();
    }
  }

  if (typeof mat.dispose === 'function') {
    mat.dispose();
  }
}
