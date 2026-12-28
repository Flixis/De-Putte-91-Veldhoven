// Models of the dark kitchen (v1 and v2): real products, built from their listed sizes and shop photos.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createWoodFurnitureMaterial } from './materials.js';

const WORKTOP = '#b98d5e';
const UP = new THREE.Vector3(0, 1, 0);

const plain = (color, roughness = 0.6, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const blackMetal = () => plain('#1b1b1c', 0.45, 0.4);

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const flat = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rounded = (w, h, d, r = 0.004) => new RoundedBoxGeometry(w, h, d, 2, r);
const cylinder = (top, bottom, h, segments = 40) => new THREE.CylinderGeometry(top, bottom, h, segments);

/** Round leg from its foot to its top. */
function addLeg(parent, material, foot, top, footRadius, topRadius) {
  const from = new THREE.Vector3(...foot);
  const direction = new THREE.Vector3(...top).sub(from);
  const leg = add(parent, cylinder(topRadius, footRadius, direction.length(), 14), material);
  leg.position.copy(from).addScaledVector(direction, 0.5);
  leg.quaternion.setFromUnitVectors(UP, direction.normalize());
}

function canvasTexture(canvas, repeatX, repeatY, ctx) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  ctx?.localTextures?.push(tex);
  return tex;
}

/**
 * Removable film over the delivered cabinets: the fronts and their edges, the visible sides,
 * the dishwasher door and the filler strips next to it. Origin: middle of the cabinets, at the wall.
 */
function addCabinetFilm(grp, color) {
  const film = plain(color, 0.62);
  for (const x of [-0.6, 0, 0.6]) {
    add(grp, rounded(0.5945, 0.1465, 0.027, 0.002), film, x, 0.772, -0.5945);
    add(grp, rounded(0.5945, 0.5725, 0.027, 0.002), film, x, 0.409, -0.5945);
    add(grp, rounded(0.5945, 0.6945, 0.027, 0.002), film, x, 1.8, -0.3445);
  }
  // Dark backing in the door seams.
  add(grp, flat(1.799, 0.728, 0.002), film, 0, 0.485, -0.583);
  add(grp, flat(1.799, 0.698, 0.002), film, 0, 1.8, -0.333);
  // The 60 cm dishwasher stands in a 75 cm recess.
  add(grp, flat(0.066, 0.848, 0.018), film, 0.9355, 0.425, -0.592);
  add(grp, flat(0.113, 0.848, 0.018), film, 1.6275, 0.425, -0.592);
  add(grp, flat(0.594, 0.606, 0.003), film, 1.27, 0.396, -0.6118);
  for (const side of [-1, 1]) {
    add(grp, flat(0.003, 0.7, 0.352), film, side * 0.9015, 1.8, -0.18);
    add(grp, flat(0.003, 0.73, 0.6), film, side * 0.9015, 0.485, -0.3);
  }
}

/** Cloudy dark stone: stick-on slate tiles of 33 cm, or LYSEKIL panels of 119.6 x 55 cm. */
function createStoneTexture(slate, w, h, ctx) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const size = 1024;
  canvas.width = size;
  canvas.height = slate ? size : 471;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = slate ? '#3a3b3c' : '#37393a';
  g.fillRect(0, 0, size, canvas.height);
  for (let i = 0; i < 900; i++) {
    const v = rnd() < 0.5 ? 24 : 92;
    const x = rnd() * size;
    const y = rnd() * canvas.height;
    const r = 8 + rnd() * (slate ? 46 : 80);
    const cloud = g.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, `rgba(${v},${v},${v + 2},${slate ? 0.17 : 0.09})`);
    cloud.addColorStop(1, 'rgba(50,50,52,0)');
    g.fillStyle = cloud;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  if (slate) {
    for (let i = 0; i < 2600; i++) {
      const v = 60 + rnd() * 75;
      g.fillStyle = `rgba(${v},${v},${v},0.35)`;
      g.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 9, 1 + rnd() * 2);
    }
  }
  const line = (x1, y1, x2, y2) => {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  };
  g.strokeStyle = '#1d1e1f';
  g.lineWidth = 3;
  const step = slate ? size / 3 : size;
  for (let x = 0; x <= size; x += step) line(x, 0, x, canvas.height);
  if (slate) for (let y = 0; y <= size; y += step) line(0, y, size, y);
  return canvasTexture(canvas, w / (slate ? 0.99 : 1.196), h / (slate ? 0.99 : 0.55), ctx);
}

