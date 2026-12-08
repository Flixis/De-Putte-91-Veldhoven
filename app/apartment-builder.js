import * as THREE from 'three';
import {
  createConcreteMaterial,
  createPlasterMaterial,
  createTileMaterial,
  createWoodFurnitureMaterial,
  createBrushedMetalMaterial,
  createBrickMaterial,
  disposeMaterial,
} from './materials.js';

const H = 2.640;
const EXT_T = 0.250;
const INT_T = 0.100;
const DOOR_LEAF_H = 2.315;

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
 * Adds a 4-bar rectangular perimeter frame in the X-Y plane spanning z0..z1.
 */
function addXYFrame(x0, x1, y0, y1, z0, z1, thickSide, thickBottom, thickTop, mat, parent, castShadow = true) {
  placeBox(x0, y0, z0, x1, y0 + thickBottom, z1, mat, parent, castShadow, true);
  placeBox(x0, y1 - thickTop, z0, x1, y1, z1, mat, parent, castShadow, true);
  placeBox(x0, y0 + thickBottom, z0, x0 + thickSide, y1 - thickTop, z1, mat, parent, castShadow, true);
  placeBox(x1 - thickSide, y0 + thickBottom, z0, x1, y1 - thickTop, z1, mat, parent, castShadow, true);
}

/**
 * Adds a realistic Dutch white uPVC/aluminum bedroom window with layered outer frame,
 * inner sash profile, slim dark rubber gasket, interior white sill (vensterbank),
 * exterior aluminum drip sill (waterslag), and brushed silver tilt-turn handle.
 */
function addBedroomWindow(min, max, c0, c1, yMin, yMax, opts, mats, parent) {
  const revealDepth = opts.revealDepth ?? 0.115;
  const zOut = c0 + 0.012;
  const zIn = c1 - revealDepth;
  const outerT = 0.050;
  const midZ = (zOut + zIn) * 0.5;

  // Outer perimeter white uPVC/aluminum frame
  addXYFrame(min, max, yMin, yMax, zOut, zIn, outerT, outerT, outerT, mats.windowFrame, parent, true);

  // Build 1 or 2 glazed panels (split by asymmetric vertical mullion if specified)
  const panels = [];
  if (opts.mullionRatio && opts.mullionRatio > 0.2 && opts.mullionRatio < 0.8) {
    const mullW = 0.054;
    const mx = min + (max - min) * opts.mullionRatio;
    placeBox(mx - mullW * 0.5, yMin + outerT, zOut, mx + mullW * 0.5, yMax - outerT, zIn, mats.windowFrame, parent);
    panels.push({ x0: min + outerT, x1: mx - mullW * 0.5, operable: false });
    panels.push({ x0: mx + mullW * 0.5, x1: max - outerT, operable: true });
  } else {
    panels.push({ x0: min + outerT, x1: max - outerT, operable: true });
  }

  for (const p of panels) {
    const sashT = p.operable ? 0.044 : 0.026;
    const sashZ0 = p.operable ? zOut + 0.014 : zOut + 0.024;
    const sashZ1 = p.operable ? zIn + 0.012 : zIn - 0.006;
    const py0 = yMin + outerT;
    const py1 = yMax - outerT;

    // Layered inner sash profile
    addXYFrame(p.x0, p.x1, py0, py1, sashZ0, sashZ1, sashT, sashT, sashT, mats.windowFrame, parent, true);

    // Slim dark rubber gasket around glazing edge
    const gx0 = p.x0 + sashT;
    const gx1 = p.x1 - sashT;
    const gy0 = py0 + sashT;
    const gy1 = py1 - sashT;
    const gT = 0.009;
    addXYFrame(gx0, gx1, gy0, gy1, midZ - 0.015, midZ + 0.015, gT, gT, gT, mats.windowGasket, parent, false);

    // Clear double-glazed pane
    placeBox(
      gx0 + gT, gy0 + gT, midZ - 0.006,
      gx1 - gT, gy1 - gT, midZ + 0.006,
      mats.glass, parent, false, false
    );

    // Brushed silver tilt-turn window handle on operable sash
    if (p.operable) {
      const hx = p.x0 + sashT * 0.52;
      const hy = (py0 + py1) * 0.48;
      const hz = sashZ1;
      // Escutcheon backplate
      placeBox(hx - 0.012, hy - 0.032, hz, hx + 0.012, hy + 0.032, hz + 0.008, mats.handleMetal, parent, false, true);
      // Spindle neck + downward lever
      placeBox(hx - 0.006, hy - 0.006, hz + 0.008, hx + 0.006, hy + 0.006, hz + 0.036, mats.handleMetal, parent, false, true);
      placeBox(hx - 0.007, hy - 0.105, hz + 0.028, hx + 0.007, hy + 0.007, hz + 0.042, mats.handleMetal, parent, false, true);
    }
  }

  // Interior white window sill (vensterbank) protruding cleanly into room
  placeBox(
    min - 0.025, yMin - 0.022, zIn - 0.006,
    max + 0.025, yMin + 0.003, c1 + 0.030,
    mats.windowSill, parent, true, true
  );

  // Exterior aluminum drip sill (waterslag)
  placeBox(
    min - 0.012, yMin - 0.014, c0 - 0.026,
    max + 0.012, yMin + 0.002, zOut + 0.008,
    mats.exteriorSill, parent, true, true
  );
}

/**
 * Adds the living room balcony door + tall fixed side window assembly
 * (x: [6.495, 8.545], y: [0.050, 2.450]) matching real De Putte 91 white frames.
 * Door leaf is kept cleanly closed so double-frame geometry stays crisp.
 */
function addBalconyUnit(xMin, xSplit, xMax, c0, c1, yMin, yMax, mats, parent) {
  const zOut = c0 + 0.006; // -0.244
  const zIn = c1 - 0.155;  // -0.155 -> realistic ~15.5-17 cm interior curtain reveal (dagkant)
  const midZ = (zOut + zIn) * 0.5;
  const outerT = 0.054;
  const mullW = 0.060;

  // Dark anodized threshold sill (onderdorpel) spanning base of opening
  placeBox(xMin - 0.004, yMin - 0.004, c0 - 0.018, xMax + 0.004, yMin + 0.026, zIn + 0.028, mats.thresholdDark, parent, true, true);
  // Slim interior dark sill transition lip across reveal base
  placeBox(xMin, yMin - 0.001, zIn + 0.028, xMax, yMin + 0.008, c1 - 0.002, mats.thresholdDark, parent, false, true);

  const frameBottom = yMin + 0.026;

  // White outer frame (left jamb, right jamb, top head, center mullion)
  placeBox(xMin, frameBottom, zOut, xMin + outerT, yMax, zIn, mats.windowFrame, parent);
  placeBox(xMax - outerT, frameBottom, zOut, xMax, yMax, zIn, mats.windowFrame, parent);
  placeBox(xMin, yMax - outerT, zOut, xMax, yMax, zIn, mats.windowFrame, parent);
  placeBox(xSplit - mullW * 0.5, frameBottom, zOut, xSplit + mullW * 0.5, yMax - outerT, zIn, mats.windowFrame, parent);

  // --- Left Panel: CLOSED Balcony Door Sash (x: [xMin + outerT, xSplit - mullW/2]) ---
  const dX0 = xMin + outerT;
  const dX1 = xSplit - mullW * 0.5;
  const dY0 = frameBottom;
  const dY1 = yMax - outerT;
  const dZ0 = zOut + 0.010;
  const dZ1 = zIn + 0.014; // stepped slightly inward for authentic door sash relief
  const doorStile = 0.072;
  const doorBottomRail = 0.105;

  addXYFrame(dX0, dX1, dY0, dY1, dZ0, dZ1, doorStile, doorBottomRail, doorStile, mats.windowFrame, parent, true);

  // Dark rubber gasket & glass in balcony door
  const dgT = 0.010;
  const dgx0 = dX0 + doorStile;
  const dgx1 = dX1 - doorStile;
  const dgy0 = dY0 + doorBottomRail;
  const dgy1 = dY1 - doorStile;
  addXYFrame(dgx0, dgx1, dgy0, dgy1, midZ - 0.016, midZ + 0.016, dgT, dgT, dgT, mats.windowGasket, parent, false);
  placeBox(
    dgx0 + dgT, dgy0 + dgT, midZ - 0.007,
    dgx1 - dgT, dgy1 - dgT, midZ + 0.007,
    mats.glass, parent, false, false
  );

  // Brushed silver balcony door lever handle (deurklink) on interior & exterior faces near center mullion
  const handleX = dX1 - doorStile * 0.50;
  const handleY = 1.060;
  for (const side of [1, -1]) {
    const faceZ = side > 0 ? dZ1 : dZ0;
    const zPlate0 = side > 0 ? faceZ : faceZ - 0.008;
    const zPlate1 = side > 0 ? faceZ + 0.008 : faceZ;
    // Vertical escutcheon backplate
    placeBox(handleX - 0.016, handleY - 0.088, zPlate0, handleX + 0.016, handleY + 0.072, zPlate1, mats.handleMetal, parent, false, true);
    // Lock cylinder detail below lever
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 14), mats.thresholdDark);
    cyl.rotation.x = Math.PI * 0.5;
    cyl.position.set(handleX, handleY - 0.056, faceZ + side * 0.006);
    parent.add(cyl);
    // Spindle neck
    const sp0 = side > 0 ? faceZ + 0.008 : faceZ - 0.044;
    const sp1 = side > 0 ? faceZ + 0.044 : faceZ - 0.008;
    placeBox(handleX - 0.008, handleY - 0.008, sp0, handleX + 0.008, handleY + 0.008, sp1, mats.handleMetal, parent, false, true);
    // Horizontal brushed-silver lever grip pointing away from mullion (-X)
    const lv0 = side > 0 ? faceZ + 0.036 : faceZ - 0.052;
    const lv1 = side > 0 ? faceZ + 0.052 : faceZ - 0.036;
    placeBox(handleX - 0.122, handleY - 0.009, lv0, handleX + 0.010, handleY + 0.009, lv1, mats.handleMetal, parent, false, true);
  }

  // 3 slim barrel hinges along left hinge jamb (interior side)
  [0.34, 1.24, 2.12].forEach((hy) => {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.068, 10), mats.windowFrame);
    hinge.position.set(dX0 + 0.004, hy, dZ1 + 0.005);
    parent.add(hinge);
  });

  // --- Right Panel: Tall Full-Height Window (x: [xSplit + mullW/2, xMax - outerT]) ---
  const wX0 = xSplit + mullW * 0.5;
  const wX1 = xMax - outerT;
  const wZ0 = zOut + 0.014;
  const wZ1 = zIn + 0.006;
  const winStile = 0.050;
  const winBottom = 0.062;

  addXYFrame(wX0, wX1, dY0, dY1, wZ0, wZ1, winStile, winBottom, winStile, mats.windowFrame, parent, true);

  const wgT = 0.010;
  const wgx0 = wX0 + winStile;
  const wgx1 = wX1 - winStile;
  const wgy0 = dY0 + winBottom;
  const wgy1 = dY1 - winStile;
  addXYFrame(wgx0, wgx1, wgy0, wgy1, midZ - 0.016, midZ + 0.016, wgT, wgT, wgT, mats.windowGasket, parent, false);
  placeBox(
    wgx0 + wgT, wgy0 + wgT, midZ - 0.007,
    wgx1 - wgT, wgy1 - wgT, midZ + 0.007,
    mats.glass, parent, false, false
  );
}

