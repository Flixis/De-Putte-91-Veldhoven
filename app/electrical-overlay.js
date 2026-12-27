import * as THREE from 'three';

/**
 * Sockets, switches, thermostats and light points from electrical.json.
 * The wall plates belong to the as-delivered flat and are always drawn;
 * the coloured markers, tooltip and legend are the toggleable "Elektra" layer.
 */

const TYPES = {
  socket: { color: '#2563eb', nl: 'Stopcontact', en: 'Socket' },
  power: { color: '#dc2626', nl: 'Vaste aansluiting', en: 'Fixed supply' },
  box: { color: '#d97706', nl: 'Inbouwdoos (functie controleren)', en: 'Wall box (check purpose)' },
  thermostat: { color: '#059669', nl: 'Thermostaat', en: 'Thermostat' },
  light: { color: '#db2777', nl: 'Lichtpunt plafond', en: 'Ceiling light point' },
  panel: { color: '#7c3aed', nl: 'Meterkast', en: 'Meter cupboard' },
};
const CONFIDENCE = {
  photo: { nl: 'Uit foto, ± 5 cm', en: 'From photo, ± 5 cm' },
  video: { nl: 'Schatting uit video, ± 20–30 cm: nameten', en: 'Estimated from video, ± 20–30 cm: measure on site' },
  builder: { nl: 'Volgens de verhuurder', en: 'According to the landlord' },
};
// Outward normal [x, z] and the plate rotation that points local +z along it
const FACING = {
  north: [0, -1, Math.PI],
  south: [0, 1, 0],
  east: [1, 0, Math.PI / 2],
  west: [-1, 0, -Math.PI / 2],
};
const MODULE_W = 0.071; // centre distance of Dutch wall boxes

function drawIcon(ctx, type) {
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  const line = (...p) => {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.stroke();
  };
  const disc = (x, y, r, fill) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) ctx.fill();
    else ctx.stroke();
  };
  if (type === 'socket') {
    disc(64, 64, 29);
    disc(53, 64, 6, true);
    disc(75, 64, 6, true);
  } else if (type === 'power') {
    line(70, 32, 50, 66, 76, 66, 58, 96);
  } else if (type === 'box') {
    ctx.strokeRect(38, 38, 52, 52);
    disc(64, 64, 7, true);
  } else if (type === 'thermostat') {
    line(64, 34, 64, 74);
    disc(64, 84, 11, true);
  } else if (type === 'light') {
    disc(64, 57, 21);
    line(54, 91, 74, 91);
  } else {
    ctx.strokeRect(40, 32, 48, 64);
    line(52, 50, 76, 50);
    line(52, 68, 76, 68);
  }
}

function makeMarkerTexture(type) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fillStyle = TYPES[type].color;
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 6;
  ctx.stroke();
  drawIcon(ctx, type);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPlate(point, mats) {
  const plate = new THREE.Group();
  const add = (geo, mat, x, y, z) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    plate.add(mesh);
    return mesh;
  };
  const n = point.count || 1;
  add(new THREE.BoxGeometry(MODULE_W * n + 0.01, 0.081, 0.012), mats.plate, 0, 0, 0.006);
  if (point.type === 'thermostat') {
    add(new THREE.BoxGeometry(0.05, 0.026, 0.002), mats.dark, 0, 0.012, 0.013);
    return plate;
  }
  for (let i = 0; i < n; i += 1) {
    const x = (i - (n - 1) / 2) * MODULE_W;
    const well = add(new THREE.CylinderGeometry(0.021, 0.021, 0.002, 20), mats.well, x, 0, 0.013);
    well.rotation.x = Math.PI / 2;
    if (point.type === 'socket' || point.type === 'power') {
      [-0.0095, 0.0095].forEach((dx) => {
        const pin = add(new THREE.CylinderGeometry(0.003, 0.003, 0.002, 8), mats.dark, x + dx, 0, 0.0145);
        pin.rotation.x = Math.PI / 2;
      });
    }
  }
  return plate;
}