/** Covers the wall between the worktops. Faces +Z, origin bottom middle; "return" is the side wall at the hob. */
function addSplashback(grp, id, w, h, color, ctx) {
  const onReturn = id.includes('return');
  if (id.includes('film')) {
    const film = plain(color, 0.6);
    add(grp, new THREE.PlaneGeometry(w, h), film, 0, h / 2, 0);
    if (onReturn) {
      add(grp, flat(0.003, h + 0.003, 0.02), film, -(w / 2 + 0.0065), h / 2, -0.008);
      add(grp, flat(w + 0.016, 0.003, 0.02), film, 0, h + 0.0015, -0.008);
    }
    return;
  }
  const map = createStoneTexture(id.includes('slate'), w, h, ctx);
  const stone = new THREE.MeshStandardMaterial({ map, roughness: 0.5 });
  add(grp, new THREE.PlaneGeometry(w, h), stone, 0, h / 2, 0).castShadow = false;
  if (onReturn) add(grp, flat(0.002, h, 0.019), plain('#29292a', 0.5), -(w / 2 + 0.001), h / 2, -0.008);
}

/** IKEA KNOXHULT in film: 120 cm with doors and a drawer, or 40 cm with three drawers. */
function addKnoxhult(grp, w, d, h, color) {
  const body = plain(color, 0.55);
  const front = plain(color, 0.5);
  const handle = blackMetal();
  const top = createWoodFurnitureMaterial(WORKTOP, { repeat: [2, 1], roughness: 0.5 });
  add(grp, rounded(w - 0.004, 0.12, d - 0.09), body, 0, 0.06, -0.035);
  add(grp, rounded(w - 0.004, h - 0.15, d - 0.05), body, 0, 0.12 + (h - 0.15) / 2, -0.02);
  add(grp, rounded(w, 0.03, d, 0.008), top, 0, h - 0.015, 0);
  const bottom = 0.125;
  const height = h - 0.16;
  const z = d / 2 - 0.02;
  const door = (x, from, to, width) => {
    const y1 = bottom + height * from;
    const y2 = bottom + height * to;
    add(grp, rounded(width - 0.006, y2 - y1 - 0.006, 0.02), front, x, (y1 + y2) / 2, z);
    add(grp, rounded(Math.min(0.15, width * 0.45), 0.011, 0.012), handle, x, y2 - 0.05, z + 0.026);
  };
  if (w < 0.6) {
    door(0, 0.76, 1, w - 0.004);
    door(0, 0.38, 0.76, w - 0.004);
    door(0, 0, 0.38, w - 0.004);
    return;
  }
  const width = (w - 0.004) / 2;
  door(-width / 2, 0, 1, width);
  door(width / 2, 0, 0.76, width);
  door(width / 2, 0.76, 1, width);
}

/** Second-hand tall cabinet in film, floor to ceiling, with an opening for the built-in microwave. Fronts face +Z. */
const NICHE = { bottom: 1.13, top: 1.58 };
function addTallCabinet(grp, w, d, h, color) {
  const body = plain(color, 0.6);
  const front = plain(color, 0.55);
  const inside = plain('#151617', 0.8);
  const handle = blackMetal();
  const plinth = 0.12;
  const depth = d - 0.022;
  const z = -0.011;
  add(grp, flat(w - 0.004, plinth, d - 0.09), body, 0, plinth / 2, -0.035);
  for (const [from, to] of [[plinth, NICHE.bottom], [NICHE.top, h]]) {
    add(grp, flat(w, to - from, depth), body, 0, (from + to) / 2, z);
  }
  for (const side of [-1, 1]) {
    add(grp, flat(0.018, NICHE.top - NICHE.bottom, depth), body, side * (w / 2 - 0.009), (NICHE.top + NICHE.bottom) / 2, z);
  }
  add(grp, flat(w - 0.036, NICHE.top - NICHE.bottom, 0.01), inside, 0, (NICHE.top + NICHE.bottom) / 2, -d / 2 + 0.006);
  // Doors, with a filler strip against the ceiling. Handles sit on the side of the worktop.
  const doors = [[plinth, NICHE.bottom, 0.2], [NICHE.top, 2.08, -0.2], [2.08, h - 0.05, -0.17]];
  for (const [from, to, grip] of doors) {
    add(grp, rounded(w - 0.006, to - from - 0.005, 0.02), front, 0, (from + to) / 2, d / 2 - 0.01);
    const y = grip > 0 ? to - grip : from - grip;
    add(grp, rounded(0.011, 0.143, 0.012), handle, w / 2 - 0.05, y, d / 2 + 0.024);
  }
  add(grp, flat(w, 0.045, 0.018), front, 0, h - 0.0225, d / 2 - 0.012);
}

