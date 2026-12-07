import * as THREE from 'three';

const DEFAULT_LAYERS = ['flooring', 'curtains', 'appliances', 'furniture', 'lighting'];

/**
 * Creates a procedural 3D mesh for a scene item based on its category/type.
 */
function createItemMesh(item, shoppingMap) {
  const shop = (item.shoppingId && shoppingMap.get(item.shoppingId)) || shoppingMap.get(item.id) || {};
  const merged = { ...shop, ...item };
  const size = merged.size || [0.8, 0.8, 0.8];
  const [w, h, d] = size;
  const color = merged.color || '#c8bfb2';

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: merged.roughness ?? 0.65,
    metalness: merged.metalness ?? 0.05,
  });

  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = merged.layer !== 'flooring';
  mesh.receiveShadow = true;

  const pos = merged.position || [0, h * 0.5, 0];
  mesh.position.set(pos[0], pos[1], pos[2]);
  if (merged.rotationY) {
    mesh.rotation.y = merged.rotationY;
  }

  mesh.userData.itemId = merged.id;
  mesh.userData.itemData = merged;
  mesh.userData.baseColor = mat.color.clone();

  return mesh;
}

/**
 * Builds the View New additions scene graph from sceneData and shoppingData.
 */
export function buildAdditions(sceneData = null, shoppingData = null) {
  const group = new THREE.Group();
  group.name = 'AdditionsNew';

  const layerGroups = {};
  for (const name of DEFAULT_LAYERS) {
    const lg = new THREE.Group();
    lg.name = `Layer_${name}`;
    layerGroups[name] = lg;
    group.add(lg);
  }

  const shoppingMap = new Map();
  const shopItems = Array.isArray(shoppingData) ? shoppingData : (shoppingData?.items || []);
  for (const s of shopItems) {
    if (s.id) shoppingMap.set(s.id, s);
  }

  const itemMeshes = new Map();
  const items = sceneData?.items || sceneData?.additions || [];

  for (const item of items) {
    const layerName = DEFAULT_LAYERS.includes(item.layer) ? item.layer : 'furniture';
    const mesh = createItemMesh(item, shoppingMap);
    layerGroups[layerName].add(mesh);
    if (item.id) {
      itemMeshes.set(item.id, mesh);
    }
  }

  let highlightedId = null;

  function highlightItem(id) {
    if (highlightedId && itemMeshes.has(highlightedId)) {
      const prev = itemMeshes.get(highlightedId);
      prev.material.emissive.setHex(0x000000);
    }
    highlightedId = id || null;
    if (highlightedId && itemMeshes.has(highlightedId)) {
      const curr = itemMeshes.get(highlightedId);
      curr.material.emissive.setHex(0x2a4a6e);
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
