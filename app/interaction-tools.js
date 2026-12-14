import * as THREE from 'three';

function round2(val) {
  return Math.round(Number(val) * 100) / 100;
}

function getRectBounds(rect) {
  return {
    xMin: rect.x_min ?? rect.xMin ?? 0,
    xMax: rect.x_max ?? rect.xMax ?? 0,
    zMin: rect.z_min ?? rect.zMin ?? 0,
    zMax: rect.z_max ?? rect.zMax ?? 0,
  };
}

/**
 * Finds the room containing (x, z), its 1m Battleship grid cell (A1-I8),
 * and distances in meters to the room's West, East, North, and South walls.
 */
export function findRoomAndWallDistances(x, z, baseData) {
  const rx = round2(x);
  const rz = round2(z);

  let cell = '—';
  const colIdx = Math.floor(rx);
  const rowIdx = Math.floor(rz);
  if (colIdx >= 0 && colIdx <= 8 && rowIdx >= 0 && rowIdx <= 7) {
    const colLetter = String.fromCharCode(65 + colIdx); // A..I
    cell = `${colLetter}${rowIdx + 1}`;
  }

  const rooms = Array.isArray(baseData?.rooms) ? baseData.rooms : [];
  let matchedRoom = null;
  let matchedRect = null;

  for (const room of rooms) {
    const rects = Array.isArray(room.bounds) ? room.bounds : [];
    for (const rawRect of rects) {
      const b = getRectBounds(rawRect);
      if (rx >= b.xMin - 0.01 && rx <= b.xMax + 0.01 && rz >= b.zMin - 0.01 && rz <= b.zMax + 0.01) {
        matchedRoom = room;
        matchedRect = b;
        break;
      }
    }
    if (matchedRoom) break;
  }

  if (!matchedRoom) {
    return {
      room: 'Buiten',
      cell,
      walls: null,
    };
  }

  return {
    room: matchedRoom.label || matchedRoom.id,
    cell,
    walls: {
      west: round2(Math.max(0, rx - matchedRect.xMin)),
      east: round2(Math.max(0, matchedRect.xMax - rx)),
      north: round2(Math.max(0, rz - matchedRect.zMin)),
      south: round2(Math.max(0, matchedRect.zMax - rz)),
    },
  };
}

/**
 * Formats a pin object into a concise Dutch clipboard string for chat.
 */
export function formatPinText(pin) {
  const xStr = Number(pin.x).toFixed(2);
  const zStr = Number(pin.z).toFixed(2);
  const cellPart = pin.cell && pin.cell !== '—' ? ` (vak ${pin.cell})` : '';
  const wallsPart = pin.walls
    ? ` | West: ${pin.walls.west.toFixed(2)} m, Oost: ${pin.walls.east.toFixed(2)} m, Noord: ${pin.walls.north.toFixed(2)} m, Zuid: ${pin.walls.south.toFixed(2)} m`
    : '';
  return `${pin.label} | ${pin.room}${cellPart} | x: ${xStr} m, z: ${zStr} m${wallsPart}`;
}

function makeBadgeSprite(text, { bg = 'rgba(15, 23, 42, 0.86)', fg = '#f8fafc', border = '#38bdf8', fontSize = 36, width = 256, height = 96, scale = 0.7 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(6, 6, width - 12, height - 12, 16);
  ctx.fill();

  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  ctx.fillStyle = fg;
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale * (height / width), 1);
  sprite.renderOrder = 25;
  return { sprite, tex, mat };
}

/** Soft amber circle (filled disc + ring) used as the hover halo behind a pin badge. */
function makeHaloTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const r = size / 2 - 8;

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#f59e0b';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the 0.5m / 1.0m Battleship floor grid (A-I, 1-8) and N/O/Z/W compass badges.
 */
