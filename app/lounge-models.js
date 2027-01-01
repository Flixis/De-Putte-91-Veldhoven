// Models of the living room: real products, built from their listed sizes and shop photos.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createFabricMaterial, createWoodFurnitureMaterial, notifyTextureReady } from './materials.js';

const plain = (color, roughness = 0.7, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function add(parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const soft = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 4, r);
const cylinder = (top, bottom, h, segments = 40) => new THREE.CylinderGeometry(top, bottom, h, segments);

function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Manual HOMCOM recliner built from its listed size (default 84 x 92 x 100 cm plush model). Front faces +Z. */
function addRecliner(grp, w, d, h, color) {
  const fabric = createFabricMaterial(color, { repeat: [2, 2], sheen: 0.25 });
  const foot = plain('#17181a', 0.5);
  const plush = w >= 0.78;
  const armW = plush ? Math.min(0.17, w * 0.2) : Math.max(0.095, w * 0.145);
  const seatW = Math.max(0.46, w - armW * 1.9);
  const seatH = plush ? 0.46 : 0.45;
  const armX = seatW / 2 + armW * 0.45;
  const armTopW = plush ? armW * 1.22 : armW * 1.35;
  const sideD = d * 0.82;
  for (const s of [-1, 1]) {
    add(grp, soft(armW, plush ? 0.54 : 0.5, sideD, plush ? 0.065 : 0.045), fabric, s * armX, plush ? 0.31 : 0.29, d * 0.045);
    // Pillowy padded armrest overhanging the side panel slightly, sloping forward.
    add(grp, soft(armTopW, plush ? 0.15 : 0.1, sideD * 0.78, plush ? 0.07 : 0.048), fabric, s * (armX + (plush ? 0.012 : -0.01)), plush ? 0.6 : 0.57, d * 0.12, 0.05);
    for (const z of [-d * 0.26, d * 0.34]) add(grp, cylinder(0.022, 0.022, 0.045, 16), foot, s * (seatW * 0.44), 0.0225, z);
  }
  // Base deck and thick seat cushion.
  add(grp, soft(seatW, plush ? 0.25 : 0.24, sideD * 0.96, plush ? 0.05 : 0.04), fabric, 0, 0.185, d * 0.03);
  add(grp, soft(seatW + (plush ? 0.02 : 0), plush ? 0.21 : 0.18, d * 0.63, plush ? 0.075 : 0.06), fabric, 0, seatH - (plush ? 0.1 : 0.09), d * 0.14);
  // Folded footrest panel at the front.
  add(grp, soft(seatW, plush ? 0.26 : 0.22, plush ? 0.11 : 0.09, plush ? 0.05 : 0.04), fabric, 0, plush ? 0.21 : 0.19, d * 0.43);
  // Thick split-cushion high backrest (lumbar + upper headrest).
  const backW = plush ? seatW + 0.09 : Math.max(seatW + 0.04, 0.54);
  const backD = plush ? 0.26 : 0.2;
  const backBaseY = seatH - 0.02;
  const lowerH = (h - backBaseY) * 0.56;
  const upperH = (h - backBaseY) * 0.5;
  add(grp, soft(backW, lowerH, backD, plush ? 0.095 : 0.08), fabric, 0, backBaseY + lowerH * 0.42, -d * 0.23, -0.2);
  add(grp, soft(backW, upperH, backD * 0.94, plush ? 0.095 : 0.08), fabric, 0, h - upperH * 0.47, -d * 0.31, -0.2);
}

function createCorduroy(color, ctx) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 4;
  const g = canvas.getContext('2d');
  const shade = g.createLinearGradient(0, 0, 64, 0);
  const base = new THREE.Color(color);
  const tone = (k) => `#${base.clone().multiplyScalar(k).getHexString()}`;
  shade.addColorStop(0, tone(0.45));
  shade.addColorStop(0.25, tone(0.95));
  shade.addColorStop(0.5, tone(1.15));
  shade.addColorStop(0.75, tone(0.95));
  shade.addColorStop(1, tone(0.45));
  g.fillStyle = shade;
  g.fillRect(0, 0, 64, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(72, 1);
  tex.anisotropy = 8;
  ctx?.localTextures?.push(tex);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
}

/** Big Bertha Lounge Pug beanbag: wide round seat that runs up into a narrow high back. Front faces +Z. */
function addBeanbag(grp, w, d, h, color, ctx) {
  const profile = [
    [0, 0], [0.36, 0], [0.46, 0.05], [0.5, 0.17], [0.49, 0.3], [0.43, 0.43],
    [0.34, 0.57], [0.25, 0.72], [0.18, 0.87], [0.11, 0.97], [0, 1],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const smooth = new THREE.SplineCurve(profile).getPoints(48).map((p) => new THREE.Vector2(Math.max(0, p.x), Math.max(0, p.y)));
  const geo = new THREE.LatheGeometry(smooth, 96);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const r = Math.hypot(x, z);
    const lean = THREE.MathUtils.smoothstep(y, 0.25, 0.95);
    // The front half sinks into a seat; the back half keeps its height as a backrest.
    const facing = r > 1e-5 ? THREE.MathUtils.smoothstep(z / r, -0.35, 0.55) : 0;
    const u = Math.max(0, (y - 0.43) / 0.57);
    const seat = 0.43 - 0.05 * Math.sin(Math.PI * u) + 0.57 * u ** 5;
    const top = y > 0.43 ? THREE.MathUtils.lerp(y, seat, facing) : y;
    pos.setXYZ(i, x * w, top * h, (z - lean * 0.27) * d);
  }
  geo.computeVertexNormals();
  add(grp, geo, createCorduroy(color, ctx));
}

function createTireLettering(ctx) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext('2d');
  g.fillStyle = '#343435';
  g.fillRect(0, 0, 1024, 1024);
  g.translate(512, 512);
  g.fillStyle = '#e9b91c';
  g.font = 'bold 74px Arial Narrow, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ['GOODYEAR', 'EAGLE', 'GOODYEAR', 'EAGLE'].forEach((word, k) => {
    [...word].forEach((letter, i) => {
      g.save();
      g.rotate((k * Math.PI) / 2 + (i - (word.length - 1) / 2) * 0.118);
      g.fillText(letter, 0, -437);
      g.restore();
    });
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  ctx?.localTextures?.push(tex);
  return tex;
}

