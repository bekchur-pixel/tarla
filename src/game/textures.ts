import * as THREE from 'three';

export function createArenaFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Warm sandstone / sunlit cartoon turf base
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
  grad.addColorStop(0, '#fde68a');
  grad.addColorStop(0.35, '#fcd34d');
  grad.addColorStop(0.75, '#f59e0b');
  grad.addColorStop(1, '#d97706');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle cartoon stone tile rings
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.22)';
  ctx.lineWidth = 4;
  for (let r = 90; r <= 470; r += 76) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const segments = Math.max(8, Math.round(r / 22));
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2 + (r % 2) * 0.2;
      const rInner = r - 76;
      if (rInner >= 14) {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
        ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
        ctx.stroke();
      }
    }
  }

  // Painted comic bullseye / TikTok vs Streamer center crest
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fillStyle = '#fffbeb';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ef4444';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  // Playful comic star in center
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? 46 : 20;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Scattered playful speckles
  for (let i = 0; i < 420; i++) {
    const a = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * 370;
    const x = cx + Math.cos(a) * dist;
    const y = cy + Math.sin(a) * dist;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(120,53,15,0.1)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + Math.random() * 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createComicPopupTexture(
  text: string,
  bgColor = '#ffffff',
  textColor = '#0f172a',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Comic speech bubble with thick cartoon outline
  const pad = 16;
  const w = canvas.width - pad * 2;
  const h = 112;
  const r = 28;

  ctx.fillStyle = '#0f172a';
  roundRect(ctx, pad + 6, pad + 8, w, h, r);
  ctx.fill();

  ctx.fillStyle = bgColor;
  roundRect(ctx, pad, pad, w, h, r);
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.font = '800 42px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, canvas.width / 2, pad + h / 2 + 2, w - 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createNameplateTexture(
  username: string,
  isBoss = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 84;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const label = username.startsWith('@') ? username : `@${username}`;
  ctx.fillStyle = isBoss ? 'rgba(153, 27, 27, 0.92)' : 'rgba(15, 23, 42, 0.85)';
  roundRect(ctx, 18, 12, canvas.width - 36, 58, 18);
  ctx.fill();

  ctx.lineWidth = isBoss ? 5 : 3;
  ctx.strokeStyle = isBoss ? '#facc15' : 'rgba(255,255,255,0.4)';
  ctx.stroke();

  ctx.font = isBoss
    ? '800 28px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif'
    : '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isBoss ? '#fef08a' : '#f8fafc';
  ctx.fillText(label.slice(0, 22), canvas.width / 2, 42, canvas.width - 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
