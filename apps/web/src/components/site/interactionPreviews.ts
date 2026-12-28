// Pure deterministic Canvas 2D preview renderer for all 47 Zer0th interaction motifs.
// Styled in Code Motion's Broadcast Control Deck palette.

const P = {
  bg: '#0d1015',
  deck: '#11151b',
  panel: '#161b23',
  border: '#252d3a',
  borderStrong: '#364152',
  ink: '#f2efe9',
  inkSecondary: '#a8b3c2',
  signal: '#ff4d2e',
  lime: '#b8ff3b',
  amber: '#ffb020',
  cyan: '#38bdf8',
  violet: '#a78bfa',
};

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOutCubic = (x: number) => {
  const c = clamp(x);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};
const easeOutBack = (x: number) => {
  const c = clamp(x);
  const s = 1.70158;
  return 1 + (s + 1) * Math.pow(c - 1, 3) + s * Math.pow(c - 1, 2);
};

function seededUnit(seed: number, index: number): number {
  let h = (seed ^ Math.imul((index | 0) + 1, 2654435761)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 3266489917) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawPointer(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1, color = P.ink) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 14);
  ctx.lineTo(3.8, 10.6);
  ctx.lineTo(6.8, 16);
  ctx.lineTo(9, 14.8);
  ctx.lineTo(6, 9.5);
  ctx.lineTo(10.5, 9.5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = P.bg;
  ctx.stroke();
  ctx.restore();
}