/** Goodyear race tyre table without base: 70 cm across, 35 cm high, 50 cm black glass top. */
function addTireTable(grp, ctx) {
  const rubber = plain('#3b3b3c', 0.9);
  rubber.side = THREE.DoubleSide;
  const profile = [
    [0.25, 0], [0.29, 0], [0.325, 0.02], [0.345, 0.06], [0.35, 0.12],
    [0.35, 0.23], [0.345, 0.29], [0.325, 0.33], [0.29, 0.35], [0.25, 0.345],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  add(grp, new THREE.LatheGeometry(profile, 72), rubber);
  const lettering = new THREE.MeshStandardMaterial({ map: createTireLettering(ctx), roughness: 0.85 });
  add(grp, new THREE.RingGeometry(0.25, 0.318, 72), lettering, 0, 0.3515, 0, -Math.PI / 2);
  add(grp, cylinder(0.25, 0.25, 0.006, 64), plain('#08090a', 0.12), 0, 0.348, 0);
}

/** IKEA HOLMERUD, 90 x 55 x 40 cm, two levels; the high top is on the -X side. */
function addSteppedTable(grp, color) {
  const wood = createWoodFurnitureMaterial(color, { repeat: [1.4, 1], roughness: 0.55 });
  const t = 0.03;
  const board = (w, h, x, y) => add(grp, new THREE.BoxGeometry(w, h, 0.55), wood, x, y, 0);
  board(0.56, t, -0.17, 0.385);
  board(t, 0.37, -0.435, 0.185);
  board(t, 0.16, 0.095, 0.29);
  board(0.87, t, 0, 0.195);
  board(t, 0.18, 0.435, 0.09);
}

function addPot(grp, r, h, color) {
  add(grp, cylinder(r, r * 0.76, h), plain(color, 0.85), 0, h / 2, 0);
  add(grp, cylinder(r * 0.9, r * 0.9, 0.01), plain('#2a1d14', 1), 0, h - 0.004, 0);
}

const leafMaterial = (color) => {
  const mat = plain(color, 0.6);
  mat.side = THREE.DoubleSide;
  return mat;
};

function bladeGeometry(length, w) {
  const s = new THREE.Shape();
  s.moveTo(-w * 0.35, 0);
  s.quadraticCurveTo(-w * 0.75, length * 0.55, 0, length);
  s.quadraticCurveTo(w * 0.75, length * 0.55, w * 0.35, 0);
  return new THREE.ShapeGeometry(s, 8);
}

/** Sansevieria: stiff upright blades with a light edge. */
function addSnakePlant(grp, w, h, color, seed) {
  const rnd = seeded(seed);
  const r = w / 2;
  const potH = r * 2;
  const length = h - potH;
  addPot(grp, r, potH, color);
  const heart = leafMaterial('#3f6b46');
  const edge = leafMaterial('#8fa65a');
  for (let i = 0; i < 15; i++) {
    const a = rnd() * Math.PI * 2;
    const q = r * 0.6 * Math.sqrt(rnd());
    const l = length * (0.55 + rnd() * 0.45);
    const bw = 0.045 + rnd() * 0.02;
    for (const [mat, k, off] of [[edge, 1.25, 0], [heart, 0.85, 0.002]]) {
      add(grp, bladeGeometry(l, bw * k), mat, Math.cos(a) * q, potH - 0.01, Math.sin(a) * q + off,
        Math.sin(a) * 0.16, a * 0.4, -Math.cos(a) * 0.16);
    }
  }
}

/** Zamioculcas: arching stems with paired glossy leaves. */
function addZzPlant(grp, w, h, color) {
  const rnd = seeded(77);
  const r = w / 2;
  const potH = r * 1.9;
  const length = h - potH;
  addPot(grp, r, potH, color);
  const leaf = leafMaterial('#2f6238');
  const stem = plain('#4c7440');
  const blade = bladeGeometry(0.085, 0.036);
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628 + rnd() * 0.3;
    const l = length * (0.7 + rnd() * 0.3);
    const at = (t) => {
      const out = 0.03 + t * t * l * 0.55;
      return new THREE.Vector3(Math.cos(a) * out, potH + Math.sin(t * 1.35) * l * 0.95, Math.sin(a) * out);
    };
    const curve = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at));
    add(grp, new THREE.TubeGeometry(curve, 8, 0.005, 6), stem);
    for (let k = 2; k < 13; k++) {
      for (const s of [-1, 1]) {
        const m = add(grp, blade.clone(), leaf);
        m.position.copy(at(k / 13));
        m.rotation.set(-0.9, -a + s * 1.25 + Math.PI / 2, 0, 'YXZ');
      }
    }
  }
  blade.dispose();
}

