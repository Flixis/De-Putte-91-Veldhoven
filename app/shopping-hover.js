import * as THREE from 'three';

/**
 * Hover marker for the 3D scene, styled after the bedroom-redesign 3D page:
 * a small dark disc with an amber ring sits on the item under the pointer, and a
 * one-line label (name · price) slides out to its right. Nothing is drawn at rest.
 * Click-to-select is handled in main.js and works with or without this marker.
 */

function isChainVisible(obj) {
  for (let cur = obj; cur; cur = cur.parent) {
    if (cur.visible === false) return false;
  }
  return true;
}

function formatEuro(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  return `€ ${n.toFixed(2).replace('.', ',')}`;
}

/** "Open Boekenkast 4×4 (KALLAX maat, …)" -> "Open Boekenkast 4×4" */
function shortName(name) {
  return name.replace(/\s*\([^()]*\)\s*$/, '') || name;
}

/**
 * Point the circle sits on: the middle of the item. For L-shaped or hollow pieces, where
 * the middle is empty space, fall back to the middle of the item's largest part.
 */
function findAnchor(itemRoot, camera, raycaster) {
  const center = new THREE.Box3().setFromObject(itemRoot).getCenter(new THREE.Vector3());
  const screen = center.clone().project(camera);
  raycaster.setFromCamera(new THREE.Vector2(screen.x, screen.y), camera);
  if (raycaster.intersectObject(itemRoot, true).length > 0) return center;

  let best = center;
  let bestVolume = 0;
  itemRoot.traverse((child) => {
    if (!child.isMesh) return;
    const box = new THREE.Box3().setFromObject(child);
    const size = box.getSize(new THREE.Vector3());
    const volume = size.x * size.y * size.z;
    if (volume > bestVolume) {
      bestVolume = volume;
      best = box.getCenter(new THREE.Vector3());
    }
  });
  return best;
}

export function createShoppingHoverLayer() {
  const root = document.createElement('div');
  root.className = 'item-pin';
  root.setAttribute('aria-hidden', 'true');
  const dot = document.createElement('span');
  dot.className = 'item-pin-dot';
  const label = document.createElement('span');
  label.className = 'item-pin-label';
  root.append(dot, label);
  document.body.appendChild(root);

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let target = null; // { id, shop, root, anchor }
  let lastTargetId = null;
  let canvas = null; // the 3D canvas, taken from the pointer events

  function clearTarget() {
    target = null;
    lastTargetId = null;
    root.classList.remove('is-visible');
  }

  function showTarget(next, camera) {
    target = next;
    lastTargetId = next.id;
    const shop = target.shop;
    const name = shortName(shop.name || shop.id);
    const price = Number(shop.price_eur) > 0 ? formatEuro(shop.price_eur) : '';
    label.textContent = price ? `${name} · ${price}` : name;
    target.anchor = findAnchor(target.root, camera, raycaster);
    update(0, camera);
    root.classList.add('is-visible');
  }

  /**
   * Call from the canvas pointermove handler.
   * `additions` is the active scene build; `pointerEnabled` is false in legacy mode, while dragging or walking.
   */
  function handlePointer(e, camera, additions, pointerEnabled) {
    if (!pointerEnabled || !camera || !additions) {
      clearTarget();
      return;
    }
    canvas = e.target;
    const rect = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster
      .intersectObjects(additions.group.children, true)
      .find((h) => h.object.userData?.shoppingItemId && isChainVisible(h.object));

    if (!hit) {
      clearTarget();
      return;
    }
    const id = hit.object.userData.shoppingItemId;
    const shop = hit.object.userData.shoppingItem;
    // Flooring covers the whole flat; it gets no hover marker.
    if (!shop || shop.layer === 'flooring' || shop.category === 'flooring') {
      clearTarget();
      return;
    }
    if (target && lastTargetId === id) return; // same item: keep the marker as it is

    // Climb to the top-level group of this item so the marker sits above the whole piece.
    let itemRoot = hit.object;
    while (itemRoot.parent && itemRoot.parent.userData?.shoppingItemId === id) itemRoot = itemRoot.parent;
    showTarget({ id, shop, root: itemRoot }, camera);
  }

  /** Per-frame: keep the circle on the hovered item and hide it if the item is hidden. */
  function update(_dt, camera) {
    if (!target) return;
    if (!isChainVisible(target.root)) {
      clearTarget();
      return;
    }
    if (!camera || !canvas) return;
    const p = target.anchor.clone().project(camera);
    const rect = canvas.getBoundingClientRect();
    const x = rect.left + (p.x * 0.5 + 0.5) * rect.width;
    const y = rect.top + (-p.y * 0.5 + 0.5) * rect.height;
    // Label goes right of the circle, or left of it when it would leave the screen
    root.classList.toggle('is-flipped', x + 30 + label.offsetWidth > document.documentElement.clientWidth);
    root.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  return {
    handlePointer,
    update,
    dispose() {
      clearTarget();
      root.remove();
    },
  };
}
