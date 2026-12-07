/**
 * De Putte 91 — Type G1 Responsive Architectural HUD
 * Mounts into #ui-root and binds to the controller API from app/main.js.
 */

const I18N = {
  nl: {
    liveTitle: 'Automatisch bijwerken bij wijzigingen op localhost',
    versions: {
      base: 'Basis (Opgeleverd)',
      'plan-v1': 'Mijn Plan v1',
    },
    cameraModes: {
      dollhouse: '3D Overzicht',
      plan: '2D Plattegrond',
      walkthrough: 'Rondlopen',
    },
    toggles: {
      cutaway: 'Muren verlagen',
      hideCeiling: 'Plafond verbergen',
      showDimensions: 'Afmetingen',
      showGrid: 'Raster & Kompas',
      showGridTitle: 'Toon/verberg vloerraster (A-I, 1-8) en kompas',
      pinMode: 'Prik punt',
      pinModeTitle: 'Klik of Shift+Klik op de vloer om een locatie te kopiëren',
      moveMode: 'Verplaatsen',
      moveModeTitle: 'Sleep meubels over de vloer of druk op R om te draaien',
      save: 'Opslaan',
      saving: 'Opslaan…',
      saved: 'Opgeslagen ✓',
      copyJson: 'Kopieer JSON',
      shoppingBtn: 'Boodschappen & Budget',
    },
    roomsTitle: 'Ruimtes',
    noRooms: 'Geen ruimtes',
    rooms: {
      '01 woonkamer': '01 woonkamer',
      '02 slaapkamer': '02 slaapkamer',
      '03 slaapkamer': '03 slaapkamer',
      '04 hal': '04 hal',
      '05 badk.': '05 badk.',
      '06 toilet': '06 toilet',
      '07 techniek': '07 techniek',
      '08 berging': '08 berging',
    },
    layersTitle: 'Lagen',
    layersHint: 'Schakel lagen aan/uit om indeling en budget te vergelijken',
    categories: {
      flooring: 'Vloer',
      wall_paint: 'Muurverf',
      kitchen_appliances: 'Keukenapparatuur',
      furniture: 'Meubels',
    },
    fit: {
      fits: 'Past',
      tight: 'Krap',
      estimate: 'Schatting',
      does_not_fit: 'Past niet',
    },
    drawer: {
      title: 'Boodschappen & Budget',
      all: 'Alles',
      allRooms: 'Alle ruimtes',
      allStatuses: 'Alle statussen',
      priced: 'Met prijs',
      tbd: 'Prijs n.t.b.',
      free: 'Gratis / Eigen bezit',
      searchPlaceholder: 'Zoek op naam, winkel of categorie…',
      resetShort: 'Wis',
      resetFull: 'Filters wissen',
      baseEmpty:
        'Je bekijkt Basis (Opgeleverd). Kies een ontwerpversie om de boodschappenlijst en het budget te zien.',
      noItems: 'Nog geen producten in deze versie. Deel een productlink om items toe te voegen.',
      noMatches: 'Geen producten gevonden voor de huidige filters.',
      priceTbd: 'n.t.b.',
      activeTotal: 'Actief totaal',
      filteredLabel: (f, a) => `Gefilterd (${f} van ${a})`,
      activeTotalSub: (t) => `Actief totaal: ${t}`,
    },
    inspector: {
      fallbackTitle: 'Geselecteerd item',
      dimensions: 'Afmetingen (B × D × H)',
      price: 'Prijs',
      sample: 'Voorbeeld',
      copyPos: 'Kopieer positie',
      transformHint: 'Sleep meubel · R = 90° draaien · Pijltjes = 5 cm (Shift = 1 cm)',
      viewInStore: 'Bekijk in winkel',
    },
    pins: {
      copyAll: 'Kopieer alle',
      clearAll: 'Wis punten',
    },
    compass: {
      title: 'Noord = Balkonzijde',
      n: 'N',
      e: 'O',
      s: 'Z',
      w: 'W',
    },
  },
  en: {
    liveTitle: 'Auto-refresh on localhost changes',
    versions: {
      base: 'Base (As-Delivered)',
      'plan-v1': 'My Plan v1',
    },
    cameraModes: {
      dollhouse: '3D Overview',
      plan: '2D Floor Plan',
      walkthrough: 'Walkthrough',
    },
    toggles: {
      cutaway: 'Lower Walls',
      hideCeiling: 'Hide Ceiling',
      showDimensions: 'Dimensions',
      showGrid: 'Grid & Compass',
      showGridTitle: 'Toggle floor grid (A-I, 1-8) and compass',
      pinMode: 'Drop Pin',
      pinModeTitle: 'Click or Shift+Click the floor to copy a location',
      moveMode: 'Move',
      moveModeTitle: 'Drag furniture on the floor or press R to rotate',
      save: 'Save',
      saving: 'Saving…',
      saved: 'Saved ✓',
      copyJson: 'Copy JSON',
      shoppingBtn: 'Shopping & Budget',
    },
    roomsTitle: 'Rooms',
    noRooms: 'No rooms',
    rooms: {
      '01 woonkamer': '01 living room',
      '02 slaapkamer': '02 bedroom',
      '03 slaapkamer': '03 bedroom',
      '04 hal': '04 hallway',
      '05 badk.': '05 bath',
      '06 toilet': '06 toilet',
      '07 techniek': '07 utility',
      '08 berging': '08 storage',
    },
    layersTitle: 'Layers',
    layersHint: 'Toggle layers to compare layout and budget',
    categories: {
      flooring: 'Flooring',
      wall_paint: 'Wall Paint',
      kitchen_appliances: 'Kitchen Appliances',
      furniture: 'Furniture',
    },
    fit: {
      fits: 'Fits',
      tight: 'Tight',
      estimate: 'Estimate',
      does_not_fit: 'Does not fit',
    },
    drawer: {
      title: 'Shopping & Budget',
      all: 'All',
      allRooms: 'All rooms',
      allStatuses: 'All statuses',
      priced: 'Priced',
      tbd: 'Price TBD',
      free: 'Free / Owned',
      searchPlaceholder: 'Search by name, store, or category…',
      resetShort: 'Clear',
      resetFull: 'Clear filters',
      baseEmpty:
        'You are viewing Base (As-Delivered). Select a design version to view the shopping list and budget.',
      noItems: 'No products in this version yet. Share a product link to add items.',
      noMatches: 'No products match the current filters.',
      priceTbd: 'TBD',
      activeTotal: 'Active total',
      filteredLabel: (f, a) => `Filtered (${f} of ${a})`,
      activeTotalSub: (t) => `Active total: ${t}`,
    },
    inspector: {
      fallbackTitle: 'Selected item',
      dimensions: 'Dimensions (W × D × H)',
      price: 'Price',
      sample: 'Sample',
      copyPos: 'Copy position',
      transformHint: 'Drag item · R = rotate 90° · Arrows = 5 cm (Shift = 1 cm)',
      viewInStore: 'View in store',
    },
    pins: {
      copyAll: 'Copy all',
      clearAll: 'Clear pins',
    },
    compass: {
      title: 'North = Balcony side',
      n: 'N',
      e: 'E',
      s: 'S',
      w: 'W',
    },
  },
};

