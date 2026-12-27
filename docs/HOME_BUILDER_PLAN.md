# De Putte 91 — 3D Home Builder & Shopping Planner

> **Status:** Phases 1–3 Implemented — Phase 4 Actively Underway (`Mijn Plan v1`: live product additions for kitchen, living room, and master bedroom `02 slaapkamer`)  
> **Current Scope:** Interactive 3D Home Builder, spatial tools, NL/EN UI (Dutch default), Shopping & Budget drawer with selectable alternatives, and `dev_server.py` auto-save workflow.  
> **Source of Truth Files:** [APARTMENT_SPEC.md](APARTMENT_SPEC.md), [dimensions.json](../dimensions.json), [woningplattegrond en huurprijs 2 slaapkamers middenhuur-1.pdf](woningplattegrond%20en%20huurprijs%202%20slaapkamers%20middenhuur-1.pdf) (p. 14, Type G1), `photos/` (`01`–`11`), and `media/keyframes/` (`key_01`–`key_32`).

Official plan for building a 1:1 scale, browser-based **3D Home Builder** for **De Putte 91, Veldhoven (`Woning type G1`)**, accessible from any device and designed to compare the **as-delivered (`Base`)** apartment against **planned additions (`View New`)** and real online product links.

---

## 1. Vision & Goals

- **1:1 Millimeter-Accurate `Base` Model:** Represent the apartment exactly as delivered (`2.64 m` uniform ceiling height, all rooms, kitchen, fixtures, doors, and windows) based on [APARTMENT_SPEC.md](APARTMENT_SPEC.md) and [dimensions.json](../dimensions.json).
- **Accessible Everywhere:** Static web app hosted directly from this repository via **GitHub Pages** (`https://flixis.github.io/De-Putte-91-Veldhoven/`), working on desktop, tablet, and phone without a backend or build step.
- **Non-Destructive `Base` ↔ `View New` Workflow:** Always keep the delivered state locked as `Base` so you can toggle instantaneously between `Base` and `View New` from the exact same camera angle.
- **Link-to-3D & Shopping/Budget Tracker:** Paste any online product URL (appliances, flooring, paint, curtains, furniture) to extract specs, check dimensional & technical fit against apartment rules, apply it visually to the 3D model, and track cost and fit status in a structured list.

---

## 2. Architecture & Hosting

- **Engine:** Static ES-module **Three.js** web app (`index.html` at repo root, no bundler required).
- **Data-Driven:** Reads directly from [dimensions.json](../dimensions.json), `scenes/*.json`, and `shopping_list.json`.
- **Repository Layout:**

```text
.
├── index.html                # GitHub Pages entry point
├── dev_server.py             # Local HTTP server with auto-save API endpoints
├── app/
│   ├── main.js               # Three.js engine, camera modes, Base ↔ View New toggle, cached version switching
│   ├── apartment-builder.js  # 1:1 Type G1 immutable Base generator
│   ├── additions-builder.js  # Renders flooring, wall_paint, appliances, furniture layers (fallback for PBR renderer)
│   ├── coeussss-additions-builder.js # PBR renderer for plan-v1 / plan-v2
│   ├── materials.js          # Procedural PBR textures, materials & PMREM environment
│   ├── interaction-tools.js  # Grid/compass, point-pinning, and move/rotate tools
│   ├── electrical-overlay.js # Sockets, switches and light points from electrical.json (E hotkey)
│   ├── ui.js                 # Toolbar, NL/EN switcher, room jumps, shopping/budget drawer
│   └── style.css             # Responsive desktop + mobile UI
├── scenes/
│   ├── manifest.json         # Version registry for View New presets
│   ├── base.json             # Immutable as-delivered specification
│   ├── new-starter.json      # Starter "View New" preset
│   ├── plan-v1.json          # "Mijn Plan v1 (Feng Shui, Ronde Eettafel)"
│   └── plan-v2.json          # "Mijn Plan v2 (Feng Shui, Keukeneiland)" — default version
├── electrical.json           # Electrical points with source and accuracy (photo / video / builder)
├── shopping_list.json        # Structured product specs, prices, and fit status
└── SHOPPING_LIST.md          # Human-readable shopping, cost & fit summary
```

---

## 3. Immutable `Base` Model (As-Delivered Type G1)

