import * as THREE from 'three';
import type { BacksplashStyle, FloorStyle, WallStyle } from '../types/furniture';

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function applyTint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tintHex?: string,
  alpha = 0.42
): void {
  if (!tintHex) return;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function createFloorTexture(
  style: FloorStyle,
  tintHex?: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (style === 'oak_parquet' || style === 'walnut_parquet' || style === 'rustic_pine') {
    const isWalnut = style === 'walnut_parquet';
    const isPine = style === 'rustic_pine';
    ctx.fillStyle = isWalnut ? '#5E412D' : isPine ? '#B99264' : '#9C7852';
    ctx.fillRect(0, 0, 512, 512);

    const plankH = isPine ? 85 : 64;
    const plankW = 256;
    const tones = isWalnut
      ? ['#654732', '#593D2A', '#6F503A', '#4E3524', '#60432F']
      : isPine
        ? ['#C29A6B', '#B58D5E', '#CCA576', '#AA8356', '#BD9464']
        : ['#A37F58', '#96724C', '#AD8961', '#8D6945', '#9F7A54'];

    const rows = Math.ceil(512 / plankH);
    for (let row = 0; row < rows; row++) {
      const offset = (row % 2) * (plankW / 2);
      for (let col = -1; col < 3; col++) {
        const x = col * plankW + offset;
        const y = row * plankH;
        ctx.fillStyle = tones[(row * 3 + col + 4) % tones.length];
        ctx.fillRect(x, y, plankW - 2, plankH - 2);
        ctx.strokeStyle = isWalnut
          ? 'rgba(20, 12, 6, 0.24)'
          : 'rgba(40, 25, 12, 0.15)';
        ctx.lineWidth = 1.2;
        for (let g = 8; g < plankH; g += 9) {
          ctx.beginPath();
          ctx.moveTo(x + 4, y + g);
          ctx.lineTo(x + plankW - 6, y + g + ((row + col) % 2 === 0 ? 2 : -2));
          ctx.stroke();
        }
        if (isPine && (row + col) % 2 === 0) {
          ctx.fillStyle = 'rgba(72, 46, 22, 0.22)';
          ctx.beginPath();
          ctx.ellipse(x + 90, y + plankH * 0.5, 9, 5, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    applyTint(ctx, 512, 512, tintHex, 0.36);
    return finalizeTexture(canvas, 4, 4);
  }

  if (style === 'herringbone_wood') {
    ctx.fillStyle = '#9D7B54';
    ctx.fillRect(0, 0, 512, 512);
    const step = 64;
    const tones = ['#A9865E', '#97744E', '#B49168', '#8D6A46'];
    let idx = 0;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const horiz = ((x / step + y / step) % 2) === 0;
        ctx.fillStyle = tones[idx++ % tones.length];
        ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
        ctx.strokeStyle = 'rgba(35, 22, 10, 0.16)';
        ctx.lineWidth = 1;
        for (let k = 8; k < step; k += 10) {
          ctx.beginPath();
          if (horiz) {
            ctx.moveTo(x + 2, y + k);
            ctx.lineTo(x + step - 2, y + k);
          } else {
            ctx.moveTo(x + k, y + 2);
            ctx.lineTo(x + k, y + step - 2);
          }
          ctx.stroke();
        }
      }
    }
    applyTint(ctx, 512, 512, tintHex, 0.38);
    return finalizeTexture(canvas, 5, 5);
  }

  if (style === 'light_marble' || style === 'dark_marble') {
    const isDark = style === 'dark_marble';
    ctx.fillStyle = isDark ? '#1F2022' : '#E3DFD7';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = isDark
      ? 'rgba(218, 198, 162, 0.24)'
      : 'rgba(130, 122, 110, 0.24)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 82 + 10);
      ctx.bezierCurveTo(
        160,
        i * 74 + 45,
        340,
        i * 92 - 18,
        512,
        i * 80 + 28
      );
      ctx.stroke();
    }
    ctx.strokeStyle = isDark
      ? 'rgba(255, 255, 255, 0.08)'
      : 'rgba(110, 104, 96, 0.28)';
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
    applyTint(ctx, 512, 512, tintHex, 0.35);
    return finalizeTexture(canvas, 4, 4);
  }

  if (style === 'ceramic_beige') {
    ctx.fillStyle = '#D5CBB8';
    ctx.fillRect(0, 0, 512, 512);
    const tile = 128;
    const shades = ['#D9CFBC', '#CFC5B1', '#DDD4C2', '#D3C9B5'];
    let i = 0;
    for (let y = 0; y < 512; y += tile) {
      for (let x = 0; x < 512; x += tile) {
        ctx.fillStyle = shades[i++ % shades.length];
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    ctx.strokeStyle = '#9C9282';
    ctx.lineWidth = 3;
    for (let k = 0; k <= 512; k += tile) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, k);
      ctx.lineTo(512, k);
      ctx.stroke();
    }
    applyTint(ctx, 512, 512, tintHex, 0.42);
    return finalizeTexture(canvas, 4, 4);
  }

  if (style === 'concrete') {
    ctx.fillStyle = '#55534F';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 16) {
      for (let x = 0; x < 512; x += 16) {
        const tone = 76 + ((x * 13 + y * 29) % 18);
        ctx.fillStyle = `rgb(${tone}, ${tone - 1}, ${tone - 3})`;
        ctx.fillRect(x, y, 16, 16);
      }
    }
    ctx.strokeStyle = 'rgba(28, 27, 25, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 512, 512);
    applyTint(ctx, 512, 512, tintHex, 0.48);
    return finalizeTexture(canvas, 5, 5);
  }

  // dark_tile default
  ctx.fillStyle = '#181715';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#292622';
  ctx.lineWidth = 3;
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
  applyTint(ctx, 512, 512, tintHex, 0.45);
  return finalizeTexture(canvas, 5, 5);
}

export function createWallTexture(
  style: WallStyle,
  baseHex: string,
  repeatX = 3,
  repeatY = 2
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex || '#EDEAE3';
  ctx.fillRect(0, 0, 512, 512);

  if (style === 'matte_paint') {
    // Subtle plaster grain
    for (let y = 0; y < 512; y += 16) {
      for (let x = 0; x < 512; x += 16) {
        if ((x + y) % 32 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.025)';
          ctx.fillRect(x, y, 16, 16);
        }
      }
    }
    return finalizeTexture(canvas, repeatX, repeatY);
  }

  if (style === 'subway_tile') {
    const rowH = 64;
    const brickW = 128;
    for (let row = 0; row < 512 / rowH; row++) {
      const off = (row % 2) * (brickW / 2);
      for (let col = -1; col < 5; col++) {
        const x = col * brickW + off;
        const y = row * rowH;
        ctx.fillStyle =
          (row + col) % 2 === 0
            ? 'rgba(255,255,255,0.08)'
            : 'rgba(0,0,0,0.04)';
        ctx.fillRect(x + 2, y + 2, brickW - 4, rowH - 4);
        ctx.strokeStyle = 'rgba(40, 38, 35, 0.25)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, brickW, rowH);
      }
    }
    return finalizeTexture(canvas, repeatX, repeatY);
  }

  if (style === 'ceramic_tile') {
    const tile = 128;
    for (let y = 0; y < 512; y += tile) {
      for (let x = 0; x < 512; x += tile) {
        ctx.fillStyle =
          ((x + y) / tile) % 2 === 0
            ? 'rgba(255,255,255,0.06)'
            : 'rgba(0,0,0,0.04)';
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    ctx.strokeStyle = 'rgba(40, 38, 35, 0.28)';
    ctx.lineWidth = 3;
    for (let k = 0; k <= 512; k += tile) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, k);
      ctx.lineTo(512, k);
      ctx.stroke();
    }
    return finalizeTexture(canvas, repeatX, repeatY);
  }

  if (style === 'white_marble') {
    ctx.fillStyle = '#ECE9E2';
    ctx.fillRect(0, 0, 512, 512);
    applyTint(ctx, 512, 512, baseHex, 0.22);
    ctx.strokeStyle = 'rgba(110, 102, 92, 0.28)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 92 + 12);
      ctx.bezierCurveTo(170, i * 80 + 50, 350, i * 96 - 20, 512, i * 88 + 30);
      ctx.stroke();
    }
    return finalizeTexture(canvas, repeatX, repeatY);
  }

  if (style === 'wood_slat') {
    ctx.fillStyle = '#2A221B';
    ctx.fillRect(0, 0, 512, 512);
    const slatW = 32;
    for (let x = 0; x < 512; x += slatW) {
      ctx.fillStyle = (x / slatW) % 2 === 0 ? '#A47B52' : '#966E46';
      ctx.fillRect(x + 4, 0, slatW - 8, 512);
      ctx.strokeStyle = 'rgba(35, 20, 8, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + slatW * 0.4, 0);
      ctx.lineTo(x + slatW * 0.45, 512);
      ctx.stroke();
    }
    applyTint(ctx, 512, 512, baseHex, 0.24);
    return finalizeTexture(canvas, repeatX, 1);
  }

  if (style === 'travertine_stone') {
    ctx.fillStyle = '#D6CBB8';
    ctx.fillRect(0, 0, 512, 512);
    applyTint(ctx, 512, 512, baseHex, 0.25);
    const rowH = 85;
    const blockW = 170;
    for (let r = 0; r < 6; r++) {
      const off = (r % 2) * (blockW / 2);
      for (let c = -1; c < 4; c++) {
        const x = c * blockW + off;
        const y = r * rowH;
        ctx.fillStyle =
          (r + c) % 2 === 0
            ? 'rgba(255,255,255,0.08)'
            : 'rgba(60, 48, 36, 0.08)';
        ctx.fillRect(x + 2, y + 2, blockW - 4, rowH - 4);
        ctx.strokeStyle = 'rgba(72, 60, 46, 0.24)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, blockW, rowH);
      }
    }
    return finalizeTexture(canvas, repeatX, repeatY);
  }

  // micro_concrete
  ctx.fillStyle = baseHex || '#7D7A74';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 16) {
    for (let x = 0; x < 512; x += 16) {
      const d = ((x * 17 + y * 31) % 20) - 10;
      ctx.fillStyle =
        d >= 0 ? `rgba(255,255,255,${d * 0.008})` : `rgba(0,0,0,${-d * 0.008})`;
      ctx.fillRect(x, y, 16, 16);
    }
  }
  return finalizeTexture(canvas, repeatX, repeatY);
}

