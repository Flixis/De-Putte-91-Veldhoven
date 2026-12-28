# De Putte 91, Veldhoven (`Woning type G1`)

1:1 millimeter-accurate **3D Home Builder & Shopping Planner** for **De Putte 91, Veldhoven** (Complex *Land van Djept*, Building *Blok 3 – Rana*, 2nd floor, **Type G1**, ~68.3 m² usable area).

- **Live App (GitHub Pages):** `https://flixis.github.io/De-Putte-91-Veldhoven/`
- **Local Preview (Recommended with Auto-Save):** Run `python dev_server.py` from repo root and open `http://localhost:8080/` (or `python -m http.server 8080` for read-only preview).
- **Claude Code Preview:** [.claude/launch.json](.claude/launch.json) defines `putte-readonly` (read-only `http.server` on `http://127.0.0.1:8091/`) for the desktop app's browser pane.

---

## Repository Structure

- **[index.html](index.html)** — Static ES-module Three.js (`0.170.0`) entry point (no bundler required).
- **[dev_server.py](dev_server.py)** — Local HTTP server with auto-save endpoints (`POST /api/save-scene`, `POST /api/save-shopping`) for live editing.
- **[app/](app/)** — 3D Engine & Responsive UI:
  - [app/main.js](app/main.js) — Three.js scene, version switching (built versions are cached and idle-prewarmed, with a fixed lamp budget so switching never recompiles shaders), `Base` ↔ `View New` toggle (`B` hotkey), `3D Dollhouse` / `2D Plan` / `Walkthrough` (`1.70 m` eye level) cameras, Room Jumps, raycast inspector, and `controller` API.
  - [app/apartment-builder.js](app/apartment-builder.js) — Immutable 1:1 `Base` Type G1 generator (all 8 indoor rooms + `09 balkon`, `2.64 m` uniform ceiling, interior doors, recessed windows, detailed 3×60 cm south-wall kitchen, bathroom, toilet, and utility room).
  - [app/additions-builder.js](app/additions-builder.js) — `View New` layer renderer (`flooring`, `wall_paint`, `kitchen_appliances`, `furniture`) with procedural 3D models (used as fallback by the PBR renderer).
  - [app/coeussss-additions-builder.js](app/coeussss-additions-builder.js) — PBR `View New` renderer with detailed procedural models; used by `plan-v1` and `plan-v2` (falls back to `additions-builder.js` for unknown items).
  - [app/materials.js](app/materials.js) — Procedural PBR texture/material factory (wood, fabric, plaster, metal, …) and PMREM environment; textures are seeded, tileable, cached and shared across rebuilds.
  - [app/lounge-models.js](app/lounge-models.js) — Models of the v4 living room: recliner, tyre table, stepped table, plants, stripe stickers and framed posters (pictures in [posters/](posters/); the Nordschleife outline is © OpenStreetMap contributors).
  - [app/kitchen-models.js](app/kitchen-models.js) — Models of the v5 kitchen: cabinet film, wall covering, KNOXHULT cabinets, round table, Skagen chairs, lamp and mat.
  - [app/interaction-tools.js](app/interaction-tools.js) — Spatial tools: `Raster & Kompas` (`G`), `Prik punt` (`P` / `Shift+Click`), and `Verplaatsen` (`M`) with `90°` rotation (`R`) and arrow-key nudging.
  - [app/lamp-light.js](app/lamp-light.js) — Evening light. The `Avondlicht` button (`L`) swaps daylight for the lamps; `Lampen dimmen` (`[` / `]`, or `?licht=40` for 40%) dims them all. Dimmed lamps turn warmer and the exposure adapts like eyes do.
    - A small light map, baked on the CPU, holds what each lamp can see past walls and ajar doors, plus the light bounced around each room. It is rebuilt only when a lamp moves; dimming just scales it.
    - Rooms without a lamp in the plan get a bare bulb at their ceiling light point (`05 badk.` uses its lit mirror; the points in `07 techniek` and `08 berging` are assumed).
    - Keep the lamp count constant (`LAMP_BUDGET`, 20) and the shader loops bounded by uniforms, or loading gets seconds slower. A new lamp needs only a point light via `addMoodLight` in the PBR builder.
  - [app/electrical-overlay.js](app/electrical-overlay.js) — `Elektra` layer (`E`): sockets, wall boxes, thermostats and light points from [electrical.json](electrical.json), with legend and tooltips.
  - [app/ui.js](app/ui.js) & [app/style.css](app/style.css) — Translucent HUD, NL/EN language switcher (Dutch default), room-jump bar, layer toggles, collapsible **Shopping & Budget** drawer (filters, include/exclude toggles, inline CRUD, and selectable 3D alternatives via `alternative_group`), and **Product Inspector** card. On phones (max 768 px wide or 500 px high) only a slim bottom bar stays on screen (3D / 2D / walk, budget, menu); everything else opens in a sheet, and the camera is framed to fit the narrow screen.
