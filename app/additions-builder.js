import * as THREE from 'three';

function makeWoodTexture(hexColor = '#c8a97e') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle plank lines & grain
  ctx.strokeStyle = 'rgba(60, 40, 20, 0.16)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(60, 40, 20, 0.05)' : 'rgba(255, 245, 230, 0.04)';
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBox(parent, w, h, d, x, y, z, mat, castShadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createProceduralItemGroup(item, shop) {
  const grp = new THREE.Group();
  const s = item.size_mm || shop.dimensions_mm || { w: 800, d: 800, h: 800 };
  const w = (s.w || 800) / 1000;
  const h = (s.h || 800) / 1000;
  const d = (s.d || 800) / 1000;
  const color = item.color_hex || shop.color_hex || '#c8bfb2';

  const mainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.55,
    metalness: 0.08,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.4, metalness: 0.3 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xc8cdd3, roughness: 0.25, metalness: 0.85 });
  const fabricLight = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.85 });

  const idLower = String(item.id || '').toLowerCase();

  if (idLower.includes('fridge')) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.30, metalness: 0.55 });
    const plinthH = 0.035;
    const bodyH = h - plinthH;
    const seamY = plinthH + bodyH * 0.38;
    // Recessed dark base plinth
    addBox(grp, w - 0.02, plinthH, d - 0.04, 0, plinthH / 2, -0.01, darkMat);
    // Main cabinet body
    addBox(grp, w, bodyH, d, 0, plinthH + bodyH / 2, 0, bodyMat);
    // Crisp beveled gap / recessed pocket handle between freezer and fridge doors
    addBox(grp, w * 0.98, 0.016, 0.018, 0, seamY, d / 2 - 0.004, darkMat);
    // Slim dark LED temperature display panel on upper fridge door
    addBox(grp, 0.09, 0.026, 0.006, 0, plinthH + bodyH * 0.78, d / 2 + 0.002, darkMat);
  } else if (idLower.includes('dishwasher')) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.32, metalness: 0.45 });
    const plinthH = 0.09;
    const doorH = h - plinthH;
    // Dark recessed toe-kick plinth
    addBox(grp, w - 0.02, plinthH, d - 0.05, 0, plinthH / 2, -0.015, darkMat);
    // Main dishwasher body
    addBox(grp, w, doorH, d, 0, plinthH + doorH / 2, 0, bodyMat);
    // Upper control fascia with recessed pocket handle cutout
    addBox(grp, w * 0.96, 0.105, 0.014, 0, h - 0.058, d / 2 + 0.003, darkMat);
    addBox(grp, 0.24, 0.022, 0.012, 0, h - 0.095, d / 2 + 0.008, metalMat);
    // Small digital LED time display
    addBox(grp, 0.055, 0.020, 0.006, 0, h - 0.042, d / 2 + 0.010, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  } else if (idLower.includes('cooktop')) {
    // Sleek beveled matte-black ceramic glass top
    const glassTopMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.14, metalness: 0.25 });
    addBox(grp, w, h, d, 0, h / 2, 0, glassTopMat);
    // 4 crisp induction zone circles
    const ringGeo = new THREE.RingGeometry(0.068, 0.084, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x9aa4b2 });
    [
      [-w * 0.24, -d * 0.22],
      [w * 0.24, -d * 0.22],
      [-w * 0.24, d * 0.22],
      [w * 0.24, d * 0.22],
    ].forEach(([rx, rz]) => {
      const r = new THREE.Mesh(ringGeo, ringMat);
      r.position.set(rx, h + 0.002, rz);
      grp.add(r);
    });
    // Front-center touch-slider strip with subtle LED indicator dots
    addBox(grp, w * 0.44, 0.003, 0.036, 0, h + 0.002, d / 2 - 0.045, darkMat);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    [-0.08, -0.03, 0.03, 0.08].forEach((lx) => {
      addBox(grp, 0.008, 0.004, 0.008, lx, h + 0.003, d / 2 - 0.045, ledMat);
    });
  } else if (idLower.includes('corner-couch') || idLower.includes('l-sofa')) {
    const seatD = Math.min(0.85, w * 0.58);
    const chaiseD = Math.min(0.85, d * 0.42);
    const legH = 0.06;
    const seatH = Math.min(0.42, h * 0.54);
    const backT = 0.20;
    const armT = 0.16;
    const armH = Math.min(0.60, h * 0.78);
    const baseH = seatH - legH;
    const trimH = 0.04;
    const cushionH = Math.max(0.08, baseH - trimH);

    // 6 short dark legs under the corners of the L-footprint
    const legPts = [
      [w / 2 - 0.05, -d / 2 + 0.05],
      [w / 2 - seatD + 0.05, -d / 2 + 0.05],
      [w / 2 - 0.05, d / 2 - 0.05],
      [w / 2 - seatD + 0.05, d / 2 - chaiseD + 0.05],
      [-w / 2 + 0.05, d / 2 - chaiseD + 0.05],
      [-w / 2 + 0.05, d / 2 - 0.05],
    ];
    legPts.forEach(([lx, lz]) => addBox(grp, 0.05, legH, 0.05, lx, legH / 2, lz, darkMat));

    // Main sofa base trim + seat cushions (x: [w/2 - seatD, w/2], z: [-d/2, d/2])
    const mainX = w / 2 - seatD / 2;
    addBox(grp, seatD, trimH, d, mainX, legH + trimH / 2, 0, darkMat);
    const mainCushionD = (d - 0.04) / 3;
    for (let i = 0; i < 3; i++) {
      const cz = -d / 2 + 0.02 + mainCushionD * (i + 0.5);
      addBox(grp, seatD - 0.02, cushionH, mainCushionD - 0.015, mainX, legH + trimH + cushionH / 2, cz, mainMat);
    }

    // South chaise/return base trim + seat (x: [-w/2, w/2 - seatD], z: [d/2 - chaiseD, d/2])
    const chaiseW = w - seatD;
    if (chaiseW > 0.05) {
      const chaiseX = -w / 2 + chaiseW / 2;
      const chaiseZ = d / 2 - chaiseD / 2;
      addBox(grp, chaiseW, trimH, chaiseD, chaiseX, legH + trimH / 2, chaiseZ, darkMat);
      addBox(grp, chaiseW - 0.015, cushionH, chaiseD - 0.02, chaiseX, legH + trimH + cushionH / 2, chaiseZ, mainMat);
    }

    // East backrest (x: [w/2 - backT, w/2], z: [-d/2, d/2], y: [seatH, h])
    const backH = Math.max(0.15, h - seatH);
    addBox(grp, backT, backH, d, w / 2 - backT / 2, seatH + backH / 2, 0, darkMat);
    for (let i = 0; i < 3; i++) {
      const cz = -d / 2 + 0.04 + ((d - 0.08) / 3) * (i + 0.5);
      addBox(grp, 0.10, backH * 0.86, (d - 0.12) / 3, w / 2 - backT - 0.04, seatH + backH * 0.45, cz, mainMat);
    }

    // South backrest (x: [-w/2, w/2 - backT], z: [d/2 - backT, d/2], y: [seatH, h])
    const southBackW = w - backT;
    if (southBackW > 0.05) {
      addBox(grp, southBackW, backH, backT, -w / 2 + southBackW / 2, seatH + backH / 2, d / 2 - backT / 2, darkMat);
      addBox(grp, southBackW * 0.88, backH * 0.86, 0.10, -w / 2 + southBackW / 2, seatH + backH * 0.45, d / 2 - backT - 0.04, mainMat);
    }

    // North armrest (x: [w/2 - seatD, w/2], z: [-d/2, -d/2 + armT], y: [seatH, armH])
    const armHActual = Math.max(0.10, armH - seatH);
    addBox(grp, seatD, armHActual, armT, mainX, seatH + armHActual / 2, -d / 2 + armT / 2, mainMat);
  } else if (idLower.includes('sofa')) {
    addBox(grp, w, h * 0.42, d, 0, h * 0.21, 0, mainMat); // seat base
    addBox(grp, w, h * 0.58, d * 0.22, 0, h * 0.71, -d * 0.39, mainMat); // backrest
    addBox(grp, w * 0.10, h * 0.34, d, -w * 0.45, h * 0.55, 0, mainMat); // left arm
    addBox(grp, w * 0.10, h * 0.34, d, w * 0.45, h * 0.55, 0, mainMat); // right arm
  } else if (/(^|-)bed($|-)/.test(idLower)) {
    addBox(grp, w, h * 0.28, d, 0, h * 0.14, 0, mainMat); // frame
    addBox(grp, w * 0.94, h * 0.20, d * 0.92, 0, h * 0.38, d * 0.02, fabricLight); // mattress
    addBox(grp, w, h, 0.08, 0, h * 0.5, -d * 0.46, mainMat); // headboard
    addBox(grp, w * 0.36, 0.10, 0.38, -w * 0.22, h * 0.53, -d * 0.30, fabricLight); // pillow L
    addBox(grp, w * 0.36, 0.10, 0.38, w * 0.22, h * 0.53, -d * 0.30, fabricLight); // pillow R
  } else if (idLower.includes('rug') || idLower.includes('carpet') || idLower.includes('vloerkleed')) {
    const rugMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.96,
      metalness: 0.0,
    });
    const rugH = Math.max(0.010, h);
    // Flooring top surface is at y = 0.008 m, so sit cleanly on top with zero z-fighting
    addBox(grp, w, rugH, d, 0, 0.008 + rugH / 2, 0, rugMat, false);
  } else if (idLower.includes('wardrobe')) {
    addBox(grp, w, h, d, 0, h / 2, 0, mainMat);
    addBox(grp, 0.006, h * 0.98, 0.008, 0, h / 2, d / 2 + 0.002, darkMat); // center door seam
    addBox(grp, 0.015, 0.24, 0.018, -0.04, h * 0.48, d / 2 + 0.012, metalMat);
    addBox(grp, 0.015, 0.24, 0.018, 0.04, h * 0.48, d / 2 + 0.012, metalMat);
  } else if (idLower.includes('tv-stand') || idLower.includes('media-console') || idLower.includes('lowboard')) {
    const glossGlass = new THREE.MeshPhysicalMaterial({
      color: 0x0b0c0e,
      roughness: 0.06,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const glossBody = new THREE.MeshPhysicalMaterial({
      color: 0x111317,
      roughness: 0.14,
      metalness: 0.10,
      clearcoat: 0.85,
      clearcoatRoughness: 0.10,
    });
    const chromeSteel = new THREE.MeshStandardMaterial({
      color: 0xd8dde3,
      roughness: 0.18,
      metalness: 0.92,
    });

    const footH = 0.04;
    const midY = h * 0.56;
    const glassT = 0.016;
    const drawerUnitH = Math.max(0.12, midY - footH);

    // 4 short feet (y: 0..0.04) inset 0.06 m from corners
    [
      [-w / 2 + 0.06, -d / 2 + 0.06],
      [w / 2 - 0.06, -d / 2 + 0.06],
      [-w / 2 + 0.06, d / 2 - 0.06],
      [w / 2 - 0.06, d / 2 - 0.06],
    ].forEach(([lx, lz]) => addBox(grp, 0.04, footH, 0.04, lx, footH / 2, lz, chromeSteel));

    // Lower drawer unit (y: 0.04..h * 0.56): glossy black cabinet carcass + 3 pull-out drawer fronts
    addBox(grp, w - 0.02, drawerUnitH, d - 0.02, 0, footH + drawerUnitH / 2, 0, glossBody);
    const panelW = (w - 0.04) / 3;
    for (let i = 0; i < 3; i++) {
      const px = -w / 2 + 0.02 + panelW * (i + 0.5);
      addBox(grp, panelW - 0.012, drawerUnitH * 0.86, 0.014, px, footH + drawerUnitH / 2, (d - 0.02) / 2 + 0.005, glossBody);
      // Horizontal chrome bar pull handle
      addBox(grp, Math.min(0.16, panelW * 0.36), 0.012, 0.018, px, footH + drawerUnitH * 0.72, (d - 0.02) / 2 + 0.018, chromeSteel);
      if (i < 2) {
        addBox(grp, 0.006, drawerUnitH * 0.92, 0.010, -w / 2 + 0.02 + panelW * (i + 1), footH + drawerUnitH / 2, (d - 0.02) / 2 + 0.004, darkMat);
      }
    }

    // Middle glossy black glass slab (y: h * 0.56 .. h * 0.56 + 0.016)
    addBox(grp, w, glassT, d, 0, midY + glassT / 2, 0, glossGlass);

    // 6 cylindrical chrome steel pillars between middle glass and top glass
    const topGlassBottom = h - glassT;
    const midGlassTop = midY + glassT;
    const pillarH = Math.max(0.04, topGlassBottom - midGlassTop);
    const pillarGeo = new THREE.CylinderGeometry(0.018, 0.018, pillarH, 16);
    const xCoords = [-w / 2 + 0.07, 0, w / 2 - 0.07];
    const zCoords = [-d / 2 + 0.06, d / 2 - 0.06];
    for (const px of xCoords) {
      for (const pz of zCoords) {
        const pillar = new THREE.Mesh(pillarGeo, chromeSteel);
        pillar.position.set(px, midGlassTop + pillarH / 2, pz);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        grp.add(pillar);
      }
    }

    // Top glossy black glass slab (y: h - 0.016 .. h)
    addBox(grp, w, glassT, d, 0, h - glassT / 2, 0, glossGlass);
  } else if (idLower.includes('tv-f-wall') || idLower.endsWith('-tv')) {
    const screenMat = new THREE.MeshStandardMaterial({ color: 0x10141a, roughness: 0.12, metalness: 0.45 });
    addBox(grp, w, h, d, 0, h / 2, 0, darkMat);
    addBox(grp, Math.max(0.1, w - 0.03), Math.max(0.1, h - 0.03), 0.006, 0, h / 2, d / 2 + 0.002, screenMat);
    addBox(grp, Math.max(0.1, w - 0.03), Math.max(0.1, h - 0.03), 0.006, 0, h / 2, -d / 2 - 0.002, screenMat);
  } else if (idLower.includes('painting') || idLower.includes('wall-art')) {
    const border = 0.035;
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xc8a882, roughness: 0.55, metalness: 0.05 });
    const backingMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.85, metalness: 0.02 });
    // Outer warm oak frame (4 bars)
    addBox(grp, w, border, d, 0, h - border / 2, 0, frameMat);
    addBox(grp, w, border, d, 0, border / 2, 0, frameMat);
    addBox(grp, border, Math.max(0.05, h - border * 2), d, -w / 2 + border / 2, h / 2, 0, frameMat);
    addBox(grp, border, Math.max(0.05, h - border * 2), d, w / 2 - border / 2, h / 2, 0, frameMat);
    // Backing board
    const innerW = Math.max(0.05, w - border * 2);
    const innerH = Math.max(0.05, h - border * 2);
    addBox(grp, innerW, innerH, Math.max(0.006, d * 0.4), 0, h / 2, -d * 0.15, backingMat);

    // Procedural warm abstract CanvasTexture
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f2e8d8';
    ctx.fillRect(0, 0, 512, 384);
    // Organic terracotta & ochre brushstrokes / arches
    ctx.fillStyle = '#c96f4b';
    ctx.beginPath();
    ctx.arc(165, 290, 120, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.arc(335, 260, 95, Math.PI * 0.9, Math.PI * 0.05);
    ctx.fill();
    ctx.strokeStyle = '#b55436';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(70, 120);
    ctx.quadraticCurveTo(220, 45, 360, 140);
    ctx.stroke();
    // Subtle deep navy accent
    ctx.strokeStyle = '#233447';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(280, 90);
    ctx.quadraticCurveTo(370, 165, 435, 110);
    ctx.stroke();

    const artTex = new THREE.CanvasTexture(canvas);
    artTex.colorSpace = THREE.SRGBColorSpace;
    const artMat = new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.72, metalness: 0.02 });
    addBox(grp, innerW, innerH, 0.008, 0, h / 2, d * 0.15, artMat);
  } else if (idLower.includes('coffee-table') || idLower.includes('side-table')) {
    const r = Math.min(w, d) / 2;
    const topT = 0.032;
    const topMesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, topT, 28), mainMat);
    topMesh.position.set(0, h - topT / 2, 0);
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    grp.add(topMesh);

    const legCount = idLower.includes('coffee-table') ? 4 : 3;
    const legH = Math.max(0.05, h - topT);
    const legGeo = new THREE.CylinderGeometry(0.014, 0.011, legH, 10);
    const legRadius = r * 0.72;
    for (let i = 0; i < legCount; i++) {
      const angle = (i / legCount) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(legGeo, darkMat);
      leg.position.set(Math.cos(angle) * legRadius, legH / 2, Math.sin(angle) * legRadius);
      // Slight outward splay
      leg.rotation.z = -Math.cos(angle) * 0.08;
      leg.rotation.x = Math.sin(angle) * 0.08;
      leg.castShadow = true;
      grp.add(leg);
    }

    if (idLower.includes('coffee-table')) {
      const shelfMesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.74, r * 0.74, 0.018, 24), mainMat);
      shelfMesh.position.set(0, 0.14, 0);
      shelfMesh.castShadow = true;
      shelfMesh.receiveShadow = true;
      grp.add(shelfMesh);
    }
  } else if (idLower.includes('reading-lamp') || idLower.includes('floor-lamp')) {
    const baseH = 0.025;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, baseH, 20), darkMat);
    base.position.set(0, baseH / 2, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    const poleH = Math.max(0.4, h * 0.88 - baseH);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, poleH, 12), darkMat);
    pole.position.set(0, baseH + poleH / 2, -0.05);
    pole.castShadow = true;
    grp.add(pole);

    const armLen = 0.24;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, armLen, 10), darkMat);
    arm.position.set(0, h * 0.88 + 0.04, 0.05);
    arm.rotation.x = Math.PI / 3;
    arm.castShadow = true;
    grp.add(arm);

    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xf4ead8,
      roughness: 0.85,
      emissive: 0xffd28a,
      emissiveIntensity: 0.55,
      side: THREE.DoubleSide,
    });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 0.18, 20, 1, true), shadeMat);
    shade.position.set(0, h * 0.88 - 0.01, 0.15);
    shade.castShadow = true;
    grp.add(shade);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffd28a,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), bulbMat);
    bulb.position.set(0, h * 0.88 - 0.02, 0.15);
    grp.add(bulb);
  } else if (idLower.includes('tall-plant') || idLower.includes('floor-plant')) {
    const potH = 0.36;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, potH, 20), mainMat);
    pot.position.set(0, potH / 2, 0);
    pot.castShadow = true;
    pot.receiveShadow = true;
    grp.add(pot);

    const soilMat = new THREE.MeshStandardMaterial({ color: 0x2f241c, roughness: 0.95 });
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.02, 18), soilMat);
    soil.position.set(0, potH - 0.02, 0);
    grp.add(soil);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.88 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.75 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x4c8549, roughness: 0.72 });

    const stemTopY = h * 0.85;
    const stemH = Math.max(0.3, stemTopY - 0.34);
    const stemSpecs = [
      { x: -0.03, z: 0.02, rx: 0.07, rz: 0.06, scale: 1.0 },
      { x: 0.04, z: -0.02, rx: -0.06, rz: -0.07, scale: 0.88 },
      { x: 0.0, z: 0.04, rx: 0.08, rz: -0.04, scale: 0.78 },
    ];
    stemSpecs.forEach((st, idx) => {
      const sh = stemH * st.scale;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, sh, 8), stemMat);
      stem.position.set(st.x, 0.34 + sh / 2, st.z);
      stem.rotation.set(st.rx, 0, st.rz);
      stem.castShadow = true;
      grp.add(stem);

      const clusterY = 0.34 + sh;
      const cluster = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16 * st.scale, 1),
        idx % 2 === 0 ? leafMat1 : leafMat2
      );
      cluster.position.set(st.x * 2.2, Math.min(h - 0.12, clusterY), st.z * 2.2);
      cluster.scale.set(1.15, 0.85, 1.15);
      cluster.castShadow = true;
      grp.add(cluster);

      const upperCluster = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.12 * st.scale, 1),
        idx % 2 === 0 ? leafMat2 : leafMat1
      );
      upperCluster.position.set(st.x * 1.4, Math.min(h - 0.06, clusterY + 0.14 * st.scale), st.z * 1.4);
      upperCluster.castShadow = true;
      grp.add(upperCluster);
    });
  } else if (idLower.includes('curtain')) {
    const railY = h - 0.02;
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, w, 12), darkMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, railY, 0);
    rail.castShadow = true;
    grp.add(rail);

    // 2 end finials
    [-w / 2 - 0.02, w / 2 + 0.02].forEach((fx) => {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), darkMat);
      finial.position.set(fx, railY, 0);
      grp.add(finial);
    });

    // 3 wall brackets toward -Z
    [-w * 0.42, 0, w * 0.42].forEach((bx) => {
      addBox(grp, 0.018, 0.024, 0.07, bx, railY, -0.035, darkMat);
    });

    const linenMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.92,
      metalness: 0.02,
    });
    const drapeH = Math.max(0.2, h - 0.05);
    const drapeY = 0.02 + drapeH / 2;
    const pleats = 5;
    const stackW = 0.34;
    const pleatW = stackW / pleats;

    // Left and right open-stacked pleated curtain drapes
    [-1, 1].forEach((side) => {
      for (let i = 0; i < pleats; i++) {
        const px = side < 0
          ? -w / 2 + (i + 0.5) * pleatW
          : w / 2 - (i + 0.5) * pleatW;
        const pz = (i % 2 === 0 ? 0.012 : -0.012);
        const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, drapeH, 12), linenMat);
        pleat.position.set(px, drapeY, pz);
        pleat.castShadow = true;
        pleat.receiveShadow = true;
        grp.add(pleat);
      }
    });
  } else if (idLower.includes('table') || idLower.includes('desk')) {
    const topT = 0.04;
    addBox(grp, w, topT, d, 0, h - topT / 2, 0, mainMat);
    const legW = 0.05;
    const legH = h - topT;
    [
      [-w / 2 + legW, -d / 2 + legW],
      [w / 2 - legW, -d / 2 + legW],
      [-w / 2 + legW, d / 2 - legW],
      [w / 2 - legW, d / 2 - legW],
    ].forEach(([lx, lz]) => addBox(grp, legW, legH, legW, lx, legH / 2, lz, darkMat));
  } else if (idLower.includes('nightstand')) {
    const plinthH = 0.06;
    const bodyH = Math.max(0.1, h - plinthH);
    addBox(grp, w * 0.9, plinthH, d * 0.9, 0, plinthH / 2, 0, darkMat);
    addBox(grp, w, bodyH, d, 0, plinthH + bodyH / 2, 0, mainMat);
    addBox(grp, w * 0.96, 0.006, 0.008, 0, plinthH + bodyH * 0.5, d / 2 + 0.002, darkMat);
    addBox(grp, w * 0.96, 0.006, 0.008, 0, plinthH + bodyH * 0.96, d / 2 + 0.002, darkMat);
    addBox(grp, Math.min(0.14, w * 0.28), 0.014, 0.016, 0, plinthH + bodyH * 0.73, d / 2 + 0.01, metalMat);
    addBox(grp, Math.min(0.14, w * 0.28), 0.014, 0.016, 0, plinthH + bodyH * 0.25, d / 2 + 0.01, metalMat);
  } else if (idLower.includes('reading-chair') || idLower.includes('armchair') || idLower.includes('lounge-chair')) {
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.52 });
    const legH = 0.22;
    const armW = 0.11;

    // 4 splayed dark walnut wooden legs (CylinderGeometry(0.024, 0.015, 0.22, 12), slightly angled outward)
    const legGeo = new THREE.CylinderGeometry(0.024, 0.015, legH, 12);
    [
      [-w / 2 + 0.09, -d / 2 + 0.11, 0.10, -0.10],
      [w / 2 - 0.09, -d / 2 + 0.11, -0.10, -0.10],
      [-w / 2 + 0.09, d / 2 - 0.11, 0.10, 0.10],
      [w / 2 - 0.09, d / 2 - 0.11, -0.10, 0.10],
    ].forEach(([lx, lz, rz, rx]) => {
      const leg = new THREE.Mesh(legGeo, walnutMat);
      leg.position.set(lx, legH / 2, lz);
      leg.rotation.set(rx, 0, rz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      grp.add(leg);
    });

    // Upholstered seat base (y: 0.22..0.34)
    addBox(grp, w - 0.04, 0.12, d * 0.86, 0, 0.28, -0.02, mainMat);

    // Plump rounded-front seat cushion (y: 0.34..0.46, narrower between arms, protruding forward)
    const cushionW = Math.max(0.2, w - armW * 2 - 0.02);
    const cushionD = d * 0.72;
    addBox(grp, cushionW, 0.12, cushionD, 0, 0.40, 0.05, mainMat);
    const frontBolsterGeo = new THREE.CylinderGeometry(0.06, 0.06, cushionW, 16);
    frontBolsterGeo.rotateZ(Math.PI / 2);
    const frontBolster = new THREE.Mesh(frontBolsterGeo, mainMat);
    frontBolster.position.set(0, 0.40, 0.05 + cushionD / 2);
    frontBolster.castShadow = true;
    frontBolster.receiveShadow = true;
    grp.add(frontBolster);

    // Reclined high backrest (rotation.x = -0.22, rising from y = 0.42 to y = h)
    const backH = Math.max(0.25, h - 0.42);
    const backPivot = new THREE.Group();
    backPivot.position.set(0, 0.42, -d / 2 + 0.16);
    backPivot.rotation.x = -0.22;
    addBox(backPivot, w - 0.04, backH, 0.14, 0, backH / 2, 0, mainMat);
    // Upper headrest / lumbar cushion detail
    addBox(backPivot, w - 0.18, backH * 0.34, 0.06, 0, backH * 0.76, 0.08, mainMat);
    addBox(backPivot, w - 0.22, backH * 0.28, 0.05, 0, backH * 0.32, 0.08, mainMat);

    // Signature wingback "ears" (oorfauteuil side wings) on left and right of upper backrest
    const wingH = Math.max(0.18, h - 0.65);
    const wingY = (0.62 - 0.42) + wingH / 2;
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.07, wingH, 0.24), mainMat);
    leftWing.position.set(-w / 2 + 0.05, wingY, 0.12);
    leftWing.rotation.y = -0.18;
    leftWing.castShadow = true;
    leftWing.receiveShadow = true;
    backPivot.add(leftWing);

    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.07, wingH, 0.24), mainMat);
    rightWing.position.set(w / 2 - 0.05, wingY, 0.12);
    rightWing.rotation.y = 0.18;
    rightWing.castShadow = true;
    rightWing.receiveShadow = true;
    backPivot.add(rightWing);

    grp.add(backPivot);

    // Sloped armrests (y: 0.44..0.63) with rounded cylindrical rolled tops along left and right edges
    const armLen = d * 0.74;
    const armZ = 0.02;
    addBox(grp, armW, 0.15, armLen, -w / 2 + armW / 2, 0.515, armZ, mainMat);
    addBox(grp, armW, 0.15, armLen, w / 2 - armW / 2, 0.515, armZ, mainMat);

    const rollGeo = new THREE.CylinderGeometry(armW * 0.52, armW * 0.52, armLen, 16);
    rollGeo.rotateX(Math.PI / 2);
    [-w / 2 + armW / 2, w / 2 - armW / 2].forEach((ax) => {
      const roll = new THREE.Mesh(rollGeo, mainMat);
      roll.position.set(ax, 0.59, armZ);
      roll.castShadow = true;
      roll.receiveShadow = true;
      grp.add(roll);
    });
  } else if (idLower.includes('stool') || idLower.includes('chair')) {
    const seatY = Math.min(h * 0.72, 0.65);
    const legT = 0.024;
    const legX = Math.max(0.05, w * 0.42);
    const legZ = Math.max(0.05, d * 0.38);
    // 4 slender dark metal legs
    addBox(grp, legT, seatY, legT, -legX, seatY / 2, -legZ, darkMat);
    addBox(grp, legT, seatY, legT, legX, seatY / 2, -legZ, darkMat);
    addBox(grp, legT, seatY, legT, -legX, seatY / 2, legZ, darkMat);
    addBox(grp, legT, seatY, legT, legX, seatY / 2, legZ, darkMat);
    // Horizontal footrest bars at y = 0.22
    const footY = 0.22;
    addBox(grp, legX * 2, 0.018, 0.018, 0, footY, legZ, darkMat);
    addBox(grp, legX * 2, 0.018, 0.018, 0, footY, -legZ, darkMat);
    addBox(grp, 0.018, 0.018, legZ * 2, -legX, footY, 0, darkMat);
    addBox(grp, 0.018, 0.018, legZ * 2, legX, footY, 0, darkMat);
    // Upholstered seat cushion
    addBox(grp, w * 0.92, 0.055, d * 0.88, 0, seatY + 0.0275, 0, mainMat);
    // Low backrest at local -Z
    const backH = Math.max(0.08, h - seatY - 0.05);
    addBox(grp, w * 0.90, backH, 0.045, 0, seatY + (h - seatY) / 2, -d * 0.40, mainMat);
  } else if (idLower.includes('island')) {
    const topT = 0.05;
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x8c8276, roughness: 0.65, metalness: 0.05 });
    // Grey-oak tabletop
    addBox(grp, w, topT, d, 0, h - topT / 2, 0, oakMat);
    // Recessed dark steel under-frame apron
    const apronW = Math.max(0.2, w - 0.08);
    const apronD = Math.max(0.2, d - 0.36);
    addBox(grp, apronW, 0.045, apronD, 0, h - 0.0725, 0, darkMat);
    // West end U-frame / waterfall support leg
    const legX = -w / 2 + 0.035;
    const legH = Math.max(0.1, h - topT);
    const legZOffset = Math.max(0.05, d / 2 - 0.08);
    addBox(grp, 0.04, legH, 0.04, legX, legH / 2, legZOffset, darkMat);
    addBox(grp, 0.04, legH, 0.04, legX, legH / 2, -legZOffset, darkMat);
    addBox(grp, 0.04, 0.03, Math.max(0.1, d - 0.16), legX, 0.015, 0, darkMat);
  } else if (idLower.includes('column')) {
    const plinthH = 0.12;
    const topT = 0.03;
    const bodyH = Math.max(0.2, h - plinthH - topT);
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x8c8276, roughness: 0.65, metalness: 0.05 });
    addBox(grp, w * 0.92, plinthH, d * 0.92, 0, plinthH / 2, 0, darkMat);
    addBox(grp, w, bodyH, d, 0, plinthH + bodyH / 2, 0, mainMat);
    addBox(grp, w, topT, d, 0, h - topT / 2, 0, oakMat);
    // 2-tier cabinet door / pull-out waste drawer front panels on +Z face
    const lowerH = bodyH * 0.54;
    const upperH = bodyH * 0.42;
    addBox(grp, w * 0.94, lowerH, 0.012, 0, plinthH + lowerH / 2 + 0.008, d / 2 + 0.004, mainMat);
    addBox(grp, w * 0.94, upperH, 0.012, 0, plinthH + lowerH + upperH / 2 + 0.016, d / 2 + 0.004, mainMat);
    // Horizontal seam between lower pull-out waste drawer and upper door
    addBox(grp, w * 0.96, 0.008, 0.014, 0, plinthH + lowerH + 0.012, d / 2 + 0.005, darkMat);
    // Horizontal bar handles for pull-out waste drawer & upper door
    addBox(grp, Math.min(0.22, w * 0.36), 0.014, 0.018, 0, plinthH + lowerH - 0.045, d / 2 + 0.016, metalMat);
    addBox(grp, Math.min(0.22, w * 0.36), 0.014, 0.018, 0, plinthH + lowerH + 0.055, d / 2 + 0.016, metalMat);
  } else if (idLower.includes('microwave')) {
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x11161d, roughness: 0.12, metalness: 0.55 });
    const footH = 0.012;
    const bodyH = h - footH;
    // 4 small rubber feet
    [
      [-w * 0.42, -d * 0.40],
      [w * 0.42, -d * 0.40],
      [-w * 0.42, d * 0.40],
      [w * 0.42, d * 0.40],
    ].forEach(([fx, fz]) => addBox(grp, 0.028, footH, 0.028, fx, footH / 2, fz, darkMat));
    // Outer casing
    addBox(grp, w, bodyH, d, 0, footH + bodyH / 2, 0, mainMat);
    // Beveled door with dark glossy viewing glass
    addBox(grp, w * 0.66, bodyH * 0.80, 0.012, -w * 0.13, footH + bodyH * 0.5, d / 2 + 0.004, glassMat);
    // Sleek vertical door handle
    addBox(grp, 0.014, bodyH * 0.64, 0.020, w * 0.18, footH + bodyH * 0.5, d / 2 + 0.016, metalMat);
    // Right-hand control panel: LED clock display + cylindrical rotary dial + touch buttons
    addBox(grp, w * 0.20, bodyH * 0.80, 0.008, w * 0.35, footH + bodyH * 0.5, d / 2 + 0.003, darkMat);
    addBox(grp, w * 0.13, 0.026, 0.006, w * 0.35, footH + bodyH * 0.72, d / 2 + 0.008, new THREE.MeshBasicMaterial({ color: 0x60a5fa }));
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 18), metalMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(w * 0.35, footH + bodyH * 0.34, d / 2 + 0.012);
    grp.add(dial);
  } else if (idLower.includes('boiling-water-tap') || idLower.includes('kokendwater') || idLower.includes('quooker') || idLower.includes('howat')) {
    const boilerY = 0.14;
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe0e6, roughness: 0.18, metalness: 0.90 });
    const luma = mainMat.color.r * 0.299 + mainMat.color.g * 0.587 + mainMat.color.b * 0.114;
    const faucetMat = luma < 0.35
      ? new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.36, metalness: 0.45 })
      : chromeMat;
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc59b38, roughness: 0.35, metalness: 0.80 });
    // Compact under-sink boiler tank sitting on sink cabinet shelf
    addBox(grp, w, h, d, 0, boilerY + h / 2, 0, mainMat);
    // Top brass/chrome pipe fittings + 2 slim vertical flex hoses rising up under the sink
    addBox(grp, 0.024, 0.025, 0.024, -w * 0.22, boilerY + h + 0.012, 0, brassMat);
    addBox(grp, 0.024, 0.025, 0.024, w * 0.22, boilerY + h + 0.012, 0, brassMat);
    const hoseH = Math.max(0.15, 0.88 - (boilerY + h + 0.025));
    addBox(grp, 0.012, hoseH, 0.012, -w * 0.22, boilerY + h + 0.025 + hoseH / 2, 0, chromeMat);
    addBox(grp, 0.012, hoseH, 0.012, w * 0.22, boilerY + h + 0.025 + hoseH / 2, 0, chromeMat);
    // 3-in-1 Gooseneck Boiling Water Faucet at countertop level (y = 0.896, z = 7.867 -> local dz = +0.087)
    const tapY = 0.896;
    const tapZ = 0.087;
    const tapBase = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.04, 16), faucetMat);
    tapBase.position.set(0, tapY + 0.02, tapZ);
    grp.add(tapBase);
    const safetyCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 16), darkMat);
    safetyCollar.position.set(0, tapY + 0.048, tapZ);
    grp.add(safetyCollar);
    const tapStem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.22, 14), faucetMat);
    tapStem.position.set(0, tapY + 0.16, tapZ);
    grp.add(tapStem);
    // Side mixer lever
    addBox(grp, 0.055, 0.010, 0.010, 0.032, tapY + 0.075, tapZ, faucetMat);
    // Curved gooseneck spout reaching forward over sink basin
    addBox(grp, 0.018, 0.018, 0.14, 0, tapY + 0.265, tapZ - 0.065, faucetMat);
    addBox(grp, 0.016, 0.035, 0.016, 0, tapY + 0.245, tapZ - 0.130, faucetMat);
  } else if (idLower.includes('kallax') || idLower.includes('bookshelf')) {
    const outerT = 0.04;
    const innerT = 0.022;
    const cols = 4;
    const rows = 4;
    const innerW = w - 2 * outerT;
    const innerH = h - 2 * outerT;
    const cellW = (innerW - (cols - 1) * innerT) / cols;
    const cellH = (innerH - (rows - 1) * innerT) / rows;

    // Outer frame (no back panel)
    addBox(grp, w, outerT, d, 0, outerT / 2, 0, mainMat);
    addBox(grp, w, outerT, d, 0, h - outerT / 2, 0, mainMat);
    addBox(grp, outerT, innerH, d, -w / 2 + outerT / 2, h / 2, 0, mainMat);
    addBox(grp, outerT, innerH, d, w / 2 - outerT / 2, h / 2, 0, mainMat);

    // Inner grid dividers
    for (let c = 1; c < cols; c++) {
      const cx = -innerW / 2 + c * cellW + (c - 0.5) * innerT;
      addBox(grp, innerT, innerH, d - 0.004, cx, h / 2, 0, mainMat);
    }
    for (let r = 1; r < rows; r++) {
      const ry = outerT + r * cellH + (r - 0.5) * innerT;
      addBox(grp, innerW, innerT, d - 0.004, 0, ry, 0, mainMat);
    }

    const cubbyCenter = (col, row) => ({
      x: -innerW / 2 + (col + 0.5) * cellW + col * innerT,
      y: outerT + row * (cellH + innerT),
    });

    // Small decorative book stacks in 5 cubbies
    const bookColors = [0x3b4d63, 0x8c4a3e, 0x566b52, 0xd4c8b4, 0x2c3038];
    const bookMats = bookColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }));
    [
      [0, 1],
      [2, 2],
      [1, 3],
      [3, 0],
      [0, 2],
    ].forEach(([col, row], idx) => {
      const { x, y } = cubbyCenter(col, row);
      const bCount = 3 + (idx % 2);
      for (let b = 0; b < bCount; b++) {
        const bw = 0.026;
        const bh = Math.min(cellH * 0.72, 0.19 + (b % 3) * 0.025);
        const bx = x - cellW * 0.25 + b * (bw + 0.005);
        addBox(grp, bw, bh, d * 0.62, bx, y + bh / 2, 0, bookMats[(idx + b) % bookMats.length]);
      }
    });

    // Small ceramic pot + green foliage ball in 1 upper cubby
    const potCell = cubbyCenter(2, 3);
    const potMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.65 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.75 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.09, 14), potMat);
    pot.position.set(potCell.x, potCell.y + 0.045, 0);
    grp.add(pot);
    const foliage = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), leafMat);
    foliage.position.set(potCell.x, potCell.y + 0.13, 0);
    grp.add(foliage);
  } else if (idLower.includes('slatwall') || idLower.includes('lattenwand')) {
    const railH = 0.04;
    const slatW = 0.045;
    const slatD = Math.min(d, 0.095);
    const step = 0.10;
    const slatH = Math.max(0.1, h - 2 * railH);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.5, metalness: 0.35 });

    // Matte-black slim top/bottom rails
    addBox(grp, w, railH, slatD + 0.01, 0, railH / 2, 0, railMat);
    addBox(grp, w, railH, slatD + 0.01, 0, h - railH / 2, 0, railMat);

    // Vertical warm-oak slats spaced every 0.10 m across w
    const count = Math.max(2, Math.floor((w - slatW) / step) + 1);
    const span = (count - 1) * step;
    for (let i = 0; i < count; i++) {
      const sx = -span / 2 + i * step;
      addBox(grp, slatW, slatH, slatD, sx, railH + slatH / 2, 0, mainMat);
    }
  } else if (idLower.includes('plant-sideboard') || idLower.includes('sideboard-plants')) {
    const legH = 0.14;
    const cabTop = 0.82;
    const cabH = cabTop - legH;
    const legMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.45, metalness: 0.4 });
    const potMat = new THREE.MeshStandardMaterial({ color: 0xe3ddd2, roughness: 0.65 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a6b3b, roughness: 0.78 });
    const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x4e8548, roughness: 0.75 });

    // 4 slender black metal legs (0..0.14 m)
    [
      [-w / 2 + 0.05, -d / 2 + 0.05],
      [w / 2 - 0.05, -d / 2 + 0.05],
      [-w / 2 + 0.05, d / 2 - 0.05],
      [w / 2 - 0.05, d / 2 - 0.05],
    ].forEach(([lx, lz]) => addBox(grp, 0.028, legH, 0.028, lx, legH / 2, lz, legMat));

    // Oak cabinet carcass (0.14..0.82 m)
    addBox(grp, w, cabH, d, 0, legH + cabH / 2, 0, mainMat);

    // 3 front doors/drawers + dark seam lines and slim black handles on both +Z and -Z
    const doorW = w / 3;
    for (const side of [1, -1]) {
      const zFace = side * (d / 2 + 0.004);
      const zHandle = side * (d / 2 + 0.014);
      for (let i = 1; i < 3; i++) {
        addBox(grp, 0.008, cabH - 0.02, 0.006, -w / 2 + i * doorW, legH + cabH / 2, zFace, darkMat);
      }
      for (let i = 0; i < 3; i++) {
        const hx = -w / 2 + (i + 0.5) * doorW + (i === 0 ? 0.12 : -0.12);
        addBox(grp, 0.014, 0.14, 0.014, hx, legH + cabH * 0.58, zHandle, legMat);
      }
    }

    // 3 ceramic pots at x = -w*0.32, 0, +w*0.32 holding lush multi-sphere green plant foliage (0.82..h)
    const plantH = Math.max(0.25, h - cabTop);
    [-w * 0.32, 0, w * 0.32].forEach((px, idx) => {
      const potH = Math.min(0.22, plantH * 0.34);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, potH, 16), potMat);
      pot.position.set(px, cabTop + potH / 2, 0);
      grp.add(pot);

      const baseLeafY = cabTop + potH;
      const rMain = Math.min(0.16, (plantH - potH) * 0.42);
      const spheres = [
        [0, rMain * 0.85, 0, rMain, leafMat],
        [-rMain * 0.6, rMain * 0.55, rMain * 0.3, rMain * 0.72, leafLightMat],
        [rMain * 0.62, rMain * 0.65, -rMain * 0.25, rMain * 0.7, leafMat],
        [0, rMain * 1.45, idx === 1 ? 0.02 : -0.02, rMain * 0.68, leafLightMat],
      ];
      spheres.forEach(([ox, oy, oz, rad, mat]) => {
        const sp = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 10), mat);
        sp.position.set(px + ox, baseLeafY + oy, oz);
        grp.add(sp);
      });
    });
  } else if (idLower.includes('mosslanda') || idLower.includes('picture-ledge')) {
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xc8a477, roughness: 0.72, metalness: 0.03 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xc29b6c, roughness: 0.7, metalness: 0.03 });
    const matteMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.9, metalness: 0.0 });
    // Slim oak ledge
    addBox(grp, w, 0.06, d, 0, 0.03, 0, oakMat);
    // 3 framed art prints leaning on the ledge (y = 0.06..0.60, widths ~0.36-0.44m)
    const artSpecs = [
      { x: -w * 0.30, aw: 0.38, ah: 0.48, c1: '#d4b499', c2: '#b35c44', c3: '#26384d' },
      { x: 0, aw: 0.44, ah: 0.54, c1: '#e6d8c5', c2: '#c98a3b', c3: '#8c5a3c' },
      { x: w * 0.31, aw: 0.36, ah: 0.44, c1: '#cbb49d', c2: '#9a533b', c3: '#d4a238' },
    ];
    for (const spec of artSpecs) {
      const fGroup = new THREE.Group();
      const fw = spec.aw;
      const fh = spec.ah;
      const fd = 0.022;
      addBox(fGroup, fw, fh, fd, 0, fh / 2, 0, frameMat);
      addBox(fGroup, fw - 0.03, fh - 0.03, 0.004, 0, fh / 2, fd / 2 + 0.001, matteMat);
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = spec.c1;
      ctx.fillRect(0, 0, 128, 160);
      ctx.fillStyle = spec.c2;
      ctx.beginPath();
      ctx.arc(64, 70, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spec.c3;
      ctx.fillRect(24, 108, 80, 24);
      const tex = new THREE.CanvasTexture(canvas);
      const artMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.0 });
      addBox(fGroup, fw - 0.08, fh - 0.08, 0.003, 0, fh / 2, fd / 2 + 0.004, artMat);
      fGroup.position.set(spec.x, 0.06, 0.005);
      fGroup.rotation.x = -0.06;
      grp.add(fGroup);
    }
  } else if (idLower.includes('acoustic-panel')) {
    const feltMat = new THREE.MeshStandardMaterial({ color: 0x26282b, roughness: 0.95, metalness: 0.0 });
    const slatMat = new THREE.MeshStandardMaterial({ color: 0xb88b5a, roughness: 0.72, metalness: 0.04 });
    // Dark charcoal felt backing
    addBox(grp, w, h, 0.012, 0, h / 2, -0.006, feltMat);
    // Vertical warm-oak slats spaced every 0.048 m
    const slatW = 0.028;
    const step = 0.048;
    const count = Math.floor(w / step);
    const startX = -((count - 1) * step) / 2;
    for (let i = 0; i < count; i++) {
      addBox(grp, slatW, h, 0.014, startX + i * step, h / 2, 0.007, slatMat);
    }
  } else if (idLower.includes('wall-shelf')) {
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xc5a47e, roughness: 0.72, metalness: 0.03 });
    addBox(grp, w, 0.04, d, 0, 0.02, 0, oakMat);
    // 2 warm ceramic vases
    const vaseMat1 = new THREE.MeshStandardMaterial({ color: 0xd8cab8, roughness: 0.8, metalness: 0.02 });
    const vaseMat2 = new THREE.MeshStandardMaterial({ color: 0xa66b4c, roughness: 0.75, metalness: 0.02 });
    const vase1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 16), vaseMat1);
    vase1.position.set(-w * 0.25, 0.12, 0);
    vase1.castShadow = true;
    grp.add(vase1);
    const vase2 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.11, 16), vaseMat2);
    vase2.position.set(-w * 0.12, 0.095, 0.02);
    vase2.castShadow = true;
    grp.add(vase2);
    // Small trailing green plant
    const potMat = new THREE.MeshStandardMaterial({ color: 0xc8b9a6, roughness: 0.85, metalness: 0.0 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4f7348, roughness: 0.8, metalness: 0.0 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.10, 14), potMat);
    pot.position.set(w * 0.28, 0.09, 0);
    pot.castShadow = true;
    grp.add(pot);
    const leafOffsets = [
      [0, 0.16, 0, 0.05],
      [0.04, 0.14, 0.03, 0.04],
      [-0.03, 0.13, 0.04, 0.035],
      [0.02, 0.08, 0.07, 0.03],
    ];
    for (const [lx, ly, lz, lr] of leafOffsets) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(lr, 10, 8), leafMat);
      leaf.position.set(w * 0.28 + lx, ly, lz);
      grp.add(leaf);
    }
  } else if (idLower.includes('pendant-lamp') || idLower.includes('pendant-island')) {
    const cordMat = new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.5, metalness: 0.2 });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xf2e6d5,
      emissive: 0xffd28a,
      emissiveIntensity: 0.55,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffd28a,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 16), cordMat);
    mount.position.set(0, h - 0.0125, 0);
    grp.add(mount);
    const cordLen = Math.max(0.1, h - 0.22);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, cordLen, 8), cordMat);
    cord.position.set(0, 0.22 + cordLen / 2, 0);
    grp.add(cord);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 24, 1, true), shadeMat);
    shade.position.set(0, 0.11, 0);
    shade.castShadow = true;
    grp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), bulbMat);
    bulb.position.set(0, 0.11, 0);
    grp.add(bulb);
  } else if (idLower.includes('table-lamp') || idLower.includes('kallax-lamp') || idLower.includes('bedside-lamp')) {
    const baseMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.78, metalness: 0.04 });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xf2e6d5,
      emissive: 0xffd28a,
      emissiveIntensity: 0.6,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.16, 16), baseMat);
    base.position.set(0, 0.08, 0);
    base.castShadow = true;
    grp.add(base);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.16, 20), shadeMat);
    shade.position.set(0, 0.24, 0);
    shade.castShadow = true;
    grp.add(shade);
  } else if (idLower.includes('mirror') || idLower.includes('spiegel')) {
    const border = 0.032;
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xdce4ec, roughness: 0.06, metalness: 0.92 });
    // Slim outer frame around perimeter
    addBox(grp, w, border, d, 0, border / 2, 0, mainMat);
    addBox(grp, w, border, d, 0, h - border / 2, 0, mainMat);
    addBox(grp, border, h - 2 * border, d, -w / 2 + border / 2, h / 2, 0, mainMat);
    addBox(grp, border, h - 2 * border, d, w / 2 - border / 2, h / 2, 0, mainMat);
    // Reflective mirror glass inner pane slightly recessed inside the frame
    addBox(grp, w - 2 * border, h - 2 * border, Math.max(0.006, d * 0.45), 0, h / 2, 0, mirrorMat);
  } else {
    addBox(grp, w, h, d, 0, h / 2, 0, mainMat);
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

  function registerShoppingMesh(shoppingId, obj) {
    if (!shoppingId || !obj) return;
    if (!shoppingItemMeshes.has(shoppingId)) {
      shoppingItemMeshes.set(shoppingId, []);
    }
    shoppingItemMeshes.get(shoppingId).push(obj);
  }

  // 1. Render Flooring
  if (sceneData?.flooring) {
    const floorCfg = sceneData.flooring;
    const floorRooms = Array.isArray(floorCfg.rooms)
      ? floorCfg.rooms
      : ['01 woonkamer', '02 slaapkamer', '03 slaapkamer', '04 hal'];
    const floorShop = shoppingMap.get(floorCfg.shopping_item_id) || null;
    const tex = makeWoodTexture(floorCfg.color_hex || floorShop?.color_hex || '#c8a97e');
    const floorMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.6,
      metalness: 0.04,
    });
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

  // 1b. Render Wall Paint / Wallpaper (behang)
  if (Array.isArray(sceneData?.wall_paint)) {
    if (!layerGroups.wall_paint) {
      layerGroups.wall_paint = new THREE.Group();
      layerGroups.wall_paint.name = 'Layer_wall_paint';
      group.add(layerGroups.wall_paint);
    }
    const h = 2.64;
    for (const wp of sceneData.wall_paint) {
      const matOpts = {
        color: new THREE.Color(wp.color_hex || '#e5d9c8'),
        roughness: 0.92,
        metalness: 0.02,
      };
      if (wp.textured) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = 'rgba(130, 110, 88, 0.10)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 128; i += 4) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, 128);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(128, i);
          ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(8, 5);
        matOpts.map = tex;
      }
      const mat = new THREE.MeshStandardMaterial(matOpts);
      const len = wp.z_max - wp.z_min;
      const midZ = (wp.z_min + wp.z_max) / 2;
      let mesh = null;
      if (wp.wall === 'east') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.006, h, len), mat);
        mesh.position.set(8.921, h / 2, midZ);
      } else if (wp.wall === 'west') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.006, h, len), mat);
        mesh.position.set(5.518, h / 2, midZ);
      } else if (typeof wp.x === 'number') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.006, h, len), mat);
        mesh.position.set(wp.x, h / 2, midZ);
      }
      if (mesh) {
        mesh.receiveShadow = true;
        layerGroups.wall_paint.add(mesh);
      }
    }
  }

  // 2. Render Items
  for (const item of items) {
    const layerName = item.layer || 'furniture';
    if (!layerGroups[layerName]) {
      const lg = new THREE.Group();
      lg.name = `Layer_${layerName}`;
      layerGroups[layerName] = lg;
      group.add(lg);
    }
    const shop = (item.shopping_item_id && shoppingMap.get(item.shopping_item_id)) || {};
    const itemGrp = createProceduralItemGroup(item, shop);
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

  let highlightedId = null;

  function setEmissive(obj, hex) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.isMesh && child.material && child.material.emissive) {
        child.material.emissive.setHex(hex);
      }
    });
  }

  function highlightItem(id) {
    if (highlightedId && itemMeshes.has(highlightedId)) {
      setEmissive(itemMeshes.get(highlightedId), 0x000000);
    }
    highlightedId = id || null;
    if (highlightedId && itemMeshes.has(highlightedId)) {
      setEmissive(itemMeshes.get(highlightedId), 0x2a4a6e);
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
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        if (obj.material?.map) obj.material.map.dispose();
        obj.material?.dispose();
      }
    });
  }

  return {
    group,
    layerGroups,
    itemMeshes,
    setLayerVisible,
    setItemVisible,
    highlightItem,
    dispose,
  };
}