- **Rooms:** All 8 indoor spaces (`01 woonkamer`, `02 slaapkamer`, `03 slaapkamer`, `04 hal` + `mk`, `05 badk.`, `06 toilet`, `07 techniek`, `08 berging`) at `2.64 m` (`2640 mm`) uniform ceiling height, plus a minimal `09 balkon` exterior wall reference.
- **As-Delivered Finishes:** Bare grey concrete floors; walls suitable for wallpaper (`behangklaar`, not paint-ready, shown in off-white); white kitchen backsplash tiles + unpainted upper drywall strip; bathroom/toilet with grey floor tiles, white wall tiles and spray plaster above. No floor finish, skirting or kitchen appliances are delivered. The bathroom vanity, mirror, towel radiator and rain shower are illustrative.
- **Installed Kitchen:** 3×60 cm white base cabinets (`1.80 m`) with stainless sink and black plinth, `60 cm` grey-oak wood-look countertop, `75 × 85 × 60 cm` left dishwasher recess, `61.5 × 60 cm` right fridge recess, and 3×60 cm upper cabinets.
- **Doors & Windows:**
  - Interior doors swinging in the official directions. In reality the frames are ceiling-high (`2.64 m`) with a transom (`bovenlicht`) and an assumed `2.315 m` leaf. **Known difference:** the model still draws `2.115 m` leaves with solid wall above.
  - Living room French balcony doors (`2.40 × 2.05 m` reveal) and bedroom windows (`1.83 × 1.67 m` and `1.17 × 1.70 m` reveals, using an editable ~`0.80 m` estimated sill height).
- **Fixed Utilities:** Boxed-in Geberit toilet + handbasin, bathroom shower & sink, heat pump/WTW & `wm` placeholders in `07 techniek`/`08 berging`.

### Type G1 Coordinate & Layout Reference (Non-Mirrored)
Looking at Page 14 of the official floor plan (`X` = left-to-right, `Z` = top-to-bottom, `Y` = height `0` to `2.64 m`):
- **Right column (east):** `01 woonkamer` (full depth `7.95 m`, width `3.411 m` living at top / `3.20 m` kitchen at bottom; kitchen cabinets along the bottom wall; `09 balkon` off the top exterior wall).
- **Top-left & top-center:** `02 slaapkamer` (`3.00 m` W × `4.70 m` L, far left, exterior window on top wall) and `03 slaapkamer` (`2.20 m` W × `3.50 m` L, middle, exterior window on top wall).
- **Center-bottom:** `04 hal` (entry door at bottom, `1.35 m` wide entry corridor widening to `2.314 m` at top, `4.35 m` right / `3.15 m` left; `mk` meter cupboard on right wall).
- **Bottom-right of hallway (between `04 hal` and `01 woonkamer`):** `05 badk.` (`3.13 m` long × `1.241 m` sink zone / `0.90 m` shower zone).
- **Bottom-left of hallway:** `06 toilet` (`0.90 m` W × `1.28 m` L, tucked into top-right of storage block) and `08 berging` / `07 techniek` (`2.60 m` W × `2.55 m` total L-shaped open-plan utility/laundry room, `wm` at bottom-left, heat pump/WTW in `07 techniek`).

---

## 4. `Base` ↔ `View New` Layer & Variant System

- **Instant Toggle:** Dedicated **`Base (As-Delivered)`** and **`View New`** buttons (plus keyboard shortcut **`B`**) that switch states while preserving your exact camera position.
- **Composable Layers (`scenes/`):** Additions are organized into toggleable layers (e.g., *Flooring*, *Wall Paint*, *Kitchen Appliances*, *Curtains*, *Living Room Furniture*, *Bedroom Furniture*) and named design presets so you can test combinations without ever altering `Base`.

---

## 5. Product-Link-to-3D & Shopping / Fit / Budget System

### Workflow
1. You share a product URL (e.g., fridge, dishwasher, cooktop, laminate/PVC floor, sofa, wardrobe, curtains).
2. We extract:
   - **Identity:** Product name, brand, store, URL.
   - **Cost:** Unit price (€) — plus estimated total cost for area-based items like flooring/paint (using exact room m² + ~10% cutting waste).
   - **Dimensions & Appearance:** Exact `W × D × H` (mm), color, finish, and material.
   - **Technical Specs:** Power/voltage, thermal resistance ($R_c$ / $R_m$) for underfloor heating, etc.
3. **Automated Fit & Constraint Checks** against [dimensions.json](../dimensions.json) & [APARTMENT_SPEC.md](APARTMENT_SPEC.md):
   - **Dimensional fit:** Fridge vs `615 × 600 mm` right recess; dishwasher vs `750 × 850 × 600 mm` left recess; cooktop vs `600 × 600 mm` max; wardrobe vs `2000 mm` wall space; curtains vs `dagkant` reveals.
   - **Apartment rules:** `vloerverwarming` compatibility + `1 cm` perimeter gap for flooring, plus an acoustic underlay (own choice, not a landlord requirement); 2×230V / max 7,200 W for cooktop; recirculation-only extractor hood; condenser/heat-pump-only dryer.
