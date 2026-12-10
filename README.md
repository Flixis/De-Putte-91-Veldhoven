# De Putte 91, Veldhoven (`Woning type G1`)

1:1 millimeter-accurate **3D Home Builder & Shopping Planner** for **De Putte 91, Veldhoven** (Complex *Land van Djept*, Building *Blok 3 – Rana*, 2nd floor, **Type G1**, ~68.3 m²).

- **Live App (GitHub Pages):** `https://flixis.github.io/De-Putte-91-Veldhoven/`
- **Local Preview (Recommended with Auto-Save):** Run `python dev_server.py` from repo root and open `http://localhost:8080/` (or `python -m http.server 8080` for read-only preview).
- **Claude Code Preview:** [.claude/launch.json](.claude/launch.json) defines `putte-readonly` (read-only `http.server` on `http://127.0.0.1:8091/`) for the desktop app's browser pane.

---

## Repository Structure

- **[index.html](index.html)** — Static ES-module Three.js (`0.170.0`) entry point (no bundler required).
- **[dev_server.py](dev_server.py)** — Local HTTP server with auto-save endpoints (`POST /api/save-scene`, `POST /api/save-shopping`) for live editing.
- **[app/](app/)** — 3D Engine & Responsive UI:
  - [app/main.js](app/main.js) — Three.js scene, version switching (built versions are cached and idle-prewarmed, with a fixed point-light budget so switching never recompiles shaders), `Base` ↔ `View New` toggle (`B` hotkey), `3D Dollhouse` / `2D Plan` / `Walkthrough` (`1.70 m` eye level) cameras, Room Jumps, raycast inspector, and `controller` API.
  - [app/apartment-builder.js](app/apartment-builder.js) — Immutable 1:1 `Base` Type G1 generator (all 8 indoor rooms + `09 balkon`, `2.64 m` uniform ceiling, ceiling-high doors with transoms, recessed windows, detailed 3×60 cm south-wall kitchen, bathroom, toilet, and utility room).
  - [app/additions-builder.js](app/additions-builder.js) — `View New` layer renderer (`flooring`, `wall_paint`, `kitchen_appliances`, `furniture`) with procedural 3D models (used by `plan-v1`).
  - [app/coeussss-additions-builder.js](app/coeussss-additions-builder.js) — PBR `View New` renderer with detailed procedural models; used by `plan-v2`, `plan-v5-coeussss`, `plan-v6-feng-shui` and `plan-v6b-feng-shui-eettafel` (falls back to `additions-builder.js` for unknown items).
  - [app/materials.js](app/materials.js) — Procedural PBR texture/material factory (wood, fabric, plaster, metal, …) and PMREM environment; textures are seeded, tileable, cached and shared across rebuilds.
  - [app/interaction-tools.js](app/interaction-tools.js) — Spatial tools: `Raster & Kompas` (`G`), `Prik punt` (`P` / `Shift+Click`), and `Verplaatsen` (`M`) with `90°` rotation (`R`) and arrow-key nudging.
  - [app/ui.js](app/ui.js) & [app/style.css](app/style.css) — Translucent HUD, NL/EN language switcher (Dutch default), room-jump bar, layer toggles, collapsible **Shopping & Budget** drawer (filters, include/exclude toggles, inline CRUD, and selectable 3D alternatives via `alternative_group`), and **Product Inspector** card.
- **[scenes/](scenes/)** — Scene definitions:
  - [scenes/manifest.json](scenes/manifest.json) — Version registry for `View New` presets.
  - [scenes/base.json](scenes/base.json) — Immutable as-delivered apartment specification.
  - [scenes/new-starter.json](scenes/new-starter.json) — Starter `View New` preset (oak laminate flooring, appliances, furniture).
  - [scenes/plan-v1.json](scenes/plan-v1.json) — `Mijn Plan v1` scene with live product additions and `alternative_group` options.
  - [scenes/plan-v2.json](scenes/plan-v2.json) — `Mijn Plan v2 (PBR & Sfeer)`: **default version**, PBR materials and lighting.
  - [scenes/plan-v5-coeussss.json](scenes/plan-v5-coeussss.json) — `Coeussss Design`: imported Coeussss design.
  - [scenes/plan-v6-feng-shui.json](scenes/plan-v6-feng-shui.json) — `Mijn Plan v6 (Feng Shui < €10k)`: feng-shui-optimized v2 (review in [docs/FENG_SHUI_REVIEW.md](docs/FENG_SHUI_REVIEW.md)).
  - [scenes/plan-v6b-feng-shui-eettafel.json](scenes/plan-v6b-feng-shui-eettafel.json) — `Mijn Plan v6b`: v6 with a round LISABO dining table instead of the kitchen island.
