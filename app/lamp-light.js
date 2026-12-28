import * as THREE from 'three';

/**
 * Lamp light for the evening view.
 *
 * Each lamp is a point light. A small top-down light map says how much of every lamp
 * reaches each spot (walls, lintels and ajar doors block it) and how much light bounces
 * around in the room. It is baked on the CPU only when a lamp moves; dimming just scales
 * it, so the dimmer costs nothing. The shader skips lamps that do not reach a pixel.
 */

// Constant counts: three.js bakes them into every shader, so a change would recompile all.
export const LAMP_BUDGET = 20;
const LAYERS = LAMP_BUDGET / 4;

// Light map area in metres (apartment and balcony) and resolution
const ORIGIN = [-0.4, -1.6];
const SIZE = 10;
const N = 160;
const CELL = SIZE / N;
const COARSE = 80; // grid for bounced light
const WALL_OFFSET = 0.09; // look up the light just in front of a surface, not inside the wall
const TARGET_Y = 0.8; // height at which light passing over or under an obstacle is judged
const BAKE_BUDGET_MS = 10; // per frame

const uniforms = {
  lampMaskMap: { value: null },
  lampBounceMap: { value: null },
  lampBounce: { value: new THREE.Color(0, 0, 0) },
  // Runtime values on purpose: with constants, Direct3D unrolls the loops and compiles for seconds.
  lampFirst: { value: 0 },
  lampShadowTaps: { value: 8 },
};

function replaceOnce(source, find, replacement) {
  if (!source.includes(find)) throw new Error(`three.js shader changed, not found: ${find}`);
  return source.replace(find, () => replacement);
}