// Outside of the bend first. Colours as in the shop photos.
const STRIPES = ['#cf4a2c', '#f0893a', '#f6b62d', '#a8b388', '#6b7a4b'];

/**
 * Ready-made stripe stickers on the TV wall: past the TV, then up to the ceiling.
 * Pieces: 2x 52x120 cm (cut to fit) and one quarter circle of 56x56 cm; stripes 8 cm, gaps 3 cm.
 * Origin is the floor in the middle of the wall; +X points to the window.
 */
function addWallStripes(grp) {
  const half = 1.8;
  const ceiling = 2.64;
  const bendX = 0.815;
  const bendY = 1.705;
  const strip = 0.08;
  STRIPES.forEach((color, i) => {
    const r = 0.52 - i * 0.11;
    const mat = plain(color, 0.95);
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -1;
    const piece = (geo, x, y) => {
      add(grp, geo, mat, x, y, 0).castShadow = false;
    };
    // The TV covers the wall between these two pieces.
    piece(new THREE.PlaneGeometry(0.48, strip), -half + 0.24, bendY - r);
    piece(new THREE.PlaneGeometry(bendX + 0.18, strip), (bendX - 0.18) / 2, bendY - r);
    piece(new THREE.RingGeometry(r - strip / 2, r + strip / 2, 40, 1, -Math.PI / 2, Math.PI / 2), bendX, bendY);
    piece(new THREE.PlaneGeometry(strip, ceiling - bendY), bendX + r, (ceiling + bendY) / 2);
  });
}

/** Framed poster; the picture is posters/<name>.png. Origin is the bottom of the frame. */
function addPoster(grp, name, w, h, color, ctx) {
  const frame = plain(color, 0.5);
  add(grp, new THREE.BoxGeometry(w, h, 0.026), frame, 0, h / 2, 0);
  add(grp, new THREE.PlaneGeometry(w - 0.036, h - 0.036), plain('#f4ecdc', 0.9), 0, h / 2, 0.0135).castShadow = false;
  const tex = new THREE.TextureLoader().load(`./posters/${name}.png`, notifyTextureReady);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  ctx?.localTextures?.push(tex);
  const print = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
  add(grp, new THREE.PlaneGeometry(w - 0.092, h - 0.092), print, 0, h / 2, 0.0145).castShadow = false;
}

/** Builds the item when it belongs to this room. Returns false for everything else. */
export function addLoungeModel(grp, id, { w, d, h, color, ctx }) {
  if (id.startsWith('plan-poster-')) addPoster(grp, id.slice('plan-poster-'.length), w, h, color, ctx);
  else if (id.includes('recliner')) addRecliner(grp, w, d, h, color);
  else if (id.includes('beanbag')) addBeanbag(grp, w, d, h, color, ctx);
  else if (id.includes('tire-table')) addTireTable(grp, ctx);
  else if (id.includes('stepped-table')) addSteppedTable(grp, color);
  else if (id.includes('snake-plant')) addSnakePlant(grp, w, h, color, id.includes('floor') ? 5 : 11);
  else if (id.includes('zz-plant')) addZzPlant(grp, w, h, color);
  else if (id.includes('wall-stripes')) addWallStripes(grp);
  else return false;
  return true;
}
