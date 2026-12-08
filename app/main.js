import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const assetVersion = new URL(import.meta.url).search;
const SHOPPING_STORAGE_KEY = 'deputte91_shopping_list_v1';

const ROOMS = [
  { id: '01 woonkamer', label: '01 woonkamer', center: [7.20, 1.20, 3.60], cam: [6.00, 2.20, 1.20] },
  { id: '02 slaapkamer', label: '02 slaapkamer', center: [1.50, 1.00, 2.35], cam: [1.50, 2.20, 4.20] },
  { id: '03 slaapkamer', label: '03 slaapkamer', center: [4.20, 1.00, 1.75], cam: [4.20, 2.20, 3.10] },
  { id: '04 hal', label: '04 hal', center: [3.60, 1.00, 5.20], cam: [3.60, 2.10, 7.20] },
  { id: '05 badk.', label: '05 badk.', center: [4.85, 1.00, 5.80], cam: [4.60, 2.10, 6.40] },
  { id: '06 toilet', label: '06 toilet', center: [2.15, 0.90, 5.44], cam: [2.50, 1.90, 5.50] },
  { id: '07 techniek', label: '07 techniek', center: [0.80, 1.00, 6.60], cam: [1.20, 2.10, 7.20] },
  { id: '08 berging', label: '08 berging', center: [2.10, 1.00, 7.05], cam: [2.30, 2.10, 7.40] },
];

const PHOTO_VIEWS = [
  { id: 'living-north', cam: [6.65, 1.38, 4.15], target: [7.38, 1.18, 0.15], fov: 54 },
  { id: 'living-south', cam: [6.72, 1.42, 0.72], target: [7.28, 1.18, 6.20], fov: 56 },
  { id: 'kitchen', cam: [6.62, 1.52, 4.55], target: [7.55, 1.05, 7.65], fov: 52 },
  { id: 'office-sim', cam: [3.34, 1.56, 3.28], target: [4.46, 0.96, 1.18], fov: 58 },
  { id: 'bedroom', cam: [1.55, 1.48, 0.42], target: [1.45, 1.05, 3.15], fov: 60 },
  { id: 'hallway', cam: [2.96, 1.44, 5.68], target: [4.48, 1.06, 3.92], fov: 62 },
  { id: 'bathroom', cam: [4.95, 1.66, 4.98], target: [4.98, 0.92, 6.95], fov: 68 },
  { id: 'toilet', cam: [2.42, 1.38, 5.95], target: [1.98, 0.88, 4.98], fov: 62 },
];

const LIGHTING_PRESETS = {
  day: {
    bg: 0xdbe7f3,
    exposure: 0.98,
    envIntensity: 0.60,
    hemiSky: 0xf4f8ff,
    hemiGround: 0xeceae5,
    hemiInt: 0.68,
    sunColor: 0xfff6e8,
    sunInt: 1.65,
    sunPos: [11.5, 11.0, -10.5],
    fillColor: 0xd8e8ff,
    fillInt: 0.36,
    fillPos: [-4.0, 6.5, -10.0],
    loungeGlow: 0.18,
    loungeColor: 0xffe0b2,
    kitchenGlow: 0.16,
    kitchenColor: 0xffe4bc,
    hallGlow: 0.08,
  },
  golden: {
    bg: 0xebd3b6,
    exposure: 1.00,
    envIntensity: 0.62,
    hemiSky: 0xffe6c7,
    hemiGround: 0xdccbb8,
    hemiInt: 0.58,
    sunColor: 0xffcb88,
    sunInt: 2.15,
    sunPos: [14.5, 5.2, -11.0],
    fillColor: 0xb9d1f2,
    fillInt: 0.28,
    fillPos: [-4.0, 6.0, -9.0],
    loungeGlow: 0.58,
    loungeColor: 0xffca86,
    kitchenGlow: 0.50,
    kitchenColor: 0xffd296,
    hallGlow: 0.25,
  },
  evening: {
    bg: 0x182235,
    exposure: 1.12,
    envIntensity: 0.45,
    hemiSky: 0x3b4f73,
    hemiGround: 0x382c22,
    hemiInt: 0.34,
    sunColor: 0x7394c9,
    sunInt: 0.28,
    sunPos: [10.0, 12.0, -10.0],
    fillColor: 0x45608a,
    fillInt: 0.18,
    fillPos: [-5.0, 7.0, -8.0],
    loungeGlow: 1.55,
    loungeColor: 0xffb96e,
    kitchenGlow: 1.40,
    kitchenColor: 0xffc27a,
    hallGlow: 0.72,
  },
  night: {
    bg: 0x070b14,
    exposure: 1.16,
    envIntensity: 0.52,
    hemiSky: 0x162038,
    hemiGround: 0x2f2014,
    hemiInt: 0.18,
    sunColor: 0x3c5482,
    sunInt: 0.12,
    sunPos: [9.0, 12.0, -11.0],
    fillColor: 0x202d47,
    fillInt: 0.08,
    fillPos: [-5.0, 7.0, -9.0],
    loungeGlow: 2.45,
    loungeColor: 0xffad52,
    kitchenGlow: 1.95,
    kitchenColor: 0xffb158,
    hallGlow: 1.55,
  },
};