- **[dimensions.json](dimensions.json)** — Machine-readable room areas, official millimeter dimensions, field measurements, and constraints.
- **[shopping_list.json](shopping_list.json)** & **[SHOPPING_LIST.md](SHOPPING_LIST.md)** — Structured product specs, EUR prices, fit statuses, and budget summary.
- **[docs/](docs/)** — Specifications, Plans & Official PDFs:
  - [docs/APARTMENT_SPEC.md](docs/APARTMENT_SPEC.md) — Master specification combining official floor plan, technical/flooring rules, field measurements, and 3D modeling notes.
  - [docs/HOME_BUILDER_PLAN.md](docs/HOME_BUILDER_PLAN.md) — Architecture, roadmap, schemas, and agent handoff notes.
  - [docs/Djept-verhuurbrochure.pdf](docs/Djept-verhuurbrochure.pdf)
  - [docs/Instructie aanbrengen vloerafwerking ivm geluid.pdf](docs/Instructie%20aanbrengen%20vloerafwerking%20ivm%20geluid.pdf)
  - [docs/woningplattegrond en huurprijs 2 slaapkamers middenhuur-1.pdf](docs/woningplattegrond%20en%20huurprijs%202%20slaapkamers%20middenhuur-1.pdf)
- **[photos/](photos/)** — 11 measurement & kitchen photos taken on 2026-12-07 (`01_kitchen_overview.jpeg` – `11_notes_washok_berging.jpeg`).
- **[media/](media/)** — Walkthrough video ([media/walkthrough.mp4](media/walkthrough.mp4)) and 32 deduplicated keyframes ([media/keyframes/](media/keyframes/)).

---

## For AI Agents & Contributors

### 1. 1:1 Three.js Coordinate Contract (Non-Mirrored Type G1)
- `X`: West (`0.000`) → East (`8.925 m`)
- `Y`: Floor (`0.000`) → Ceiling (`2.640 m` uniform)
- `Z`: North exterior wall (`0.000`) → South wall (`7.950 m`)
- **Kitchen (South Wall of `01 woonkamer`, `z = 7.950`, depth `0.600 m`):**
  - Fridge recess (west): `x: [5.725, 6.340]` (`615 × 600 mm`)
  - 3 × 600 mm base & upper cabinets: `x: [6.340, 8.140]` (sink in center bay `x: [6.940, 7.540]`)
  - Dishwasher recess (east): `x: [8.140, 8.890]` (`750 × 850 × 600 mm`)

### 2. Core Invariants
- **Cache-busting:** After changing files under `app/`, bump the asset version in `index.html` so GitHub Pages visitors get the new modules.
- **Dutch UI Language:** All user-facing text in the web app (`index.html`, `app/ui.js`, 3D labels in `app/apartment-builder.js`, version names in `scenes/manifest.json`) MUST be in **Dutch (Nederlands)**. Code identifiers, JSON keys, and technical documentation may remain in English.
- **Never alter `Base` for additions:** All flooring, appliances, and furniture belong in `scenes/*.json` and `shopping_list.json`.
- **GitHub Pages subpath compatibility:** Always use relative paths (`./dimensions.json`, `./scenes/...`, `./app/...`) so the app works under `/De-Putte-91-Veldhoven/`.
- **Keep shopping data synced:** Every `shopping_item_id` in `scenes/*.json` must exist in `shopping_list.json` and be reflected in `SHOPPING_LIST.md`.

### 3. Multi-Agent Orchestration Policy
- **Always spawn specialized sub-agents** with **one overseeing coordinator agent** managing the overall task.
- The **coordinator** owns the master plan, enforces invariants (1:1 coordinates, Dutch UI default, shopping/scene/markdown sync, fit checks), splits work into conflict-free parallel sub-agents (e.g., 3D geometry, product/scene data, documentation, visual verification), and performs final integration and validation.

### 4. Visual Inspection & Validation
- **URL Camera Presets:** Append query parameters when previewing:
  - `?preset=kitchen&mode=base&ui=0` (straight-on kitchen close-up, HUD hidden)
  - `?preset=dollhouse&mode=new` (3D dollhouse in `View New`)
  - `?preset=plan` (2D top-down plan)
- **Interactive Spatial Tools & Hotkeys:**
  - `G` — Toggle `Raster & Kompas` (0.5 m / 1 m `A–I` / `1–8` grid + N/O/Z/W compass)
  - `P` or `Shift + Click` — `Prik punt` (drop numbered pin `P1`, `P2`, ... and copy room + grid + wall distances to clipboard)
  - `M` — `Verplaatsen` (drag furniture/appliances on the floor; `R` rotates 90°, Arrow keys nudge 5 cm / `Shift+Arrow` 1 cm)
- **Live Browser Inspection:** Enable Chrome remote debugging at `chrome://inspect/#remote-debugging` so browser agents can inspect `http://localhost:8080/` interactively.
- **Quick Validation Commands:**
  ```powershell
  node --check app/main.js; node --check app/apartment-builder.js; node --check app/additions-builder.js; node --check app/coeussss-additions-builder.js; node --check app/materials.js; node --check app/interaction-tools.js; node --check app/ui.js
  python -c "import json; m=json.load(open('scenes/manifest.json')); s=json.load(open('shopping_list.json')); ids={i['id'] for i in s['items']}; [assert_all := all(i['shopping_item_id'] in ids for i in json.load(open(f))['items']) for f in ['scenes/new-starter.json'] + [v['file'] for v in m['versions'] if v.get('file')]]; print('OK', len(m.get('versions', [])), 'versions')"
  ```
