/**
 * De Putte 91 — Type G1 Responsive Architectural HUD
 * Mounts into #ui-root and binds to the controller API from app/main.js.
 */

const I18N = {
  nl: {
    liveTitle: 'Automatisch bijwerken bij wijzigingen op localhost',
    versions: {
      base: 'Basis',
      'plan-v1': 'v1: Eettafel',
      'plan-v2': 'v2: Keukeneiland',
    },
    cameraModes: {
      dollhouse: '3D Overzicht',
      plan: '2D Plattegrond',
      walkthrough: 'Rondlopen',
    },
    cameraModesShort: { dollhouse: '3D', plan: '2D', walkthrough: 'Lopen' },
    menu: 'Menu',
    closeMenu: 'Sluit menu',
    openShopping: 'Open boodschappen en budget',
    toggles: {
      cutaway: 'Muren verlagen',
      hideCeiling: 'Plafond verbergen',
      showDimensions: 'Afmetingen',
      showElectrical: 'Elektra',
      showElectricalTitle: 'Toon stopcontacten, schakelaars, thermostaten en lichtpunten',
      evening: 'Avondlicht',
      eveningTitle: 'Bekijk het huis in de avond, met alleen de lampen aan',
      dimmer: 'Lampen dimmen',
      dimmerTitle: 'Dim alle lampen (toetsen [ en ])',
      lamps: 'Lampen',
      lampsTitle: 'Kies welke lampen aan zijn',
      viewMenu: 'Weergave',
      viewGroup: 'Weergave',
      toolsGroup: 'Gereedschap',
      showGrid: 'Raster & Kompas',
      showGridTitle: 'Toon/verberg vloerraster (A-I, 1-8) en kompas',
      pinMode: 'Prik punt',
      pinModeTitle: 'Klik of Shift+Klik op de vloer om een locatie te kopiëren',
      itemMarkers: 'Items',
      itemMarkersCircle: 'Cirkel',
      itemMarkersLegacy: 'Legacy',
      itemMarkersTitle: 'Cirkel: zweef voor naam en prijs, klik voor details. Legacy: alleen klikken, zonder cirkel.',
      moveMode: 'Verplaatsen',
      moveModeTitle: 'Sleep meubels over de vloer of druk op R om te draaien',
      save: 'Opslaan',
      saving: 'Opslaan…',
      saved: 'Opgeslagen ✓',
      copyJson: 'Kopieer JSON',
      shoppingBtn: 'Boodschappen & Budget',
    },
    lamps: { title: 'Lampen aan/uit', all: 'Alles aan', none: 'Alles uit', reset: 'Standaard', close: 'Sluit lampen' },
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
    sofaTitle: 'Kleur bank',
    sofaNotSold: 'kleur niet te koop',
    sofaLink: 'Bekijk bij IKEA',
    paintTitle: 'Muurkleuren',
    paintAccent: 'Accent',
    paintLight: 'Overig',
    layersTitle: 'Lagen',
    layersHint: 'Schakel lagen aan/uit om indeling en budget te vergelijken',
    categories: {
      flooring: 'Vloer',
      wall_paint: 'Muurverf',
      kitchen_appliances: 'Apparatuur',
      furniture: 'Meubels',
      lighting: 'Verlichting',
      other: 'Overig',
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
      addBtn: '+ Item',
      selectAll: 'Alles aan',
      selectNone: 'Alles uit',
      included: 'Meegenomen',
      excluded: 'Uitgesloten',
      wishlist: 'Wenslijst',
      includedCount: (inc, total) => `${inc}/${total} actief`,
      edit: 'Bewerken',
      delete: 'Verwijderen',
      confirmDelete: 'Bevestig',
      cancel: 'Annuleer',
      save: 'Opslaan',
      formTitleAdd: 'Nieuw item toevoegen',
      formTitleEdit: 'Item bewerken',
      formTitleAlt: 'Alternatief toevoegen',
      fieldName: 'Naam *',
      fieldPrice: 'Prijs (€)',
      fieldPriceHint: 'Leeg = n.t.b.',
      fieldColor: 'Kleur (3D)',
      fieldCategory: 'Categorie',
      fieldRoom: 'Ruimte',
      fieldRoomNone: 'Algemeen / geen ruimte',
      fieldStore: 'Winkel',
      fieldBrand: 'Merk',
      fieldUrl: 'Productlink (URL)',
      fieldFit: 'Pasvorm',
      fieldNotes: 'Notities',
      fieldIncluded: 'Meenemen in totaalprijs & 3D',
      alternatives: 'Alternatieven',
      addAlternative: '+ Alt',
      optionsCount: (n) => `${n} opties`,
    },
    inspector: {
      fallbackTitle: 'Geselecteerd item',
      dimensions: 'Afmetingen (B × D × H)',
      price: 'Prijs',
      sample: 'Voorbeeld',
      copyPos: 'Kopieer positie',
      transformHint: 'Schakel Verplaatsen (M) in om te slepen · R = 90° · Pijltjes = 5 cm · Ctrl+Z = Ongedaan maken',
      viewInStore: 'Bekijk in winkel',
      includeInBudget: 'Meenemen in budget',
      editItem: 'Bewerken',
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
      base: 'Base',
      'plan-v1': 'v1: Dining Table',
      'plan-v2': 'v2: Kitchen Island',
    },
    cameraModes: {
      dollhouse: '3D Overview',
      plan: '2D Floor Plan',
      walkthrough: 'Walkthrough',
    },
    cameraModesShort: { dollhouse: '3D', plan: '2D', walkthrough: 'Walk' },
    menu: 'Menu',
    closeMenu: 'Close menu',
    openShopping: 'Open shopping and budget',
    toggles: {
      cutaway: 'Lower Walls',
      hideCeiling: 'Hide Ceiling',
      showDimensions: 'Dimensions',
      showElectrical: 'Electrical',
      showElectricalTitle: 'Show sockets, switches, thermostats and light points',
      evening: 'Evening light',
      eveningTitle: 'See the home in the evening, with only the lamps on',
      dimmer: 'Dim lamps',
      dimmerTitle: 'Dim all lamps (keys [ and ])',
      lamps: 'Lamps',
      lampsTitle: 'Choose which lamps are on',
      viewMenu: 'View',
      viewGroup: 'View',
      toolsGroup: 'Tools',
      showGrid: 'Grid & Compass',
      showGridTitle: 'Toggle floor grid (A-I, 1-8) and compass',
      pinMode: 'Drop Pin',
      pinModeTitle: 'Click or Shift+Click the floor to copy a location',
      itemMarkers: 'Items',
      itemMarkersCircle: 'Circle',
      itemMarkersLegacy: 'Legacy',
      itemMarkersTitle: 'Circle: hover for name and price, click for details. Legacy: click only, no circle.',
      moveMode: 'Move',
      moveModeTitle: 'Drag furniture on the floor or press R to rotate',
      save: 'Save',
      saving: 'Saving…',
      saved: 'Saved ✓',
      copyJson: 'Copy JSON',
      shoppingBtn: 'Shopping & Budget',
    },
    lamps: { title: 'Lamps on/off', all: 'All on', none: 'All off', reset: 'Default', close: 'Close lamps' },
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
    sofaTitle: 'Sofa colour',
    sofaNotSold: 'colour not sold',
    sofaLink: 'View at IKEA',
    paintTitle: 'Wall colours',
    paintAccent: 'Accent',
    paintLight: 'Other',
    layersTitle: 'Layers',
    layersHint: 'Toggle layers to compare layout and budget',
    categories: {
      flooring: 'Flooring',
      wall_paint: 'Wall Paint',
      kitchen_appliances: 'Appliances',
      furniture: 'Furniture',
      lighting: 'Lighting',
      other: 'Other',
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
      addBtn: '+ Item',
      selectAll: 'Select all',
      selectNone: 'Unselect all',
      included: 'Included',
      excluded: 'Excluded',
      wishlist: 'Wishlist',
      includedCount: (inc, total) => `${inc}/${total} included`,
      edit: 'Edit',
      delete: 'Delete',
      confirmDelete: 'Confirm',
      cancel: 'Cancel',
      save: 'Save',
      formTitleAdd: 'Add new item',
      formTitleEdit: 'Edit item',
      formTitleAlt: 'Add alternative',
      fieldName: 'Name *',
      fieldPrice: 'Price (€)',
      fieldPriceHint: 'Empty = TBD',
      fieldColor: 'Color (3D)',
      fieldCategory: 'Category',
      fieldRoom: 'Room',
      fieldRoomNone: 'General / no room',
      fieldStore: 'Store',
      fieldBrand: 'Brand',
      fieldUrl: 'Product URL',
      fieldFit: 'Fit status',
      fieldNotes: 'Notes',
      fieldIncluded: 'Include in total price & 3D',
      alternatives: 'Alternatives',
      addAlternative: '+ Alt',
      optionsCount: (n) => `${n} options`,
    },
    inspector: {
      fallbackTitle: 'Selected item',
      dimensions: 'Dimensions (W × D × H)',
      price: 'Price',
      sample: 'Sample',
      copyPos: 'Copy position',
      transformHint: 'Enable Move (M) to drag · R = 90° · Arrows = 5 cm · Ctrl+Z = Undo',
      viewInStore: 'View in store',
      includeInBudget: 'Include in budget',
      editItem: 'Edit',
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

const CATEGORY_ORDER = ['kitchen_appliances', 'furniture', 'lighting', 'flooring', 'wall_paint'];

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

function getAlternativesForItem(state, item) {
  if (!item?.alternative_group) return [];
  const allItems = state?.shoppingData?.items;
  if (!Array.isArray(allItems)) return [];
  return allItems.filter((it) => it.alternative_group === item.alternative_group);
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

  const referencedGroups = new Set();
  allItems.forEach((item) => {
    if (referencedIds.has(item.id) && item.alternative_group) {
      referencedGroups.add(item.alternative_group);
    }
  });

  // A product made for this plan can take the place of one shared by the other plans.
  const replacedIds = new Set(
    allItems.filter((it) => it.version_id === state.activeVersionId).flatMap((it) => it.replaces || [])
  );

  const standaloneGroupsPicked = new Set();
  const layers = state?.layers || {};
  return allItems.filter((item) => {
    if (replacedIds.has(item.id)) return false;
    // Paint that belongs to colour schemes only counts while one of those schemes is on.
    if (item.paint_schemes && !item.paint_schemes.includes(state.paintSchemeId)) return false;
    const isReferenced = referencedIds.has(item.id);
    const isCustomForVersion =
      item.custom === true && (!item.version_id || item.version_id === state.activeVersionId);

    if (!isReferenced) {
      if (!isCustomForVersion) return false;
      if (item.alternative_group) {
        if (referencedGroups.has(item.alternative_group)) return false;
        if (standaloneGroupsPicked.has(item.alternative_group)) return false;
        const groupItems = allItems.filter((g) => g.alternative_group === item.alternative_group);
        const activeInGroup = groupItems.find((g) => g.active_alternative) || groupItems[0];
        if (activeInGroup && activeInGroup.id !== item.id) return false;
        standaloneGroupsPicked.add(item.alternative_group);
      }
    }

    if (item.layer && Object.prototype.hasOwnProperty.call(layers, item.layer)) {
      return layers[item.layer] !== false;
    }
    return true;
  });
}

function computeTotal(items) {
  return items.reduce((sum, item) => {
    if (item.included === false) return sum;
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
  let formState = null; // null | { mode: 'add' | 'edit' | 'alt', itemId?: string, parentId?: string }
  let pendingDeleteId = null;
  const shoppingFilter = {
    category: 'all',
    room: 'all',
    status: 'all',
    query: '',
  };

  root.innerHTML = `
    <div class="hud-menu" id="hud-menu" data-el="menu">
    <div class="hud-menu-head hud-mobile-only">
      <h2 class="hud-menu-title" data-el="menu-title">Menu</h2>
      <button type="button" class="hud-close-btn" data-action="close-menu" aria-label="Sluit menu">&times;</button>
    </div>
    <header class="hud-panel hud-topbar" aria-label="Hoofdbediening">
      <div class="hud-brand">
        <h1 class="hud-title">De Putte 91 — Type G1</h1>
        <span class="hud-live-pill is-hidden" data-el="live-pill" title="Automatisch bijwerken bij wijzigingen op localhost">● Live</span>
        <div class="hud-segmented" role="group" aria-label="Ontwerpversies" data-el="version-list"></div>
      </div>

      <div class="hud-controls-group">
        <div class="hud-segmented hud-camera-switch" role="group" aria-label="Cameramodus">
          ${CAMERA_MODES.map(
            (m) =>
              `<button type="button" class="hud-btn" data-camera="${m.id}">${m.label}</button>`
          ).join('')}
        </div>

        <button type="button" class="hud-btn hud-btn-outline hud-evening-btn" data-toggle="evening" aria-pressed="false"></button>
        <div class="hud-dropdown" data-el="view-menu">
          <button type="button" class="hud-btn hud-btn-outline hud-dropdown-toggle" data-action="toggle-view-menu" aria-expanded="false" aria-controls="hud-view-menu"></button>
          <div class="hud-panel hud-view-menu" id="hud-view-menu">
            <h2 class="hud-section-title" data-el="view-group-title"></h2>
            <button type="button" class="hud-btn" data-toggle="cutaway" aria-pressed="false"></button>
            <button type="button" class="hud-btn" data-toggle="hideCeiling" aria-pressed="false"></button>
            <button type="button" class="hud-btn" data-toggle="showDimensions" aria-pressed="false"></button>
            <button type="button" class="hud-btn" data-toggle="showElectrical" aria-pressed="false"></button>
            <button type="button" class="hud-btn" data-toggle="showGrid" aria-pressed="false"></button>
            <button type="button" class="hud-btn" data-toggle="itemMarkers" aria-pressed="false"></button>
            <h2 class="hud-section-title" data-el="tools-group-title"></h2>
            <button type="button" class="hud-btn" data-toggle="pinMode" aria-pressed="false"></button>
            <button type="button" class="hud-btn" data-toggle="moveMode" aria-pressed="false"></button>
          </div>
        </div>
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
        <div class="hud-section-head">
          <h2 class="hud-section-title" data-el="rooms-title">Ruimtes</h2>
        </div>
        <div class="hud-room-list" data-el="room-list"></div>
      </section>

      <section class="hud-panel hud-section hud-paint-panel" data-el="paint-panel">
        <h2 class="hud-section-title" data-el="paint-title">Muurkleuren</h2>
        <div class="hud-paint-list" data-el="paint-list" role="group"></div>
        <p class="hud-paint-names" data-el="paint-names" aria-live="polite"></p>
      </section>

      <section class="hud-panel hud-section hud-paint-panel" data-el="sofa-panel">
        <h2 class="hud-section-title" data-el="sofa-title">Kleur bank</h2>
        <div class="hud-paint-list" data-el="sofa-list" role="group"></div>
        <p class="hud-paint-names" data-el="sofa-names" aria-live="polite"></p>
      </section>

      <section class="hud-panel hud-section hud-layers-panel" data-el="layers-panel">
        <h2 class="hud-section-title" data-el="layers-title">Lagen</h2>
        <p class="hud-section-hint" data-el="layers-hint">Schakel lagen aan/uit om indeling en budget te vergelijken</p>
        <div class="hud-layer-list" data-el="layer-list"></div>
      </section>
    </aside>
    </div>

    <nav class="hud-panel hud-mobile-bar" data-el="mobile-bar" aria-label="Snelle bediening">
      <div class="hud-segmented" role="group" aria-label="Cameramodus">
        ${CAMERA_MODES.map(
          (m) => `<button type="button" class="hud-btn" data-camera="${m.id}" data-short>${m.label}</button>`
        ).join('')}
      </div>
      <button type="button" class="hud-btn hud-btn-outline" data-action="mobile-drawer" aria-expanded="false">
        <span data-el="mobile-total">€ 0</span>
      </button>
      <button type="button" class="hud-btn hud-btn-outline" data-action="toggle-menu" aria-expanded="false" aria-controls="hud-menu">
        <span aria-hidden="true">&#9776;</span> <span data-el="menu-label">Menu</span>
      </button>
    </nav>

    <aside class="hud-panel hud-drawer is-collapsed" data-el="drawer" aria-label="Boodschappenlijst en budget">
      <div class="hud-drawer-header">
        <h2 class="hud-drawer-title" data-el="drawer-title">Boodschappen &amp; Budget</h2>
        <div class="hud-drawer-header-actions">
          <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-action="open-add-form">+ Item</button>
          <button type="button" class="hud-close-btn" data-action="close-drawer" aria-label="Sluit boodschappenlijst">&times;</button>
        </div>
      </div>
      <div class="hud-shopping-form-wrap is-hidden" data-el="shopping-form-wrap"></div>
      <div class="hud-drawer-filters is-hidden" data-el="shopping-filters">
        <div class="hud-filter-pills" data-el="filter-categories" role="group" aria-label="Filter op categorie"></div>
        <div class="hud-filter-row">
          <select class="hud-filter-select" data-el="filter-room" aria-label="Filter op ruimte">
            <option value="all">Alle ruimtes</option>
          </select>
          <select class="hud-filter-select" data-el="filter-status" aria-label="Filter op prijs of status">
            <option value="all">Alle statussen</option>
            <option value="included">Meegenomen</option>
            <option value="excluded">Uitgesloten</option>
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
        <div class="hud-bulk-row" data-el="shopping-bulk"></div>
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

    <div class="hud-panel hud-dimmer" data-el="dimmer">
      <label class="hud-dimmer-control">
        <span class="hud-dimmer-label" data-el="dimmer-label"></span>
        <input type="range" min="5" max="100" step="1" data-el="dimmer-input" />
        <output class="hud-dimmer-value" data-el="dimmer-value"></output>
      </label>
      <button type="button" class="hud-btn hud-btn-outline" data-action="toggle-lamps" aria-expanded="false" aria-controls="hud-lamps"></button>
    </div>

    <section class="hud-panel hud-lamps is-hidden" id="hud-lamps" data-el="lamps" aria-labelledby="hud-lamps-title">
      <div class="hud-lamps-head">
        <h2 class="hud-menu-title" id="hud-lamps-title" data-el="lamps-title"></h2>
        <button type="button" class="hud-close-btn" data-action="close-lamps">&times;</button>
      </div>
      <div class="hud-lamps-actions">
        <button type="button" class="hud-btn hud-btn-outline" data-lamps="all"></button>
        <button type="button" class="hud-btn hud-btn-outline" data-lamps="none"></button>
        <button type="button" class="hud-btn hud-btn-outline" data-lamps="reset"></button>
      </div>
      <div class="hud-lamps-list" data-el="lamps-list"></div>
    </section>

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
    electricalBtn: root.querySelector('[data-toggle="showElectrical"]'),
    eveningBtn: root.querySelector('[data-toggle="evening"]'),
    viewMenu: root.querySelector('[data-el="view-menu"]'),
    viewMenuBtn: root.querySelector('[data-action="toggle-view-menu"]'),
    viewGroupTitle: root.querySelector('[data-el="view-group-title"]'),
    toolsGroupTitle: root.querySelector('[data-el="tools-group-title"]'),
    mobileBar: root.querySelector('[data-el="mobile-bar"]'),
    lamps: root.querySelector('[data-el="lamps"]'),
    lampsBtn: root.querySelector('[data-action="toggle-lamps"]'),
    lampsTitle: root.querySelector('[data-el="lamps-title"]'),
    lampsCloseBtn: root.querySelector('[data-action="close-lamps"]'),
    lampsList: root.querySelector('[data-el="lamps-list"]'),
    dimmer: root.querySelector('[data-el="dimmer"]'),
    dimmerLabel: root.querySelector('[data-el="dimmer-label"]'),
    dimmerInput: root.querySelector('[data-el="dimmer-input"]'),
    dimmerValue: root.querySelector('[data-el="dimmer-value"]'),
    gridBtn: root.querySelector('[data-toggle="showGrid"]'),
    pinBtn: root.querySelector('[data-toggle="pinMode"]'),
    itemMarkersBtn: root.querySelector('[data-toggle="itemMarkers"]'),
    moveBtn: root.querySelector('[data-toggle="moveMode"]'),
    saveBtn: root.querySelector('[data-action="save-scene"]'),
    pinBar: root.querySelector('[data-el="pin-bar"]'),
    toast: root.querySelector('[data-el="toast"]'),
    compassDial: root.querySelector('[data-el="compass-dial"]'),
    menuToggleBtn: root.querySelector('[data-action="toggle-menu"]'),
    menuCloseBtn: root.querySelector('[data-action="close-menu"]'),
    menuTitle: root.querySelector('[data-el="menu-title"]'),
    menuLabel: root.querySelector('[data-el="menu-label"]'),
    mobileDrawerBtn: root.querySelector('[data-action="mobile-drawer"]'),
    mobileTotal: root.querySelector('[data-el="mobile-total"]'),
    drawerToggleBtn: root.querySelector('[data-action="toggle-drawer"]'),
    drawerToggleLabel: root.querySelector('[data-el="drawer-toggle-label"]'),
    langBtns: root.querySelectorAll('[data-lang]'),
    drawerCloseBtn: root.querySelector('[data-action="close-drawer"]'),
    openAddFormBtn: root.querySelector('[data-action="open-add-form"]'),
    shoppingFormWrap: root.querySelector('[data-el="shopping-form-wrap"]'),
    drawerTitle: root.querySelector('[data-el="drawer-title"]'),
    topbarTotal: root.querySelector('[data-el="topbar-total"]'),
    roomsTitle: root.querySelector('[data-el="rooms-title"]'),
    roomList: root.querySelector('[data-el="room-list"]'),
    paintPanel: root.querySelector('[data-el="paint-panel"]'),
    sofaPanel: root.querySelector('[data-el="sofa-panel"]'),
    sofaTitle: root.querySelector('[data-el="sofa-title"]'),
    sofaList: root.querySelector('[data-el="sofa-list"]'),
    sofaNames: root.querySelector('[data-el="sofa-names"]'),
    paintTitle: root.querySelector('[data-el="paint-title"]'),
    paintList: root.querySelector('[data-el="paint-list"]'),
    paintNames: root.querySelector('[data-el="paint-names"]'),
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
    shoppingBulk: root.querySelector('[data-el="shopping-bulk"]'),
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

  // Phones: everything except the bottom bar lives in one sheet, opened with Menu.
  function setMenuOpen(open) {
    if (root.classList.contains('is-menu-open') === open) return;
    root.classList.toggle('is-menu-open', open);
    controller.setMenuOpen(open);
    el.menuToggleBtn.classList.toggle('is-active', open);
    el.menuToggleBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      setDrawerOpen(false);
      setLampsOpen(false);
      if (currentSelection) controller.clearSelection();
    }
  }

  // Phones: the dimmer sits inside the bottom bar, so it is always where the bar is.
  const compactScreen = window.matchMedia('(max-width: 768px), (max-height: 500px)');
  function placeDimmer() {
    if (compactScreen.matches) el.mobileBar.prepend(el.dimmer);
    else root.insertBefore(el.dimmer, el.lamps);
  }
  placeDimmer();
  compactScreen.addEventListener('change', placeDimmer);

  function setViewMenuOpen(open) {
    el.viewMenu.classList.toggle('is-open', open);
    el.viewMenuBtn.setAttribute('aria-expanded', String(open));
  }
  el.viewMenuBtn.addEventListener('click', () => setViewMenuOpen(!el.viewMenu.classList.contains('is-open')));
  document.addEventListener('pointerdown', (e) => {
    if (!el.viewMenu.contains(e.target)) setViewMenuOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (el.viewMenu.classList.contains('is-open')) {
      setViewMenuOpen(false);
      el.viewMenuBtn.focus();
    } else if (!el.lamps.classList.contains('is-hidden')) {
      setLampsOpen(false);
      el.lampsBtn.focus();
    }
  });

  // List of lamps in the evening view, per room, each with a switch
  function setLampsOpen(open) {
    el.lamps.classList.toggle('is-hidden', !open);
    el.lampsBtn.setAttribute('aria-expanded', String(open));
    el.lampsBtn.classList.toggle('is-active', open);
    if (!open) return;
    setMenuOpen(false);
    setDrawerOpen(false);
    if (compactScreen.matches && currentSelection) controller.clearSelection();
    renderLamps();
  }
  let lampSwitches = [];
  let lampListKey = '';
  function renderLamps() {
    if (el.lamps.classList.contains('is-hidden')) return;
    const { lang } = controller.getState();
    const t = getDict(lang);
    lampSwitches = controller.getLamps().sort((a, b) => a.room.localeCompare(b.room));
    const key = JSON.stringify([lang, lampSwitches.map(({ ids, room, label }) => [ids, room, label])]);
    if (key !== lampListKey) {
      lampListKey = key;
      el.lampsList.innerHTML = lampSwitches
        .map(({ room, label }, i) => {
          const heading = room === lampSwitches[i - 1]?.room ? '' : `<h3 class="hud-section-title">${escapeHtml(t.rooms[room] || room)}</h3>`;
          return `${heading}<button type="button" class="hud-lamp" role="switch" data-lamp="${i}"><span>${escapeHtml(label[lang] || label.nl)}</span></button>`;
        })
        .join('');
    }
    el.lampsList.querySelectorAll('[data-lamp]').forEach((btn) => {
      btn.setAttribute('aria-checked', String(lampSwitches[btn.dataset.lamp].on));
    });
  }
  el.lampsBtn.addEventListener('click', () => setLampsOpen(el.lamps.classList.contains('is-hidden')));
  el.lamps.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="close-lamps"]')) return setLampsOpen(false);
    const lamp = lampSwitches[e.target.closest('[data-lamp]')?.dataset.lamp];
    if (lamp) return controller.setLamps(lamp.ids, !lamp.on);
    const action = e.target.closest('[data-lamps]')?.dataset.lamps;
    if (action === 'reset') controller.setLamps();
    else if (action) controller.setLamps(lampSwitches.flatMap((l) => l.ids), action === 'all');
  });

  function setDrawerOpen(open) {
    drawerOpen = open;
    if (open) setMenuOpen(false);
    if (open) setLampsOpen(false);
    el.mobileDrawerBtn.classList.toggle('is-active', open);
    el.mobileDrawerBtn.setAttribute('aria-expanded', String(open));
    el.drawer.classList.toggle('is-collapsed', !drawerOpen);
    el.drawerToggleBtn.setAttribute('aria-expanded', String(drawerOpen));
  }

  function renderSofas(state, t) {
    const placed = state.activeVersionId === 'base' ? null : state.activeSceneData?.items?.find((it) => it.id === 'plan-corner-couch');
    const sofas = (state.shoppingData?.items || []).filter((it) => it.sofa_label);
    const active = placed && sofas.find((it) => it.id === placed.shopping_item_id);
    el.sofaPanel.classList.toggle('is-hidden', !active);
    if (!active) return;
    el.sofaTitle.textContent = t.sofaTitle;
    el.sofaList.setAttribute('aria-label', t.sofaTitle);
    el.sofaList.innerHTML = sofas
      .map((s) => {
        const on = s === active;
        return `<button type="button" class="hud-paint-btn ${on ? 'is-active' : ''}" data-sofa="${escapeHtml(s.id)}" aria-pressed="${on}" title="${escapeHtml(s.name)}"><span class="hud-paint-swatch" style="background:${escapeHtml(s.color_hex)}"></span>${escapeHtml(s.sofa_label)}</button>`;
      })
      .join('');
    el.sofaNames.innerHTML = active.price_is_average
      ? `${escapeHtml(active.sofa_label)} · ±€ ${active.price_eur} · ${escapeHtml(t.sofaNotSold)}`
      : `${escapeHtml(active.sofa_label)} · € ${active.price_eur} · <a href="${escapeHtml(active.url)}" target="_blank" rel="noopener">${escapeHtml(t.sofaLink)}</a>`;
  }

  function renderPaintSchemes(state, t) {
    const schemes = state.paintSchemes || [];
    const active = schemes.find((s) => s.id === state.paintSchemeId);
    el.paintPanel.classList.toggle('is-hidden', !active || state.activeVersionId === 'base');
    el.paintTitle.textContent = t.paintTitle;
    if (!active) return;
    const nameOf = (s) => s.name[state.lang] || s.name.nl;
    el.paintList.setAttribute('aria-label', t.paintTitle);
    el.paintList.innerHTML = schemes
      .map((s) => {
        const on = s === active;
        return `<button type="button" class="hud-paint-btn ${on ? 'is-active' : ''}" data-paint-scheme="${escapeHtml(s.id)}" aria-pressed="${on}" title="${escapeHtml(nameOf(s))}"><span class="hud-paint-swatch" style="background:linear-gradient(90deg, ${escapeHtml(s.accent.color_hex)} 50%, ${escapeHtml(s.light.color_hex)} 50%)"></span>${escapeHtml(nameOf(s))}</button>`;
      })
      .join('');
    el.paintNames.textContent = `${t.paintAccent}: ${active.accent.paint} · ${t.paintLight}: ${active.light.paint}`;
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
    el.mobileTotal.textContent = activeTotalText;

    if (el.openAddFormBtn) {
      el.openAddFormBtn.textContent = t.drawer.addBtn;
      el.openAddFormBtn.classList.toggle('is-hidden', state.activeVersionId === 'base');
    }

    if (state.activeVersionId === 'base') {
      formState = null;
      pendingDeleteId = null;
      renderShoppingForm(state);
      el.shoppingFilters.classList.add('is-hidden');
      el.drawerTotalLabel.textContent = t.drawer.activeTotal;
      el.drawerTotal.textContent = activeTotalText;
      el.drawerTotalSub.classList.add('is-hidden');
      el.shoppingList.innerHTML = `<p class="hud-inspector-notes">${escapeHtml(t.drawer.baseEmpty)}</p>`;
      return;
    }

    renderShoppingForm(state);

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
        `<option value="included">${escapeHtml(t.drawer.included)}</option>`,
        `<option value="excluded">${escapeHtml(t.drawer.excluded)}</option>`,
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

      const isIncluded = item.included !== false;
      if (shoppingFilter.status === 'included' && !isIncluded) return false;
      if (shoppingFilter.status === 'excluded' && isIncluded) return false;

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

    const includedVisibleCount = filteredItems.filter((it) => it.included !== false).length;
    if (el.shoppingBulk) {
      el.shoppingBulk.innerHTML = `
        <span class="hud-bulk-count">${escapeHtml(t.drawer.includedCount(includedVisibleCount, filteredItems.length))}</span>
        <div class="hud-bulk-actions">
          <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-action="bulk-include">${escapeHtml(t.drawer.selectAll)}</button>
          <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-action="bulk-exclude">${escapeHtml(t.drawer.selectNone)}</button>
        </div>
      `;
    }

    const totalIncludedCount = activeItems.filter((it) => it.included !== false).length;
    if (hasActiveFilter) {
      el.drawerTotalLabel.textContent = t.drawer.filteredLabel(filteredItems.length, activeItems.length);
      el.drawerTotal.textContent = formatEuro(computeTotal(filteredItems));
      el.drawerTotalSub.textContent = t.drawer.activeTotalSub(activeTotalText);
      el.drawerTotalSub.classList.remove('is-hidden');
    } else {
      const countLabel =
        totalIncludedCount < activeItems.length
          ? `${totalIncludedCount}/${activeItems.length}`
          : `${activeItems.length}`;
      el.drawerTotalLabel.textContent = `${t.drawer.activeTotal} (${countLabel})`;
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
        const isIncluded = item.included !== false;
        const price =
          item.price_eur == null && item.price == null
            ? t.drawer.priceTbd
            : formatEuro(item.price_eur ?? item.price);
        const catLabel = item.category || item.layer ? formatCategory(item.category || item.layer, lang) : '';
        const roomDisplay = extractRooms(item).map((r) => formatRoomLabel(r, lang)).join(', ');
        const alts = getAlternativesForItem(state, item);
        const isConfirmingDelete = pendingDeleteId === item.id;

        const altHtml =
          alts.length > 1
            ? `
          <div class="hud-alt-bar">
            <div class="hud-alt-chips">
              ${alts
                .map((alt) => {
                  const isActiveAlt = alt.id === item.id;
                  const altPrice =
                    alt.price_eur == null && alt.price == null ? t.drawer.priceTbd : formatEuro(alt.price_eur ?? alt.price);
                  const swatch = alt.color_hex || '#9aa4b2';
                  return `<button type="button" class="hud-alt-chip ${isActiveAlt ? 'is-active' : ''}" data-action="select-alt-chip" data-current-id="${escapeHtml(
                    item.id
                  )}" data-alt-id="${escapeHtml(alt.id)}" title="${escapeHtml(alt.name)} (${escapeHtml(altPrice)})"><span class="hud-alt-swatch" style="background:${escapeHtml(
                    swatch
                  )}"></span><span class="hud-alt-chip-price">${escapeHtml(altPrice)}</span></button>`;
                })
                .join('')}
              <button type="button" class="hud-alt-chip hud-alt-chip--add" data-action="add-alt-item" data-item-id="${escapeHtml(
                item.id
              )}" title="${escapeHtml(t.drawer.formTitleAlt)}">+</button>
            </div>
          </div>`
            : '';

        return `
          <div class="hud-shopping-item ${isSelected ? 'is-selected' : ''} ${!isIncluded ? 'is-excluded' : ''}" data-item-id="${escapeHtml(
            item.id
          )}">
            <div class="hud-item-top">
              <label class="hud-item-check-wrap" title="${escapeHtml(t.drawer.fieldIncluded)}">
                <input type="checkbox" class="hud-item-check" data-action="toggle-include" data-item-id="${escapeHtml(
                  item.id
                )}" ${isIncluded ? 'checked' : ''} />
              </label>
              <span class="hud-item-name">${escapeHtml(item.name)}</span>
              <span class="hud-item-price">${escapeHtml(price)}</span>
            </div>
            <div class="hud-item-meta">
              <span>${escapeHtml(roomDisplay)}${catLabel ? `${roomDisplay ? ' · ' : ''}${escapeHtml(catLabel)}` : ''}</span>
              <div class="hud-item-badges">
                ${!isIncluded ? `<span class="hud-pill hud-pill--excluded">${escapeHtml(t.drawer.excluded)}</span>` : ''}
                ${item.custom ? `<span class="hud-pill hud-pill--custom">${escapeHtml(t.drawer.wishlist)}</span>` : ''}
                <span class="hud-pill hud-pill--${escapeHtml(fitStatus)}">${escapeHtml(fitLabel)}</span>
              </div>
            </div>
            ${altHtml}
            <div class="hud-item-actions">
              ${
                isConfirmingDelete
                  ? `<button type="button" class="hud-icon-btn hud-icon-btn--danger" data-action="confirm-delete-item" data-item-id="${escapeHtml(
                      item.id
                    )}">${escapeHtml(t.drawer.confirmDelete)}</button>
                     <button type="button" class="hud-icon-btn" data-action="cancel-delete-item">${escapeHtml(t.drawer.cancel)}</button>`
                  : `<button type="button" class="hud-icon-btn" data-action="add-alt-item" data-item-id="${escapeHtml(
                      item.id
                    )}">${escapeHtml(t.drawer.addAlternative)}</button>
                     <button type="button" class="hud-icon-btn" data-action="edit-item" data-item-id="${escapeHtml(
                       item.id
                     )}">${escapeHtml(t.drawer.edit)}</button>
                     <button type="button" class="hud-icon-btn hud-icon-btn--danger" data-action="delete-item" data-item-id="${escapeHtml(
                       item.id
                     )}">${escapeHtml(t.drawer.delete)}</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderShoppingForm(state) {
    if (!el.shoppingFormWrap) return;
    if (!formState || state.activeVersionId === 'base') {
      el.shoppingFormWrap.classList.add('is-hidden');
      el.shoppingFormWrap.innerHTML = '';
      return;
    }

    const lang = state.lang === 'en' ? 'en' : 'nl';
    const t = getDict(lang);
    const items = state?.shoppingData?.items || [];
    const editItem = formState.mode === 'edit' ? items.find((it) => it.id === formState.itemId) : null;
    const parentItem = formState.mode === 'alt' ? items.find((it) => it.id === formState.parentId) : null;
    const seed = editItem || parentItem || {};

    const title =
      formState.mode === 'edit'
        ? t.drawer.formTitleEdit
        : formState.mode === 'alt'
        ? `${t.drawer.formTitleAlt}${parentItem ? `: ${parentItem.name}` : ''}`
        : t.drawer.formTitleAdd;

    const valName = editItem ? editItem.name || '' : '';
    const valPrice = editItem && editItem.price_eur != null ? editItem.price_eur : '';
    const valColor = seed.color_hex || '#c8a882';
    const valCat = seed.category || 'furniture';
    const valRoom = extractRooms(seed)[0] || '';
    const valStore = editItem ? editItem.store || '' : '';
    const valBrand = editItem ? editItem.brand || '' : '';
    const valUrl = editItem ? editItem.url || '' : '';
    const valFit = editItem ? editItem.fit_status || 'estimate' : 'estimate';
    const valNotes = editItem ? editItem.fit_notes || '' : '';
    const valIncluded = editItem ? editItem.included !== false : true;

    const roomOptions = [
      `<option value="">${escapeHtml(t.drawer.fieldRoomNone)}</option>`,
      ...(state.rooms || []).map(
        (r) =>
          `<option value="${escapeHtml(r.id)}" ${valRoom === r.id ? 'selected' : ''}>${escapeHtml(
            formatRoomLabel(r.id, lang)
          )}</option>`
      ),
    ].join('');

    const catOptions = ['furniture', 'kitchen_appliances', 'flooring', 'wall_paint', 'other']
      .map(
        (c) =>
          `<option value="${c}" ${valCat === c ? 'selected' : ''}>${escapeHtml(formatCategory(c, lang))}</option>`
      )
      .join('');

    const fitOptions = ['fits', 'tight', 'estimate', 'does_not_fit']
      .map((f) => `<option value="${f}" ${valFit === f ? 'selected' : ''}>${escapeHtml(t.fit[f])}</option>`)
      .join('');

    el.shoppingFormWrap.classList.remove('is-hidden');
    el.shoppingFormWrap.innerHTML = `
      <form class="hud-shopping-form" data-el="shopping-form">
        <div class="hud-form-header">
          <strong>${escapeHtml(title)}</strong>
          <button type="button" class="hud-close-btn" data-action="close-form" aria-label="${escapeHtml(t.drawer.cancel)}">&times;</button>
        </div>
        <div class="hud-form-field">
          <label>${escapeHtml(t.drawer.fieldName)}</label>
          <input type="text" name="name" required value="${escapeHtml(valName)}" />
        </div>
        <div class="hud-form-grid">
          <div class="hud-form-field">
            <label>${escapeHtml(t.drawer.fieldPrice)}</label>
            <input type="number" name="price_eur" step="0.01" min="0" placeholder="${escapeHtml(t.drawer.fieldPriceHint)}" value="${escapeHtml(valPrice)}" />
          </div>
          <div class="hud-form-field">
            <label>${escapeHtml(t.drawer.fieldColor)}</label>
            <input type="color" name="color_hex" class="hud-color-input" value="${escapeHtml(valColor)}" />
          </div>
        </div>
        <div class="hud-form-grid">
          <div class="hud-form-field">
            <label>${escapeHtml(t.drawer.fieldCategory)}</label>
            <select name="category">${catOptions}</select>
          </div>
          <div class="hud-form-field">
            <label>${escapeHtml(t.drawer.fieldRoom)}</label>
            <select name="room">${roomOptions}</select>
          </div>
        </div>
        <div class="hud-form-grid">
          <div class="hud-form-field">
            <label>${escapeHtml(t.drawer.fieldStore)}</label>
            <input type="text" name="store" value="${escapeHtml(valStore)}" />
          </div>
          <div class="hud-form-field">
            <label>${escapeHtml(t.drawer.fieldBrand)}</label>
            <input type="text" name="brand" value="${escapeHtml(valBrand)}" />
          </div>
        </div>
        <div class="hud-form-grid">
          <div class="hud-form-field">
            <label>${escapeHtml(t.drawer.fieldFit)}</label>
            <select name="fit_status">${fitOptions}</select>
          </div>
          <div class="hud-form-field">
            <label>${escapeHtml(t.drawer.fieldUrl)}</label>
            <input type="url" name="url" placeholder="https://…" value="${escapeHtml(valUrl)}" />
          </div>
        </div>
        <div class="hud-form-field">
          <label>${escapeHtml(t.drawer.fieldNotes)}</label>
          <textarea name="fit_notes" rows="2">${escapeHtml(valNotes)}</textarea>
        </div>
        <label class="hud-checkbox-label">
          <input type="checkbox" name="included" ${valIncluded ? 'checked' : ''} />
          <span>${escapeHtml(t.drawer.fieldIncluded)}</span>
        </label>
        <div class="hud-form-actions">
          <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-action="close-form">${escapeHtml(t.drawer.cancel)}</button>
          <button type="submit" class="hud-btn hud-btn-sm is-active">${escapeHtml(t.drawer.save)}</button>
        </div>
      </form>
    `;
  }

  function openForm(mode, id = null) {
    setDrawerOpen(true);
    if (mode === 'edit') formState = { mode: 'edit', itemId: id };
    else if (mode === 'alt') formState = { mode: 'alt', parentId: id };
    else formState = { mode: 'add' };
    renderShoppingForm(controller.getState());
  }

  function closeForm() {
    formState = null;
    renderShoppingForm(controller.getState());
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
        payload.shoppingItem
          ? (() => {
              const st = controller.getState();
              const shop = payload.shoppingItem;
              const isInc = shop.included !== false;
              const alts = getAlternativesForItem(st, shop);
              const altChips =
                alts.length > 1
                  ? `<div class="hud-alt-bar">
                      <span class="hud-inspector-k">${escapeHtml(t.drawer.alternatives)}</span>
                      <div class="hud-alt-chips">
                        ${alts
                          .map((alt) => {
                            const isActiveAlt = alt.id === shop.id;
                            const altPrice =
                              alt.price_eur == null && alt.price == null
                                ? t.drawer.priceTbd
                                : formatEuro(alt.price_eur ?? alt.price);
                            const swatch = alt.color_hex || '#9aa4b2';
                            return `<button type="button" class="hud-alt-chip ${isActiveAlt ? 'is-active' : ''}" data-action="inspector-select-alt" data-current-id="${escapeHtml(
                              shop.id
                            )}" data-alt-id="${escapeHtml(alt.id)}" title="${escapeHtml(alt.name)} (${escapeHtml(
                              altPrice
                            )})"><span class="hud-alt-swatch" style="background:${escapeHtml(
                              swatch
                            )}"></span><span class="hud-alt-chip-price">${escapeHtml(altPrice)}</span></button>`;
                          })
                          .join('')}
                      </div>
                    </div>`
                  : '';
              return `
                <div class="hud-inspector-shopping-bar">
                  <label class="hud-checkbox-label">
                    <input type="checkbox" data-action="inspector-toggle-include" data-item-id="${escapeHtml(shop.id)}" ${
                      isInc ? 'checked' : ''
                    } />
                    <span>${escapeHtml(t.inspector.includeInBudget)}</span>
                  </label>
                  <div class="hud-item-actions">
                    <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-action="inspector-add-alt" data-item-id="${escapeHtml(
                      shop.id
                    )}">${escapeHtml(t.drawer.addAlternative)}</button>
                    <button type="button" class="hud-btn hud-btn-outline hud-btn-sm" data-action="inspector-edit-item" data-item-id="${escapeHtml(
                      shop.id
                    )}">${escapeHtml(t.inspector.editItem)}</button>
                  </div>
                </div>
                ${altChips}
              `;
            })()
          : ''
      }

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
      const fullLabel = t.cameraModes[btn.dataset.camera] || btn.textContent;
      if ('short' in btn.dataset) {
        btn.textContent = t.cameraModesShort[btn.dataset.camera] || fullLabel;
        btn.setAttribute('aria-label', fullLabel);
      } else {
        btn.textContent = fullLabel;
      }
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

    if (el.electricalBtn) {
      el.electricalBtn.innerHTML = `${escapeHtml(t.toggles.showElectrical)} <kbd class="hud-kbd">E</kbd>`;
      el.electricalBtn.title = t.toggles.showElectricalTitle;
      el.electricalBtn.classList.toggle('is-active', Boolean(state.showElectrical));
      el.electricalBtn.setAttribute('aria-pressed', String(Boolean(state.showElectrical)));
    }

    if (el.eveningBtn) {
      el.eveningBtn.innerHTML = `${escapeHtml(t.toggles.evening)} <kbd class="hud-kbd">L</kbd>`;
      el.eveningBtn.title = t.toggles.eveningTitle;
      el.eveningBtn.classList.toggle('is-active', Boolean(state.evening));
      el.eveningBtn.setAttribute('aria-pressed', String(Boolean(state.evening)));
    }
    document.documentElement.classList.toggle('is-evening', Boolean(state.evening));
    el.dimmerLabel.textContent = t.toggles.dimmer;
    el.dimmerInput.setAttribute('aria-label', t.toggles.dimmer);
    el.dimmer.title = t.toggles.dimmerTitle;
    renderDimmer(state.dimLevel);
    el.viewMenuBtn.innerHTML = `${escapeHtml(t.toggles.viewMenu)} <span class="hud-caret" aria-hidden="true"></span>`;
    // Pinning and moving change what a click does, so show it when one is on.
    el.viewMenuBtn.classList.toggle('is-active', Boolean(state.pinMode || state.moveMode));
    el.viewGroupTitle.textContent = t.toggles.viewGroup;
    el.toolsGroupTitle.textContent = t.toggles.toolsGroup;
    el.lampsBtn.textContent = t.toggles.lamps;
    el.lampsBtn.title = t.toggles.lampsTitle;
    el.lampsTitle.textContent = t.lamps.title;
    el.lampsCloseBtn.setAttribute('aria-label', t.lamps.close);
    el.lamps.querySelectorAll('[data-lamps]').forEach((btn) => { btn.textContent = t.lamps[btn.dataset.lamps]; });
    if (!state.evening) setLampsOpen(false);
    renderLamps();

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
    if (el.itemMarkersBtn) {
      const isCircle = state.itemMarkers !== 'legacy';
      const modeLabel = isCircle ? t.toggles.itemMarkersCircle : t.toggles.itemMarkersLegacy;
      el.itemMarkersBtn.textContent = `${t.toggles.itemMarkers}: ${modeLabel}`;
      el.itemMarkersBtn.title = t.toggles.itemMarkersTitle;
      el.itemMarkersBtn.classList.toggle('is-active', isCircle);
      el.itemMarkersBtn.setAttribute('aria-pressed', String(isCircle));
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

    el.menuTitle.textContent = t.menu;
    el.menuLabel.textContent = t.menu;
    el.menuCloseBtn.setAttribute('aria-label', t.closeMenu);
    el.mobileDrawerBtn.title = t.openShopping;
    if (el.roomsTitle) el.roomsTitle.textContent = t.roomsTitle;
    if (el.layersTitle) el.layersTitle.textContent = t.layersTitle;
    renderPaintSchemes(state, t);
    renderSofas(state, t);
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
    if (!btn) return;
    controller.setVersion(btn.dataset.versionId);
    setMenuOpen(false);
  });

  el.cameraBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      controller.setCameraMode(btn.dataset.camera);
      if ('short' in btn.dataset) {
        // Bottom bar: show the view that was asked for, not a panel on top of it.
        setMenuOpen(false);
        setDrawerOpen(false);
      }
    });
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

  if (el.electricalBtn) {
    el.electricalBtn.addEventListener('click', () => {
      controller.setShowElectrical(!controller.getState().showElectrical);
    });
  }

  if (el.eveningBtn) {
    el.eveningBtn.addEventListener('click', () => {
      controller.setEvening(!controller.getState().evening);
      setMenuOpen(false); // phones: show the evening and its dimmer
    });
  }

  function renderDimmer(level) {
    const percent = Math.round(level * 100);
    el.dimmerInput.value = percent;
    el.dimmerInput.style.setProperty('--level', `${((percent - 5) / 95) * 100}%`);
    el.dimmerValue.textContent = `${percent}%`;
  }
  el.dimmerInput.addEventListener('input', () => controller.setDimLevel(el.dimmerInput.value / 100));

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
  if (el.itemMarkersBtn) {
    el.itemMarkersBtn.addEventListener('click', () => {
      const current = controller.getState().itemMarkers;
      controller.setItemMarkers(current === 'legacy' ? 'circle' : 'legacy');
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

  el.mobileDrawerBtn.addEventListener('click', () => {
    const next = !drawerOpen;
    if (next && currentSelection) controller.clearSelection();
    setDrawerOpen(next);
  });
  el.menuToggleBtn.addEventListener('click', () => setMenuOpen(!root.classList.contains('is-menu-open')));
  el.menuCloseBtn.addEventListener('click', () => setMenuOpen(false));
  // Touching the 3D view puts the menu away.
  document.getElementById('canvas-container')?.addEventListener('pointerdown', () => setMenuOpen(false));
  el.drawerCloseBtn.addEventListener('click', () => setDrawerOpen(false));

  el.sofaList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sofa]');
    if (!btn) return;
    const id = btn.dataset.sofa;
    controller.setSofa(id);
    el.sofaList.querySelector(`[data-sofa="${id}"]`)?.focus({ preventScroll: true });
  });

  el.paintList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-paint-scheme]');
    if (!btn) return;
    const id = btn.dataset.paintScheme;
    controller.setPaintScheme(id);
    el.paintList.querySelector(`[data-paint-scheme="${id}"]`)?.focus({ preventScroll: true });
  });

  el.roomList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-room-id]');
    if (!btn) return;
    controller.jumpToRoom(btn.dataset.roomId);
    setMenuOpen(false);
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

  if (el.openAddFormBtn) {
    el.openAddFormBtn.addEventListener('click', () => openForm('add'));
  }

  if (el.shoppingFormWrap) {
    el.shoppingFormWrap.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="close-form"]')) {
        closeForm();
      }
    });
    el.shoppingFormWrap.addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.target.closest('[data-el="shopping-form"]');
      if (!form) return;
      const fd = new FormData(form);
      const payload = {
        name: fd.get('name'),
        price_eur: fd.get('price_eur'),
        color_hex: fd.get('color_hex'),
        category: fd.get('category'),
        room: fd.get('room'),
        store: fd.get('store'),
        brand: fd.get('brand'),
        url: fd.get('url'),
        fit_status: fd.get('fit_status'),
        fit_notes: fd.get('fit_notes'),
        included: form.querySelector('input[name="included"]')?.checked !== false,
      };
      if (formState?.mode === 'edit' && formState.itemId) {
        controller.updateShoppingItem(formState.itemId, payload);
      } else if (formState?.mode === 'alt' && formState.parentId) {
        controller.addShoppingItem({ ...payload, alternative_of: formState.parentId, select_immediately: true });
      } else {
        controller.addShoppingItem(payload);
      }
      closeForm();
    });
  }

  if (el.shoppingBulk) {
    el.shoppingBulk.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const ids = Array.from(el.shoppingList.querySelectorAll('[data-item-id]')).map((n) => n.dataset.itemId);
      if (btn.dataset.action === 'bulk-include') {
        controller.setShoppingItemsIncluded(ids, true);
      } else if (btn.dataset.action === 'bulk-exclude') {
        controller.setShoppingItemsIncluded(ids, false);
      }
    });
  }

  el.shoppingList.addEventListener('change', (e) => {
    const chk = e.target.closest('input[data-action="toggle-include"]');
    if (chk) {
      controller.setShoppingItemIncluded(chk.dataset.itemId, chk.checked);
    }
  });

  el.shoppingList.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="reset-filters-empty"]')) {
      resetFilters();
      return;
    }
    if (e.target.closest('input[data-action="toggle-include"]') || e.target.closest('.hud-item-check-wrap')) {
      return;
    }
    const altChip = e.target.closest('[data-action="select-alt-chip"]');
    if (altChip) {
      e.stopPropagation();
      controller.selectAlternative(altChip.dataset.currentId, altChip.dataset.altId);
      return;
    }
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      e.stopPropagation();
      const action = actionBtn.dataset.action;
      const itemId = actionBtn.dataset.itemId;
      if (action === 'edit-item') {
        openForm('edit', itemId);
      } else if (action === 'add-alt-item') {
        openForm('alt', itemId);
      } else if (action === 'delete-item') {
        pendingDeleteId = itemId;
        renderShopping(controller.getState());
      } else if (action === 'cancel-delete-item') {
        pendingDeleteId = null;
        renderShopping(controller.getState());
      } else if (action === 'confirm-delete-item') {
        pendingDeleteId = null;
        controller.deleteShoppingItem(itemId);
      }
      return;
    }
    const card = e.target.closest('[data-item-id]');
    if (card) controller.focusItem(card.dataset.itemId);
  });

  el.inspector.addEventListener('change', (e) => {
    const chk = e.target.closest('input[data-action="inspector-toggle-include"]');
    if (chk) {
      controller.setShoppingItemIncluded(chk.dataset.itemId, chk.checked);
    }
  });

  el.inspector.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="close-inspector"]')) {
      controller.clearSelection();
      return;
    }
    const altChip = e.target.closest('[data-action="inspector-select-alt"]');
    if (altChip) {
      controller.selectAlternative(altChip.dataset.currentId, altChip.dataset.altId);
      return;
    }
    const editBtn = e.target.closest('[data-action="inspector-edit-item"]');
    if (editBtn) {
      openForm('edit', editBtn.dataset.itemId);
      return;
    }
    const addAltBtn = e.target.closest('[data-action="inspector-add-alt"]');
    if (addAltBtn) {
      openForm('alt', addAltBtn.dataset.itemId);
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
  controller.on('dim', renderDimmer);
  controller.on('itemselect', renderInspector);

  // Initial render
  renderState(controller.getState());
  if (currentSelection) renderInspector(currentSelection);
}
