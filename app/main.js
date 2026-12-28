import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const assetVersion = new URL(import.meta.url).search;
const SHOPPING_STORAGE_KEY = 'deputte91_shopping_list_v1';
const LAMP_STORAGE_KEY = 'deputte91_lamps';
const MIN_DIM = 0.05; // lowest dimmer position
const CUTAWAY_HEIGHT = 0.92; // walls in the "Muren verlagen" view

const ROOMS = [
  { id: '01 woonkamer', label: '01 woonkamer', center: [7.20, 1.20, 3.60], cam: [6.00, 2.20, 1.20] },
  { id: '02 slaapkamer', label: '02 slaapkamer', center: [1.25, 0.95, 1.90], cam: [2.45, 2.15, 3.85] },
  { id: '03 slaapkamer', label: '03 slaapkamer', center: [4.55, 0.90, 1.65], cam: [3.25, 2.30, 3.25] },
  { id: '04 hal', label: '04 hal', center: [3.65, 0.95, 7.40], cam: [3.15, 2.15, 5.10] },
  { id: '05 badk.', label: '05 badk.', center: [4.90, 1.05, 5.40], cam: [4.85, 2.25, 6.60] },
  { id: '06 toilet', label: '06 toilet', center: [2.05, 0.78, 5.20], cam: [2.46, 2.05, 5.92] },
  { id: '07 techniek', label: '07 techniek', center: [0.80, 1.00, 6.60], cam: [1.20, 2.10, 7.20] },
  { id: '08 berging', label: '08 berging', center: [1.05, 0.75, 7.55], cam: [1.85, 2.35, 6.28] },
];

async function fetchJSON(url, fallback = null) {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return fallback;
    return await res.json();
  } catch {
    return fallback;
  }
}

function deriveLayers(sceneData) {
  const layers = {};
  if (!sceneData) return layers;
  if (Array.isArray(sceneData.layers)) {
    sceneData.layers.forEach((l) => { layers[l] = true; });
  }
  if (sceneData.flooring) layers.flooring = true;
  if (Array.isArray(sceneData.items)) {
    sceneData.items.forEach((it) => {
      if (it.layer) layers[it.layer] = true;
    });
  }
  return layers;
}