const CAMERA_MODES = [
  { id: 'dollhouse', label: '3D Overzicht' },
  { id: 'plan', label: '2D Plattegrond' },
  { id: 'walkthrough', label: 'Rondlopen' },
];

const CATEGORY_ORDER = ['kitchen_appliances', 'furniture', 'flooring', 'wall_paint'];

function getDict(lang) {
  return I18N[lang === 'en' ? 'en' : 'nl'];
}

function formatCategory(cat, lang = 'nl') {
  const t = getDict(lang);
  return t.categories[cat] || String(cat || '').replace(/_/g, ' ');
}

function formatRoomLabel(roomId, lang = 'nl') {
  const t = getDict(lang);
  return t.rooms[roomId] || roomId;
}

function extractRooms(item) {
  return String(item?.room || '')
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);
}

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
  if (!state || state.activeVersionId === 'base' || !state.activeSceneData) {
    return [];
  }
  const allItems = state?.shoppingData?.items;
  if (!Array.isArray(allItems)) return [];

  const referencedIds = new Set();
  if (state.activeSceneData.flooring?.shopping_item_id) {
    referencedIds.add(state.activeSceneData.flooring.shopping_item_id);
  }
  if (Array.isArray(state.activeSceneData.items)) {
    state.activeSceneData.items.forEach((it) => {
      if (it.shopping_item_id) referencedIds.add(it.shopping_item_id);
    });
  }

  const layers = state?.layers || {};
  return allItems.filter((item) => {
    if (!referencedIds.has(item.id)) return false;
    if (!item.layer) return true;
    return layers[item.layer] !== false;
  });
}