/**
 * Adds a double-sided brushed stainless door handle (klink) + keyhole rosette
 * in the local coordinate frame of a door leaf (leaf lies in X: [0, leafW], Z: [-leafT/2, +leafT/2]).
 */
function addDoorHardware(pivot, leafW, leafT, mats, includeSpyhole = false) {
  const hx = leafW - 0.068;
  const hy = 1.050;
  const lockY = 0.975;
  const halfT = leafT * 0.5;

  const rosetteGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.007, 18);
  rosetteGeo.rotateX(Math.PI * 0.5);

  const spindleGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.042, 12);
  spindleGeo.rotateX(Math.PI * 0.5);

  const leverGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.116, 12);
  leverGeo.rotateZ(Math.PI * 0.5);

  for (const side of [1, -1]) {
    // Upper lever rosette
    const ros = new THREE.Mesh(rosetteGeo, mats.handleMetal);
    ros.position.set(hx, hy, side * (halfT + 0.0035));
    pivot.add(ros);

    // Lower keyhole rosette
    const lockRos = new THREE.Mesh(rosetteGeo, mats.handleMetal);
    lockRos.position.set(hx, lockY, side * (halfT + 0.0035));
    pivot.add(lockRos);

    // Keyhole slot accent
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.016, 0.003), mats.thresholdDark);
    slot.position.set(hx, lockY, side * (halfT + 0.0075));
    pivot.add(slot);

    // Spindle neck
    const spindle = new THREE.Mesh(spindleGeo, mats.handleMetal);
    spindle.position.set(hx, hy, side * (halfT + 0.024));
    pivot.add(spindle);

    // Lever grip pointing back toward hinge (-X)
    const lever = new THREE.Mesh(leverGeo, mats.handleMetal);
    lever.position.set(hx - 0.052, hy, side * (halfT + 0.044));
    pivot.add(lever);

    // Rounded end cap on lever tip
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 10), mats.handleMetal);
    cap.position.set(hx - 0.110, hy, side * (halfT + 0.044));
    pivot.add(cap);
  }

  // 3 brushed stainless barrel hinges on hinge edge
  const hingeGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.060, 10);
  [0.28, 1.15, 2.02].forEach((hyPos) => {
    const hinge = new THREE.Mesh(hingeGeo, mats.handleMetal);
    hinge.position.set(0.002, hyPos, halfT + 0.003);
    pivot.add(hinge);
  });

  if (includeSpyhole) {
    const spy = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, leafT + 0.008, 12), mats.handleMetal);
    spy.rotation.x = Math.PI * 0.5;
    spy.position.set(leafW * 0.5, 1.56, 0);
    pivot.add(spy);
  }
}

/**
 * Adds a standard Dutch ceiling-high interior door assembly (plafondhoog kozijn, 2.640 m)
 * with a 2.315 m matte-white door leaf, horizontal transom rail (kalf),
 * frosted/clear glass bovenlicht transom panel (y: 2.348..2.605), and brushed stainless handles.
 */
function addInteriorDoor(axis, min, max, c0, c1, swingDir, openAngle, mats, parent) {
  const frameT = 0.038;
  const headT = 0.035;
  const transomRailH = 0.033;
  const casingOverhang = 0.008;
  const fc0 = c0 - casingOverhang;
  const fc1 = c1 + casingOverhang;
  const width = max - min;
  const leafW = width - frameT * 2 - 0.006;
  const leafT = 0.040;
  const leafY0 = 0.010; // clears 8 mm PVC floor in View New + authentic Dutch WTW airflow gap
  const leafY1 = DOOR_LEAF_H - 0.003;
  const leafH = leafY1 - leafY0;
  const midC = (c0 + c1) * 0.5;

  const transomY0 = DOOR_LEAF_H;
  const transomY1 = DOOR_LEAF_H + transomRailH; // 2.348
  const glassY0 = transomY1;
  const glassY1 = H - headT; // 2.605

  // Full 2.640 m ceiling-high wrap-around white steel/wood frame + transom rail + glazing beads
  if (axis === 'x') {
    // Vertical jambs (floor to ceiling)
    placeBox(min, 0, fc0, min + frameT, H, fc1, mats.doorFrame, parent);
    placeBox(max - frameT, 0, fc0, max, H, fc1, mats.doorFrame, parent);
    // Top head rail at ceiling
    placeBox(min, glassY1, fc0, max, H, fc1, mats.doorFrame, parent);
    // Horizontal transom rail (kalf) at y = 2.315..2.348
    placeBox(min + frameT, transomY0, fc0, max - frameT, transomY1, fc1, mats.doorFrame, parent);
    // Slim glazing stops & frosted/clear bovenlicht glass panel
    placeBox(min + frameT, glassY0, midC - 0.014, max - frameT, glassY0 + 0.010, midC + 0.014, mats.doorFrame, parent, false, true);
    placeBox(min + frameT, glassY1 - 0.010, midC - 0.014, max - frameT, glassY1, midC + 0.014, mats.doorFrame, parent, false, true);
    placeBox(
      min + frameT + 0.004, glassY0 + 0.010, midC - 0.005,
      max - frameT - 0.004, glassY1 - 0.010, midC + 0.005,
      mats.transomGlass, parent, false, false
    );
  } else {
    // Vertical jambs (floor to ceiling)
    placeBox(fc0, 0, min, fc1, H, min + frameT, mats.doorFrame, parent);
    placeBox(fc0, 0, max - frameT, fc1, H, max, mats.doorFrame, parent);
    // Top head rail at ceiling
    placeBox(fc0, glassY1, min, fc1, H, max, mats.doorFrame, parent);
    // Horizontal transom rail (kalf) at y = 2.315..2.348
    placeBox(fc0, transomY0, min + frameT, fc1, transomY1, max - frameT, mats.doorFrame, parent);
    // Slim glazing stops & frosted/clear bovenlicht glass panel
    placeBox(midC - 0.014, glassY0, min + frameT, midC + 0.014, glassY0 + 0.010, max - frameT, mats.doorFrame, parent, false, true);
    placeBox(midC - 0.014, glassY1 - 0.010, min + frameT, midC + 0.014, glassY1, max - frameT, mats.doorFrame, parent, false, true);
    placeBox(
      midC - 0.005, glassY0 + 0.010, min + frameT + 0.004,
      midC + 0.005, glassY1 - 0.010, max - frameT - 0.004,
      mats.transomGlass, parent, false, false
    );
  }

  // Matte-white 2.315 m door leaf + brushed stainless handles on both faces
  const pivot = new THREE.Group();
  const leafGeo = new THREE.BoxGeometry(leafW, leafH, leafT);
  const leaf = new THREE.Mesh(leafGeo, mats.doorLeaf);
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  leaf.position.set(leafW * 0.5, leafY0 + leafH * 0.5, 0);
  pivot.add(leaf);

  addDoorHardware(pivot, leafW, leafT, mats, false);

  if (axis === 'x') {
    pivot.position.set(min + frameT + 0.003, 0, midC);
    pivot.rotation.y = swingDir * openAngle;
  } else {
    pivot.position.set(midC, 0, min + frameT + 0.003);
    pivot.rotation.y = -Math.PI * 0.5 + swingDir * openAngle;
  }
  parent.add(pivot);
}

