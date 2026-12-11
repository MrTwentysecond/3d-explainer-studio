import * as THREE from "three";

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Woven carbon-fiber procedural texture for cylindrical submersible hull */
export function createCarbonFiberTexture(seed = 7): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const rand = mulberry32(seed);

  ctx.fillStyle = "#26303d";
  ctx.fillRect(0, 0, 256, 256);

  const cell = 16;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const even = ((x / cell + y / cell) & 1) === 0;
      const grad = even
        ? ctx.createLinearGradient(x, y, x + cell, y)
        : ctx.createLinearGradient(x, y, x, y + cell);
      grad.addColorStop(0, "#1f2733");
      grad.addColorStop(0.5, even ? "#3f4d61" : "#344152");
      grad.addColorStop(1, "#1c242e");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cell - 1, cell - 1);
    }
  }

  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)";
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.needsUpdate = true;
  return tex;
}

/** Machined brushed titanium texture with bright satin silver sheen */
export function createTitaniumTexture(seed = 29): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const rand = mulberry32(seed);

  ctx.fillStyle = "#c4d1df";
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const v = 175 + Math.floor(rand() * 42);
    ctx.fillStyle = `rgb(${v},${v + 6},${v + 14})`;
    ctx.fillRect(0, y, 256, 1);
  }

  // Machined weld band + subtle rivets
  ctx.strokeStyle = "rgba(60,78,98,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial glow texture (eliminates harsh flat-circle / donut edges) */
export function createRadialGlowTexture(
  innerHex = "#fff4d2",
  midHex = "#ff4518",
  outerRgba = "rgba(255,30,0,0)"
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.28, midHex);
  grad.addColorStop(0.65, "rgba(239, 55, 22, 0.28)");
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Deep-ocean abyssal basalt & silt sediment texture */
export function createSeabedTexture(seed = 91): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const rand = mulberry32(seed);

  ctx.fillStyle = "#0c2233";
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? "rgba(48,118,152,0.14)" : "rgba(2,10,18,0.18)";
    ctx.fillRect(0, y, 256, 4);
  }

  for (let i = 0; i < 3800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 0.6 + rand() * 2.5;
    ctx.fillStyle = rand() > 0.5 ? "rgba(85,155,190,0.09)" : "rgba(0,0,0,0.14)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.needsUpdate = true;
  return tex;
}

/** Crisp procedural ATM card texture for the 380 ATM (12 SUVs on 1 ATM card) scale diorama */
export function createAtmCardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0, "#10346b");
  grad.addColorStop(0.55, "#1f61ab");
  grad.addColorStop(1, "#0d2547");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(430, 160, 60 + i * 28, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Gold EMV chip
  ctx.fillStyle = "#f0c14b";
  ctx.fillRect(54, 112, 74, 54);
  ctx.strokeStyle = "#8a6619";
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 112, 74, 54);
  ctx.beginPath();
  ctx.moveTo(54, 139);
  ctx.lineTo(128, 139);
  ctx.moveTo(91, 112);
  ctx.lineTo(91, 166);
  ctx.stroke();

  ctx.fillStyle = "#f1f5f9";
  ctx.font = "bold 24px monospace";
  ctx.fillText("4532  8810  3800  ATM", 54, 224);
  ctx.fillStyle = "#7dd3fc";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("380 ATM  |  ~18 TON LOAD", 54, 272);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText("DEBIT", 390, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
