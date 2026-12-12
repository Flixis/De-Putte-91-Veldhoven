import * as THREE from 'three';

function makeWoodTexture(hexColor = '#c8a97e') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle plank lines & grain
  ctx.strokeStyle = 'rgba(60, 40, 20, 0.16)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(60, 40, 20, 0.05)' : 'rgba(255, 245, 230, 0.04)';
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBox(parent, w, h, d, x, y, z, mat, castShadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addStrut(parent, p1, p2, thickness, mat) {
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
  const v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  if (len < 1e-4) return null;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(thickness / 2, thickness / 2, len, 10), mat);
  mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeButcherBlockTexture(hexColor = '#a87e51') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const baseColor = new THREE.Color(hexColor);
  const baseHsl = { h: 0, s: 0, l: 0 };
  baseColor.getHSL(baseHsl);

  // Deterministic PRNG for consistent stave pattern
  let seed = 4291;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const rowH = 16;
  const tmpColor = new THREE.Color();
  for (let row = 0; row < canvas.height / rowH; row++) {
    const y = row * rowH;
    let x = -Math.floor(rand() * 88);
    while (x < canvas.width) {
      const staveW = 64 + Math.floor(rand() * 96);
      const dl = (rand() * 2 - 1) * 0.085;
      const ds = (rand() * 2 - 1) * 0.04;
      const dh = (rand() * 2 - 1) * 0.012;
      tmpColor.setHSL(
        (baseHsl.h + dh + 1) % 1,
        THREE.MathUtils.clamp(baseHsl.s + ds, 0.04, 0.92),
        THREE.MathUtils.clamp(baseHsl.l + dl, 0.08, 0.90)
      );
      ctx.fillStyle = `#${tmpColor.getHexString()}`;
      ctx.fillRect(x, y, staveW, rowH);

      // Delicate horizontal wood grain lines inside stave
      for (let g = 2; g < rowH - 1; g += 3) {
        ctx.fillStyle = rand() > 0.45 ? 'rgba(38, 22, 10, 0.07)' : 'rgba(255, 242, 225, 0.05)';
        ctx.fillRect(x, y + g, staveW, 1);
      }

      // Crisp thin vertical butt-joint seam
      ctx.fillStyle = 'rgba(32, 18, 8, 0.28)';
      ctx.fillRect(x + staveW - 1, y, 1, rowH);

      x += staveW;
    }
    // Crisp thin horizontal stave joint
    ctx.fillStyle = 'rgba(32, 18, 8, 0.24)';
    ctx.fillRect(0, y, canvas.width, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNestHubTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');

  // Dark-warm ambient backdrop
  const grad = ctx.createLinearGradient(0, 0, 256, 144);
  grad.addColorStop(0, '#131216');
  grad.addColorStop(0.65, '#1d1816');
  grad.addColorStop(1, '#2a1f19');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 144);

  // Subtle warm radial glow in top-right
  const glow = ctx.createRadialGradient(215, 32, 4, 215, 32, 85);
  glow.addColorStop(0, 'rgba(251, 191, 116, 0.20)');
  glow.addColorStop(1, 'rgba(251, 191, 116, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 144);

  // Ambient clock time
  ctx.fillStyle = '#f8f5f0';
  ctx.font = '600 52px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('07:30', 128, 62);

  // Subtle date & weather line
  ctx.fillStyle = 'rgba(235, 226, 214, 0.78)';
  ctx.font = '400 15px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('wo 9 dec  ·  8°', 128, 102);

  // Small warm weather sun dot
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(178, 101, 4, 0, Math.PI * 2);
  ctx.fill();

  // Thin bottom pill bar
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fillRect(96, 130, 64, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePhoneScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Deep glossy OLED black
  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, 128, 256);

  // Subtle upper ambient glow
  const glow = ctx.createRadialGradient(64, 72, 6, 64, 72, 62);
  glow.addColorStop(0, 'rgba(96, 165, 250, 0.16)');
  glow.addColorStop(1, 'rgba(96, 165, 250, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 256);

  // Top speaker / camera pill
  ctx.fillStyle = '#020305';
  ctx.fillRect(46, 10, 36, 8);

  // Subtle Always-On Display clock
  ctx.fillStyle = 'rgba(219, 234, 254, 0.85)';
  ctx.font = '500 30px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('07:30', 64, 78);

  // Thin blue-white accent bar & charging indicator
  ctx.fillStyle = 'rgba(147, 197, 253, 0.55)';
  ctx.fillRect(38, 102, 52, 2);

  // Subtle emerald charging ring near center-lower
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.70)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(64, 156, 14, -Math.PI / 2, Math.PI * 1.15);
  ctx.stroke();

  // Bottom home gesture bar
  ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.fillRect(42, 240, 44, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMonitorScreenTexture(variant = 'center') {
  const canvas = document.createElement('canvas');
  if (variant === 'portrait') {
    canvas.width = 288;
    canvas.height = 512;
  } else {
    canvas.width = 512;
    canvas.height = 288;
  }
  const ctx = canvas.getContext('2d');

  if (variant === 'portrait') {
    // Vertical 27" portrait monitor: stacked dark-mode Discord / chat (top) + code editor (bottom)
    ctx.fillStyle = '#0e1117';
    ctx.fillRect(0, 0, 288, 512);

    // --- Top half (y = 0..248): Discord / Chat ---
    ctx.fillStyle = '#11141c';
    ctx.fillRect(0, 0, 288, 248);
    // Left server rail
    ctx.fillStyle = '#0a0c11';
    ctx.fillRect(0, 0, 32, 248);
    ['#5865f2', '#22c55e', '#f59e0b', '#38bdf8', '#ec4899', '#a78bfa'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(16, 22 + i * 32, 9, 0, Math.PI * 2);
      ctx.fill();
    });
    // Channel header bar
    ctx.fillStyle = '#171c26';
    ctx.fillRect(32, 0, 256, 26);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(44, 10, 82, 6);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(266, 13, 4, 0, Math.PI * 2);
    ctx.fill();
    // Vertical chat stream messages
    const avatars = ['#38bdf8', '#a78bfa', '#34d399', '#f59e0b', '#f472b6'];
    for (let i = 0; i < 5; i++) {
      const my = 38 + i * 36;
      ctx.fillStyle = avatars[i % avatars.length];
      ctx.beginPath();
      ctx.arc(50, my + 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.80)';
      ctx.fillRect(66, my, 58 + (i % 3) * 22, 6);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.40)';
      ctx.fillRect(66, my + 11, 148 + (i % 2) * 52, 5);
      ctx.fillRect(66, my + 20, 108 + ((i + 1) % 3) * 32, 5);
    }
    // Message input bar
    ctx.fillStyle = '#1b202c';
    ctx.fillRect(42, 220, 236, 20);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.30)';
    ctx.fillRect(52, 228, 96, 4);

    // Window split divider
    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 248, 288, 6);

    // --- Bottom half (y = 254..492): Dark Code Editor + Terminal ---
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 254, 288, 238);
    // Editor tab bar
    ctx.fillStyle = '#161b22';
    ctx.fillRect(0, 254, 288, 22);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(8, 254, 88, 22);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(8, 274, 88, 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(20, 263, 60, 4);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(108, 263, 52, 4);
    // Line number gutter
    ctx.fillStyle = '#10151e';
    ctx.fillRect(0, 276, 26, 152);
    // Syntax-highlighted code lines
    const syntax = ['#38bdf8', '#f59e0b', '#a78bfa', '#34d399', '#e2e8f0'];
    for (let row = 0; row < 11; row++) {
      const cy = 284 + row * 13;
      ctx.fillStyle = 'rgba(100, 116, 139, 0.45)';
      ctx.fillRect(8, cy, 10, 4);
      const indent = (row % 3) * 12;
      const w1 = 28 + ((row * 19) % 44);
      ctx.fillStyle = syntax[row % syntax.length];
      ctx.fillRect(34 + indent, cy, w1, 5);
      ctx.fillStyle = syntax[(row + 2) % syntax.length];
      ctx.fillRect(38 + indent + w1, cy, 46 + ((row * 31) % 86), 5);
    }
    // Bottom integrated terminal panel
    ctx.fillStyle = '#0a0e14';
    ctx.fillRect(0, 428, 288, 64);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 428, 288, 2);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(12, 439, 44, 5);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(62, 439, 118, 5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(12, 453, 84, 5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(102, 453, 128, 5);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(12, 467, 146, 5);

    // Bottom taskbar
    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, 492, 288, 20);
    ['#38bdf8', '#5865f2', '#34d399', '#f59e0b'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(104 + i * 22, 497, 10, 10);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  if (variant === 'center') {
    // Atmospheric dark gaming wallpaper with cyan/amber horizon glow
    const bg = ctx.createLinearGradient(0, 0, 0, 288);
    bg.addColorStop(0, '#070b14');
    bg.addColorStop(0.55, '#0f1b2e');
    bg.addColorStop(0.76, '#1a2d42');
    bg.addColorStop(1, '#090d14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 288);

    // Warm amber sun/horizon glow
    const amberGlow = ctx.createRadialGradient(256, 178, 8, 256, 178, 155);
    amberGlow.addColorStop(0, 'rgba(251, 146, 60, 0.65)');
    amberGlow.addColorStop(0.4, 'rgba(56, 189, 248, 0.30)');
    amberGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = amberGlow;
    ctx.fillRect(0, 0, 512, 288);

    // Subtle cyan nebula streak
    const cyanGlow = ctx.createRadialGradient(130, 95, 6, 130, 95, 130);
    cyanGlow.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
    cyanGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = cyanGlow;
    ctx.fillRect(0, 0, 512, 288);

    // Crisp stylized mountain ridge silhouette
    ctx.fillStyle = '#0a101c';
    ctx.beginPath();
    ctx.moveTo(0, 270);
    ctx.lineTo(0, 198);
    ctx.lineTo(78, 154);
    ctx.lineTo(156, 188);
    ctx.lineTo(256, 138);
    ctx.lineTo(352, 186);
    ctx.lineTo(436, 148);
    ctx.lineTo(512, 192);
    ctx.lineTo(512, 270);
    ctx.closePath();
    ctx.fill();

    // Foreground ridge highlight
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.40)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 198);
    ctx.lineTo(78, 154);
    ctx.lineTo(156, 188);
    ctx.lineTo(256, 138);
    ctx.lineTo(352, 186);
    ctx.lineTo(436, 148);
    ctx.lineTo(512, 192);
    ctx.stroke();

    // Crisp dark taskbar with centered icons
    ctx.fillStyle = 'rgba(10, 14, 22, 0.92)';
    ctx.fillRect(0, 266, 512, 22);
    const icons = ['#38bdf8', '#f59e0b', '#818cf8', '#34d399', '#f43f5e', '#e2e8f0'];
    icons.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(198 + i * 20, 272, 10, 10);
    });
  } else if (variant === 'left') {
    // Dark Discord / chat / music layout
    ctx.fillStyle = '#11141a';
    ctx.fillRect(0, 0, 512, 288);
    // Server rail
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, 0, 38, 288);
    ['#5865f2', '#22c55e', '#f59e0b', '#38bdf8', '#ec4899'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(19, 26 + i * 32, 10, 0, Math.PI * 2);
      ctx.fill();
    });
    // Channel sidebar
    ctx.fillStyle = '#161a23';
    ctx.fillRect(38, 0, 112, 288);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i === 2 ? 'rgba(88, 101, 242, 0.35)' : 'rgba(148, 163, 184, 0.16)';
      ctx.fillRect(48, 22 + i * 24, 88, 12);
    }
    // Chat stream messages
    for (let i = 0; i < 6; i++) {
      const y = 24 + i * 36;
      ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#a78bfa';
      ctx.beginPath();
      ctx.arc(172, y + 6, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.fillRect(188, y - 2, 76 + (i % 3) * 28, 7);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(188, y + 10, 180 + (i % 2) * 70, 6);
    }
    // Bottom-left music mini-player
    ctx.fillStyle = '#0e1117';
    ctx.fillRect(42, 224, 104, 54);
    ctx.fillStyle = '#1db954';
    ctx.fillRect(50, 234, 24, 24);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(80, 238, 56, 5);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(80, 248, 42, 4);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(50, 266, 88, 4);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(50, 266, 54, 4);
  } else {
    // Right monitor: dark code editor + hardware telemetry panel
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, 512, 288);
    // Top editor tab bar
    ctx.fillStyle = '#161b22';
    ctx.fillRect(0, 0, 512, 24);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(84, 0, 96, 24);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(84, 22, 96, 2);
    // File tree sidebar
    ctx.fillStyle = '#11161f';
    ctx.fillRect(0, 24, 84, 264);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i === 3 ? 'rgba(56, 189, 248, 0.25)' : 'rgba(148, 163, 184, 0.18)';
      ctx.fillRect(12, 38 + i * 20, 56, 7);
    }
    // Syntax-highlighted code lines
    const syntax = ['#38bdf8', '#f59e0b', '#a78bfa', '#34d399', '#e2e8f0'];
    for (let row = 0; row < 11; row++) {
      const y = 38 + row * 14;
      const indent = (row % 3) * 14;
      ctx.fillStyle = syntax[row % syntax.length];
      ctx.fillRect(102 + indent, y, 42 + ((row * 17) % 52), 5);
      ctx.fillStyle = syntax[(row + 2) % syntax.length];
      ctx.fillRect(156 + indent + ((row * 17) % 52), y, 64 + ((row * 29) % 90), 5);
    }
    // Bottom hardware telemetry panel
    ctx.fillStyle = '#131924';
    ctx.fillRect(94, 200, 404, 76);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const px = 108 + i * 26;
      const py = 248 - Math.sin(i * 0.75) * 16 - (i % 3) * 5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.strokeStyle = '#34d399';
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const px = 108 + i * 26;
      const py = 258 - Math.cos(i * 0.6) * 12 - ((i + 1) % 3) * 4;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSimRacingScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Late-afternoon racing circuit sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 126);
  sky.addColorStop(0.0, '#102442');
  sky.addColorStop(0.55, '#2b5b8c');
  sky.addColorStop(0.86, '#7ba9c8');
  sky.addColorStop(1.0, '#eab676');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 640, 128);

  // Subtle sun glow on right-center horizon
  const sunGlow = ctx.createRadialGradient(415, 112, 6, 415, 112, 95);
  sunGlow.addColorStop(0, 'rgba(255, 240, 200, 0.78)');
  sunGlow.addColorStop(0.45, 'rgba(251, 186, 116, 0.32)');
  sunGlow.addColorStop(1, 'rgba(251, 186, 116, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 640, 132);

  // Trackside green grass / runoff verges below horizon
  const grass = ctx.createLinearGradient(0, 124, 0, 256);
  grass.addColorStop(0, '#2c4d2d');
  grass.addColorStop(1, '#1d361f');
  ctx.fillStyle = grass;
  ctx.fillRect(0, 124, 640, 132);

  // Distant treeline & grandstand silhouette along horizon
  ctx.fillStyle = '#1b2b22';
  ctx.beginPath();
  ctx.moveTo(0, 126);
  for (let x = 0; x <= 640; x += 28) {
    const h = 10 + ((x * 13) % 14);
    ctx.lineTo(x, 124 - h);
  }
  ctx.lineTo(640, 126);
  ctx.closePath();
  ctx.fill();

  // Grandstand roof accent on left horizon
  ctx.fillStyle = '#334155';
  ctx.fillRect(72, 108, 124, 16);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(68, 105, 132, 4);

  // Sweeping racing circuit asphalt curving gently right toward apex
  ctx.fillStyle = '#252930';
  ctx.beginPath();
  ctx.moveTo(64, 256);
  ctx.quadraticCurveTo(235, 164, 336, 124);
  ctx.lineTo(398, 124);
  ctx.quadraticCurveTo(476, 168, 594, 256);
  ctx.closePath();
  ctx.fill();

  // Subtle asphalt racing-line darkening
  ctx.strokeStyle = 'rgba(15, 18, 22, 0.45)';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(290, 256);
  ctx.quadraticCurveTo(340, 175, 368, 126);
  ctx.stroke();

  // Red-and-white apex kerbs along left & right track edges
  const drawKerb = (isLeft) => {
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const pt = (t) => {
        // Quadratic Bezier point along edge
        const p0x = isLeft ? 64 : 594;
        const p1x = isLeft ? 235 : 476;
        const p2x = isLeft ? 336 : 398;
        const p0y = 256;
        const p1y = 166;
        const p2y = 124;
        const u = 1 - t;
        return {
          x: u * u * p0x + 2 * u * t * p1x + t * t * p2x,
          y: u * u * p0y + 2 * u * t * p1y + t * t * p2y,
        };
      };
      const a = pt(t0);
      const b = pt(t1);
      const w0 = (1 - t0) * 16 + 3;
      const w1 = (1 - t1) * 16 + 3;
      const sign = isLeft ? -1 : 1;
      ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x + sign * w1, b.y);
      ctx.lineTo(a.x + sign * w0, a.y);
      ctx.closePath();
      ctx.fill();
    }
  };
  drawKerb(true);
  drawKerb(false);

  // Crisp white track limit lines
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(74, 256);
  ctx.quadraticCurveTo(240, 166, 338, 124);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(584, 256);
  ctx.quadraticCurveTo(470, 168, 396, 124);
  ctx.stroke();

  // Subtle cockpit hood & A-pillar framing at lower/outer edges
  ctx.fillStyle = '#0c0f14';
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(0, 212);
  ctx.quadraticCurveTo(320, 198, 640, 212);
  ctx.lineTo(640, 256);
  ctx.closePath();
  ctx.fill();

  // --- Central Digital Telemetry HUD (Gear, Speed, RPM Bar) ---
  ctx.fillStyle = 'rgba(9, 13, 20, 0.88)';
  ctx.fillRect(236, 178, 168, 68);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(236, 178, 168, 68);

  // Multi-color RPM shift bar across top of HUD
  const rpmColors = [
    '#22c55e', '#22c55e', '#22c55e', '#22c55e', '#22c55e',
    '#f59e0b', '#f59e0b', '#f59e0b',
    '#ef4444', '#ef4444', '#ef4444', '#334155',
  ];
  rpmColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(244 + i * 13, 185, 10, 8);
  });

  // Large gear indicator
  ctx.fillStyle = '#facc15';
  ctx.font = '700 34px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('4', 320, 220);

  // Speed readout (left of gear)
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 18px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('218', 292, 216);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 9px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('KM/H', 292, 232);

  // Delta / lap readout (right of gear)
  ctx.fillStyle = '#34d399';
  ctx.font = '700 14px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('-0.24', 346, 215);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 10px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('1:42.8', 346, 232);

  // Left wing mini track-map widget
  ctx.fillStyle = 'rgba(9, 13, 20, 0.76)';
  ctx.fillRect(22, 26, 78, 62);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(36, 70);
  ctx.bezierCurveTo(32, 40, 88, 32, 86, 56);
  ctx.bezierCurveTo(84, 78, 52, 80, 36, 70);
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(62, 42, 4, 0, Math.PI * 2);
  ctx.fill();

  // Right wing tire temps & standings widget
  ctx.fillStyle = 'rgba(9, 13, 20, 0.76)';
  ctx.fillRect(536, 26, 82, 62);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 11px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('P2  LAP 6/12', 544, 42);
  // 4 green-warm tire blocks
  [
    [554, 54], [574, 54],
    [554, 68], [574, 68],
  ].forEach(([tx, ty]) => {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(tx, ty, 12, 10);
  });
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 10px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('84°', 592, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMirrorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Bright silvery-cool mirror glass base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 256, 512);
  baseGrad.addColorStop(0.0, '#e8f0f6');
  baseGrad.addColorStop(0.32, '#dce6ef');
  baseGrad.addColorStop(0.62, '#cbd8e4');
  baseGrad.addColorStop(0.85, '#dce7f0');
  baseGrad.addColorStop(1.0, '#e8f0f6');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 512);

  // Soft diagonal light-reflection sheen bands
  const drawDiagonalBand = (x0, y0, x1, y1, halfWidth, stops) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * halfWidth;
    const ny = (dx / len) * halfWidth;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const g = ctx.createLinearGradient(mx - nx, my - ny, mx + nx, my + ny);
    for (const [pos, col] of stops) g.addColorStop(pos, col);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 - nx, y0 - ny);
    ctx.lineTo(x1 - nx, y1 - ny);
    ctx.lineTo(x1 + nx, y1 + ny);
    ctx.lineTo(x0 + nx, y0 + ny);
    ctx.closePath();
    ctx.fill();
  };

  // Broad upper-left to mid-right daylight sheen
  drawDiagonalBand(-40, 145, 296, 15, 58, [
    [0.0, 'rgba(245, 249, 252, 0.0)'],
    [0.35, 'rgba(245, 249, 252, 0.55)'],
    [0.52, 'rgba(255, 255, 255, 0.88)'],
    [0.72, 'rgba(245, 249, 252, 0.35)'],
    [1.0, 'rgba(245, 249, 252, 0.0)'],
  ]);

  // Crisp narrow specular glint parallel to main reflection
  drawDiagonalBand(-40, 232, 296, 102, 16, [
    [0.0, 'rgba(245, 249, 252, 0.0)'],
    [0.45, 'rgba(255, 255, 255, 0.82)'],
    [0.55, 'rgba(245, 249, 252, 0.72)'],
    [1.0, 'rgba(245, 249, 252, 0.0)'],
  ]);

  // Subtle cool-silver mid contrast band for depth
  drawDiagonalBand(-40, 340, 296, 210, 44, [
    [0.0, 'rgba(182, 200, 218, 0.0)'],
    [0.5, 'rgba(176, 196, 214, 0.32)'],
    [1.0, 'rgba(182, 200, 218, 0.0)'],
  ]);

  // Lower soft secondary reflection streak
  drawDiagonalBand(-40, 462, 296, 332, 34, [
    [0.0, 'rgba(245, 249, 252, 0.0)'],
    [0.45, 'rgba(245, 249, 252, 0.58)'],
    [0.58, 'rgba(255, 255, 255, 0.70)'],
    [1.0, 'rgba(245, 249, 252, 0.0)'],
  ]);

  // Subtle glass edge bevel highlight/shadow
  ctx.strokeStyle = 'rgba(130, 150, 170, 0.22)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 506);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDoormatTexture(hexColor = '#35393f') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const baseColor = new THREE.Color(hexColor);
  const baseHsl = { h: 0, s: 0, l: 0 };
  baseColor.getHSL(baseHsl);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  // Deterministic PRNG for woven/coir micro-grain
  let seed = 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const grooveColor = new THREE.Color().setHSL(
    baseHsl.h,
    THREE.MathUtils.clamp(baseHsl.s * 1.05, 0, 1),
    THREE.MathUtils.clamp(baseHsl.l * 0.72, 0.03, 0.92)
  );
  const ridgeColor = new THREE.Color().setHSL(
    baseHsl.h,
    THREE.MathUtils.clamp(baseHsl.s * 0.95, 0, 1),
    THREE.MathUtils.clamp(baseHsl.l * 1.18 + 0.03, 0.06, 0.95)
  );
  const fleckDark = new THREE.Color().setHSL(
    baseHsl.h,
    baseHsl.s,
    THREE.MathUtils.clamp(baseHsl.l * 0.62, 0.02, 0.88)
  );
  const fleckLight = new THREE.Color().setHSL(
    baseHsl.h,
    THREE.MathUtils.clamp(baseHsl.s * 0.88, 0, 1),
    THREE.MathUtils.clamp(baseHsl.l * 1.28 + 0.05, 0.08, 0.97)
  );

  // Horizontal ribbed channels
  const ribPitch = 8;
  for (let y = 0; y < 256; y += ribPitch) {
    ctx.fillStyle = `#${grooveColor.getHexString()}`;
    ctx.fillRect(0, y, 256, 2);
    ctx.fillStyle = `#${ridgeColor.getHexString()}`;
    ctx.fillRect(0, y + 3, 256, 2);
  }

  // Fine cross-woven textile / coir fibers along each rib
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 4) {
      const r = rand();
      if (r < 0.24) {
        ctx.fillStyle = `#${fleckDark.getHexString()}`;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(x, y, 2 + Math.floor(rand() * 3), 1);
      } else if (r > 0.76) {
        ctx.fillStyle = `#${fleckLight.getHexString()}`;
        ctx.globalAlpha = 0.38;
        ctx.fillRect(x, y, 2 + Math.floor(rand() * 3), 1);
      }
    }
  }
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralItemGroup(item, shop) {
  const grp = new THREE.Group();
  const s = item.size_mm || shop.dimensions_mm || { w: 800, d: 800, h: 800 };
  const w = (s.w || 800) / 1000;
  const h = (s.h || 800) / 1000;
  const d = (s.d || 800) / 1000;
  const color = item.color_hex || shop.color_hex || '#c8bfb2';

  const mainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.55,
    metalness: 0.08,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.4, metalness: 0.3 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xc8cdd3, roughness: 0.25, metalness: 0.85 });
  const fabricLight = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.85 });

  const idLower = String(item.id || '').toLowerCase();

  if (idLower.includes('fridge')) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.30, metalness: 0.55 });
    const plinthH = 0.035;
    const bodyH = h - plinthH;
    const seamY = plinthH + bodyH * 0.38;
    // Recessed dark base plinth
    addBox(grp, w - 0.02, plinthH, d - 0.04, 0, plinthH / 2, -0.01, darkMat);
    // Main cabinet body
    addBox(grp, w, bodyH, d, 0, plinthH + bodyH / 2, 0, bodyMat);
    // Crisp beveled gap / recessed pocket handle between freezer and fridge doors
    addBox(grp, w * 0.98, 0.016, 0.018, 0, seamY, d / 2 - 0.004, darkMat);
    // Slim dark LED temperature display panel on upper fridge door
    addBox(grp, 0.09, 0.026, 0.006, 0, plinthH + bodyH * 0.78, d / 2 + 0.002, darkMat);
  } else if (idLower.includes('dishwasher')) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.32, metalness: 0.45 });
    const plinthH = 0.09;
    const doorH = h - plinthH;
    // Dark recessed toe-kick plinth
    addBox(grp, w - 0.02, plinthH, d - 0.05, 0, plinthH / 2, -0.015, darkMat);
    // Main dishwasher body
    addBox(grp, w, doorH, d, 0, plinthH + doorH / 2, 0, bodyMat);
    // Upper control fascia with recessed pocket handle cutout
    addBox(grp, w * 0.96, 0.105, 0.014, 0, h - 0.058, d / 2 + 0.003, darkMat);
    addBox(grp, 0.24, 0.022, 0.012, 0, h - 0.095, d / 2 + 0.008, metalMat);
    // Small digital LED time display
    addBox(grp, 0.055, 0.020, 0.006, 0, h - 0.042, d / 2 + 0.010, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  } else if (idLower.includes('washing-machine') || idLower.includes('wasmachine')) {
    // Front-loading washing machine (slightly oversize shell by 4-6 mm to cleanly cover Base wm placeholder without z-fighting)
    const cw = w + 0.008;
    const ch = h + 0.004;
    const cd = d + 0.012;
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.28, metalness: 0.08 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.32, metalness: 0.05 });
    const glassDoorMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.72,
    });
    const drumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 });
    const plinthH = 0.045;
    const topH = 0.026;
    const bodyH = ch - plinthH - topH;

    // Recessed plinth & main casing
    addBox(grp, cw - 0.016, plinthH, cd - 0.03, 0, plinthH / 2, -0.008, darkMat);
    addBox(grp, cw, bodyH, cd, 0, plinthH + bodyH / 2, 0, bodyMat);
    // Beveled top worktop plate
    addBox(grp, cw + 0.004, topH, cd + 0.004, 0, ch - topH / 2, 0, topMat);

    // Upper control panel fascia
    const panelH = 0.13;
    const panelY = ch - topH - panelH / 2;
    addBox(grp, cw * 0.98, 0.004, 0.008, 0, ch - topH - panelH, cd / 2 + 0.002, darkMat);
    // Detergent drawer (left)
    addBox(grp, cw * 0.30, panelH * 0.72, 0.010, -cw * 0.31, panelY, cd / 2 + 0.003, topMat);
    addBox(grp, cw * 0.16, 0.014, 0.012, -cw * 0.31, panelY - 0.022, cd / 2 + 0.005, metalMat);
    // Central rotary program dial
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.022, 24), metalMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, panelY, cd / 2 + 0.010);
    grp.add(dial);
    const dialCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 24), darkMat);
    dialCap.rotation.x = Math.PI / 2;
    dialCap.position.set(0, panelY, cd / 2 + 0.011);
    grp.add(dialCap);
    // Digital LED display panel (right)
    addBox(grp, cw * 0.30, panelH * 0.52, 0.008, cw * 0.28, panelY, cd / 2 + 0.003, darkMat);
    addBox(grp, 0.055, 0.020, 0.005, cw * 0.26, panelY, cd / 2 + 0.007, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

    // Circular front-loading porthole door
    const doorY = plinthH + (bodyH - panelH) * 0.50;
    const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.028, 32), darkMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.set(0, doorY, cd / 2 + 0.012);
    grp.add(outerRing);
    const chromeRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.014, 12, 32), metalMat);
    chromeRing.position.set(0, doorY, cd / 2 + 0.024);
    grp.add(chromeRing);
    const drumBg = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.016, 28), drumMat);
    drumBg.rotation.x = Math.PI / 2;
    drumBg.position.set(0, doorY, cd / 2 + 0.014);
    grp.add(drumBg);
    const glassPane = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.012, 28), glassDoorMat);
    glassPane.rotation.x = Math.PI / 2;
    glassPane.position.set(0, doorY, cd / 2 + 0.025);
    grp.add(glassPane);
    // Door handle recess on right side
    addBox(grp, 0.024, 0.075, 0.016, 0.195, doorY + 0.02, cd / 2 + 0.024, metalMat);
  } else if (idLower.includes('dryer') || idLower.includes('droger')) {
    // Heat-pump tumble dryer (matching 60x60x85 front-loader with tinted door & filter grille)
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.28, metalness: 0.08 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.32, metalness: 0.05 });
    const glassDoorMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.10,
      metalness: 0.25,
      transparent: true,
      opacity: 0.85,
    });
    const plinthH = 0.045;
    const topH = 0.026;
    const bodyH = h - plinthH - topH;

    // Optional stacking kit collar (tussenstuk) when stacked on top of a washing machine
    if ((item.position_m?.y || 0) > 0.5) {
      addBox(grp, w + 0.012, 0.024, d + 0.012, 0, -0.008, 0, topMat);
      addBox(grp, w * 0.88, 0.008, 0.016, 0, -0.008, d / 2 + 0.006, darkMat); // pull-out folding tray lip
    }

    addBox(grp, w - 0.016, plinthH, d - 0.03, 0, plinthH / 2, -0.008, darkMat);
    addBox(grp, w, bodyH, d, 0, plinthH + bodyH / 2, 0, bodyMat);
    addBox(grp, w + 0.004, topH, d + 0.004, 0, h - topH / 2, 0, topMat);

    // Control fascia
    const panelH = 0.13;
    const panelY = h - topH - panelH / 2;
    addBox(grp, w * 0.98, 0.004, 0.008, 0, h - topH - panelH, d / 2 + 0.002, darkMat);
    // Water condensation tank drawer (left)
    addBox(grp, w * 0.32, panelH * 0.72, 0.010, -w * 0.30, panelY, d / 2 + 0.003, topMat);
    addBox(grp, w * 0.18, 0.014, 0.012, -w * 0.30, panelY - 0.022, d / 2 + 0.005, darkMat);
    // Center rotary program dial
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.022, 24), darkMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, panelY, d / 2 + 0.010);
    grp.add(dial);
    // Digital LED display (right, warm amber indicator)
    addBox(grp, w * 0.30, panelH * 0.52, 0.008, w * 0.28, panelY, d / 2 + 0.003, darkMat);
    addBox(grp, 0.055, 0.020, 0.005, w * 0.26, panelY, d / 2 + 0.007, new THREE.MeshBasicMaterial({ color: 0xf59e0b }));

    // Large tinted circular dryer door
    const doorY = plinthH + (bodyH - panelH) * 0.52;
    const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.030, 32), darkMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.set(0, doorY, d / 2 + 0.013);
    grp.add(outerRing);
    const glassPane = new THREE.Mesh(new THREE.CylinderGeometry(0.190, 0.190, 0.014, 28), glassDoorMat);
    glassPane.rotation.x = Math.PI / 2;
    glassPane.position.set(0, doorY, d / 2 + 0.026);
    grp.add(glassPane);
    // Lower-left heat-pump condenser filter flap
    addBox(grp, 0.18, 0.09, 0.008, -w * 0.28, plinthH + 0.065, d / 2 + 0.002, topMat);
    addBox(grp, 0.16, 0.004, 0.010, -w * 0.28, plinthH + 0.11, d / 2 + 0.003, darkMat);
  } else if (idLower.includes('freezer') || idLower.includes('vriezer') || idLower.includes('vrieskast')) {
    // Separate upright freestanding freezer
    const bodyMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.26, metalness: 0.15 });
    const plinthH = 0.04;
    const bodyH = h - plinthH;
    // Recessed dark base plinth
    addBox(grp, w - 0.02, plinthH, d - 0.04, 0, plinthH / 2, -0.01, darkMat);
    // Main freezer cabinet
    addBox(grp, w, bodyH, d - 0.04, 0, plinthH + bodyH / 2, -0.02, bodyMat);
    // Full-height insulated door panel
    addBox(grp, w - 0.006, bodyH - 0.012, 0.042, 0, plinthH + bodyH / 2, d / 2 - 0.021, bodyMat);
    // Subtle dark gasket seam around door
    addBox(grp, w - 0.002, bodyH - 0.006, 0.008, 0, plinthH + bodyH / 2, d / 2 - 0.044, darkMat);
    // Top temperature display strip (-18°C ice-blue LED)
    addBox(grp, 0.12, 0.028, 0.008, 0, h - 0.055, d / 2 + 0.002, darkMat);
    addBox(grp, 0.045, 0.012, 0.006, 0, h - 0.055, d / 2 + 0.006, new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
    // Handle: horizontal recessed/bar handle at top for compact table-model (<= 1.0 m), vertical bar handle for tall upright
    if (h <= 1.05) {
      addBox(grp, w * 0.42, 0.016, 0.018, 0, h - 0.095, d / 2 + 0.022, metalMat);
      addBox(grp, 0.018, 0.016, 0.024, -w * 0.19, h - 0.095, d / 2 + 0.010, metalMat);
      addBox(grp, 0.018, 0.016, 0.024, w * 0.19, h - 0.095, d / 2 + 0.010, metalMat);
    } else {
      const handleH = Math.min(0.42, bodyH * 0.34);
      const handleY = Math.min(h - 0.32, plinthH + bodyH * 0.68);
      addBox(grp, 0.018, handleH, 0.018, -w / 2 + 0.045, handleY, d / 2 + 0.028, metalMat);
      addBox(grp, 0.018, 0.018, 0.032, -w / 2 + 0.045, handleY + handleH / 2 - 0.02, d / 2 + 0.012, metalMat);
      addBox(grp, 0.018, 0.018, 0.032, -w / 2 + 0.045, handleY - handleH / 2 + 0.02, d / 2 + 0.012, metalMat);
    }
  } else if (idLower.includes('drying-rack') || idLower.includes('droogrek') || idLower.includes('wasrek')) {
    // Foldable X-frame clothes drying rack (wasrek) with parallel drying rods & a couple of draped towels/shirts
    const frameMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.35, metalness: 0.35 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.30, metalness: 0.55 });
    const cloth1Mat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.90 });
    const cloth2Mat = new THREE.MeshStandardMaterial({ color: 0xd6cbbd, roughness: 0.90 });
    const frameY = h * 0.88;
    const halfW = w * 0.48;
    const halfD = d * 0.46;

    // X-crossed tubular legs (front & back)
    const legLen = Math.hypot(w * 0.56, frameY);
    const legAngle = Math.atan2(w * 0.56, frameY);
    [-halfD, halfD].forEach((lz) => {
      const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, legLen, 10), frameMat);
      legA.position.set(0, frameY / 2, lz);
      legA.rotation.z = legAngle;
      grp.add(legA);

      const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, legLen, 10), frameMat);
      legB.position.set(0, frameY / 2, lz);
      legB.rotation.z = -legAngle;
      grp.add(legB);

      // Dark foot caps
      [-w * 0.28, w * 0.28].forEach((fx) => {
        addBox(grp, 0.028, 0.018, 0.024, fx, 0.009, lz, darkMat);
      });
    });
    // Cross-bars joining front/back legs at bottom & center pivot
    addBox(grp, 0.014, 0.014, d * 0.92, -w * 0.28, 0.025, 0, frameMat);
    addBox(grp, 0.014, 0.014, d * 0.92, w * 0.28, 0.025, 0, frameMat);
    addBox(grp, 0.014, 0.014, d * 0.94, 0, frameY * 0.50, 0, darkMat);

    // Main horizontal top frame rectangle
    addBox(grp, w * 0.66, 0.016, 0.016, 0, frameY, -halfD, frameMat);
    addBox(grp, w * 0.66, 0.016, 0.016, 0, frameY, halfD, frameMat);
    addBox(grp, 0.016, 0.016, d * 0.92, -w * 0.33, frameY, 0, frameMat);
    addBox(grp, 0.016, 0.016, d * 0.92, w * 0.33, frameY, 0, frameMat);

    // Parallel drying wires across main bed
    const numWires = 8;
    for (let i = 1; i < numWires; i += 1) {
      const wz = -halfD + (i / numWires) * (halfD * 2);
      addBox(grp, w * 0.64, 0.005, 0.005, 0, frameY, wz, wireMat);
    }

    // Two slightly angled side wings (vleugels)
    [-1, 1].forEach((side) => {
      const wingGrp = new THREE.Group();
      wingGrp.position.set(side * w * 0.33, frameY, 0);
      wingGrp.rotation.z = side * 0.22;
      const wingLen = w * 0.19;
      addBox(wingGrp, wingLen, 0.014, 0.014, side * wingLen / 2, 0, -halfD, frameMat);
      addBox(wingGrp, wingLen, 0.014, 0.014, side * wingLen / 2, 0, halfD, frameMat);
      addBox(wingGrp, 0.014, 0.014, d * 0.92, side * wingLen, 0, 0, frameMat);
      for (let i = 1; i <= 3; i += 1) {
        const wx = side * (i / 4) * wingLen;
        addBox(wingGrp, 0.005, 0.005, d * 0.90, wx, 0, 0, wireMat);
      }
      grp.add(wingGrp);
    });

    // Subtle draped towel & shirt for instant visual recognition
    addBox(grp, 0.28, 0.34, 0.018, -0.14, frameY - 0.17, -halfD * 0.35, cloth1Mat);
    addBox(grp, 0.24, 0.28, 0.016, 0.16, frameY - 0.14, halfD * 0.30, cloth2Mat);
  } else if (idLower.includes('ceiling-')) {
    // Modern flush / semi-flush ceiling light fixture with warm glowing diffuser
    const drumMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.72, metalness: 0.05 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xfff4dd,
      emissive: 0xffd599,
      emissiveIntensity: 0.85,
      roughness: 0.4,
    });
    const r = Math.min(w, d) * 0.48;
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 18), darkMat);
    canopy.position.set(0, h - 0.012, 0);
    grp.add(canopy);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.96, h * 0.68, 28), drumMat);
    shade.position.set(0, h * 0.42, 0);
    grp.add(shade);
    const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.016, 28), glowMat);
    diffuser.position.set(0, h * 0.08, 0);
    grp.add(diffuser);
  } else if (idLower.includes('tv-led-strip')) {
    // Warm ambient LED backlight strip behind TV
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      emissive: 0xffb35c,
      emissiveIntensity: 1.1,
      roughness: 0.3,
    });
    addBox(grp, w, 0.016, d, 0, h - 0.01, 0, ledMat);
    addBox(grp, w, 0.016, d, 0, 0.01, 0, ledMat);
    addBox(grp, 0.016, h, d, -w / 2 + 0.01, h / 2, 0, ledMat);
    addBox(grp, 0.016, h, d, w / 2 - 0.01, h / 2, 0, ledMat);
  } else if (idLower.includes('plant-uplight')) {
    // Compact floor canister spotlight aimed upward
    const body = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.38, w * 0.44, h * 0.85, 20), darkMat);
    body.position.set(0, h * 0.45, 0);
    grp.add(body);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(w * 0.32, w * 0.32, 0.015, 20),
      new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffca7a, emissiveIntensity: 1.0 })
    );
    lens.position.set(0, h * 0.88, 0);
    grp.add(lens);
  } else if (idLower.includes('office-blind') || idLower.includes('blind')) {
    // Window roller / venetian blind
    const blindMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.78 });
    addBox(grp, w, 0.045, d, 0, h - 0.022, 0, darkMat); // top cassette
    addBox(grp, w - 0.01, h - 0.06, 0.012, 0, (h - 0.04) / 2, 0, blindMat);
    addBox(grp, w - 0.01, 0.020, 0.022, 0, 0.015, 0, metalMat); // bottom weight bar
  } else if (idLower.includes('kitchen-styling')) {
    // Countertop styling: wooden cutting board, matte kettle & ceramic herb pot
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c7651, roughness: 0.65 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4a7c4e, roughness: 0.75 });
    addBox(grp, w * 0.48, 0.018, d * 0.78, -w * 0.22, 0.009, 0, woodMat);
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, h * 0.78, 18), darkMat);
    kettle.position.set(w * 0.20, h * 0.40, -d * 0.08);
    grp.add(kettle);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.11, 16), fabricLight);
    pot.position.set(-w * 0.24, 0.072, d * 0.14);
    grp.add(pot);
    const herb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), leafMat);
    herb.position.set(-w * 0.24, 0.155, d * 0.14);
    grp.add(herb);
  } else if (idLower.includes('cooktop')) {
    // Sleek beveled matte-black ceramic glass top
    const glassTopMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.14, metalness: 0.25 });
    addBox(grp, w, h, d, 0, h / 2, 0, glassTopMat);
    // 4 crisp induction zone circles
    const ringGeo = new THREE.RingGeometry(0.068, 0.084, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x9aa4b2 });
    [
      [-w * 0.24, -d * 0.22],
      [w * 0.24, -d * 0.22],
      [-w * 0.24, d * 0.22],
      [w * 0.24, d * 0.22],
    ].forEach(([rx, rz]) => {
      const r = new THREE.Mesh(ringGeo, ringMat);
      r.position.set(rx, h + 0.002, rz);
      grp.add(r);
    });
    // Front-center touch-slider strip with subtle LED indicator dots
    addBox(grp, w * 0.44, 0.003, 0.036, 0, h + 0.002, d / 2 - 0.045, darkMat);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    [-0.08, -0.03, 0.03, 0.08].forEach((lx) => {
      addBox(grp, 0.008, 0.004, 0.008, lx, h + 0.003, d / 2 - 0.045, ledMat);
    });
  } else if (idLower.includes('corner-couch') || idLower.includes('l-sofa')) {
    const seatD = Math.min(0.85, w * 0.58);
    const chaiseD = Math.min(0.85, d * 0.42);
    const legH = 0.06;
    const seatH = Math.min(0.42, h * 0.54);
    const backT = 0.20;
    const armT = 0.16;
    const armH = Math.min(0.60, h * 0.78);
    const baseH = seatH - legH;
    const trimH = 0.04;
    const cushionH = Math.max(0.08, baseH - trimH);

    // 6 short dark legs under the corners of the L-footprint
    const legPts = [
      [w / 2 - 0.05, -d / 2 + 0.05],
      [w / 2 - seatD + 0.05, -d / 2 + 0.05],
      [w / 2 - 0.05, d / 2 - 0.05],
      [w / 2 - seatD + 0.05, d / 2 - chaiseD + 0.05],
      [-w / 2 + 0.05, d / 2 - chaiseD + 0.05],
      [-w / 2 + 0.05, d / 2 - 0.05],
    ];
    legPts.forEach(([lx, lz]) => addBox(grp, 0.05, legH, 0.05, lx, legH / 2, lz, darkMat));

    // Main sofa base trim + seat cushions (x: [w/2 - seatD, w/2], z: [-d/2, d/2])
    const mainX = w / 2 - seatD / 2;
    addBox(grp, seatD, trimH, d, mainX, legH + trimH / 2, 0, darkMat);
    const mainCushionD = (d - 0.04) / 3;
    for (let i = 0; i < 3; i++) {
      const cz = -d / 2 + 0.02 + mainCushionD * (i + 0.5);
      addBox(grp, seatD - 0.02, cushionH, mainCushionD - 0.015, mainX, legH + trimH + cushionH / 2, cz, mainMat);
    }

    // South chaise/return base trim + seat (x: [-w/2, w/2 - seatD], z: [d/2 - chaiseD, d/2])
    const chaiseW = w - seatD;
    if (chaiseW > 0.05) {
      const chaiseX = -w / 2 + chaiseW / 2;
      const chaiseZ = d / 2 - chaiseD / 2;
      addBox(grp, chaiseW, trimH, chaiseD, chaiseX, legH + trimH / 2, chaiseZ, darkMat);
      addBox(grp, chaiseW - 0.015, cushionH, chaiseD - 0.02, chaiseX, legH + trimH + cushionH / 2, chaiseZ, mainMat);
    }

    // East backrest (x: [w/2 - backT, w/2], z: [-d/2, d/2], y: [seatH, h])
    const backH = Math.max(0.15, h - seatH);
    addBox(grp, backT, backH, d, w / 2 - backT / 2, seatH + backH / 2, 0, darkMat);
    for (let i = 0; i < 3; i++) {
      const cz = -d / 2 + 0.04 + ((d - 0.08) / 3) * (i + 0.5);
      addBox(grp, 0.10, backH * 0.86, (d - 0.12) / 3, w / 2 - backT - 0.04, seatH + backH * 0.45, cz, mainMat);
    }

    // South backrest (x: [-w/2, w/2 - backT], z: [d/2 - backT, d/2], y: [seatH, h])
    const southBackW = w - backT;
    if (southBackW > 0.05) {
      addBox(grp, southBackW, backH, backT, -w / 2 + southBackW / 2, seatH + backH / 2, d / 2 - backT / 2, darkMat);
      addBox(grp, southBackW * 0.88, backH * 0.86, 0.10, -w / 2 + southBackW / 2, seatH + backH * 0.45, d / 2 - backT - 0.04, mainMat);
    }

    // North armrest (x: [w/2 - seatD, w/2], z: [-d/2, -d/2 + armT], y: [seatH, armH])
    const armHActual = Math.max(0.10, armH - seatH);
    addBox(grp, seatD, armHActual, armT, mainX, seatH + armHActual / 2, -d / 2 + armT / 2, mainMat);
  } else if (idLower.includes('sofa')) {
    addBox(grp, w, h * 0.42, d, 0, h * 0.21, 0, mainMat); // seat base
    addBox(grp, w, h * 0.58, d * 0.22, 0, h * 0.71, -d * 0.39, mainMat); // backrest
    addBox(grp, w * 0.10, h * 0.34, d, -w * 0.45, h * 0.55, 0, mainMat); // left arm
    addBox(grp, w * 0.10, h * 0.34, d, w * 0.45, h * 0.55, 0, mainMat); // right arm
  } else if (/(^|-)bed($|-)/.test(idLower)) {
    addBox(grp, w, h * 0.28, d, 0, h * 0.14, 0, mainMat); // frame
    addBox(grp, w * 0.94, h * 0.20, d * 0.92, 0, h * 0.38, d * 0.02, fabricLight); // mattress
    addBox(grp, w, h, 0.08, 0, h * 0.5, -d * 0.46, mainMat); // headboard
    addBox(grp, w * 0.36, 0.10, 0.38, -w * 0.22, h * 0.53, -d * 0.30, fabricLight); // pillow L
    addBox(grp, w * 0.36, 0.10, 0.38, w * 0.22, h * 0.53, -d * 0.30, fabricLight); // pillow R
  } else if (idLower.includes('doormat') || idLower.includes('deurmat')) {
    const matColor = item.color_hex || shop.color_hex || '#35393f';
    const baseY = 0.008; // Sits cleanly on top of 8 mm PVC flooring with zero z-fighting
    const matH = Math.max(0.010, h);
    const borderH = matH * 0.72;
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x1a1c20,
      roughness: 0.88,
      metalness: 0.05,
    });
    const weaveMat = new THREE.MeshStandardMaterial({
      map: makeDoormatTexture(matColor),
      roughness: 0.96,
      metalness: 0.0,
    });
    // Slim matte-black rubber perimeter border
    addBox(grp, w, borderH, d, 0, baseY + borderH / 2, 0, rubberMat, false);
    // Slightly raised inner woven/ribbed textile mat
    const innerW = Math.max(0.08, w - 0.05);
    const innerD = Math.max(0.08, d - 0.05);
    const innerH = Math.max(0.004, matH - 0.001);
    addBox(grp, innerW, innerH, innerD, 0, baseY + 0.001 + innerH / 2, 0, weaveMat, false);
  } else if (idLower.includes('shoe-rack') || idLower.includes('schoenenrek')) {
    const legW = 0.032;
    const sideX = w / 2 - 0.02;
    const frontZ = d / 2 - legW / 2;
    const rearZ = -d / 2 + legW / 2;
    const tier1Y = Math.min(0.11, h * 0.30);
    const tier2Y = Math.min(0.27, h * 0.73);
    const stretcherD = Math.max(0.06, d - 0.04);

    // 2 solid-wood side end frames (front & rear vertical legs + top & lower horizontal stretchers)
    for (const sx of [-sideX, sideX]) {
      addBox(grp, legW, h, legW, sx, h / 2, frontZ, mainMat);
      addBox(grp, legW, h, legW, sx, h / 2, rearZ, mainMat);
      addBox(grp, 0.026, 0.028, stretcherD, sx, tier2Y, 0, mainMat);
      addBox(grp, 0.026, 0.028, stretcherD, sx, tier1Y, 0, mainMat);
    }

    // 2 tiers of brushed stainless-steel cylindrical shoe rails (2 parallel rails per tier)
    const railLen = Math.max(0.10, w - 0.04);
    const railGeo = new THREE.CylinderGeometry(0.009, 0.009, railLen, 14);
    railGeo.rotateZ(Math.PI / 2);
    for (const ry of [tier1Y, tier2Y]) {
      for (const rz of [-0.075, 0.075]) {
        const rail = new THREE.Mesh(railGeo, metalMat);
        rail.position.set(0, ry, rz);
        rail.castShadow = true;
        rail.receiveShadow = true;
        grp.add(rail);
      }
    }

    // 3 neat pairs of stylized minimalist shoes/sneakers facing local +Z
    const liningMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.92 });
    const addShoe = (sx, baseY, sz, yaw, upperMat, soleMat, accentMat, isBoot = false) => {
      const shoe = new THREE.Group();
      const soleH = 0.022;
      const upperH = isBoot ? 0.088 : 0.054;
      // Sculpted sole
      addBox(shoe, 0.088, soleH, 0.244, 0, soleH / 2, 0, soleMat);
      // Heel / mid upper body
      addBox(shoe, 0.082, upperH, 0.148, 0, soleH + upperH / 2, -0.042, upperMat);
      // Lower sculpted toe box
      addBox(shoe, 0.080, 0.036, 0.098, 0, soleH + 0.018, 0.068, upperMat);
      // Toe cap bumper
      addBox(shoe, 0.074, 0.024, 0.022, 0, soleH + 0.012, 0.112, accentMat);
      // Ankle collar opening recess
      addBox(shoe, 0.058, 0.008, 0.068, 0, soleH + upperH + 0.001, -0.058, liningMat);
      // Instep tongue / lace accent
      const tongue = addBox(shoe, 0.046, 0.012, 0.056, 0, soleH + (isBoot ? 0.062 : 0.048), 0.020, accentMat);
      tongue.rotation.x = 0.34;
      shoe.position.set(sx, baseY, sz);
      shoe.rotation.y = yaw;
      grp.add(shoe);
    };

    // Pair 1 (top tier, left): crisp white minimalist sneakers
    const whiteUpper = new THREE.MeshStandardMaterial({ color: 0xf2f0eb, roughness: 0.62 });
    const whiteSole = new THREE.MeshStandardMaterial({ color: 0xe3dfd6, roughness: 0.78 });
    const greyAccent = new THREE.MeshStandardMaterial({ color: 0xc5c9cf, roughness: 0.72 });
    addShoe(-0.23, tier2Y + 0.009, 0.005, 0.05, whiteUpper, whiteSole, greyAccent, false);
    addShoe(-0.125, tier2Y + 0.009, 0.010, -0.03, whiteUpper, whiteSole, greyAccent, false);

    // Pair 2 (top tier, right): dark navy/charcoal sneakers
    const navyUpper = new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.76 });
    const crispSole = new THREE.MeshStandardMaterial({ color: 0xefeee9, roughness: 0.75 });
    const slateAccent = new THREE.MeshStandardMaterial({ color: 0x46556a, roughness: 0.70 });
    addShoe(0.105, tier2Y + 0.009, 0.008, 0.04, navyUpper, crispSole, slateAccent, false);
    addShoe(0.215, tier2Y + 0.009, 0.004, -0.06, navyUpper, crispSole, slateAccent, false);

    // Pair 3 (bottom tier, center-left): warm tan boots/shoes (top cleanly below upper rails)
    const tanUpper = new THREE.MeshStandardMaterial({ color: 0xa87648, roughness: 0.78 });
    const espressoSole = new THREE.MeshStandardMaterial({ color: 0x2b211a, roughness: 0.85 });
    const tanAccent = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.84 });
    addShoe(-0.155, tier1Y + 0.009, 0.006, 0.03, tanUpper, espressoSole, tanAccent, true);
    addShoe(-0.045, tier1Y + 0.009, 0.012, -0.05, tanUpper, espressoSole, tanAccent, true);
  } else if (idLower.includes('coat-rack') || idLower.includes('coatrack') || idLower.includes('kapstok')) {
    const bracketW = 0.030;
    const sideX = w / 2 - 0.02;
    const backPostZ = -d / 2 + 0.018;
    const shelfY = h - 0.022;
    const hangerY = 0.06;
    const hangerZ = 0.04;

    // 2 sculpted vertical wooden wall-mount side brackets with top arm & angled diagonal strut
    const strutP1Y = 0.045;
    const strutP1Z = backPostZ + 0.010;
    const strutP2Y = shelfY - 0.012;
    const strutP2Z = d / 2 - 0.045;
    const strutDy = strutP2Y - strutP1Y;
    const strutDz = strutP2Z - strutP1Z;
    const strutLen = Math.hypot(strutDy, strutDz);
    const strutAngle = -Math.atan2(strutDy, strutDz);
    const stubD = Math.max(0.05, (hangerZ + 0.012) - backPostZ);

    for (const sx of [-sideX, sideX]) {
      // Back vertical wall post (y: 0..h)
      addBox(grp, bracketW, h, 0.032, sx, h / 2, backPostZ, mainMat);
      // Top horizontal shelf arm
      addBox(grp, bracketW, 0.032, d, sx, shelfY, 0, mainMat);
      // Angled diagonal strut support
      const strut = addBox(
        grp,
        0.022,
        0.024,
        strutLen,
        sx,
        (strutP1Y + strutP2Y) / 2,
        (strutP1Z + strutP2Z) / 2,
        mainMat
      );
      strut.rotation.x = strutAngle;
      // Side support stub holding the lower stainless hanger rail
      addBox(grp, 0.018, 0.020, stubD, sx, hangerY, backPostZ + stubD / 2, mainMat);
    }

    // Top Hat/Bag Shelf: 4 parallel brushed stainless-steel horizontal rods
    const rodLen = Math.max(0.10, w - 0.04);
    const shelfRodGeo = new THREE.CylinderGeometry(0.008, 0.008, rodLen, 14);
    shelfRodGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const rz = -d * 0.36 + (i / 3) * (d * 0.72);
      const rod = new THREE.Mesh(shelfRodGeo, metalMat);
      rod.position.set(0, shelfY, rz);
      rod.castShadow = true;
      rod.receiveShadow = true;
      grp.add(rod);
    }

    // Lower horizontal stainless hanger bar
    const hangerBarGeo = new THREE.CylinderGeometry(0.009, 0.009, rodLen, 14);
    hangerBarGeo.rotateZ(Math.PI / 2);
    const hangerBar = new THREE.Mesh(hangerBarGeo, metalMat);
    hangerBar.position.set(0, hangerY, hangerZ);
    hangerBar.castShadow = true;
    hangerBar.receiveShadow = true;
    grp.add(hangerBar);

    // Rear wooden hook rail + 5 evenly spaced metallic coat hooks
    const hookRailZ = -d / 2 + 0.025;
    addBox(grp, rodLen, 0.046, 0.022, 0, 0.04, hookRailZ, mainMat);
    const hookSpan = Math.max(0.20, w - 0.16);
    for (let i = 0; i < 5; i++) {
      const hx = -hookSpan / 2 + (i / 4) * hookSpan;
      addBox(grp, 0.016, 0.024, 0.008, hx, 0.04, hookRailZ + 0.014, metalMat);
      addBox(grp, 0.008, 0.008, 0.032, hx, 0.036, hookRailZ + 0.032, metalMat);
      addBox(grp, 0.008, 0.024, 0.008, hx, 0.048, hookRailZ + 0.046, metalMat);
    }

    // 2 neatly draped jackets/coats hanging from hooks (y = 0.04 down to y = -0.78, safely above 0.37 m shoe rack)
    const addDrapedJacket = (jx, lengthM, bodyColorHex, accentColorHex, flipSleeve = 1) => {
      const jacket = new THREE.Group();
      const coatMat = new THREE.MeshStandardMaterial({ color: bodyColorHex, roughness: 0.88, metalness: 0.02 });
      const collarMat = new THREE.MeshStandardMaterial({ color: accentColorHex, roughness: 0.92, metalness: 0.02 });
      const jz = hookRailZ + 0.056;

      // Hanging collar pinch right on the hook
      addBox(jacket, 0.056, 0.068, 0.044, 0, 0.010, jz - 0.010, collarMat);
      // Tapered upper shoulders
      const upper = addBox(jacket, 0.135, 0.22, 0.082, 0, -0.115, jz + 0.006, coatMat);
      upper.rotation.x = 0.05;
      // Main pleated draped coat body down to -lengthM
      const bodyH = Math.max(0.32, lengthM - 0.18);
      const bodyCenterY = -0.18 - bodyH / 2;
      addBox(jacket, 0.155, bodyH, 0.088, 0, bodyCenterY, jz + 0.012, coatMat);
      // Soft side cloth folds for organic silhouette
      const foldL = addBox(jacket, 0.046, bodyH * 0.92, 0.072, -0.074, bodyCenterY + 0.01, jz + 0.018, coatMat);
      foldL.rotation.z = -0.04;
      const foldR = addBox(jacket, 0.046, bodyH * 0.94, 0.074, 0.072, bodyCenterY, jz + 0.014, coatMat);
      foldR.rotation.z = 0.04;
      // Draped sleeve along outer side
      const sleeve = addBox(
        jacket,
        0.054,
        bodyH * 0.72,
        0.062,
        flipSleeve * 0.084,
        -0.16 - bodyH * 0.36,
        jz + 0.028,
        collarMat
      );
      sleeve.rotation.z = flipSleeve * 0.07;
      sleeve.rotation.x = 0.05;
      // Subtle front lapel / zipper placket ridge
      addBox(jacket, 0.014, bodyH * 0.88, 0.010, 0.006, bodyCenterY, jz + 0.056, collarMat);

      jacket.position.set(jx, 0, 0);
      grp.add(jacket);
    };

    // Matte charcoal coat at x = -0.18 (drapes cleanly from y = 0.04 down to y = -0.78)
    addDrapedJacket(-0.18, 0.78, 0x2e3238, 0x202328, -1);
    // Warm olive jacket at x = +0.16 (drapes cleanly from y = 0.04 down to y = -0.72)
    addDrapedJacket(0.16, 0.72, 0x556248, 0x3b4532, 1);

    // Top hat shelf accessories resting cleanly on top of the stainless rods
    const shelfTopY = shelfY + 0.008;
    // Left: folded woven linen/felt storage box for gloves & scarves
    const boxW = 0.27;
    const boxH = 0.15;
    const boxD = 0.23;
    const feltMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc3, roughness: 0.94 });
    const leatherPullMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.78 });
    addBox(grp, boxW, boxH, boxD, -0.17, shelfTopY + boxH / 2, 0.0, feltMat);
    addBox(grp, boxW - 0.024, 0.008, boxD - 0.024, -0.17, shelfTopY + boxH + 0.001, 0.0, darkMat);
    addBox(grp, 0.058, 0.018, 0.012, -0.17, shelfTopY + boxH * 0.62, boxD / 2 + 0.005, leatherPullMat);

    // Right: stylized baseball cap resting on the hat shelf
    const capGroup = new THREE.Group();
    const capMat = new THREE.MeshStandardMaterial({ color: 0x2a3646, roughness: 0.86 });
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.086, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capMat
    );
    capDome.scale.set(0.92, 0.82, 1.06);
    capDome.castShadow = true;
    capDome.receiveShadow = true;
    capGroup.add(capDome);
    const capBtn = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8), capMat);
    capBtn.position.set(0, 0.072, 0);
    capGroup.add(capBtn);
    const visor = addBox(capGroup, 0.138, 0.007, 0.082, 0, 0.005, 0.095, capMat);
    visor.rotation.x = 0.08;
    capGroup.position.set(0.19, shelfTopY, 0.01);
    capGroup.rotation.y = -0.35;
    grp.add(capGroup);
  } else if (idLower.includes('rug') || idLower.includes('carpet') || idLower.includes('vloerkleed') || idLower.includes('runner') || idLower.includes('bath-mat')) {
    const rugMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.96,
      metalness: 0.0,
    });
    const rugH = Math.max(0.010, h);
    // Flooring top surface is at y = 0.008 m, so sit cleanly on top with zero z-fighting
    addBox(grp, w, rugH, d, 0, 0.008 + rugH / 2, 0, rugMat, false);
  } else if (idLower.includes('wardrobe')) {
    const shopId = String(item.shopping_item_id || '').toLowerCase();
    const shopName = String(shop?.name || '').toLowerCase();
    if (shopId.includes('hasvik') || shopId.includes('schuif') || shopName.includes('schuif')) {
      // PAX / HASVIK style offset sliding-door wardrobe
      const carcassD = Math.max(0.2, d - 0.055);
      addBox(grp, w, h, carcassD, 0, h / 2, -0.0275, mainMat);

      // Top & bottom brushed-aluminum sliding guide rails along the front
      addBox(grp, w, 0.018, 0.055, 0, 0.009, d / 2 - 0.0275, metalMat);
      addBox(grp, w, 0.018, 0.055, 0, h - 0.009, d / 2 - 0.0275, metalMat);

      // Left sliding door panel in the front track + slim vertical anodized aluminum edge pull
      const doorW = w * 0.506;
      const doorH = Math.max(0.1, h - 0.036);
      const frontDoorZ = d / 2 - 0.012;
      addBox(grp, doorW, doorH, 0.020, -w * 0.247, h / 2, frontDoorZ, mainMat);
      addBox(grp, 0.014, Math.max(0.1, h - 0.04), 0.024, -w / 2 + 0.007, h / 2, frontDoorZ, metalMat);

      // Right sliding door panel in the rear track + slim vertical anodized aluminum edge pull
      const rearDoorZ = d / 2 - 0.036;
      addBox(grp, doorW, doorH, 0.020, w * 0.247, h / 2, rearDoorZ, mainMat);
      addBox(grp, 0.014, Math.max(0.1, h - 0.04), 0.024, w / 2 - 0.007, h / 2, rearDoorZ, metalMat);

      // Subtle dark shadow reveal strip at center overlap to highlight the 2.4 cm track depth offset
      addBox(grp, 0.006, Math.max(0.1, h - 0.038), 0.022, w * 0.006 + 0.003, h / 2, d / 2 - 0.015, darkMat);
    } else {
      addBox(grp, w, h, d, 0, h / 2, 0, mainMat);
      addBox(grp, 0.006, h * 0.98, 0.008, 0, h / 2, d / 2 + 0.002, darkMat); // center door seam
      addBox(grp, 0.015, 0.24, 0.018, -0.04, h * 0.48, d / 2 + 0.012, metalMat);
      addBox(grp, 0.015, 0.24, 0.018, 0.04, h * 0.48, d / 2 + 0.012, metalMat);
    }
  } else if (idLower.includes('tv-stand') || idLower.includes('media-console') || idLower.includes('lowboard')) {
    const glossGlass = new THREE.MeshPhysicalMaterial({
      color: 0x0b0c0e,
      roughness: 0.06,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const glossBody = new THREE.MeshPhysicalMaterial({
      color: 0x111317,
      roughness: 0.14,
      metalness: 0.10,
      clearcoat: 0.85,
      clearcoatRoughness: 0.10,
    });
    const chromeSteel = new THREE.MeshStandardMaterial({
      color: 0xd8dde3,
      roughness: 0.18,
      metalness: 0.92,
    });

    const footH = 0.04;
    const midY = h * 0.56;
    const glassT = 0.016;
    const drawerUnitH = Math.max(0.12, midY - footH);

    // 4 short feet (y: 0..0.04) inset 0.06 m from corners
    [
      [-w / 2 + 0.06, -d / 2 + 0.06],
      [w / 2 - 0.06, -d / 2 + 0.06],
      [-w / 2 + 0.06, d / 2 - 0.06],
      [w / 2 - 0.06, d / 2 - 0.06],
    ].forEach(([lx, lz]) => addBox(grp, 0.04, footH, 0.04, lx, footH / 2, lz, chromeSteel));

    // Lower drawer unit (y: 0.04..h * 0.56): glossy black cabinet carcass + 3 pull-out drawer fronts
    addBox(grp, w - 0.02, drawerUnitH, d - 0.02, 0, footH + drawerUnitH / 2, 0, glossBody);
    const panelW = (w - 0.04) / 3;
    for (let i = 0; i < 3; i++) {
      const px = -w / 2 + 0.02 + panelW * (i + 0.5);
      addBox(grp, panelW - 0.012, drawerUnitH * 0.86, 0.014, px, footH + drawerUnitH / 2, (d - 0.02) / 2 + 0.005, glossBody);
      // Horizontal chrome bar pull handle
      addBox(grp, Math.min(0.16, panelW * 0.36), 0.012, 0.018, px, footH + drawerUnitH * 0.72, (d - 0.02) / 2 + 0.018, chromeSteel);
      if (i < 2) {
        addBox(grp, 0.006, drawerUnitH * 0.92, 0.010, -w / 2 + 0.02 + panelW * (i + 1), footH + drawerUnitH / 2, (d - 0.02) / 2 + 0.004, darkMat);
      }
    }

    // Middle glossy black glass slab (y: h * 0.56 .. h * 0.56 + 0.016)
    addBox(grp, w, glassT, d, 0, midY + glassT / 2, 0, glossGlass);

    // 6 cylindrical chrome steel pillars between middle glass and top glass
    const topGlassBottom = h - glassT;
    const midGlassTop = midY + glassT;
    const pillarH = Math.max(0.04, topGlassBottom - midGlassTop);
    const pillarGeo = new THREE.CylinderGeometry(0.018, 0.018, pillarH, 16);
    const xCoords = [-w / 2 + 0.07, 0, w / 2 - 0.07];
    const zCoords = [-d / 2 + 0.06, d / 2 - 0.06];
    for (const px of xCoords) {
      for (const pz of zCoords) {
        const pillar = new THREE.Mesh(pillarGeo, chromeSteel);
        pillar.position.set(px, midGlassTop + pillarH / 2, pz);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        grp.add(pillar);
      }
    }

    // Top glossy black glass slab (y: h - 0.016 .. h)
    addBox(grp, w, glassT, d, 0, h - glassT / 2, 0, glossGlass);
  } else if (idLower.includes('tv-f-wall') || idLower.endsWith('-tv')) {
    const screenMat = new THREE.MeshStandardMaterial({ color: 0x10141a, roughness: 0.12, metalness: 0.45 });
    addBox(grp, w, h, d, 0, h / 2, 0, darkMat);
    addBox(grp, Math.max(0.1, w - 0.03), Math.max(0.1, h - 0.03), 0.006, 0, h / 2, d / 2 + 0.002, screenMat);
    addBox(grp, Math.max(0.1, w - 0.03), Math.max(0.1, h - 0.03), 0.006, 0, h / 2, -d / 2 - 0.002, screenMat);
  } else if (idLower.includes('painting') || idLower.includes('wall-art') || idLower.includes('plan-art-')) {
    const border = 0.035;
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xc8a882, roughness: 0.55, metalness: 0.05 });
    const backingMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.85, metalness: 0.02 });
    // Outer warm oak frame (4 bars)
    addBox(grp, w, border, d, 0, h - border / 2, 0, frameMat);
    addBox(grp, w, border, d, 0, border / 2, 0, frameMat);
    addBox(grp, border, Math.max(0.05, h - border * 2), d, -w / 2 + border / 2, h / 2, 0, frameMat);
    addBox(grp, border, Math.max(0.05, h - border * 2), d, w / 2 - border / 2, h / 2, 0, frameMat);
    // Backing board
    const innerW = Math.max(0.05, w - border * 2);
    const innerH = Math.max(0.05, h - border * 2);
    addBox(grp, innerW, innerH, Math.max(0.006, d * 0.4), 0, h / 2, -d * 0.15, backingMat);

    // Procedural warm abstract CanvasTexture
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f2e8d8';
    ctx.fillRect(0, 0, 512, 384);
    // Organic terracotta & ochre brushstrokes / arches
    ctx.fillStyle = '#c96f4b';
    ctx.beginPath();
    ctx.arc(165, 290, 120, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.arc(335, 260, 95, Math.PI * 0.9, Math.PI * 0.05);
    ctx.fill();
    ctx.strokeStyle = '#b55436';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(70, 120);
    ctx.quadraticCurveTo(220, 45, 360, 140);
    ctx.stroke();
    // Subtle deep navy accent
    ctx.strokeStyle = '#233447';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(280, 90);
    ctx.quadraticCurveTo(370, 165, 435, 110);
    ctx.stroke();

    const artTex = new THREE.CanvasTexture(canvas);
    artTex.colorSpace = THREE.SRGBColorSpace;
    const artMat = new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.72, metalness: 0.02 });
    addBox(grp, innerW, innerH, 0.008, 0, h / 2, d * 0.15, artMat);
  } else if (idLower.includes('coffee-table') || idLower.includes('side-table')) {
    const r = Math.min(w, d) / 2;
    const topT = 0.032;
    const topMesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, topT, 28), mainMat);
    topMesh.position.set(0, h - topT / 2, 0);
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    grp.add(topMesh);

    const legCount = idLower.includes('coffee-table') ? 4 : 3;
    const legH = Math.max(0.05, h - topT);
    const legGeo = new THREE.CylinderGeometry(0.014, 0.011, legH, 10);
    const legRadius = r * 0.72;
    for (let i = 0; i < legCount; i++) {
      const angle = (i / legCount) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(legGeo, darkMat);
      leg.position.set(Math.cos(angle) * legRadius, legH / 2, Math.sin(angle) * legRadius);
      // Slight outward splay
      leg.rotation.z = -Math.cos(angle) * 0.08;
      leg.rotation.x = Math.sin(angle) * 0.08;
      leg.castShadow = true;
      grp.add(leg);
    }

    if (idLower.includes('coffee-table')) {
      const shelfMesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.74, r * 0.74, 0.018, 24), mainMat);
      shelfMesh.position.set(0, 0.14, 0);
      shelfMesh.castShadow = true;
      shelfMesh.receiveShadow = true;
      grp.add(shelfMesh);
    }
  } else if (idLower.includes('reading-lamp') || idLower.includes('floor-lamp') || idLower.includes('office-lamp')) {
    const baseH = 0.025;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, baseH, 20), darkMat);
    base.position.set(0, baseH / 2, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    const poleH = Math.max(0.4, h * 0.88 - baseH);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, poleH, 12), darkMat);
    pole.position.set(0, baseH + poleH / 2, -0.05);
    pole.castShadow = true;
    grp.add(pole);

    const armLen = 0.24;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, armLen, 10), darkMat);
    arm.position.set(0, h * 0.88 + 0.04, 0.05);
    arm.rotation.x = Math.PI / 3;
    arm.castShadow = true;
    grp.add(arm);

    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xf4ead8,
      roughness: 0.85,
      emissive: 0xffd28a,
      emissiveIntensity: 0.55,
      side: THREE.DoubleSide,
    });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 0.18, 20, 1, true), shadeMat);
    shade.position.set(0, h * 0.88 - 0.01, 0.15);
    shade.castShadow = true;
    grp.add(shade);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffd28a,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), bulbMat);
    bulb.position.set(0, h * 0.88 - 0.02, 0.15);
    grp.add(bulb);
  } else if (idLower.includes('nightstand-plant') || idLower.includes('small-plant')) {
    // Compact potted plant resting flush at y = 0
    const potH = h * 0.42;
    const minFoot = Math.min(w, d);
    const potTopR = minFoot * 0.38;
    const potBotR = minFoot * 0.28;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(potTopR, potBotR, potH, 20), mainMat);
    pot.position.set(0, potH / 2, 0);
    pot.castShadow = true;
    pot.receiveShadow = true;
    grp.add(pot);

    // Dark potting soil disc recessed slightly inside top rim
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x2c2119, roughness: 0.95 });
    const soilY = potH - 0.008;
    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(potTopR * 0.88, potTopR * 0.88, 0.012, 18),
      soilMat
    );
    soil.position.set(0, soilY, 0);
    grp.add(soil);

    // Rich two-tone foliage crown rising from potH to h
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x366939, roughness: 0.74 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x4d8a4b, roughness: 0.70 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2f5a31, roughness: 0.82 });
    const crownH = Math.max(0.08, h - potH);
    const leafGeo = new THREE.SphereGeometry(1, 10, 8);

    // Inner lush rosette core
    [
      { x: -potTopR * 0.14, y: potH + crownH * 0.30, z: potTopR * 0.08, r: minFoot * 0.19, mat: leafMat1 },
      { x: potTopR * 0.12, y: potH + crownH * 0.44, z: -potTopR * 0.10, r: minFoot * 0.16, mat: leafMat2 },
    ].forEach((c) => {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(c.r, 12, 10), c.mat);
      tuft.scale.set(1.05, 0.88, 1.05);
      tuft.position.set(c.x, c.y, c.z);
      tuft.castShadow = true;
      grp.add(tuft);
    });

    // 9 splayed oval leaf fronds (6 outer spreading + 3 taller upright inner leaves)
    const frondSpecs = [
      { az: 0.15, tilt: 0.68, lift: 0.46, reach: 0.88, len: 0.34, wid: 0.16, mat: leafMat1 },
      { az: 1.18, tilt: 0.74, lift: 0.42, reach: 0.92, len: 0.35, wid: 0.16, mat: leafMat2 },
      { az: 2.22, tilt: 0.65, lift: 0.50, reach: 0.86, len: 0.33, wid: 0.15, mat: leafMat1 },
      { az: 3.30, tilt: 0.72, lift: 0.44, reach: 0.90, len: 0.34, wid: 0.16, mat: leafMat2 },
      { az: 4.38, tilt: 0.66, lift: 0.48, reach: 0.85, len: 0.33, wid: 0.15, mat: leafMat1 },
      { az: 5.42, tilt: 0.75, lift: 0.40, reach: 0.94, len: 0.36, wid: 0.16, mat: leafMat2 },
      { az: 0.65, tilt: 0.36, lift: 0.82, reach: 0.50, len: 0.30, wid: 0.15, mat: leafMat2 },
      { az: 2.75, tilt: 0.32, lift: 0.88, reach: 0.46, len: 0.29, wid: 0.14, mat: leafMat1 },
      { az: 4.85, tilt: 0.38, lift: 0.80, reach: 0.52, len: 0.31, wid: 0.15, mat: leafMat2 },
    ];
    frondSpecs.forEach((f) => {
      const tipX = Math.cos(f.az) * potTopR * f.reach;
      const tipZ = Math.sin(f.az) * potTopR * f.reach;
      const tipY = Math.min(h - minFoot * 0.06, potH + crownH * f.lift);
      addStrut(grp, [0, soilY, 0], [tipX * 0.82, tipY - crownH * 0.08, tipZ * 0.82], 0.005, stemMat);

      const leafPivot = new THREE.Group();
      leafPivot.position.set(tipX, tipY, tipZ);
      leafPivot.rotation.y = -f.az + Math.PI / 2;
      leafPivot.rotation.x = f.tilt;
      const leaf = new THREE.Mesh(leafGeo, f.mat);
      leaf.scale.set(minFoot * f.wid, minFoot * 0.045, minFoot * f.len);
      leaf.castShadow = true;
      leafPivot.add(leaf);
      grp.add(leafPivot);
    });

    // 2 gentle trailing stems draping slightly over the ceramic pot rim
    [
      { az: 0.72, mat: leafMat2 },
      { az: 3.92, mat: leafMat1 },
    ].forEach((tr) => {
      const cosA = Math.cos(tr.az);
      const sinA = Math.sin(tr.az);
      const p0 = [cosA * potTopR * 0.45, soilY + 0.008, sinA * potTopR * 0.45];
      const p1 = [cosA * potTopR * 1.12, potH + 0.012, sinA * potTopR * 1.12];
      const p2 = [cosA * potTopR * 1.32, Math.max(potH * 0.58, potH - 0.048), sinA * potTopR * 1.32];
      addStrut(grp, p0, p1, 0.004, stemMat);
      addStrut(grp, p1, p2, 0.004, stemMat);

      [
        { pt: p1, sc: 0.11, mat: tr.mat },
        {
          pt: [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2],
          sc: 0.10,
          mat: tr.mat === leafMat1 ? leafMat2 : leafMat1,
        },
        { pt: p2, sc: 0.09, mat: tr.mat },
      ].forEach((tl) => {
        const tLeaf = new THREE.Mesh(leafGeo, tl.mat);
        tLeaf.scale.set(minFoot * tl.sc, minFoot * 0.04, minFoot * tl.sc * 1.35);
        tLeaf.position.set(tl.pt[0], tl.pt[1], tl.pt[2]);
        tLeaf.rotation.y = -tr.az + Math.PI / 2;
        tLeaf.rotation.x = 0.65;
        tLeaf.castShadow = true;
        grp.add(tLeaf);
      });
    });
  } else if (
    idLower.includes('tall-plant') ||
    idLower.includes('floor-plant') ||
    idLower.includes('bedroom-plant') ||
    idLower.includes('kamerplant')
  ) {
    const scaleFactor = Math.max(0.55, Math.min(1.0, h / 1.65));
    const potH = 0.36 * scaleFactor;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scaleFactor, 0.13 * scaleFactor, potH, 20), mainMat);
    pot.position.set(0, potH / 2, 0);
    pot.castShadow = true;
    pot.receiveShadow = true;
    grp.add(pot);

    const soilMat = new THREE.MeshStandardMaterial({ color: 0x2f241c, roughness: 0.95 });
    const soilY = potH - 0.02 * scaleFactor;
    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165 * scaleFactor, 0.165 * scaleFactor, 0.02 * scaleFactor, 18),
      soilMat
    );
    soil.position.set(0, soilY, 0);
    grp.add(soil);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.88 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.75 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x4c8549, roughness: 0.72 });

    const stemTopY = h * 0.85;
    const stemH = Math.max(0.24, stemTopY - soilY);
    const stemSpecs = [
      { x: -0.03 * scaleFactor, z: 0.02 * scaleFactor, rx: 0.07, rz: 0.06, scale: 1.0 },
      { x: 0.04 * scaleFactor, z: -0.02 * scaleFactor, rx: -0.06, rz: -0.07, scale: 0.88 },
      { x: 0.0, z: 0.04 * scaleFactor, rx: 0.08, rz: -0.04, scale: 0.78 },
    ];
    stemSpecs.forEach((st, idx) => {
      const sh = stemH * st.scale;
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012 * scaleFactor, 0.018 * scaleFactor, sh, 8),
        stemMat
      );
      stem.position.set(st.x, soilY + sh / 2, st.z);
      stem.rotation.set(st.rx, 0, st.rz);
      stem.castShadow = true;
      grp.add(stem);

      const clusterY = soilY + sh;
      const cluster = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16 * st.scale * scaleFactor, 1),
        idx % 2 === 0 ? leafMat1 : leafMat2
      );
      cluster.position.set(st.x * 2.2, Math.min(h - 0.12 * scaleFactor, clusterY), st.z * 2.2);
      cluster.scale.set(1.15, 0.85, 1.15);
      cluster.castShadow = true;
      grp.add(cluster);

      const upperCluster = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.12 * st.scale * scaleFactor, 1),
        idx % 2 === 0 ? leafMat2 : leafMat1
      );
      upperCluster.position.set(
        st.x * 1.4,
        Math.min(h - 0.06 * scaleFactor, clusterY + 0.14 * st.scale * scaleFactor),
        st.z * 1.4
      );
      upperCluster.castShadow = true;
      grp.add(upperCluster);
    });
  } else if (idLower.includes('curtain')) {
    const railY = h - 0.02;
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, w, 12), darkMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, railY, 0);
    rail.castShadow = true;
    grp.add(rail);

    // 2 end finials
    [-w / 2 - 0.02, w / 2 + 0.02].forEach((fx) => {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), darkMat);
      finial.position.set(fx, railY, 0);
      grp.add(finial);
    });

    // 3 wall brackets toward -Z
    [-w * 0.42, 0, w * 0.42].forEach((bx) => {
      addBox(grp, 0.018, 0.024, 0.07, bx, railY, -0.035, darkMat);
    });

    const linenMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.92,
      metalness: 0.02,
    });
    const drapeH = Math.max(0.2, h - 0.05);
    const drapeY = 0.02 + drapeH / 2;
    const pleats = 5;
    const stackW = 0.34;
    const pleatW = stackW / pleats;

    // Left and right open-stacked pleated curtain drapes
    [-1, 1].forEach((side) => {
      for (let i = 0; i < pleats; i++) {
        const px = side < 0
          ? -w / 2 + (i + 0.5) * pleatW
          : w / 2 - (i + 0.5) * pleatW;
        const pz = (i % 2 === 0 ? 0.012 : -0.012);
        const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, drapeH, 12), linenMat);
        pleat.position.set(px, drapeY, pz);
        pleat.castShadow = true;
        pleat.receiveShadow = true;
        grp.add(pleat);
      }
    });
  } else if (idLower.includes('nest-hub') || idLower.includes('google-home')) {
    const speakerFabricMat = new THREE.MeshStandardMaterial({
      color: mainMat.color,
      roughness: 0.90,
      metalness: 0.02,
    });
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f3, roughness: 0.30, metalness: 0.04 });
    const backShellMat = new THREE.MeshStandardMaterial({ color: 0xe9e6e0, roughness: 0.45, metalness: 0.02 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0xd5d2cc, roughness: 0.85 });

    // Rounded tapered fabric speaker pod at rear, resting flush at y = 0
    const baseH = h * 0.56;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.003, 24), gripMat);
    grip.scale.set(w * 0.78, 1, d * 0.54);
    grip.position.set(0, 0.0015, -d * 0.18);
    grp.add(grip);

    const speakerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.50, baseH, 24), speakerFabricMat);
    speakerBase.scale.set(w * 0.82, 1, d * 0.58);
    speakerBase.position.set(0, baseH / 2, -d * 0.18);
    speakerBase.castShadow = true;
    speakerBase.receiveShadow = true;
    grp.add(speakerBase);

    // Floating 7" touchscreen display mounted slightly forward & tilted backward
    const screenH = h * 0.84;
    const screenPivot = new THREE.Group();
    screenPivot.position.set(0, h * 0.52, d * 0.12);
    screenPivot.rotation.x = -0.30;

    // Slim white bezel frame + subtle rear housing connecting cleanly to pod
    addBox(screenPivot, w, screenH, 0.008, 0, 0, 0, bezelMat);
    addBox(screenPivot, w * 0.92, screenH * 0.86, 0.006, 0, 0, -0.005, backShellMat);

    // Crisp Nest Hub ambient clock screen
    const hubTex = makeNestHubTexture();
    const screenMat = new THREE.MeshBasicMaterial({ map: hubTex });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.90, screenH * 0.86), screenMat);
    screenMesh.position.set(0, 0, 0.0045);
    screenPivot.add(screenMesh);

    // Tiny top bezel ambient light sensor dot
    addBox(screenPivot, 0.005, 0.003, 0.002, 0, screenH * 0.46, 0.0042, darkMat, false);

    grp.add(screenPivot);
  } else if (idLower.includes('phone') || idLower.includes('smartphone')) {
    const padMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.62, metalness: 0.12 });
    const padRingMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.78, metalness: 0.05 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.28, metalness: 0.72 });

    // Slim matte-black circular Qi wireless charging pad (y = 0..0.007)
    const padH = 0.007;
    const padTopR = Math.min(w, d) * 0.48;
    const padBotR = Math.min(w, d) * 0.50;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(padTopR, padBotR, padH, 24), padMat);
    pad.position.set(0, padH / 2, 0);
    pad.castShadow = true;
    pad.receiveShadow = true;
    grp.add(pad);

    const padGrip = new THREE.Mesh(new THREE.CylinderGeometry(padTopR * 0.82, padTopR * 0.82, 0.0008, 24), padRingMat);
    padGrip.position.set(0, padH + 0.0002, 0);
    grp.add(padGrip);

    // Subtle emerald status LED dot on front rim
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    addBox(grp, 0.005, 0.0024, 0.0026, 0, padH * 0.52, padBotR * 0.96, ledMat, false);

    // Modern smartphone resting flat on top (y = 0.007..0.015)
    const phoneW = Math.min(0.074, w * 0.88);
    const phoneD = Math.min(0.152, d * 0.95);
    const phoneH = 0.008;
    addBox(grp, phoneW, phoneH, phoneD, 0, padH + phoneH / 2, 0, frameMat);
    // Subtle side power button
    addBox(grp, 0.002, 0.003, 0.014, phoneW / 2 + 0.0008, padH + phoneH / 2, -0.018, frameMat, false);

    // Glossy dark screen glass top + subtle Always-On Display texture
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c1018, roughness: 0.12, metalness: 0.25 });
    addBox(grp, phoneW - 0.004, 0.001, phoneD - 0.005, 0, padH + phoneH + 0.0003, 0, glassMat, false);

    const aodTex = makePhoneScreenTexture();
    const aodMat = new THREE.MeshBasicMaterial({ map: aodTex });
    const aodPlane = new THREE.Mesh(new THREE.PlaneGeometry(phoneW - 0.007, phoneD - 0.009), aodMat);
    aodPlane.rotation.x = -Math.PI / 2;
    aodPlane.position.set(0, padH + phoneH + 0.0011, 0);
    grp.add(aodPlane);
  } else if (idLower.includes('alex')) {
    const footH = 0.008;
    const recessMat = new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.88, metalness: 0.08 });
    const footMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.85, metalness: 0.05 });

    // 4 tiny recessed black rubber feet (y = 0..0.008)
    [
      [-w / 2 + 0.035, -d / 2 + 0.04],
      [w / 2 - 0.035, -d / 2 + 0.04],
      [-w / 2 + 0.035, d / 2 - 0.04],
      [w / 2 - 0.035, d / 2 - 0.04],
    ].forEach(([fx, fz]) => addBox(grp, 0.026, footH, 0.026, fx, footH / 2, fz, footMat));

    // Clean cabinet carcass (y = 0.008..h), recessed 0.014 m at front so drawer fronts sit flush at +d/2
    const bodyH = Math.max(0.2, h - footH);
    const frontT = 0.014;
    addBox(grp, w, bodyH, d - frontT, 0, footH + bodyH / 2, -frontT / 2, mainMat);

    // Side & top/bottom carcass framing strips wrapping flush to +d/2 around drawer bay
    const sideT = 0.014;
    const topT = 0.016;
    const botT = 0.014;
    addBox(grp, w, topT, frontT, 0, h - topT / 2, d / 2 - frontT / 2, mainMat);
    addBox(grp, w, botT, frontT, 0, footH + botT / 2, d / 2 - frontT / 2, mainMat);
    const bayH = Math.max(0.15, bodyH - topT - botT);
    const bayBotY = footH + botT;
    addBox(grp, sideT, bayH, frontT, -w / 2 + sideT / 2, bayBotY + bayH / 2, d / 2 - frontT / 2, mainMat);
    addBox(grp, sideT, bayH, frontT, w / 2 - sideT / 2, bayBotY + bayH / 2, d / 2 - frontT / 2, mainMat);

    // Dark recessed interior backing behind drawer gaps so seams & cutouts look crisp
    const innerW = Math.max(0.10, w - sideT * 2);
    addBox(grp, innerW, bayH, 0.006, 0, bayBotY + bayH / 2, d / 2 - frontT + 0.002, recessMat, false);

    // 5 signature IKEA ALEX drawer fronts: bottom 3 deeper (~0.148 m), top 2 shallower (~0.105 m)
    const weights = [0.148, 0.148, 0.148, 0.105, 0.105];
    const weightSum = weights.reduce((a, b) => a + b, 0);
    const gap = 0.0045;
    const totalDrawerH = Math.max(0.10, bayH - gap * (weights.length + 1));
    const drawerW = innerW - 0.004;
    const pullW = Math.min(0.11, drawerW * 0.36);
    const pullH = 0.022;

    let curY = bayBotY + gap;
    for (let i = 0; i < weights.length; i++) {
      const dh = (weights[i] / weightSum) * totalDrawerH;
      const centerY = curY + dh / 2;
      // Drawer front panel
      addBox(grp, drawerW, dh, frontT - 0.002, 0, centerY, d / 2 - (frontT - 0.002) / 2, mainMat);
      // Signature recessed finger-pull cutout centered near top edge of each drawer front
      const pullY = curY + dh - pullH / 2 - 0.003;
      addBox(grp, pullW, pullH, 0.005, 0, pullY, d / 2 - 0.001, recessMat, false);
      curY += dh + gap;
    }
  } else if (idLower.includes('butcher-block') || idLower.includes('desk-top') || idLower.includes('werkblad')) {
    const butcherTex = makeButcherBlockTexture(color);
    const butcherMat = new THREE.MeshStandardMaterial({
      map: butcherTex,
      roughness: 0.46,
      metalness: 0.04,
    });
    // Solid butcher block slab sitting cleanly at y = 0..h
    addBox(grp, w, h, d, 0, h / 2, 0, butcherMat);

    // Sleek dark matte steel under-desk cable management tray at back center
    const trayMat = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.45, metalness: 0.55 });
    const trayW = Math.min(0.80, w * 0.55);
    const trayH = 0.06;
    const trayD = 0.11;
    const trayY = -0.045;
    const trayZ = -d / 2 + 0.12;
    const wallT = 0.005;

    // Open U-channel basket (bottom + front & rear walls)
    addBox(grp, trayW, wallT, trayD, 0, trayY - trayH / 2 + wallT / 2, trayZ, trayMat);
    addBox(grp, trayW, trayH, wallT, 0, trayY, trayZ - trayD / 2 + wallT / 2, trayMat);
    addBox(grp, trayW, trayH * 0.82, wallT, 0, trayY - trayH * 0.09, trayZ + trayD / 2 - wallT / 2, trayMat);

    // 2 vertical steel mounting brackets up to desk underside (y = 0)
    const bracketH = Math.abs(trayY - trayH / 2);
    [-trayW * 0.36, trayW * 0.36].forEach((bx) => {
      addBox(grp, 0.024, bracketH, 0.012, bx, -bracketH / 2, trayZ - trayD / 2 + 0.008, trayMat);
    });

    // Dark surge power strip nestled neatly inside the cable tray
    addBox(grp, Math.min(0.28, trayW * 0.4), 0.028, 0.052, 0, trayY - trayH / 2 + 0.019, trayZ, darkMat, false);
  } else if (idLower.includes('dual-monitor') || idLower.includes('triple-monitor')) {
    const armMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.38, metalness: 0.65 });
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.42, metalness: 0.25 });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.90, metalness: 0.02 });
    const keyMat = new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.58, metalness: 0.12 });
    const accentKeyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45, metalness: 0.1 });

    const monW = 0.610;
    const monH = 0.355;
    const monT = 0.020;
    const centerZ = -0.10;

    const buildMonitorPanel = (panelW, panelH, variant) => {
      const mGrp = new THREE.Group();
      addBox(mGrp, panelW, panelH, monT, 0, 0, 0, bezelMat);
      // Slim lower chin accent
      addBox(mGrp, panelW, 0.010, 0.004, 0, -panelH / 2 + 0.005, monT / 2 + 0.001, bezelMat, false);
      // Rear VESA hub
      addBox(mGrp, 0.11, 0.11, 0.016, 0, 0, -monT / 2 - 0.008, armMat);
      // Crisp procedural dark-mode screen texture
      const tex = makeMonitorScreenTexture(variant);
      const scrMat = new THREE.MeshBasicMaterial({ map: tex });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(panelW - 0.012, panelH - 0.018), scrMat);
      scr.position.set(0, 0.003, monT / 2 + 0.0015);
      mGrp.add(scr);
      return mGrp;
    };

    const ledBarMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });

    if (idLower.includes('dual-monitor')) {
      // Active dual-monitor desk setup: 1 horizontal 27" main monitor + 1 VERTICAL portrait 24" 1080p monitor on RIGHT (+X)
      const mainX = -0.06;
      const mainY = 0.32;
      const vMonW = 0.32; // 24" 16:9 panel incl. bezel, rotated to portrait
      const vMonH = 0.54;
      const vMonY = 0.33; // bottom bezel 6 cm above desk, top bezel 60 cm above desk
      const rightAngle = -0.38; // -22 deg inward toward seated user
      const hingeX = mainX + monW / 2 + 0.008; // +0.253 m

      // Main 27" Horizontal Center Monitor facing +Z
      const mainMon = buildMonitorPanel(monW, monH, 'center');
      mainMon.position.set(mainX, mainY, centerZ);
      grp.add(mainMon);

      // Subtle rear ambient glow bar behind main horizontal monitor
      addBox(grp, 0.44, 0.014, 0.008, mainX, mainY, centerZ - monT / 2 - 0.014, ledBarMat, false);

      // Right 27" VERTICAL Portrait Monitor hinged next to +X edge of main monitor
      const rightHinge = new THREE.Group();
      rightHinge.position.set(hingeX, vMonY, centerZ);
      rightHinge.rotation.y = rightAngle;
      const rightPortraitMon = buildMonitorPanel(vMonW, vMonH, 'portrait');
      rightPortraitMon.position.set(vMonW / 2, 0, 0);
      rightHinge.add(rightPortraitMon);
      grp.add(rightHinge);

      // Heavy-duty matte-black dual desk-clamp monitor arm at rear (x = +0.06, z = -d * 0.42)
      const poleX = 0.06;
      const poleZ = -d * 0.42;
      addBox(grp, 0.11, 0.016, 0.11, poleX, 0.008, poleZ, armMat);
      addBox(grp, 0.075, 0.036, 0.024, poleX, 0.018, poleZ - 0.055, armMat);

      const poleH = 0.38;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, poleH, 14), armMat);
      pole.position.set(poleX, 0.012 + poleH / 2, poleZ);
      pole.castShadow = true;
      grp.add(pole);

      const collarLow = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.040, 14), armMat);
      collarLow.position.set(poleX, mainY, poleZ);
      grp.add(collarLow);

      const collarHigh = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.040, 14), armMat);
      collarHigh.position.set(poleX, vMonY, poleZ);
      grp.add(collarHigh);

      // Articulated arm 1: reaching main horizontal monitor VESA hub
      const mainElbow = [-0.04, mainY, poleZ + 0.055];
      const mainTarget = [mainX, mainY, centerZ - monT / 2 - 0.014];
      addStrut(grp, [poleX, mainY, poleZ], mainElbow, 0.024, armMat);
      addStrut(grp, mainElbow, mainTarget, 0.022, armMat);
      const mainJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.036, 12), armMat);
      mainJoint.position.set(mainElbow[0], mainElbow[1], mainElbow[2]);
      grp.add(mainJoint);

      // Articulated arm 2: reaching vertical right monitor VESA hub
      const localVesaX = vMonW / 2;
      const localVesaZ = -monT / 2 - 0.014;
      const vesaX = hingeX + localVesaX * Math.cos(rightAngle) + localVesaZ * Math.sin(rightAngle);
      const vesaZ = centerZ - localVesaX * Math.sin(rightAngle) + localVesaZ * Math.cos(rightAngle);
      const rightElbow = [0.26, vMonY, poleZ + 0.045];
      const rightTarget = [vesaX, vMonY, vesaZ];
      addStrut(grp, [poleX, vMonY, poleZ], rightElbow, 0.024, armMat);
      addStrut(grp, rightElbow, rightTarget, 0.022, armMat);
      const rightJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.036, 12), armMat);
      rightJoint.position.set(rightElbow[0], rightElbow[1], rightElbow[2]);
      grp.add(rightJoint);

      // XXL Dark Desk Mat centered in front of the main horizontal monitor (x = -0.06)
      addBox(grp, 0.90, 0.003, 0.40, mainX, 0.002, 0.04, matDark, false);

      // Mechanical TKL Keyboard centered cleanly in front of main monitor
      const kbGroup = new THREE.Group();
      kbGroup.position.set(mainX - 0.06, 0.014, 0.08);
      kbGroup.rotation.x = 0.08;
      addBox(kbGroup, 0.36, 0.015, 0.135, 0, 0, 0, bezelMat);
      for (let r = 0; r < 5; r++) {
        const kz = -0.048 + r * 0.024;
        addBox(kbGroup, 0.255, 0.007, 0.017, -0.042, 0.010, kz, keyMat, false);
        if (r !== 2) {
          addBox(kbGroup, 0.066, 0.007, 0.017, 0.132, 0.010, kz, keyMat, false);
        }
      }
      addBox(kbGroup, 0.018, 0.008, 0.017, -0.160, 0.0105, -0.048, accentKeyMat, false);
      const rgbStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      addBox(kbGroup, 0.352, 0.003, 0.003, 0, -0.004, 0.068, rgbStripMat, false);
      grp.add(kbGroup);

      // Sculpted Wireless Gaming Mouse right of keyboard
      const mouseGrp = new THREE.Group();
      mouseGrp.position.set(mainX + 0.22, 0.018, 0.08);
      addBox(mouseGrp, 0.056, 0.014, 0.106, 0, -0.007, 0, bezelMat);
      const mouseTop = new THREE.Mesh(new THREE.SphereGeometry(0.030, 14, 10), bezelMat);
      mouseTop.scale.set(1.02, 0.56, 1.94);
      mouseTop.position.set(0, 0.001, 0.002);
      mouseTop.castShadow = true;
      mouseGrp.add(mouseTop);
      const scrollWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 10), accentKeyMat);
      scrollWheel.rotation.z = Math.PI / 2;
      scrollWheel.position.set(0, 0.013, -0.028);
      mouseGrp.add(scrollWheel);
      grp.add(mouseGrp);
    } else {
      const monY = 0.33;
      const wingAngle = 0.42; // ~24 deg inward

      // Center monitor at (0, 0.33, -0.10) facing +Z
      const centerMon = buildMonitorPanel(monW, monH, 'center');
      centerMon.position.set(0, monY, centerZ);
      grp.add(centerMon);

      // Subtle warm-cyan LED ambient glow bar along rear of center monitor
      addBox(grp, 0.44, 0.014, 0.008, 0, monY, centerZ - monT / 2 - 0.014, ledBarMat, false);

      // Left monitor hinged cleanly from left edge of center monitor (+24 deg inward)
      const leftHinge = new THREE.Group();
      leftHinge.position.set(-monW / 2 - 0.002, monY, centerZ);
      leftHinge.rotation.y = wingAngle;
      const leftMon = buildMonitorPanel(monW, monH, 'left');
      leftMon.position.set(-monW / 2, 0, 0);
      leftHinge.add(leftMon);
      grp.add(leftHinge);

      // Right monitor hinged cleanly from right edge of center monitor (-24 deg inward)
      const rightHinge = new THREE.Group();
      rightHinge.position.set(monW / 2 + 0.002, monY, centerZ);
      rightHinge.rotation.y = -wingAngle;
      const rightMon = buildMonitorPanel(monW, monH, 'right');
      rightMon.position.set(monW / 2, 0, 0);
      rightHinge.add(rightMon);
      grp.add(rightHinge);

      // Heavy matte-black triple monitor arm clamp + vertical pole + articulated wings
      const poleZ = -d * 0.42;
      addBox(grp, 0.11, 0.016, 0.11, 0, 0.008, poleZ, armMat);
      addBox(grp, 0.075, 0.036, 0.024, 0, 0.018, poleZ - 0.055, armMat);

      const poleH = 0.36;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, poleH, 14), armMat);
      pole.position.set(0, 0.012 + poleH / 2, poleZ);
      pole.castShadow = true;
      grp.add(pole);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.044, 14), armMat);
      collar.position.set(0, monY, poleZ);
      grp.add(collar);

      // Center VESA arm
      addStrut(grp, [0, monY, poleZ], [0, monY, centerZ - monT / 2 - 0.012], 0.026, armMat);

      // Left & right articulated wing arms reaching each wing monitor's VESA mount
      const vesaOffsetX = monW / 2 + 0.002 + (monW / 2) * Math.cos(wingAngle) + 0.016 * Math.sin(wingAngle);
      const vesaOffsetZ = centerZ + (monW / 2) * Math.sin(wingAngle) - 0.016 * Math.cos(wingAngle);
      [-1, 1].forEach((side) => {
        const elbow = [side * 0.33, monY, poleZ + 0.02];
        const target = [side * vesaOffsetX, monY, vesaOffsetZ];
        addStrut(grp, [0, monY, poleZ], elbow, 0.024, armMat);
        addStrut(grp, elbow, target, 0.022, armMat);
        const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.036, 12), armMat);
        joint.position.set(elbow[0], elbow[1], elbow[2]);
        grp.add(joint);
      });

      // XXL Dark Desk Mat
      addBox(grp, 0.90, 0.003, 0.40, 0, 0.002, 0.04, matDark, false);

      // Mechanical TKL Keyboard (tilted slightly toward user)
      const kbGroup = new THREE.Group();
      kbGroup.position.set(-0.06, 0.014, 0.08);
      kbGroup.rotation.x = 0.08;
      addBox(kbGroup, 0.36, 0.015, 0.135, 0, 0, 0, bezelMat);
      // 5 dark sculpted keycap rows + right TKL nav/arrow block
      for (let r = 0; r < 5; r++) {
        const kz = -0.048 + r * 0.024;
        addBox(kbGroup, 0.255, 0.007, 0.017, -0.042, 0.010, kz, keyMat, false);
        if (r !== 2) {
          addBox(kbGroup, 0.066, 0.007, 0.017, 0.132, 0.010, kz, keyMat, false);
        }
      }
      // Subtle cyan ESC keycap & thin front RGB underglow strip
      addBox(kbGroup, 0.018, 0.008, 0.017, -0.160, 0.0105, -0.048, accentKeyMat, false);
      const rgbStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      addBox(kbGroup, 0.352, 0.003, 0.003, 0, -0.004, 0.068, rgbStripMat, false);
      grp.add(kbGroup);

      // Sculpted low-profile Wireless Gaming Mouse
      const mouseGrp = new THREE.Group();
      mouseGrp.position.set(0.22, 0.018, 0.08);
      addBox(mouseGrp, 0.056, 0.014, 0.106, 0, -0.007, 0, bezelMat);
      const mouseTop = new THREE.Mesh(new THREE.SphereGeometry(0.030, 14, 10), bezelMat);
      mouseTop.scale.set(1.02, 0.56, 1.94);
      mouseTop.position.set(0, 0.001, 0.002);
      mouseTop.castShadow = true;
      mouseGrp.add(mouseTop);
      const scrollWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 10), accentKeyMat);
      scrollWheel.rotation.z = Math.PI / 2;
      scrollWheel.position.set(0, 0.013, -0.028);
      mouseGrp.add(scrollWheel);
      grp.add(mouseGrp);
    }
  } else if (idLower.includes('gaming-pc') || idLower.includes('pc-tower')) {
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.44, metalness: 0.35 });
    const meshFaceMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.72, metalness: 0.25 });
    const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.52, metalness: 0.28 });
    const isWallMounted = (item.position_m?.y || 0) > 0.3 || w > d;

    if (isWallMounted) {
      // Classic 2016 matte-black rectangular ATX mid-tower PC (NZXT S340 / Fractal Define R5 vibe)
      // resting upright on a warm-oak heavy-duty wall shelf with steel L-brackets & L-shaped cable raceway
      const shelfTex = makeButcherBlockTexture('#a87e51');
      const shelfMat = new THREE.MeshStandardMaterial({
        map: shelfTex,
        roughness: 0.62,
        metalness: 0.04,
      });
      const bracketMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.42, metalness: 0.62 });
      const caseMat = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.55, metalness: 0.30 });
      const caseTrimMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.62, metalness: 0.25 });
      const rubberMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.90, metalness: 0.04 });
      const moboMat = new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.54, metalness: 0.22 });
      const heatsinkMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.46, metalness: 0.48 });
      const grillMat = new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.78, metalness: 0.22 });
      const usbBlueMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
      const powerLedMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
      const windowGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b1016,
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });

      // 1) Heavy-Duty Wall Shelf (y = 0..0.036) + 2 matte-black steel L-brackets with diagonal gussets
      const shelfH = 0.036;
      addBox(grp, w, shelfH, d, 0, shelfH / 2, 0, shelfMat);

      const armD = d * 0.78;
      [-w * 0.34, w * 0.34].forEach((bx) => {
        // Vertical arm flush against wall (-Z), extending 0.15 m below shelf
        addBox(grp, 0.028, 0.15, 0.014, bx, -0.075, -d / 2 + 0.007, bracketMat);
        // Horizontal support arm directly underneath shelf
        addBox(grp, 0.028, 0.014, armD, bx, -0.007, -d / 2 + armD / 2, bracketMat);
        // Diagonal steel gusset strut
        addStrut(
          grp,
          [bx, -0.132, -d / 2 + 0.014],
          [bx, -0.012, -d / 2 + armD * 0.85],
          0.014,
          bracketMat
        );
      });

      // 2) Classic 2016 ATX Mid-Tower Case sitting sideways on top of shelf (y = 0.036..h)
      const footH = 0.012;
      const caseW = Math.min(0.445, Math.max(0.32, w - 0.08));
      const caseH = Math.min(0.455, Math.max(0.30, h - shelfH - footH));
      const caseD = Math.min(0.205, Math.max(0.16, d - 0.04));
      const caseX = -Math.min(0.018, (w - caseW) * 0.25); // slight left offset gives right I/O cable clearance
      const caseZ = 0.01;
      const caseBotY = shelfH + footH;
      const caseMidY = caseBotY + caseH / 2;
      const caseTopY = caseBotY + caseH;
      const wallT = 0.012;

      // 4 small matte-black rubber case feet resting on shelf top (y = 0.036..0.048)
      [
        [caseX - caseW / 2 + 0.045, caseZ - caseD / 2 + 0.032],
        [caseX + caseW / 2 - 0.045, caseZ - caseD / 2 + 0.032],
        [caseX - caseW / 2 + 0.045, caseZ + caseD / 2 - 0.032],
        [caseX + caseW / 2 - 0.045, caseZ + caseD / 2 - 0.032],
      ].forEach(([fx, fz]) => addBox(grp, 0.042, footH, 0.034, fx, shelfH + footH / 2, fz, rubberMat));

      // Solid steel shell: rear tray (-Z), bottom, roof, right rear I/O panel (+X)
      const rearTrayZ = caseZ - caseD / 2 + wallT;
      addBox(grp, caseW, caseH, wallT, caseX, caseMidY, caseZ - caseD / 2 + wallT / 2, caseMat);
      addBox(grp, caseW, wallT, caseD, caseX, caseBotY + wallT / 2, caseZ, caseMat);
      addBox(grp, caseW, wallT, caseD, caseX, caseTopY - wallT / 2, caseZ, caseMat);
      addBox(grp, wallT, caseH, caseD, caseX + caseW / 2 - wallT / 2, caseMidY, caseZ, caseMat);

      // Subtle top exhaust dust-filter mesh on roof
      addBox(grp, caseW * 0.36, 0.003, caseD * 0.62, caseX + 0.04, caseTopY + 0.001, caseZ, grillMat, false);

      // Minimalist solid flat front bezel on LEFT (-X) end (NZXT S340 / Fractal Define R5 aesthetic)
      const frontX = caseX - caseW / 2;
      addBox(grp, 0.022, caseH, caseD, frontX + 0.011, caseMidY, caseZ, caseMat);
      // Subtle dark intake ventilation side slits behind the solid front fascia
      addBox(grp, 0.006, caseH * 0.86, 0.006, frontX + 0.023, caseMidY, caseZ + caseD / 2 - 0.004, grillMat, false);
      addBox(grp, 0.006, caseH * 0.86, 0.006, frontX + 0.023, caseMidY, caseZ - caseD / 2 + 0.004, grillMat, false);

      // Top-left front I/O cluster on roof edge: power button + white LED dot + 2 USB 3.0 ports + audio jacks
      const ioX = frontX + 0.034;
      const ioY = caseTopY + 0.0018;
      const pwrBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.003, 14), caseTrimMat);
      pwrBtn.position.set(ioX, ioY, caseZ + 0.052);
      grp.add(pwrBtn);
      addBox(grp, 0.004, 0.003, 0.004, ioX, ioY + 0.001, caseZ + 0.052, powerLedMat, false);
      addBox(grp, 0.006, 0.0025, 0.013, ioX, ioY, caseZ + 0.020, usbBlueMat, false);
      addBox(grp, 0.006, 0.0025, 0.013, ioX, ioY, caseZ - 0.002, usbBlueMat, false);
      addBox(grp, 0.004, 0.002, 0.004, ioX, ioY, caseZ - 0.026, rubberMat, false);
      addBox(grp, 0.004, 0.002, 0.004, ioX, ioY, caseZ - 0.038, rubberMat, false);

      // Rear I/O panel details on RIGHT (+X) end
      const rearX = caseX + caseW / 2 + 0.0015;
      // Bottom PSU exhaust honeycomb grill & IEC socket block
      addBox(grp, 0.004, 0.082, 0.145, rearX, caseBotY + 0.052, caseZ, grillMat, false);
      // Rear 120mm exhaust vent grill at upper rear
      addBox(grp, 0.004, 0.115, 0.115, rearX, caseBotY + caseH * 0.74, caseZ + 0.012, grillMat, false);
      // Recessed metallic motherboard I/O shield
      addBox(grp, 0.004, 0.155, 0.044, rearX, caseBotY + caseH * 0.68, caseZ - caseD / 2 + 0.040, metalMat, false);
      // Horizontal GPU DisplayPort / HDMI PCIe slot bracket
      addBox(grp, 0.005, 0.038, 0.110, rearX, caseBotY + caseH * 0.40, caseZ + 0.005, heatsinkMat, false);

      // 3) Restrained, realistic 2016 ATX Internals visible through the +Z side window
      // Full-length matte-black bottom PSU shroud
      const shroudH = Math.min(0.095, caseH * 0.22);
      addBox(grp, caseW - 0.026, shroudH, caseD - 0.020, caseX + 0.002, caseBotY + shroudH / 2 + 0.006, caseZ, caseTrimMat, false);

      // Dark matte ATX motherboard mounted on rear (-Z) tray toward rear I/O (+X)
      const moboW = caseW * 0.56;
      const moboH = caseH * 0.66;
      const moboX = caseX + 0.055;
      const moboY = caseBotY + shroudH + (caseH - shroudH) * 0.50;
      const moboZ = rearTrayZ + 0.010;
      addBox(grp, moboW, moboH, 0.010, moboX, moboY, moboZ, moboMat, false);
      // Subtle matte VRM & chipset heatsinks
      addBox(grp, moboW * 0.42, 0.022, 0.016, moboX + 0.02, moboY + moboH * 0.38, moboZ + 0.012, heatsinkMat, false);
      addBox(grp, 0.022, moboH * 0.34, 0.016, moboX + moboW * 0.38, moboY + moboH * 0.16, moboZ + 0.012, heatsinkMat, false);
      addBox(grp, 0.046, 0.042, 0.012, moboX - moboW * 0.28, moboY - moboH * 0.28, moboZ + 0.010, heatsinkMat, false);

      // Classic NZXT S340-style matte-black vertical cable-management bar left of motherboard
      addBox(grp, 0.046, caseH - shroudH - 0.024, 0.014, caseX - 0.098, caseBotY + shroudH + (caseH - shroudH) * 0.50, rearTrayZ + 0.022, caseMat, false);

      // 2 understated matte-black RAM sticks (no bright RGB)
      [-0.044, -0.058].forEach((dx) => {
        addBox(grp, 0.007, 0.094, 0.028, moboX + dx, moboY + 0.048, moboZ + 0.018, heatsinkMat, false);
      });

      // Classic matte-black Tower Air Cooler (fin stack + metallic heatpipe tips + 120mm intake fan on -X side)
      const coolerX = moboX + 0.015;
      const coolerY = moboY + 0.050;
      const coolerD = Math.min(0.118, caseD - 0.068);
      const coolerZ = moboZ + 0.012 + coolerD / 2;
      addBox(grp, 0.062, 0.128, coolerD, coolerX, coolerY, coolerZ, heatsinkMat, false);
      // Subtle brushed aluminum heatpipe cap tips facing +Z side window
      for (let hp = -1; hp <= 1; hp++) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 10), metalMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(coolerX + hp * 0.018, coolerY + 0.042, coolerZ + coolerD / 2 + 0.002);
        grp.add(cap);
      }
      // 120mm matte-black fan mounted on -X intake side of tower cooler
      addBox(grp, 0.022, 0.118, 0.118, coolerX - 0.042, coolerY, coolerZ - 0.004, caseTrimMat, false);

      // Rear matte-black 120mm exhaust fan inside upper-right corner
      addBox(grp, 0.022, 0.112, 0.112, caseX + caseW / 2 - 0.024, moboY + 0.060, moboZ + 0.060, caseTrimMat, false);

      // Normal horizontal dual-fan GPU plugged into motherboard below tower cooler
      const gpuW = Math.min(0.235, caseW * 0.54);
      const gpuH = 0.044;
      const gpuD = Math.min(0.105, caseD - 0.065);
      const gpuX = moboX + 0.006;
      const gpuY = moboY - 0.068;
      const gpuZ = moboZ + 0.008 + gpuD / 2;
      addBox(grp, gpuW, gpuH, gpuD, gpuX, gpuY, gpuZ, caseTrimMat, false);
      // Brushed dark-metal top backplate
      addBox(grp, gpuW, 0.004, gpuD, gpuX, gpuY + gpuH / 2 + 0.001, gpuZ, heatsinkMat, false);
      // Single restrained white status accent bar on GPU side
      addBox(grp, 0.036, 0.006, 0.003, gpuX - 0.02, gpuY + 0.004, gpuZ + gpuD / 2 + 0.002, powerLedMat, false);

      // 4) Room-facing (+Z) steel side panel with classic flush rectangular acrylic window (inset ~5 cm from edges)
      const panelZ = caseZ + caseD / 2 - 0.004;
      const inset = 0.050;
      const winW = Math.max(0.12, caseW - inset * 2);
      const winH = Math.max(0.12, caseH - inset * 2);
      // Top, bottom, left, right solid matte-black steel border frame of the side panel
      addBox(grp, caseW, inset, 0.008, caseX, caseTopY - inset / 2, panelZ, caseMat);
      addBox(grp, caseW, inset, 0.008, caseX, caseBotY + inset / 2, panelZ, caseMat);
      addBox(grp, inset, winH, 0.008, caseX - caseW / 2 + inset / 2, caseMidY, panelZ, caseMat);
      addBox(grp, inset, winH, 0.008, caseX + caseW / 2 - inset / 2, caseMidY, panelZ, caseMat);
      // Flush dark-tinted acrylic / tempered glass window pane
      addBox(grp, winW, winH, 0.004, caseX, caseMidY, panelZ - 0.001, windowGlassMat, false);

      // 5) Side-exit L-shaped Cable Raceway: bundled sleeve exiting right (+X) rear I/O -> wall channel down to desk
      const racewayX = w / 2 - 0.025;
      const racewayZ = -d / 2 + 0.015;
      const ioExitX = caseX + caseW / 2;
      // Bundled matte-black cable sleeves exiting rear I/O & sweeping neatly to wall corner
      addStrut(grp, [ioExitX, 0.20, caseZ - 0.02], [racewayX, 0.16, -d / 2 + 0.04], 0.018, rubberMat);
      addStrut(grp, [ioExitX, 0.14, caseZ - 0.01], [racewayX, 0.14, -d / 2 + 0.04], 0.016, rubberMat);
      // Horizontal L-elbow housing into vertical wall raceway
      const hSegLen = Math.max(0.03, racewayX - ioExitX + 0.015);
      addBox(grp, hSegLen, 0.030, 0.026, ioExitX + hSegLen / 2 - 0.005, 0.16, -d / 2 + 0.035, caseTrimMat);
      // Upper vertical riser connecting L-turn (y = 0.16) cleanly to lower raceway top (y = 0.02)
      addBox(grp, 0.042, 0.155, 0.022, racewayX, 0.098, racewayZ, caseTrimMat);
      // Main vertical matte-black cable raceway descending along wall behind right side of shelf down to desk level
      addBox(grp, 0.042, 0.72, 0.022, racewayX, -0.34, racewayZ, caseTrimMat);
    } else {
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b1017,
        roughness: 0.08,
        metalness: 0.15,
        transparent: true,
        opacity: 0.42,
      });
      const fanGlowMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.45,
        roughness: 0.32,
      });

      // Slim matte-black PC floor riser feet (y = 0..0.03)
      const footH = 0.03;
      [
        [-w / 2 + 0.03, -d / 2 + 0.05],
        [w / 2 - 0.03, -d / 2 + 0.05],
        [-w / 2 + 0.03, d / 2 - 0.05],
        [w / 2 - 0.03, d / 2 - 0.05],
      ].forEach(([fx, fz]) => addBox(grp, 0.044, footH, 0.060, fx, footH / 2, fz, chassisMat));

      const bodyH = Math.max(0.25, h - footH);
      const bodyBotY = footH;

      // ATX Mid-Tower shell with open -X interior bay behind tempered glass
      const wallT = 0.016;
      // Right solid steel panel (+X)
      addBox(grp, wallT, bodyH, d, w / 2 - wallT / 2, bodyBotY + bodyH / 2, 0, chassisMat);
      // Top roof panel + dust filter
      addBox(grp, w, 0.018, d, 0, h - 0.009, 0, chassisMat);
      addBox(grp, w * 0.62, 0.003, d * 0.64, 0, h + 0.001, -0.02, meshFaceMat, false);
      // Bottom PSU shroud (y = 0.03..0.135)
      const shroudH = Math.min(0.105, bodyH * 0.24);
      addBox(grp, w, shroudH, d, 0, bodyBotY + shroudH / 2, 0, chassisMat);
      // Rear I/O steel panel (-Z)
      addBox(grp, w, bodyH, wallT, 0, bodyBotY + bodyH / 2, -d / 2 + wallT / 2, chassisMat);
      // Front perforated mesh bezel (+Z)
      addBox(grp, w, bodyH, 0.022, 0, bodyBotY + bodyH / 2, d / 2 - 0.011, chassisMat);
      addBox(grp, w * 0.82, bodyH * 0.88, 0.004, 0, bodyBotY + bodyH / 2, d / 2 + 0.001, meshFaceMat, false);

      // Interior motherboard, CPU cooler & illuminated GPU visible through -X glass
      const moboY = bodyBotY + shroudH + (bodyH - shroudH) * 0.48;
      addBox(grp, 0.012, bodyH * 0.62, d * 0.56, w / 2 - 0.032, moboY, -0.04, interiorMat, false);
      // CPU cooler / AIO pump block + subtle glow ring
      addBox(grp, 0.048, 0.062, 0.062, w / 2 - 0.066, moboY + 0.055, -0.05, darkMat, false);
      addBox(grp, 0.004, 0.036, 0.036, w / 2 - 0.091, moboY + 0.055, -0.05, fanGlowMat, false);
      // 2 vertical RAM modules with subtle light bar
      addBox(grp, 0.008, 0.082, 0.006, w / 2 - 0.054, moboY + 0.055, 0.015, fanGlowMat, false);
      addBox(grp, 0.008, 0.082, 0.006, w / 2 - 0.054, moboY + 0.055, 0.028, fanGlowMat, false);
      // Horizontal GPU card + illuminated side accent bar
      addBox(grp, w * 0.54, 0.046, d * 0.60, 0.015, bodyBotY + shroudH + 0.095, -0.02, darkMat, false);
      addBox(grp, 0.004, 0.008, d * 0.50, 0.015 - w * 0.27 - 0.002, bodyBotY + shroudH + 0.105, -0.02, fanGlowMat, false);

      // Dark tinted tempered-glass left side panel (-X side) + slim perimeter bezel
      const rimT = 0.014;
      addBox(grp, 0.008, rimT, d, -w / 2 + 0.004, h - rimT / 2, 0, chassisMat, false);
      addBox(grp, 0.008, rimT, d, -w / 2 + 0.004, bodyBotY + rimT / 2, 0, chassisMat, false);
      addBox(grp, 0.008, bodyH, rimT, -w / 2 + 0.004, bodyBotY + bodyH / 2, -d / 2 + rimT / 2, chassisMat, false);
      addBox(grp, 0.008, bodyH, rimT, -w / 2 + 0.004, bodyBotY + bodyH / 2, d / 2 - rimT / 2, chassisMat, false);
      addBox(grp, 0.004, bodyH - rimT * 2, d - rimT * 2, -w / 2 + 0.003, bodyBotY + bodyH / 2, 0, glassMat, false);

      // 3 front mesh intake fan rings (+Z face)
      const fanGeo = new THREE.TorusGeometry(0.046, 0.005, 8, 24);
      const hubGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.006, 12);
      hubGeo.rotateX(Math.PI / 2);
      [0.24, 0.50, 0.76].forEach((frac) => {
        const fy = bodyBotY + bodyH * frac;
        const ring = new THREE.Mesh(fanGeo, fanGlowMat);
        ring.position.set(0, fy, d / 2 + 0.004);
        grp.add(ring);
        const hub = new THREE.Mesh(hubGeo, chassisMat);
        hub.position.set(0, fy, d / 2 + 0.003);
        grp.add(hub);
      });

      // 1 rear exhaust fan ring (-Z face)
      const rearFan = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.005, 8, 24), fanGlowMat);
      rearFan.position.set(0, bodyBotY + bodyH * 0.74, -d / 2 - 0.003);
      grp.add(rearFan);
    }
  } else if (idLower.includes('sim-rig') || idLower.includes('racing-sim')) {
    // Moza R9 + KS Racing Sim Rig on Anodized Black 8020 Aluminum Extrusion Cockpit
    // Facing local +Z: seat at -Z, Moza R9 + KS butterfly wheel at +0.02..+0.20, pedals at +0.46..+0.64, integrated monitor mount at +0.42
    const profileMat = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.38, metalness: 0.65 });
    const steelPlateMat = new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.42, metalness: 0.58 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.88, metalness: 0.04 });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.34, metalness: 0.36 });
    const seatFabricMat = new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.82, metalness: 0.04 });
    const seatShellMat = new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.24, metalness: 0.22 });
    const racingRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.12 });
    const qrCyanMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.26, metalness: 0.78 });

    // 1) Anodized Black 8020 Aluminum Profile Base Frame + 4 Rubber Leveling Feet
    const railX = 0.25;
    const railY = 0.075;
    const railLen = 1.32;
    [-railX, railX].forEach((rx) => {
      // Longitudinal 8020 side rail (0.045 x 0.085 x 1.32 m)
      addBox(grp, 0.045, 0.085, railLen, rx, railY, 0, profileMat);
      // Subtle brushed metallic T-slot groove accent strips along outer side & top
      const sign = rx < 0 ? -1 : 1;
      addBox(grp, 0.003, 0.005, railLen - 0.04, rx + sign * 0.023, railY + 0.018, 0, metalMat, false);
      addBox(grp, 0.003, 0.005, railLen - 0.04, rx + sign * 0.023, railY - 0.018, 0, metalMat, false);
      addBox(grp, 0.005, 0.003, railLen - 0.04, rx, railY + 0.043, 0, metalMat, false);

      // Front & rear rubber leveling feet (y = 0..0.032)
      [-0.60, 0.60].forEach((fz) => {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.016, 14), rubberMat);
        pad.position.set(rx, 0.008, fz);
        pad.castShadow = true;
        grp.add(pad);
        const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.020, 10), metalMat);
        stud.position.set(rx, 0.024, fz);
        grp.add(stud);
      });
    });

    // Front, mid, and rear 8020 cross-profiles
    const crossW = railX * 2 - 0.045;
    [-0.62, -0.18, 0.16, 0.62].forEach((cz) => {
      addBox(grp, crossW, 0.085, 0.045, 0, railY, cz, profileMat);
      addBox(grp, crossW - 0.02, 0.004, 0.004, 0, railY + 0.043, cz, metalMat, false);
    });

    // 2) Dual Vertical 8020 Wheelbase Uprights (x = ±0.25, z = +0.16, y = 0.12..0.72) + Gussets + Wheel Deck
    [-railX, railX].forEach((rx) => {
      addBox(grp, 0.045, 0.60, 0.085, rx, 0.42, 0.16, profileMat);
      const sign = rx < 0 ? -1 : 1;
      addBox(grp, 0.003, 0.56, 0.005, rx + sign * 0.023, 0.42, 0.18, metalMat, false);
      addBox(grp, 0.003, 0.56, 0.005, rx + sign * 0.023, 0.42, 0.14, metalMat, false);
      // Heavy steel corner gusset brackets at upright base
      addBox(grp, 0.056, 0.085, 0.145, rx, 0.135, 0.16, steelPlateMat);
    });

    // Horizontal wheel-deck crossbeam + tilted matte-black steel wheel mounting deck
    addBox(grp, crossW, 0.045, 0.045, 0, 0.68, 0.16, profileMat);
    const wheelDeck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.24), steelPlateMat);
    wheelDeck.position.set(0, 0.71, 0.18);
    wheelDeck.rotation.x = 0.15;
    wheelDeck.castShadow = true;
    wheelDeck.receiveShadow = true;
    grp.add(wheelDeck);

    // 3) Integrated Monitor Stand Uprights behind wheel deck (x = ±0.27, z = +0.42, y = 0.12..0.98)
    [-0.27, 0.27].forEach((mx) => {
      addBox(grp, 0.045, 0.86, 0.045, mx, 0.55, 0.42, profileMat);
      addBox(grp, 0.005, 0.82, 0.004, mx, 0.55, 0.444, metalMat, false);
      // Side mounting plate bolting upright to main rail
      addBox(grp, 0.014, 0.11, 0.095, mx, 0.11, 0.42, steelPlateMat);
    });
    // Horizontal 8020 monitor crossbar (w = 0.60, y = 0.96, z = +0.42) + VESA plate facing -Z toward driver
    addBox(grp, 0.60, 0.045, 0.045, 0, 0.96, 0.42, profileMat);
    addBox(grp, 0.56, 0.005, 0.004, 0, 0.96, 0.396, metalMat, false);
    addBox(grp, 0.12, 0.12, 0.012, 0, 0.96, 0.390, steelPlateMat);

    // 4) Angled Pedal Plate + 3 Brushed-Aluminum Moza Pedals (z = +0.46..+0.64, y = 0.12..0.34)
    const pedalGrp = new THREE.Group();
    pedalGrp.position.set(0, 0.165, 0.54);
    pedalGrp.rotation.x = -0.22; // front (+Z) raised ergonomically toward driver's feet
    // Heel / pedal base deck + side support brackets
    addBox(pedalGrp, 0.46, 0.012, 0.28, 0, 0, 0, steelPlateMat);
    addBox(grp, 0.016, 0.11, 0.24, -0.22, 0.145, 0.54, steelPlateMat);
    addBox(grp, 0.016, 0.11, 0.24, 0.22, 0.145, 0.54, steelPlateMat);

    // 3 Moza Pedals: Clutch (-0.11), Brake (0.00), Throttle (+0.11)
    [
      { x: -0.11, faceW: 0.056, faceH: 0.095, tall: 0.155, hasSpring: false },
      { x: 0.0, faceW: 0.064, faceH: 0.095, tall: 0.160, hasSpring: true },
      { x: 0.11, faceW: 0.048, faceH: 0.120, tall: 0.175, hasSpring: false },
    ].forEach((p) => {
      // Base pivot block
      addBox(pedalGrp, 0.046, 0.038, 0.090, p.x, 0.024, 0.04, profileMat);
      // Angled aluminum pedal arm
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016, p.tall, 0.018), steelPlateMat);
      arm.position.set(p.x, 0.025 + p.tall / 2, 0.052);
      arm.rotation.x = 0.22;
      arm.castShadow = true;
      pedalGrp.add(arm);
      // Brushed-aluminum pedal face plate facing driver (-Z)
      const face = new THREE.Mesh(new THREE.BoxGeometry(p.faceW, p.faceH, 0.007), metalMat);
      face.position.set(p.x, 0.025 + p.tall * 0.78, 0.060);
      face.rotation.x = 0.22;
      face.castShadow = true;
      pedalGrp.add(face);
      if (p.hasSpring) {
        // Load-cell brake damper / red elastomer spring behind brake arm
        const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.068, 12), racingRedMat);
        damper.rotation.x = Math.PI / 2 - 0.15;
        damper.position.set(p.x, 0.070, 0.088);
        pedalGrp.add(damper);
      }
    });
    grp.add(pedalGrp);

    // 5) Moza R9 Direct Drive Wheelbase + Metallic QR Shaft + Moza KS GT/Formula Butterfly Wheel
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(0, 0.78, 0.20);
    wheelPivot.rotation.x = 0.15; // ergonomically angled slightly upward toward driver's chest/eyes

    // Moza R9 compact chamfered matte-black aluminum cube (0.157 x 0.124 x 0.230 m)
    addBox(wheelPivot, 0.157, 0.124, 0.230, 0, 0, 0, profileMat);
    // Chamfered top/side cooling fin ribs on R9 housing
    addBox(wheelPivot, 0.132, 0.010, 0.220, 0, 0.065, 0, carbonMat, false);
    [-0.080, 0.080].forEach((sx) => {
      addBox(wheelPivot, 0.006, 0.088, 0.200, sx, 0, 0, steelPlateMat, false);
    });
    // Front metallic collar bezel & quick-release shaft extending toward driver (-Z)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.085, 16), metalMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, -0.145);
    shaft.castShadow = true;
    wheelPivot.add(shaft);
    const qrCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.024, 16), qrCyanMat);
    qrCollar.rotation.x = Math.PI / 2;
    qrCollar.position.set(0, 0, -0.155);
    wheelPivot.add(qrCollar);

    // Moza KS Butterfly GT/Formula Steering Wheel (0.300 m wide x 0.165 m tall) at local z = -0.18 (world z ≈ +0.02)
    const ksGrp = new THREE.Group();
    ksGrp.position.set(0, 0, -0.182);
    // Matte carbon-fiber central faceplate + upper RPM brow
    addBox(ksGrp, 0.205, 0.118, 0.022, 0, -0.004, 0, carbonMat);
    addBox(ksGrp, 0.130, 0.022, 0.024, 0, 0.062, 0.002, profileMat);
    // Left & right ergonomic butterfly rubber grips (open butterfly cutouts via upper & lower spoke bridges)
    [-1, 1].forEach((side) => {
      // Upper spoke bridge
      addBox(ksGrp, 0.048, 0.024, 0.020, side * 0.106, 0.048, 0, carbonMat);
      // Lower spoke bridge
      addBox(ksGrp, 0.048, 0.022, 0.020, side * 0.106, -0.056, 0, carbonMat);
      // Sculpted rubber outer grip handle (spanning total width 0.300 m, height 0.165 m)
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.158, 12), rubberMat);
      grip.position.set(side * 0.132, -0.002, -0.002);
      grip.rotation.z = side * 0.08;
      grip.castShadow = true;
      ksGrp.add(grip);
      // Magnetic aluminum shift paddle behind steering wheel (+Z side of wheel)
      addBox(ksGrp, 0.052, 0.026, 0.005, side * 0.085, 0.012, 0.024, metalMat, false);
    });

    // Glowing multi-color RPM shift LED bar across the top of the Moza KS wheel (facing driver -Z)
    const rpmHex = [
      0x22c55e, 0x22c55e, 0x22c55e, 0x22c55e,
      0xf59e0b, 0xf59e0b, 0xf59e0b,
      0xef4444, 0xef4444, 0xef4444,
    ];
    rpmHex.forEach((hex, idx) => {
      const lx = -0.045 + idx * 0.010;
      addBox(ksGrp, 0.007, 0.007, 0.004, lx, 0.062, -0.012, new THREE.MeshBasicMaterial({ color: hex }), false);
    });

    // Colorful Moza KS backlit thumb buttons on left & right clusters + 3 lower rotary encoders
    const btnSpecs = [
      [-0.072, 0.024, 0x38bdf8],
      [-0.054, 0.024, 0xfacc15],
      [-0.072, 0.004, 0xef4444],
      [-0.054, 0.004, 0x22c55e],
      [0.054, 0.024, 0x38bdf8],
      [0.072, 0.024, 0xf97316],
      [0.054, 0.004, 0xa855f7],
      [0.072, 0.004, 0xef4444],
    ];
    btnSpecs.forEach(([bx, by, hex]) => {
      addBox(ksGrp, 0.010, 0.010, 0.006, bx, by, -0.013, new THREE.MeshBasicMaterial({ color: hex }), false);
    });
    [-0.036, 0, 0.036].forEach((ex) => {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.011, 0.012, 12), metalMat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(ex, -0.030, -0.015);
      ksGrp.add(knob);
    });

    wheelPivot.add(ksGrp);
    grp.add(wheelPivot);

    // 6) Motorsport Racing Bucket Seat (z = -0.42, y = 0.16..1.08)
    // Dual steel seat sliders & side-mount L-brackets on top of side rails
    [-0.19, 0.19].forEach((sx) => {
      addBox(grp, 0.026, 0.022, 0.38, sx, 0.128, -0.42, profileMat);
      addBox(grp, 0.012, 0.090, 0.34, sx + (sx < 0 ? -0.016 : 0.016), 0.175, -0.42, steelPlateMat);
    });

    // Deep sculpted motorsport bucket seat base + high angled thigh bolsters
    addBox(grp, 0.42, 0.075, 0.46, 0, 0.205, -0.39, seatShellMat);
    addBox(grp, 0.36, 0.052, 0.44, 0, 0.242, -0.38, seatFabricMat);
    [-1, 1].forEach((side) => {
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.135, 0.44), seatFabricMat);
      thigh.position.set(side * 0.205, 0.268, -0.38);
      thigh.rotation.z = -side * 0.22;
      thigh.castShadow = true;
      grp.add(thigh);
    });

    // Reclined motorsport shell backrest (rotation.x = -0.20, rising to y ≈ 1.08)
    const seatBack = new THREE.Group();
    seatBack.position.set(0, 0.22, -0.55);
    seatBack.rotation.x = -0.20;
    const backH = 0.86;
    // Glossy dark fiberglass rear bucket shell
    addBox(seatBack, 0.42, backH, 0.042, 0, backH / 2, -0.022, seatShellMat);
    // Upholstered front backrest pad
    addBox(seatBack, 0.36, backH * 0.94, 0.048, 0, backH / 2, 0.014, seatFabricMat);
    // Sculpted side rib bolsters & wide upper motorsport shoulder wings
    [-1, 1].forEach((side) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.44, 0.115), seatFabricMat);
      rib.position.set(side * 0.195, 0.26, 0.042);
      rib.rotation.y = -side * 0.28;
      rib.castShadow = true;
      seatBack.add(rib);

      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.24, 0.115), seatFabricMat);
      shoulder.position.set(side * 0.225, 0.62, 0.036);
      shoulder.rotation.y = -side * 0.32;
      shoulder.castShadow = true;
      seatBack.add(shoulder);
    });
    // Twin dark racing harness pass-through slots near top shoulders
    [-0.085, 0.085].forEach((hx) => {
      addBox(seatBack, 0.056, 0.036, 0.054, hx, 0.66, 0.016, rubberMat, false);
      addBox(seatBack, 0.064, 0.006, 0.056, hx, 0.680, 0.016, metalMat, false);
      addBox(seatBack, 0.064, 0.006, 0.056, hx, 0.640, 0.016, metalMat, false);
    });
    // Crisp subtle motorsport red & silver center trim accents
    addBox(seatBack, 0.016, backH * 0.56, 0.006, -0.052, 0.36, 0.040, racingRedMat, false);
    addBox(seatBack, 0.016, backH * 0.56, 0.006, 0.052, 0.36, 0.040, racingRedMat, false);
    addBox(seatBack, 0.14, 0.018, 0.006, 0, 0.78, 0.040, racingRedMat, false);
    grp.add(seatBack);
  } else if (idLower.includes('sim-curved-monitor') || idLower.includes('curved-monitor')) {
    // 34" Curved Ultrawide Sim Racing Monitor (w = 0.81 m chord, d = 0.20 m curve depth, h = 0.365 m tall)
    // Local y = 0 at bottom of bezel, facing +Z (curves forward at ±X wings toward viewer at +Z)
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.40, metalness: 0.30 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x1a1e25, roughness: 0.36, metalness: 0.62 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.80,
      roughness: 0.30,
    });

    const simTex = makeSimRacingScreenTexture();
    const screenMat = new THREE.MeshBasicMaterial({ map: simTex });

    const segCount = 5;
    const stepAngle = (9 * Math.PI) / 180; // progressive Y tilt: +18, +9, 0, -9, -18 deg
    const halfTotalAngle = (segCount * stepAngle) / 2; // 22.5 deg
    const radius = w / (2 * Math.sin(halfTotalAngle)); // ~1.058 m (~1000R authentic curved ultrawide)
    const segW = 2 * radius * Math.tan(stepAngle / 2) * 1.02;
    const panelT = 0.018;
    const bezelTrim = 0.010;
    const screenH = Math.max(0.10, h - bezelTrim * 2);
    const zCenter = -0.025;

    for (let i = 0; i < segCount; i++) {
      const k = i - 2; // -2, -1, 0, +1, +2
      const alpha = k * stepAngle; // -18, -9, 0, +9, +18 deg
      const px = radius * Math.sin(alpha);
      const pz = zCenter + radius * (1 - Math.cos(alpha));

      const segGrp = new THREE.Group();
      segGrp.position.set(px, h / 2, pz);
      segGrp.rotation.y = -alpha; // +18 -> +9 -> 0 -> -9 -> -18 deg

      // Matte-black curved rear housing & top/bottom bezel strips
      addBox(segGrp, segW, h, panelT, 0, 0, 0, bezelMat);
      addBox(segGrp, segW, bezelTrim, 0.004, 0, h / 2 - bezelTrim / 2, panelT / 2 + 0.001, bezelMat, false);
      addBox(segGrp, segW, bezelTrim + 0.004, 0.004, 0, -h / 2 + (bezelTrim + 0.004) / 2, panelT / 2 + 0.001, bezelMat, false);

      // Outer vertical side bezel caps on far-left and far-right segments
      if (i === 0) {
        addBox(segGrp, bezelTrim, h, 0.005, -segW / 2 + bezelTrim / 2, 0, panelT / 2 + 0.001, bezelMat, false);
      } else if (i === segCount - 1) {
        addBox(segGrp, bezelTrim, h, 0.005, segW / 2 - bezelTrim / 2, 0, panelT / 2 + 0.001, bezelMat, false);
      }

      // Sliced UV-mapped screen plane so the 640x256 cockpit/track HUD wraps seamlessly across all 5 segments
      const sideInsetL = i === 0 ? bezelTrim : 0;
      const sideInsetR = i === segCount - 1 ? bezelTrim : 0;
      const segScreenW = segW - sideInsetL - sideInsetR;
      const planeGeo = new THREE.PlaneGeometry(segScreenW, screenH);
      const uv = planeGeo.attributes.uv;
      const u0 = i / segCount;
      const u1 = (i + 1) / segCount;
      for (let vi = 0; vi < uv.count; vi++) {
        const oldU = uv.getX(vi);
        uv.setX(vi, u0 + oldU * (u1 - u0));
      }
      uv.needsUpdate = true;

      const scrMesh = new THREE.Mesh(planeGeo, screenMat);
      scrMesh.position.set((sideInsetL - sideInsetR) / 2, 0.002, panelT / 2 + 0.002);
      segGrp.add(scrMesh);

      grp.add(segGrp);
    }

    // Rear VESA mounting hub at (0, h/2, -0.05) + subtle rear ambient glow strip
    addBox(grp, 0.13, 0.13, 0.032, 0, h / 2, -0.048, hubMat);
    addBox(grp, 0.38, 0.014, 0.008, 0, h / 2, -0.042, glowMat, false);
  } else if (idLower.includes('gaming-chair') || idLower.includes('desk-chair')) {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x191c21, roughness: 0.40, metalness: 0.55 });
    const bolsterMat = new THREE.MeshStandardMaterial({ color: 0x20242b, roughness: 0.75, metalness: 0.06 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.65, metalness: 0.08 });

    // 5-star matte-black metal base at y = 0.07 + 5 wheel casters touching y = 0
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.040, 0.048, 16), frameMat);
    hub.position.set(0, 0.075, 0);
    hub.castShadow = true;
    grp.add(hub);

    const spokeR = Math.min(w, d) * 0.44;
    const wheelGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.034, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + Math.PI / 10;
      const tx = Math.cos(ang) * spokeR;
      const tz = Math.sin(ang) * spokeR;
      addStrut(grp, [0, 0.082, 0], [tx, 0.056, tz], 0.026, frameMat);
      // Caster stem + wheel touching y = 0
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.028, 8), frameMat);
      stem.position.set(tx, 0.042, tz);
      grp.add(stem);
      const wheel = new THREE.Mesh(wheelGeo, frameMat);
      wheel.position.set(tx, 0.025, tz);
      wheel.rotation.y = -ang;
      wheel.castShadow = true;
      grp.add(wheel);
    }

    // Central pneumatic cylinder (y = 0.07..0.44) + under-seat tilt mechanism
    const gasOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.027, 0.24, 14), frameMat);
    gasOuter.position.set(0, 0.19, 0);
    gasOuter.castShadow = true;
    grp.add(gasOuter);
    const gasInner = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 14), metalMat);
    gasInner.position.set(0, 0.36, 0);
    grp.add(gasInner);
    addBox(grp, 0.16, 0.055, 0.20, 0, 0.415, -0.01, frameMat);

    // Sculpted upholstered seat cushion (0.50 x 0.08 x 0.48 m at y = 0.46)
    const seatW = Math.min(0.50, w * 0.78);
    const seatD = Math.min(0.48, d * 0.76);
    addBox(grp, seatW, 0.08, seatD, 0, 0.46, 0.02, mainMat);
    // Rounded front waterfall edge
    const frontRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, seatW, 14), mainMat);
    frontRoll.rotation.z = Math.PI / 2;
    frontRoll.position.set(0, 0.46, 0.02 + seatD / 2);
    frontRoll.castShadow = true;
    grp.add(frontRoll);
    // Subtle sculpted side seat bolsters
    [-1, 1].forEach((side) => {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, seatD * 0.88), bolsterMat);
      bolster.position.set(side * (seatW / 2 - 0.01), 0.478, 0.01);
      bolster.rotation.z = -side * 0.22;
      bolster.castShadow = true;
      bolster.receiveShadow = true;
      grp.add(bolster);
    });

    // Rear spine bar connecting under-seat housing to backrest
    addBox(grp, 0.075, 0.03, 0.18, 0, 0.42, -0.16, frameMat);
    addBox(grp, 0.075, 0.20, 0.032, 0, 0.51, -0.23, frameMat);

    // Reclined high ergonomic backrest (0.48 x 0.68 x 0.07 m, rotation.x = -0.10)
    const backPivot = new THREE.Group();
    backPivot.position.set(0, 0.47, -0.21);
    backPivot.rotation.x = -0.10;
    const backW = Math.min(0.48, w * 0.74);
    const backH = Math.min(0.68, Math.max(0.48, h - 0.56));
    addBox(backPivot, backW, backH, 0.07, 0, backH / 2, 0, mainMat);
    // Side shoulder bolsters
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.062, backH * 0.82, 0.085), bolsterMat);
      wing.position.set(side * (backW / 2 - 0.01), backH * 0.50, 0.022);
      wing.rotation.y = -side * 0.22;
      wing.castShadow = true;
      backPivot.add(wing);
    });
    // Contoured lumbar support bolster
    addBox(backPivot, backW * 0.78, 0.13, 0.052, 0, backH * 0.25, 0.045, bolsterMat);
    // Upper headrest pillow near y = 1.16
    addBox(backPivot, 0.08, 0.07, 0.028, 0, backH + 0.01, -0.01, frameMat);
    const headrestY = Math.min(h - 0.54, backH + 0.035);
    addBox(backPivot, 0.28, 0.13, 0.072, 0, headrestY, 0.022, bolsterMat);
    grp.add(backPivot);

    // Left & right T-shaped armrests (y = 0.46..0.68, padded black tops)
    const armX = Math.min(w / 2 - 0.042, seatW / 2 + 0.055);
    [-1, 1].forEach((side) => {
      // Horizontal under-seat bracket out to vertical post
      addBox(grp, Math.abs(armX) - 0.08, 0.022, 0.042, side * (armX / 2 + 0.04), 0.43, -0.02, frameMat);
      // Vertical armrest support post
      addBox(grp, 0.032, 0.23, 0.046, side * armX, 0.545, -0.02, frameMat);
      // Padded black armrest top (top at y = 0.68)
      addBox(grp, 0.078, 0.026, 0.25, side * armX, 0.667, 0.02, padMat);
    });
  } else if (idLower.includes('table') || idLower.includes('desk')) {
    const topT = 0.04;
    addBox(grp, w, topT, d, 0, h - topT / 2, 0, mainMat);
    const legW = 0.05;
    const legH = h - topT;
    [
      [-w / 2 + legW, -d / 2 + legW],
      [w / 2 - legW, -d / 2 + legW],
      [-w / 2 + legW, d / 2 - legW],
      [w / 2 - legW, d / 2 - legW],
    ].forEach(([lx, lz]) => addBox(grp, legW, legH, legW, lx, legH / 2, lz, darkMat));
  } else if (idLower.includes('nightstand')) {
    const plinthH = 0.06;
    const bodyH = Math.max(0.1, h - plinthH);
    addBox(grp, w * 0.9, plinthH, d * 0.9, 0, plinthH / 2, 0, darkMat);
    addBox(grp, w, bodyH, d, 0, plinthH + bodyH / 2, 0, mainMat);
    addBox(grp, w * 0.96, 0.006, 0.008, 0, plinthH + bodyH * 0.5, d / 2 + 0.002, darkMat);
    addBox(grp, w * 0.96, 0.006, 0.008, 0, plinthH + bodyH * 0.96, d / 2 + 0.002, darkMat);
    addBox(grp, Math.min(0.14, w * 0.28), 0.014, 0.016, 0, plinthH + bodyH * 0.73, d / 2 + 0.01, metalMat);
    addBox(grp, Math.min(0.14, w * 0.28), 0.014, 0.016, 0, plinthH + bodyH * 0.25, d / 2 + 0.01, metalMat);
  } else if (idLower.includes('reading-chair') || idLower.includes('armchair') || idLower.includes('lounge-chair')) {
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.52 });
    const legH = 0.22;
    const armW = 0.11;

    // 4 splayed dark walnut wooden legs (CylinderGeometry(0.024, 0.015, 0.22, 12), slightly angled outward)
    const legGeo = new THREE.CylinderGeometry(0.024, 0.015, legH, 12);
    [
      [-w / 2 + 0.09, -d / 2 + 0.11, 0.10, -0.10],
      [w / 2 - 0.09, -d / 2 + 0.11, -0.10, -0.10],
      [-w / 2 + 0.09, d / 2 - 0.11, 0.10, 0.10],
      [w / 2 - 0.09, d / 2 - 0.11, -0.10, 0.10],
    ].forEach(([lx, lz, rz, rx]) => {
      const leg = new THREE.Mesh(legGeo, walnutMat);
      leg.position.set(lx, legH / 2, lz);
      leg.rotation.set(rx, 0, rz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      grp.add(leg);
    });

    // Upholstered seat base (y: 0.22..0.34)
    addBox(grp, w - 0.04, 0.12, d * 0.86, 0, 0.28, -0.02, mainMat);

    // Plump rounded-front seat cushion (y: 0.34..0.46, narrower between arms, protruding forward)
    const cushionW = Math.max(0.2, w - armW * 2 - 0.02);
    const cushionD = d * 0.72;
    addBox(grp, cushionW, 0.12, cushionD, 0, 0.40, 0.05, mainMat);
    const frontBolsterGeo = new THREE.CylinderGeometry(0.06, 0.06, cushionW, 16);
    frontBolsterGeo.rotateZ(Math.PI / 2);
    const frontBolster = new THREE.Mesh(frontBolsterGeo, mainMat);
    frontBolster.position.set(0, 0.40, 0.05 + cushionD / 2);
    frontBolster.castShadow = true;
    frontBolster.receiveShadow = true;
    grp.add(frontBolster);

    // Reclined high backrest (rotation.x = -0.22, rising from y = 0.42 to y = h)
    const backH = Math.max(0.25, h - 0.42);
    const backPivot = new THREE.Group();
    backPivot.position.set(0, 0.42, -d / 2 + 0.16);
    backPivot.rotation.x = -0.22;
    addBox(backPivot, w - 0.04, backH, 0.14, 0, backH / 2, 0, mainMat);
    // Upper headrest / lumbar cushion detail
    addBox(backPivot, w - 0.18, backH * 0.34, 0.06, 0, backH * 0.76, 0.08, mainMat);
    addBox(backPivot, w - 0.22, backH * 0.28, 0.05, 0, backH * 0.32, 0.08, mainMat);

    // Signature wingback "ears" (oorfauteuil side wings) on left and right of upper backrest
    const wingH = Math.max(0.18, h - 0.65);
    const wingY = (0.62 - 0.42) + wingH / 2;
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.07, wingH, 0.24), mainMat);
    leftWing.position.set(-w / 2 + 0.05, wingY, 0.12);
    leftWing.rotation.y = -0.18;
    leftWing.castShadow = true;
    leftWing.receiveShadow = true;
    backPivot.add(leftWing);

    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.07, wingH, 0.24), mainMat);
    rightWing.position.set(w / 2 - 0.05, wingY, 0.12);
    rightWing.rotation.y = 0.18;
    rightWing.castShadow = true;
    rightWing.receiveShadow = true;
    backPivot.add(rightWing);

    grp.add(backPivot);

    // Sloped armrests (y: 0.44..0.63) with rounded cylindrical rolled tops along left and right edges
    const armLen = d * 0.74;
    const armZ = 0.02;
    addBox(grp, armW, 0.15, armLen, -w / 2 + armW / 2, 0.515, armZ, mainMat);
    addBox(grp, armW, 0.15, armLen, w / 2 - armW / 2, 0.515, armZ, mainMat);

    const rollGeo = new THREE.CylinderGeometry(armW * 0.52, armW * 0.52, armLen, 16);
    rollGeo.rotateX(Math.PI / 2);
    [-w / 2 + armW / 2, w / 2 - armW / 2].forEach((ax) => {
      const roll = new THREE.Mesh(rollGeo, mainMat);
      roll.position.set(ax, 0.59, armZ);
      roll.castShadow = true;
      roll.receiveShadow = true;
      grp.add(roll);
    });
  } else if (idLower.includes('stool') || idLower.includes('chair')) {
    const seatY = Math.min(h * 0.72, 0.65);
    const legT = 0.024;
    const legX = Math.max(0.05, w * 0.42);
    const legZ = Math.max(0.05, d * 0.38);
    // 4 slender dark metal legs
    addBox(grp, legT, seatY, legT, -legX, seatY / 2, -legZ, darkMat);
    addBox(grp, legT, seatY, legT, legX, seatY / 2, -legZ, darkMat);
    addBox(grp, legT, seatY, legT, -legX, seatY / 2, legZ, darkMat);
    addBox(grp, legT, seatY, legT, legX, seatY / 2, legZ, darkMat);
    // Horizontal footrest bars at y = 0.22
    const footY = 0.22;
    addBox(grp, legX * 2, 0.018, 0.018, 0, footY, legZ, darkMat);
    addBox(grp, legX * 2, 0.018, 0.018, 0, footY, -legZ, darkMat);
    addBox(grp, 0.018, 0.018, legZ * 2, -legX, footY, 0, darkMat);
    addBox(grp, 0.018, 0.018, legZ * 2, legX, footY, 0, darkMat);
    // Upholstered seat cushion
    addBox(grp, w * 0.92, 0.055, d * 0.88, 0, seatY + 0.0275, 0, mainMat);
    // Low backrest at local -Z
    const backH = Math.max(0.08, h - seatY - 0.05);
    addBox(grp, w * 0.90, backH, 0.045, 0, seatY + (h - seatY) / 2, -d * 0.40, mainMat);
  } else if (idLower.includes('island')) {
    const topT = 0.05;
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x8c8276, roughness: 0.65, metalness: 0.05 });
    // Grey-oak tabletop
    addBox(grp, w, topT, d, 0, h - topT / 2, 0, oakMat);
    // Recessed dark steel under-frame apron
    const apronW = Math.max(0.2, w - 0.08);
    const apronD = Math.max(0.2, d - 0.36);
    addBox(grp, apronW, 0.045, apronD, 0, h - 0.0725, 0, darkMat);
    // West end U-frame / waterfall support leg
    const legX = -w / 2 + 0.035;
    const legH = Math.max(0.1, h - topT);
    const legZOffset = Math.max(0.05, d / 2 - 0.08);
    addBox(grp, 0.04, legH, 0.04, legX, legH / 2, legZOffset, darkMat);
    addBox(grp, 0.04, legH, 0.04, legX, legH / 2, -legZOffset, darkMat);
    addBox(grp, 0.04, 0.03, Math.max(0.1, d - 0.16), legX, 0.015, 0, darkMat);
  } else if (idLower.includes('column')) {
    const plinthH = 0.12;
    const topT = 0.03;
    const bodyH = Math.max(0.2, h - plinthH - topT);
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x8c8276, roughness: 0.65, metalness: 0.05 });
    addBox(grp, w * 0.92, plinthH, d * 0.92, 0, plinthH / 2, 0, darkMat);
    addBox(grp, w, bodyH, d, 0, plinthH + bodyH / 2, 0, mainMat);
    addBox(grp, w, topT, d, 0, h - topT / 2, 0, oakMat);
    // 2-tier cabinet door / pull-out waste drawer front panels on +Z face
    const lowerH = bodyH * 0.54;
    const upperH = bodyH * 0.42;
    addBox(grp, w * 0.94, lowerH, 0.012, 0, plinthH + lowerH / 2 + 0.008, d / 2 + 0.004, mainMat);
    addBox(grp, w * 0.94, upperH, 0.012, 0, plinthH + lowerH + upperH / 2 + 0.016, d / 2 + 0.004, mainMat);
    // Horizontal seam between lower pull-out waste drawer and upper door
    addBox(grp, w * 0.96, 0.008, 0.014, 0, plinthH + lowerH + 0.012, d / 2 + 0.005, darkMat);
    // Horizontal bar handles for pull-out waste drawer & upper door
    addBox(grp, Math.min(0.22, w * 0.36), 0.014, 0.018, 0, plinthH + lowerH - 0.045, d / 2 + 0.016, metalMat);
    addBox(grp, Math.min(0.22, w * 0.36), 0.014, 0.018, 0, plinthH + lowerH + 0.055, d / 2 + 0.016, metalMat);
  } else if (idLower.includes('microwave')) {
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x11161d, roughness: 0.12, metalness: 0.55 });
    const footH = 0.012;
    const bodyH = h - footH;
    // 4 small rubber feet
    [
      [-w * 0.42, -d * 0.40],
      [w * 0.42, -d * 0.40],
      [-w * 0.42, d * 0.40],
      [w * 0.42, d * 0.40],
    ].forEach(([fx, fz]) => addBox(grp, 0.028, footH, 0.028, fx, footH / 2, fz, darkMat));
    // Outer casing
    addBox(grp, w, bodyH, d, 0, footH + bodyH / 2, 0, mainMat);
    // Beveled door with dark glossy viewing glass
    addBox(grp, w * 0.66, bodyH * 0.80, 0.012, -w * 0.13, footH + bodyH * 0.5, d / 2 + 0.004, glassMat);
    // Sleek vertical door handle
    addBox(grp, 0.014, bodyH * 0.64, 0.020, w * 0.18, footH + bodyH * 0.5, d / 2 + 0.016, metalMat);
    // Right-hand control panel: LED clock display + cylindrical rotary dial + touch buttons
    addBox(grp, w * 0.20, bodyH * 0.80, 0.008, w * 0.35, footH + bodyH * 0.5, d / 2 + 0.003, darkMat);
    addBox(grp, w * 0.13, 0.026, 0.006, w * 0.35, footH + bodyH * 0.72, d / 2 + 0.008, new THREE.MeshBasicMaterial({ color: 0x60a5fa }));
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 18), metalMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(w * 0.35, footH + bodyH * 0.34, d / 2 + 0.012);
    grp.add(dial);
  } else if (idLower.includes('boiling-water-tap') || idLower.includes('kokendwater') || idLower.includes('quooker') || idLower.includes('howat')) {
    const boilerY = 0.14;
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe0e6, roughness: 0.18, metalness: 0.90 });
    const luma = mainMat.color.r * 0.299 + mainMat.color.g * 0.587 + mainMat.color.b * 0.114;
    const faucetMat = luma < 0.35
      ? new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.36, metalness: 0.45 })
      : chromeMat;
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc59b38, roughness: 0.35, metalness: 0.80 });
    // Compact under-sink boiler tank sitting on sink cabinet shelf
    addBox(grp, w, h, d, 0, boilerY + h / 2, 0, mainMat);
    // Top brass/chrome pipe fittings + 2 slim vertical flex hoses rising up under the sink
    addBox(grp, 0.024, 0.025, 0.024, -w * 0.22, boilerY + h + 0.012, 0, brassMat);
    addBox(grp, 0.024, 0.025, 0.024, w * 0.22, boilerY + h + 0.012, 0, brassMat);
    const hoseH = Math.max(0.15, 0.88 - (boilerY + h + 0.025));
    addBox(grp, 0.012, hoseH, 0.012, -w * 0.22, boilerY + h + 0.025 + hoseH / 2, 0, chromeMat);
    addBox(grp, 0.012, hoseH, 0.012, w * 0.22, boilerY + h + 0.025 + hoseH / 2, 0, chromeMat);
    // 3-in-1 Gooseneck Boiling Water Faucet at countertop level (y = 0.896, z = 7.867 -> local dz = +0.087)
    const tapY = 0.896;
    const tapZ = 0.087;
    const tapBase = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.04, 16), faucetMat);
    tapBase.position.set(0, tapY + 0.02, tapZ);
    grp.add(tapBase);
    const safetyCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 16), darkMat);
    safetyCollar.position.set(0, tapY + 0.048, tapZ);
    grp.add(safetyCollar);
    const tapStem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.22, 14), faucetMat);
    tapStem.position.set(0, tapY + 0.16, tapZ);
    grp.add(tapStem);
    // Side mixer lever
    addBox(grp, 0.055, 0.010, 0.010, 0.032, tapY + 0.075, tapZ, faucetMat);
    // Curved gooseneck spout reaching forward over sink basin
    addBox(grp, 0.018, 0.018, 0.14, 0, tapY + 0.265, tapZ - 0.065, faucetMat);
    addBox(grp, 0.016, 0.035, 0.016, 0, tapY + 0.245, tapZ - 0.130, faucetMat);
  } else if (idLower.includes('kallax') || idLower.includes('bookshelf')) {
    const outerT = 0.04;
    const innerT = 0.022;
    const cols = 4;
    const rows = 4;
    const innerW = w - 2 * outerT;
    const innerH = h - 2 * outerT;
    const cellW = (innerW - (cols - 1) * innerT) / cols;
    const cellH = (innerH - (rows - 1) * innerT) / rows;

    // Outer frame (no back panel)
    addBox(grp, w, outerT, d, 0, outerT / 2, 0, mainMat);
    addBox(grp, w, outerT, d, 0, h - outerT / 2, 0, mainMat);
    addBox(grp, outerT, innerH, d, -w / 2 + outerT / 2, h / 2, 0, mainMat);
    addBox(grp, outerT, innerH, d, w / 2 - outerT / 2, h / 2, 0, mainMat);

    // Inner grid dividers
    for (let c = 1; c < cols; c++) {
      const cx = -innerW / 2 + c * cellW + (c - 0.5) * innerT;
      addBox(grp, innerT, innerH, d - 0.004, cx, h / 2, 0, mainMat);
    }
    for (let r = 1; r < rows; r++) {
      const ry = outerT + r * cellH + (r - 0.5) * innerT;
      addBox(grp, innerW, innerT, d - 0.004, 0, ry, 0, mainMat);
    }

    const cubbyCenter = (col, row) => ({
      x: -innerW / 2 + (col + 0.5) * cellW + col * innerT,
      y: outerT + row * (cellH + innerT),
    });

    // Small decorative book stacks in 5 cubbies
    const bookColors = [0x3b4d63, 0x8c4a3e, 0x566b52, 0xd4c8b4, 0x2c3038];
    const bookMats = bookColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }));
    [
      [0, 1],
      [2, 2],
      [1, 3],
      [3, 0],
      [0, 2],
    ].forEach(([col, row], idx) => {
      const { x, y } = cubbyCenter(col, row);
      const bCount = 3 + (idx % 2);
      for (let b = 0; b < bCount; b++) {
        const bw = 0.026;
        const bh = Math.min(cellH * 0.72, 0.19 + (b % 3) * 0.025);
        const bx = x - cellW * 0.25 + b * (bw + 0.005);
        addBox(grp, bw, bh, d * 0.62, bx, y + bh / 2, 0, bookMats[(idx + b) % bookMats.length]);
      }
    });

    // Small ceramic pot + green foliage ball in 1 upper cubby
    const potCell = cubbyCenter(2, 3);
    const potMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.65 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.75 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.09, 14), potMat);
    pot.position.set(potCell.x, potCell.y + 0.045, 0);
    grp.add(pot);
    const foliage = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), leafMat);
    foliage.position.set(potCell.x, potCell.y + 0.13, 0);
    grp.add(foliage);
  } else if (idLower.includes('slatwall') || idLower.includes('lattenwand')) {
    const railH = 0.04;
    const slatW = 0.045;
    const slatD = Math.min(d, 0.095);
    const step = 0.10;
    const slatH = Math.max(0.1, h - 2 * railH);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.5, metalness: 0.35 });

    // Matte-black slim top/bottom rails
    addBox(grp, w, railH, slatD + 0.01, 0, railH / 2, 0, railMat);
    addBox(grp, w, railH, slatD + 0.01, 0, h - railH / 2, 0, railMat);

    // Vertical warm-oak slats spaced every 0.10 m across w
    const count = Math.max(2, Math.floor((w - slatW) / step) + 1);
    const span = (count - 1) * step;
    for (let i = 0; i < count; i++) {
      const sx = -span / 2 + i * step;
      addBox(grp, slatW, slatH, slatD, sx, railH + slatH / 2, 0, mainMat);
    }
  } else if (idLower.includes('plant-sideboard') || idLower.includes('sideboard-plants')) {
    const legH = 0.14;
    const cabTop = 0.82;
    const cabH = cabTop - legH;
    const legMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.45, metalness: 0.4 });
    const potMat = new THREE.MeshStandardMaterial({ color: 0xe3ddd2, roughness: 0.65 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a6b3b, roughness: 0.78 });
    const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x4e8548, roughness: 0.75 });

    // 4 slender black metal legs (0..0.14 m)
    [
      [-w / 2 + 0.05, -d / 2 + 0.05],
      [w / 2 - 0.05, -d / 2 + 0.05],
      [-w / 2 + 0.05, d / 2 - 0.05],
      [w / 2 - 0.05, d / 2 - 0.05],
    ].forEach(([lx, lz]) => addBox(grp, 0.028, legH, 0.028, lx, legH / 2, lz, legMat));

    // Oak cabinet carcass (0.14..0.82 m)
    addBox(grp, w, cabH, d, 0, legH + cabH / 2, 0, mainMat);

    // 3 front doors/drawers + dark seam lines and slim black handles on both +Z and -Z
    const doorW = w / 3;
    for (const side of [1, -1]) {
      const zFace = side * (d / 2 + 0.004);
      const zHandle = side * (d / 2 + 0.014);
      for (let i = 1; i < 3; i++) {
        addBox(grp, 0.008, cabH - 0.02, 0.006, -w / 2 + i * doorW, legH + cabH / 2, zFace, darkMat);
      }
      for (let i = 0; i < 3; i++) {
        const hx = -w / 2 + (i + 0.5) * doorW + (i === 0 ? 0.12 : -0.12);
        addBox(grp, 0.014, 0.14, 0.014, hx, legH + cabH * 0.58, zHandle, legMat);
      }
    }

    // 3 ceramic pots at x = -w*0.32, 0, +w*0.32 holding lush multi-sphere green plant foliage (0.82..h)
    const plantH = Math.max(0.25, h - cabTop);
    [-w * 0.32, 0, w * 0.32].forEach((px, idx) => {
      const potH = Math.min(0.22, plantH * 0.34);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, potH, 16), potMat);
      pot.position.set(px, cabTop + potH / 2, 0);
      grp.add(pot);

      const baseLeafY = cabTop + potH;
      const rMain = Math.min(0.16, (plantH - potH) * 0.42);
      const spheres = [
        [0, rMain * 0.85, 0, rMain, leafMat],
        [-rMain * 0.6, rMain * 0.55, rMain * 0.3, rMain * 0.72, leafLightMat],
        [rMain * 0.62, rMain * 0.65, -rMain * 0.25, rMain * 0.7, leafMat],
        [0, rMain * 1.45, idx === 1 ? 0.02 : -0.02, rMain * 0.68, leafLightMat],
      ];
      spheres.forEach(([ox, oy, oz, rad, mat]) => {
        const sp = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 10), mat);
        sp.position.set(px + ox, baseLeafY + oy, oz);
        grp.add(sp);
      });
    });
  } else if (idLower.includes('mosslanda') || idLower.includes('picture-ledge')) {
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xc8a477, roughness: 0.72, metalness: 0.03 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xc29b6c, roughness: 0.7, metalness: 0.03 });
    const matteMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.9, metalness: 0.0 });
    // Slim oak ledge
    addBox(grp, w, 0.06, d, 0, 0.03, 0, oakMat);
    // 3 framed art prints leaning on the ledge (y = 0.06..0.60, widths ~0.36-0.44m)
    const artSpecs = [
      { x: -w * 0.30, aw: 0.38, ah: 0.48, c1: '#d4b499', c2: '#b35c44', c3: '#26384d' },
      { x: 0, aw: 0.44, ah: 0.54, c1: '#e6d8c5', c2: '#c98a3b', c3: '#8c5a3c' },
      { x: w * 0.31, aw: 0.36, ah: 0.44, c1: '#cbb49d', c2: '#9a533b', c3: '#d4a238' },
    ];
    for (const spec of artSpecs) {
      const fGroup = new THREE.Group();
      const fw = spec.aw;
      const fh = spec.ah;
      const fd = 0.022;
      addBox(fGroup, fw, fh, fd, 0, fh / 2, 0, frameMat);
      addBox(fGroup, fw - 0.03, fh - 0.03, 0.004, 0, fh / 2, fd / 2 + 0.001, matteMat);
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = spec.c1;
      ctx.fillRect(0, 0, 128, 160);
      ctx.fillStyle = spec.c2;
      ctx.beginPath();
      ctx.arc(64, 70, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spec.c3;
      ctx.fillRect(24, 108, 80, 24);
      const tex = new THREE.CanvasTexture(canvas);
      const artMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.0 });
      addBox(fGroup, fw - 0.08, fh - 0.08, 0.003, 0, fh / 2, fd / 2 + 0.004, artMat);
      fGroup.position.set(spec.x, 0.06, 0.005);
      fGroup.rotation.x = -0.06;
      grp.add(fGroup);
    }
  } else if (idLower.includes('acoustic-panel')) {
    const feltMat = new THREE.MeshStandardMaterial({ color: 0x26282b, roughness: 0.95, metalness: 0.0 });
    const slatMat = new THREE.MeshStandardMaterial({ color: 0xb88b5a, roughness: 0.72, metalness: 0.04 });
    // Dark charcoal felt backing
    addBox(grp, w, h, 0.012, 0, h / 2, -0.006, feltMat);
    // Vertical warm-oak slats spaced every 0.048 m
    const slatW = 0.028;
    const step = 0.048;
    const count = Math.floor(w / step);
    const startX = -((count - 1) * step) / 2;
    for (let i = 0; i < count; i++) {
      addBox(grp, slatW, h, 0.014, startX + i * step, h / 2, 0.007, slatMat);
    }
  } else if (idLower.includes('wall-shelf') || idLower.includes('hallway-shelf')) {
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xc5a47e, roughness: 0.72, metalness: 0.03 });
    addBox(grp, w, 0.04, d, 0, 0.02, 0, oakMat);
    // 2 warm ceramic vases
    const vaseMat1 = new THREE.MeshStandardMaterial({ color: 0xd8cab8, roughness: 0.8, metalness: 0.02 });
    const vaseMat2 = new THREE.MeshStandardMaterial({ color: 0xa66b4c, roughness: 0.75, metalness: 0.02 });
    const vase1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 16), vaseMat1);
    vase1.position.set(-w * 0.25, 0.12, 0);
    vase1.castShadow = true;
    grp.add(vase1);
    const vase2 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.11, 16), vaseMat2);
    vase2.position.set(-w * 0.12, 0.095, 0.02);
    vase2.castShadow = true;
    grp.add(vase2);
    // Small trailing green plant
    const potMat = new THREE.MeshStandardMaterial({ color: 0xc8b9a6, roughness: 0.85, metalness: 0.0 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4f7348, roughness: 0.8, metalness: 0.0 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.10, 14), potMat);
    pot.position.set(w * 0.28, 0.09, 0);
    pot.castShadow = true;
    grp.add(pot);
    const leafOffsets = [
      [0, 0.16, 0, 0.05],
      [0.04, 0.14, 0.03, 0.04],
      [-0.03, 0.13, 0.04, 0.035],
      [0.02, 0.08, 0.07, 0.03],
    ];
    for (const [lx, ly, lz, lr] of leafOffsets) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(lr, 10, 8), leafMat);
      leaf.position.set(w * 0.28 + lx, ly, lz);
      grp.add(leaf);
    }
  } else if (idLower.includes('pendant-lamp') || idLower.includes('pendant-island')) {
    const cordMat = new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.5, metalness: 0.2 });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xf2e6d5,
      emissive: 0xffd28a,
      emissiveIntensity: 0.55,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffd28a,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 16), cordMat);
    mount.position.set(0, h - 0.0125, 0);
    grp.add(mount);
    const cordLen = Math.max(0.1, h - 0.22);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, cordLen, 8), cordMat);
    cord.position.set(0, 0.22 + cordLen / 2, 0);
    grp.add(cord);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 24, 1, true), shadeMat);
    shade.position.set(0, 0.11, 0);
    shade.castShadow = true;
    grp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), bulbMat);
    bulb.position.set(0, 0.11, 0);
    grp.add(bulb);
  } else if (idLower.includes('table-lamp') || idLower.includes('kallax-lamp') || idLower.includes('bedside-lamp')) {
    const baseMat = new THREE.MeshStandardMaterial({ color: mainMat.color, roughness: 0.78, metalness: 0.04 });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xf2e6d5,
      emissive: 0xffd28a,
      emissiveIntensity: 0.6,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.16, 16), baseMat);
    base.position.set(0, 0.08, 0);
    base.castShadow = true;
    grp.add(base);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.16, 20), shadeMat);
    shade.position.set(0, 0.24, 0);
    shade.castShadow = true;
    grp.add(shade);
  } else if (idLower.includes('mirror') || idLower.includes('spiegel')) {
    const border = 0.032;
    const mirrorTex = makeMirrorTexture();
    const mirrorMat = new THREE.MeshStandardMaterial({
      map: mirrorTex,
      color: 0xffffff,
      roughness: 0.10,
      metalness: 0.65,
    });
    // Slim outer frame around perimeter
    addBox(grp, w, border, d, 0, border / 2, 0, mainMat);
    addBox(grp, w, border, d, 0, h - border / 2, 0, mainMat);
    addBox(grp, border, h - 2 * border, d, -w / 2 + border / 2, h / 2, 0, mainMat);
    addBox(grp, border, h - 2 * border, d, w / 2 - border / 2, h / 2, 0, mainMat);
    // Reflective mirror glass inner pane slightly recessed inside the frame
    addBox(grp, w - 2 * border, h - 2 * border, Math.max(0.006, d * 0.45), 0, h / 2, 0, mirrorMat);
  } else {
    addBox(grp, w, h, d, 0, h / 2, 0, mainMat);
  }

  const pos = item.position_m || { x: 0, y: 0, z: 0 };
  grp.position.set(pos.x || 0, pos.y || 0, pos.z || 0);
  if (item.rotation_deg) {
    grp.rotation.y = (item.rotation_deg * Math.PI) / 180;
  }

  const tagData = {
    sceneItemId: item.id,
    shoppingItemId: item.shopping_item_id || null,
    sceneItem: item,
    shoppingItem: shop || null,
  };
  grp.userData = { ...tagData };
  grp.traverse((child) => {
    if (child.isMesh) {
      child.userData = { ...tagData };
    }
  });

  return grp;
}