/**
 * Adds the solid apartment front entrance door on the South wall (closed, with security hardware & spyhole).
 */
function addFrontDoor(min, max, c0, c1, yMax, mats, parent) {
  const frameT = 0.048;
  const leafT = 0.048;
  const fc0 = c0 - 0.008;
  const fc1 = c1 + 0.008;
  const midC = (c0 + c1) * 0.5;
  const leafW = (max - min) - frameT * 2 - 0.006;
  const leafY0 = 0.016;
  const leafH = (yMax - frameT) - leafY0 - 0.003;

  // Frame + threshold strip
  placeBox(min, 0, fc0, min + frameT, yMax, fc1, mats.doorFrame, parent);
  placeBox(max - frameT, 0, fc0, max, yMax, fc1, mats.doorFrame, parent);
  placeBox(min, yMax - frameT, fc0, max, yMax, fc1, mats.doorFrame, parent);
  placeBox(min + frameT, 0, c0, max - frameT, leafY0, c1, mats.thresholdDark, parent, false, true);

  const pivot = new THREE.Group();
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, leafT), mats.frontDoorLeaf);
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  leaf.position.set(leafW * 0.5, leafY0 + leafH * 0.5, 0);
  pivot.add(leaf);

  addDoorHardware(pivot, leafW, leafT, mats, true);

  pivot.position.set(min + frameT + 0.003, 0, midC);
  pivot.rotation.y = 0;
  parent.add(pivot);
}

/**
 * Adds a 3D brushed stainless steel bar handle with 2 cylindrical standoff posts
 * facing -Z (toward living room from south kitchen cabinets).
 */
function addCabinetHandle(cx, cy, frontZ, width, mat, parent) {
  const standoffLen = 0.024;
  const barZ = frontZ - standoffLen;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, width, 12), mat);
  bar.rotation.z = Math.PI * 0.5;
  bar.position.set(cx, cy, barZ);
  bar.castShadow = true;
  bar.receiveShadow = true;
  parent.add(bar);

  const postGeo = new THREE.CylinderGeometry(0.0045, 0.0045, standoffLen, 10);
  postGeo.rotateX(Math.PI * 0.5);
  [-width * 0.36, width * 0.36].forEach((dx) => {
    const post = new THREE.Mesh(postGeo, mat);
    post.position.set(cx + dx, cy, frontZ - standoffLen * 0.5);
    parent.add(post);
  });
}

/**
 * Adds a realistic double recessed white Dutch wall outlet (stopcontact) with dark pin recesses.
 */
function addDoubleWallOutlet(ox, oy, wallZ, mats, parent) {
  // White outer rectangular cover plate
  placeBox(ox - 0.072, oy - 0.038, wallZ - 0.009, ox + 0.072, oy + 0.038, wallZ, mats.outletWhite, parent, false, true);

  const wellGeo = new THREE.CylinderGeometry(0.021, 0.021, 0.005, 18);
  wellGeo.rotateX(Math.PI * 0.5);
  const pinGeo = new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 8);
  pinGeo.rotateX(Math.PI * 0.5);

  [-0.035, 0.035].forEach((dx) => {
    // Subtle shaded socket recess ring
    const ring = new THREE.Mesh(wellGeo, mats.outletRecess);
    ring.position.set(ox + dx, oy, wallZ - 0.0082);
    parent.add(ring);

    // Inner white face disc
    const face = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.004, 16).rotateX(Math.PI * 0.5),
      mats.outletWhite
    );
    face.position.set(ox + dx, oy, wallZ - 0.0086);
    parent.add(face);

    // Two dark pin recesses
    [-0.007, 0.007].forEach((px) => {
      const pin = new THREE.Mesh(pinGeo, mats.thresholdDark);
      pin.position.set(ox + dx + px, oy, wallZ - 0.0095);
      parent.add(pin);
    });
  });
}

/**
 * Adds a realistic single recessed white outlet on kitchen backsplash/wall.
 */
function addSingleWallOutlet(ox, oy, wallZ, mats, parent, depth = 0.009) {
  placeBox(ox - 0.038, oy - 0.038, wallZ - depth, ox + 0.038, oy + 0.038, wallZ, mats.outletWhite, parent, false, true);
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.020, 0.020, 0.005, 16).rotateX(Math.PI * 0.5),
    mats.outletRecess
  );
  ring.position.set(ox, oy, wallZ - depth + 0.0008);
  parent.add(ring);
  const pinGeo = new THREE.CylinderGeometry(0.0026, 0.0026, 0.004, 8).rotateX(Math.PI * 0.5);
  [-0.007, 0.007].forEach((px) => {
    const pin = new THREE.Mesh(pinGeo, mats.thresholdDark);
    pin.position.set(ox + px, oy, wallZ - depth - 0.0004);
    parent.add(pin);
  });
}

/**
 * Adds the authentic square white Henco round-dial thermostat mounted on a west-facing (+X) wall.
 */
function addHencoThermostat(wallX, oy, oz, mats, parent) {
  // Housing protrudes from wallX (5.514) to 5.536 so it clears 6 mm wall_paint cleanly
  placeBox(wallX, oy - 0.043, oz - 0.043, wallX + 0.022, oy + 0.043, oz + 0.043, mats.outletWhite, parent, true, true);

  // Dark subtle ring groove around the rotary dial
  const dialRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.027, 0.027, 0.004, 24).rotateZ(Math.PI * 0.5),
    mats.outletRecess
  );
  dialRing.position.set(wallX + 0.022, oy + 0.003, oz);
  parent.add(dialRing);

  // Raised white rotary temperature dial
  const dial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.025, 0.009, 24).rotateZ(Math.PI * 0.5),
    mats.outletWhite
  );
  dial.position.set(wallX + 0.025, oy + 0.003, oz);
  parent.add(dial);

  // Small pointer ridge on dial
  placeBox(wallX + 0.028, oy + 0.005, oz - 0.0025, wallX + 0.032, oy + 0.021, oz + 0.0025, mats.outletRecess, parent, false, false);

  // Small dark oval HENCO badge below dial
  placeBox(wallX + 0.0215, oy - 0.032, oz - 0.011, wallX + 0.0235, oy - 0.024, oz + 0.011, mats.thresholdDark, parent, false, false);
}

/**
 * Adds a clean white skirting board (plint, 65 mm tall x 13 mm deep) with subtle chamfered top bead.
 * Sitting 13 mm deep from the structural wall face guarantees 6 mm wall_paint stays behind it with zero z-fighting.
 */
function addSkirtingRun(axis, start, end, wallCoord, inwardSign, mats, parent) {
  if (end - start < 0.02) return;
  const depth = 0.013;
  const y0 = 0.001;
  const y1 = 0.065;
  const c0 = inwardSign > 0 ? wallCoord + 0.0005 : wallCoord - depth;
  const c1 = inwardSign > 0 ? wallCoord + depth : wallCoord - 0.0005;
  const cap0 = inwardSign > 0 ? wallCoord + 0.0005 : wallCoord - depth + 0.003;
  const cap1 = inwardSign > 0 ? wallCoord + depth - 0.003 : wallCoord - 0.0005;

  if (axis === 'z') {
    placeBox(c0, y0, start, c1, y1, end, mats.plint, parent, false, true);
    placeBox(cap0, y1, start, cap1, y1 + 0.003, end, mats.plint, parent, false, true);
  } else {
    placeBox(start, y0, c0, end, y1, c1, mats.plint, parent, false, true);
    placeBox(start, y1, cap0, end, y1 + 0.003, cap1, mats.plint, parent, false, true);
  }
}

/**
 * Builds the outdoor Land van Djept courtyard context:
 * - Courtyard lawn, pathway & planting strip at y = -6.0 (2 stories down)
 * - Opposite red-brown Dutch brick apartment block at z = -14.5 with recessed white windows,
 *   concrete balconies, matching sage-green vertical bar railings, and mood-responsive glowing windows
 * - 4 stylized layered green courtyard trees catching daylight
 */