4. **Fit Status Labels:**
   - `fits` — Clears dimensions and meets all apartment rules.
   - `tight` — Fits with `< 15 mm` clearance (flagged for careful installation).
   - `estimate` — Dimensions are approximate or depend on an unmeasured constraint (e.g., window sill height).
   - `does_not_fit` — Exceeds recess/room dimensions or violates a building rule (with exact reason).
5. **Outputs Updated Automatically:**
   - `shopping_list.json` (read by the 3D app for item inspection and budget totals).
   - `SHOPPING_LIST.md` (clean table with store links, dimensions, cost, fit status, room, and totals by category/room/variant).
   - `scenes/<variant>.json` (places the item or applies the material in 3D under `View New`).

---

## 6. Interactive Home-Builder UI Controls

- **Camera Modes:**
  - **3D Dollhouse / Orbit** (with **Cutaway Walls** / **Hide Ceiling** toggles).
  - **2D Top-Down Plan** (orthographic view with room labels & m²).
  - **First-Person Walkthrough** (`1.70 m` eye level + quick-jump buttons per room).
- **Click-to-Inspect in 3D:** Clicking any added appliance, furniture piece, or floor finish opens a card with its name, exact dimensions, price, fit badge, and clickable store link.
- **Shopping List & Budget Drawer:** Live side panel showing all items in the active `View New` layers and the running total cost.
- **Interactive Sandbox (in `View New`):** Swap floor/wall finishes, place/move/rotate/resize items, use a 3D two-point tape-measure tool, auto-save in `localStorage`, and **Export JSON** to commit favorite layouts back to `scenes/`.

---

## 7. Phased Delivery Roadmap

1. **Phase 1 — Base 3D Apartment Viewer:** Build the immutable 1:1 `Base` model, camera modes, room jumps, and GitHub Pages setup.
2. **Phase 2 — `Base` ↔ `View New` & Shopping Integration:** Add the `Base`/`View New` toggle, layer checkboxes, `shopping_list.json` reader, click-to-inspect cards, and budget drawer.
3. **Phase 3 — Interactive Sandbox Editing:** Add in-browser floor/wall material swapping, item placement/move/rotate, 3D tape-measure tool, and Export JSON.
4. **Phase 4 — Live Product Additions:** Populate `View New` presets from your real product links with automated fit checks and cost tracking.

---

## 8. Finalized Decisions

- **Hosting:** Static ES-module Three.js app at repo root (`index.html`), hosted on **GitHub Pages** (`/De-Putte-91-Veldhoven/`).
- **Release 1 Scope:** Build **Phases 1 + 2 together** as the first working release on GitHub Pages.
- **Starter `View New` Data:** Include a clean sample dataset (`scenes/new-starter.json`, `shopping_list.json`, `SHOPPING_LIST.md`) with sample flooring, kitchen appliances, and basic furniture so `Base` ↔ `View New`, click-to-inspect, and the budget drawer work immediately.
- **Future Phases:** Phase 3 (interactive sandbox editing + Export JSON) and Phase 4 (live product-link additions) follow after Release 1.

### Concrete JSON Schemas

**`scenes/new-starter.json`:**
```json
{
  "name": "Starter View New (Sample)",
  "layers": ["flooring", "kitchen_appliances", "furniture"],
  "flooring": {
    "shopping_item_id": "sample-oak-floor",
    "rooms": ["01 woonkamer", "02 slaapkamer", "03 slaapkamer", "04 hal"],
    "color_hex": "#c8a97e",
    "material": "oak_laminate"
  },
  "items": [
    {
      "id": "fridge-1",
      "layer": "kitchen_appliances",
      "shopping_item_id": "sample-fridge-60",
      "room": "01 woonkamer",
      "position_m": { "x": 0.0, "y": 0.0, "z": 0.0 },
      "rotation_deg": 0,
      "size_mm": { "w": 595, "d": 600, "h": 1850 },
      "color_hex": "#d9dde2"
    }
  ]
}
```