export function buildGridAndCompassOverlay() {
  const group = new THREE.Group();
  group.name = 'GridCompassOverlay';

  const disposables = [];
  const y = 0.015;

  // Minor 0.5m grid
  const minorPts = [];
  for (let x = 0; x <= 9.001; x += 0.5) {
    if (Math.abs(x - Math.round(x)) < 0.01) continue;
    minorPts.push(new THREE.Vector3(x, y, 0), new THREE.Vector3(x, y, 8));
  }
  for (let z = 0; z <= 8.001; z += 0.5) {
    if (Math.abs(z - Math.round(z)) < 0.01) continue;
    minorPts.push(new THREE.Vector3(0, y, z), new THREE.Vector3(9, y, z));
  }
  const minorGeo = new THREE.BufferGeometry().setFromPoints(minorPts);
  const minorMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16 });
  const minorLines = new THREE.LineSegments(minorGeo, minorMat);
  minorLines.renderOrder = 10;
  group.add(minorLines);
  disposables.push(minorGeo, minorMat);

  // Major 1.0m grid
  const majorPts = [];
  for (let x = 0; x <= 9; x += 1) {
    majorPts.push(new THREE.Vector3(x, y + 0.002, 0), new THREE.Vector3(x, y + 0.002, 8));
  }
  for (let z = 0; z <= 8; z += 1) {
    majorPts.push(new THREE.Vector3(0, y + 0.002, z), new THREE.Vector3(9, y + 0.002, z));
  }
  const majorGeo = new THREE.BufferGeometry().setFromPoints(majorPts);
  const majorMat = new THREE.LineBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.38 });
  const majorLines = new THREE.LineSegments(majorGeo, majorMat);
  majorLines.renderOrder = 11;
  group.add(majorLines);
  disposables.push(majorGeo, majorMat);

  // Column labels A-I along North & South edges
  for (let i = 0; i < 9; i++) {
    const letter = String.fromCharCode(65 + i);
    for (const zPos of [-0.35, 8.30]) {
      const { sprite, tex, mat } = makeBadgeSprite(letter, {
        width: 96,
        height: 96,
        fontSize: 44,
        scale: 0.42,
        border: 'rgba(56, 189, 248, 0.55)',
      });
      sprite.position.set(i + 0.5, 0.12, zPos);
      group.add(sprite);
      disposables.push(tex, mat);
    }
  }

  // Row labels 1-8 along West & East edges
  for (let j = 0; j < 8; j++) {
    const num = String(j + 1);
    for (const xPos of [-0.35, 9.30]) {
      const { sprite, tex, mat } = makeBadgeSprite(num, {
        width: 96,
        height: 96,
        fontSize: 44,
        scale: 0.42,
        border: 'rgba(56, 189, 248, 0.55)',
      });
      sprite.position.set(xPos, 0.12, j + 0.5);
      group.add(sprite);
      disposables.push(tex, mat);
    }
  }

  // Cardinal Compass Badges
  const cardinals = [
    { text: 'N · Noord (Balkon)', pos: [4.46, 0.25, -1.85], fg: '#38bdf8', width: 420, scale: 1.5 },
    { text: 'Z · Zuid (Keuken)', pos: [4.46, 0.25, 8.75], fg: '#f8fafc', width: 400, scale: 1.45 },
    { text: 'W · West', pos: [-0.95, 0.25, 3.97], fg: '#f8fafc', width: 240, scale: 0.95 },
    { text: 'O · Oost', pos: [9.95, 0.25, 3.97], fg: '#f8fafc', width: 240, scale: 0.95 },
  ];
  for (const c of cardinals) {
    const { sprite, tex, mat } = makeBadgeSprite(c.text, {
      width: c.width,
      height: 88,
      fontSize: 34,
      fg: c.fg,
      scale: c.scale,
      border: c.fg === '#38bdf8' ? '#38bdf8' : 'rgba(255,255,255,0.28)',
    });
    sprite.position.set(...c.pos);
    group.add(sprite);
    disposables.push(tex, mat);
  }

  return {
    group,
    setVisible(visible) {
      group.visible = Boolean(visible);
    },
    dispose() {
      disposables.forEach((d) => d.dispose?.());
    },
  };
}

/**
 * Manages numbered 3D pin markers (P1, P2, ...) on the apartment floor.
 */