function buildExteriorCourtyard(mats) {
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'ExteriorCourtyard';

  const groundY = -6.0;

  // Courtyard lawn & paved pathway (North of apartment, y = -6.0)
  placeBox(-14.0, groundY - 0.12, -24.0, 24.0, groundY, -0.8, mats.courtyardLawn, exteriorGroup, false, true);
  placeBox(-13.5, groundY + 0.005, -8.8, 23.5, groundY + 0.035, -6.4, mats.courtyardPath, exteriorGroup, false, true);
  // Subtle paved entrance apron & low courtyard hedge along opposite building base
  placeBox(-6.5, groundY + 0.005, -14.5, 18.5, groundY + 0.035, -13.3, mats.courtyardPath, exteriorGroup, false, true);
  placeBox(-5.8, groundY + 0.035, -13.2, 17.8, groundY + 0.72, -12.5, mats.treeFoliageDark, exteriorGroup, false, true);

  // Opposite Land van Djept red-brown Dutch brick apartment building (z: [-21.5, -14.5], x: [-6, 18], y: [-6, 10.6])
  const bX0 = -6.0;
  const bX1 = 18.0;
  const bZFront = -14.5;
  const bZBack = -21.5;
  const bTop = 10.2;

  // Main masonry mass (castShadow=false so it never blocks directional sunlight entering De Putte 91)
  placeBox(bX0, groundY, bZBack, bX1, bTop, bZFront, mats.neighborBrick, exteriorGroup, false, true);
  // Flat roof dark gravel & clean aluminum roof coping trim (dakrand)
  placeBox(bX0 - 0.08, bTop, bZBack - 0.08, bX1 + 0.08, bTop + 0.24, bZFront + 0.08, mats.neighborCoping, exteriorGroup, false, true);
  // Concrete plinth base band along ground level
  placeBox(bX0 - 0.03, groundY, bZFront - 0.02, bX1 + 0.03, groundY + 0.45, bZFront + 0.04, mats.neighborConcrete, exteriorGroup, false, true);

  // Helper to place a recessed apartment window on the opposite building facade
  const addNeighborWindow = (cx, yBottom, w, h, isLit, hasDoubleMullion = false) => {
    const x0 = cx - w * 0.5;
    const x1 = cx + w * 0.5;
    const y0 = yBottom;
    const y1 = yBottom + h;
    const fT = 0.065;

    // White uPVC outer frame sitting slightly proud of brick reveal
    addXYFrame(x0, x1, y0, y1, bZFront - 0.02, bZFront + 0.06, fT, fT, fT, mats.windowFrame, exteriorGroup, false);
    if (hasDoubleMullion) {
      placeBox(cx - 0.032, y0 + fT, bZFront - 0.01, cx + 0.032, y1 - fT, bZFront + 0.055, mats.windowFrame, exteriorGroup, false, true);
    }
    // Concrete/aluminum window sill
    placeBox(x0 - 0.04, y0 - 0.05, bZFront, x1 + 0.04, y0, bZFront + 0.12, mats.neighborConcrete, exteriorGroup, false, true);
    // Recessed interior backing plane (glows warmly in 'evening' mood)
    placeBox(
      x0 + fT, y0 + fT, bZFront + 0.012,
      x1 - fT, y1 - fT, bZFront + 0.028,
      isLit ? mats.neighborWindowLit : mats.neighborWindowDim,
      exteriorGroup, false, false
    );
    // Subtle outer reflective glass sheen
    placeBox(
      x0 + fT, y0 + fT, bZFront + 0.035,
      x1 - fT, y1 - fT, bZFront + 0.044,
      mats.glass,
      exteriorGroup, false, false
    );
  };

  // Helper to place a stacked Land van Djept balcony (light grey concrete slab + sage-green vertical bar railing)
  const addNeighborBalcony = (cx, floorY, w) => {
    const x0 = cx - w * 0.5;
    const x1 = cx + w * 0.5;
    const zFront = bZFront + 1.18;
    const railH = 1.02;

    // Light grey concrete slab
    placeBox(x0, floorY - 0.18, bZFront, x1, floorY, zFront, mats.neighborConcrete, exteriorGroup, false, true);
    // Sage-green top & bottom rails
    placeBox(x0, floorY + railH - 0.04, zFront - 0.045, x1, floorY + railH, zFront, mats.railing, exteriorGroup, false, true);
    placeBox(x0, floorY + 0.08, zFront - 0.035, x1, floorY + 0.11, zFront - 0.005, mats.railing, exteriorGroup, false, true);
    placeBox(x0, floorY + railH - 0.04, bZFront, x0 + 0.045, floorY + railH, zFront, mats.railing, exteriorGroup, false, true);
    placeBox(x1 - 0.045, floorY + railH - 0.04, bZFront, x1, floorY + railH, zFront, mats.railing, exteriorGroup, false, true);
    // Vertical sage-green bars along front face
    for (let bx = x0 + 0.06; bx <= x1 - 0.06; bx += 0.15) {
      placeBox(bx, floorY + 0.11, zFront - 0.030, bx + 0.022, floorY + railH - 0.04, zFront - 0.008, mats.railing, exteriorGroup, false, false);
    }
    // Side bars
    for (let bz = bZFront + 0.12; bz <= zFront - 0.12; bz += 0.18) {
      placeBox(x0 + 0.010, floorY + 0.08, bz, x0 + 0.032, floorY + railH - 0.04, bz + 0.022, mats.railing, exteriorGroup, false, false);
      placeBox(x1 - 0.032, floorY + 0.08, bz, x1 - 0.010, floorY + railH - 0.04, bz + 0.022, mats.railing, exteriorGroup, false, false);
    }
  };

  // 5 Floors of apartment facade rhythm matching key_20_frame_12243.png:
  // Stacked balconies at x = -2.4, 2.2, 6.2, 10.6, 15.0 with smaller recessed windows between them
  const floorYs = [-5.85, -2.90, 0.05, 3.00, 5.95];
  const balconyCols = [-2.4, 2.2, 6.2, 10.6, 15.0];
  const windowCols = [0.0, 4.2, 8.4, 12.8];

  floorYs.forEach((fy, fIdx) => {
    balconyCols.forEach((cx, cIdx) => {
      const isLit = ((fIdx * 3 + cIdx * 2) % 5) !== 0;
      addNeighborWindow(cx, fy + 0.04, 1.78, 2.34, isLit, true);
      if (fIdx >= 1) {
        addNeighborBalcony(cx, fy, 2.18);
      }
    });
    windowCols.forEach((cx, cIdx) => {
      const isLit = ((fIdx * 2 + cIdx * 3) % 4) !== 1;
      addNeighborWindow(cx, fy + 0.78, 1.12, 1.56, isLit, false);
    });
  });

  // 4 Stylized layered green courtyard trees grounded at y = -6.0 (framing the brick facade cleanly)
  const treeSpecs = [
    { x: -2.4, z: -10.6, trunkH: 4.0, crownScale: 1.02, leanX: 0.04 },
    { x: 2.8, z: -11.8, trunkH: 3.6, crownScale: 0.90, leanX: -0.03 },
    { x: 13.6, z: -11.6, trunkH: 4.1, crownScale: 0.92, leanX: 0.03 },
    { x: 17.0, z: -11.2, trunkH: 3.8, crownScale: 0.98, leanX: -0.04 },
  ];

  const foliageMats = [mats.treeFoliageMid, mats.treeFoliageLight, mats.treeFoliageDark];

  treeSpecs.forEach((t, idx) => {
    const treeGrp = new THREE.Group();
    treeGrp.position.set(t.x, groundY, t.z);

    // Tapered organic trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14 * t.crownScale, 0.24 * t.crownScale, t.trunkH, 10),
      mats.treeTrunk
    );
    trunk.position.set(0, t.trunkH * 0.5, 0);
    trunk.rotation.z = t.leanX;
    trunk.castShadow = false;
    trunk.receiveShadow = true;
    treeGrp.add(trunk);

    // Layered foliage clusters catching daylight
    const s = t.crownScale;
    const crownBaseY = t.trunkH + 0.45 * s;
    const clusters = [
      { ox: 0.0, oy: 0.9 * s, oz: 0.0, r: 1.55 * s, sy: 0.88, m: foliageMats[idx % 3] },
      { ox: -1.05 * s, oy: 0.35 * s, oz: 0.55 * s, r: 1.18 * s, sy: 0.84, m: foliageMats[(idx + 1) % 3] },
      { ox: 1.05 * s, oy: 0.45 * s, oz: -0.45 * s, r: 1.22 * s, sy: 0.86, m: foliageMats[(idx + 2) % 3] },
      { ox: 0.25 * s, oy: 1.95 * s, oz: 0.30 * s, r: 1.12 * s, sy: 0.90, m: foliageMats[(idx + 1) % 3] },
      { ox: -0.45 * s, oy: 1.55 * s, oz: -0.65 * s, r: 1.02 * s, sy: 0.85, m: foliageMats[idx % 3] },
    ];
    clusters.forEach((c) => {
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(c.r, 1), c.m);
      mesh.position.set(c.ox, crownBaseY + c.oy, c.oz);
      mesh.scale.set(1.06, c.sy, 1.04);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      treeGrp.add(mesh);
    });

    exteriorGroup.add(treeGrp);
  });

  function setLightingMood(mood) {
    const key = String(mood || 'day').toLowerCase();
    if (key === 'evening' || key === 'night') {
      mats.neighborWindowLit.color.setHex(0xffdfa8);
      mats.neighborWindowLit.emissive.setHex(0xffa947);
      mats.neighborWindowLit.emissiveIntensity = 0.95;
      mats.neighborWindowDim.color.setHex(0x202c3f);
      mats.neighborWindowDim.emissive.setHex(0x162236);
      mats.neighborWindowDim.emissiveIntensity = 0.16;
      mats.glass.color.setHex(0x9fb8d4);
      mats.glass.opacity = 0.28;
    } else if (key === 'golden' || key === 'sunset' || key === 'warm') {
      mats.neighborWindowLit.color.setHex(0xdbc5a4);
      mats.neighborWindowLit.emissive.setHex(0xffb662);
      mats.neighborWindowLit.emissiveIntensity = 0.34;
      mats.neighborWindowDim.color.setHex(0x3a4350);
      mats.neighborWindowDim.emissive.setHex(0x000000);
      mats.neighborWindowDim.emissiveIntensity = 0.0;
      mats.glass.color.setHex(0xf8efe2);
      mats.glass.opacity = 0.22;
    } else {
      mats.neighborWindowLit.color.setHex(0x354352);
      mats.neighborWindowLit.emissive.setHex(0x000000);
      mats.neighborWindowLit.emissiveIntensity = 0.0;
      mats.neighborWindowDim.color.setHex(0x2b3644);
      mats.neighborWindowDim.emissive.setHex(0x000000);
      mats.neighborWindowDim.emissiveIntensity = 0.0;
      mats.glass.color.setHex(0xeaf4fa);
      mats.glass.opacity = 0.22;
    }
  }

  return { exteriorGroup, setLightingMood };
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

  // Shared Architectural PBR Materials (from ./materials.js + physical glazing)
  const mats = {
    concreteFloor: createConcreteMaterial('#9c9b97', { repeat: [5, 4.5] }),
    balconySlab: createConcreteMaterial('#919490', { repeat: [2.2, 1.0] }),
    tileFloor: createTileMaterial({ isFloor: true, hexColor: '#d8d5ce', groutColor: '#9ea2a6', repeat: [2.0, 3.5] }),
    extWall: createPlasterMaterial('#e8e4dc', { repeat: [4, 2] }),
    intWall: createPlasterMaterial('#f2efe9', { repeat: [4, 2] }),
    drywallRaw: createPlasterMaterial('#b5a97e', { repeat: [2.5, 1.2], roughness: 0.92 }),
    ceiling: createPlasterMaterial('#f7f6f2', { repeat: [5, 4.5] }),
    ceilingSeam: new THREE.MeshStandardMaterial({ color: 0xd6d4ce, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.2 }),
    ventValve: new THREE.MeshStandardMaterial({ color: 0xf7f7f4, roughness: 0.38, metalness: 0.05, envMapIntensity: 0.45 }),
    ventGap: new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.85, metalness: 0.1, envMapIntensity: 0.2 }),

    // Crisp modern Dutch white uPVC/aluminum window frames & hardware
    windowFrame: new THREE.MeshStandardMaterial({ color: 0xf4f5f2, roughness: 0.34, metalness: 0.08, envMapIntensity: 0.55 }),
    windowGasket: new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.72, metalness: 0.05, envMapIntensity: 0.25 }),
    windowSill: new THREE.MeshStandardMaterial({ color: 0xf6f5f1, roughness: 0.28, metalness: 0.04, envMapIntensity: 0.6 }),
    thresholdDark: new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.42, metalness: 0.48, envMapIntensity: 0.7 }),
    exteriorSill: createBrushedMetalMaterial('#c8cdd2', { metalness: 0.55, roughness: 0.36 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xeaf4fa,
      transparent: true,
      opacity: 0.22,
      roughness: 0.05,
      metalness: 0.05,
      reflectivity: 0.9,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.15,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    transomGlass: new THREE.MeshPhysicalMaterial({
      color: 0xf0f4f7,
      transparent: true,
      opacity: 0.38,
      roughness: 0.26,
      metalness: 0.02,
      reflectivity: 0.6,
      clearcoat: 0.5,
      clearcoatRoughness: 0.15,
      envMapIntensity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),

    // Ceiling-high Dutch interior doors, skirting boards, outlets & thermostat
    doorFrame: new THREE.MeshStandardMaterial({ color: 0xf6f6f3, roughness: 0.36, metalness: 0.08, envMapIntensity: 0.45 }),
    doorLeaf: new THREE.MeshStandardMaterial({ color: 0xf5f4f0, roughness: 0.45, metalness: 0.03, envMapIntensity: 0.35 }),
    frontDoorLeaf: new THREE.MeshStandardMaterial({ color: 0xeeece7, roughness: 0.48, metalness: 0.04, envMapIntensity: 0.35 }),
    plint: new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.34, metalness: 0.03, envMapIntensity: 0.4 }),
    outletWhite: new THREE.MeshStandardMaterial({ color: 0xf8f8f5, roughness: 0.32, metalness: 0.03, envMapIntensity: 0.45 }),
    outletRecess: new THREE.MeshStandardMaterial({ color: 0xd3d5d8, roughness: 0.65, metalness: 0.05, envMapIntensity: 0.25 }),

    // Balcony railing & concrete curb
    railing: new THREE.MeshStandardMaterial({ color: 0x7d907b, roughness: 0.42, metalness: 0.48, envMapIntensity: 0.65 }),
    balconyCurb: createConcreteMaterial('#c4c5c0', { repeat: [2, 0.5] }),

    // Kitchen materials (materials.js tile texture is 4x4 tiles -> [4, 2] = 16x8 = 200x194 mm; 60 cm sides -> [0.75, 2] = 3x8)
    backsplashBack: createTileMaterial({ repeat: [4, 2] }),
    backsplashSide: createTileMaterial({ repeat: [0.75, 2] }),
    counterOakTex: createWoodFurnitureMaterial('#9a846c', { repeat: [3, 1], roughness: 0.45 }),
    handleMetal: createBrushedMetalMaterial('#cfd4da', { metalness: 0.88, roughness: 0.22 }),
    sinkInner: createBrushedMetalMaterial('#a4abb2', { metalness: 0.84, roughness: 0.28 }),
    carcassSeam: new THREE.MeshStandardMaterial({ color: 0x2e333a, roughness: 0.72, envMapIntensity: 0.2 }),
    cabDoor: new THREE.MeshStandardMaterial({ color: 0xf7f8f6, roughness: 0.30, metalness: 0.03, envMapIntensity: 0.55 }),
    plinthBlack: new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.3 }),
    cabWhite: new THREE.MeshStandardMaterial({ color: 0xf8f8f6, roughness: 0.38, envMapIntensity: 0.45 }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xfcfcfc, roughness: 0.18, metalness: 0.04, envMapIntensity: 0.85 }),
    appliance: new THREE.MeshStandardMaterial({ color: 0xdadce0, roughness: 0.35, metalness: 0.30, envMapIntensity: 0.7 }),

    // Exterior courtyard & opposite Land van Djept building materials
    neighborBrick: createBrickMaterial({ repeat: [14, 11] }),
    neighborConcrete: createConcreteMaterial('#d4d5d0', { repeat: [2, 1] }),
    neighborCoping: new THREE.MeshStandardMaterial({ color: 0x454a4f, roughness: 0.48, metalness: 0.45, envMapIntensity: 0.6 }),
    neighborWindowLit: new THREE.MeshStandardMaterial({ color: 0x354352, roughness: 0.35, metalness: 0.1, envMapIntensity: 0.4 }),
    neighborWindowDim: new THREE.MeshStandardMaterial({ color: 0x2b3644, roughness: 0.45, metalness: 0.1, envMapIntensity: 0.35 }),
    courtyardLawn: new THREE.MeshStandardMaterial({ color: 0x768f63, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.2 }),
    courtyardPath: new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.90, metalness: 0.02, envMapIntensity: 0.25 }),
    treeTrunk: new THREE.MeshStandardMaterial({ color: 0x5c4b3b, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.2 }),
    treeFoliageLight: new THREE.MeshStandardMaterial({ color: 0x62854f, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.25 }),
    treeFoliageMid: new THREE.MeshStandardMaterial({ color: 0x4e7040, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.22 }),
    treeFoliageDark: new THREE.MeshStandardMaterial({ color: 0x3d5c33, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.2 }),
  };

  // =========================================================================
  // 1. Floor Slabs (1:1 exact footprint X: [0, 8.925], Z: [0, 7.950])
  // =========================================================================
  placeBox(0, -0.150, 0, 8.925, 0, 7.950, mats.concreteFloor, group, false, true);
  // Bathroom (05 badk.) tiled floor (split cleanly around meterkast)
  placeBox(4.250, 0.001, 4.820, 5.491, 0.006, 6.716, mats.tileFloor, group, false, true);
  placeBox(4.591, 0.001, 6.716, 5.491, 0.006, 7.950, mats.tileFloor, group, false, true);
  // Toilet (06 toilet) tiled floor
  placeBox(1.700, 0.001, 4.800, 2.600, 0.006, 6.080, mats.tileFloor, group, false, true);

  // =========================================================================
  // 2. Exterior Walls (extruded outward outside [0, 8.925] x [0, 7.950])
  // =========================================================================
  // North wall (z = -0.250 to 0.000)
  placeWallWithOpenings('x', -EXT_T, 8.925 + EXT_T, -EXT_T, 0, H, [
    { min: 0.550, max: 2.380, yMin: 0.800, yMax: 2.470 }, // 02 slaapkamer window (1.83 x 1.67)
    { min: 3.750, max: 4.920, yMin: 0.800, yMax: 2.500 }, // 03 slaapkamer window (1.17 x 1.70)
    { min: 6.495, max: 8.545, yMin: 0.050, yMax: 2.450 }, // 01 woonkamer balcony/window (2.05 x 2.40)
  ], mats.extWall, group, cutawayWalls);

  // Crisp Dutch white window assemblies & closed balcony double-unit
  addBedroomWindow(0.550, 2.380, -EXT_T, 0, 0.800, 2.470, { revealDepth: 0.115, mullionRatio: 0.62 }, mats, group);
  addBedroomWindow(3.750, 4.920, -EXT_T, 0, 0.800, 2.500, { revealDepth: 0.115, mullionRatio: null }, mats, group);
  addBalconyUnit(6.495, 7.445, 8.545, -EXT_T, 0, 0.050, 2.450, mats, group);

  // South wall (z = 7.950 to 8.200)
  placeWallWithOpenings('x', -EXT_T, 8.925 + EXT_T, 7.950, 7.950 + EXT_T, H, [
    { min: 2.800, max: 3.700, yMin: 0, yMax: DOOR_LEAF_H }, // Front entrance door
  ], mats.extWall, group, cutawayWalls);
  addFrontDoor(2.800, 3.700, 7.950, 7.950 + EXT_T, DOOR_LEAF_H, mats, group);

  // West wall (x = -0.250 to 0.000)
  placeWallWithOpenings('z', 0, 7.950, -EXT_T, 0, H, [], mats.extWall, group, cutawayWalls);

  // East wall (x = 8.925 to 9.175) — completely flat & straight
  placeWallWithOpenings('z', 0, 7.950, 8.925, 8.925 + EXT_T, H, [], mats.extWall, group, cutawayWalls);

  // =========================================================================
  // 3. Interior Walls & Ceiling-High Dutch Doors with Bovenlicht Transoms
  // =========================================================================
  // Between 02 slaapkamer (x=3.000) and 03/04 (x=3.100)
  placeWallWithOpenings('z', 0, 4.700, 3.000, 3.100, H, [
    { min: 3.700, max: 4.550, yMin: 0, yMax: H }, // Ceiling-high door into 02
  ], mats.intWall, group, cutawayWalls);
  addInteriorDoor('z', 3.700, 4.550, 3.000, 3.100, -1, 0.22, mats, group);

  // South wall of 03 slaapkamer (z=3.500 to 3.600, x=3.100 to 5.414)
  placeWallWithOpenings('x', 3.100, 5.414, 3.500, 3.600, H, [
    { min: 3.150, max: 4.000, yMin: 0, yMax: H }, // Ceiling-high door into 03
  ], mats.intWall, group, cutawayWalls);
  addInteriorDoor('x', 3.150, 4.000, 3.500, 3.600, -1, 0.24, mats, group);

  // East wall of 03 slaapkamer / West wall of 01 woonkamer (x=5.300 to 5.514, z=0 to 3.600)
  placeBox(5.300, 0, 0, 5.514, H, 3.600, mats.intWall, group);

  // Between 04 hal and 01 woonkamer (x=5.414 to 5.514, z=3.600 to 4.820)
  placeWallWithOpenings('z', 3.600, 4.820, 5.414, 5.514, H, [
    { min: 3.750, max: 4.600, yMin: 0, yMax: H }, // Ceiling-high door into 01 (closed for crisp living room views)
  ], mats.intWall, group, cutawayWalls);
  addInteriorDoor('z', 3.750, 4.600, 5.414, 5.514, 1, 0.0, mats, group);

  // Between 05 badk. and 01 woonkamer/kitchen (x=5.491 to 5.725, z=4.820 to 7.950)
  placeBox(5.491, 0, 4.820, 5.725, H, 7.950, mats.intWall, group);

  // North wall of 05 badk. (z=4.720 to 4.820, x=4.150 to 5.514)
  placeBox(4.150, 0, 4.720, 5.514, H, 4.820, mats.intWall, group);

  // West wall of 05 badk. (x=4.150 to 4.250, z=4.820 to 6.716)
  placeWallWithOpenings('z', 4.820, 6.716, 4.150, 4.250, H, [
    { min: 5.550, max: 6.400, yMin: 0, yMax: H }, // Ceiling-high door into 05 badk.
  ], mats.intWall, group, cutawayWalls);
  addInteriorDoor('z', 5.550, 6.400, 4.150, 4.250, 1, 0.22, mats, group);

  // Meterkast (mk) enclosure: x=[4.150, 4.491], z=[6.716, 7.620]
  placeBox(4.050, 0, 6.716, 4.591, H, 6.816, mats.intWall, group); // North of mk
  placeBox(4.050, 0, 6.716, 4.150, H, 7.620, mats.intWall, group); // West of mk
  placeBox(4.491, 0, 6.716, 4.591, H, 7.950, mats.intWall, group); // East of mk / West of shower
  placeBox(4.050, 0, 7.620, 4.591, H, 7.950, mats.intWall, group); // South of mk
  // Subtle meterkast door panel & brushed latch knob facing 04 hal
  placeBox(4.042, 0.015, 6.820, 4.050, DOOR_LEAF_H, 7.560, mats.doorLeaf, group, false, true);
  placeBox(4.034, 1.150, 6.870, 4.042, 1.190, 6.910, mats.handleMetal, group, false, true);

  // South wall of 02 slaapkamer / North wall of 07 shaft & 06 toilet (z=4.700 to 4.800, x=0 to 3.100)
  placeBox(0, 0, 4.700, 3.100, H, 4.800, mats.intWall, group);

  // Closed shaft in 07: x=[0, 1.580], z=[4.800, 5.400]
  placeBox(0, 0, 4.800, 1.580, H, 5.400, mats.intWall, group);

  // Between 06 toilet and 04 hal (x=2.600 to 2.700, z=4.800 to 6.080)
  placeWallWithOpenings('z', 4.800, 6.080, 2.600, 2.700, H, [
    { min: 5.150, max: 5.950, yMin: 0, yMax: H }, // Ceiling-high door into 06 toilet
  ], mats.intWall, group, cutawayWalls);
  addInteriorDoor('z', 5.150, 5.950, 2.600, 2.700, 1, 0.0, mats, group);

  // Between 06 toilet and 08 berging (z=6.080 to 6.200, x=1.580 to 2.700)
  placeBox(1.580, 0, 6.080, 2.700, H, 6.200, mats.intWall, group);

  // Between 07 techniek and 06/08 (x=1.580 to 1.700, z=4.800 to 6.200)
  placeBox(1.580, 0, 4.800, 1.700, H, 6.200, mats.intWall, group);

  // Between 08 berging and 04 hal (x=2.600 to 2.700, z=6.200 to 7.950)
  placeWallWithOpenings('z', 6.200, 7.950, 2.600, 2.700, H, [
    { min: 6.250, max: 7.100, yMin: 0, yMax: H }, // Ceiling-high door into 08 berging
  ], mats.intWall, group, cutawayWalls);
  addInteriorDoor('z', 6.250, 7.100, 2.600, 2.700, -1, 0.20, mats, group);

  // =========================================================================
  // 3b. Clean White Skirting Boards (plinten, 65 mm x 13 mm) & Henco Thermostat
  // =========================================================================
  // 01 Woonkamer perimeter plinten (proud of 6 mm wall_paint; stop cleanly at doors & kitchen tiles)
  addSkirtingRun('z', 0.013, 7.350, 8.925, -1, mats, group); // East wall (front at x = 8.912)
  addSkirtingRun('x', 5.527, 6.495, 0.000, +1, mats, group); // North wall west of balcony reveal
  addSkirtingRun('x', 8.545, 8.912, 0.000, +1, mats, group); // North wall east of balcony reveal
  addSkirtingRun('z', 0.013, 3.750, 5.514, +1, mats, group); // West wall north of door 01 (front at x = 5.527)
  addSkirtingRun('z', 4.600, 4.807, 5.514, +1, mats, group); // West wall south of door 01
  addSkirtingRun('x', 5.527, 5.738, 4.820, -1, mats, group); // Jog step wall (front at z = 4.807)
  addSkirtingRun('z', 4.819, 7.350, 5.725, +1, mats, group); // West wall to kitchen tile return (front at x = 5.738)

  // 02 Slaapkamer perimeter plinten
  addSkirtingRun('x', 0.013, 2.987, 0.000, +1, mats, group);
  addSkirtingRun('z', 0.013, 4.687, 0.000, +1, mats, group);
  addSkirtingRun('x', 0.013, 2.987, 4.700, -1, mats, group);
  addSkirtingRun('z', 0.013, 3.700, 3.000, -1, mats, group);
  addSkirtingRun('z', 4.550, 4.687, 3.000, -1, mats, group);

  // 03 Slaapkamer perimeter plinten
  addSkirtingRun('x', 3.113, 5.287, 0.000, +1, mats, group);
  addSkirtingRun('z', 0.013, 3.487, 3.100, +1, mats, group);
  addSkirtingRun('z', 0.013, 3.487, 5.300, -1, mats, group);
  addSkirtingRun('x', 4.000, 5.287, 3.500, -1, mats, group);

  // 04 Hal perimeter plinten
  addSkirtingRun('x', 4.000, 5.401, 3.600, +1, mats, group);
  addSkirtingRun('z', 4.600, 4.707, 5.414, -1, mats, group);
  addSkirtingRun('x', 4.150, 5.401, 4.720, -1, mats, group);
  addSkirtingRun('z', 4.720, 5.550, 4.150, -1, mats, group);
  addSkirtingRun('z', 6.400, 6.716, 4.150, -1, mats, group);
  addSkirtingRun('z', 4.800, 5.150, 2.700, +1, mats, group);
  addSkirtingRun('z', 5.950, 6.250, 2.700, +1, mats, group);
  addSkirtingRun('z', 7.100, 7.937, 2.700, +1, mats, group);

  // Henco round-dial thermostat on living room west wall near hallway door + light switch below
  addHencoThermostat(5.514, 1.450, 3.550, mats, group);
  placeBox(5.514, 1.070, 3.512, 5.526, 1.146, 3.588, mats.outletWhite, group, false, true);
  placeBox(5.524, 1.084, 3.526, 5.531, 1.132, 3.574, mats.outletWhite, group, false, true);

  // =========================================================================
  // 4. Balcony (09 balkon): x=[5.514, 8.925], z=[-1.400, -0.250]
  // =========================================================================
  placeBox(5.514, -0.150, -1.400, 8.925, 0.000, -0.250, mats.balconySlab, group, true, true);
  // Concrete slab outer drip edge & perimeter raised mounting curb
  placeBox(5.498, -0.172, -1.416, 8.941, -0.146, -1.365, mats.balconyCurb, group, true, true);
  placeBox(5.498, -0.172, -1.416, 5.550, -0.146, -0.250, mats.balconyCurb, group, true, true);
  placeBox(8.890, -0.172, -1.416, 8.941, -0.146, -0.250, mats.balconyCurb, group, true, true);
  placeBox(5.514, 0.000, -1.400, 8.925, 0.044, -1.335, mats.balconyCurb, group, true, true);
  placeBox(5.514, 0.000, -1.335, 5.578, 0.044, -0.250, mats.balconyCurb, group, true, true);
  placeBox(8.862, 0.000, -1.335, 8.925, 0.044, -0.250, mats.balconyCurb, group, true, true);

  // Sage-green vertical metal bar railing (#7d907b) with top handrail, bottom rail & corner anchor posts
  const railH = 1.050;
  const botRailY0 = 0.092;
  const botRailY1 = 0.122;
  // Top handrail
  placeBox(5.514, railH - 0.042, -1.396, 8.925, railH, -1.350, mats.railing, group);
  placeBox(5.514, railH - 0.042, -1.396, 5.560, railH, -0.250, mats.railing, group);
  placeBox(8.879, railH - 0.042, -1.396, 8.925, railH, -0.250, mats.railing, group);
  // Bottom horizontal rail
  placeBox(5.524, botRailY0, -1.388, 8.915, botRailY1, -1.358, mats.railing, group);
  placeBox(5.522, botRailY0, -1.388, 5.552, botRailY1, -0.250, mats.railing, group);
  placeBox(8.887, botRailY0, -1.388, 8.917, botRailY1, -0.250, mats.railing, group);
  // Sturdy corner & intermediate anchor posts
  [
    [5.537, -1.373],
    [7.220, -1.373],
    [8.902, -1.373],
    [5.537, -0.275],
    [8.902, -0.275],
  ].forEach(([px, pz]) => {
    placeBox(px - 0.021, 0.036, pz - 0.021, px + 0.021, railH - 0.042, pz + 0.021, mats.railing, group);
    placeBox(px - 0.032, 0.042, pz - 0.032, px + 0.032, 0.056, pz + 0.032, mats.railing, group, false, true);
  });
  // Crisp flat vertical metal pickets along North, West & East balcony runs
  for (let x = 5.64; x <= 8.81; x += 0.118) {
    if (Math.abs(x - 7.22) < 0.045) continue;
    placeBox(x - 0.009, botRailY1, -1.386, x + 0.009, railH - 0.042, -1.360, mats.railing, group);
  }
  for (let z = -1.26; z <= -0.36; z += 0.118) {
    placeBox(5.524, botRailY1, z - 0.009, 5.550, railH - 0.042, z + 0.009, mats.railing, group);
    placeBox(8.889, botRailY1, z - 0.009, 8.915, railH - 0.042, z + 0.009, mats.railing, group);
  }

  // =========================================================================
  // 5. Base Kitchen (South Wall z = 7.950, depth 0.600 m -> z: [7.350, 7.950])
  //    Fridge recess x:[5.725, 6.340], Cabinets x:[6.340, 8.140], Dishwasher x:[8.140, 8.890]
  // =========================================================================
  // Unpainted drywall strip in Base (y: [1.550, 2.640], z: [7.935, 7.950])
  // View New wall_paint at z=7.931 paints cleanly over this!
  placeBox(5.725, 1.550, 7.935, 8.925, H, 7.950, mats.drywallRaw, group);

  // Glossy white 200x200 mm square backsplash tiles (back + unstretched 60 cm side returns)
  placeBox(5.725, 0.000, 7.935, 8.925, 1.550, 7.950, mats.backsplashBack, group);
  placeBox(5.725, 0.000, 7.350, 5.740, 1.550, 7.950, mats.backsplashSide, group);
  placeBox(8.910, 0.000, 7.350, 8.925, 1.550, 7.950, mats.backsplashSide, group);

  // Double recessed white wall outlets on backsplash + hood & side outlets (matching 01_kitchen_overview.jpeg)
  addDoubleWallOutlet(6.65, 1.118, 7.935, mats, group);
  addDoubleWallOutlet(7.80, 1.118, 7.935, mats, group);
  addSingleWallOutlet(6.22, 1.118, 7.935, mats, group);
  addSingleWallOutlet(8.42, 1.840, 7.935, mats, group, 0.013);

  // Base cabinets x=[6.340, 8.140], y=[0, 0.850]
  placeBox(6.340, 0.000, 7.410, 8.140, 0.120, 7.950, mats.plinthBlack, group); // recessed toe-kick
  // Split carcass around center sink basin cutout so 3D recessed stainless sink drops cleanly inside
  placeBox(6.340, 0.120, 7.368, 6.940, 0.850, 7.950, mats.carcassSeam, group); // left bay carcass
  placeBox(7.540, 0.120, 7.368, 8.140, 0.850, 7.950, mats.carcassSeam, group); // right bay carcass
  placeBox(6.940, 0.120, 7.368, 7.540, 0.710, 7.950, mats.carcassSeam, group); // center lower carcass below sink
  placeBox(6.940, 0.710, 7.368, 7.540, 0.850, 7.430, mats.carcassSeam, group); // center front apron behind door
  placeBox(6.940, 0.710, 7.830, 7.540, 0.850, 7.950, mats.carcassSeam, group); // center back rail
  placeBox(6.940, 0.710, 7.430, 6.992, 0.850, 7.830, mats.carcassSeam, group); // center left cheek
  placeBox(7.488, 0.710, 7.430, 7.540, 0.850, 7.830, mats.carcassSeam, group); // center right cheek

  for (let i = 0; i < 3; i += 1) {
    const bx0 = 6.340 + i * 0.600;
    const bx1 = bx0 + 0.600;
    const midX = (bx0 + bx1) * 0.5;

    // Top drawer front (center bay i===1 is fixed sink fascia without handle)
    placeBox(bx0 + 0.004, 0.700, 7.345, bx1 - 0.004, 0.844, 7.368, mats.cabDoor, group);
    if (i !== 1) {
      addCabinetHandle(midX, 0.772, 7.345, 0.145, mats.handleMetal, group);
    }

    // Lower cabinet door front
    placeBox(bx0 + 0.004, 0.124, 7.345, bx1 - 0.004, 0.694, 7.368, mats.cabDoor, group);
    addCabinetHandle(midX, 0.638, 7.345, 0.145, mats.handleMetal, group);
  }

  // Weathered grey-oak countertop x=[6.340, 8.925], y=[0.850, 0.888], split around sink cutout [6.996, 7.484] x [7.436, 7.824]
  placeBox(6.340, 0.850, 7.335, 6.996, 0.888, 7.950, mats.counterOakTex, group); // left of sink
  placeBox(7.484, 0.850, 7.335, 8.925, 0.888, 7.950, mats.counterOakTex, group); // right of sink + dishwasher overhang
  placeBox(6.996, 0.850, 7.335, 7.484, 0.888, 7.436, mats.counterOakTex, group); // front strip
  placeBox(6.996, 0.850, 7.824, 7.484, 0.888, 7.950, mats.counterOakTex, group); // back strip

  // Real 3D Recessed Stainless Steel Sink (center bay x:[6.940, 7.540])
  // 1) Brushed stainless rim flange resting on countertop
  placeBox(6.976, 0.888, 7.416, 7.504, 0.895, 7.438, mats.handleMetal, group); // front rim
  placeBox(6.976, 0.888, 7.822, 7.504, 0.895, 7.844, mats.handleMetal, group); // back rim
  placeBox(6.976, 0.888, 7.438, 6.998, 0.895, 7.822, mats.handleMetal, group); // left rim
  placeBox(7.482, 0.888, 7.438, 7.504, 0.895, 7.822, mats.handleMetal, group); // right rim
  // 2) 4 recessed inner basin walls (dropping from y=0.892 down to y=0.728)
  placeBox(6.998, 0.728, 7.438, 7.005, 0.892, 7.822, mats.sinkInner, group, false, true); // left wall
  placeBox(7.475, 0.728, 7.438, 7.482, 0.892, 7.822, mats.sinkInner, group, false, true); // right wall
  placeBox(7.005, 0.728, 7.438, 7.475, 0.892, 7.445, mats.sinkInner, group, false, true); // front wall
  placeBox(7.005, 0.728, 7.815, 7.475, 0.892, 7.822, mats.sinkInner, group, false, true); // back wall
  // 3) Recessed stainless basin floor
  placeBox(7.000, 0.724, 7.440, 7.480, 0.731, 7.820, mats.sinkInner, group, false, true);
  // 4) Chrome drain strainer & overflow plate
  const drainRim = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.004, 24), mats.handleMetal);
  drainRim.position.set(7.240, 0.733, 7.665);
  group.add(drainRim);
  const drainCore = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.005, 16), mats.thresholdDark);
  drainCore.position.set(7.240, 0.734, 7.665);
  group.add(drainCore);
  placeBox(7.220, 0.836, 7.811, 7.260, 0.856, 7.816, mats.handleMetal, group, false, true); // overflow

  // Base kitchen faucet cleanly aligned at (x = 7.240, z = 7.867) so View New boiling-water-tap aligns seamlessly
  const tapBase = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.020, 0.032, 16), mats.handleMetal);
  tapBase.position.set(7.240, 0.904, 7.867);
  tapBase.castShadow = true;
  group.add(tapBase);

  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(7.240, 0.916, 7.867),
    new THREE.Vector3(7.240, 1.075, 7.867),
    new THREE.Vector3(7.240, 1.125, 7.835),
    new THREE.Vector3(7.240, 1.115, 7.775),
    new THREE.Vector3(7.240, 1.078, 7.752),
  ]);
  const spoutMesh = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 18, 0.008, 12, false), mats.handleMetal);
  spoutMesh.castShadow = true;
  group.add(spoutMesh);

  // Subtle side mixer handle on base faucet
  const faucetLever = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.048, 10), mats.handleMetal);
  faucetLever.rotation.z = Math.PI * 0.5;
  faucetLever.position.set(7.266, 0.955, 7.867);
  group.add(faucetLever);

  // 3x600 mm upper cabinets x=[6.340, 8.140], y=[1.450, 2.150], z=[7.600, 7.950]
  placeBox(6.340, 1.450, 7.618, 8.140, 2.150, 7.950, mats.carcassSeam, group);
  for (let i = 0; i < 3; i += 1) {
    const ux0 = 6.340 + i * 0.600;
    const ux1 = ux0 + 0.600;
    const uMidX = (ux0 + ux1) * 0.5;
    placeBox(ux0 + 0.004, 1.454, 7.595, ux1 - 0.004, 2.146, 7.618, mats.cabDoor, group);
    addCabinetHandle(uMidX, 1.496, 7.595, 0.145, mats.handleMetal, group);
  }

  // =========================================================================
  // 6. Bathroom (05 badk.), Toilet (06), Techniek (07) Base Fixtures
  // =========================================================================
  // Sink vanity in 05
  placeBox(4.300, 0.520, 4.830, 5.050, 0.850, 5.280, mats.cabWhite, group);
  placeBox(4.320, 0.850, 4.840, 5.030, 0.885, 5.260, mats.ceramic, group);
  // Bathroom mirror above sink
  placeBox(4.350, 1.120, 4.824, 5.000, 1.880, 4.838, mats.handleMetal, group, false, true);
  // Shower glass screen + brushed chrome wall rail in 05
  placeBox(4.591, 0.000, 6.716, 4.614, 2.000, 6.742, mats.handleMetal, group);
  placeBox(4.594, 0.000, 6.742, 4.610, 2.000, 7.600, mats.glass, group, false, false);
  // Toilet in 06 (Geberit cistern + wall-hung ceramic bowl + handbasin)
  placeBox(1.700, 0.006, 4.800, 2.600, 1.180, 4.980, mats.intWall, group); // Geberit boxed cistern
  placeBox(2.060, 0.980, 4.980, 2.260, 1.100, 4.992, mats.outletWhite, group, false, true); // flush plate
  placeBox(1.980, 0.140, 4.980, 2.340, 0.420, 5.420, mats.ceramic, group); // toilet bowl
  placeBox(1.705, 0.780, 5.560, 1.920, 0.870, 5.880, mats.ceramic, group); // small handbasin (fontein)
  // Heat pump + WTW in 07 (z: [5.45, 6.10])
  placeBox(0.100, 0.000, 5.450, 1.400, 1.950, 6.100, mats.appliance, group);
  // Washing machine placeholder wm: x=[0.05, 0.65], z=[7.30, 7.90]
  placeBox(0.050, 0.000, 7.300, 0.650, 0.850, 7.900, mats.appliance, group);

  // =========================================================================
  // 7. Ceiling Slab, Precast Panel V-Groove Seams & WTW Ceiling Valve
  // =========================================================================
  placeBox(-EXT_T, H, -EXT_T, 8.925 + EXT_T, H + 0.120, 7.950 + EXT_T, mats.ceiling, ceilingGroup, false, true);

  // Subtle precast concrete ceiling panel seams (kanaalplaatvloer, spaced 1.20 m along Z)
  for (let sz = 1.20; sz < 7.90; sz += 1.20) {
    placeBox(0.010, H - 0.0022, sz - 0.0045, 8.915, H, sz + 0.0045, mats.ceilingSeam, ceilingGroup, false, true);
  }

  // Round white WTW ceiling ventilation valve (ventiel) on east side of kitchen ceiling (01_kitchen_overview.jpeg)
  const addCeilingVentValve = (vx, vz) => {
    const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.008, 24), mats.ventValve);
    outerRing.position.set(vx, H - 0.004, vz);
    ceilingGroup.add(outerRing);

    const airGap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.008, 24), mats.ventGap);
    airGap.position.set(vx, H - 0.008, vz);
    ceilingGroup.add(airGap);

    const centerDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.054, 0.010, 24), mats.ventValve);
    centerDisc.position.set(vx, H - 0.012, vz);
    ceilingGroup.add(centerDisc);
  };
  addCeilingVentValve(8.45, 7.30);

  // Subtle flush ceiling lamp junction caps (centraaldozen)
  [
    [7.24, 6.95],
    [7.22, 2.45],
    [1.50, 2.35],
  ].forEach(([cx, cz]) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.004, 20), mats.ventValve);
    cap.position.set(cx, H - 0.002, cz);
    ceilingGroup.add(cap);
  });

  // =========================================================================
  // 8. Outdoor Land van Djept Courtyard & Opposite Brick Apartment Building
  // =========================================================================
  const { exteriorGroup, setLightingMood } = buildExteriorCourtyard(mats);
  group.add(exteriorGroup);

  // =========================================================================
  // 9. Dimensions Overlay (toggleable)
  // =========================================================================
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
    exteriorGroup,
    cutawayWalls,
    setLightingMood,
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
      Object.values(mats).forEach((m) => disposeMaterial(m));
    },
  };
}