**`shopping_list.json`:**
```json
{
  "currency": "EUR",
  "items": [
    {
      "id": "sample-fridge-60",
      "name": "Sample 60cm Fridge-Freezer",
      "brand": "Sample",
      "store": "Sample Store",
      "url": "https://example.com",
      "category": "kitchen_appliances",
      "room": "01 woonkamer",
      "layer": "kitchen_appliances",
      "price_eur": 599.0,
      "dimensions_mm": { "w": 595, "d": 600, "h": 1850 },
      "color_hex": "#d9dde2",
      "fit_status": "fits",
      "fit_notes": "Fits 615 x 600 mm right kitchen recess (20 mm width clearance).",
      "is_sample": true
    }
  ]
}
```

---

## 9. Release 1 Acceptance Criteria & Verification Checklist

- **Local HTTP Server Test:** Serve repo root locally (e.g. `python -m http.server`) and verify zero console errors and zero failed network requests.
- **GitHub Pages Subpath Compatibility:** All `fetch()` and ES-module imports use relative paths (`./dimensions.json`, `./scenes/new-starter.json`, `./shopping_list.json`) so it works under `/De-Putte-91-Veldhoven/`.
- **`Base` ↔ `View New` Toggle:** Clicking `Base` / `View New` or pressing `B` switches instantaneously while preserving camera position/target.
- **Camera Modes & Room Jumps:** 3D Dollhouse/Orbit (with Cutaway Walls & Hide Ceiling), 2D Top-Down Plan, and Walkthrough (`1.70 m` eye level) + room-jump buttons all work smoothly.
- **Product Inspector & Budget Drawer:** Clicking any added 3D item opens its spec/price/fit card; budget drawer total matches the sum of active items in `shopping_list.json`.
- **Responsive Layout:** Usable on both desktop and mobile viewports.

---

## 10. Implemented Architecture & Agent Handoff Notes

- **Multi-Agent Orchestration Policy:** Always spawn specialized sub-agents with **one overseeing coordinator agent** managing the overall task. The coordinator owns the master plan, enforces invariants (1:1 coordinates, Dutch UI default, shopping/scene/markdown sync, fit checks), splits work into conflict-free parallel sub-agents (e.g., 3D geometry, product/scene data, documentation, visual verification), and performs final integration and validation.
- **Exact 3D Coordinate Bounds:** `X: [0.000, 8.925 m]` (West → East), `Y: [0.000, 2.640 m]` (Floor → Ceiling), `Z: [0.000, 7.950 m]` (North → South).
- **NL/EN i18n (Dutch Default):** All user-facing text in the web app (`index.html`, `app/ui.js`, 3D labels in `app/apartment-builder.js`, version names in `scenes/manifest.json`) defaults to **Dutch (Nederlands)** with an in-app NL/EN switcher. Code identifiers, JSON keys, and technical docs may remain in English.
- **Schema Conventions (`scenes/*.json` & `shopping_list.json`):**
  - `alternative_group`: Groups mutually exclusive product options (e.g., two sofas or dining tables) so users can switch between selectable 3D alternatives in the Shopping & Budget drawer.
  - `included`: Boolean flag controlling whether an item is active in the budget total and 3D `View New` scene.
  - `wall_paint`: Layer type in `app/additions-builder.js` for applying wall colors/finishes per room without altering `Base`.
- **Auto-Save Workflow (`dev_server.py`):** Run `python dev_server.py` locally to enable live persistence from the UI (`POST /api/save-scene`, `POST /api/save-shopping`) when editing item positions, `included` states, or `alternative_group` selections.
- **Controller API (`app/main.js` → `app/ui.js`):** `getState()`, `setMode(mode)`, `toggleMode()`, `setCameraMode(mode)`, `setCutaway(bool)`, `setHideCeiling(bool)`, `jumpToRoom(roomId)`, `setLayerVisible(layerName, bool)`, `focusItem(id)`, `clearSelection()`, and `on('statechange' | 'itemselect', handler)`.
- **URL Camera Presets:** `?mode=base|new`, `?preset=kitchen|dollhouse|plan`, `?elektra=1` (electrical layer on), `?ui=0` (hides HUD for clean 3D inspection).
- **Instant Version Switching (`app/main.js`):** Built additions are cached per version (`additionsCache`) instead of disposed on switch; other versions are built and GPU-prewarmed while idle (`schedulePrewarm` → `compileAsync` + a 4×4 offscreen render for geometry/texture upload and shadow shaders); point lights are padded to a fixed budget (`updateLightPadding`) because three.js bakes the light count into every shader. Scene/shopping saves call `invalidateAdditionsCache()`. When adding a new PBR version, add its id to `usePbrBuilder` in `app/main.js` and bump the asset version in `index.html`.
- **Claude Code Preview:** `.claude/launch.json` → `putte-readonly` serves the repo read-only on port `8091` (use `python dev_server.py` instead when auto-save is needed).