/**
 * Builds the View New additions scene graph from sceneData, shoppingData, and baseData.
 */
export function buildAdditions(sceneData = null, shoppingData = null, baseData = null) {
  const group = new THREE.Group();
  group.name = 'AdditionsNew';

  const layerSet = new Set(Array.isArray(sceneData?.layers) ? sceneData.layers : []);
  if (sceneData?.flooring) layerSet.add('flooring');
  const items = Array.isArray(sceneData?.items) ? sceneData.items : [];
  items.forEach((it) => {
    if (it.layer) layerSet.add(it.layer);
  });

  const layerGroups = {};
  for (const name of layerSet) {
    const lg = new THREE.Group();
    lg.name = `Layer_${name}`;
    layerGroups[name] = lg;
    group.add(lg);
  }

  const shoppingMap = new Map();
  const shopItems = Array.isArray(shoppingData?.items) ? shoppingData.items : [];
  for (const s of shopItems) {
    if (s.id) shoppingMap.set(s.id, s);
  }

  const itemMeshes = new Map();
  const shoppingItemMeshes = new Map();

  function registerShoppingMesh(shoppingId, obj) {
    if (!shoppingId || !obj) return;
    if (!shoppingItemMeshes.has(shoppingId)) {
      shoppingItemMeshes.set(shoppingId, []);
    }
    shoppingItemMeshes.get(shoppingId).push(obj);
  }

  // 1. Render Flooring
  if (sceneData?.flooring) {
    const floorCfg = sceneData.flooring;
    const floorRooms = Array.isArray(floorCfg.rooms)
      ? floorCfg.rooms
      : ['01 woonkamer', '02 slaapkamer', '03 slaapkamer', '04 hal'];
    const floorShop = shoppingMap.get(floorCfg.shopping_item_id) || null;
    const tex = makeWoodTexture(floorCfg.color_hex || floorShop?.color_hex || '#c8a97e');
    const floorMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.6,
      metalness: 0.04,
    });
    const floorGroup = new THREE.Group();
    const baseRooms = Array.isArray(baseData?.rooms) ? baseData.rooms : [];

    for (const roomId of floorRooms) {
      const roomDef = baseRooms.find((r) => r.id === roomId);
      const rects = Array.isArray(roomDef?.bounds) ? roomDef.bounds : [];
      for (const rect of rects) {
        const xMin = rect.x_min ?? rect.xMin;
        const xMax = rect.x_max ?? rect.xMax;
        const zMin = rect.z_min ?? rect.zMin;
        const zMax = rect.z_max ?? rect.zMax;
        const rw = xMax - xMin;
        const rd = zMax - zMin;
        if (!Number.isFinite(rw) || !Number.isFinite(rd) || rw <= 0 || rd <= 0) continue;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.008, rd), floorMat);
        mesh.position.set((xMin + xMax) / 2, 0.004, (zMin + zMax) / 2);
        mesh.receiveShadow = true;
        mesh.userData = {
          sceneItemId: 'flooring',
          shoppingItemId: floorCfg.shopping_item_id,
          sceneItem: floorCfg,
          shoppingItem: floorShop,
        };
        floorGroup.add(mesh);
      }
    }

    if (!layerGroups.flooring) {
      layerGroups.flooring = new THREE.Group();
      group.add(layerGroups.flooring);
    }
    layerGroups.flooring.add(floorGroup);
    if (floorShop && floorShop.included === false) {
      floorGroup.visible = false;
    }
    if (floorCfg.shopping_item_id) {
      itemMeshes.set(floorCfg.shopping_item_id, floorGroup);
      registerShoppingMesh(floorCfg.shopping_item_id, floorGroup);
    }
    itemMeshes.set('flooring', floorGroup);
  }

  // 1b. Render Wall Paint / Wallpaper (behang)
  if (Array.isArray(sceneData?.wall_paint)) {
    if (!layerGroups.wall_paint) {
      layerGroups.wall_paint = new THREE.Group();
      layerGroups.wall_paint.name = 'Layer_wall_paint';
      group.add(layerGroups.wall_paint);
    }
    const h = 2.64;
    for (const wp of sceneData.wall_paint) {
      const matOpts = {
        color: new THREE.Color(wp.color_hex || '#e5d9c8'),
        roughness: 0.92,
        metalness: 0.02,
      };
      if (wp.textured) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = 'rgba(130, 110, 88, 0.10)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 128; i += 4) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, 128);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(128, i);
          ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(8, 5);
        matOpts.map = tex;
      }
      const mat = new THREE.MeshStandardMaterial(matOpts);
      const yMin = typeof wp.y_min === 'number' ? wp.y_min : 0;
      const yMax = typeof wp.y_max === 'number' ? wp.y_max : h;
      const wallH = Math.max(0.01, yMax - yMin);
      const midY = (yMin + yMax) / 2;
      let mesh = null;
      if (wp.wall === 'north' || wp.wall === 'south' || (typeof wp.x_min === 'number' && typeof wp.x_max === 'number')) {
        const lenX = wp.x_max - wp.x_min;
        const midX = (wp.x_min + wp.x_max) / 2;
        const posZ = typeof wp.z === 'number' ? wp.z : (wp.wall === 'south' ? 7.946 : 0.004);
        if (lenX > 0.005) {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(lenX, wallH, 0.006), mat);
          mesh.position.set(midX, midY, posZ);
        }
      } else {
        const lenZ = wp.z_max - wp.z_min;
        const midZ = (wp.z_min + wp.z_max) / 2;
        let posX = typeof wp.x === 'number' ? wp.x : null;
        if (posX === null) {
          if (wp.wall === 'east') posX = 8.921;
          else if (wp.wall === 'west') posX = 5.518;
        }
        if (posX !== null && lenZ > 0.005) {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(0.006, wallH, lenZ), mat);
          mesh.position.set(posX, midY, midZ);
        }
      }
      if (mesh) {
        mesh.receiveShadow = true;
        layerGroups.wall_paint.add(mesh);
      }
    }
  }

  // 2. Render Items
  for (const item of items) {
    const layerName = item.layer || 'furniture';
    if (!layerGroups[layerName]) {
      const lg = new THREE.Group();
      lg.name = `Layer_${layerName}`;
      layerGroups[layerName] = lg;
      group.add(lg);
    }
    const shop = (item.shopping_item_id && shoppingMap.get(item.shopping_item_id)) || {};
    const itemGrp = createProceduralItemGroup(item, shop);
    if (shop && shop.included === false) {
      itemGrp.visible = false;
    }
    layerGroups[layerName].add(itemGrp);
    if (item.id) itemMeshes.set(item.id, itemGrp);
    if (item.shopping_item_id) {
      registerShoppingMesh(item.shopping_item_id, itemGrp);
      if (!itemMeshes.has(item.shopping_item_id)) {
        itemMeshes.set(item.shopping_item_id, itemGrp);
      }
    }
  }

  let highlightedId = null;

  function setEmissive(obj, hex) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.isMesh && child.material && child.material.emissive) {
        child.material.emissive.setHex(hex);
      }
    });
  }

  function highlightItem(id) {
    if (highlightedId && itemMeshes.has(highlightedId)) {
      setEmissive(itemMeshes.get(highlightedId), 0x000000);
    }
    highlightedId = id || null;
    if (highlightedId && itemMeshes.has(highlightedId)) {
      setEmissive(itemMeshes.get(highlightedId), 0x2a4a6e);
    }
  }

  function setLayerVisible(layerName, visible) {
    if (layerGroups[layerName]) {
      layerGroups[layerName].visible = Boolean(visible);
    }
  }

  function setItemVisible(shoppingItemId, visible) {
    const list = shoppingItemMeshes.get(shoppingItemId) || [];
    list.forEach((obj) => {
      obj.visible = Boolean(visible);
    });
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.map) m.map.dispose();
          if (m.emissiveMap) m.emissiveMap.dispose();
          m.dispose();
        }
      }
    });
  }

  return {
    group,
    layerGroups,
    itemMeshes,
    setLayerVisible,
    setItemVisible,
    highlightItem,
    dispose,
  };
}
