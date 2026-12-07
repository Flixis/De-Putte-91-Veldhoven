import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildApartment } from './apartment-builder.js';
import { buildAdditions } from './additions-builder.js';
import { initUI } from './ui.js';

const ROOMS = [
  { id: '01', name: '01 woonkamer', center: [7.20, 1.20, 3.60], cam: [6.00, 2.20, 1.20] },
  { id: '02', name: '02 slaapkamer', center: [1.50, 1.00, 2.35], cam: [1.50, 2.20, 4.20] },
  { id: '03', name: '03 slaapkamer', center: [4.20, 1.00, 1.75], cam: [4.20, 2.20, 3.10] },
  { id: '04', name: '04 hal', center: [3.60, 1.00, 5.20], cam: [3.60, 2.10, 7.20] },
  { id: '05', name: '05 badk.', center: [4.85, 1.00, 5.80], cam: [4.60, 2.10, 6.40] },
  { id: '06', name: '06 toilet', center: [2.15, 0.90, 5.44], cam: [2.50, 1.90, 5.50] },
  { id: '07', name: '07 techniek', center: [0.80, 1.00, 6.60], cam: [1.20, 2.10, 7.20] },
  { id: '08', name: '08 berging', center: [2.10, 1.00, 7.05], cam: [2.30, 2.10, 7.40] },
  { id: '09', name: '09 balkon', center: [7.20, 0.80, -0.82], cam: [7.20, 2.20, -2.50] },
];

async function fetchJSON(url, fallback = null) {
  try {
    const res = await fetch(url);
    if (!res.ok) return fallback;
    return await res.json();
  } catch {
    return fallback;
  }
}

