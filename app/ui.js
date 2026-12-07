/**
 * De Putte 91 — Type G1 Responsive Architectural HUD
 * Mounts into #ui-root and binds to the controller API from app/main.js.
 */

const LAYER_LABELS = {
  flooring: 'Flooring',
  kitchen_appliances: 'Kitchen Appliances',
  furniture: 'Furniture',
};

const CAMERA_MODES = [
  { id: 'dollhouse', label: '3D Dollhouse' },
  { id: 'plan', label: '2D Plan' },
  { id: 'walkthrough', label: 'Walkthrough' },
];

const FIT_LABELS = {
  fits: 'Fits',
  tight: 'Tight',
  estimate: 'Estimate',
  does_not_fit: 'Does Not Fit',
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEuro(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '€ 0';
  return `€ ${num.toLocaleString('nl-NL', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function getActiveShoppingItems(state) {
  const items = state?.shoppingData?.items;
  if (!Array.isArray(items)) return [];
  const layers = state?.layers || {};
  return items.filter((item) => {
    if (!item.layer) return true;
    return layers[item.layer] !== false;
  });
}

function computeTotal(items) {
  return items.reduce((sum, item) => sum + (Number(item.price_eur ?? item.price) || 0), 0);
}

function formatDimensions(item) {
  const dims = item?.dimensions_mm || item?.dimensions;
  if (dims && typeof dims === 'object') {
    const w = dims.w ?? dims.width ?? dims.W;
    const d = dims.d ?? dims.depth ?? dims.D;
    const h = dims.h ?? dims.height ?? dims.H;
    if (w != null && d != null && h != null) {
      return `${w} × ${d} × ${h} mm`;
    }
  }
  if (item?.width_mm != null && item?.depth_mm != null && item?.height_mm != null) {
    return `${item.width_mm} × ${item.depth_mm} × ${item.height_mm} mm`;
  }
  return '—';
}

export function initUI(controller) {
  const root = document.getElementById('ui-root');
  if (!root) {
    throw new Error('Missing #ui-root element for UI mounting.');
  }

  let drawerOpen = false;
  let currentSelection = null;

  root.innerHTML = `
    <header class="hud-panel hud-topbar" aria-label="Primary Controls">
      <div class="hud-brand">
        <h1 class="hud-title">De Putte 91 — Type G1</h1>
        <div class="hud-segmented" role="group" aria-label="View Mode">
          <button type="button" class="hud-btn" data-mode="base">Base (As-Delivered)</button>
          <button type="button" class="hud-btn" data-mode="new">
            View New <kbd class="hud-kbd">B</kbd>
          </button>
        </div>
      </div>

      <div class="hud-controls-group">
        <div class="hud-segmented" role="group" aria-label="Camera Mode">
          ${CAMERA_MODES.map(
            (m) =>
              `<button type="button" class="hud-btn" data-camera="${m.id}">${m.label}</button>`
          ).join('')}
        </div>

        <button type="button" class="hud-btn hud-btn-outline" data-toggle="cutaway" aria-pressed="false">
          Cutaway Walls
        </button>
        <button type="button" class="hud-btn hud-btn-outline" data-toggle="hideCeiling" aria-pressed="false">
          Hide Ceiling
        </button>

        <button type="button" class="hud-btn hud-btn-outline" data-action="toggle-drawer" aria-expanded="false">
          Shopping &amp; Budget <span class="hud-budget-pill" data-el="topbar-total">€ 0</span>
        </button>
      </div>
    </header>

    <aside class="hud-left-rail" aria-label="Rooms and Layers">
      <section class="hud-panel hud-section">
        <h2 class="hud-section-title">Rooms</h2>
        <div class="hud-room-list" data-el="room-list"></div>
      </section>

      <section class="hud-panel hud-section hud-layers-panel" data-el="layers-panel">
        <h2 class="hud-section-title">View New Layers</h2>
        <div class="hud-layer-list" data-el="layer-list"></div>
      </section>
    </aside>

    <aside class="hud-panel hud-drawer is-collapsed" data-el="drawer" aria-label="Shopping List and Budget">
      <div class="hud-drawer-header">
        <h2 class="hud-drawer-title">Shopping &amp; Budget</h2>
        <button type="button" class="hud-close-btn" data-action="close-drawer" aria-label="Close Shopping Drawer">&times;</button>
      </div>
      <div class="hud-drawer-body" data-el="shopping-list"></div>
      <div class="hud-drawer-footer">
        <span>Active Total</span>
        <span data-el="drawer-total">€ 0</span>
      </div>
    </aside>

    <section class="hud-panel hud-inspector is-hidden" data-el="inspector" aria-live="polite" aria-label="Product Inspector">
    </section>
  `;

  const el = {
    modeBtns: root.querySelectorAll('[data-mode]'),
    cameraBtns: root.querySelectorAll('[data-camera]'),
    cutawayBtn: root.querySelector('[data-toggle="cutaway"]'),
    ceilingBtn: root.querySelector('[data-toggle="hideCeiling"]'),
    drawerToggleBtn: root.querySelector('[data-action="toggle-drawer"]'),
    drawerCloseBtn: root.querySelector('[data-action="close-drawer"]'),
    topbarTotal: root.querySelector('[data-el="topbar-total"]'),
    roomList: root.querySelector('[data-el="room-list"]'),
    layersPanel: root.querySelector('[data-el="layers-panel"]'),
    layerList: root.querySelector('[data-el="layer-list"]'),
    drawer: root.querySelector('[data-el="drawer"]'),
    shoppingList: root.querySelector('[data-el="shopping-list"]'),
    drawerTotal: root.querySelector('[data-el="drawer-total"]'),
    inspector: root.querySelector('[data-el="inspector"]'),
  };

  function setDrawerOpen(open) {
    drawerOpen = open;
    el.drawer.classList.toggle('is-collapsed', !drawerOpen);
    el.drawerToggleBtn.setAttribute('aria-expanded', String(drawerOpen));
  }

  function renderRooms(rooms) {
    if (!Array.isArray(rooms) || rooms.length === 0) {
      el.roomList.innerHTML = '<span class="hud-text-muted">No rooms</span>';
      return;
    }
    el.roomList.innerHTML = rooms
      .map(
        (room) =>
          `<button type="button" class="hud-room-btn" data-room-id="${escapeHtml(room.id)}">${escapeHtml(
            room.label || room.id
          )}</button>`
      )
      .join('');
  }

  function renderLayers(state) {
    const isNew = state.mode === 'new';
    el.layersPanel.classList.toggle('is-hidden', !isNew);
    const layers = state.layers || {};
    const keys = Object.keys(layers);
    if (keys.length === 0) {
      el.layerList.innerHTML = '';
      return;
    }
    el.layerList.innerHTML = keys
      .map((key) => {
        const label = LAYER_LABELS[key] || key.replace(/_/g, ' ');
        const checked = layers[key] ? 'checked' : '';
        return `
          <label class="hud-checkbox-label">
            <input type="checkbox" data-layer="${escapeHtml(key)}" ${checked} />
            <span>${escapeHtml(label)}</span>
          </label>
        `;
      })
      .join('');
  }

  function renderShopping(state) {
    const activeItems = getActiveShoppingItems(state);
    const totalText = formatEuro(computeTotal(activeItems));
    el.topbarTotal.textContent = totalText;
    el.drawerTotal.textContent = totalText;

    if (activeItems.length === 0) {
      el.shoppingList.innerHTML =
        '<p class="hud-inspector-notes">No active items for the selected layers.</p>';
      return;
    }

    el.shoppingList.innerHTML = activeItems
      .map((item) => {
        const fitStatus = item.fit_status || 'estimate';
        const fitLabel = FIT_LABELS[fitStatus] || fitStatus;
        const isSelected = state.selectedItemId && state.selectedItemId === item.id;
        const price = formatEuro(item.price_eur ?? item.price);
        return `
          <button type="button" class="hud-shopping-item ${isSelected ? 'is-selected' : ''}" data-item-id="${escapeHtml(
            item.id
          )}">
            <div class="hud-item-top">
              <span class="hud-item-name">${escapeHtml(item.name)}</span>
              <span class="hud-item-price">${escapeHtml(price)}</span>
            </div>
            <div class="hud-item-meta">
              <span>${escapeHtml(item.room || '')}${item.category ? ` · ${escapeHtml(item.category)}` : ''}</span>
              <span class="hud-pill hud-pill--${escapeHtml(fitStatus)}">${escapeHtml(fitLabel)}</span>
            </div>
          </button>
        `;
      })
      .join('');
  }

  function renderInspector(payload) {
    currentSelection = payload;
    if (!payload || (!payload.shoppingItem && !payload.sceneItem)) {
      el.inspector.classList.add('is-hidden');
      el.inspector.innerHTML = '';
      return;
    }

    const item = payload.shoppingItem || payload.sceneItem;
    const fitStatus = item.fit_status || 'estimate';
    const fitLabel = FIT_LABELS[fitStatus] || fitStatus;
    const price = formatEuro(item.price_eur ?? item.price);
    const dims = formatDimensions(item);
    const storeUrl = item.url || item.store_url;

    el.inspector.classList.remove('is-hidden');
    el.inspector.innerHTML = `
      <div class="hud-inspector-header">
        <div>
          <h3 class="hud-inspector-title">${escapeHtml(item.name || item.label || 'Selected Item')}</h3>
          ${item.brand ? `<div class="hud-inspector-brand">${escapeHtml(item.brand)}</div>` : ''}
        </div>
        <button type="button" class="hud-close-btn" data-action="close-inspector" aria-label="Close Inspector">&times;</button>
      </div>

      <div class="hud-inspector-grid">
        <div class="hud-inspector-kv">
          <span class="hud-inspector-k">Dimensions (W × D × H)</span>
          <span class="hud-inspector-v">${escapeHtml(dims)}</span>
        </div>
        <div class="hud-inspector-kv">
          <span class="hud-inspector-k">Price</span>
          <span class="hud-inspector-v">${escapeHtml(price)}</span>
        </div>
      </div>

      <div class="hud-inspector-badges">
        <span class="hud-pill hud-pill--${escapeHtml(fitStatus)}">${escapeHtml(fitLabel)}</span>
        ${item.is_sample ? '<span class="hud-pill hud-pill--sample">Sample</span>' : ''}
      </div>

      ${item.fit_notes ? `<p class="hud-inspector-notes">${escapeHtml(item.fit_notes)}</p>` : ''}

      ${
        storeUrl
          ? `<a class="hud-store-link" href="${escapeHtml(storeUrl)}" target="_blank" rel="noopener">View in Store</a>`
          : ''
      }
    `;
  }

  function renderState(state) {
    el.modeBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === state.mode);
    });

    el.cameraBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.camera === state.cameraMode);
    });

    el.cutawayBtn.classList.toggle('is-active', Boolean(state.cutaway));
    el.cutawayBtn.setAttribute('aria-pressed', String(Boolean(state.cutaway)));

    el.ceilingBtn.classList.toggle('is-active', Boolean(state.hideCeiling));
    el.ceilingBtn.setAttribute('aria-pressed', String(Boolean(state.hideCeiling)));

    renderRooms(state.rooms);
    renderLayers(state);
    renderShopping(state);
  }

  // Event bindings
  el.modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => controller.setMode(btn.dataset.mode));
  });

  el.cameraBtns.forEach((btn) => {
    btn.addEventListener('click', () => controller.setCameraMode(btn.dataset.camera));
  });

  el.cutawayBtn.addEventListener('click', () => {
    const next = !controller.getState().cutaway;
    controller.setCutaway(next);
  });

  el.ceilingBtn.addEventListener('click', () => {
    const next = !controller.getState().hideCeiling;
    controller.setHideCeiling(next);
  });

  el.drawerToggleBtn.addEventListener('click', () => setDrawerOpen(!drawerOpen));
  el.drawerCloseBtn.addEventListener('click', () => setDrawerOpen(false));

  el.roomList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-room-id]');
    if (btn) controller.jumpToRoom(btn.dataset.roomId);
  });

  el.layerList.addEventListener('change', (e) => {
    const input = e.target.closest('input[data-layer]');
    if (input) controller.setLayerVisible(input.dataset.layer, input.checked);
  });

  el.shoppingList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-item-id]');
    if (btn) controller.focusItem(btn.dataset.itemId);
  });

  el.inspector.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="close-inspector"]')) {
      controller.clearSelection();
    }
  });

  controller.on('statechange', renderState);
  controller.on('itemselect', renderInspector);

  // Initial render
  renderState(controller.getState());
  if (currentSelection) renderInspector(currentSelection);
}