export function createElectricalOverlay(data, { scene, ceilingGroup }) {
  const points = Array.isArray(data?.points) ? data.points.filter((p) => TYPES[p.type] && p.position_m) : [];
  const plates = new THREE.Group();
  plates.name = 'ElectricalPlates';
  const markers = new THREE.Group();
  markers.name = 'ElectricalMarkers';
  markers.visible = false;
  scene.add(plates, markers);

  const mats = {
    plate: new THREE.MeshStandardMaterial({ color: 0xf7f7f4, roughness: 0.4 }),
    well: new THREE.MeshStandardMaterial({ color: 0xd9dad7, roughness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.5 }),
  };
  const markerMats = {};

  points.forEach((point) => {
    const { x, y, z } = point.position_m;
    const facing = FACING[point.facing];
    if (!facing) {
      const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20), mats.plate);
      rose.position.set(x, y - 0.01, z);
      ceilingGroup.add(rose);
    } else if (point.type !== 'panel') {
      const plate = buildPlate(point, mats);
      plate.position.set(x, y, z);
      plate.rotation.y = facing[2];
      plates.add(plate);
    }

    markerMats[point.type] ??= new THREE.SpriteMaterial({
      map: makeMarkerTexture(point.type),
      transparent: true,
      depthTest: false,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(markerMats[point.type]);
    const [nx, nz] = facing || [0, 0];
    sprite.position.set(x + nx * 0.12, facing ? y : y - 0.14, z + nz * 0.12);
    sprite.renderOrder = 30;
    sprite.userData.point = point;
    markers.add(sprite);
  });

  const tooltip = document.createElement('div');
  tooltip.className = 'electrical-tip';
  tooltip.setAttribute('role', 'status');
  document.body.appendChild(tooltip);

  const legend = document.createElement('section');
  legend.className = 'hud-panel electrical-legend is-hidden';

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let lang = 'nl';

  function renderLegend() {
    const en = lang === 'en';
    legend.setAttribute('aria-label', en ? 'Electrical legend' : 'Legenda elektra');
    const line = (tag, text, cls = '') => {
      const el = document.createElement(tag);
      el.textContent = text;
      if (cls) el.className = cls;
      return el;
    };
    const types = document.createElement('ul');
    Object.entries(TYPES).forEach(([type, def]) => {
      const total = points.filter((p) => p.type === type).length;
      if (!total) return;
      const li = document.createElement('li');
      const dot = document.createElement('span');
      dot.className = 'electrical-dot';
      dot.style.background = def.color;
      li.append(dot, `${def[lang]} (${total})`);
      types.append(li);
    });
    const missing = document.createElement('ul');
    missing.className = 'electrical-missing';
    (data?.not_located || []).forEach((m) => missing.append(line('li', m[lang])));
    legend.replaceChildren(
      line('h2', en ? 'Electrical' : 'Elektra', 'hud-section-title'),
      types,
      line('p', en ? 'Not on the plans or footage, measure on site:' : 'Niet op tekening of beeld, zelf nameten:'),
      missing
    );
  }

  function hideTip() {
    tooltip.classList.remove('is-visible');
  }

  /** Shows the tooltip for markers under the pointer. Returns true when there is one. */
  function handlePointer(e, camera, enabled = true) {
    if (!enabled || !markers.visible) {
      hideTip();
      return false;
    }
    const rect = e.target.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(markers.children, false).slice(0, 4);
    if (hits.length === 0) {
      hideTip();
      return false;
    }
    // In plan view several points share one spot, so list them all
    tooltip.replaceChildren(
      ...hits.map(({ object }) => {
        const p = object.userData.point;
        const row = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = p[`label_${lang}`];
        const height =
          p.facing === 'down' ? '' : `${lang === 'en' ? 'Height' : 'Hoogte'} ${Math.round(p.position_m.y * 100)} cm · `;
        const info = document.createElement('span');
        info.textContent = height + CONFIDENCE[p.confidence][lang];
        row.append(title, info);
        if (p[`note_${lang}`]) {
          const note = document.createElement('span');
          note.textContent = p[`note_${lang}`];
          row.append(note);
        }
        return row;
      })
    );
    tooltip.classList.add('is-visible');
    const left = Math.max(8, Math.min(e.clientX + 14, window.innerWidth - tooltip.offsetWidth - 8));
    const top = Math.max(8, Math.min(e.clientY + 14, window.innerHeight - tooltip.offsetHeight - 8));
    tooltip.style.transform = `translate(${left}px, ${top}px)`;
    return true;
  }

  /** Per-frame: keep markers readable from afar without overlapping up close. */
  function update(camera) {
    if (!markers.visible) return;
    markers.children.forEach((sprite) => {
      const size = camera.isOrthographicCamera
        ? 0.28
        : THREE.MathUtils.clamp(camera.position.distanceTo(sprite.position) * 0.024, 0.09, 0.32);
      sprite.scale.setScalar(size);
    });
  }

  return {
    handlePointer,
    hideTip,
    update,
    sync({ visible, cutaway, walkthrough, lang: nextLang }) {
      lang = nextLang === 'en' ? 'en' : 'nl';
      markers.visible = visible;
      // Plates would float above lowered walls
      plates.visible = visible || !cutaway;
      Object.values(markerMats).forEach((m) => {
        m.depthTest = walkthrough;
      });
      if (!legend.isConnected) document.getElementById('ui-root')?.appendChild(legend);
      legend.classList.toggle('is-hidden', !visible);
      if (visible) renderLegend();
      else hideTip();
    },
  };
}