async function fetchJSON(url, fallback = null) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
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
    { initUI },
    { buildGridAndCompassOverlay, createPinManager, findRoomAndWallDistances, formatPinText },
    { createApartmentEnvMap },
  ] = await Promise.all([
    import(`./apartment-builder.js${assetVersion}`),
    import(`./additions-builder.js${assetVersion}`),
    import(`./ui.js${assetVersion}`),
    import(`./interaction-tools.js${assetVersion}`),
    import(`./materials.js${assetVersion}`),
  ]);

  const container = document.getElementById('canvas-container');
  const loadingOverlay = document.getElementById('loading-overlay');

  const [dimensions, baseData, manifest, shoppingDataInitial] = await Promise.all([
    fetchJSON('./dimensions.json', {}),
    fetchJSON('./scenes/base.json', {}),
    fetchJSON('./scenes/manifest.json', {
      default_version: 'plan-v1',
      versions: [
        { id: 'base', name: 'Basis (Opgeleverd)', file: null, is_base: true },
        { id: 'plan-v1', name: 'Mijn Plan v1', file: './scenes/plan-v1.json' },
      ],
    }),
    fetchJSON('./shopping_list.json', { items: [] }),
  ]);

  let shoppingData = shoppingDataInitial;
  if (location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    try {
      const savedShopping = localStorage.getItem(SHOPPING_STORAGE_KEY);
      if (savedShopping) {
        const parsed = JSON.parse(savedShopping);
        if (parsed && Array.isArray(parsed.items)) {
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

  // Renderer
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);

  // Scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(LIGHTING_PRESETS.day.bg);

  // Cameras
  const aspect = window.innerWidth / window.innerHeight;
  const perspCam = new THREE.PerspectiveCamera(50, aspect, 0.05, 120);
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

  // Lighting & PMREM Environment
  const hemi = new THREE.HemisphereLight(0xf0f6ff, 0xcab79e, 0.82);
  scene.add(hemi);

  const dirLight = new THREE.DirectionalLight(0xfff7ea, 1.85);
  dirLight.position.set(11.5, 11.0, -10.5);
  dirLight.target.position.set(4.5, 1.0, 4.0);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 36;
  dirLight.shadow.camera.left = -6.8;
  dirLight.shadow.camera.right = 6.8;
  dirLight.shadow.camera.top = 6.8;
  dirLight.shadow.camera.bottom = -6.8;
  dirLight.shadow.bias = -0.0003;
  dirLight.shadow.normalBias = 0.018;
  scene.add(dirLight);
  scene.add(dirLight.target);

  const fillLight = new THREE.DirectionalLight(0xd6e8ff, 0.45);
  fillLight.position.set(-4.0, 6.5, -10.0);
  scene.add(fillLight);

  const loungeBounceLight = new THREE.PointLight(0xffe0b2, 0.22, 8.2, 1.6);
  loungeBounceLight.position.set(7.2, 2.32, 2.45);
  scene.add(loungeBounceLight);

  const kitchenBounceLight = new THREE.PointLight(0xffe4bc, 0.20, 7.2, 1.6);
  kitchenBounceLight.position.set(7.35, 2.34, 6.15);
  scene.add(kitchenBounceLight);

  const hallBounceLight = new THREE.PointLight(0xffb158, 0.08, 6.8, 1.65);
  hallBounceLight.position.set(3.55, 2.38, 4.95);
  scene.add(hallBounceLight);

  let envHandle = null;
  function updateEnvironment(mood) {
    if (envHandle) {
      envHandle.dispose();
      envHandle = null;
    }
    envHandle = createApartmentEnvMap(renderer, mood);
    scene.environment = envHandle.envMap;
  }

  // Build Apartment
  const apartment = buildApartment(dimensions);
  scene.add(apartment.group);

  const defaultVerId = manifest.default_version || 'plan-v1';
  let additions = buildAdditions(versionScenes[defaultVerId], shoppingData, baseData);
  scene.add(additions.group);

  const gridOverlay = buildGridAndCompassOverlay();
  scene.add(gridOverlay.group);
  const pinManager = createPinManager(scene);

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

  // State
  const state = {
    lang: initialLang,
    mode: defaultVerId === 'base' ? 'base' : 'new',
    activeVersionId: defaultVerId,
    lastNonBaseVersionId: defaultVerId === 'base' ? 'plan-v1' : defaultVerId,
    versions: manifest.versions || [],
    cameraMode: 'dollhouse', // 'dollhouse' | 'plan' | 'walkthrough'
    lightingMood: 'day', // 'day' | 'golden' | 'evening'
    activePhotoView: null,
    photoViews: PHOTO_VIEWS,
    cutaway: false,
    hideCeiling: true,
    showDimensions: false,
    showGrid: true,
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

  function applyLightingMood(mood) {
    const key = LIGHTING_PRESETS[mood] ? mood : 'day';
    const p = LIGHTING_PRESETS[key];
    state.lightingMood = key;
    scene.background.setHex(p.bg);
    renderer.toneMappingExposure = p.exposure;
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = p.envIntensity;
    }
    hemi.color.setHex(p.hemiSky);
    hemi.groundColor.setHex(p.hemiGround);
    hemi.intensity = p.hemiInt;
    dirLight.color.setHex(p.sunColor);
    dirLight.intensity = p.sunInt;
    dirLight.position.set(...p.sunPos);
    fillLight.color.setHex(p.fillColor);
    fillLight.intensity = p.fillInt;
    fillLight.position.set(...p.fillPos);
    loungeBounceLight.intensity = p.loungeGlow;
    if (p.loungeColor) loungeBounceLight.color.setHex(p.loungeColor);
    kitchenBounceLight.intensity = p.kitchenGlow;
    if (p.kitchenColor) kitchenBounceLight.color.setHex(p.kitchenColor);
    hallBounceLight.intensity = p.hallGlow ?? 0.08;
    updateEnvironment(key);
    apartment.setLightingMood?.(key);
    additions.setLightingMood?.(key);
  }

  applyLightingMood(state.lightingMood);
  apartment.ceilingGroup.visible = !state.hideCeiling;
  additions.group.visible = state.activeVersionId !== 'base';
  gridOverlay.setVisible(state.showGrid);

  const listeners = { statechange: [], itemselect: [], toast: [], compass: [] };
  function emit(event, payload) {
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

  function rebuildActiveAdditions() {
    if (additions) {
      scene.remove(additions.group);
      additions.dispose();
    }
    const activeScene = state.activeVersionId === 'base' ? null : versionScenes[state.activeVersionId];
    additions = buildAdditions(activeScene, shoppingData, baseData);
    additions.group.visible = state.activeVersionId !== 'base';
    Object.entries(state.layers).forEach(([k, v]) => additions.setLayerVisible(k, v));
    additions.setLightingMood?.(state.lightingMood);
    scene.add(additions.group);
  }

  // Walkthrough state
  const walkKeys = new Set();
  let isWalkDragging = false;
  let walkYaw = 0;
  let walkPitch = 0;

  // Controller API
  const controller = {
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
      rebuildActiveAdditions();
      emit('itemselect', null);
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
      state.cameraMode = mode;
      state.activePhotoView = null;
      if (mode === 'plan') {
        activeCam = orthoCam;
        controls.enabled = true;
        controls.object = orthoCam;
        orthoCam.position.set(4.46, 18.0, 3.97);
        controls.target.set(4.46, 0, 3.97);
        controls.enableRotate = false;
        controls.update();
        apartment.ceilingGroup.visible = false;
        if (apartment.exteriorGroup) apartment.exteriorGroup.visible = false;
      } else if (mode === 'walkthrough') {
        activeCam = perspCam;
        perspCam.fov = 52;
        perspCam.updateProjectionMatrix();
        controls.enabled = false;
        perspCam.position.set(7.00, 1.70, 3.80);
        walkYaw = 0;
        walkPitch = 0;
        perspCam.rotation.order = 'YXZ';
        perspCam.rotation.set(walkPitch, walkYaw, 0);
        apartment.ceilingGroup.visible = !state.hideCeiling;
        if (apartment.exteriorGroup) apartment.exteriorGroup.visible = true;
      } else {
        state.cameraMode = 'dollhouse';
        activeCam = perspCam;
        perspCam.fov = 50;
        perspCam.updateProjectionMatrix();
        controls.enabled = true;
        controls.object = perspCam;
        controls.enableRotate = true;
        controls.update();
        apartment.ceilingGroup.visible = !state.hideCeiling;
        if (apartment.exteriorGroup) apartment.exteriorGroup.visible = true;
      }
      emit('statechange', controller.getState());
    },
    setLightingMood(mood) {
      applyLightingMood(mood);
      emit('statechange', controller.getState());
    },
    setPhotoView(viewId) {
      const view = PHOTO_VIEWS.find((v) => v.id === viewId);
      if (!view) return;
      state.cameraMode = 'dollhouse';
      state.activePhotoView = view.id;
      activeCam = perspCam;
      perspCam.fov = view.fov || 52;
      perspCam.updateProjectionMatrix();
      controls.enabled = true;
      controls.object = perspCam;
      controls.enableRotate = true;
      if (state.cutaway) controller.setCutaway(false);
      state.hideCeiling = false;
      apartment.ceilingGroup.visible = true;
      if (apartment.exteriorGroup) apartment.exteriorGroup.visible = true;
      state.showGrid = false;
      gridOverlay.setVisible(false);
      perspCam.position.set(...view.cam);
      controls.target.set(...view.target);
      controls.update();
      emit('statechange', controller.getState());
    },
    captureSnapshot() {
      const prevGrid = state.showGrid;
      if (prevGrid) gridOverlay.setVisible(false);
      renderer.render(scene, activeCam);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      if (prevGrid) gridOverlay.setVisible(true);
      const link = document.createElement('a');
      const viewTag = state.activePhotoView || state.cameraMode || '3d';
      link.download = `de-putte-91-${viewTag}-${state.lightingMood}.png`;
      link.href = dataUrl;
      link.click();
      showToast(state.lang === 'en' ? '3D render saved as PNG' : '3D-render opgeslagen als PNG');
    },
    setCutaway(bool) {
      state.cutaway = Boolean(bool);
      apartment.cutawayWalls.forEach((w) => {
        w.scale.y = state.cutaway ? 0.35 : 1.0;
        w.position.y = state.cutaway
          ? (w.geometry.parameters.height * 0.35) * 0.5
          : w.geometry.parameters.height * 0.5;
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
    setShowGrid(bool) {
      state.showGrid = Boolean(bool);
      gridOverlay.setVisible(state.showGrid);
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
      const nextDeg = (((item.rotation_deg || 0) + deltaDeg) % 360 + 360) % 360;
      item.rotation_deg = Math.round(nextDeg * 10) / 10;
      obj.rotation.y = (item.rotation_deg * Math.PI) / 180;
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
      const nx = Math.round(((pos.x || 0) + dx) * 100) / 100;
      const nz = Math.round(((pos.z || 0) + dz) * 100) / 100;
      item.position_m = { x: nx, y: pos.y || 0, z: nz };
      obj.position.set(nx, pos.y || 0, nz);
      state.hasUnsavedChanges = true;
      state.saveStatus = null;
      controller.focusItem(item.id);
      scheduleAutoSave();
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
      const validLayers = ['flooring', 'wall_paint', 'kitchen_appliances', 'furniture', 'lighting'];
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
          const validLayers = ['flooring', 'wall_paint', 'kitchen_appliances', 'furniture', 'lighting'];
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
    if (key === 'b') {
      controller.toggleMode();
    } else if (key === 'g') {
      controller.setShowGrid(!state.showGrid);
    } else if (key === 'p') {
      controller.setPinMode(!state.pinMode);
    } else if (key === 'm') {
      controller.setMoveMode(!state.moveMode);
    } else if (key === 'r' && state.selectedItemId && state.activeVersionId !== 'base') {
      controller.rotateSelectedItem(e.shiftKey ? -90 : 90);
    } else if (key === 'escape') {
      controller.setPinMode(false);
      controller.setMoveMode(false);
      controller.clearSelection();
    } else if (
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
        return;
      }

      if (!state.pinMode && !e.shiftKey && state.activeVersionId !== 'base') {
        updatePointer(e);
        const hits = raycaster.intersectObjects(additions.group.children, true).filter((h) => isObjectVisible(h.object));
        if (hits.length > 0 && isDraggableHit(hits[0])) {
          const hitId = hits[0].object.userData.sceneItemId;
          if (state.moveMode || hitId === state.selectedItemId) {
            const obj = additions.itemMeshes.get(hitId);
            const sceneItem = state.activeSceneData?.items?.find((it) => it.id === hitId);
            if (obj && sceneItem && raycaster.ray.intersectPlane(floorPlane, floorHit)) {
              dragState = {
                id: hitId,
                obj,
                sceneItem,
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

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (state.cameraMode === 'walkthrough' && isWalkDragging) {
      walkYaw -= e.movementX * 0.003;
      walkPitch = Math.max(-1.2, Math.min(1.2, walkPitch - e.movementY * 0.003));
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

    if (state.activeVersionId === 'base') return;
    const hits = raycaster.intersectObjects(additions.group.children, true).filter((h) => isObjectVisible(h.object));
    if (hits.length > 0 && hits[0].object.userData?.sceneItemId) {
      controller.focusItem(hits[0].object.userData.sceneItemId);
    } else {
      controller.clearSelection();
    }
  });

  // Resize
  window.addEventListener('resize', () => {
    const a = window.innerWidth / window.innerHeight;
    perspCam.aspect = a;
    perspCam.updateProjectionMatrix();
    orthoCam.left = -orthoSize * a;
    orthoCam.right = orthoSize * a;
    orthoCam.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Animation Loop
  const clock = new THREE.Clock();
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

    renderer.render(scene, activeCam);
  }
  animate();

  // Initialize UI & hide loading overlay
  try {
    initUI(controller);
  } catch (err) {
    console.warn('UI initialization skipped or failed:', err);
  }

  // Optional URL query parameters
  const params = new URLSearchParams(window.location.search);
  const urlMode = params.get('mode');
  if (urlMode === 'base' || urlMode === 'new') {
    controller.setMode(urlMode);
  }
  const urlLight = params.get('light');
  if (urlLight && LIGHTING_PRESETS[urlLight]) {
    controller.setLightingMood(urlLight);
  }
  const urlPreset = params.get('preset');
  if (PHOTO_VIEWS.some((v) => v.id === urlPreset)) {
    controller.setPhotoView(urlPreset);
  } else if (urlPreset === 'plan') {
    controller.setCameraMode('plan');
  } else if (urlPreset === 'dollhouse') {
    controller.setCameraMode('dollhouse');
  }
  if (params.get('dims') === '1') {
    controller.setShowDimensions(true);
  }
  if (params.get('ui') === '0') {
    const uiRoot = document.getElementById('ui-root');
    if (uiRoot) uiRoot.style.display = 'none';
    if (params.get('grid') !== '1') {
      controller.setShowGrid(false);
    }
  }

  if (loadingOverlay) loadingOverlay.style.display = 'none';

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
      './app/materials.js',
      './app/apartment-builder.js',
      './app/additions-builder.js',
      './app/interaction-tools.js',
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