function computeTotal(items) {
  return items.reduce((sum, item) => {
    if (item.price_eur == null && item.price == null) return sum;
    const n = Number(item.price_eur ?? item.price);
    return Number.isFinite(n) ? sum + n : sum;
  }, 0);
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
  const shoppingFilter = {
    category: 'all',
    room: 'all',
    status: 'all',
    query: '',
  };

  root.innerHTML = `
    <header class="hud-panel hud-topbar" aria-label="Hoofdbediening">
      <div class="hud-brand">
        <h1 class="hud-title">De Putte 91 — Type G1</h1>
        <span class="hud-live-pill is-hidden" data-el="live-pill" title="Automatisch bijwerken bij wijzigingen op localhost">● Live</span>
        <div class="hud-segmented" role="group" aria-label="Ontwerpversies" data-el="version-list"></div>
      </div>

      <div class="hud-controls-group">
        <div class="hud-segmented" role="group" aria-label="Cameramodus">
          ${CAMERA_MODES.map(
            (m) =>
              `<button type="button" class="hud-btn" data-camera="${m.id}">${m.label}</button>`
          ).join('')}
        </div>

        <button type="button" class="hud-btn hud-btn-outline" data-toggle="cutaway" aria-pressed="false">
          Muren verlagen
        </button>
        <button type="button" class="hud-btn hud-btn-outline" data-toggle="hideCeiling" aria-pressed="false">
          Plafond verbergen
        </button>
        <button type="button" class="hud-btn hud-btn-outline" data-toggle="showDimensions" aria-pressed="false">
          Afmetingen
        </button>
        <button type="button" class="hud-btn hud-btn-outline" data-toggle="showGrid" aria-pressed="true" title="Toon/verberg vloerraster (A-I, 1-8) en kompas">
          Raster &amp; Kompas <kbd class="hud-kbd">G</kbd>
        </button>
        <button type="button" class="hud-btn hud-btn-outline" data-toggle="pinMode" aria-pressed="false" title="Klik of Shift+Klik op de vloer om een locatie te kopiëren">
          Prik punt <kbd class="hud-kbd">P</kbd>
        </button>
        <button type="button" class="hud-btn hud-btn-outline" data-toggle="moveMode" aria-pressed="false" title="Sleep meubels over de vloer of druk op R om te draaien">
          Verplaatsen <kbd class="hud-kbd">M</kbd>
        </button>
        <button type="button" class="hud-btn hud-btn-outline is-hidden" data-action="save-scene">
          Opslaan
        </button>

        <button type="button" class="hud-btn hud-btn-outline" data-action="toggle-drawer" aria-expanded="false">
          <span data-el="drawer-toggle-label">Boodschappen &amp; Budget</span> <span class="hud-budget-pill" data-el="topbar-total">€ 0</span>
        </button>
        <div class="hud-segmented" role="group" aria-label="Taal / Language" data-el="lang-switch">
          <button type="button" class="hud-btn" data-lang="nl">NL</button>
          <button type="button" class="hud-btn" data-lang="en">EN</button>
        </div>
      </div>
    </header>

    <aside class="hud-left-rail" aria-label="Ruimtes en lagen">
      <section class="hud-panel hud-section">
        <h2 class="hud-section-title" data-el="rooms-title">Ruimtes</h2>
        <div class="hud-room-list" data-el="room-list"></div>
      </section>

      <section class="hud-panel hud-section hud-layers-panel" data-el="layers-panel">
        <h2 class="hud-section-title" data-el="layers-title">Lagen</h2>
        <p class="hud-section-hint" data-el="layers-hint">Schakel lagen aan/uit om indeling en budget te vergelijken</p>
        <div class="hud-layer-list" data-el="layer-list"></div>
      </section>
    </aside>

    <aside class="hud-panel hud-drawer is-collapsed" data-el="drawer" aria-label="Boodschappenlijst en budget">
      <div class="hud-drawer-header">
        <h2 class="hud-drawer-title" data-el="drawer-title">Boodschappen &amp; Budget</h2>
        <button type="button" class="hud-close-btn" data-action="close-drawer" aria-label="Sluit boodschappenlijst">&times;</button>
      </div>
      <div class="hud-drawer-filters is-hidden" data-el="shopping-filters">
        <div class="hud-filter-pills" data-el="filter-categories" role="group" aria-label="Filter op categorie"></div>
        <div class="hud-filter-row">
          <select class="hud-filter-select" data-el="filter-room" aria-label="Filter op ruimte">
            <option value="all">Alle ruimtes</option>
          </select>
          <select class="hud-filter-select" data-el="filter-status" aria-label="Filter op prijs of status">
            <option value="all">Alle statussen</option>
            <option value="priced">Met prijs</option>
            <option value="tbd">Prijs n.t.b.</option>
            <option value="free">Gratis / Eigen bezit</option>
            <option value="fits">Past</option>
            <option value="tight">Krap</option>
            <option value="estimate">Schatting</option>
            <option value="does_not_fit">Past niet</option>
          </select>
        </div>
        <div class="hud-filter-search-row">
          <input type="search" class="hud-filter-input" data-el="filter-search" placeholder="Zoek op naam, winkel of categorie…" aria-label="Zoek in boodschappenlijst" />
          <button type="button" class="hud-btn hud-btn-outline hud-btn-sm is-hidden" data-action="reset-filters">Wis</button>
        </div>
      </div>
      <div class="hud-drawer-body" data-el="shopping-list"></div>
      <div class="hud-drawer-footer" data-el="drawer-footer">
        <div class="hud-drawer-footer-main">
          <span data-el="drawer-total-label">Actief totaal</span>
          <span data-el="drawer-total">€ 0</span>
        </div>
        <div class="hud-drawer-footer-sub is-hidden" data-el="drawer-total-sub"></div>
      </div>
    </aside>

    <section class="hud-panel hud-inspector is-hidden" data-el="inspector" aria-live="polite" aria-label="Productdetails">
    </section>

    <div class="hud-panel hud-pin-bar is-hidden" data-el="pin-bar" aria-label="Geprikte punten"></div>
    <div class="hud-toast is-hidden" data-el="toast" role="status" aria-live="polite"></div>

    <div class="hud-panel hud-compass" data-el="compass" aria-label="Kompas" title="Noord = Balkonzijde">
      <div class="hud-compass-dial" data-el="compass-dial">
        <span class="hud-compass-n" data-el="compass-n">N</span>
        <span class="hud-compass-o" data-el="compass-e">O</span>
        <span class="hud-compass-z" data-el="compass-s">Z</span>
        <span class="hud-compass-w" data-el="compass-w">W</span>
      </div>
    </div>
  `;

  const el = {
    versionList: root.querySelector('[data-el="version-list"]'),
    livePill: root.querySelector('[data-el="live-pill"]'),
    cameraBtns: root.querySelectorAll('[data-camera]'),
    cutawayBtn: root.querySelector('[data-toggle="cutaway"]'),
    ceilingBtn: root.querySelector('[data-toggle="hideCeiling"]'),
    dimsBtn: root.querySelector('[data-toggle="showDimensions"]'),
    gridBtn: root.querySelector('[data-toggle="showGrid"]'),
    pinBtn: root.querySelector('[data-toggle="pinMode"]'),
    moveBtn: root.querySelector('[data-toggle="moveMode"]'),
    saveBtn: root.querySelector('[data-action="save-scene"]'),
    pinBar: root.querySelector('[data-el="pin-bar"]'),
    toast: root.querySelector('[data-el="toast"]'),
    compassDial: root.querySelector('[data-el="compass-dial"]'),
    drawerToggleBtn: root.querySelector('[data-action="toggle-drawer"]'),
    drawerToggleLabel: root.querySelector('[data-el="drawer-toggle-label"]'),
    langBtns: root.querySelectorAll('[data-lang]'),
    drawerCloseBtn: root.querySelector('[data-action="close-drawer"]'),
    drawerTitle: root.querySelector('[data-el="drawer-title"]'),
    topbarTotal: root.querySelector('[data-el="topbar-total"]'),
    roomsTitle: root.querySelector('[data-el="rooms-title"]'),
    roomList: root.querySelector('[data-el="room-list"]'),
    layersPanel: root.querySelector('[data-el="layers-panel"]'),
    layersTitle: root.querySelector('[data-el="layers-title"]'),
    layersHint: root.querySelector('[data-el="layers-hint"]'),
    layerList: root.querySelector('[data-el="layer-list"]'),
    compass: root.querySelector('[data-el="compass"]'),
    compassN: root.querySelector('[data-el="compass-n"]'),
    compassE: root.querySelector('[data-el="compass-e"]'),
    compassS: root.querySelector('[data-el="compass-s"]'),
    compassW: root.querySelector('[data-el="compass-w"]'),
    drawer: root.querySelector('[data-el="drawer"]'),
    shoppingFilters: root.querySelector('[data-el="shopping-filters"]'),
    filterCategories: root.querySelector('[data-el="filter-categories"]'),
    filterRoom: root.querySelector('[data-el="filter-room"]'),
    filterStatus: root.querySelector('[data-el="filter-status"]'),
    filterSearch: root.querySelector('[data-el="filter-search"]'),
    resetFiltersBtn: root.querySelector('[data-action="reset-filters"]'),
    shoppingList: root.querySelector('[data-el="shopping-list"]'),
    drawerTotalLabel: root.querySelector('[data-el="drawer-total-label"]'),
    drawerTotal: root.querySelector('[data-el="drawer-total"]'),
    drawerTotalSub: root.querySelector('[data-el="drawer-total-sub"]'),
    inspector: root.querySelector('[data-el="inspector"]'),
  };

  function setDrawerOpen(open) {
    drawerOpen = open;
    el.drawer.classList.toggle('is-collapsed', !drawerOpen);
    el.drawerToggleBtn.setAttribute('aria-expanded', String(drawerOpen));
  }

  function renderRooms(rooms, lang = 'nl') {
    const t = getDict(lang);
    if (!Array.isArray(rooms) || rooms.length === 0) {
      el.roomList.innerHTML = `<span class="hud-text-muted">${escapeHtml(t.noRooms)}</span>`;
      return;
    }
    el.roomList.innerHTML = rooms
      .map(
        (room) =>
          `<button type="button" class="hud-room-btn" data-room-id="${escapeHtml(room.id)}">${escapeHtml(
            formatRoomLabel(room.id, lang)
          )}</button>`
      )
      .join('');
  }

  function renderLayers(state) {
    const lang = state.lang === 'en' ? 'en' : 'nl';
    const layers = state.layers || {};
    const keys = Object.keys(layers);
    const showLayers = state.activeVersionId !== 'base' && keys.length > 0;
    el.layersPanel.classList.toggle('is-hidden', !showLayers);
    if (!showLayers) {
      el.layerList.innerHTML = '';
      return;
    }
    el.layerList.innerHTML = keys
      .map((key) => {
        const label = formatCategory(key, lang);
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

  let lastRoomLang = null;
  let lastStatusLang = null;

  function renderShopping(state) {
    const lang = state.lang === 'en' ? 'en' : 'nl';
    const t = getDict(lang);
    const activeVer = (state.versions || []).find((v) => v.id === state.activeVersionId);
    const verName = activeVer ? (t.versions[activeVer.id] || activeVer.name) : '';
    if (el.drawerTitle) {
      el.drawerTitle.textContent = verName
        ? `${t.drawer.title} — ${verName}`
        : t.drawer.title;
    }

    const activeItems = getActiveShoppingItems(state);
    const activeTotal = computeTotal(activeItems);
    const activeTotalText = formatEuro(activeTotal);
    el.topbarTotal.textContent = activeTotalText;

    if (state.activeVersionId === 'base') {
      el.shoppingFilters.classList.add('is-hidden');
      el.drawerTotalLabel.textContent = t.drawer.activeTotal;
      el.drawerTotal.textContent = activeTotalText;
      el.drawerTotalSub.classList.add('is-hidden');
      el.shoppingList.innerHTML = `<p class="hud-inspector-notes">${escapeHtml(t.drawer.baseEmpty)}</p>`;
      return;
    }

    if (activeItems.length === 0) {
      el.shoppingFilters.classList.add('is-hidden');
      el.drawerTotalLabel.textContent = t.drawer.activeTotal;
      el.drawerTotal.textContent = activeTotalText;
      el.drawerTotalSub.classList.add('is-hidden');
      el.shoppingList.innerHTML = `<p class="hud-inspector-notes">${escapeHtml(t.drawer.noItems)}</p>`;
      return;
    }

    el.shoppingFilters.classList.remove('is-hidden');
    el.filterSearch.placeholder = t.drawer.searchPlaceholder;
    el.resetFiltersBtn.textContent = t.drawer.resetShort;

    // Category counts
    const catCounts = new Map();
    activeItems.forEach((item) => {
      const cat = item.category || item.layer || 'other';
      catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
    });
    if (shoppingFilter.category !== 'all' && !catCounts.has(shoppingFilter.category)) {
      shoppingFilter.category = 'all';
    }
    const sortedCats = Array.from(catCounts.keys()).sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a);
      const ib = CATEGORY_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, lang);
    });
    el.filterCategories.innerHTML = [
      `<button type="button" class="hud-filter-pill ${shoppingFilter.category === 'all' ? 'is-active' : ''}" data-filter-category="all">${escapeHtml(t.drawer.all)} (${activeItems.length})</button>`,
      ...sortedCats.map(
        (cat) =>
          `<button type="button" class="hud-filter-pill ${shoppingFilter.category === cat ? 'is-active' : ''}" data-filter-category="${escapeHtml(
            cat
          )}">${escapeHtml(formatCategory(cat, lang))} (${catCounts.get(cat)})</button>`
      ),
    ].join('');

    // Room options
    const roomSet = new Set();
    activeItems.forEach((item) => {
      extractRooms(item).forEach((r) => roomSet.add(r));
    });
    const sortedRooms = Array.from(roomSet).sort((a, b) => a.localeCompare(b, lang));
    if (shoppingFilter.room !== 'all' && !roomSet.has(shoppingFilter.room)) {
      shoppingFilter.room = 'all';
    }
    const nextRoomOptions = ['all', ...sortedRooms];
    const currentRoomOptions = Array.from(el.filterRoom.options).map((o) => o.value);
    if (
      lastRoomLang !== lang ||
      nextRoomOptions.length !== currentRoomOptions.length ||
      nextRoomOptions.some((v, idx) => v !== currentRoomOptions[idx])
    ) {
      el.filterRoom.innerHTML = [
        `<option value="all">${escapeHtml(t.drawer.allRooms)}</option>`,
        ...sortedRooms.map(
          (r) => `<option value="${escapeHtml(r)}">${escapeHtml(formatRoomLabel(r, lang))}</option>`
        ),
      ].join('');
      lastRoomLang = lang;
    }
    el.filterRoom.value = shoppingFilter.room;

    if (lastStatusLang !== lang) {
      el.filterStatus.innerHTML = [
        `<option value="all">${escapeHtml(t.drawer.allStatuses)}</option>`,
        `<option value="priced">${escapeHtml(t.drawer.priced)}</option>`,
        `<option value="tbd">${escapeHtml(t.drawer.tbd)}</option>`,
        `<option value="free">${escapeHtml(t.drawer.free)}</option>`,
        `<option value="fits">${escapeHtml(t.fit.fits)}</option>`,
        `<option value="tight">${escapeHtml(t.fit.tight)}</option>`,
        `<option value="estimate">${escapeHtml(t.fit.estimate)}</option>`,
        `<option value="does_not_fit">${escapeHtml(t.fit.does_not_fit)}</option>`,
      ].join('');
      lastStatusLang = lang;
    }
    el.filterStatus.value = shoppingFilter.status;

    const queryNorm = shoppingFilter.query.trim().toLowerCase();
    const filteredItems = activeItems.filter((item) => {
      const cat = item.category || item.layer || 'other';
      if (shoppingFilter.category !== 'all' && cat !== shoppingFilter.category) return false;
      if (shoppingFilter.room !== 'all' && !extractRooms(item).includes(shoppingFilter.room)) return false;

      const rawPrice = item.price_eur ?? item.price;
      const numPrice = rawPrice == null ? null : Number(rawPrice);
      if (shoppingFilter.status === 'priced' && !(numPrice != null && Number.isFinite(numPrice) && numPrice > 0)) {
        return false;
      }
      if (shoppingFilter.status === 'tbd' && rawPrice != null) {
        return false;
      }
      if (shoppingFilter.status === 'free' && !(numPrice != null && Number.isFinite(numPrice) && numPrice === 0)) {
        return false;
      }
      if (
        ['fits', 'tight', 'estimate', 'does_not_fit'].includes(shoppingFilter.status) &&
        (item.fit_status || 'estimate') !== shoppingFilter.status
      ) {
        return false;
      }

      if (queryNorm) {
        const roomLabels = extractRooms(item).map((r) => formatRoomLabel(r, lang)).join(' ');
        const haystack = [item.name, item.brand, item.store, item.room, roomLabels, formatCategory(cat, lang)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(queryNorm)) return false;
      }
      return true;
    });

    const hasActiveFilter =
      shoppingFilter.category !== 'all' ||
      shoppingFilter.room !== 'all' ||
      shoppingFilter.status !== 'all' ||
      queryNorm !== '';

    el.resetFiltersBtn.classList.toggle('is-hidden', !hasActiveFilter);

    if (hasActiveFilter) {
      el.drawerTotalLabel.textContent = t.drawer.filteredLabel(filteredItems.length, activeItems.length);
      el.drawerTotal.textContent = formatEuro(computeTotal(filteredItems));
      el.drawerTotalSub.textContent = t.drawer.activeTotalSub(activeTotalText);
      el.drawerTotalSub.classList.remove('is-hidden');
    } else {
      el.drawerTotalLabel.textContent = `${t.drawer.activeTotal} (${activeItems.length})`;
      el.drawerTotal.textContent = activeTotalText;
      el.drawerTotalSub.classList.add('is-hidden');
    }

    if (filteredItems.length === 0) {
      el.shoppingList.innerHTML = `
        <div class="hud-empty-state">
          <p class="hud-inspector-notes">${escapeHtml(t.drawer.noMatches)}</p>
          <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-action="reset-filters-empty">${escapeHtml(t.drawer.resetFull)}</button>
        </div>
      `;
      return;
    }

    el.shoppingList.innerHTML = filteredItems
      .map((item) => {
        const fitStatus = item.fit_status || 'estimate';
        const fitLabel = t.fit[fitStatus] || fitStatus;
        const isSelected = state.selectedItemId && state.selectedItemId === item.id;
        const price =
          item.price_eur == null && item.price == null
            ? t.drawer.priceTbd
            : formatEuro(item.price_eur ?? item.price);
        const catLabel = item.category || item.layer ? formatCategory(item.category || item.layer, lang) : '';
        const roomDisplay = extractRooms(item).map((r) => formatRoomLabel(r, lang)).join(', ');
        return `
          <button type="button" class="hud-shopping-item ${isSelected ? 'is-selected' : ''}" data-item-id="${escapeHtml(
            item.id
          )}">
            <div class="hud-item-top">
              <span class="hud-item-name">${escapeHtml(item.name)}</span>
              <span class="hud-item-price">${escapeHtml(price)}</span>
            </div>
            <div class="hud-item-meta">
              <span>${escapeHtml(roomDisplay)}${catLabel ? ` · ${escapeHtml(catLabel)}` : ''}</span>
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

    const lang = controller.getState().lang === 'en' ? 'en' : 'nl';
    const t = getDict(lang);
    const item = payload.shoppingItem || payload.sceneItem;
    const fitStatus = item.fit_status || 'estimate';
    const fitLabel = t.fit[fitStatus] || fitStatus;
    const price =
      item.price_eur == null && item.price == null
        ? t.drawer.priceTbd
        : formatEuro(item.price_eur ?? item.price);
    const dims = formatDimensions(item);
    const storeUrl = item.url || item.store_url;

    el.inspector.classList.remove('is-hidden');
    el.inspector.innerHTML = `
      <div class="hud-inspector-header">
        <div>
          <h3 class="hud-inspector-title">${escapeHtml(item.name || item.label || t.inspector.fallbackTitle)}</h3>
          ${item.brand ? `<div class="hud-inspector-brand">${escapeHtml(item.brand)}</div>` : ''}
        </div>
        <button type="button" class="hud-close-btn" data-action="close-inspector" aria-label="Close">&times;</button>
      </div>

      <div class="hud-inspector-grid">
        <div class="hud-inspector-kv">
          <span class="hud-inspector-k">${escapeHtml(t.inspector.dimensions)}</span>
          <span class="hud-inspector-v">${escapeHtml(dims)}</span>
        </div>
        <div class="hud-inspector-kv">
          <span class="hud-inspector-k">${escapeHtml(t.inspector.price)}</span>
          <span class="hud-inspector-v">${escapeHtml(price)}</span>
        </div>
      </div>

      <div class="hud-inspector-badges">
        <span class="hud-pill hud-pill--${escapeHtml(fitStatus)}">${escapeHtml(fitLabel)}</span>
        ${item.is_sample ? `<span class="hud-pill hud-pill--sample">${escapeHtml(t.inspector.sample)}</span>` : ''}
      </div>

      ${item.fit_notes ? `<p class="hud-inspector-notes">${escapeHtml(item.fit_notes)}</p>` : ''}

      ${
        payload.sceneItem && payload.sceneItem.id && payload.sceneItem.id !== 'flooring'
          ? `
        <div class="hud-transform-bar">
          <div class="hud-transform-coords">
            <span>x: ${(payload.sceneItem.position_m?.x ?? 0).toFixed(2)} m · z: ${(payload.sceneItem.position_m?.z ?? 0).toFixed(2)} m · ${Math.round(payload.sceneItem.rotation_deg || 0)}°</span>
          </div>
          <div class="hud-transform-actions">
            <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-rotate="-90">↺ 90°</button>
            <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-rotate="90">↻ 90°</button>
            <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-rotate="-15">↺ 15°</button>
            <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-rotate="15">↻ 15°</button>
            <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-action="copy-pos">${escapeHtml(t.inspector.copyPos)}</button>
          </div>
          <p class="hud-transform-hint">${escapeHtml(t.inspector.transformHint)}</p>
        </div>
      `
          : ''
      }

      ${
        storeUrl
          ? `<a class="hud-store-link" href="${escapeHtml(storeUrl)}" target="_blank" rel="noopener">${escapeHtml(t.inspector.viewInStore)}</a>`
          : ''
      }
    `;
  }

  function renderState(state) {
    const lang = state.lang === 'en' ? 'en' : 'nl';
    const t = getDict(lang);

    el.langBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.lang === lang);
    });

    if (el.livePill) {
      el.livePill.classList.toggle('is-hidden', !state.liveReload);
      el.livePill.title = t.liveTitle;
    }

    if (el.versionList && Array.isArray(state.versions)) {
      el.versionList.innerHTML = state.versions
        .map((v) => {
          const isActive = v.id === state.activeVersionId;
          const kbd = v.id === 'base' ? ' <kbd class="hud-kbd">B</kbd>' : '';
          const vLabel = t.versions[v.id] || v.name;
          return `<button type="button" class="hud-btn ${isActive ? 'is-active' : ''}" data-version-id="${escapeHtml(
            v.id
          )}">${escapeHtml(vLabel)}${kbd}</button>`;
        })
        .join('');
    }

    el.cameraBtns.forEach((btn) => {
      btn.textContent = t.cameraModes[btn.dataset.camera] || btn.textContent;
      btn.classList.toggle('is-active', btn.dataset.camera === state.cameraMode);
    });

    el.cutawayBtn.textContent = t.toggles.cutaway;
    el.cutawayBtn.classList.toggle('is-active', Boolean(state.cutaway));
    el.cutawayBtn.setAttribute('aria-pressed', String(Boolean(state.cutaway)));

    el.ceilingBtn.textContent = t.toggles.hideCeiling;
    el.ceilingBtn.classList.toggle('is-active', Boolean(state.hideCeiling));
    el.ceilingBtn.setAttribute('aria-pressed', String(Boolean(state.hideCeiling)));

    if (el.dimsBtn) {
      el.dimsBtn.textContent = t.toggles.showDimensions;
      el.dimsBtn.classList.toggle('is-active', Boolean(state.showDimensions));
      el.dimsBtn.setAttribute('aria-pressed', String(Boolean(state.showDimensions)));
    }

    if (el.gridBtn) {
      el.gridBtn.innerHTML = `${escapeHtml(t.toggles.showGrid)} <kbd class="hud-kbd">G</kbd>`;
      el.gridBtn.title = t.toggles.showGridTitle;
      el.gridBtn.classList.toggle('is-active', Boolean(state.showGrid));
      el.gridBtn.setAttribute('aria-pressed', String(Boolean(state.showGrid)));
    }
    if (el.pinBtn) {
      el.pinBtn.innerHTML = `${escapeHtml(t.toggles.pinMode)} <kbd class="hud-kbd">P</kbd>`;
      el.pinBtn.title = t.toggles.pinModeTitle;
      el.pinBtn.classList.toggle('is-active', Boolean(state.pinMode));
      el.pinBtn.setAttribute('aria-pressed', String(Boolean(state.pinMode)));
    }
    if (el.moveBtn) {
      el.moveBtn.innerHTML = `${escapeHtml(t.toggles.moveMode)} <kbd class="hud-kbd">M</kbd>`;
      el.moveBtn.title = t.toggles.moveModeTitle;
      el.moveBtn.classList.toggle('is-active', Boolean(state.moveMode));
      el.moveBtn.setAttribute('aria-pressed', String(Boolean(state.moveMode)));
    }
    if (el.drawerToggleLabel) {
      el.drawerToggleLabel.textContent = t.toggles.shoppingBtn;
    }
    if (el.saveBtn) {
      const showSave = state.activeVersionId !== 'base' && (state.hasUnsavedChanges || state.moveMode || state.saveStatus === 'saved');
      el.saveBtn.classList.toggle('is-hidden', !showSave);
      if (state.canSave) {
        el.saveBtn.textContent =
          state.saveStatus === 'saving'
            ? t.toggles.saving
            : state.saveStatus === 'saved' && !state.hasUnsavedChanges
            ? t.toggles.saved
            : t.toggles.save;
      } else {
        el.saveBtn.textContent = t.toggles.copyJson;
      }
    }

    if (el.pinBar) {
      const pins = state.pins || [];
      el.pinBar.classList.toggle('is-hidden', pins.length === 0);
      if (pins.length > 0) {
        const latest = pins[pins.length - 1];
        el.pinBar.innerHTML = `
          <span class="hud-pin-summary"><strong>${pins.length}×</strong> ${escapeHtml(latest.text)}</span>
          <div class="hud-pin-actions">
            <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-action="copy-pins">${escapeHtml(t.pins.copyAll)}</button>
            <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-action="clear-pins">${escapeHtml(t.pins.clearAll)}</button>
          </div>
        `;
      } else {
        el.pinBar.innerHTML = '';
      }
    }

    if (el.roomsTitle) el.roomsTitle.textContent = t.roomsTitle;
    if (el.layersTitle) el.layersTitle.textContent = t.layersTitle;
    if (el.layersHint) el.layersHint.textContent = t.layersHint;
    if (el.compass) el.compass.title = t.compass.title;
    if (el.compassN) el.compassN.textContent = t.compass.n;
    if (el.compassE) el.compassE.textContent = t.compass.e;
    if (el.compassS) el.compassS.textContent = t.compass.s;
    if (el.compassW) el.compassW.textContent = t.compass.w;

    renderRooms(state.rooms, lang);
    renderLayers(state);
    renderShopping(state);
  }

  // Event bindings
  el.langBtns.forEach((btn) => {
    btn.addEventListener('click', () => controller.setLang(btn.dataset.lang));
  });

  el.versionList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-version-id]');
    if (btn) controller.setVersion(btn.dataset.versionId);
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

  if (el.dimsBtn) {
    el.dimsBtn.addEventListener('click', () => {
      const next = !controller.getState().showDimensions;
      controller.setShowDimensions(next);
    });
  }

  if (el.gridBtn) {
    el.gridBtn.addEventListener('click', () => {
      controller.setShowGrid(!controller.getState().showGrid);
    });
  }
  if (el.pinBtn) {
    el.pinBtn.addEventListener('click', () => {
      controller.setPinMode(!controller.getState().pinMode);
    });
  }
  if (el.moveBtn) {
    el.moveBtn.addEventListener('click', () => {
      controller.setMoveMode(!controller.getState().moveMode);
    });
  }
  if (el.saveBtn) {
    el.saveBtn.addEventListener('click', () => {
      if (controller.getState().canSave) {
        controller.saveActiveScene();
      } else {
        controller.copyActiveSceneJson();
      }
    });
  }
  if (el.pinBar) {
    el.pinBar.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="copy-pins"]')) controller.copyAllPins();
      if (e.target.closest('[data-action="clear-pins"]')) controller.clearPins();
    });
  }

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

  function resetFilters() {
    shoppingFilter.category = 'all';
    shoppingFilter.room = 'all';
    shoppingFilter.status = 'all';
    shoppingFilter.query = '';
    el.filterSearch.value = '';
    el.filterRoom.value = 'all';
    el.filterStatus.value = 'all';
    renderShopping(controller.getState());
  }

  el.filterCategories.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter-category]');
    if (!btn) return;
    shoppingFilter.category = btn.dataset.filterCategory;
    renderShopping(controller.getState());
  });

  el.filterRoom.addEventListener('change', () => {
    shoppingFilter.room = el.filterRoom.value;
    renderShopping(controller.getState());
  });

  el.filterStatus.addEventListener('change', () => {
    shoppingFilter.status = el.filterStatus.value;
    renderShopping(controller.getState());
  });

  el.filterSearch.addEventListener('input', () => {
    shoppingFilter.query = el.filterSearch.value;
    renderShopping(controller.getState());
  });

  el.resetFiltersBtn.addEventListener('click', resetFilters);

  el.shoppingList.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="reset-filters-empty"]')) {
      resetFilters();
      return;
    }
    const btn = e.target.closest('[data-item-id]');
    if (btn) controller.focusItem(btn.dataset.itemId);
  });

  el.inspector.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="close-inspector"]')) {
      controller.clearSelection();
      return;
    }
    const rotBtn = e.target.closest('[data-rotate]');
    if (rotBtn) {
      controller.rotateSelectedItem(Number(rotBtn.dataset.rotate));
      return;
    }
    if (e.target.closest('[data-action="copy-pos"]')) {
      controller.copySelectedPosition();
    }
  });

  let toastTimer = null;
  controller.on('toast', ({ message }) => {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.classList.remove('is-hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('is-hidden');
    }, 3200);
  });

  controller.on('compass', (deg) => {
    if (el.compassDial) {
      el.compassDial.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }
  });

  controller.on('statechange', renderState);
  controller.on('itemselect', renderInspector);

  // Initial render
  renderState(controller.getState());
  if (currentSelection) renderInspector(currentSelection);
}