function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rot: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  const inner = r * 0.28;
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : inner;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawFlipPair(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  left: string,
  right: string,
  t: number
) {
  const digits = [
    { val: left, x: cx - 35, phase: t },
    { val: right, x: cx + 35, phase: t + 0.24 },
  ];
  for (const d of digits) {
    const w = 54;
    const h = 64;
    const cycle = (d.phase * 0.75) % 1;
    const flip = easeInOutCubic(clamp(cycle / 0.45));
    const fold = Math.cos(flip * Math.PI);

    ctx.save();
    rrect(ctx, d.x - w / 2, cy - h / 2, w, h, 6);
    ctx.fillStyle = P.panel;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = P.borderStrong;
    ctx.stroke();

    ctx.font = '700 32px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = P.ink;
    ctx.fillText(d.val, d.x, cy + 1);

    ctx.save();
    ctx.translate(d.x, cy);
    ctx.scale(1, Math.max(0.08, Math.abs(fold)));
    rrect(ctx, -w / 2 + 2, fold >= 0 ? -h / 2 + 2 : 0, w - 4, h / 2 - 2, 4);
    ctx.fillStyle = fold >= 0 ? 'rgba(22, 27, 35, 0.75)' : 'rgba(56, 189, 248, 0.16)';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(d.x - w / 2, cy);
    ctx.lineTo(d.x + w / 2, cy);
    ctx.strokeStyle = P.bg;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawInteractionPreview(
  ctx: CanvasRenderingContext2D,
  previewId: string,
  w: number,
  h: number,
  t: number,
  hovered = false
) {
  const cx = w / 2;
  const cy = h / 2;
  const speed = hovered ? 1.45 : 1;
  const tt = t * speed;

  ctx.save();
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle calibration grid inside preview frame
  ctx.strokeStyle = hovered ? 'rgba(56, 189, 248, 0.08)' : 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  const step = 24;
  ctx.beginPath();
  for (let gx = step; gx < w; gx += step) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
  }
  for (let gy = step; gy < h; gy += step) {
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
  }
  ctx.stroke();

  switch (previewId) {
    // -----------------------------------------------------------------------
    // 1. BUTTON ANIMATIONS
    // -----------------------------------------------------------------------
    case 'galaxy': {
      const cycle = (tt * 0.75) % 1;
      const active = easeInOutCubic(Math.sin(cycle * Math.PI));
      const bw = 156;
      const bh = 42;
      rrect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, bh / 2);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = active > 0.35 ? P.signal : P.borderStrong;
      ctx.stroke();

      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.arc(cx - bw / 2 + 22, cy, lerp(14, bw * 0.72, active), 0, Math.PI * 2);
      ctx.fillStyle = P.signal;
      ctx.fill();
      ctx.restore();

      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = active > 0.5 ? P.bg : P.ink;
      ctx.fillText('LEARN MORE', cx + lerp(10, -8, active), cy + 1);

      const ax = cx - bw / 2 + lerp(22, bw - 22, active);
      ctx.beginPath();
      ctx.moveTo(ax - 5, cy);
      ctx.lineTo(ax + 5, cy);
      ctx.moveTo(ax + 1, cy - 4);
      ctx.lineTo(ax + 5, cy);
      ctx.lineTo(ax + 1, cy + 4);
      ctx.strokeStyle = P.bg;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      break;
    }

    case 'interior': {
      const cycle = (tt * 0.6) % 1;
      const hit = cycle > 0.32;
      const pop = hit ? easeOutBack(clamp((cycle - 0.32) / 0.28)) : 0;
      const bw = 136;
      const bh = 42;
      rrect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 8);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = hit ? P.signal : P.borderStrong;
      ctx.stroke();

      if (hit) {
        const burstT = clamp((cycle - 0.32) / 0.48);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + 0.2;
          const dist = lerp(6, 30, easeOutCubic(burstT));
          ctx.globalAlpha = 1 - burstT;
          ctx.fillStyle = i % 2 === 0 ? P.signal : P.amber;
          ctx.beginPath();
          ctx.arc(cx - 28 + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, lerp(3.2, 0.8, burstT), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      const hs = 1 + 0.28 * Math.sin(pop * Math.PI);
      ctx.save();
      ctx.translate(cx - 28, cy + 1);
      ctx.scale(hs, hs);
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-10, -2, -10, -10, -4, -10);
      ctx.bezierCurveTo(-1, -10, 0, -7, 0, -5);
      ctx.bezierCurveTo(0, -7, 1, -10, 4, -10);
      ctx.bezierCurveTo(10, -10, 10, -2, 0, 6);
      ctx.closePath();
      ctx.fillStyle = hit ? P.signal : 'transparent';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = hit ? P.signal : P.inkSecondary;
      ctx.stroke();
      ctx.restore();

      ctx.font = '700 15px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = hit ? P.ink : P.inkSecondary;
      ctx.fillText(hit ? '129' : '128', cx - 4, cy + 1);
      break;
    }

    case 'smoothui': {
      const cycle = (tt * 0.52) % 1;
      const prog = cycle < 0.72 ? easeInOutCubic(cycle / 0.72) : 1;
      const done = cycle >= 0.72;
      const r = 30;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = P.border;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = done ? P.lime : P.cyan;
      ctx.stroke();

      ctx.font = '700 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = done ? P.lime : P.ink;
      ctx.fillText(done ? 'READY' : `${Math.round(prog * 100)}%`, cx, cy + 1);
      break;
    }

    case 'awesome': {
      const cycle = (tt * 0.85) % 1;
      const down = cycle > 0.35 && cycle < 0.7 ? Math.sin(((cycle - 0.35) / 0.35) * Math.PI) : 0;
      const depth = 6;
      const yOff = down * depth;
      const bw = 138;
      const bh = 40;
      rrect(ctx, cx - bw / 2, cy - bh / 2 + depth, bw, bh, 6);
      ctx.fillStyle = '#8a2110';
      ctx.fill();

      rrect(ctx, cx - bw / 2, cy - bh / 2 + yOff, bw, bh, 6);
      ctx.fillStyle = P.signal;
      ctx.fill();

      ctx.font = '700 12.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.bg;
      ctx.fillText('PRESS ME', cx, cy + yOff + 1);
      break;
    }

    case 'rewards': {
      const cycle = (tt * 0.65) % 1;
      const burst = cycle > 0.25 ? clamp((cycle - 0.25) / 0.75) : 0;
      const colors = [P.signal, P.lime, P.cyan, P.amber, P.violet];
      if (burst > 0) {
        for (let i = 0; i < 14; i++) {
          const ang = lerp(-Math.PI * 0.9, -Math.PI * 0.1, seededUnit(42, i));
          const spd = lerp(40, 86, seededUnit(99, i));
          const px = cx + Math.cos(ang) * spd * burst;
          const py = cy + 8 + Math.sin(ang) * spd * burst + 34 * burst * burst;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(burst * 5 + i);
          ctx.globalAlpha = 1 - burst * 0.9;
          ctx.fillStyle = colors[i % colors.length];
          ctx.fillRect(-3, -2, 6, 4);
          ctx.restore();
        }
      }
      const squeeze = cycle > 0.22 && cycle < 0.36 ? 0.94 : 1;
      ctx.save();
      ctx.translate(cx, cy + 10);
      ctx.scale(squeeze, squeeze);
      rrect(ctx, -64, -18, 128, 36, 6);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = P.amber;
      ctx.stroke();
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.ink;
      ctx.fillText('CONFETTI', 0, 1);
      ctx.restore();
      break;
    }

    case 'magnetic': {
      const px = Math.cos(tt * 2.1) * 42;
      const py = Math.sin(tt * 3.0) * 16;
      const bx = px * 0.26;
      const by = py * 0.32;
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = P.borderStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + px, cy + py);
      ctx.stroke();
      ctx.setLineDash([]);

      rrect(ctx, cx + bx - 62, cy + by - 19, 124, 38, 19);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = P.cyan;
      ctx.stroke();

      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.ink;
      ctx.fillText('MAGNETIC', cx + bx * 1.25, cy + by * 1.25 + 1);
      drawPointer(ctx, cx + px, cy + py, 0.9, P.cyan);
      break;
    }

    case 'hover': {
      const cycle = (tt * 0.9) % 1;
      const env = Math.exp(-cycle * 4.5) * Math.sin(cycle * Math.PI * 6);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(env * 0.14);
      rrect(ctx, -64, -19, 128, 38, 4);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = P.lime;
      ctx.stroke();
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.lime;
      ctx.fillText('HOVER.CSS', 0, 1);
      ctx.restore();
      break;
    }

    case 'handbook': {
      const cycle = (tt * 0.45) % 1;
      const state = cycle <= 0.2 ? 'idle' : cycle < 0.65 ? 'loading' : 'done';
      const accent = state === 'done' ? P.lime : state === 'loading' ? P.cyan : P.borderStrong;
      rrect(ctx, cx - 74, cy - 20, 148, 40, 6);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = accent;
      ctx.stroke();

      if (state === 'loading') {
        const a0 = tt * 7;
        ctx.beginPath();
        ctx.arc(cx - 34, cy, 7, a0, a0 + Math.PI * 1.4);
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = P.cyan;
        ctx.stroke();
      } else if (state === 'done') {
        ctx.beginPath();
        ctx.moveTo(cx - 40, cy);
        ctx.lineTo(cx - 35, cy + 5);
        ctx.lineTo(cx - 27, cy - 5);
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = P.lime;
        ctx.stroke();
      }

      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = state === 'done' ? P.lime : P.ink;
      const label = state === 'idle' ? 'SUBMIT' : state === 'loading' ? 'LOADING' : 'CHECKED';
      ctx.fillText(label, state === 'idle' ? cx : cx + 10, cy + 1);
      break;
    }

    // -----------------------------------------------------------------------
    // 2. NUMBER ANIMATIONS
    // -----------------------------------------------------------------------
    case 'number-flow':
    case 'native': {
      const str = previewId === 'native' ? '1.42e4' : '$39.00';
      const size = previewId === 'native' ? 28 : 34;
      const stepX = size * 0.64;
      const startX = cx - (str.length * stepX) / 2 + stepX / 2;
      const cycle = (tt * 0.55) % 1;
      const roll = easeOutCubic(clamp(cycle / 0.55));
      ctx.font = `700 ${size}px "IBM Plex Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        const x = startX + i * stepX;
        if (/\d/.test(ch)) {
          const target = parseInt(ch, 10);
          const prev = (target + 7) % 10;
          const dy = lerp(-size * 0.72, 0, roll);
          ctx.save();
          ctx.beginPath();
          ctx.rect(x - stepX * 0.52, cy - size * 0.58, stepX * 1.04, size * 1.16);
          ctx.clip();
          ctx.fillStyle = previewId === 'native' ? P.cyan : P.ink;
          ctx.fillText(String(target), x, cy + dy);
          if (roll < 0.99) {
            ctx.globalAlpha = 1 - roll;
            ctx.fillText(String(prev), x, cy + dy + size * 0.72);
          }
          ctx.restore();
        } else {
          ctx.fillStyle = P.lime;
          ctx.fillText(ch, x, cy);
        }
      }
      break;
    }

    case 'countup':
    case 'react-countup':
    case 'use-count-up': {
      const cycle = (tt * 0.48) % 1;
      const p = easeOutCubic(clamp(cycle / 0.78));
      const [fromV, toV, suf, col] =
        previewId === 'countup'
          ? [0, 14800, ' views', P.lime]
          : previewId === 'react-countup'
            ? [1200, 9640, '', P.cyan]
            : [0, 100, '%', P.amber];
      const val = Math.round(lerp(fromV, toV, p));
      ctx.font = '700 30px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = col;
      ctx.fillText(`${val.toLocaleString('en-US')}${suf}`, cx, cy);
      break;
    }

    case 'react-flip-numbers':
      drawFlipPair(ctx, cx, cy, '0', '7', tt);
      break;
    case 'pqina':
      drawFlipPair(ctx, cx, cy, '1', '8', tt + 0.15);
      break;
    case 'flipclock':
      drawFlipPair(ctx, cx, cy, '2', '4', tt + 0.35);
      break;

    // -----------------------------------------------------------------------
    // 3. TEXT EFFECTS
    // -----------------------------------------------------------------------
    case 'fancy': {
      const list = ['DETERMINISTIC', 'MOTION', '60 FPS'];
      const dur = 1.5;
      const idx = Math.floor(tt / dur) % list.length;
      const nextIdx = (idx + 1) % list.length;
      const local = (tt % dur) / dur;
      const slide = local > 0.7 ? easeInOutCubic((local - 0.7) / 0.3) : 0;

      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - 125, cy - 22, 250, 44);
      ctx.clip();
      ctx.font = '700 24px "Oswald", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.signal;
      ctx.globalAlpha = 1 - slide;
      ctx.fillText(list[idx], cx, cy - slide * 28);
      if (slide > 0.01) {
        ctx.globalAlpha = slide;
        ctx.fillStyle = P.cyan;
        ctx.fillText(list[nextIdx], cx, cy + (1 - slide) * 28);
      }
      ctx.restore();
      break;
    }

    case 'basement': {
      const colors = [P.signal, P.amber, P.cyan, P.ink];
      ctx.font = '700 34px "Oswald", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < colors.length; i++) {
        const wave = Math.sin(tt * 3 - i * 0.5) * 2.5;
        const off = (colors.length - 1 - i) * 3;
        ctx.fillStyle = colors[i];
        ctx.fillText('ZER0TH', cx + off, cy + off + wave);
      }
      break;
    }

    case 'rough': {
      const p = easeOutCubic(((tt * 0.55) % 1) / 0.7);
      const bw = 168;
      const bh = 52;
      ctx.strokeStyle = P.amber;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const ratio = i / 12;
        if (ratio > p) break;
        const lx = cx - bw / 2 + ratio * bw;
        const ly = cy - bh / 2 + Math.sin(i * 4.7) * 2.4;
        if (i === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
      }
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        if (i / 10 > p) break;
        const x0 = cx - bw / 2 + i * (bw / 10);
        ctx.moveTo(x0, cy + bh / 2);
        ctx.lineTo(x0 + 18, cy - bh / 2);
      }
      ctx.strokeStyle = 'rgba(255, 176, 32, 0.28)';
      ctx.stroke();

      ctx.font = '700 21px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.ink;
      ctx.fillText('ROUGH.JS', cx, cy + 1);
      break;
    }

    case 'figlet': {
      const words = ['CODE', '60FPS', 'MP4'];
      const word = words[Math.floor(tt * 0.8) % words.length];
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.lime;
      ctx.fillText(`+${'-'.repeat(word.length + 6)}+`, cx, cy - 18);
      ctx.fillStyle = P.ink;
      ctx.fillText(`|  ${word}  |`, cx, cy);
      ctx.fillStyle = P.cyan;
      ctx.fillText(`+${'-'.repeat(word.length + 6)}+`, cx, cy + 18);
      break;
    }

    case 'opentype': {
      const p = (tt * 0.55) % 1;
      const drawLen = easeInOutCubic(Math.min(1, p * 1.4));
      const s = 30;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.65);
      ctx.lineTo(0, -s * 0.72);
      ctx.lineTo(s * 0.55, s * 0.65);
      ctx.moveTo(-s * 0.34, s * 0.12);
      ctx.lineTo(s * 0.34, s * 0.12);
      ctx.setLineDash([180 * drawLen, 200]);
      ctx.strokeStyle = P.cyan;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.setLineDash([]);

      const pts = [
        [-s * 0.55, s * 0.65],
        [0, -s * 0.72],
        [s * 0.55, s * 0.65],
        [-s * 0.34, s * 0.12],
        [s * 0.34, s * 0.12],
      ];
      ctx.fillStyle = P.signal;
      for (const pt of pts) ctx.fillRect(pt[0] - 2.5, pt[1] - 2.5, 5, 5);
      ctx.restore();
      break;
    }

    case 'troika': {
      const tilt = Math.sin(tt * 1.8) * 10;
      ctx.font = '700 30px "Oswald", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let d = 6; d >= 1; d--) {
        ctx.fillStyle = `rgba(56, 189, 248, ${0.15 + (6 - d) * 0.08})`;
        ctx.fillText('3D TEXT', cx + tilt * (d / 6) * 0.8, cy + d * 1.6);
      }
      ctx.fillStyle = P.ink;
      ctx.fillText('3D TEXT', cx, cy);
      break;
    }

    case 'paper': {
      const chars = 'PAPER.JS'.split('');
      const charStep = 16;
      const startX = cx - ((chars.length - 1) * charStep) / 2;
      ctx.font = '700 22px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < chars.length; i++) {
        ctx.fillStyle = i % 2 === 0 ? P.ink : P.violet;
        ctx.fillText(chars[i], startX + i * charStep, cy + Math.sin(tt * 4.5 + i * 0.65) * 9);
      }
      break;
    }

    case 'fontsource': {
      const wNorm = (Math.sin(tt * 2.4) + 1) * 0.5;
      const size = lerp(22, 30, wNorm);
      ctx.font = `${wNorm > 0.5 ? 700 : 400} ${Math.round(size)}px "IBM Plex Sans Thai", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.ink;
      ctx.fillText('Variable', cx, cy);
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = P.cyan;
      ctx.fillText(`wght ${Math.round(lerp(300, 800, wNorm))}`, cx, cy + 24);
      break;
    }

    // -----------------------------------------------------------------------
    // 4. ANIMATED ICONS
    // -----------------------------------------------------------------------
    case 'lucide':
    case 'lucide-loader': {
      const s1 = 28 * (0.55 + 0.16 * Math.sin(tt * 4));
      const s2 = 28 * (0.28 + 0.12 * Math.cos(tt * 4.5));
      drawSparkleStar(ctx, cx - 6, cy + 2, s1, tt * 0.4, previewId === 'lucide-loader' ? P.violet : P.amber);
      drawSparkleStar(ctx, cx + 16, cy - 12, s2, -tt * 0.9, P.cyan);
      break;
    }

    case 'itshover': {
      const lift = Math.sin(tt * 4) * 4;
      const size = 28;
      ctx.save();
      ctx.translate(cx, cy + lift);
      ctx.rotate(-Math.PI / 4);
      const flame = 8 + Math.sin(tt * 24) * 4;
      ctx.beginPath();
      ctx.moveTo(-size * 0.42, -4);
      ctx.lineTo(-size * 0.42 - flame, 0);
      ctx.lineTo(-size * 0.42, 4);
      ctx.closePath();
      ctx.fillStyle = P.signal;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(size * 0.55, 0);
      ctx.quadraticCurveTo(size * 0.1, -size * 0.34, -size * 0.42, -size * 0.2);
      ctx.lineTo(-size * 0.42, size * 0.2);
      ctx.quadraticCurveTo(size * 0.1, size * 0.34, size * 0.55, 0);
      ctx.closePath();
      ctx.fillStyle = P.ink;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(size * 0.05, 0, size * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = P.cyan;
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'animateicons': {
      const ring = Math.sin(tt * 9) * 0.26 * Math.max(0, Math.sin(tt * 2.2));
      const size = 28;
      ctx.save();
      ctx.translate(cx, cy - size * 0.2);
      ctx.rotate(ring);
      ctx.beginPath();
      ctx.moveTo(-size * 0.45, size * 0.4);
      ctx.quadraticCurveTo(-size * 0.35, -size * 0.38, 0, -size * 0.38);
      ctx.quadraticCurveTo(size * 0.35, -size * 0.38, size * 0.45, size * 0.4);
      ctx.closePath();
      ctx.strokeStyle = P.amber;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, size * 0.52, size * 0.11, 0, Math.PI * 2);
      ctx.fillStyle = P.signal;
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'heroicons': {
      const beat = 1 + 0.16 * Math.pow(Math.max(0, Math.sin(tt * 4.5)), 4);
      ctx.save();
      ctx.translate(cx, cy + 4);
      ctx.scale(1.55 * beat, 1.55 * beat);
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-14, -3, -14, -13, -6, -13);
      ctx.bezierCurveTo(-2, -13, 0, -9, 0, -6);
      ctx.bezierCurveTo(0, -9, 2, -13, 6, -13);
      ctx.bezierCurveTo(14, -13, 14, -3, 0, 8);
      ctx.closePath();
      ctx.fillStyle = P.signal;
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'moving': {
      const size = 28;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tt * 0.7);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = P.amber;
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * size * 0.48, Math.sin(a) * size * 0.48);
        ctx.lineTo(Math.cos(a) * size * 0.68, Math.sin(a) * size * 0.68);
        ctx.strokeStyle = P.amber;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'meteocons': {
      const size = 28;
      ctx.save();
      ctx.translate(cx, cy - 4);
      ctx.beginPath();
      ctx.arc(-size * 0.28, 0, size * 0.26, 0, Math.PI * 2);
      ctx.arc(0, -size * 0.14, size * 0.34, 0, Math.PI * 2);
      ctx.arc(size * 0.3, 0, size * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = P.inkSecondary;
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const fall = ((tt * 1.4 + i * 0.33) % 1) * 16;
        const rx = -size * 0.24 + i * size * 0.24;
        const ry = size * 0.3 + fall;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 3, ry + 7);
        ctx.strokeStyle = P.cyan;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'line-md': {
      const start = tt * 3.6;
      const sweep = Math.PI * (0.45 + 0.45 * (Math.sin(tt * 2.5) + 1));
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 15, start, start + sweep);
      ctx.strokeStyle = P.cyan;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    }

    case 'useanimations': {
      const size = 28;
      const pw = size * 2.2;
      const phase = (tt * 1.1) % 1;
      const pts: [number, number][] = [
        [-pw * 0.5, 0],
        [-pw * 0.25, 0],
        [-pw * 0.12, -size * 0.55],
        [pw * 0.05, size * 0.5],
        [pw * 0.2, -size * 0.22],
        [pw * 0.32, 0],
        [pw * 0.5, 0],
      ];
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(cx + pt[0], cy + pt[1]);
        else ctx.lineTo(cx + pt[0], cy + pt[1]);
      });
      ctx.strokeStyle = P.borderStrong;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      const segIdx = Math.min(pts.length - 2, Math.floor(phase * (pts.length - 1)));
      const segFrac = phase * (pts.length - 1) - segIdx;
      const dx = lerp(pts[segIdx][0], pts[segIdx + 1][0], segFrac);
      const dy = lerp(pts[segIdx][1], pts[segIdx + 1][1], segFrac);
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = P.lime;
      ctx.fill();
      break;
    }

    // -----------------------------------------------------------------------
    // 5. AI THINKING & MOTION
    // -----------------------------------------------------------------------
    case 'chat': {
      const p = (tt * 0.45) % 1;
      const bx = cx - 105;
      const by = cy - 48;
      rrect(ctx, bx + 72, by + 6, 130, 26, 7);
      ctx.fillStyle = P.signal;
      ctx.fill();
      ctx.font = '600 10.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.bg;
      ctx.fillText('Render 9:16 hook', bx + 82, by + 19);

      if (p > 0.25) {
        rrect(ctx, bx + 6, by + 42, 154, 44, 7);
        ctx.fillStyle = P.panel;
        ctx.fill();
        ctx.strokeStyle = P.borderStrong;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        const reveal = clamp((p - 0.25) / 0.5);
        ctx.fillStyle = P.cyan;
        ctx.fillRect(bx + 16, by + 54, lerp(8, 120, reveal), 5);
        ctx.fillStyle = P.inkSecondary;
        ctx.fillRect(bx + 16, by + 66, lerp(4, 92, clamp(reveal * 1.4 - 0.3)), 5);
      }
      break;
    }

    case 'markdown': {
      const p = (tt * 0.5) % 1;
      const chars = Math.floor(lerp(4, 34, clamp(p / 0.8)));
      const sliced = '# Code Motion\n`draw(ctx, W, H, t)`'.slice(0, chars).split('\n');
      const bx = cx - 105;
      const by = cy - 44;
      rrect(ctx, bx, by, 210, 88, 6);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = P.cyan;
      ctx.fillText(sliced[0] || '', bx + 12, by + 14);
      if (sliced[1] !== undefined) {
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.fillStyle = P.lime;
        ctx.fillText(sliced[1], bx + 12, by + 40);
      }
      if (Math.sin(tt * 9) > 0) {
        const activeLine = sliced[sliced.length - 1] || '';
        const caretX = bx + 12 + Math.min(180, activeLine.length * 7);
        ctx.fillStyle = P.signal;
        ctx.fillRect(caretX, sliced.length > 1 ? by + 39 : by + 13, 6, 14);
      }
      break;
    }

    case 'button': {
      const bw = 152;
      const bh = 40;
      const sweep = ((tt * 0.7) % 1) * (bw + 80) - 40;
      rrect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 6);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = P.violet;
      ctx.stroke();

      ctx.save();
      ctx.clip();
      const grad = ctx.createLinearGradient(cx - bw / 2 + sweep - 26, cy, cx - bw / 2 + sweep + 26, cy);
      grad.addColorStop(0, 'rgba(167, 139, 250, 0)');
      grad.addColorStop(0.5, 'rgba(167, 139, 250, 0.45)');
      grad.addColorStop(1, 'rgba(167, 139, 250, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
      ctx.restore();

      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.ink;
      ctx.fillText('AI GENERATE', cx, cy + 1);
      break;
    }

    case 'toggle': {
      const on = Math.floor(tt * 0.75) % 2 === 1;
      const prog = easeOutBack(clamp(((tt * 0.75) % 1) / 0.35));
      const pos = on ? prog : 1 - prog;
      const bw = 68;
      const bh = 34;
      rrect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, bh / 2);
      ctx.fillStyle = pos > 0.5 ? P.lime : P.borderStrong;
      ctx.fill();

      const kx = lerp(cx - bw / 2 + bh / 2, cx + bw / 2 - bh / 2, pos);
      ctx.beginPath();
      ctx.arc(kx, cy, bh * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = P.bg;
      ctx.fill();
      break;
    }

    case 'reorder': {
      const cycle = (tt * 0.55) % 1;
      const flip = cycle > 0.45 ? easeInOutCubic(clamp((cycle - 0.45) / 0.35)) : 0;
      const bx = cx - 96;
      const by = cy - 48;
      const rows = [
        { label: '01. HOOK', color: P.signal, from: 0, to: 1 },
        { label: '02. DEMO', color: P.cyan, from: 1, to: 0 },
        { label: '03. OFFER', color: P.lime, from: 2, to: 2 },
      ];
      for (const r of rows) {
        const slot = lerp(r.from, r.to, flip);
        const ry = by + 8 + slot * 30;
        rrect(ctx, bx + 8, ry, 176, 22, 4);
        ctx.fillStyle = P.panel;
        ctx.fill();
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.font = '600 10.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = P.ink;
        ctx.fillText(r.label, bx + 18, ry + 12);
      }
      break;
    }

    case 'orbit': {
      const r = 30;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = P.borderStrong;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = tt * 2.6 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, i === 0 ? 5 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = i === 0 ? P.signal : P.cyan;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fillStyle = P.amber;
      ctx.fill();
      break;
    }

    // -----------------------------------------------------------------------
    // 6. CURSOR EFFECTS
    // -----------------------------------------------------------------------
    case 'embers': {
      const px = cx + Math.cos(tt * 1.9) * (w * 0.24);
      const py = cy + Math.sin(tt * 2.7) * (h * 0.2);
      for (let i = 0; i < 12; i++) {
        const life = (tt * 1.4 + i / 12) % 1;
        const ox = (seededUnit(77, i) - 0.5) * 28;
        ctx.globalAlpha = 1 - life;
        ctx.beginPath();
        ctx.arc(px + ox, py + life * 30, lerp(3.4, 0.8, life), 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? P.signal : P.amber;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawPointer(ctx, px, py, 0.95, P.ink);
      break;
    }

    case 'burst': {
      const p = (tt * 0.9) % 1;
      const rad = easeOutCubic(p) * 34;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.globalAlpha = 1 - p;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rad * 0.45, cy + Math.sin(a) * rad * 0.45);
        ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        ctx.strokeStyle = i % 2 === 0 ? P.cyan : P.lime;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      drawPointer(ctx, cx, cy, 0.95, P.ink);
      break;
    }

    case 'magnet': {
      const px = cx + Math.cos(tt * 2.1) * (w * 0.25);
      const py = cy + Math.sin(tt * 2.1) * (h * 0.22);
      rrect(ctx, lerp(cx, px, 0.22) - 42, lerp(cy, py, 0.22) - 16, 84, 32, 6);
      ctx.strokeStyle = P.cyan;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      drawPointer(ctx, px, py, 0.95, P.ink);
      break;
    }

    case 'follower': {
      const tx = cx + Math.cos(tt * 2.0) * (w * 0.26);
      const ty = cy + Math.sin(tt * 2.6) * (h * 0.22);
      const rx = cx + Math.cos((tt - 0.14) * 2.0) * (w * 0.26);
      const ry = cy + Math.sin((tt - 0.14) * 2.6) * (h * 0.22);
      ctx.beginPath();
      ctx.arc(rx, ry, 16, 0, Math.PI * 2);
      ctx.strokeStyle = P.signal;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = P.ink;
      ctx.fill();
      break;
    }

    case 'dock': {
      const cycle = (tt * 0.65) % 1;
      const snap = easeInOutCubic(Math.sin(cycle * Math.PI));
      const px = lerp(cx - 48, cx, snap);
      const py = lerp(cy + 20, cy, snap);
      rrect(ctx, cx - 54, cy - 16, 108, 32, 6);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.strokeStyle = snap > 0.7 ? P.cyan : P.borderStrong;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, lerp(8, 17, snap), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.fill();
      break;
    }

    case 'selection': {
      const p = (tt * 1.1) % 1;
      for (let i = 0; i < 2; i++) {
        const rp = (p + i * 0.5) % 1;
        ctx.globalAlpha = 1 - rp;
        ctx.beginPath();
        ctx.arc(cx, cy - 4, lerp(6, 34, rp), 0, Math.PI * 2);
        ctx.strokeStyle = i === 0 ? P.lime : P.cyan;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      rrect(ctx, cx - 18, cy + 16, 36, 16, 3);
      ctx.fillStyle = P.panel;
      ctx.fill();
      ctx.font = '700 9px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.lime;
      ctx.fillText('LMB', cx, cy + 25);
      break;
    }

    case 'crosshair': {
      const px = cx + Math.cos(tt * 1.8) * (w * 0.22);
      const py = cy + Math.sin(tt * 2.5) * (h * 0.18);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(12, py);
      ctx.lineTo(w - 12, py);
      ctx.moveTo(px, 12);
      ctx.lineTo(px, h - 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.strokeStyle = P.signal;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case 'smear': {
      const cycle = (tt * 0.9) % 1;
      const jump = easeOutCubic(Math.min(1, cycle * 2.2));
      const tail = easeOutCubic(clamp((cycle - 0.08) * 2.4));
      const x0 = 46;
      const x1 = w - 54;
      const headX = lerp(x0, x1, jump);
      const tailX = lerp(x0, x1, tail);
      const topY = cy - 9;
      ctx.fillStyle = 'rgba(184, 255, 59, 0.32)';
      ctx.fillRect(Math.min(headX, tailX), topY, Math.abs(headX - tailX) + 9, 18);
      ctx.fillStyle = P.lime;
      ctx.fillRect(headX, topY, 9, 18);
      break;
    }

    default: {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.strokeStyle = P.cyan;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}