export function createBacksplashTexture(
  style: BacksplashStyle,
  countertopHex: string
): THREE.CanvasTexture {
  if (style === 'white_marble') {
    return createWallTexture('white_marble', '#ECE9E2', 3, 1);
  }
  if (style === 'subway_tile') {
    return createWallTexture('subway_tile', '#ECE9E2', 4, 1);
  }
  if (style === 'oak') {
    return createWoodGrainTexture('#A67B4C');
  }
  if (style === 'anthracite') {
    return createWallTexture('matte_paint', '#2E2B27', 2, 1);
  }
  return createWallTexture('matte_paint', countertopHex, 2, 1);
}

export function createWoodGrainTexture(baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(25, 16, 8, 0.14)';
  ctx.lineWidth = 1.5;
  for (let x = 4; x < 256; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 3, 85, x - 3, 170, x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWindowSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#5FA8E8');
  grad.addColorStop(0.65, '#9BD0FA');
  grad.addColorStop(1, '#DDF0FF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  const clouds: Array<[number, number, number]> = [
    [64, 88, 28],
    [92, 82, 34],
    [124, 90, 24],
    [176, 134, 24],
    [202, 128, 30],
    [224, 136, 20],
  ];
  for (const [cx, cy, r] of clouds) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDimensionLabelTexture(
  text: string,
  highlighted = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = highlighted ? '#D4A359' : 'rgba(18, 17, 15, 0.88)';
  ctx.strokeStyle = highlighted ? '#FFF2D6' : '#D4A359';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 48, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = highlighted ? '#0C0C0B' : '#F3F1EC';
  ctx.font = 'bold 26px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