export function createPinManager(scene) {
  const group = new THREE.Group();
  group.name = 'PinMarkers';
  scene.add(group);

  const pins = [];
  const disposables = [];
  const markerById = new Map();
  const haloTex = makeHaloTexture();
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const projected = new THREE.Vector3();
  let hoveredId = null;

  const bubble = document.createElement('div');
  bubble.className = 'pin-bubble';
  bubble.setAttribute('aria-hidden', 'true');
  const bubbleTitle = document.createElement('div');
  bubbleTitle.className = 'pin-bubble-title';
  const bubbleSub = document.createElement('div');
  bubbleSub.className = 'pin-bubble-sub';
  bubble.append(bubbleTitle, bubbleSub);
  document.body.appendChild(bubble);

  function setHover(id) {
    if (id === hoveredId) return;
    hoveredId = id;
    const pin = id ? pins.find((p) => p.id === id) : null;
    if (!pin) {
      bubble.classList.remove('is-visible');
      return;
    }
    const cellPart = pin.cell && pin.cell !== '—' ? ` · vak ${pin.cell}` : '';
    bubbleTitle.textContent = `${pin.label} · ${pin.room}${cellPart}`;
    bubbleSub.textContent = `x ${Number(pin.x).toFixed(2)} m · z ${Number(pin.z).toFixed(2)} m`;
    bubble.classList.add('is-visible');
  }

  function addPin(x, z, baseData) {
    const rx = round2(x);
    const rz = round2(z);
    const idx = pins.length + 1;
    const label = `P${idx}`;
    const info = findRoomAndWallDistances(rx, rz, baseData);

    const pinObj = {
      id: `pin-${idx}`,
      label,
      x: rx,
      z: rz,
      room: info.room,
      cell: info.cell,
      walls: info.walls,
      text: '',
    };
    pinObj.text = formatPinText(pinObj);
    pins.push(pinObj);

    const marker = new THREE.Group();
    marker.position.set(rx, 0, rz);

    const ringGeo = new THREE.RingGeometry(0.08, 0.14, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.022;
    marker.add(ring);

    const stemGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.55, 10);
    const stemMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.275;
    marker.add(stem);

    const tipGeo = new THREE.SphereGeometry(0.045, 14, 14);
    const tipMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.y = 0.56;
    marker.add(tip);

    const { sprite, tex, mat } = makeBadgeSprite(label, {
      width: 112,
      height: 84,
      fontSize: 42,
      fg: '#fef3c7',
      border: '#f59e0b',
      scale: 0.42,
    });
    sprite.position.y = 0.78;
    marker.add(sprite);

    // Hover halo: an amber circle that fades/grows in behind the badge on hover
    const haloMat = new THREE.SpriteMaterial({ map: haloTex, depthTest: false, transparent: true, opacity: 0 });
    const halo = new THREE.Sprite(haloMat);
    halo.position.y = 0.78;
    halo.scale.set(0.36, 0.36, 1);
    halo.renderOrder = 24;
    marker.add(halo);

    // Invisible sphere that catches the pointer over the badge
    const hitGeo = new THREE.SphereGeometry(0.24, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.y = 0.78;
    hit.userData.pinId = pinObj.id;
    marker.add(hit);

    marker.userData = {
      pinId: pinObj.id,
      badge: sprite,
      badgeBase: { x: sprite.scale.x, y: sprite.scale.y },
      halo,
      hover: 0,
    };
    markerById.set(pinObj.id, marker);

    group.add(marker);
    disposables.push(ringGeo, ringMat, stemGeo, stemMat, tipGeo, tipMat, tex, mat, haloMat, hitGeo, hitMat);

    return pinObj;
  }

  function clearPins() {
    setHover(null);
    pins.length = 0;
    markerById.clear();
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    disposables.forEach((d) => d.dispose?.());
    disposables.length = 0;
  }

  /**
   * Call from the canvas pointermove handler. `enabled` is false while dragging or walking.
   */
  function handlePointer(e, camera, enabled) {
    if (!enabled || !camera || group.children.length === 0) {
      setHover(null);
      return;
    }
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(group.children, true).find((h) => h.object.userData?.pinId);
    setHover(hit ? hit.object.userData.pinId : null);
  }

  /** Animates the hover circle/badge and keeps the bubble next to the hovered pin. */
  function update(dt, camera) {
    const k = Math.min(1, dt * 14);
    for (const marker of group.children) {
      const d = marker.userData;
      if (!d?.badge) continue;
      const target = d.pinId === hoveredId ? 1 : 0;
      d.hover += (target - d.hover) * k;
      if (Math.abs(target - d.hover) < 0.001) d.hover = target;
      const s = 1 + 0.22 * d.hover;
      d.badge.scale.set(d.badgeBase.x * s, d.badgeBase.y * s, 1);
      d.halo.material.opacity = d.hover;
      const haloSize = 0.36 + 0.16 * d.hover;
      d.halo.scale.set(haloSize, haloSize, 1);
    }

    if (hoveredId && camera) {
      const marker = markerById.get(hoveredId);
      if (marker) {
        marker.userData.halo.getWorldPosition(projected);
        projected.project(camera);
        const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
        bubble.style.transform = `translate(${Math.round(x + 22)}px, ${Math.round(y - 16)}px)`;
      }
    }
  }

  return {
    group,
    addPin,
    getPins() {
      return [...pins];
    },
    clearPins,
    handlePointer,
    update,
    dispose() {
      clearPins();
      haloTex.dispose();
      bubble.remove();
      scene.remove(group);
    },
  };
}
