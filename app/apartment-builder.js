import * as THREE from 'three';

const H = 2.640;
const EXT_T = 0.250;
const INT_T = 0.100;

/**
 * Places an axis-aligned box defined by min/max world coordinates.
 */
function placeBox(x0, y0, z0, x1, y1, z1, material, parent, castShadow = true, receiveShadow = true) {
  const w = Math.abs(x1 - x0);
  const h = Math.abs(y1 - y0);
  const d = Math.abs(z1 - z0);
  if (w < 1e-4 || h < 1e-4 || d < 1e-4) return null;

  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

/**
 * Builds a wall segment along X or Z, splitting around rectangular openings.
 * @param {'x'|'z'} axis - Direction of the wall run.
 * @param {number} start - Start coordinate along `axis`.
 * @param {number} end - End coordinate along `axis`.
 * @param {number} c0 - Fixed-axis min coordinate.
 * @param {number} c1 - Fixed-axis max coordinate.
 * @param {number} height - Wall height.
 * @param {Array<{min:number, max:number, yMin:number, yMax:number}>} openings
 */
function placeWallWithOpenings(axis, start, end, c0, c1, height, openings, material, parent, cutawayList = null) {
  const sorted = [...openings].sort((a, b) => a.min - b.min);
  let cursor = start;

  const emitSegment = (s, e, y0, y1) => {
    if (e - s < 1e-4 || y1 - y0 < 1e-4) return;
    const mesh = axis === 'x'
      ? placeBox(s, y0, c0, e, y1, c1, material, parent)
      : placeBox(c0, y0, s, c1, y1, e, material, parent);
    if (mesh && cutawayList) cutawayList.push(mesh);
  };

  for (const op of sorted) {
    if (op.min > cursor) {
      emitSegment(cursor, op.min, 0, height);
    }
    if (op.yMin > 0) {
      emitSegment(op.min, op.max, 0, op.yMin);
    }
    if (op.yMax < height) {
      emitSegment(op.min, op.max, op.yMax, height);
    }
    cursor = Math.max(cursor, op.max);
  }

  if (cursor < end) {
    emitSegment(cursor, end, 0, height);
  }
}

/**
 * Adds a window frame + glass pane on an opening, with optional interior sill.
 */
function addWindow(axis, min, max, c0, c1, yMin, yMax, frameMat, glassMat, parent, sillMat = null) {
  const frameT = 0.055;
  const f0 = c0 + 0.03;
  const f1 = c1 - 0.05;
  const midC = (f0 + f1) * 0.5;
  const g0 = midC - 0.012;
  const g1 = midC + 0.012;

  if (axis === 'x') {
    placeBox(min, yMin, f0, max, yMin + frameT, f1, frameMat, parent);
    placeBox(min, yMax - frameT, f0, max, yMax, f1, frameMat, parent);
    placeBox(min, yMin, f0, min + frameT, yMax, f1, frameMat, parent);
    placeBox(max - frameT, yMin, f0, max, yMax, f1, frameMat, parent);
    placeBox(min + frameT, yMin + frameT, g0, max - frameT, yMax - frameT, g1, glassMat, parent, false, false);
    if (sillMat && yMin > 0.2) {
      placeBox(min - 0.03, yMin - 0.022, c1 - 0.14, max + 0.03, yMin + 0.004, c1 + 0.035, sillMat, parent);
    }
  } else {
    placeBox(f0, yMin, min, f1, yMin + frameT, max, frameMat, parent);
    placeBox(f0, yMax - frameT, min, f1, yMax, max, frameMat, parent);
    placeBox(f0, yMin, min, f1, yMax, min + frameT, frameMat, parent);
    placeBox(f0, yMin, max - frameT, f1, yMax, max, frameMat, parent);
    placeBox(g0, yMin + frameT, min + frameT, g1, yMax - frameT, max - frameT, glassMat, parent, false, false);
    if (sillMat && yMin > 0.2) {
      placeBox(c1 - 0.14, yMin - 0.022, min - 0.03, c1 + 0.035, yMin + 0.004, max + 0.03, sillMat, parent);
    }
  }
}

/**
 * Adds a door frame and slightly ajar door leaf for clear spatial reading.
 */
function addDoor(axis, min, max, c0, c1, yMax, swingDir, frameMat, doorMat, parent) {
  const frameT = 0.045;
  const leafT = 0.040;
  const width = max - min;
  const leafW = width - frameT * 2;
  const midC = (c0 + c1) * 0.5;

  // Frame
  if (axis === 'x') {
    placeBox(min, 0, c0, min + frameT, yMax, c1, frameMat, parent);
    placeBox(max - frameT, 0, c0, max, yMax, c1, frameMat, parent);
    placeBox(min, yMax - frameT, c0, max, yMax, c1, frameMat, parent);
  } else {
    placeBox(c0, 0, min, c1, yMax, min + frameT, frameMat, parent);
    placeBox(c0, 0, max - frameT, c1, yMax, max, frameMat, parent);
    placeBox(c0, yMax - frameT, min, c1, yMax, max, frameMat, parent);
  }

  // Door leaf (slightly open 22 deg)
  const pivot = new THREE.Group();
  const geo = new THREE.BoxGeometry(leafW, yMax - frameT, leafT);
  const leaf = new THREE.Mesh(geo, doorMat);
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  leaf.position.set(leafW * 0.5, (yMax - frameT) * 0.5, 0);
  pivot.add(leaf);

  if (axis === 'x') {
    pivot.position.set(min + frameT, 0, midC);
    pivot.rotation.y = swingDir * 0.38;
  } else {
    pivot.position.set(midC, 0, min + frameT);
    pivot.rotation.y = -Math.PI * 0.5 + swingDir * 0.38;
  }
  parent.add(pivot);
}

/**
 * Builds the complete Woning type G1 base apartment in 1:1 meters.
 * @param {object} [dimensions] - Optional dimensions.json data.
 */
export function buildApartment(dimensions = null) {
  const group = new THREE.Group();
  group.name = 'ApartmentBase';

  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'Ceiling';
  group.add(ceilingGroup);

  const cutawayWalls = [];

  // Shared Materials
  const mats = {
    concreteFloor: new THREE.MeshStandardMaterial({ color: 0x9b9a96, roughness: 0.92, metalness: 0.02 }),
    tileFloor: new THREE.MeshStandardMaterial({ color: 0xd8d5ce, roughness: 0.55, metalness: 0.05 }),
    extWall: new THREE.MeshStandardMaterial({ color: 0xe5e1d8, roughness: 0.85 }),
    intWall: new THREE.MeshStandardMaterial({ color: 0xf2efe9, roughness: 0.85 }),
    drywallRaw: new THREE.MeshStandardMaterial({ color: 0xb5a97e, roughness: 0.9 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.9 }),
    windowFrame: new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: 0.42, metalness: 0.05 }),
    windowSill: new THREE.MeshStandardMaterial({ color: 0xecebe8, roughness: 0.35, metalness: 0.04 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xd9eef5,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
    doorFrame: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
    doorLeaf: new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.55 }),
    balconySlab: new THREE.MeshStandardMaterial({ color: 0x8f918d, roughness: 0.88 }),
    railing: new THREE.MeshStandardMaterial({ color: 0x7d907b, roughness: 0.5, metalness: 0.4 }),
    cabWhite: new THREE.MeshStandardMaterial({ color: 0xf8f8f6, roughness: 0.4 }),
    plinthBlack: new THREE.MeshStandardMaterial({ color: 0x1e1e1e, roughness: 0.6 }),
    counterOak: new THREE.MeshStandardMaterial({ color: 0x9e8c76, roughness: 0.55 }),
    stainless: new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.25, metalness: 0.85 }),
    backsplash: new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.3 }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
    appliance: new THREE.MeshStandardMaterial({ color: 0xdadce0, roughness: 0.35, metalness: 0.3 }),
  };

  // 1. Floor Slabs
  placeBox(0, -0.150, 0, 8.925, 0, 7.950, mats.concreteFloor, group, false, true);

  // Bathroom & toilet matte anthracite/warm-grey ceramic floor tile texture (45x45 cm grid)
  const makeFloorTileTexture = (repeatX, repeatZ) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#73767a';
    ctx.fillRect(0, 0, 256, 256);
    // Subtle stone grain variation
    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 256; x += 8) {
        const v = ((x * 13 + y * 29) % 11) - 5;
        ctx.fillStyle = v > 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
        ctx.fillRect(x, y, 8, 8);
      }
    }
    ctx.strokeStyle = '#53565a';
    ctx.lineWidth = 4;
    for (let p = 0; p <= 256; p += 128) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(256, p);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatZ);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const bathFloorTex = makeFloorTileTexture(1.5, 3.8);
  const toiletFloorTex = makeFloorTileTexture(1.5, 2.1);
  mats.bathFloorTile = new THREE.MeshStandardMaterial({ map: bathFloorTex, roughness: 0.62, metalness: 0.04 });
  mats.toiletFloorTile = new THREE.MeshStandardMaterial({ map: toiletFloorTex, roughness: 0.62, metalness: 0.04 });

  // Bathroom & toilet tiled floor
  placeBox(4.250, 0.001, 4.820, 5.491, 0.006, 7.950, mats.bathFloorTile, group, false, true);
  placeBox(1.700, 0.001, 4.800, 2.600, 0.006, 6.080, mats.toiletFloorTile, group, false, true);

  // 2. Exterior Walls (extruded outward outside [0, 8.925] x [0, 7.950])
  // North wall (z = -0.250 to 0.000)
  placeWallWithOpenings('x', -EXT_T, 8.925 + EXT_T, -EXT_T, 0, H, [
    { min: 0.550, max: 2.380, yMin: 0.800, yMax: 2.470 }, // 02 slaapkamer window (1.83 x 1.67)
    { min: 3.750, max: 4.920, yMin: 0.800, yMax: 2.500 }, // 03 slaapkamer window (1.17 x 1.70)
    { min: 6.495, max: 8.545, yMin: 0.050, yMax: 2.450 }, // 01 woonkamer balcony/window (2.05 x 2.40)
  ], mats.extWall, group, cutawayWalls);

  addWindow('x', 0.550, 2.380, -EXT_T, 0, 0.800, 2.470, mats.windowFrame, mats.glass, group, mats.windowSill);
  addWindow('x', 3.750, 4.920, -EXT_T, 0, 0.800, 2.500, mats.windowFrame, mats.glass, group, mats.windowSill);
  addWindow('x', 7.445, 8.545, -EXT_T, 0, 0.050, 2.450, mats.windowFrame, mats.glass, group);
  addDoor('x', 6.495, 7.445, -EXT_T, 0, 2.450, -1, mats.windowFrame, mats.glass, group);

  // South wall (z = 7.950 to 8.200)
  placeWallWithOpenings('x', -EXT_T, 8.925 + EXT_T, 7.950, 7.950 + EXT_T, H, [
    { min: 2.800, max: 3.700, yMin: 0, yMax: 2.300 }, // Front door
  ], mats.extWall, group, cutawayWalls);
  addDoor('x', 2.800, 3.700, 7.950, 7.950 + EXT_T, 2.300, -1, mats.doorFrame, mats.doorLeaf, group);

  // West wall (x = -0.250 to 0.000)
  placeWallWithOpenings('z', 0, 7.950, -EXT_T, 0, H, [], mats.extWall, group, cutawayWalls);

  // East wall (x = 8.925 to 9.175)
  placeWallWithOpenings('z', 0, 7.950, 8.925, 8.925 + EXT_T, H, [], mats.extWall, group, cutawayWalls);

  // 3. Interior Walls (0.100 m nominal)
  // Between 02 slaapkamer (x=3.000) and 03/04 (x=3.100)
  placeWallWithOpenings('z', 0, 4.700, 3.000, 3.100, H, [
    { min: 3.700, max: 4.550, yMin: 0, yMax: 2.115 }, // Door into 02
  ], mats.intWall, group, cutawayWalls);
  addDoor('z', 3.700, 4.550, 3.000, 3.100, 2.115, -1, mats.doorFrame, mats.doorLeaf, group);

  // South wall of 03 slaapkamer (z=3.500 to 3.600, x=3.100 to 5.414)
  placeWallWithOpenings('x', 3.100, 5.414, 3.500, 3.600, H, [
    { min: 3.150, max: 4.000, yMin: 0, yMax: 2.115 }, // Door into 03
  ], mats.intWall, group, cutawayWalls);
  addDoor('x', 3.150, 4.000, 3.500, 3.600, 2.115, -1, mats.doorFrame, mats.doorLeaf, group);

  // East wall of 03 slaapkamer / West wall of 01 woonkamer (x=5.300 to 5.514, z=0 to 3.600)
  placeBox(5.300, 0, 0, 5.514, H, 3.600, mats.intWall, group);

  // Between 04 hal and 01 woonkamer (x=5.414 to 5.514, z=3.600 to 4.820)
  placeWallWithOpenings('z', 3.600, 4.820, 5.414, 5.514, H, [
    { min: 3.750, max: 4.600, yMin: 0, yMax: 2.115 }, // Door into 01
  ], mats.intWall, group, cutawayWalls);
  addDoor('z', 3.750, 4.600, 5.414, 5.514, 2.115, 1, mats.doorFrame, mats.doorLeaf, group);

  // Between 05 badk. and 01 woonkamer/kitchen (x=5.491 to 5.725, z=4.820 to 7.950)
  placeBox(5.491, 0, 4.820, 5.725, H, 7.950, mats.intWall, group);

  // North wall of 05 badk. (z=4.720 to 4.820, x=4.150 to 5.514)
  placeBox(4.150, 0, 4.720, 5.514, H, 4.820, mats.intWall, group);

  // West wall of 05 badk. (x=4.150 to 4.250, z=4.820 to 6.716)
  placeWallWithOpenings('z', 4.820, 6.716, 4.150, 4.250, H, [
    { min: 5.550, max: 6.400, yMin: 0, yMax: 2.115 }, // Door into 05 badk.
  ], mats.intWall, group, cutawayWalls);
  addDoor('z', 5.550, 6.400, 4.150, 4.250, 2.115, 1, mats.doorFrame, mats.doorLeaf, group);

  // Meterkast (mk) enclosure: x=[4.150, 4.491], z=[6.716, 7.620]
  placeBox(4.050, 0, 6.716, 4.591, H, 6.816, mats.intWall, group); // North of mk
  placeBox(4.050, 0, 6.716, 4.150, H, 7.620, mats.intWall, group); // West of mk (door/panel)
  placeBox(4.491, 0, 6.716, 4.591, H, 7.950, mats.intWall, group); // East of mk / West of shower
  placeBox(4.050, 0, 7.620, 4.591, H, 7.950, mats.intWall, group); // South of mk

  // South wall of 02 slaapkamer / North wall of 07 shaft & 06 toilet (z=4.700 to 4.800, x=0 to 3.100)
  placeBox(0, 0, 4.700, 3.100, H, 4.800, mats.intWall, group);

  // Closed shaft in 07: x=[0, 1.580], z=[4.800, 5.300]
  placeBox(0, 0, 4.800, 1.580, H, 5.400, mats.intWall, group);

  // Between 06 toilet and 04 hal (x=2.600 to 2.700, z=4.800 to 6.080)
  placeWallWithOpenings('z', 4.800, 6.080, 2.600, 2.700, H, [
    { min: 5.150, max: 5.950, yMin: 0, yMax: 2.115 }, // Door outward into 04 hal
  ], mats.intWall, group, cutawayWalls);
  addDoor('z', 5.150, 5.950, 2.600, 2.700, 2.115, 1, mats.doorFrame, mats.doorLeaf, group);

  // Between 06 toilet and 08 berging (z=6.080 to 6.200, x=1.580 to 2.700)
  placeBox(1.580, 0, 6.080, 2.700, H, 6.200, mats.intWall, group);

  // Between 07 techniek and 06/08 (x=1.580 to 1.700, z=4.800 to 7.950)
  placeBox(1.580, 0, 4.800, 1.700, H, 6.200, mats.intWall, group);

  // Between 08 berging and 04 hal (x=2.600 to 2.700, z=6.200 to 7.950)
  placeWallWithOpenings('z', 6.200, 7.950, 2.600, 2.700, H, [
    { min: 6.250, max: 7.100, yMin: 0, yMax: 2.115 }, // Door into 08 berging
  ], mats.intWall, group, cutawayWalls);
  addDoor('z', 6.250, 7.100, 2.600, 2.700, 2.115, -1, mats.doorFrame, mats.doorLeaf, group);

  // 4. Balcony (09 balkon): x=[5.514, 8.925], z=[-1.400, -0.250]
  placeBox(5.514, -0.150, -1.400, 8.925, 0.000, -0.250, mats.balconySlab, group, true, true);
  // Sage-green vertical bar railing (#7d907b)
  const railH = 1.050;
  placeBox(5.514, railH - 0.04, -1.400, 8.925, railH, -1.360, mats.railing, group);
  placeBox(5.514, railH - 0.04, -1.400, 5.554, railH, -0.250, mats.railing, group);
  placeBox(8.885, railH - 0.04, -1.400, 8.925, railH, -0.250, mats.railing, group);
  for (let x = 5.55; x <= 8.90; x += 0.14) {
    placeBox(x, 0, -1.390, x + 0.02, railH - 0.04, -1.370, mats.railing, group);
  }
  for (let z = -1.36; z <= -0.30; z += 0.14) {
    placeBox(5.524, 0, z, 5.544, railH - 0.04, z + 0.02, mats.railing, group);
    placeBox(8.895, 0, z, 8.915, railH - 0.04, z + 0.02, mats.railing, group);
  }

  // 5. Kitchen (South Wall z = 7.950, depth 0.600 m -> z: [7.350, 7.950])
  const makeTileTexture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f6f7f5';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#cfd3d6';
    ctx.lineWidth = 4;
    for (let p = 0; p <= 256; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(256, p);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2.5);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const makeOakCounterTexture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#9c8368';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(65, 48, 32, 0.14)' : 'rgba(220, 200, 175, 0.08)';
      ctx.fillRect(0, y, 256, 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const tileTex = makeTileTexture();
  const oakTex = makeOakCounterTexture();
  const matBacksplashTiled = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.25, metalness: 0.05 });
  const matCounterOakTex = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.55, metalness: 0.04 });
  const matCarcassSeam = new THREE.MeshStandardMaterial({ color: 0x2e333a, roughness: 0.7 });
  const matCabDoor = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.32, metalness: 0.04 });
  const matHandle = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.22, metalness: 0.85 });
  const matSinkBasin = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.35, metalness: 0.65 });
  mats.backsplashTiled = matBacksplashTiled;
  mats.counterOakTex = matCounterOakTex;
  mats.carcassSeam = matCarcassSeam;
  mats.cabDoor = matCabDoor;
  mats.handle = matHandle;
  mats.sinkBasin = matSinkBasin;

  // Unpainted drywall strip (y: [1.55, 2.64], #b5a97e)
  placeBox(5.725, 1.550, 7.935, 8.925, H, 7.950, mats.drywallRaw, group);
  // White square backsplash tiles (y: [0, 1.55]) on back & both 60cm side returns
  placeBox(5.725, 0.000, 7.935, 8.925, 1.550, 7.950, matBacksplashTiled, group);
  placeBox(5.725, 0.000, 7.350, 5.740, 1.550, 7.950, matBacksplashTiled, group);
  placeBox(8.910, 0.000, 7.350, 8.925, 1.550, 7.950, matBacksplashTiled, group);

  // Base cabinets x=[6.340, 8.140], y=[0, 0.850]
  placeBox(6.340, 0.000, 7.410, 8.140, 0.120, 7.950, mats.plinthBlack, group); // recessed toe-kick
  placeBox(6.340, 0.120, 7.368, 8.140, 0.850, 7.950, matCarcassSeam, group);    // dark seam-reveal carcass

  for (let i = 0; i < 3; i += 1) {
    const bx0 = 6.340 + i * 0.600;
    const bx1 = bx0 + 0.600;
    const midX = (bx0 + bx1) / 2;

    // Top drawer front
    placeBox(bx0 + 0.004, 0.700, 7.345, bx1 - 0.004, 0.844, 7.368, matCabDoor, group);
    if (i !== 1) {
      placeBox(midX - 0.065, 0.766, 7.325, midX + 0.065, 0.778, 7.345, matHandle, group);
    }

    // Lower door panel
    placeBox(bx0 + 0.004, 0.124, 7.345, bx1 - 0.004, 0.694, 7.368, matCabDoor, group);
    placeBox(midX - 0.065, 0.634, 7.325, midX + 0.065, 0.646, 7.345, matHandle, group);
  }

  // Grey-oak countertop x=[6.340, 8.925], y=[0.850, 0.888]
  placeBox(6.340, 0.850, 7.335, 8.925, 0.888, 7.950, matCounterOakTex, group);

  // Stainless sink in center bay x=[6.940, 7.540] + recessed basin + curved faucet
  placeBox(6.980, 0.888, 7.420, 7.500, 0.896, 7.840, mats.stainless, group);
  placeBox(7.010, 0.892, 7.450, 7.470, 0.898, 7.810, matSinkBasin, group);
  placeBox(7.228, 0.896, 7.855, 7.252, 1.135, 7.879, mats.stainless, group); // faucet stem
  placeBox(7.228, 1.115, 7.720, 7.252, 1.135, 7.879, mats.stainless, group); // faucet spout

  // 3x600mm upper cabinets x=[6.340, 8.140], y=[1.450, 2.150], z=[7.600, 7.950]
  placeBox(6.340, 1.450, 7.618, 8.140, 2.150, 7.950, matCarcassSeam, group);
  for (let i = 0; i < 3; i += 1) {
    const ux0 = 6.340 + i * 0.600;
    const ux1 = ux0 + 0.600;
    const uMidX = (ux0 + ux1) / 2;
    placeBox(ux0 + 0.004, 1.454, 7.595, ux1 - 0.004, 2.146, 7.618, matCabDoor, group);
    placeBox(uMidX - 0.065, 1.490, 7.575, uMidX + 0.065, 1.502, 7.595, matHandle, group);
  }

  // 6. Bathroom (05 badk.), Toilet (06), Techniek (07)
  // Glossy white vertical stack-bond wall tile texture (matches real apartment key_04)
  const makeWallTileTexture = (repX, repY) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f5f6f4';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#d4d8dc';
    ctx.lineWidth = 3;
    // Vertical rectangular tiles (4 across x 3 high per tile repeat)
    for (let x = 0; x <= 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y <= 256; y += 85) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  mats.bathWallTile = new THREE.MeshStandardMaterial({
    map: makeWallTileTexture(3.0, 3.2),
    roughness: 0.22,
    metalness: 0.04,
  });
  mats.toiletWallTile = new THREE.MeshStandardMaterial({
    map: makeWallTileTexture(1.6, 1.5),
    roughness: 0.22,
    metalness: 0.04,
  });
  mats.chrome = new THREE.MeshStandardMaterial({ color: 0xe2e6ea, roughness: 0.14, metalness: 0.92 });
  mats.mirrorGlass = new THREE.MeshStandardMaterial({ color: 0xdce7ef, roughness: 0.06, metalness: 0.92 });
  mats.ledWarm = new THREE.MeshStandardMaterial({
    color: 0xfff7e6,
    emissive: 0xffe8b8,
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });
  mats.towelFabric = new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.92, metalness: 0.0 });
  mats.vanityOak = new THREE.MeshStandardMaterial({ color: 0xb69570, roughness: 0.52, metalness: 0.04 });
  mats.showerGlass = new THREE.MeshPhysicalMaterial({
    color: 0xe2f2f8,
    transparent: true,
    opacity: 0.30,
    roughness: 0.06,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  // --- 05 BADKAMER (Full-height wall tiles, floating oak/white vanity, backlit mirror, walk-in rain shower, towel radiator) ---
  // Full-height bathroom wall tiles
  placeBox(4.250, 0.006, 4.820, 5.491, H, 4.828, mats.bathWallTile, group, false, true); // North
  placeBox(5.483, 0.006, 4.820, 5.491, H, 7.950, mats.bathWallTile, group, false, true); // East
  placeBox(4.591, 0.006, 7.942, 5.491, H, 7.950, mats.bathWallTile, group, false, true); // South (shower)
  placeBox(4.591, 0.006, 6.716, 4.599, H, 7.950, mats.bathWallTile, group, false, true); // West shower (mk east)
  placeBox(4.250, 0.006, 6.708, 4.591, H, 6.716, mats.bathWallTile, group, false, true); // mk north return
  placeBox(4.250, 0.006, 4.820, 4.258, H, 5.550, mats.bathWallTile, group, false, true); // West north of door
  placeBox(4.250, 0.006, 6.400, 4.258, H, 6.716, mats.bathWallTile, group, false, true); // West south of door
  placeBox(4.250, 2.115, 5.550, 4.258, H, 6.400, mats.bathWallTile, group, false, true); // Above door

  // Floating Sink Vanity on North wall (x=[4.32, 5.12], z=[4.83, 5.29], y=[0.48, 0.88])
  placeBox(4.320, 0.480, 4.832, 5.120, 0.840, 5.270, mats.vanityOak, group); // Warm oak floating carcass
  // Two crisp drawer fronts + brushed chrome edge pulls
  placeBox(4.328, 0.665, 5.270, 5.112, 0.834, 5.288, mats.vanityOak, group);
  placeBox(4.328, 0.486, 5.270, 5.112, 0.655, 5.288, mats.vanityOak, group);
  placeBox(4.328, 0.656, 5.268, 5.112, 0.664, 5.284, mats.carcassSeam, group);
  placeBox(4.600, 0.816, 5.288, 4.840, 0.828, 5.302, mats.chrome, group);
  placeBox(4.600, 0.638, 5.288, 4.840, 0.650, 5.302, mats.chrome, group);
  // Sculpted white ceramic integrated basin top
  placeBox(4.310, 0.840, 4.830, 5.130, 0.888, 5.295, mats.ceramic, group);
  placeBox(4.440, 0.884, 4.920, 5.000, 0.892, 5.220, mats.sinkBasin, group); // recessed basin interior
  placeBox(4.700, 0.888, 5.055, 4.740, 0.896, 5.095, mats.chrome, group); // chrome waste plug
  // Modern chrome single-lever mixer faucet
  const bathFaucetBody = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.140, 16), mats.chrome);
  bathFaucetBody.position.set(4.720, 0.958, 4.885);
  group.add(bathFaucetBody);
  placeBox(4.706, 0.990, 4.885, 4.734, 1.012, 5.015, mats.chrome, group); // spout
  placeBox(4.712, 1.028, 4.875, 4.728, 1.040, 4.950, mats.chrome, group); // lever
  // Small soap dispenser on vanity corner
  const soapBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.115, 16), mats.plinthBlack);
  soapBottle.position.set(4.380, 0.946, 4.910);
  group.add(soapBottle);
  placeBox(4.374, 1.005, 4.904, 4.386, 1.032, 4.945, mats.chrome, group);

  // Backlit Frameless Bathroom Mirror above vanity (x=[4.34, 5.10], y=[1.06, 1.88])
  placeBox(4.335, 1.055, 4.830, 5.105, 1.885, 4.842, mats.ledWarm, group, false, false); // warm LED halo
  placeBox(4.345, 1.065, 4.842, 5.095, 1.875, 4.852, mats.mirrorGlass, group, false, false); // mirror pane
  placeBox(4.355, 1.830, 4.852, 5.085, 1.855, 4.858, mats.ledWarm, group, false, false); // top frosted LED bar

  // Towel Radiator (handdoekradiator) on East wall (x=5.48, z=[5.15, 5.75], y=[0.88, 2.02])
  placeBox(5.430, 0.880, 5.150, 5.455, 2.020, 5.178, mats.cabWhite, group); // north vertical collector
  placeBox(5.430, 0.880, 5.722, 5.455, 2.020, 5.750, mats.cabWhite, group); // south vertical collector
  for (let ry = 0.94; ry <= 1.98; ry += 0.08) {
    placeBox(5.432, ry, 5.175, 5.450, ry + 0.020, 5.725, mats.cabWhite, group);
  }
  // Draped warm-beige bath towel on radiator
  placeBox(5.405, 1.160, 5.250, 5.434, 1.540, 5.650, mats.towelFabric, group);

  // Open Shower Zone (x=[4.591, 5.491], z=[6.716, 7.950]) — completely open, no divider/screen
  // Recessed stainless linear shower drain (douchedrain)
  placeBox(4.700, 0.005, 7.780, 5.380, 0.009, 7.855, mats.stainless, group, false, true);

  // Thermostatic Rain Shower Set on East wall (x=5.483, z=7.350)
  placeBox(5.435, 1.080, 7.210, 5.483, 1.125, 7.490, mats.chrome, group); // thermostatic mixer bar
  const riserPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.100, 14), mats.chrome);
  riserPipe.position.set(5.445, 1.660, 7.350);
  group.add(riserPipe);
  placeBox(5.130, 2.195, 7.338, 5.455, 2.218, 7.362, mats.chrome, group); // overhead shower arm
  const rainHead = new THREE.Mesh(new THREE.CylinderGeometry(0.120, 0.125, 0.018, 24), mats.chrome);
  rainHead.position.set(5.140, 2.185, 7.350);
  group.add(rainHead);
  // Handheld shower wand
  const handShower = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.210, 14), mats.chrome);
  handShower.rotation.z = 0.25;
  handShower.position.set(5.410, 1.480, 7.390);
  group.add(handShower);

  // --- 06 TOILET (Matches real key_04: white wall tiles to 1.25 m, tiled Geberit cistern + dual-flush plate, sculpted wall-hung toilet, handbasin + mirror) ---
  const tileH = 1.250;
  // Wall tiles up to 1.25 m + chrome top trim strip
  placeBox(1.700, 0.006, 4.800, 1.708, tileH, 6.080, mats.toiletWallTile, group, false, true); // West
  placeBox(1.700, 0.006, 6.072, 2.600, tileH, 6.080, mats.toiletWallTile, group, false, true); // South
  placeBox(1.700, 1.200, 4.800, 2.600, tileH, 4.808, mats.toiletWallTile, group, false, true); // North strip above cistern
  placeBox(2.592, 0.006, 4.800, 2.600, tileH, 5.150, mats.toiletWallTile, group, false, true); // East north of door
  placeBox(2.592, 0.006, 5.950, 2.600, tileH, 6.080, mats.toiletWallTile, group, false, true); // East south of door
  // Chrome tile trim cap at y = 1.250
  placeBox(1.700, tileH, 4.800, 1.712, tileH + 0.012, 6.080, mats.chrome, group);
  placeBox(1.700, tileH, 6.068, 2.600, tileH + 0.012, 6.080, mats.chrome, group);
  placeBox(1.700, tileH, 4.800, 2.600, tileH + 0.012, 4.812, mats.chrome, group);

  // Tiled Geberit built-in cistern ledge (voorzetwand) on North wall (z=[4.800, 4.980], y=[0.006, 1.200])
  placeBox(1.700, 0.006, 4.800, 2.600, 1.190, 4.980, mats.toiletWallTile, group);
  placeBox(1.700, 1.190, 4.800, 2.600, 1.208, 4.990, mats.ceramic, group); // crisp ledge cap
  // Chrome Geberit dual-flush plate (x=2.150, y=1.010, z=4.982)
  placeBox(2.025, 0.930, 4.978, 2.275, 1.090, 4.990, mats.chrome, group);
  placeBox(2.055, 0.960, 4.988, 2.155, 1.060, 4.996, mats.cabWhite, group); // large flush button
  placeBox(2.170, 0.972, 4.988, 2.245, 1.048, 4.996, mats.cabWhite, group); // small flush button

  // Sculpted Wall-Hung Ceramic Toilet (zwevend toilet) at x=2.150, z=[4.980, 5.510], y=[0.130, 0.440]
  // Back mounting shroud
  placeBox(1.985, 0.145, 4.980, 2.315, 0.405, 5.290, mats.ceramic, group);
  // Rounded D-front bowl
  const bowlCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.125, 0.255, 24), mats.ceramic);
  bowlCyl.position.set(2.150, 0.275, 5.310);
  bowlCyl.castShadow = true;
  bowlCyl.receiveShadow = true;
  group.add(bowlCyl);
  // Contoured toilet seat + closed lid
  placeBox(1.982, 0.405, 5.015, 2.318, 0.425, 5.315, mats.ceramic, group);
  const seatFront = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.022, 24), mats.ceramic);
  seatFront.position.set(2.150, 0.416, 5.315);
  group.add(seatFront);
  const lidFront = new THREE.Mesh(new THREE.CylinderGeometry(0.164, 0.164, 0.016, 24), mats.ceramic);
  lidFront.position.set(2.150, 0.435, 5.310);
  group.add(lidFront);
  placeBox(1.986, 0.426, 5.025, 2.314, 0.443, 5.310, mats.ceramic, group);
  // Chrome hinge pins
  placeBox(2.060, 0.425, 5.010, 2.085, 0.446, 5.030, mats.chrome, group);
  placeBox(2.215, 0.425, 5.010, 2.240, 0.446, 5.030, mats.chrome, group);

  // Compact Ceramic Handbasin (fonteintje) on West wall (x=[1.708, 1.930], z=[5.38, 5.76], y=[0.81, 0.90])
  placeBox(1.708, 0.810, 5.380, 1.930, 0.895, 5.760, mats.ceramic, group);
  placeBox(1.745, 0.888, 5.420, 1.900, 0.898, 5.720, mats.sinkBasin, group); // recessed basin
  // Chrome cold-water fountain tap
  const fontTap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.110, 14), mats.chrome);
  fontTap.position.set(1.750, 0.945, 5.445);
  group.add(fontTap);
  placeBox(1.750, 0.965, 5.440, 1.835, 0.980, 5.465, mats.chrome, group);
  // Chrome bottle-trap siphon underneath
  const siphonStem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.140, 14), mats.chrome);
  siphonStem.position.set(1.810, 0.740, 5.570);
  group.add(siphonStem);
  const siphonTrap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.075, 14), mats.chrome);
  siphonTrap.position.set(1.810, 0.690, 5.570);
  group.add(siphonTrap);
  placeBox(1.708, 0.695, 5.558, 1.810, 0.718, 5.582, mats.chrome, group);
  // Compact mirror above handbasin on West wall (y=[1.08, 1.62])
  placeBox(1.708, 1.075, 5.390, 1.720, 1.625, 5.750, mats.plinthBlack, group);
  placeBox(1.720, 1.085, 5.400, 1.726, 1.615, 5.740, mats.mirrorGlass, group, false, false);
  // Chrome toilet roll holder on West wall next to toilet (z=5.14, y=0.66)
  placeBox(1.708, 0.655, 5.100, 1.785, 0.675, 5.220, mats.chrome, group);
  const tpRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.105, 16), mats.cabWhite);
  tpRoll.rotation.x = Math.PI / 2;
  tpRoll.position.set(1.765, 0.640, 5.160);
  group.add(tpRoll);
  // Hand towel hook & small towel next to basin
  placeBox(1.708, 0.920, 5.830, 1.745, 0.945, 5.855, mats.chrome, group);
  placeBox(1.716, 0.680, 5.800, 1.748, 0.920, 5.885, mats.towelFabric, group);

  // Heat pump + WTW in 07 (z: [5.45, 6.10])
  placeBox(0.100, 0.000, 5.450, 1.400, 1.950, 6.100, mats.appliance, group);
  // Washing machine placeholder wm: x=[0.05, 0.65], z=[7.30, 7.90]
  placeBox(0.050, 0.000, 7.300, 0.650, 0.850, 7.900, mats.appliance, group);

  // 7. Ceiling Slab (toggleable)
  placeBox(-EXT_T, H, -EXT_T, 8.925 + EXT_T, H + 0.120, 7.950 + EXT_T, mats.ceiling, ceilingGroup, false, true);

  // 8. Dimensions Overlay (toggleable)
  const dimensionsGroup = new THREE.Group();
  dimensionsGroup.name = 'DimensionsOverlay';
  dimensionsGroup.visible = false;
  group.add(dimensionsGroup);

  const dimSprites = [];
  const makeLabelSprite = (text, subtext = '', scale = 0.85) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 512;
    canvas.height = subtext ? 128 : 84;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    const r = 18;
    ctx.beginPath();
    ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 32px system-ui, -apple-system, sans-serif';
    ctx.fillText(text, canvas.width / 2, subtext ? 44 : canvas.height / 2);

    if (subtext) {
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '500 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(subtext, canvas.width / 2, 88);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(scale * 2.2, scale * 2.2 * (canvas.height / canvas.width), 1);
    sprite.renderOrder = 20;
    dimSprites.push({ tex, mat });
    return sprite;
  };

  const dimLineMat = new THREE.LineBasicMaterial({ color: 0x0284c7, depthTest: false, transparent: true, opacity: 0.9 });
  const addDimLine = (p1, p2, label, scale = 0.65) => {
    const pts = [new THREE.Vector3(...p1), new THREE.Vector3(...p2)];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, dimLineMat);
    line.renderOrder = 19;
    dimensionsGroup.add(line);

    const mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2 + 0.08, (p1[2] + p2[2]) / 2];
    const sp = makeLabelSprite(label, '', scale);
    sp.position.set(...mid);
    dimensionsGroup.add(sp);
  };

  // Overall Exterior Dimensions
  addDimLine([0, 0.06, -0.55], [8.925, 0.06, -0.55], 'Totale breedte: 8,93 m', 0.8);
  addDimLine([9.45, 0.06, 0], [9.45, 0.06, 7.95], 'Totale diepte: 7,95 m', 0.8);
  addDimLine([9.35, 0, -0.35], [9.35, 2.64, -0.35], 'Plafond: 2,64 m', 0.75);

  // Room Dimension Badges
  [
    { pos: [7.20, 0.25, 3.20], title: '01 Woonkamer (26,4 m²)', sub: '7,95 × 3,41 / 3,20 m' },
    { pos: [1.50, 0.25, 2.35], title: '02 Slaapkamer (14,1 m²)', sub: '4,70 × 3,00 m' },
    { pos: [4.20, 0.25, 1.75], title: '03 Slaapkamer (7,7 m²)', sub: '3,50 × 2,20 m' },
    { pos: [3.60, 0.25, 5.20], title: '04 Hal (7,1 m²)', sub: '4,35 × 1,35 / 2,31 m' },
    { pos: [4.85, 0.25, 5.80], title: '05 Badkamer (3,5 m²)', sub: '3,13 × 1,24 / 0,90 m' },
    { pos: [2.15, 0.25, 5.44], title: '06 Toilet (1,2 m²)', sub: '1,28 × 0,90 m' },
    { pos: [1.20, 0.25, 6.80], title: '07/08 Berging (5,8 m²)', sub: '2,60 × 2,55 m' },
    { pos: [7.20, 0.25, -0.82], title: '09 Balkon (4,4 m²)', sub: '3,41 m breed' },
  ].forEach((r) => {
    const sp = makeLabelSprite(r.title, r.sub, 0.85);
    sp.position.set(...r.pos);
    dimensionsGroup.add(sp);
  });

  // Kitchen Recess Lines
  addDimLine([5.725, 0.96, 7.22], [6.340, 0.96, 7.22], 'Koelkast 61,5×60 cm', 0.55);
  addDimLine([6.340, 0.96, 7.22], [8.140, 0.96, 7.22], 'Kastjes 180 cm', 0.55);
  addDimLine([8.140, 0.96, 7.22], [8.890, 0.96, 7.22], 'Vaatwasser 75×85×60', 0.55);

  // Window / Curtain Reveal Badges
  [
    { pos: [7.52, 1.50, 0.12], title: 'Dagkant 205×240 cm' },
    { pos: [1.46, 1.65, 0.12], title: 'Dagkant 183×167 cm' },
    { pos: [4.34, 1.65, 0.12], title: 'Dagkant 117×170 cm' },
  ].forEach((w) => {
    const sp = makeLabelSprite(w.title, '', 0.6);
    sp.position.set(...w.pos);
    dimensionsGroup.add(sp);
  });

  return {
    group,
    ceilingGroup,
    dimensionsGroup,
    cutawayWalls,
    whiteMaterials: [mats.intWall, mats.extWall, mats.ceiling],
    wallMaterials: [mats.intWall, mats.extWall],
    doorMaterial: mats.doorLeaf,
    mirrorLight: mats.ledWarm,
    dispose() {
      group.traverse((obj) => {
        if (obj.isMesh || obj.isLine) {
          obj.geometry?.dispose();
        }
      });
      dimLineMat.dispose();
      dimSprites.forEach(({ tex, mat }) => {
        tex.dispose();
        mat.dispose();
      });
      Object.values(mats).forEach((m) => m.dispose());
    },
  };
}