async function init() {
  const container = document.getElementById('canvas-container');
  const loadingOverlay = document.getElementById('loading-overlay');

  const [dimensions, baseData, newStarterData, shoppingData] = await Promise.all([
    fetchJSON('./dimensions.json', {}),
    fetchJSON('./scenes/base.json', {}),
    fetchJSON('./scenes/new-starter.json', { items: [] }),
    fetchJSON('./shopping_list.json', { items: [] }),
  ]);

  // Renderer
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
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

  // Build Apartment & Additions
  const apartment = buildApartment(dimensions);
  scene.add(apartment.group);

  const additions = buildAdditions(newStarterData, shoppingData);
  scene.add(additions.group);

  // State
  const state = {
    mode: 'new', // 'base' | 'new'
    cameraMode: 'orbit', // 'orbit' | 'ortho' | 'walk'
    cutaway: false,
    hideCeiling: true,
    layers: {
      flooring: true,
      curtains: true,
      appliances: true,
      furniture: true,
      lighting: true,
    },
    rooms: ROOMS,
    sceneData: { base: baseData, new: newStarterData },
    shoppingData,
    selectedItemId: null,
  };

  apartment.ceilingGroup.visible = !state.hideCeiling;

  // Event Emitter
  const listeners = { statechange: [], itemselect: [] };
  function emit(event, payload) {
    (listeners[event] || []).forEach((fn) => fn(payload));
  }

  // Walkthrough state
  const walkKeys = new Set();
  let isWalkDragging = false;
  let walkYaw = 0;
  let walkPitch = 0;

  // Controller API
  const controller = {
    getState() {
      return { ...state, layers: { ...state.layers } };
    },
    setMode(mode) {
      state.mode = mode === 'base' ? 'base' : 'new';
      additions.group.visible = state.mode === 'new';
      emit('statechange', controller.getState());
    },
    toggleMode() {
      controller.setMode(state.mode === 'base' ? 'new' : 'base');
    },
    setCameraMode(mode) {
      state.cameraMode = mode;
      if (mode === 'ortho') {
        activeCam = orthoCam;
        controls.object = orthoCam;
        orthoCam.position.set(4.46, 18.0, 3.97);
        controls.target.set(4.46, 0, 3.97);
        controls.enableRotate = false;
        controls.update();
      } else if (mode === 'walk') {
        activeCam = perspCam;
        controls.enabled = false;
        perspCam.position.set(4.46, 1.70, 5.20);
        walkYaw = 0;
        walkPitch = 0;
        perspCam.rotation.order = 'YXZ';
        perspCam.rotation.set(walkPitch, walkYaw, 0);
      } else {
        activeCam = perspCam;
        controls.enabled = true;
        controls.object = perspCam;
        controls.enableRotate = true;
        controls.update();
      }
      emit('statechange', controller.getState());
    },
    setCutaway(bool) {
      state.cutaway = Boolean(bool);
      apartment.cutawayWalls.forEach((w) => {
        w.scale.y = state.cutaway ? 0.35 : 1.0;
        w.position.y = state.cutaway ? (w.geometry.parameters.height * 0.35) * 0.5 : w.geometry.parameters.height * 0.5;
      });
      emit('statechange', controller.getState());
    },
    setHideCeiling(bool) {
      state.hideCeiling = Boolean(bool);
      apartment.ceilingGroup.visible = !state.hideCeiling;
      emit('statechange', controller.getState());
    },
    jumpToRoom(roomId) {
      const room = ROOMS.find((r) => r.id === roomId);
      if (!room) return;
      if (state.cameraMode === 'walk') {
        perspCam.position.set(room.cam[0], 1.70, room.cam[2]);
      } else {
        controller.setCameraMode('orbit');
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
      const mesh = additions.itemMeshes.get(id);
      if (mesh && state.cameraMode === 'orbit') {
        controls.target.copy(mesh.position);
        controls.update();
      }
      emit('itemselect', mesh ? mesh.userData.itemData : null);
      emit('statechange', controller.getState());
    },
    clearSelection() {
      state.selectedItemId = null;
      additions.highlightItem(null);
      emit('itemselect', null);
      emit('statechange', controller.getState());
    },
    on(event, handler) {
      if (listeners[event]) listeners[event].push(handler);
    },
  };

  // Keyboard & Pointer Events
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'b' || e.key === 'B') {
      controller.toggleMode();
    }
    walkKeys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => walkKeys.delete(e.key.toLowerCase()));

  let pointerDownPos = { x: 0, y: 0 };
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
    if (state.cameraMode === 'walk') isWalkDragging = true;
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (state.cameraMode === 'walk' && isWalkDragging) {
      walkYaw -= e.movementX * 0.003;
      walkPitch = Math.max(-1.2, Math.min(1.2, walkPitch - e.movementY * 0.003));
      perspCam.rotation.set(walkPitch, walkYaw, 0);
    }
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    isWalkDragging = false;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (dist > 5 || state.mode !== 'new') return;

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, activeCam);
    const hits = raycaster.intersectObjects(additions.group.children, true);
    if (hits.length > 0 && hits[0].object.userData.itemId) {
      controller.focusItem(hits[0].object.userData.itemId);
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

    if (state.cameraMode === 'walk') {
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

    renderer.render(scene, activeCam);
  }
  animate();

  // Initialize UI & hide loading overlay
  try {
    initUI(controller);
  } catch (err) {
    console.warn('UI initialization skipped or failed:', err);
  }

  // Optional URL query parameters for automated visual inspection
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
    perspCam.position.set(7.25, 1.45, 4.65);
    controls.target.set(7.25, 1.15, 7.90);
    controls.update();
  } else if (urlPreset === 'plan') {
    controller.setCameraMode('plan');
  } else if (urlPreset === 'dollhouse') {
    controller.setCameraMode('dollhouse');
  }
  if (params.get('ui') === '0') {
    const uiRoot = document.getElementById('ui-root');
    if (uiRoot) uiRoot.style.display = 'none';
  }

  if (loadingOverlay) loadingOverlay.style.display = 'none';
}

init();