async function init() {
  const [
    { buildApartment },
    { buildAdditions },
    { buildAdditions: buildCoeussssAdditions },
    { initUI },
    { buildGridAndCompassOverlay, createPinManager, findRoomAndWallDistances, formatPinText },
    { createShoppingHoverLayer },
    { createElectricalOverlay },
    { onTextureReady },
    { installLampShaders, createLampLight, dimmerFlux },
  ] = await Promise.all([
    import(`./apartment-builder.js${assetVersion}`),
    import(`./additions-builder.js${assetVersion}`),
    import(`./coeussss-additions-builder.js${assetVersion}`),
    import(`./ui.js${assetVersion}`),
    import(`./interaction-tools.js${assetVersion}`),
    import(`./shopping-hover.js${assetVersion}`),
    import(`./electrical-overlay.js${assetVersion}`),
    import('./materials.js'),
    import('./lamp-light.js'),
  ]);
  installLampShaders();

  const container = document.getElementById('canvas-container');
  const loadingOverlay = document.getElementById('loading-overlay');

  const [dimensions, baseData, manifest, shoppingDataInitial, electricalData, paintData] = await Promise.all([
    fetchJSON('./dimensions.json', {}),
    fetchJSON('./scenes/base.json', {}),
    fetchJSON('./scenes/manifest.json', {
      default_version: 'plan-v1',
      versions: [
        { id: 'base', name: 'Basis (Opgeleverd)', file: null, is_base: true },
        { id: 'plan-v1', name: 'Mijn Plan v1 (Ronde Eettafel)', file: './scenes/plan-v1.json' },
      ],
    }),
    fetchJSON('./shopping_list.json', { items: [] }),
    fetchJSON('./electrical.json', { points: [] }),
    fetchJSON('./scenes/paint-schemes.json', { schemes: [] }),
  ]);

  let shoppingData = shoppingDataInitial;
  if (location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    try {
      const savedShopping = localStorage.getItem(SHOPPING_STORAGE_KEY);
      if (savedShopping) {
        const parsed = JSON.parse(savedShopping);
        if (parsed && Array.isArray(parsed.items)) {
          // Keep the visitor's own changes, but add products that are new since they saved.
          const known = new Set(parsed.items.map((it) => it.id));
          parsed.items.push(...(shoppingDataInitial.items || []).filter((it) => !known.has(it.id)));
          shoppingData = parsed;
        }
      }
    } catch {}
  }
  const versionScenes = {};
  await Promise.all(
    (manifest.versions || []).map(async (v) => {
      if (v.file) {
        versionScenes[v.id] = await fetchJSON(v.file, { name: v.name, layers: [], items: [] });
      }
    })
  );

  // Sofa colour: swaps the product and colour of the corner sofa. Kept per browser, not saved in the plan.
  let sofaId = new URLSearchParams(window.location.search).get('sofa');
  try {
    sofaId = sofaId || localStorage.getItem('deputte91_sofa');
  } catch {}
  function applySofa(scene) {
    const sofa = (shoppingData?.items || []).find((it) => it.sofa_label && it.id === sofaId);
    const placed = scene?.items?.find((it) => it.id === 'plan-corner-couch');
    if (!sofa || !placed || placed.shopping_item_id === sofa.id) return false;
    placed.shopping_item_id = sofa.id;
    placed.color_hex = sofa.color_hex;
    return true;
  }
  Object.values(versionScenes).forEach(applySofa);

  // Renderer
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.matchMedia('(max-width: 768px), (max-height: 500px)').matches ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Colours on screen match the paint and product colours by day: everything below 76% brightness
  // passes unchanged, only the highlights are compressed. (ACES drew all colours too dark.)
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    /vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/,
    `vec3 CustomToneMapping( vec3 color ) {
      color *= toneMappingExposure;
      float peak = max( color.r, max( color.g, color.b ) );
      if ( peak < 0.76 ) return color;
      float d = 0.24;
      float newPeak = 1.0 - d * d / ( peak + d - 0.76 );
      color *= newPeak / peak;
      float g = 1.0 - 1.0 / ( 0.15 * ( peak - newPeak ) + 1.0 );
      return mix( color, vec3( newPeak ), g );
    }`
  );
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = 2.0;
  container.appendChild(renderer.domElement);

  // Scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef1f5);

  // Cameras
  const aspect = window.innerWidth / window.innerHeight;
  const perspCam = new THREE.PerspectiveCamera(50, aspect, 0.05, 100);
  perspCam.position.set(12.5, 9.5, 12.0);

  const orthoSize = 6.5;
  const orthoCam = new THREE.OrthographicCamera(
    -orthoSize * aspect, orthoSize * aspect, orthoSize, -orthoSize, 0.1, 100
  );
  orthoCam.position.set(4.46, 18.0, 3.97);
  orthoCam.lookAt(4.46, 0, 3.97);

  let activeCam = perspCam;

  // Controls
  const controls = new OrbitControls(perspCam, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(4.46, 1.0, 3.97);
  controls.maxPolarAngle = Math.PI * 0.495;

  // Framing. A phone held upright is much narrower than the default views assume, so
  // widen the lens indoors, zoom the plan out and pick an overview that fits the width.
  const compactScreen = window.matchMedia('(max-width: 768px), (max-height: 500px)');
  const isNarrow = () => window.innerWidth / window.innerHeight < 1.2;
  let interiorView = false;
  let panelOpen = false;

  let interiorFov = 50;
  function updateLens() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const a = w / h;
    // Phones: slide the picture up so the bottom bar or an open panel does not cover it.
    let shift = 0;
    if (compactScreen.matches) shift = a < 1 ? (panelOpen ? h * 0.24 : 0) : 28;
    for (const cam of [perspCam, orthoCam]) {
      if (shift) cam.setViewOffset(w, h, 0, shift, w, h);
      else cam.clearViewOffset();
    }
    perspCam.aspect = a;
    perspCam.fov = interiorView && a < 1 ? 80 : interiorFov;
    perspCam.updateProjectionMatrix();
    const halfHeight = Math.max(orthoSize, 5.6 / a);
    orthoCam.left = -halfHeight * a;
    orthoCam.right = halfHeight * a;
    orthoCam.top = halfHeight;
    orthoCam.bottom = -halfHeight;
    orthoCam.updateProjectionMatrix();
  }

  /** Whole apartment in view; on narrow screens seen from the south, steeper and further away. */
  function frameOverview() {
    interiorView = false;
    updateLens();
    if (!isNarrow()) {
      perspCam.position.set(12.5, 9.5, 12.0);
      controls.target.set(4.46, 1.0, 3.97);
      controls.update();
      return;
    }
    controls.target.set(4.46, 0.8, 3.97);
    const azimuth = THREE.MathUtils.degToRad(18);
    const elevation = THREE.MathUtils.degToRad(54);
    const direction = new THREE.Vector3(
      Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)
    );
    const corner = new THREE.Vector3();
    for (let distance = 10; distance <= 45; distance += 0.5) {
      perspCam.position.copy(controls.target).addScaledVector(direction, distance);
      perspCam.lookAt(controls.target);
      perspCam.updateMatrixWorld();
      let fits = true;
      for (const x of [0, 8.925]) for (const y of [0, 2.64]) for (const z of [0, 7.95]) {
        corner.set(x, y, z).project(perspCam);
        if (Math.abs(corner.x) > 0.96 || Math.abs(corner.y) > 0.8) fits = false;
      }
      if (fits) break;
    }
    controls.update();
  }
  frameOverview();

  // Lighting
  const hemi = new THREE.HemisphereLight(0xffffff, 0xc9c3b8, 0.85);
  scene.add(hemi);

  const dirLight = new THREE.DirectionalLight(0xfff9ee, 1.35);
  dirLight.position.set(14, 18, -8);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 45;
  dirLight.shadow.camera.left = -10;
  dirLight.shadow.camera.right = 10;
  dirLight.shadow.camera.top = 10;
  dirLight.shadow.camera.bottom = -10;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  const fillLight = new THREE.DirectionalLight(0xdce8ff, 0.4);
  fillLight.position.set(-10, 8, 12);
  scene.add(fillLight);

  // Evening view: daylight off, lamps on and dimmable. `lighting` is what is on screen; it
  // glides to the chosen state. Only light values change, so nothing is rebuilt or recompiled.
  const daylight = { hemi: hemi.intensity, dir: dirLight.intensity, fill: fillLight.intensity, exposure: renderer.toneMappingExposure };
  const daySky = scene.background.clone();
  const nightSky = new THREE.Color(0x10131c);
  const lighting = { mix: 0, level: 1 };
  function applyLighting() {
    const { mix, level } = lighting;
    const lerp = THREE.MathUtils.lerp;
    hemi.intensity = lerp(daylight.hemi, 0.035, mix);
    dirLight.intensity = lerp(daylight.dir, 0.02, mix);
    fillLight.intensity = lerp(daylight.fill, 0.02, mix);
    scene.background.lerpColors(daySky, nightSky, mix);
    // Eyes adapt: a dimmed room looks darker, but less so than the light output drops.
    const adapted = Math.min(2.4, Math.pow(dimmerFlux(level), -0.3));
    renderer.toneMappingExposure = daylight.exposure * lerp(1, adapted, mix);
    dirLight.shadow.autoUpdate = mix < 1;
    additions?.setLighting?.(mix, level);
    lampLight.setLevel(mix, level);
  }
  /** One step towards the chosen lighting. Returns true while it still changes. */
  function stepLighting(dt) {
    // While the furniture loads it stays day: its lamps are what makes the evening.
    const target = { mix: state.evening && furnitureReady ? 1 : 0, level: state.dimLevel };
    if (lighting.mix === target.mix && lighting.level === target.level) return false;
    const step = reducedMotion.matches ? 1 : dt / 0.4;
    for (const k of ['mix', 'level']) {
      const gap = target[k] - lighting[k];
      lighting[k] = Math.abs(gap) <= step ? target[k] : lighting[k] + Math.sign(gap) * step;
    }
    applyLighting();
    // The sun shadow rests in the evening, so refresh it on the way back to day.
    if (lighting.mix < 1 && !state.evening) renderer.shadowMap.needsUpdate = true;
    return true;
  }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Build Apartment
  const apartment = buildApartment(dimensions);
  scene.add(apartment.group);

  let additions = null;
  const lampLight = createLampLight({
    scene,
    apartment,
    rooms: baseData.rooms || [],
    electricalPoints: electricalData.points || [],
    shadowLamps: compactScreen.matches ? 1 : 3,
    shadowTaps: compactScreen.matches ? 5 : 8,
  });

  function buildAdditionsForVersion(verId, sceneData) {
    const usePbrBuilder = verId !== 'base';
    const fn = usePbrBuilder ? buildCoeussssAdditions : buildAdditions;
    return fn(sceneData, shoppingData, baseData);
  }

  // Paint schemes recolour the walls that carry a role ('accent' | 'light'); layout and light stay.
  // A scheme with `version_ids` belongs to those plans only; the other plans share the rest.
  let paintSchemes = [];
  let paintScheme = null;
  const findPaintScheme = (id) => paintSchemes.find((s) => s.id === id);
  const paintStorageKey = () => {
    const own = paintScheme?.version_ids;
    return own ? `deputte91_paint_${own.join('_')}` : 'deputte91_paint';
  };
  function selectPaintSchemes(verId) {
    const all = paintData?.schemes || [];
    const own = all.filter((s) => s.version_ids?.includes(verId));
    paintSchemes = own.length ? own : all.filter((s) => !s.version_ids);
    paintScheme = findPaintScheme(paintData?.default) || paintSchemes[0] || null;
    let stored = null;
    try {
      stored = localStorage.getItem(paintStorageKey());
    } catch {}
    paintScheme =
      findPaintScheme(new URLSearchParams(window.location.search).get('paint')) ||
      findPaintScheme(stored) ||
      paintScheme;
  }
  function applyPaintScheme(built) {
    if (!paintScheme) return;
    built.group.traverse((o) => {
      const paint = paintScheme[o.userData.paintRole];
      if (paint) o.material.color.set(paint.color_hex);
    });
  }

  // Schemes with one white for everything also tint the shell, so no second white shows next to it.
  const shellWhites = apartment.whiteMaterials.map((mat) => ({ mat, hex: mat.color.getHex() }));
  function tintShell(verId) {
    const match = verId === 'base' ? null : paintScheme?.ceiling_match_hex;
    shellWhites.forEach(({ mat, hex }) => mat.color.set(match || hex));
  }

  // Built versions are kept (not disposed). On every use they are synced with the current
  // data, which rebuilds only the items that changed.
  const additionsCache = new Map();
  // Lamps the visitor switched on or off themselves, by lamp id. Kept in the browser.
  let lampChoices = {};
  try {
    lampChoices = JSON.parse(localStorage.getItem(LAMP_STORAGE_KEY)) || {};
  } catch {}
  function getOrBuildAdditions(verId) {
    const data = verId === 'base' ? null : versionScenes[verId];
    let built = additionsCache.get(verId);
    if (built?.sync) {
      built.highlightItem(null);
      if (!built.sync(data, shoppingData)) {
        // Free the old build after the new one has been drawn, so its shaders can be reused.
        const old = built;
        setTimeout(() => old.dispose(), 3000);
        built = null;
      }
    }
    if (!built) {
      built = buildAdditionsForVersion(verId, data);
      additionsCache.set(verId, built);
    }
    applyPaintScheme(built);
    return built;
  }

  const defaultVerId = manifest.default_version || 'plan-v1';
  // Show the bare apartment first; furniture follows once its shaders are ready.
  let furnitureReady = false;
  selectPaintSchemes(defaultVerId);
  tintShell(defaultVerId);
  apartment.ceilingGroup.visible = false;
  renderer.render(scene, perspCam);
  loadingOverlay?.classList.add('is-corner');
  await new Promise((r) => setTimeout(r, 30));
  additions = getOrBuildAdditions(defaultVerId);
  scene.add(additions.group);
  applyLampChoices();

  const gridOverlay = buildGridAndCompassOverlay();
  scene.add(gridOverlay.group);
  const pinManager = createPinManager(scene);
  const shoppingHover = createShoppingHoverLayer();
  const electrical = createElectricalOverlay(electricalData, { scene, ceilingGroup: apartment.ceilingGroup });

  const isLocalhost = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  const urlParamsInit = new URLSearchParams(window.location.search);
  const urlLang = urlParamsInit.get('lang');
  const storedLang = (() => {
    try {
      return localStorage.getItem('deputte91_lang');
    } catch {
      return null;
    }
  })();
  const initialLang = urlLang === 'en' || urlLang === 'nl'
    ? urlLang
    : storedLang === 'en' || storedLang === 'nl'
    ? storedLang
    : 'nl';
  document.documentElement.lang = initialLang;

  function storedDimLevel() {
    try {
      const v = Number(localStorage.getItem('deputte91_dim'));
      if (v >= MIN_DIM && v <= 1) return v;
    } catch {}
    return 0.7;
  }

  // State
  const state = {
    lang: initialLang,
    mode: defaultVerId === 'base' ? 'base' : 'new',
    activeVersionId: defaultVerId,
    lastNonBaseVersionId: defaultVerId === 'base' ? 'plan-v1' : defaultVerId,
    versions: manifest.versions || [],
    paintSchemes,
    paintSchemeId: paintScheme?.id || null,
    cameraMode: 'dollhouse', // 'dollhouse' | 'plan' | 'walkthrough'
    cutaway: false,
    hideCeiling: true,
    showDimensions: false,
    showElectrical: false,
    evening: false,
    dimLevel: storedDimLevel(),
    showGrid: !compactScreen.matches, // off on phones: the grid labels crowd a small screen
    itemMarkers: 'circle', // 'circle' (hover circle + click, default) | 'legacy' (click only)
    pinMode: false,
    moveMode: false,
    pins: [],
    canSave: false,
    hasUnsavedChanges: false,
    saveStatus: null,
    layers: deriveLayers(versionScenes[defaultVerId]),
    rooms: ROOMS,
    activeSceneData: versionScenes[defaultVerId] || null,
    sceneData: { base: baseData, new: versionScenes[defaultVerId] || null },
    shoppingData,
    selectedItemId: null,
    liveReload: isLocalhost,
  };

  apartment.ceilingGroup.visible = !state.hideCeiling;
  additions.group.visible = furnitureReady && state.activeVersionId !== 'base';
  tintShell(state.activeVersionId);
  gridOverlay.setVisible(state.showGrid);

  const listeners = { statechange: [], dim: [], itemselect: [], toast: [], compass: [] };
  // Draw only when something can have changed (plus once a second as a safety net). Shadows
  // are redrawn only when the scene changes, not when just the camera moves.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  let renderUntil = 0;
  function wake(sceneChanged = true) {
    renderUntil = performance.now() + 1200;
    if (!sceneChanged) return;
    renderer.shadowMap.needsUpdate = true;
    lampLight.markDirty();
  }
  ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'touchmove', 'keydown', 'keyup', 'click', 'resize'].forEach((type) =>
    window.addEventListener(type, () => wake(false), { passive: true, capture: true })
  );

  onTextureReady(() => wake(false));

  function emit(event, payload) {
    if (event !== 'compass') wake(event !== 'dim');
    (listeners[event] || []).forEach((fn) => fn(payload));
  }

  function showToast(message) {
    emit('toast', { message });
  }

  function copyToClipboard(text, toastMsg) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(toastMsg || 'Gekopieerd naar klembord'),
        () => showToast('Kopiëren mislukt')
      );
    } else {
      showToast(toastMsg || 'Gekopieerd');
    }
  }

  function getSelectedSceneItem() {
    if (!state.selectedItemId || !state.activeSceneData?.items) return null;
    return state.activeSceneData.items.find((it) => it.id === state.selectedItemId) || null;
  }

  let suppressReloadUntil = 0;
  let saveTimer = null;
  function scheduleAutoSave() {
    if (!state.canSave) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      controller.saveActiveScene();
    }, 350);
  }

  async function persistShoppingList() {
    if (!state.canSave) {
      try {
        localStorage.setItem(SHOPPING_STORAGE_KEY, JSON.stringify(shoppingData));
      } catch {}
      return;
    }
    try {
      suppressReloadUntil = Date.now() + 3500;
      const res = await fetch('./api/save-shopping-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: shoppingData }),
      });
      if (!res.ok) throw new Error('Save shopping list failed');
    } catch {
      showToast(state.lang === 'en' ? 'Failed to save shopping list' : 'Boodschappenlijst opslaan mislukt');
    }
  }

  function syncSceneColorForShoppingItem(itemId, colorHex) {
    if (!colorHex || !state.activeSceneData) return false;
    let changed = false;
    if (state.activeSceneData.flooring?.shopping_item_id === itemId) {
      state.activeSceneData.flooring.color_hex = colorHex;
      changed = true;
    }
    if (Array.isArray(state.activeSceneData.items)) {
      state.activeSceneData.items.forEach((it) => {
        if (it.shopping_item_id === itemId) {
          it.color_hex = colorHex;
          changed = true;
        }
      });
    }
    return changed;
  }

  function activateAdditions(verId) {
    const next = getOrBuildAdditions(verId);
    if (additions !== next) {
      if (additions) {
        additions.highlightItem(null);
        scene.remove(additions.group);
      }
      additions = next;
      scene.add(additions.group);
    }
    additions.group.visible = furnitureReady && verId !== 'base';
    tintShell(verId);
    applyLampChoices();
    additions.highlightItem(null);
    Object.entries(state.layers).forEach(([k, v]) => additions.setLayerVisible(k, v));
    // Shopping "included" toggles may have happened while this version was cached.
    (shoppingData?.items || []).forEach((s) => {
      if (!s.id || (additions.shoppingItemMeshes && !additions.shoppingItemMeshes.has(s.id))) return;
      additions.setItemVisible(s.id, s.included !== false);
    });
  }

  function applyLampChoices() {
    additions.setLamps?.(lampChoices);
    lampLight.setLamps(lampChoices);
    applyLighting();
  }

  // Scene / shopping data changed: update the items that differ.
  function rebuildActiveAdditions() {
    activateAdditions(state.activeVersionId);
    wake();
  }

  /** Compiles the furniture shaders without freezing the page, then shows everything. */
  async function revealFurniture() {
    // The compile must see the same light count as the final picture, so hide the real
    // lights meanwhile; the padding lights stand in for them.
    const lights = [];
    const { group } = additions;
    group.traverse((o) => {
      if (o.isPointLight && o.visible) {
        o.visible = false;
        lights.push(o);
      }
    });
    group.visible = true;
    const compiled = renderer.compileAsync(group, activeCam, scene);
    group.visible = false;
    try {
      await Promise.race([compiled, new Promise((r) => setTimeout(r, 15000))]);
    } catch (err) {
      console.warn('Shader compile failed:', err);
    }
    lights.forEach((o) => {
      o.visible = true;
    });
    furnitureReady = true;
    additions.group.visible = state.activeVersionId !== 'base';
    if (loadingOverlay) loadingOverlay.style.display = 'none';
    wake();
  }

  // Undo / Redo history for item transforms
  const undoStack = [];
  const redoStack = [];
  const MAX_UNDO = 50;

  function pushTransformUndo(id, before, after) {
    if (!id || !before || !after) return;
    const bp = before.position_m || { x: 0, y: 0, z: 0 };
    const ap = after.position_m || { x: 0, y: 0, z: 0 };
    const samePos =
      (bp.x || 0) === (ap.x || 0) &&
      (bp.y || 0) === (ap.y || 0) &&
      (bp.z || 0) === (ap.z || 0);
    const sameRot = (before.rotation_deg || 0) === (after.rotation_deg || 0);
    if (samePos && sameRot) return;
    undoStack.push({
      id,
      before: {
        position_m: { x: bp.x || 0, y: bp.y || 0, z: bp.z || 0 },
        rotation_deg: before.rotation_deg || 0,
      },
      after: {
        position_m: { x: ap.x || 0, y: ap.y || 0, z: ap.z || 0 },
        rotation_deg: after.rotation_deg || 0,
      },
    });
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    redoStack.length = 0;
  }

  function applyTransformSnapshot(entry, direction) {
    if (!entry || state.activeVersionId === 'base') return false;
    const snap = direction === 'undo' ? entry.before : entry.after;
    const sceneItem = state.activeSceneData?.items?.find((it) => it.id === entry.id);
    const obj = additions.itemMeshes.get(entry.id);
    if (!sceneItem || !obj || !snap) return false;
    sceneItem.position_m = { ...snap.position_m };
    sceneItem.rotation_deg = snap.rotation_deg || 0;
    obj.position.set(snap.position_m.x, snap.position_m.y || 0, snap.position_m.z);
    obj.rotation.y = ((snap.rotation_deg || 0) * Math.PI) / 180;
    state.selectedItemId = entry.id;
    additions.highlightItem(entry.id);
    state.hasUnsavedChanges = true;
    state.saveStatus = null;
    const shoppingItem = sceneItem.shopping_item_id
      ? (shoppingData?.items || []).find((s) => s.id === sceneItem.shopping_item_id) || null
      : null;
    emit('itemselect', { sceneItem, shoppingItem });
    emit('statechange', controller.getState());
    scheduleAutoSave();
    showToast(
      direction === 'undo'
        ? state.lang === 'en' ? 'Undone (Ctrl+Z)' : 'Ongedaan gemaakt (Ctrl+Z)'
        : state.lang === 'en' ? 'Redone (Ctrl+Y)' : 'Opnieuw uitgevoerd (Ctrl+Y)'
    );
    return true;
  }

  // Walkthrough state
  const walkKeys = new Set();
  let isWalkDragging = false;
  let walkYaw = 0;
  let walkPitch = 0;
  let walkLast = null;

  // On-screen walk pad (phones/tablets). Holds the same keys as the keyboard.
  const walkPad = document.createElement('div');
  walkPad.className = 'hud-walkpad';
  walkPad.setAttribute('role', 'group');
  walkPad.setAttribute('aria-label', 'Lopen');
  walkPad.innerHTML = `
    <button type="button" class="hud-walk-btn hud-walk-up" data-walk="w" aria-label="Vooruit">&#9650;</button>
    <button type="button" class="hud-walk-btn hud-walk-left" data-walk="a" aria-label="Links">&#9664;</button>
    <button type="button" class="hud-walk-btn hud-walk-right" data-walk="d" aria-label="Rechts">&#9654;</button>
    <button type="button" class="hud-walk-btn hud-walk-down" data-walk="s" aria-label="Achteruit">&#9660;</button>`;
  document.body.appendChild(walkPad);
  walkPad.querySelectorAll('[data-walk]').forEach((btn) => {
    const key = btn.dataset.walk;
    const release = () => walkKeys.delete(key);
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      walkKeys.add(key);
      btn.setPointerCapture?.(e.pointerId);
    });
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  });
  window.addEventListener('blur', () => walkKeys.clear());

  function syncPanelOpen() {
    const next = menuOpen || Boolean(state.selectedItemId);
    if (next === panelOpen) return;
    panelOpen = next;
    updateLens();
  }

  let menuOpen = false;

  // Controller API
  const controller = {
    setMenuOpen(open) {
      menuOpen = Boolean(open);
      syncPanelOpen();
    },
    getState() {
      return {
        ...state,
        layers: { ...state.layers },
        versions: [...state.versions],
      };
    },
    setLang(lang) {
      const next = lang === 'en' ? 'en' : 'nl';
      if (state.lang === next) return;
      state.lang = next;
      document.documentElement.lang = next;
      try {
        localStorage.setItem('deputte91_lang', next);
      } catch {}
      emit('statechange', controller.getState());
      if (state.selectedItemId) {
        controller.focusItem(state.selectedItemId);
      }
    },
    setVersion(versionId) {
      const ver = state.versions.find((v) => v.id === versionId);
      if (!ver) return;
      state.activeVersionId = ver.id;
      if (ver.id === 'base') {
        state.mode = 'base';
        state.activeSceneData = null;
        state.layers = {};
      } else {
        state.mode = 'new';
        state.lastNonBaseVersionId = ver.id;
        state.activeSceneData = versionScenes[ver.id] || { name: ver.name, layers: [], items: [] };
        state.sceneData.new = state.activeSceneData;
        state.layers = deriveLayers(state.activeSceneData);
      }
      state.selectedItemId = null;
      undoStack.length = 0;
      redoStack.length = 0;
      selectPaintSchemes(ver.id);
      state.paintSchemes = paintSchemes;
      state.paintSchemeId = paintScheme?.id || null;
      activateAdditions(ver.id);
      emit('itemselect', null);
      emit('statechange', controller.getState());
    },
    setSofa(id) {
      sofaId = id;
      try {
        localStorage.setItem('deputte91_sofa', id);
      } catch {}
      if (!applySofa(state.activeSceneData)) return;
      rebuildActiveAdditions();
      emit('statechange', controller.getState());
    },
    setPaintScheme(schemeId) {
      const next = findPaintScheme(schemeId);
      if (!next || next === paintScheme) return;
      paintScheme = next;
      state.paintSchemeId = next.id;
      try {
        localStorage.setItem(paintStorageKey(), next.id);
      } catch {}
      applyPaintScheme(additions);
      tintShell(state.activeVersionId);
      emit('statechange', controller.getState());
    },
    setMode(mode) {
      if (mode === 'base') {
        controller.setVersion('base');
      } else {
        controller.setVersion(state.lastNonBaseVersionId || 'plan-v1');
      }
    },
    toggleMode() {
      controller.setMode(state.activeVersionId === 'base' ? 'new' : 'base');
    },
    setCameraMode(mode) {
      const previousMode = state.cameraMode;
      state.cameraMode = mode;
      walkKeys.clear();
      walkPad.classList.toggle('is-active', mode === 'walkthrough');
      if (mode === 'plan') {
        activeCam = orthoCam;
        controls.enabled = true;
        controls.object = orthoCam;
        orthoCam.position.set(4.46, 18.0, 3.97);
        controls.target.set(4.46, 0, 3.97);
        controls.enableRotate = false;
        controls.update();
        apartment.ceilingGroup.visible = false;
      } else if (mode === 'walkthrough') {
        activeCam = perspCam;
        controls.enabled = false;
        interiorView = true;
        updateLens();
        perspCam.position.set(7.00, 1.70, 3.80);
        walkYaw = 0;
        walkPitch = 0;
        perspCam.rotation.order = 'YXZ';
        perspCam.rotation.set(walkPitch, walkYaw, 0);
        apartment.ceilingGroup.visible = !state.hideCeiling;
      } else {
        state.cameraMode = 'dollhouse';
        activeCam = perspCam;
        controls.enabled = true;
        controls.object = perspCam;
        controls.enableRotate = true;
        // On phones the 3D button always brings the whole home back into view.
        if (compactScreen.matches || previousMode === 'walkthrough') frameOverview();
        else controls.update();
        apartment.ceilingGroup.visible = !state.hideCeiling;
      }
      emit('statechange', controller.getState());
    },
    setCutaway(bool) {
      state.cutaway = Boolean(bool);
      // Cut every wall piece at one height. The pieces above doors and windows start higher up:
      // they are hidden instead, and stay at their own height when the walls are full again.
      apartment.cutawayWalls.forEach((w) => {
        const { bottom, top } = (w.userData.span ||= {
          bottom: w.position.y - w.geometry.parameters.height / 2,
          top: w.position.y + w.geometry.parameters.height / 2,
        });
        const cut = state.cutaway ? Math.min(top, CUTAWAY_HEIGHT) : top;
        w.visible = cut > bottom;
        if (!w.visible) return;
        w.scale.y = (cut - bottom) / (top - bottom);
        w.position.y = (cut + bottom) / 2;
      });
      emit('statechange', controller.getState());
    },
    setHideCeiling(bool) {
      state.hideCeiling = Boolean(bool);
      if (state.cameraMode !== 'plan') {
        apartment.ceilingGroup.visible = !state.hideCeiling;
      }
      emit('statechange', controller.getState());
    },
    setShowDimensions(bool) {
      state.showDimensions = Boolean(bool);
      if (apartment.dimensionsGroup) {
        apartment.dimensionsGroup.visible = state.showDimensions;
      }
      emit('statechange', controller.getState());
    },
    setShowElectrical(bool) {
      state.showElectrical = Boolean(bool);
      emit('statechange', controller.getState());
    },
    setEvening(bool) {
      state.evening = Boolean(bool);
      emit('statechange', controller.getState());
    },
    /** Lamps in the evening view, one entry per switch: { ids, room, label, on }. */
    getLamps() {
      const plan = state.activeVersionId === 'base' ? [] : additions.getLamps?.() || [];
      const switches = new Map();
      for (const { id, room, label, on } of [...plan, ...lampLight.getLamps(additions.group)]) {
        const key = `${room}|${label.nl}`;
        const known = switches.get(key);
        if (known) known.ids.push(id);
        else switches.set(key, { ids: [id], room, label, on });
      }
      return [...switches.values()];
    },
    /** Switches lamps on or off; without arguments every lamp goes back to its default. */
    setLamps(ids, on) {
      if (ids) ids.forEach((id) => { lampChoices[id] = Boolean(on); });
      else lampChoices = {};
      try {
        localStorage.setItem(LAMP_STORAGE_KEY, JSON.stringify(lampChoices));
      } catch {}
      applyLampChoices();
      emit('statechange', controller.getState());
    },
    /** Dimmer position 0.05..1. Turns the evening view on when needed. */
    setDimLevel(value) {
      const level = Math.min(1, Math.max(MIN_DIM, Number(value) || MIN_DIM));
      state.dimLevel = level;
      try {
        localStorage.setItem('deputte91_dim', String(level));
      } catch {}
      if (!state.evening) controller.setEvening(true);
      emit('dim', level);
    },
    setShowGrid(bool) {
      state.showGrid = Boolean(bool);
      gridOverlay.setVisible(state.showGrid);
      emit('statechange', controller.getState());
    },
    setItemMarkers(mode) {
      state.itemMarkers = mode === 'legacy' ? 'legacy' : 'circle';
      emit('statechange', controller.getState());
    },
    setPinMode(bool) {
      state.pinMode = Boolean(bool);
      if (state.pinMode) state.moveMode = false;
      renderer.domElement.style.cursor = state.pinMode ? 'crosshair' : '';
      emit('statechange', controller.getState());
    },
    setMoveMode(bool) {
      state.moveMode = Boolean(bool);
      if (state.moveMode) state.pinMode = false;
      renderer.domElement.style.cursor = state.moveMode ? 'grab' : '';
      emit('statechange', controller.getState());
    },
    clearPins() {
      pinManager.clearPins();
      state.pins = [];
      emit('statechange', controller.getState());
    },
    copyAllPins() {
      if (state.pins.length === 0) return;
      const text = state.pins.map((p) => p.text).join('\n');
      copyToClipboard(text, `${state.pins.length} punt(en) gekopieerd`);
    },
    rotateSelectedItem(deltaDeg) {
      if (state.activeVersionId === 'base') return;
      const item = getSelectedSceneItem();
      const obj = additions.itemMeshes.get(state.selectedItemId);
      if (!item || !obj) return;
      const before = {
        position_m: { ...(item.position_m || { x: 0, y: 0, z: 0 }) },
        rotation_deg: item.rotation_deg || 0,
      };
      const nextDeg = (((item.rotation_deg || 0) + deltaDeg) % 360 + 360) % 360;
      item.rotation_deg = Math.round(nextDeg * 10) / 10;
      obj.rotation.y = (item.rotation_deg * Math.PI) / 180;
      pushTransformUndo(item.id, before, {
        position_m: { ...(item.position_m || { x: 0, y: 0, z: 0 }) },
        rotation_deg: item.rotation_deg || 0,
      });
      state.hasUnsavedChanges = true;
      state.saveStatus = null;
      controller.focusItem(item.id);
      scheduleAutoSave();
    },
    nudgeSelectedItem(dx, dz) {
      if (state.activeVersionId === 'base') return;
      const item = getSelectedSceneItem();
      const obj = additions.itemMeshes.get(state.selectedItemId);
      if (!item || !obj) return;
      const pos = item.position_m || { x: 0, y: 0, z: 0 };
      const before = {
        position_m: { x: pos.x || 0, y: pos.y || 0, z: pos.z || 0 },
        rotation_deg: item.rotation_deg || 0,
      };
      const nx = Math.round(((pos.x || 0) + dx) * 100) / 100;
      const nz = Math.round(((pos.z || 0) + dz) * 100) / 100;
      item.position_m = { x: nx, y: pos.y || 0, z: nz };
      obj.position.set(nx, pos.y || 0, nz);
      pushTransformUndo(item.id, before, {
        position_m: { ...item.position_m },
        rotation_deg: item.rotation_deg || 0,
      });
      state.hasUnsavedChanges = true;
      state.saveStatus = null;
      controller.focusItem(item.id);
      scheduleAutoSave();
    },
    undo() {
      if (state.activeVersionId === 'base' || undoStack.length === 0) return false;
      const entry = undoStack.pop();
      if (!applyTransformSnapshot(entry, 'undo')) return false;
      redoStack.push(entry);
      return true;
    },
    redo() {
      if (state.activeVersionId === 'base' || redoStack.length === 0) return false;
      const entry = redoStack.pop();
      if (!applyTransformSnapshot(entry, 'redo')) return false;
      undoStack.push(entry);
      return true;
    },
    copySelectedPosition() {
      const item = getSelectedSceneItem();
      if (!item) return;
      const pos = item.position_m || { x: 0, y: 0, z: 0 };
      const info = findRoomAndWallDistances(pos.x || 0, pos.z || 0, baseData);
      const text = formatPinText({
        label: item.id,
        x: pos.x || 0,
        z: pos.z || 0,
        room: info.room,
        cell: info.cell,
        walls: info.walls,
      }) + ` | rotatie: ${item.rotation_deg || 0}°`;
      copyToClipboard(text, `Positie van ${item.id} gekopieerd`);
    },
    copyActiveSceneJson() {
      if (state.activeVersionId === 'base' || !state.activeSceneData) return;
      copyToClipboard(JSON.stringify(state.activeSceneData, null, 2), 'Scene JSON gekopieerd');
    },
    async saveActiveScene() {
      if (state.activeVersionId === 'base' || !state.activeSceneData) return;
      const ver = state.versions.find((v) => v.id === state.activeVersionId);
      if (!ver?.file) return;
      state.saveStatus = 'saving';
      emit('statechange', controller.getState());
      try {
        suppressReloadUntil = Date.now() + 3500;
        const res = await fetch('./api/save-scene', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ file: ver.file, data: state.activeSceneData }),
        });
        if (!res.ok) throw new Error('Save failed');
        state.hasUnsavedChanges = false;
        state.saveStatus = 'saved';
        showToast(`Opgeslagen in ${ver.file}`);
      } catch {
        state.saveStatus = 'error';
        showToast('Opslaan mislukt — gebruik Kopieer JSON');
      }
      emit('statechange', controller.getState());
    },
    jumpToRoom(roomId) {
      const room = ROOMS.find((r) => r.id === roomId);
      if (!room) return;
      if (state.cameraMode === 'walkthrough') {
        perspCam.position.set(room.cam[0], 1.70, room.cam[2]);
      } else {
        controller.setCameraMode('dollhouse');
        interiorView = true;
        updateLens();
        perspCam.position.set(...room.cam);
        controls.target.set(...room.center);
        controls.update();
      }
    },
    setLayerVisible(layerName, bool) {
      state.layers[layerName] = Boolean(bool);
      additions.setLayerVisible(layerName, bool);
      emit('statechange', controller.getState());
    },
    focusItem(id) {
      state.selectedItemId = id || null;
      additions.highlightItem(state.selectedItemId);
      const obj = additions.itemMeshes.get(id);
      if (obj) {
        if (state.cameraMode === 'dollhouse') {
          const box = new THREE.Box3().setFromObject(obj);
          const center = new THREE.Vector3();
          box.getCenter(center);
          controls.target.copy(center);
          controls.update();
        }
        let payload = null;
        obj.traverse((child) => {
          if (!payload && child.userData && (child.userData.sceneItem || child.userData.shoppingItem)) {
            const freshShop = child.userData.shoppingItemId
              ? (shoppingData?.items || []).find((s) => s.id === child.userData.shoppingItemId) || child.userData.shoppingItem
              : child.userData.shoppingItem;
            payload = {
              sceneItem: child.userData.sceneItem || null,
              shoppingItem: freshShop || null,
            };
          }
        });
        emit('itemselect', payload);
      } else {
        const shopItem = (shoppingData?.items || []).find((s) => s.id === id) || null;
        emit('itemselect', shopItem ? { sceneItem: null, shoppingItem: shopItem } : null);
      }
      emit('statechange', controller.getState());
    },
    clearSelection() {
      state.selectedItemId = null;
      additions.highlightItem(null);
      emit('itemselect', null);
      emit('statechange', controller.getState());
    },
    setShoppingItemIncluded(itemId, included) {
      const item = (shoppingData?.items || []).find((it) => it.id === itemId);
      if (!item) return;
      item.included = Boolean(included);
      additions.setItemVisible(itemId, item.included);
      if (state.selectedItemId === itemId) {
        controller.focusItem(itemId);
      } else {
        emit('statechange', controller.getState());
      }
      persistShoppingList();
    },
    setShoppingItemsIncluded(itemIds, included) {
      const idSet = new Set(itemIds);
      const flag = Boolean(included);
      let changed = false;
      (shoppingData?.items || []).forEach((item) => {
        if (idSet.has(item.id)) {
          item.included = flag;
          additions.setItemVisible(item.id, flag);
          changed = true;
        }
      });
      if (!changed) return;
      if (state.selectedItemId && idSet.has(state.selectedItemId)) {
        controller.focusItem(state.selectedItemId);
      } else {
        emit('statechange', controller.getState());
      }
      persistShoppingList();
    },
    selectAlternative(currentItemId, alternativeItemId) {
      if (!currentItemId || !alternativeItemId || currentItemId === alternativeItemId) return;
      const items = shoppingData?.items || [];
      const currentItem = items.find((it) => it.id === currentItemId);
      const altItem = items.find((it) => it.id === alternativeItemId);
      if (!currentItem || !altItem) return;

      altItem.included = currentItem.included !== false;

      let sceneChanged = false;
      if (state.activeSceneData?.flooring?.shopping_item_id === currentItemId) {
        state.activeSceneData.flooring.shopping_item_id = alternativeItemId;
        if (altItem.color_hex) state.activeSceneData.flooring.color_hex = altItem.color_hex;
        sceneChanged = true;
      }
      if (Array.isArray(state.activeSceneData?.items)) {
        state.activeSceneData.items.forEach((sc) => {
          if (sc.shopping_item_id === currentItemId) {
            sc.shopping_item_id = alternativeItemId;
            if (altItem.color_hex) sc.color_hex = altItem.color_hex;
            sceneChanged = true;
          }
        });
      }

      if (sceneChanged) {
        rebuildActiveAdditions();
        scheduleAutoSave();
      } else if (altItem.alternative_group) {
        items.forEach((it) => {
          if (it.alternative_group === altItem.alternative_group) {
            it.active_alternative = it.id === alternativeItemId;
          }
        });
      }

      if (state.selectedItemId === currentItemId) {
        state.selectedItemId = alternativeItemId;
      }
      if (state.selectedItemId) {
        controller.focusItem(state.selectedItemId);
      } else {
        emit('statechange', controller.getState());
      }
      persistShoppingList();
      showToast(state.lang === 'en' ? `Switched to ${altItem.name}` : `Gewisseld naar ${altItem.name}`);
    },
    addShoppingItem(input) {
      const name = String(input?.name || '').trim();
      if (!name) return null;
      if (!Array.isArray(shoppingData.items)) shoppingData.items = [];
      const category = input.category || 'furniture';
      const validLayers = ['flooring', 'wall_paint', 'kitchen_appliances', 'furniture'];
      const newItem = {
        id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        category,
        layer: validLayers.includes(category) ? category : 'other',
        room: String(input.room || '').trim(),
        price_eur: input.price_eur === '' || input.price_eur == null ? null : Number(input.price_eur),
        fit_status: input.fit_status || 'estimate',
        included: input.included !== false,
        custom: true,
        version_id: state.activeVersionId,
        is_sample: false,
      };
      if (input.color_hex) newItem.color_hex = String(input.color_hex).trim();
      if (input.brand) newItem.brand = String(input.brand).trim();
      if (input.store) newItem.store = String(input.store).trim();
      if (input.url) newItem.url = String(input.url).trim();
      if (input.fit_notes) newItem.fit_notes = String(input.fit_notes).trim();

      const parentId = input.alternative_of || null;
      const parentItem = parentId ? shoppingData.items.find((it) => it.id === parentId) : null;
      if (parentItem) {
        if (!parentItem.alternative_group) {
          parentItem.alternative_group = `alt-${parentItem.id}`;
        }
        newItem.alternative_group = parentItem.alternative_group;
        newItem.layer = parentItem.layer || newItem.layer;
        newItem.active_alternative = false;
      }

      shoppingData.items.push(newItem);

      if (parentItem && input.select_immediately !== false) {
        controller.selectAlternative(parentItem.id, newItem.id);
      } else {
        emit('statechange', controller.getState());
        persistShoppingList();
        showToast(state.lang === 'en' ? `Added: ${newItem.name}` : `Toegevoegd: ${newItem.name}`);
      }
      return newItem;
    },
    updateShoppingItem(itemId, patch) {
      const item = (shoppingData?.items || []).find((it) => it.id === itemId);
      if (!item) return null;
      if (patch.name != null) {
        const trimmed = String(patch.name).trim();
        if (trimmed) item.name = trimmed;
      }
      if (patch.category != null) {
        item.category = patch.category;
        if (item.custom) {
          const validLayers = ['flooring', 'wall_paint', 'kitchen_appliances', 'furniture'];
          item.layer = validLayers.includes(patch.category) ? patch.category : 'other';
        }
      }
      if (patch.room != null) item.room = String(patch.room).trim();
      if (patch.price_eur !== undefined) {
        item.price_eur = patch.price_eur === '' || patch.price_eur == null ? null : Number(patch.price_eur);
      }
      if (patch.color_hex !== undefined) {
        const c = String(patch.color_hex || '').trim();
        if (c) item.color_hex = c;
        else delete item.color_hex;
      }
      ['brand', 'store', 'url', 'fit_notes'].forEach((k) => {
        if (patch[k] !== undefined) {
          const v = String(patch[k] || '').trim();
          if (v) item[k] = v;
          else delete item[k];
        }
      });
      if (patch.fit_status != null) item.fit_status = patch.fit_status;
      if (patch.included !== undefined) item.included = Boolean(patch.included);

      additions.setItemVisible(itemId, item.included !== false);
      if (patch.color_hex !== undefined && syncSceneColorForShoppingItem(itemId, item.color_hex)) {
        rebuildActiveAdditions();
        scheduleAutoSave();
      }
      if (state.selectedItemId) {
        controller.focusItem(state.selectedItemId);
      } else {
        emit('statechange', controller.getState());
      }
      persistShoppingList();
      showToast(state.lang === 'en' ? `Updated: ${item.name}` : `Bijgewerkt: ${item.name}`);
      return item;
    },
    deleteShoppingItem(itemId) {
      const items = shoppingData?.items || [];
      const item = items.find((it) => it.id === itemId);
      if (!item) return;

      const siblings = item.alternative_group
        ? items.filter((it) => it.alternative_group === item.alternative_group && it.id !== itemId)
        : [];

      const isUsedInActiveScene =
        state.activeSceneData?.flooring?.shopping_item_id === itemId ||
        (Array.isArray(state.activeSceneData?.items) &&
          state.activeSceneData.items.some((sc) => sc.shopping_item_id === itemId));

      if (siblings.length > 0 && (isUsedInActiveScene || item.active_alternative)) {
        controller.selectAlternative(itemId, siblings[0].id);
      } else if (isUsedInActiveScene && state.activeSceneData) {
        let sceneChanged = false;
        if (state.activeSceneData.flooring?.shopping_item_id === itemId) {
          delete state.activeSceneData.flooring;
          sceneChanged = true;
        }
        if (Array.isArray(state.activeSceneData.items)) {
          const before = state.activeSceneData.items.length;
          state.activeSceneData.items = state.activeSceneData.items.filter(
            (sc) => sc.shopping_item_id !== itemId
          );
          if (state.activeSceneData.items.length !== before) sceneChanged = true;
        }
        if (sceneChanged) {
          rebuildActiveAdditions();
          scheduleAutoSave();
        }
      }

      const usedElsewhere = Object.entries(versionScenes).some(([vid, sc]) => {
        if (vid === state.activeVersionId || !sc) return false;
        if (sc.flooring?.shopping_item_id === itemId) return true;
        return Array.isArray(sc.items) && sc.items.some((it) => it.shopping_item_id === itemId);
      });

      if (!usedElsewhere) {
        shoppingData.items = shoppingData.items.filter((it) => it.id !== itemId);
      }

      if (state.selectedItemId === itemId) {
        controller.clearSelection();
      } else {
        emit('statechange', controller.getState());
      }
      persistShoppingList();
      showToast(state.lang === 'en' ? `Removed: ${item.name}` : `Verwijderd: ${item.name}`);
    },
    on(event, handler) {
      if (listeners[event]) listeners[event].push(handler);
    },
  };

  // Keyboard & Pointer Events
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey && key === 'z') {
      e.preventDefault();
      if (e.shiftKey) controller.redo();
      else controller.undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && key === 'y') {
      e.preventDefault();
      controller.redo();
      return;
    }
    if (key === 'b') {
      controller.toggleMode();
    } else if (key === 'g') {
      controller.setShowGrid(!state.showGrid);
    } else if (key === 'l') {
      controller.setEvening(!state.evening);
    } else if (key === '[' || key === ']') {
      controller.setDimLevel(Math.round((state.dimLevel + (key === ']' ? 0.1 : -0.1)) * 100) / 100);
    } else if (key === 'e') {
      controller.setShowElectrical(!state.showElectrical);
    } else if (key === 'p') {
      controller.setPinMode(!state.pinMode);
    } else if (key === 'm') {
      controller.setMoveMode(!state.moveMode);
    } else if (key === 'r' && state.moveMode && state.selectedItemId && state.activeVersionId !== 'base') {
      controller.rotateSelectedItem(e.shiftKey ? -90 : 90);
    } else if (key === 'escape') {
      controller.setPinMode(false);
      controller.setMoveMode(false);
      controller.clearSelection();
    } else if (
      state.moveMode &&
      state.selectedItemId &&
      state.activeVersionId !== 'base' &&
      state.cameraMode !== 'walkthrough' &&
      ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)
    ) {
      e.preventDefault();
      const step = e.shiftKey ? 0.01 : 0.05;
      if (key === 'arrowup') controller.nudgeSelectedItem(0, -step);
      if (key === 'arrowdown') controller.nudgeSelectedItem(0, step);
      if (key === 'arrowleft') controller.nudgeSelectedItem(-step, 0);
      if (key === 'arrowright') controller.nudgeSelectedItem(step, 0);
    }
    walkKeys.add(key);
  });
  window.addEventListener('keyup', (e) => walkKeys.delete(e.key.toLowerCase()));

  let pointerDownPos = { x: 0, y: 0 };
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const floorHit = new THREE.Vector3();

  let dragState = null;

  function updatePointer(e) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, activeCam);
  }

  function isObjectVisible(obj) {
    let cur = obj;
    while (cur) {
      if (cur.visible === false) return false;
      cur = cur.parent;
    }
    return true;
  }

  function isDraggableHit(hit) {
    const id = hit?.object?.userData?.sceneItemId;
    return Boolean(id && id !== 'flooring' && state.activeVersionId !== 'base' && state.cameraMode !== 'walkthrough');
  }

  renderer.domElement.addEventListener(
    'pointerdown',
    (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (state.cameraMode === 'walkthrough') {
        isWalkDragging = true;
        walkLast = { x: e.clientX, y: e.clientY };
        return;
      }

      if (!state.pinMode && !e.shiftKey && state.activeVersionId !== 'base') {
        updatePointer(e);
        const hits = raycaster.intersectObjects(additions.group.children, true).filter((h) => isObjectVisible(h.object));
        if (hits.length > 0 && isDraggableHit(hits[0])) {
          const hitId = hits[0].object.userData.sceneItemId;
          if (state.moveMode) {
            const obj = additions.itemMeshes.get(hitId);
            const sceneItem = state.activeSceneData?.items?.find((it) => it.id === hitId);
            if (obj && sceneItem && raycaster.ray.intersectPlane(floorPlane, floorHit)) {
              dragState = {
                id: hitId,
                obj,
                sceneItem,
                before: {
                  position_m: { ...(sceneItem.position_m || { x: 0, y: 0, z: 0 }) },
                  rotation_deg: sceneItem.rotation_deg || 0,
                },
                offsetX: obj.position.x - floorHit.x,
                offsetZ: obj.position.z - floorHit.z,
                moved: false,
              };
              controls.enabled = false;
              renderer.domElement.style.cursor = 'grabbing';
              e.stopPropagation();
            }
          }
        }
      }
    },
    { capture: true }
  );

  renderer.domElement.addEventListener('pointerleave', (e) => {
    electrical.hideTip();
    shoppingHover.handlePointer(e, activeCam, additions, false);
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    pinManager.handlePointer(e, activeCam, state.cameraMode !== 'walkthrough' && !dragState);
    const onElectrical = electrical.handlePointer(e, activeCam, !dragState && !isWalkDragging);
    shoppingHover.handlePointer(e, activeCam, additions, !onElectrical && state.itemMarkers === 'circle' && state.cameraMode !== 'walkthrough' && !dragState);
    if (state.cameraMode === 'walkthrough' && isWalkDragging) {
      const dx = walkLast ? e.clientX - walkLast.x : 0;
      const dy = walkLast ? e.clientY - walkLast.y : 0;
      walkLast = { x: e.clientX, y: e.clientY };
      walkYaw -= dx * 0.003;
      walkPitch = Math.max(-1.2, Math.min(1.2, walkPitch - dy * 0.003));
      perspCam.rotation.set(walkPitch, walkYaw, 0);
      return;
    }

    if (dragState) {
      updatePointer(e);
      if (raycaster.ray.intersectPlane(floorPlane, floorHit)) {
        const snap = e.altKey ? 0.01 : 0.05;
        const nx = Math.round((floorHit.x + dragState.offsetX) / snap) * snap;
        const nz = Math.round((floorHit.z + dragState.offsetZ) / snap) * snap;
        const rx = Math.round(nx * 100) / 100;
        const rz = Math.round(nz * 100) / 100;
        const y = dragState.sceneItem.position_m?.y || 0;
        dragState.obj.position.set(rx, y, rz);
        dragState.sceneItem.position_m = { x: rx, y, z: rz };
        dragState.moved = true;
        if (state.selectedItemId !== dragState.id) {
          controller.focusItem(dragState.id);
        } else {
          emit('itemselect', {
            sceneItem: dragState.sceneItem,
            shoppingItem: (shoppingData?.items || []).find((s) => s.id === dragState.sceneItem.shopping_item_id) || null,
          });
        }
      }
    }
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    isWalkDragging = false;
    if (dragState) {
      const finished = dragState;
      dragState = null;
      controls.enabled = true;
      renderer.domElement.style.cursor = state.moveMode ? 'grab' : '';
      if (finished.moved) {
        pushTransformUndo(finished.id, finished.before, {
          position_m: { ...finished.sceneItem.position_m },
          rotation_deg: finished.sceneItem.rotation_deg || 0,
        });
        state.hasUnsavedChanges = true;
        state.saveStatus = null;
        controller.focusItem(finished.id);
        scheduleAutoSave();
      }
      return;
    }

    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (dist > 5) return;

    updatePointer(e);

    // Pin placement: Shift+Click anytime, or normal click in pinMode
    if (state.pinMode || e.shiftKey) {
      if (raycaster.ray.intersectPlane(floorPlane, floorHit)) {
        const pin = pinManager.addPin(floorHit.x, floorHit.z, baseData);
        state.pins = pinManager.getPins();
        copyToClipboard(pin.text, `Gekopieerd: ${pin.label} — ${pin.room} (${pin.cell})`);
        emit('statechange', controller.getState());
      }
      return;
    }

    if (electrical.handlePointer(e, activeCam)) return;

    if (state.activeVersionId === 'base') return;
    const hits = raycaster.intersectObjects(additions.group.children, true).filter((h) => isObjectVisible(h.object));
    if (hits.length > 0 && hits[0].object.userData?.sceneItemId) {
      controller.focusItem(hits[0].object.userData.sceneItemId);
    } else {
      controller.clearSelection();
    }
  });

  // Resize
  let wasNarrow = isNarrow();
  window.addEventListener('resize', () => {
    updateLens();
    // Turning the phone needs a different overview; other resizes keep the current view.
    if (isNarrow() !== wasNarrow) {
      wasNarrow = !wasNarrow;
      if (state.cameraMode === 'dollhouse' && !interiorView) frameOverview();
    }
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Animation Loop
  const clock = new THREE.Clock();
  let lastPose = '';
  let lastRender = 0;
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);

    if (state.cameraMode === 'walkthrough') {
      const speed = 2.8 * dt;
      const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), walkYaw);
      const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), walkYaw);
      if (walkKeys.has('w') || walkKeys.has('arrowup')) perspCam.position.addScaledVector(forward, speed);
      if (walkKeys.has('s') || walkKeys.has('arrowdown')) perspCam.position.addScaledVector(forward, -speed);
      if (walkKeys.has('a') || walkKeys.has('arrowleft')) perspCam.position.addScaledVector(right, -speed);
      if (walkKeys.has('d') || walkKeys.has('arrowright')) perspCam.position.addScaledVector(right, speed);
      perspCam.position.y = 1.70;
    } else {
      controls.update();
    }

    // Update HUD compass heading
    let headingDeg = 0;
    if (state.cameraMode !== 'plan') {
      const dir = new THREE.Vector3();
      activeCam.getWorldDirection(dir);
      headingDeg = (Math.atan2(dir.x, -dir.z) * 180) / Math.PI;
    }
    emit('compass', -headingDeg);

    if (stepLighting(dt)) wake(false);
    if (!furnitureReady) lampLight.prebake(additions.group);
    pinManager.update(dt, activeCam);
    shoppingHover.update(dt, activeCam);
    electrical.update(activeCam);

    const now = performance.now();
    activeCam.updateMatrixWorld();
    const pose = [...activeCam.matrixWorld.elements, ...activeCam.projectionMatrix.elements].join();
    const idle = now - lastRender > 1000;
    if (pose === lastPose && now > renderUntil && !idle) return;
    if (idle || dragState) renderer.shadowMap.needsUpdate = true;
    lastPose = pose;
    lastRender = now;
    if (furnitureReady && lampLight.update(additions.group)) wake(false);
    renderer.render(scene, activeCam);
  }
  animate();

  // Initialize UI & hide loading overlay
  try {
    initUI(controller);
  } catch (err) {
    console.warn('UI initialization skipped or failed:', err);
  }

  const syncElectrical = () =>
    electrical.sync({
      visible: state.showElectrical,
      cutaway: state.cutaway,
      walkthrough: state.cameraMode === 'walkthrough',
      lang: state.lang,
    });
  controller.on('statechange', syncElectrical);
  controller.on('statechange', syncPanelOpen);
  syncElectrical();

  // Optional URL query parameters
  const params = new URLSearchParams(window.location.search);
  const urlMode = params.get('mode');
  if (urlMode === 'base' || urlMode === 'new') {
    controller.setMode(urlMode);
  }
  const urlPreset = params.get('preset');
  if (urlPreset === 'kitchen') {
    controller.setCameraMode('dollhouse');
    controller.setCutaway(false);
    controller.setHideCeiling(false);
    interiorView = true;
    updateLens();
    perspCam.position.set(7.25, 1.45, 4.65);
    controls.target.set(7.25, 1.15, 7.90);
    controls.update();
  } else if (urlPreset === 'lounge' || urlPreset === 'tv') {
    controller.setCameraMode('dollhouse');
    controller.setCutaway(false);
    controller.setHideCeiling(false);
    interiorView = true;
    interiorFov = 72;
    updateLens();
    if (urlPreset === 'lounge') {
      perspCam.position.set(5.6, 1.8, 3.6);
      controls.target.set(7.72, 0.78, 1.72);
    } else {
      perspCam.position.set(8.6, 1.6, 2.6);
      controls.target.set(5.7, 1.18, 1.7);
    }
    controls.update();
  } else if (urlPreset === 'plan') {
    controller.setCameraMode('plan');
  } else if (urlPreset === 'dollhouse') {
    controller.setCameraMode('dollhouse');
  }
  if (params.get('dims') === '1') {
    controller.setShowDimensions(true);
  }
  if (params.get('elektra') === '1') {
    controller.setShowElectrical(true);
  }
  if (params.get('ui') === '0') {
    const uiRoot = document.getElementById('ui-root');
    if (uiRoot) uiRoot.style.display = 'none';
    if (params.get('grid') !== '1') {
      controller.setShowGrid(false);
    }
  }

  // ?licht=40: evening with the lamps at 40%
  if (params.has('licht')) controller.setDimLevel(Number(params.get('licht')) / 100);

  revealFurniture();

  // Detect local auto-save server
  if (isLocalhost) {
    fetch('./api/health', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.can_save) {
          state.canSave = true;
          emit('statechange', controller.getState());
        }
      })
      .catch(() => {});
  }

  // Live Auto-Reload on localhost
  if (isLocalhost) {
    const stamps = new Map();
    const codeFiles = [
      './app/main.js',
      './app/apartment-builder.js',
      './app/additions-builder.js',
      './app/interaction-tools.js',
      './app/lamp-light.js',
      './app/ui.js',
      './app/style.css',
    ];
    const getDataFiles = () => {
      const files = ['./scenes/manifest.json', './shopping_list.json'];
      const ver = state.versions.find((v) => v.id === state.activeVersionId);
      if (ver?.file) files.push(ver.file);
      return files;
    };

    const checkStamp = async (url) => {
      try {
        const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
        if (!res.ok) return null;
        return `${res.headers.get('etag') || ''}-${res.headers.get('last-modified') || ''}-${res.headers.get('content-length') || ''}`;
      } catch {
        return null;
      }
    };

    setInterval(async () => {
      for (const f of codeFiles) {
        const s = await checkStamp(f);
        if (!s) continue;
        if (stamps.has(f) && stamps.get(f) !== s) {
          window.location.reload();
          return;
        }
        stamps.set(f, s);
      }

      let dataChanged = false;
      for (const f of getDataFiles()) {
        const s = await checkStamp(f);
        if (!s) continue;
        if (stamps.has(f) && stamps.get(f) !== s) {
          dataChanged = true;
        }
        stamps.set(f, s);
      }

      if (dataChanged) {
        if (Date.now() < suppressReloadUntil) return;
        const [newManifest, newShopping] = await Promise.all([
          fetchJSON('./scenes/manifest.json', manifest),
          fetchJSON('./shopping_list.json', shoppingData),
        ]);
        shoppingData = newShopping;
        state.shoppingData = newShopping;
        state.versions = newManifest.versions || state.versions;
        const ver = state.versions.find((v) => v.id === state.activeVersionId);
        if (ver?.file) {
          versionScenes[ver.id] = await fetchJSON(ver.file, versionScenes[ver.id]);
          applySofa(versionScenes[ver.id]);
          state.activeSceneData = versionScenes[ver.id];
          state.layers = deriveLayers(state.activeSceneData);
        }
        rebuildActiveAdditions();
        emit('statechange', controller.getState());
      }
    }, 2500);
  }
}

init();