/** Inventum IMC6125FZWA: black built-in frame, door with a window and the controls on the right. Front faces +Z. */
function addBuiltInMicrowave(grp, w, d, h, color) {
  const frame = plain(color, 0.6);
  const door = plain('#121314', 0.35);
  const glass = plain('#07080a', 0.12, 0.1);
  const front = d / 2;
  add(grp, flat(0.53, 0.4, d - 0.03), frame, 0, h / 2, -0.015);
  add(grp, rounded(w, h, 0.018, 0.003), frame, 0, h / 2, front - 0.009);
  add(grp, rounded(0.5, 0.3, 0.014, 0.003), door, 0, h / 2, front + 0.004);
  add(grp, rounded(0.27, 0.2, 0.004, 0.002), glass, -0.075, h / 2, front + 0.012);
  add(grp, rounded(0.085, 0.024, 0.003, 0.001), plain('#0b2a33', 0.3), 0.18, h / 2 + 0.105, front + 0.012);
  for (const y of [0.035, -0.075]) {
    const knob = add(grp, cylinder(0.019, 0.021, 0.018, 24), blackMetal(), 0.18, h / 2 + y, front + 0.019);
    knob.rotation.x = Math.PI / 2;
  }
}

/** Inventum AKB6005ZWA: flat matte-black block hood with a two-part rectangular chimney. Front faces +Z, back on the wall. */
function addExtractorHood(grp, w, d, h, color) {
  const black = plain(color, 0.5, 0.2);
  const back = -d / 2;
  const rim = 0.04;
  const cw = Math.min(0.324, w * 0.56);
  const cd = Math.min(0.265, d * 0.56);
  // Flat horizontal canopy rim, flush to the back wall.
  add(grp, flat(w, rim, d), black, 0, rim / 2, 0);
  // Underside: two aluminum grease-filter cassettes.
  const filterMat = plain('#a9adb0', 0.4, 0.7);
  const cassetteW = (w - 0.09) / 2;
  for (const sx of [-1, 1]) {
    add(grp, flat(cassetteW, 0.004, d - 0.14), filterMat, sx * (cassetteW / 2 + 0.01), -0.001, -0.03);
  }
  // Underside: two small warm LED spots near front-left and front-right.
  const ledMat = plain('#fff3d6', 0.3);
  ledMat.emissive = new THREE.Color(0xffd28a);
  ledMat.emissiveIntensity = 0.45;
  for (const sx of [-1, 1]) {
    add(grp, cylinder(0.022, 0.022, 0.004, 18), ledMat, sx * (w / 2 - 0.09), -0.002, d / 2 - 0.055);
  }
  // Two-part telescoping rectangular chimney shaft, flush to the wall.
  const joint = rim + (h - rim) * 0.56;
  add(grp, flat(cw, joint - rim, cd), black, 0, (joint + rim) / 2, back + cd / 2);
  add(grp, flat(cw - 0.008, h - joint, cd - 0.004), black, 0, (h + joint) / 2, back + (cd - 0.004) / 2);
  // Filtered recirculation air leaves through slots near the top of both chimney sides.
  const slot = plain('#050505', 0.9);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      add(grp, flat(0.002, 0.05, 0.007), slot, side * (cw / 2 - 0.004), h - 0.06, back + 0.05 + i * 0.018);
    }
  }
  // Five push buttons on the front right of the 4 cm rim.
  const button = plain('#c9ccd0', 0.3, 0.8);
  for (let i = 0; i < 5; i++) {
    add(grp, cylinder(0.006, 0.006, 0.006, 14), button, 0.13 + i * 0.026, rim / 2, d / 2 + 0.002).rotation.x = Math.PI / 2;
  }
}

/** IKEA NÄSINGE, round 120 cm: wooden apron and tapered legs. */
function addDiningTable(grp, r, h, color) {
  const wood = createWoodFurnitureMaterial(color, { repeat: [1.6, 1.6], roughness: 0.45 });
  const under = h - 0.024;
  add(grp, cylinder(r, r - 0.006, 0.024, 72), wood, 0, h - 0.012, 0);
  const apron = add(grp, new THREE.CylinderGeometry(r * 0.84, r * 0.84, 0.07, 60, 1, true), wood, 0, under - 0.035, 0);
  apron.material.side = THREE.DoubleSide;
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const at = (radius, y) => [Math.cos(a) * r * radius, y, Math.sin(a) * r * radius];
    addLeg(grp, wood, at(0.86, 0), at(0.82, under), 0.017, 0.028);
  }
}