/** Adds the light map to all lit materials. Call before the first render. */
export function installLampShaders() {
  const chunk = THREE.ShaderChunk;
  chunk.lights_pars_begin += `
uniform sampler2DArray lampMaskMap;
uniform sampler2D lampBounceMap;
uniform vec3 lampBounce;
uniform int lampFirst;
`;
  // Soft shadow of a lamp: a few taps on a disc, turned per pixel. Leaner than getPointShadow.
  chunk.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
uniform int lampShadowTaps;
float lampShadow( sampler2D map, vec2 mapSize, float bias, float radius, vec3 toPoint, float near, float far ) {
	float dist = length( toPoint );
	if ( dist < near || dist > far ) return 1.0;
	float depth = ( dist - near ) / ( far - near ) + bias;
	vec3 dir = toPoint / dist;
	vec3 side = normalize( abs( dir.y ) < 0.9 ? vec3( dir.z, 0.0, - dir.x ) : vec3( 0.0, - dir.z, dir.y ) );
	vec3 up = cross( dir, side );
	float texelY = 0.5 / mapSize.y;
	float turn = 6.2832 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
	float lit = 0.0;
	for ( int i = 0; i < lampShadowTaps; i ++ ) {
		float a = turn + float( i ) * 2.39996;
		float r = radius * sqrt( ( float( i ) + 0.5 ) / float( lampShadowTaps ) );
		vec2 uv = cubeToUV( dir + ( side * cos( a ) + up * sin( a ) ) * r, texelY );
		lit += step( depth, unpackRGBAToDepth( textureLod( map, uv, 0.0 ) ) );
	}
	return lit / float( lampShadowTaps );
}
#endif
`;
  let s = chunk.lights_fragment_begin;
  s = replaceOnce(s, 'IncidentLight directLight;', `IncidentLight directLight;

vec3 lampN = inverseTransformDirection( geometryNormal, viewMatrix );
vec3 lampP = cameraPosition + ( vec4( geometryPosition, 0.0 ) * viewMatrix ).xyz;
vec2 lampUv = ( lampP.xz + lampN.xz * ${WALL_OFFSET.toFixed(3)} - vec2( ${ORIGIN.map((v) => v.toFixed(3)).join(', ')} ) ) / ${SIZE.toFixed(1)};
float lampSeen;
vec4 lampMask[ ${LAYERS} ];
${Array.from({ length: LAYERS }, (_, i) => `lampMask[ ${i} ] = textureLod( lampMaskMap, vec3( lampUv, ${i}.0 ), 0.0 );`).join('\n')}`);
  // Unrolling 20 lamps makes shaders slow to compile, so only lamps with a shadow map (their
  // samplers need a constant index) are unrolled; one plain loop does the rest.
  const start = s.indexOf('#pragma unroll_loop_start');
  const endMark = '#pragma unroll_loop_end';
  const end = s.indexOf(endMark, start) + endMark.length;
  if (start < 0 || !s.slice(start, end).includes('NUM_POINT_LIGHTS')) throw new Error('three.js light shader changed');
  const lamp = (shadow) => `
		pointLight = pointLights[ i ];
		lampSeen = lampMask[ i / 4 ][ i % 4 ];
		if ( lampSeen > 0.004 && pointLight.color.r > 0.0 ) {
			getPointLightInfo( pointLight, geometryPosition, directLight );
			if ( directLight.visible && dot( geometryNormal, directLight.direction ) > 0.0 ) {
				directLight.color *= lampSeen;
				${shadow}
				RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
			}
		}`;
  s = `${s.slice(0, start)}#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
${lamp(`pointLightShadow = pointLightShadows[ i ];
				directLight.color *= receiveShadow ? lampShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ].xyz, pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;`)
    .replace('[ i / 4 ][ i % 4 ]', '[ UNROLLED_LOOP_INDEX / 4 ][ UNROLLED_LOOP_INDEX % 4 ]')}
	}
	#pragma unroll_loop_end
	#endif
	for ( int i = lampFirst; i < NUM_POINT_LIGHTS; i ++ ) {
${lamp('')}
	}${s.slice(end)}`;
  s = replaceOnce(s, 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', `vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	// Bounced lamp light, a little darker towards floor and ceiling corners; none on wall tops.
	float lampCorner = abs( lampN.y ) > 0.5 ? 1.0 : 0.7 + 0.3 * smoothstep( 0.0, 0.5, min( lampP.y, 2.64 - lampP.y ) );
	float lampInside = lampN.y > 0.5 ? 1.0 - smoothstep( 2.55, 2.62, lampP.y ) : 1.0;
	irradiance += lampBounce * ( textureLod( lampBounceMap, lampUv, 0.0 ).r * lampCorner * lampInside );`);
  chunk.lights_fragment_begin = s;

  // Shared by all materials, so new furniture gets it too.
  THREE.Material.prototype.onBeforeCompile = function lampLight(shader) {
    Object.assign(shader.uniforms, uniforms);
  };
}

/** Walls, lintels and closed door leaves as seen from above, taken from the built apartment. */
function collectOccluders(apartment) {
  const boxes = [];
  const leaves = [];
  apartment.group.updateMatrixWorld(true);
  apartment.group.traverse((o) => {
    const p = o.geometry?.parameters;
    if (!o.isMesh || p?.width === undefined) return;
    if (apartment.wallMaterials.includes(o.material)) {
      const { x, z } = o.position;
      const y = p.height / 2;
      boxes.push({
        x0: x - p.width / 2, x1: x + p.width / 2,
        z0: z - p.depth / 2, z1: z + p.depth / 2,
        y0: o.position.y - y, y1: o.position.y + y,
      });
    } else if (o.material === apartment.doorMaterial) {
      const a = o.localToWorld(new THREE.Vector3(-p.width / 2, 0, 0));
      const b = o.localToWorld(new THREE.Vector3(p.width / 2, 0, 0));
      leaves.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, y1: p.height });
    }
  });
  return { boxes, leaves };
}

/** Distance along the segment (0..1) at which it enters the box, or -1. */
function hitBox(b, x, z, dx, dz) {
  let t0 = 0;
  let t1 = 1;
  if (Math.abs(dx) < 1e-6) {
    if (x < b.x0 || x > b.x1) return -1;
  } else {
    const a = (b.x0 - x) / dx;
    const c = (b.x1 - x) / dx;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
  }
  if (Math.abs(dz) < 1e-6) {
    if (z < b.z0 || z > b.z1) return -1;
  } else {
    const a = (b.z0 - z) / dz;
    const c = (b.z1 - z) / dz;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
  }
  return t0 < t1 ? t0 : -1;
}

function hitLeaf(l, x, z, dx, dz) {
  const ex = l.bx - l.ax;
  const ez = l.bz - l.az;
  const det = dx * ez - dz * ex;
  if (Math.abs(det) < 1e-9) return -1;
  const t = ((l.ax - x) * ez - (l.az - z) * ex) / det;
  const u = ((l.ax - x) * dz - (l.az - z) * dx) / det;
  return t > 0 && t < 1 && u >= 0 && u <= 1 ? t : -1;
}

const cellX = (i, n = N) => ORIGIN[0] + ((i + 0.5) * SIZE) / n;
const cellZ = (j, n = N) => ORIGIN[1] + ((j + 0.5) * SIZE) / n;

// Lamps are not points: sampling a small disc gives soft shadow edges.
const DISC = [[0, 0], [0.09, 0.03], [-0.04, 0.09], [-0.09, -0.03], [0.04, -0.09]];

function createBaker(apartment, rooms) {
  const { boxes, leaves } = collectOccluders(apartment);
  // Inside one room rectangle nothing blocks the light, so most cells need no ray test.
  const roomRects = rooms.flatMap((room) => room.bounds || []);
  const inRect = (b, x, z) => x >= b.x_min && x <= b.x_max && z >= b.z_min && z <= b.z_max;
  const inWall = (x, z) => boxes.some((b) => b.y1 - b.y0 > 2.5 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
  const solid = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) solid[j * N + i] = inWall(cellX(i), cellZ(j)) ? 1 : 0;

  /** Share of the lamp (0..255) that each cell can see. */
  function bakeMask(lamp) {
    const out = new Uint8Array(N * N);
    const { x, y, z } = lamp.pos;
    const samples = DISC.map(([dx, dz]) => [x + dx, z + dz]).filter(([sx, sz]) => !inWall(sx, sz));
    if (!samples.length) return out;
    const r = lamp.range;
    const near = (o) => o.x1 > x - r && o.x0 < x + r && o.z1 > z - r && o.z0 < z + r;
    const walls = boxes.filter(near);
    const doors = leaves.filter((l) => Math.hypot(l.ax - x, l.az - z) < r + 1);
    const own = roomRects.filter((b) => samples.every(([sx, sz]) => inRect(b, sx, sz)));
    const heightAt = (t) => y + (TARGET_Y - y) * t;
    for (let j = 0; j < N; j++) {
      const cz = cellZ(j);
      if (Math.abs(cz - z) > r) continue;
      for (let i = 0; i < N; i++) {
        const cx = cellX(i);
        if (solid[j * N + i] || (cx - x) ** 2 + (cz - z) ** 2 > r * r) continue;
        if (own.some((b) => inRect(b, cx, cz))) {
          out[j * N + i] = 255;
          continue;
        }
        let seen = 0;
        let last = 0; // neighbouring samples are usually blocked by the same wall
        for (const [sx, sz] of samples) {
          const dx = cx - sx;
          const dz = cz - sz;
          let open = true;
          for (let k = 0; k < walls.length && open; k++) {
            const w = (k + last) % walls.length;
            const t = hitBox(walls[w], sx, sz, dx, dz);
            if (t < 0) continue;
            const hy = heightAt(t);
            if (hy >= walls[w].y0 && hy <= walls[w].y1) {
              open = false;
              last = w;
            }
          }
          for (let k = 0; k < doors.length && open; k++) {
            const t = hitLeaf(doors[k], sx, sz, dx, dz);
            if (t >= 0 && heightAt(t) <= doors[k].y1) open = false;
          }
          if (open) seen++;
        }
        out[j * N + i] = Math.round((seen / samples.length) * 255);
      }
    }
    fillWallEdge(out);
    return out;
  }

  // Wall cells next to a room copy that room, so the light map does not fade in corners.
  const edges = [];
  for (let j = 1; j < N - 1; j++) {
    for (let i = 1; i < N - 1; i++) {
      const k = j * N + i;
      if (!solid[k]) continue;
      const open = [k - 1, k + 1, k - N, k + N, k - N - 1, k - N + 1, k + N - 1, k + N + 1].filter((n) => !solid[n]);
      if (open.length) edges.push([k, open]);
    }
  }
  function fillWallEdge(map) {
    for (const [k, open] of edges) {
      let sum = 0;
      for (const n of open) sum += map[n];
      map[k] = sum / open.length;
    }
  }

  // Bounced light spreads like heat: from the lit spots, through open doors, not through walls.
  const c = SIZE / COARSE;
  const free = new Uint8Array(COARSE * COARSE);
  for (let j = 0; j < COARSE; j++) {
    for (let i = 0; i < COARSE; i++) {
      const x = cellX(i, COARSE);
      const z = cellZ(j, COARSE);
      free[j * COARSE + i] = x > 0 && x < 8.925 && z > 0 && z < 7.95 && !inWall(x, z) ? 1 : 0;
    }
  }
  const tall = boxes.filter((b) => b.y1 - b.y0 > 2.5);
  const blocked = (x, z, dx, dz) => tall.some((b) => hitBox(b, x, z, dx, dz) >= 0);
  const ajar = (x, z, dx, dz) => leaves.some((l) => hitLeaf(l, x, z, dx, dz) >= 0);
  const linkX = new Float32Array(COARSE * COARSE); // to the next cell in x
  const linkZ = new Float32Array(COARSE * COARSE);
  for (let j = 0; j < COARSE; j++) {
    for (let i = 0; i < COARSE; i++) {
      const k = j * COARSE + i;
      if (!free[k]) continue;
      const x = cellX(i, COARSE);
      const z = cellZ(j, COARSE);
      const link = (dx, dz) => (blocked(x, z, dx, dz) ? 0 : ajar(x, z, dx, dz) ? 0.15 : 1);
      if (i + 1 < COARSE && free[k + 1]) linkX[k] = link(c, 0);
      if (j + 1 < COARSE && free[k + COARSE]) linkZ[k] = link(0, c);
    }
  }
  // For every fine cell: the nearest coarse cells it can reach, so nothing leaks through walls.
  const upCells = new Int32Array(N * N * 4).fill(-1);
  const upWeights = new Float32Array(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = cellX(i);
      const z = cellZ(j);
      if (solid[j * N + i]) continue;
      const fi = (x - ORIGIN[0]) / c - 0.5;
      const fj = (z - ORIGIN[1]) / c - 0.5;
      const i0 = Math.floor(fi);
      const j0 = Math.floor(fj);
      let total = 0;
      for (let n = 0; n < 4; n++) {
        const ci = i0 + (n & 1);
        const cj = j0 + (n >> 1);
        if (ci < 0 || cj < 0 || ci >= COARSE || cj >= COARSE || !free[cj * COARSE + ci]) continue;
        if (blocked(x, z, cellX(ci, COARSE) - x, cellZ(cj, COARSE) - z)) continue;
        const w = (1 - Math.abs(fi - ci)) * (1 - Math.abs(fj - cj)) + 1e-4;
        upCells[(j * N + i) * 4 + n] = cj * COARSE + ci;
        upWeights[(j * N + i) * 4 + n] = w;
        total += w;
      }
      if (total) for (let n = 0; n < 4; n++) upWeights[(j * N + i) * 4 + n] /= total;
    }
  }

  const REFLECT = 0.5; // average of floor, walls, ceiling and furniture
  const ABSORB = (1 - REFLECT) * 3.3; // 3.3 m² of surface per m² of floor
  const SPREAD = 8 / (c * c);

  /** Irradiance from bounced light with all lamps at full strength. */
  function bakeBounce(lamps, target) {
    const source = new Float32Array(COARSE * COARSE);
    const step = N / COARSE;
    for (const { mask, pos, power } of lamps) {
      const lit = [];
      let total = 0;
      for (let k = 0; k < free.length; k++) {
        if (!free[k]) continue;
        const i = k % COARSE;
        const j = (k - i) / COARSE;
        const seen = mask[(j * step + (step >> 1)) * N + i * step + (step >> 1)];
        if (!seen) continue;
        const d2 = (cellX(i, COARSE) - pos.x) ** 2 + (cellZ(j, COARSE) - pos.z) ** 2;
        const w = (seen / 255) / (d2 + 0.8);
        lit.push(k, w);
        total += w;
      }
      const flux = (4 * Math.PI * power * REFLECT) / (c * c);
      for (let n = 0; n < lit.length; n += 2) source[lit[n]] += (flux * lit[n + 1]) / total;
    }
    const phi = new Float32Array(COARSE * COARSE);
    for (let pass = 0; pass < 140; pass++) {
      for (let j = 1; j < COARSE - 1; j++) {
        for (let i = 1; i < COARSE - 1; i++) {
          const k = j * COARSE + i;
          if (!free[k]) continue;
          const e = linkX[k];
          const w = linkX[k - 1];
          const s = linkZ[k];
          const n = linkZ[k - COARSE];
          const next =
            (source[k] + SPREAD * (e * phi[k + 1] + w * phi[k - 1] + s * phi[k + COARSE] + n * phi[k - COARSE])) /
            (ABSORB + SPREAD * (e + w + s + n));
          phi[k] += 1.85 * (next - phi[k]);
        }
      }
    }
    const fine = new Float32Array(N * N);
    for (let k = 0; k < N * N; k++) {
      let v = 0;
      for (let n = 0; n < 4; n++) {
        const cell = upCells[k * 4 + n];
        if (cell >= 0) v += upWeights[k * 4 + n] * phi[cell];
      }
      fine[k] = Math.max(0, v);
    }
    fillWallEdge(fine);
    for (let k = 0; k < N * N; k++) target[k] = THREE.DataUtils.toHalfFloat(fine[k]);
  }

  return { bakeMask, bakeBounce };
}

/** The light turns more orange as a lamp is dimmed, like a "warm dim" LED or a filament bulb. */
const EMBER = new THREE.Color(0xff7a1e);
const ADAPTED = new THREE.Color(0xffe6cc); // eyes see bright 2700K light as nearly white
export function warmDim(color, level) {
  return color.lerp(ADAPTED, 0.6 * level).lerp(EMBER, 0.55 * Math.pow(1 - level, 1.5));
}

/** Dimmer position (0..1) to light output: eyes see half the light as much more than half. */
export const dimmerFlux = (level) => Math.pow(level, 1.6);

// Lamps that get real shadows first
const SHADOW_ORDER = ['pendant', 'island', 'lounge', 'bedroom', 'service'];

// Rooms without a lamp in the plan get a bare bulb; the bathroom has its lit mirror.
const EXTRA_POINTS = [
  { room: '05 badk.', x: 4.72, y: 1.75, z: 5.05, mirror: true },
  { room: '07 techniek', x: 0.8, y: 2.64, z: 6.7 },
  { room: '08 berging', x: 2.12, y: 2.64, z: 7.2 },
];

export function createLampLight({ scene, apartment, rooms, electricalPoints, shadowLamps, shadowTaps }) {
  uniforms.lampShadowTaps.value = shadowTaps;
  const baker = createBaker(apartment, rooms);

  // Padding keeps the number of lights (and of lights with shadows) constant.
  const makePad = (castShadow) => {
    const l = new THREE.PointLight(0x000000, 0, 0.01);
    l.position.set(0, -50, 0);
    l.castShadow = castShadow;
    l.shadow.autoUpdate = false;
    return l;
  };
  const shadowPads = Array.from({ length: shadowLamps }, () => makePad(true));
  const plainPads = Array.from({ length: LAMP_BUDGET }, (_, i) => makePad(false));
  plainPads.forEach((l, i) => { l.visible = i < LAMP_BUDGET - shadowLamps; });
  const padGroup = new THREE.Group();
  padGroup.name = 'LampPadding';
  padGroup.add(...shadowPads, ...plainPads);
  scene.add(padGroup);

  // Bare bulbs
  const bulbGroup = new THREE.Group();
  bulbGroup.name = 'BareBulbs';
  bulbGroup.visible = false;
  scene.add(bulbGroup);
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 });
  const bulbGeo = new THREE.SphereGeometry(0.035, 18, 14);
  const socketGeo = new THREE.CylinderGeometry(0.016, 0.02, 0.05, 14);
  const cordGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.14, 6);
  const points = [
    ...electricalPoints
      .filter((p) => p.type === 'light')
      .map((p) => ({ room: p.room, x: p.position_m.x, y: p.position_m.y, z: p.position_m.z })),
    ...EXTRA_POINTS,
  ];
  const bulbs = points.map((p) => {
    const grp = new THREE.Group();
    const light = new THREE.PointLight(0xffc27a, 0, 5, 1.7);
    light.userData.role = 'service';
    const full = p.mirror ? 1.0 : 1.3;
    light.userData.full = full;
    const mat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffc272, emissiveIntensity: 0 });
    grp.position.set(p.x, p.y, p.z);
    if (!p.mirror) {
      const cord = new THREE.Mesh(cordGeo, socketMat);
      cord.position.y = -0.07;
      const socket = new THREE.Mesh(socketGeo, socketMat);
      socket.position.y = -0.165;
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.y = -0.22;
      light.position.y = -0.22;
      grp.add(cord, socket, bulb);
    }
    grp.add(light);
    bulbGroup.add(grp);
    return { grp, light, mat, full, on: true, mirror: Boolean(p.mirror), room: p.room };
  });

  const roomAt = (x, z) =>
    rooms.find((r) => (r.bounds || []).some((b) => x >= b.x_min && x <= b.x_max && z >= b.z_min && z <= b.z_max))?.id;

  // Light map textures
  const maskData = new Uint8Array(N * N * 4 * LAYERS);
  const maskMap = new THREE.DataArrayTexture(maskData, N, N, LAYERS);
  maskMap.format = THREE.RGBAFormat;
  const bounceData = new Uint16Array(N * N);
  const bounceMap = new THREE.DataTexture(bounceData, N, N, THREE.RedFormat, THREE.HalfFloatType);
  for (const t of [maskMap, bounceMap]) {
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
  }
  uniforms.lampMaskMap.value = maskMap;
  uniforms.lampBounceMap.value = bounceMap;

  let dirty = true;
  let builtKey = '';
  let evening = false;
  let masks = new Map(); // lamp position → baked mask
  const world = new THREE.Vector3();
  const stats = { lamps: 0, bakes: 0, bakeMs: 0 };

  function visibleLamps(root) {
    const found = [];
    root?.traverseVisible((o) => {
      if (o.isPointLight) found.push(o);
    });
    return found;
  }

  const roomsOf = (lights) =>
    new Set(lights.map((l) => {
      l.getWorldPosition(world);
      return roomAt(world.x, world.z);
    }));

  /** Something in the scene changed: look at the lamps again before the next frame. */
  function markDirty() {
    dirty = true;
  }

  /** Bakes the lamps of a plan that is not shown yet, so they are ready when it appears. */
  function prebake(additionsGroup) {
    const started = performance.now();
    additionsGroup.updateMatrixWorld(true);
    additionsGroup.traverse((l) => {
      if (!l.isPointLight || performance.now() - started > BAKE_BUDGET_MS) return;
      const lamp = placeOf(l);
      if (masks.has(lamp.key)) return;
      masks.set(lamp.key, baker.bakeMask(lamp));
      stats.bakes++;
    });
    stats.bakeMs += performance.now() - started;
  }

  function placeOf(l) {
    const pos = l.getWorldPosition(new THREE.Vector3());
    return { pos, range: l.distance, key: [pos.x, pos.y, pos.z, l.distance].map((v) => v.toFixed(2)).join() };
  }

  /** Brings light list, shadows and light map up to date. Returns true while baking continues. */
  function update(additionsGroup) {
    if (!dirty) return false;
    dirty = false;
    const placed = additionsGroup?.visible ? visibleLamps(additionsGroup) : [];
    const litRooms = roomsOf(placed);
    bulbs.forEach((b) => { b.grp.visible = !litRooms.has(b.room); });
    const lamps = [...placed, ...(bulbGroup.visible ? visibleLamps(bulbGroup) : [])];
    // More lamps than fit: keep the first ones, the rest only glow.
    lamps.splice(LAMP_BUDGET).forEach((l) => { l.visible = false; });

    const rank = (l) => {
      const i = SHADOW_ORDER.indexOf(l.userData.role);
      return i < 0 ? SHADOW_ORDER.length : i;
    };
    const chosen = new Set([...lamps].sort((a, b) => rank(a) - rank(b)).slice(0, shadowLamps));
    for (const l of lamps) {
      l.castShadow = chosen.has(l);
      if (!l.castShadow) continue;
      const { shadow } = l;
      if (shadow.autoUpdate) {
        shadow.autoUpdate = false;
        shadow.mapSize.set(512, 512);
        shadow.camera.near = 0.04;
        shadow.camera.far = 6;
        shadow.camera.updateProjectionMatrix();
        shadow.bias = -0.004;
        shadow.normalBias = 0.02;
        shadow.radius = 0.022; // softness, as a share of the distance
      }
      shadow.needsUpdate = evening;
    }
    shadowPads.forEach((l, i) => { l.visible = i < shadowLamps - chosen.size; });
    plainPads.forEach((l, i) => { l.visible = i < LAMP_BUDGET - shadowLamps - (lamps.length - chosen.size); });

    // Same order as the renderer: scene order, lights with shadows first.
    const order = visibleLamps(scene).sort((a, b) => (b.castShadow ? 1 : 0) - (a.castShadow ? 1 : 0));
    // The unused lights come first; the shader loop starts after them.
    uniforms.lampFirst.value = shadowLamps + plainPads.filter((l) => l.visible).length;
    const started = performance.now();
    let pending = false;
    const slots = [];
    const used = new Map();
    order.forEach((l, slot) => {
      if (l.parent === padGroup) return;
      const { pos, range, key } = placeOf(l);
      let mask = masks.get(key) || used.get(key);
      if (!mask) {
        if (performance.now() - started > BAKE_BUDGET_MS) {
          pending = true;
          return;
        }
        mask = baker.bakeMask({ pos, range });
        stats.bakes++;
      }
      used.set(key, mask);
      slots.push({ slot, key, mask, pos, power: l.userData.full ?? 1 });
    });
    if (pending) {
      // Keep what is baked so far and go on next frame; the old light map stays until it is complete.
      used.forEach((mask, key) => masks.set(key, mask));
      stats.bakeMs += performance.now() - started;
      dirty = true;
      return true;
    }
    masks = used;
    stats.lamps = slots.length;
    const nextKey = slots.map((s) => `${s.slot}:${s.key}:${s.power}`).join('|');
    if (nextKey !== builtKey) {
      builtKey = nextKey;
      maskData.fill(0);
      for (const { slot, mask } of slots) {
        const base = (slot >> 2) * N * N * 4 + (slot & 3);
        for (let k = 0; k < N * N; k++) maskData[base + k * 4] = mask[k];
      }
      maskMap.needsUpdate = true;
      baker.bakeBounce(slots, bounceData);
      bounceMap.needsUpdate = true;
      stats.bakeMs += performance.now() - started;
    }
    return false;
  }

  const tint = new THREE.Color();
  /**
   * @param {number} mix 0 = day, 1 = evening
   * @param {number} level dimmer position 0..1
   */
  function setLevel(mix, level) {
    if (mix > 0 !== evening) {
      evening = mix > 0;
      bulbGroup.visible = evening;
      dirty = true;
    }
    const flux = dimmerFlux(level) * mix;
    warmDim(tint.setHex(0xffc27a), level);
    // Bounced light has touched warm floors and walls. By day the lamps add nothing worth seeing.
    uniforms.lampBounce.value.copy(tint).multiplyScalar(flux);
    for (const b of bulbs) {
      b.light.intensity = b.light.userData.full * flux;
      b.light.color.copy(tint);
    }
    for (const { mat, on, mirror } of bulbs) {
      mat.emissive.copy(tint);
      mat.emissiveIntensity = on ? 1.6 * Math.pow(flux, 0.6) : 0;
      if (!mirror) continue;
      const glow = on ? 1.2 * Math.pow(dimmerFlux(level), 0.6) : 0;
      apartment.mirrorLight.emissiveIntensity = THREE.MathUtils.lerp(0.75, glow, mix);
    }
  }

  /** The bulbs in rooms without a lamp, for the list of switches. */
  function getLamps(additionsGroup) {
    const litRooms = roomsOf(additionsGroup?.visible ? visibleLamps(additionsGroup) : []);
    return bulbs
      .filter((b) => !litRooms.has(b.room))
      .map(({ room, mirror, on }) => ({
        id: `bulb:${room}`,
        room,
        label: mirror ? { nl: 'Spiegelverlichting', en: 'Mirror light' } : { nl: 'Plafondlamp', en: 'Ceiling light' },
        on,
      }));
  }
  function setLamps(choices) {
    for (const b of bulbs) {
      b.on = choices[`bulb:${b.room}`] ?? true;
      b.light.userData.full = b.on ? b.full : 0;
    }
  }

  return { update, prebake, markDirty, setLevel, getLamps, setLamps, stats };
}
