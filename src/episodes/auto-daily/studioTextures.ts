import * as THREE from "three";

/** Deterministic PRNG (Mulberry32) so every Remotion frame renders identically. */
export function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Aircraft aluminum fuselage skin with crisp riveted panel seams,
 * airline livery stripe, and a row of dark oval passenger windows.
 */
export function createAircraftSkinTexture(accentHex = "#0ea5e9"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Note: Three.js CylinderGeometry maps U (canvas X) around circumference
  // and V (canvas Y) along the fuselage length (tail -> nose).
  // With rotation [0, 0, -PI/2]:
  //   theta=0      -> +Z (right side)   | theta=PI/2   -> -Y (belly)
  //   theta=PI     -> -Z (left side)    | theta=3PI/2  -> +Y (crown/roof)
  // Both lower (0..PI) and upper (PI..2PI) shells map U in [0..1] across their half-arc.
  // So X=0 and X=512 are the left/right mid-equator seams, and X=256 is crown/belly center!
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.0, "#dce6f2");
  grad.addColorStop(0.25, "#eef4fb");
  grad.addColorStop(0.5, "#f8fafc");
  grad.addColorStop(0.75, "#eef4fb");
  grad.addColorStop(1.0, "#dce6f2");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp riveted aluminum skin panel grid (circumferential frames + longitudinal stringers)
  ctx.strokeStyle = "rgba(30, 41, 59, 0.2)";
  ctx.lineWidth = 1.4;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Micro rivets along panel frames
  ctx.fillStyle = "rgba(51, 65, 85, 0.34)";
  for (let y = 8; y < 512; y += 16) {
    for (let x = 64; x < 512; x += 64) {
      ctx.fillRect(x - 4, y, 2, 2);
      ctx.fillRect(x + 3, y, 2, 2);
    }
  }

  // Longitudinal Airline Livery Cheatline running nose-to-tail near both side edges (X near 24 & 488)
  const drawSideLivery = (edgeX: number, dir: 1 | -1) => {
    // Blue + yellow cheatline strips running along Y (fuselage length)
    ctx.fillStyle = accentHex;
    ctx.fillRect(edgeX + (dir === 1 ? 8 : -22), 0, 14, 512);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(edgeX + (dir === 1 ? 24 : -30), 0, 6, 512);

    // Row of crisp dark oval passenger windows running along Y (fuselage length!)
    const winX = edgeX + (dir === 1 ? 46 : -66);
    for (let y = 32; y < 480; y += 26) {
      // Leave clean space for over-wing emergency exit door
      if (y > 224 && y < 274) continue;
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.roundRect(winX, y, 20, 13, 6);
      ctx.fill();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Sky glint inside window
      ctx.fillStyle = "rgba(186, 230, 253, 0.45)";
      ctx.fillRect(winX + 4, y + 2, 6, 4);
    }

    // Emergency Exit Door Outline
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(winX - 8, 232, 36, 36);
  };

  drawSideLivery(0, 1);
  drawSideLivery(512, -1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Woven copper/bronze Faraday lightning mesh texture (semi-transparent lattice)
 * wrapped directly beneath the outer aluminum skin.
 */
export function createCopperMeshTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal woven copper grid
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 3;
  for (let i = -256; i < 512; i += 20) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 256, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }

  // Bright gold intersection nodes
  ctx.fillStyle = "#fde047";
  for (let x = 0; x < 256; x += 20) {
    for (let y = 0; y < 256; y += 20) {
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Clean Kita Bedah technical drafting / blueprint graph-paper floor texture
 * so every 3D assembly sits in a crisp, readable engineering showcase space.
 */
export function createBlueprintGridTexture(
  bgHex = "#e8eef5",
  minorLine = "rgba(30, 58, 95, 0.08)",
  majorLine = "rgba(30, 58, 95, 0.2)"
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 512);

  // Minor grid lines (32px)
  ctx.strokeStyle = minorLine;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Major grid lines (128px)
  ctx.strokeStyle = majorLine;
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Tiny registration crosshairs at major intersections
  ctx.strokeStyle = majorLine;
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 128) {
    for (let y = 0; y <= 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x + 6, y);
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x, y + 6);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Industrial satin metal with panel seams and rivets (for aircraft wings, skyscrapers, cars, locks).
 */
export function createPanelMetalTexture(seed = 21, baseHex = "#cbd5e1"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const rand = mulberry32(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const a = 0.03 + rand() * 0.06;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(15,23,42,${a})`;
    ctx.fillRect(0, y, 256, 2);
  }

  ctx.strokeStyle = "rgba(15, 23, 42, 0.24)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}