/** IKEA VADHOLMA island: thick oak top, open slatted shelves at local +Z, room for knees behind the panel. */
function addIsland(grp, w, d, h) {
  const black = plain('#1d1e1f', 0.55);
  const oak = createWoodFurnitureMaterial('#9c6d3e', { repeat: [3, 2], roughness: 0.5 });
  const topH = 0.07;
  const under = h - topH;
  const post = 0.05;
  const x = w / 2 - 0.045;
  const z = d / 2 - 0.045;
  const panelZ = -d / 2 + 0.29;
  add(grp, rounded(w, topH, d, 0.006), oak, 0, h - topH / 2, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) add(grp, rounded(post, under, post), black, sx * x, under / 2, sz * z);
    for (const y of [0.16, 0.5, under - 0.03]) add(grp, flat(0.03, 0.05, 2 * z), black, sx * x, y, 0);
  }
  for (const sz of [-1, 1]) add(grp, flat(2 * x, 0.05, 0.03), black, 0, under - 0.03, sz * z);
  add(grp, flat(2 * x, under - 0.14, 0.02), black, 0, 0.14 + (under - 0.14) / 2, panelZ);
  const depth = z - panelZ;
  for (const y of [0.16, 0.5]) {
    add(grp, flat(2 * x, 0.05, 0.03), black, 0, y, z);
    const slats = 15;
    for (let i = 0; i < slats; i++) {
      add(grp, flat(0.055, 0.016, depth), black, (i / (slats - 1) - 0.5) * (2 * x - 0.1), y + 0.02, panelZ + depth / 2);
    }
  }
}

/** IKEA ROSENTORP bar stool: straight legs, footrests and a crossed back. Back at local -Z. */
function addBarStool(grp, w, d, h, color) {
  const paint = plain(color, 0.45);
  const seatY = 0.63;
  const x = w / 2 - 0.03;
  const front = d / 2 - 0.05;
  const back = -d / 2 + 0.06;
  add(grp, rounded(w, 0.022, 0.38, 0.01), paint, 0, seatY - 0.011, front - 0.15);
  for (const sx of [-1, 1]) {
    addLeg(grp, paint, [sx * x, 0, front + 0.02], [sx * (x - 0.012), seatY - 0.02, front], 0.017, 0.021);
    addLeg(grp, paint, [sx * x, 0, back - 0.03], [sx * (x - 0.012), seatY, back], 0.017, 0.021);
    addLeg(grp, paint, [sx * (x - 0.012), seatY - 0.02, back], [sx * (x - 0.012), h - 0.03, back - 0.05], 0.02, 0.016);
    add(grp, flat(0.02, 0.03, front - back), paint, sx * x, 0.26, (front + back) / 2);
    addLeg(grp, paint, [sx * (x - 0.03), seatY + 0.04, back - 0.006], [-sx * (x - 0.03), h - 0.09, back - 0.042], 0.011, 0.011);
  }
  add(grp, flat(2 * x, 0.035, 0.03), paint, 0, 0.2, front + 0.014);
  add(grp, flat(2 * x, 0.03, 0.02), paint, 0, 0.3, back - 0.016);
  add(grp, flat(2 * x, 0.05, 0.02), paint, 0, seatY - 0.045, front);
  add(grp, rounded(w, 0.075, 0.022, 0.008), paint, 0, h - 0.0375, back - 0.05);
}