- **[scenes/](scenes/)** — Scene definitions:
  - [scenes/manifest.json](scenes/manifest.json) — Version registry for `View New` presets.
  - Loading: the bare apartment is drawn first, furniture follows after its shaders are compiled, and wood and fabric pictures fill in after that. A data change rebuilds only the changed items (`sync` in the PBR builder). When changing `app/`, bump every `?v=` in `index.html`.
  - [scenes/paint-schemes.json](scenes/paint-schemes.json) — Wall colour schemes. Each recolours the `wall_paint` segments with `role` `accent` or `light` in every plan; a scheme with `version_ids` is offered only in those plans, and replaces the shared schemes there; matching paints in `shopping_list.json` carry `paint_schemes`. `ceiling_match_hex` also tints the bare walls and ceiling.
  - Sofa colours are the items in `shopping_list.json` with a `sofa_label`. The app swaps product and colour of `plan-corner-couch`; the choice stays in the browser (`?sofa=<id>` also works) and is not saved in the plan.
  - [scenes/base.json](scenes/base.json) — Immutable as-delivered apartment specification.
  - [scenes/new-starter.json](scenes/new-starter.json) — Starter `View New` preset (oak laminate flooring, appliances, furniture).
  - [scenes/plan-v1.json](scenes/plan-v1.json) — `Mijn Plan v1 (Feng Shui, Ronde Eettafel)`: feng-shui layout (review in [docs/FENG_SHUI_REVIEW.md](docs/FENG_SHUI_REVIEW.md)) with a round LISABO dining table, plus the gaming lab in `03 slaapkamer` (sim rig with 34" ultrawide in the north-east corner facing the door, 160 cm desk, L-shaped electronics bench).
  - [scenes/plan-v2.json](scenes/plan-v2.json) — `Mijn Plan v2 (Feng Shui, Keukeneiland)`: same as v1 but with the VADHOLMA kitchen island and bar stools instead of the round table.
  - [scenes/plan-v3.json](scenes/plan-v3.json) — `Mijn Plan v3 (Ronde Vormen)`: same as v1 with rounded chairs, a rattan pendant, a second worktop beside the microwave, mood lamps, green accents and an arched mirror.
  - [scenes/plan-v4.json](scenes/plan-v4.json) — `Mijn Plan v4 (Groen & Racestrepen)`: same as v3 with a new living room (green poster wall, near-black TV wall with racing stripe stickers, recliner, race tyre table). Optional fields: `evening_off` on an item keeps that lamp off in the evening view; `replaces` on a `version_id` product in `shopping_list.json` hides the shared products it takes the place of.
  - [scenes/plan-v5.json](scenes/plan-v5.json) — `Mijn Plan v5 (Donkere Keuken & Groen)`: **default version**, same as v4 with a dark grey kitchen, a dark round table with green chairs, and one green for all accent walls. Labelled picture: [docs/keuken-wat-komt-waar.jpg](docs/keuken-wat-komt-waar.jpg).
- **[dimensions.json](dimensions.json)** — Machine-readable room areas, official millimeter dimensions, field measurements, and constraints.
- **[electrical.json](electrical.json)** — Electrical points with position, source and accuracy. The builder's plans show none, so they come from a photo and the walkthrough video.
- **[shopping_list.json](shopping_list.json)** & **[SHOPPING_LIST.md](SHOPPING_LIST.md)** — Structured product specs, EUR prices, fit statuses, and budget summary.
- **[docs/](docs/)** — Specifications, Plans & Official PDFs:
  - [docs/APARTMENT_SPEC.md](docs/APARTMENT_SPEC.md) — Master specification combining official floor plan, technical/flooring rules, field measurements, and 3D modeling notes.
  - [docs/TASTE.md](docs/TASTE.md) — The owner's personal taste, with example pictures of what they liked and rejected.
  - [docs/FINISHING_GUIDE.md](docs/FINISHING_GUIDE.md) — Floor and wall paint: products, quantities and working order.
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
- **True colours:** by day the renderer passes colours below 76% brightness unchanged (custom tone mapping in `app/main.js`), so a `color_hex` in the data looks like the real paint or product. Do not go back to ACES tone mapping: it drew everything too dark.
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
  - `?preset=lounge` / `?preset=tv` (living room towards the couch / the TV wall)
  - `?elektra=1` (electrical layer on; combines with the others)
  - `?licht=40` (evening view with the lamps at 40%; combines with the others)
- **Interactive Spatial Tools & Hotkeys:**
  - `G` — Toggle `Raster & Kompas` (0.5 m / 1 m `A–I` / `1–8` grid + N/O/Z/W compass)
  - `E` — Toggle `Elektra` (sockets, switches, light points)
  - `L` — Toggle `Avondlicht`; `[` / `]` dims or brightens the lamps
  - `P` or `Shift + Click` — `Prik punt` (drop numbered pin `P1`, `P2`, ... and copy room + grid + wall distances to clipboard)
  - `M` — `Verplaatsen` (drag furniture/appliances on the floor; `R` rotates 90°, Arrow keys nudge 5 cm / `Shift+Arrow` 1 cm)
- **Live Browser Inspection:** Enable Chrome remote debugging at `chrome://inspect/#remote-debugging` so browser agents can inspect `http://localhost:8080/` interactively.
- **Quick Validation Commands:**
  ```powershell
  node --check app/main.js; node --check app/apartment-builder.js; node --check app/additions-builder.js; node --check app/coeussss-additions-builder.js; node --check app/materials.js; node --check app/interaction-tools.js; node --check app/electrical-overlay.js; node --check app/lamp-light.js; node --check app/lounge-models.js; node --check app/kitchen-models.js; node --check app/ui.js
  python -c "import json; m=json.load(open('scenes/manifest.json')); s=json.load(open('shopping_list.json')); ids={i['id'] for i in s['items']}; bad=[(f, i['shopping_item_id']) for f in ['scenes/new-starter.json'] + [v['file'] for v in m['versions'] if v.get('file')] for i in json.load(open(f))['items'] if i['shopping_item_id'] not in ids]; assert not bad, bad; print('OK', len(m.get('versions', [])), 'versions')"
  ```
