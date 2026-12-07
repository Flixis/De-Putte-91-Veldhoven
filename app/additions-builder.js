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
    addBox(grp, w, h, d, 0, h / 2, 0, mainMat);
    addBox(grp, w * 0.96, 0.012, 0.015, 0, h * 0.38, d / 2 + 0.005, darkMat); // freezer seam
    addBox(grp, 0.018, 0.28, 0.022, -w * 0.4, h * 0.62, d / 2 + 0.015, metalMat); // upper handle
    addBox(grp, 0.018, 0.20, 0.022, -w * 0.4, h * 0.22, d / 2 + 0.015, metalMat); // lower handle
  } else if (idLower.includes('dishwasher')) {
    addBox(grp, w, h, d, 0, h / 2, 0, mainMat);
    addBox(grp, w * 0.96, 0.09, 0.016, 0, h - 0.055, d / 2 + 0.004, darkMat); // control panel
    addBox(grp, 0.22, 0.018, 0.02, 0, h - 0.13, d / 2 + 0.012, metalMat);
  } else if (idLower.includes('cooktop')) {
    addBox(grp, w, h, d, 0, h / 2, 0, darkMat);
    const ringGeo = new THREE.RingGeometry(0.065, 0.082, 24);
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
  } else if (idLower.includes('sofa')) {
    addBox(grp, w, h * 0.42, d, 0, h * 0.21, 0, mainMat); // seat base
    addBox(grp, w, h * 0.58, d * 0.22, 0, h * 0.71, -d * 0.39, mainMat); // backrest
    addBox(grp, w * 0.10, h * 0.34, d, -w * 0.45, h * 0.55, 0, mainMat); // left arm
    addBox(grp, w * 0.10, h * 0.34, d, w * 0.45, h * 0.55, 0, mainMat); // right arm
  } else if (idLower.includes('bed')) {
    addBox(grp, w, h * 0.28, d, 0, h * 0.14, 0, mainMat); // frame
    addBox(grp, w * 0.94, h * 0.20, d * 0.92, 0, h * 0.38, d * 0.02, fabricLight); // mattress
    addBox(grp, w, h, 0.08, 0, h * 0.5, -d * 0.46, mainMat); // headboard
    addBox(grp, w * 0.36, 0.10, 0.38, -w * 0.22, h * 0.53, -d * 0.30, fabricLight); // pillow L
    addBox(grp, w * 0.36, 0.10, 0.38, w * 0.22, h * 0.53, -d * 0.30, fabricLight); // pillow R
  } else if (idLower.includes('wardrobe')) {
    addBox(grp, w, h, d, 0, h / 2, 0, mainMat);
    addBox(grp, 0.006, h * 0.98, 0.008, 0, h / 2, d / 2 + 0.002, darkMat); // center door seam
    addBox(grp, 0.015, 0.24, 0.018, -0.04, h * 0.48, d / 2 + 0.012, metalMat);
    addBox(grp, 0.015, 0.24, 0.018, 0.04, h * 0.48, d / 2 + 0.012, metalMat);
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
    addBox(grp, 0.006, bodyH * 0.96, 0.008, 0, plinthH + bodyH / 2, d / 2 + 0.002, darkMat);
    addBox(grp, 0.014, 0.22, 0.016, -0.04, plinthH + bodyH * 0.55, d / 2 + 0.01, metalMat);
  } else if (idLower.includes('microwave')) {
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x11161d, roughness: 0.15, metalness: 0.5 });
    addBox(grp, w, h, d, 0, h / 2, 0, darkMat);
    addBox(grp, w * 0.62, h * 0.72, 0.008, -w * 0.12, h * 0.5, d / 2 + 0.002, glassMat);
    addBox(grp, w * 0.18, h * 0.72, 0.008, w * 0.34, h * 0.5, d / 2 + 0.002, mainMat);
    addBox(grp, 0.014, h * 0.56, 0.018, w * 0.22, h * 0.5, d / 2 + 0.012, metalMat);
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

  // 1. Render Flooring
  if (sceneData?.flooring && Array.isArray(sceneData.flooring.rooms)) {
    const floorCfg = sceneData.flooring;
    const floorShop = shoppingMap.get(floorCfg.shopping_item_id) || null;
    const tex = makeWoodTexture(floorCfg.color_hex || '#c8a97e');
    const floorMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.6,
      metalness: 0.04,
    });
    const floorGroup = new THREE.Group();
    const baseRooms = Array.isArray(baseData?.rooms) ? baseData.rooms : [];

    for (const roomId of floorCfg.rooms) {
      const roomDef = baseRooms.find((r) => r.id === roomId);
      const rects = Array.isArray(roomDef?.bounds) ? roomDef.bounds : [];
      for (const rect of rects) {
        const rw = rect.xMax - rect.xMin;
        const rd = rect.zMax - rect.zMin;
        if (rw <= 0 || rd <= 0) continue;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.008, rd), floorMat);
        mesh.position.set((rect.xMin + rect.xMax) / 2, 0.004, (rect.zMin + rect.zMax) / 2);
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
    if (floorCfg.shopping_item_id) {
      itemMeshes.set(floorCfg.shopping_item_id, floorGroup);
    }
    itemMeshes.set('flooring', floorGroup);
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
    layerGroups[layerName].add(itemGrp);
    if (item.id) itemMeshes.set(item.id, itemGrp);
    if (item.shopping_item_id && !itemMeshes.has(item.shopping_item_id)) {
      itemMeshes.set(item.shopping_item_id, itemGrp);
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
    highlightItem,
    dispose,
  };
}