/** Skagen chair: round padded seat, arched padded back around it, thin black legs. Back at local -Z. */
function addSkagenChair(grp, w, d, h, color) {
  const velvet = new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide });
  const seatR = 0.225;
  const seatZ = 0.03;
  const profile = [
    [0, 0.392],
    [seatR - 0.02, 0.392],
    [seatR - 0.004, 0.402],
    [seatR, 0.42],
    [seatR, 0.438],
    [seatR - 0.006, 0.452],
    [seatR - 0.022, 0.462],
    [0, 0.468],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  add(grp, new THREE.LatheGeometry(profile, 56), velvet, 0, 0, seatZ);

  // The back is two bent sheets that meet in a rounded edge.
  const reach = 1.42;
  const bottom = 0.4;
  const thickness = 0.045;
  const columns = 72;
  const rows = 28;
  const positions = [];
  const index = [];
  for (const face of [-1, 1]) {
    const start = positions.length / 3;
    for (let i = 0; i <= columns; i++) {
      const s = (i / columns) * 2 - 1;
      const arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.5)), 0.62);
      const top = bottom + (h - bottom) * arch;
      for (let j = 0; j <= rows; j++) {
        const y = bottom + ((top - bottom) * j) / rows;
        const up = (y - bottom) / (h - bottom);
        const toEdge = Math.min(1, (top - y) / 0.03, ((1 - Math.abs(s)) * reach * seatR) / 0.03);
        const half = (thickness / 2) * Math.sqrt(Math.max(0, 1 - (1 - toEdge) ** 2));
        const r = seatR + thickness / 2 + face * half;
        const angle = s * reach * (1 - 0.18 * up);
        positions.push(Math.sin(angle) * r, y, seatZ - Math.cos(angle) * r - 0.05 * up);
        if (i < columns && j < rows) {
          const a = start + i * (rows + 1) + j;
          const b = a + rows + 1;
          index.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
  }
  const back = new THREE.BufferGeometry();
  back.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  back.setIndex(index);
  back.computeVertexNormals();
  add(grp, back, velvet);

  const leg = blackMetal();
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = [sx * w * 0.44, 0, sz * d * 0.42];
      addLeg(grp, leg, foot, [sx * 0.14, 0.395, seatZ + sz * 0.13], 0.009, 0.016);
    }
  }
}

/** IKEA SKURUP: deep black metal shade on a cord. */
function addDomePendant(grp, w, h, color, ctx, { registerEmissive, addMoodLight }) {
  const r = w / 2;
  const shadeH = r * 1.02;
  const cord = plain('#141414', 0.7);
  const shade = plain(color, 0.5, 0.25);
  shade.side = THREE.DoubleSide;
  const bulb = plain('#fff3d6', 0.3);
  bulb.emissive = new THREE.Color(0xffbe6a);
  bulb.emissiveIntensity = 0.22;
  registerEmissive(ctx, bulb, 'bulb');
  const profile = [
    [1, 0],
    [0.99, 0.12],
    [0.93, 0.36],
    [0.78, 0.6],
    [0.5, 0.79],
    [0.2, 0.86],
    [0.17, 1],
  ].map(([x, y]) => new THREE.Vector2(x * r, y * shadeH));
  add(grp, new THREE.LatheGeometry(profile, 60), shade);
  add(grp, new THREE.SphereGeometry(0.045, 18, 14), bulb, 0, shadeH * 0.35, 0);
  add(grp, cylinder(0.004, 0.004, h - shadeH, 8), cord, 0, (h + shadeH) / 2, 0);
  add(grp, cylinder(0.05, 0.05, 0.05, 20), cord, 0, h - 0.025, 0);
  addMoodLight(grp, ctx, 'pendant', 0, -0.05, 0, 4.2);
}

/** IKEA MORUM: flat-woven runner in one colour. */
function addWovenMat(grp, w, d, color, ctx) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const g = canvas.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 32, 32);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.20)';
      g.fillRect(x * 4, y * 4, 4, 4);
    }
  }
  const map = canvasTexture(canvas, w / 0.05, d / 0.05, ctx);
  add(grp, flat(w, 0.007, d), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }), 0, 0.011, 0);
}

/** Builds the item when it belongs to this kitchen. Returns false for everything else. */
export function addKitchenModel(grp, id, { w, d, h, color, ctx }, lights) {
  if (id.includes('kitchen-film')) addCabinetFilm(grp, color);
  else if (id.includes('splashback')) addSplashback(grp, id, w, h, color, ctx);
  else if (id.includes('extractor-hood')) addExtractorHood(grp, w, d, h, color);
  else if (id.includes('tall-cabinet')) addTallCabinet(grp, w, d, h, color);
  else if (id.includes('microwave-builtin')) addBuiltInMicrowave(grp, w, d, h, color);
  else if (id.includes('knoxhult')) addKnoxhult(grp, w, d, h, color);
  else if (id.includes('nasinge')) addDiningTable(grp, w / 2, h, color);
  else if (id.includes('skagen-chair')) addSkagenChair(grp, w, d, h, color);
  else if (id.includes('vadholma')) addIsland(grp, w, d, h);
  else if (id.includes('rosentorp')) addBarStool(grp, w, d, h, color);
  else if (id.includes('skurup')) addDomePendant(grp, w, h, color, ctx, lights);
  else if (id.includes('kitchen-mat')) addWovenMat(grp, w, d, color, ctx);
  else return false;
  return true;
}
