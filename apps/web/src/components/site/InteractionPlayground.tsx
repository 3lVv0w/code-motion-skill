'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';

type PlaygroundMode = 'game' | 'pointer' | 'signal';

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  alive: boolean;
}

// 5-row bitmap spelling Z E R 0 T H (4 columns each + 1 gap = 29 cols)
const LETTER_GLYPHS: string[][] = [
  // Z
  ['1111', '0010', '0100', '1000', '1111'],
  // E
  ['1111', '1000', '1110', '1000', '1111'],
  // R
  ['1110', '1001', '1110', '1010', '1001'],
  // 0
  ['0110', '1001', '1001', '1001', '0110'],
  // T
  ['1111', '0110', '0110', '0110', '0110'],
  // H
  ['1001', '1001', '1111', '1001', '1001'],
];

const ROW_COLORS = ['#ff4d2e', '#ff7158', '#ffb020', '#38bdf8', '#b8ff3b'];

function buildBricks(boardW: number): Brick[] {
  const totalCols = LETTER_GLYPHS.length * 4 + (LETTER_GLYPHS.length - 1);
  const padX = 28;
  const gap = 3;
  const cellW = (boardW - padX * 2 - gap * (totalCols - 1)) / totalCols;
  const cellH = 10;
  const startY = 26;
  const bricks: Brick[] = [];

  LETTER_GLYPHS.forEach((glyph, gIdx) => {
    const colOffset = gIdx * 5;
    for (let r = 0; r < glyph.length; r++) {
      for (let c = 0; c < 4; c++) {
        if (glyph[r][c] === '1') {
          bricks.push({
            x: padX + (colOffset + c) * (cellW + gap),
            y: startY + r * (cellH + gap),
            w: cellW,
            h: cellH,
            color: ROW_COLORS[r % ROW_COLORS.length],
            alive: true,
          });
        }
      }
    }
  });
  return bricks;
}

const AI_STAGES = [
  { label: 'Thinking', code: '// parsing storyboard beats & timing.js' },
  { label: 'Synthesizing', code: 'MOTION_KIT.number.rollingDigits(ctx, W/2, H/2, "$39", t)' },
  { label: 'Rendering', code: 'bun run render demo --audio  // -14 LUFS' },
];

export function InteractionPlayground() {
  const [mode, setMode] = useState<PlaygroundMode>('game');

  // --- Game state ---
  const gameCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [gamePhase, setGamePhase] = useState<'ready' | 'playing' | 'won' | 'over'>('ready');
  const [gameStatus, setGameStatus] = useState('Press Space or click board to launch.');

  const gameStateRef = useRef({
    w: 480,
    h: 256,
    paddleW: 84,
    paddleH: 10,
    paddleX: 480 / 2 - 42,
    ballX: 480 / 2,
    ballY: 256 - 30,
    vx: 190,
    vy: -210,
    launched: false,
    lives: 3,
    score: 0,
    bricks: buildBricks(480),
    keys: { left: false, right: false },
    phase: 'ready' as 'ready' | 'playing' | 'won' | 'over',
  });

  const resetGame = useCallback((autoLaunch = false) => {
    const st = gameStateRef.current;
    st.paddleX = st.w / 2 - st.paddleW / 2;
    st.ballX = st.w / 2;
    st.ballY = st.h - 30;
    st.vx = 185;
    st.vy = -215;
    st.launched = autoLaunch;
    st.lives = 3;
    st.score = 0;
    st.bricks = buildBricks(st.w);
    st.phase = autoLaunch ? 'playing' : 'ready';
    setLives(3);
    setScore(0);
    setGamePhase(st.phase);
    setGameStatus(autoLaunch ? 'Ball launched. Clear all ZER0TH bricks!' : 'Ready to play.');
  }, []);

  const launchOrRestart = useCallback(() => {
    const st = gameStateRef.current;
    if (st.phase === 'won' || st.phase === 'over') {
      resetGame(true);
      return;
    }
    if (!st.launched) {
      st.launched = true;
      st.phase = 'playing';
      setGamePhase('playing');
      setGameStatus('Ball in play.');
    }
  }, [resetGame]);

  useEffect(() => {
    if (mode !== 'game') return;
    const canvas = gameCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = gameStateRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = st.w * dpr;
    canvas.height = st.h * dpr;

    let rafId = 0;
    let lastTs = performance.now();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        st.keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        st.keys.right = true;
      } else if (e.key === ' ' && document.activeElement?.closest('[data-brick-board]')) {
        e.preventDefault();
        launchOrRestart();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') st.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') st.keys.right = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const frame = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.035);
      lastTs = now;

      // Update paddle
      const speed = 330;
      if (st.keys.left) st.paddleX -= speed * dt;
      if (st.keys.right) st.paddleX += speed * dt;
      st.paddleX = Math.max(8, Math.min(st.w - st.paddleW - 8, st.paddleX));

      if (!st.launched) {
        st.ballX = st.paddleX + st.paddleW / 2;
        st.ballY = st.h - 28;
      } else if (st.phase === 'playing') {
        st.ballX += st.vx * dt;
        st.ballY += st.vy * dt;

        // Walls
        if (st.ballX < 7) {
          st.ballX = 7;
          st.vx = Math.abs(st.vx);
        } else if (st.ballX > st.w - 7) {
          st.ballX = st.w - 7;
          st.vx = -Math.abs(st.vx);
        }
        if (st.ballY < 7) {
          st.ballY = 7;
          st.vy = Math.abs(st.vy);
        }

        // Paddle bounce
        const py = st.h - 22;
        if (
          st.vy > 0 &&
          st.ballY + 5 >= py &&
          st.ballY - 5 <= py + st.paddleH &&
          st.ballX >= st.paddleX - 4 &&
          st.ballX <= st.paddleX + st.paddleW + 4
        ) {
          const hitNorm = (st.ballX - (st.paddleX + st.paddleW / 2)) / (st.paddleW / 2);
          const angle = hitNorm * (Math.PI / 3);
          const mag = Math.min(340, Math.hypot(st.vx, st.vy) * 1.015);
          st.vx = Math.sin(angle) * mag;
          st.vy = -Math.cos(angle) * mag;
          st.ballY = py - 6;
        }

        // Brick collisions
        for (const b of st.bricks) {
          if (!b.alive) continue;
          if (
            st.ballX + 5 > b.x &&
            st.ballX - 5 < b.x + b.w &&
            st.ballY + 5 > b.y &&
            st.ballY - 5 < b.y + b.h
          ) {
            b.alive = false;
            st.vy = -st.vy;
            st.score += 10;
            setScore(st.score);
            break;
          }
        }

        if (st.bricks.every((b) => !b.alive)) {
          st.phase = 'won';
          st.launched = false;
          setGamePhase('won');
          setGameStatus('Cleared! Press Start game to play again.');
        }

        // Bottom miss
        if (st.ballY > st.h + 8) {
          st.lives -= 1;
          setLives(st.lives);
          st.launched = false;
          if (st.lives <= 0) {
            st.phase = 'over';
            setGamePhase('over');
            setGameStatus('Game over. Press Start game to reset.');
          } else {
            st.phase = 'ready';
            setGamePhase('ready');
            setGameStatus(`${st.lives} ball${st.lives === 1 ? '' : 's'} remaining. Tap or press Space.`);
          }
        }
      }

      // Render
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#0d1015';
      ctx.fillRect(0, 0, st.w, st.h);

      // Subtle grid
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 24; gx < st.w; gx += 24) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, st.h);
      }
      for (let gy = 24; gy < st.h; gy += 24) {
        ctx.moveTo(0, gy);
        ctx.lineTo(st.w, gy);
      }
      ctx.stroke();

      // Bricks
      for (const b of st.bricks) {
        if (!b.alive) continue;
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);
      }

      // Paddle
      ctx.fillStyle = '#f2efe9';
      ctx.beginPath();
      ctx.roundRect(st.paddleX, st.h - 22, st.paddleW, st.paddleH, 4);
      ctx.fill();

      // Ball
      ctx.beginPath();
      ctx.arc(st.ballX, st.ballY, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = st.phase === 'won' ? '#b8ff3b' : '#38bdf8';
      ctx.fill();

      ctx.restore();
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [launchOrRestart, mode]);

  // --- Pointer trail state ---
  const pointerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{
    x: number;
    y: number;
    active: boolean;
    trail: Array<{ x: number; y: number }>;
    bursts: Array<{ x: number; y: number; born: number }>;
  }>({
    x: 240,
    y: 128,
    active: false,
    trail: [],
    bursts: [],
  });
  const [cursorCoords, setCursorCoords] = useState({ x: 240, y: 128 });

  useEffect(() => {
    if (mode !== 'pointer') return;
    const canvas = pointerCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 480;
    const h = 256;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    let rafId = 0;
    const render = (now: number) => {
      const t = now / 1000;
      const ptr = pointerRef.current;
      const tx = ptr.active ? ptr.x : w / 2 + Math.cos(t * 1.9) * 125;
      const ty = ptr.active ? ptr.y : h / 2 + Math.sin(t * 2.8) * 64;

      ptr.trail.unshift({ x: tx, y: ty });
      if (ptr.trail.length > 16) ptr.trail.pop();
      ptr.bursts = ptr.bursts.filter((b) => t - b.born < 0.65);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#0d1015';
      ctx.fillRect(0, 0, w, h);

      // Orbit nodes around center
      for (let i = 0; i < 7; i++) {
        const a = t * 0.9 + (i * Math.PI * 2) / 7;
        const ox = w / 2 + Math.cos(a) * 74;
        const oy = h / 2 + Math.sin(a) * 44;
        ctx.beginPath();
        ctx.arc(ox, oy, 3, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(255, 77, 46, 0.45)';
        ctx.fill();
      }

      // Bursts
      for (const b of ptr.bursts) {
        const p = (t - b.born) / 0.65;
        ctx.globalAlpha = 1 - p;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 8 + p * 42, 0, Math.PI * 2);
        ctx.strokeStyle = '#b8ff3b';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Trail dots
      for (let i = ptr.trail.length - 1; i >= 0; i--) {
        const pt = ptr.trail[i];
        const frac = 1 - i / ptr.trail.length;
        ctx.globalAlpha = frac * 0.85;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2 + frac * 4.5, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#ff4d2e';
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Cursor reticle
      ctx.beginPath();
      ctx.arc(tx, ty, 12, 0, Math.PI * 2);
      ctx.strokeStyle = '#f2efe9';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tx, ty, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ff4d2e';
      ctx.fill();

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode]);

  // --- AI signal state ---
  const [signalKey, setSignalKey] = useState(0);
  const [signalStep, setSignalStep] = useState(0);

  useEffect(() => {
    if (mode !== 'signal') return;
    setSignalStep(0);
    const t1 = window.setTimeout(() => setSignalStep(1), 1300);
    const t2 = window.setTimeout(() => setSignalStep(2), 2600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [mode, signalKey]);

  const activeStage = AI_STAGES[signalStep] || AI_STAGES[0];

  return (
    <section
      className="rounded-[6px] border border-[#252d3a] bg-[#11151b] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
      aria-label="Zer0th interactive playground"
    >
      {/* Toolbar header */}
      <div className="px-4 py-2.5 border-b border-[#252d3a] bg-[#161b23] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#a8b3c2]">
          <span className="w-2 h-2 rounded-full bg-[#ff4d2e]" aria-hidden="true" />
          <span>Playground</span>
        </div>
        <div className="inline-flex rounded-[4px] border border-[#252d3a] bg-[#0d1015] p-0.5" role="group" aria-label="Playground mode">
          {(
            [
              { id: 'game', label: 'ZER0TH' },
              { id: 'pointer', label: 'Cursor trail' },
              { id: 'signal', label: 'AI thinking' },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(tab.id)}
                className={`px-2.5 py-1 rounded-[2px] font-mono text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#ff4d2e] text-[#0b0d10]'
                    : 'text-[#8592a4] hover:text-[#f2efe9]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode 1: ZER0TH Brick Breaker */}
      {mode === 'game' && (
        <div>
          <div
            data-brick-board
            tabIndex={0}
            aria-label="ZER0TH brick breaker board. Use Left and Right arrow keys or drag to move, Space or tap to launch."
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const st = gameStateRef.current;
              const relX = ((e.clientX - rect.left) / rect.width) * st.w;
              st.paddleX = Math.max(8, Math.min(st.w - st.paddleW - 8, relX - st.paddleW / 2));
            }}
            onClick={launchOrRestart}
            className="relative cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#38bdf8]"
          >
            <canvas ref={gameCanvasRef} className="w-full h-[220px] sm:h-[256px] block" />
            <div className="absolute top-2.5 left-3 font-mono text-[11px] text-[#8592a4] bg-[#0b0d10]/80 px-2 py-0.5 rounded-[2px] border border-[#252d3a] tabular-nums">
              SCORE {score}
            </div>
            <div
              className="absolute top-2.5 right-3 flex items-center gap-1.5 bg-[#0b0d10]/80 px-2 py-1 rounded-[2px] border border-[#252d3a]"
              aria-label={`${lives} balls remaining`}
            >
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className={`w-2 h-2 rounded-full ${
                    idx < lives ? 'bg-[#ff4d2e]' : 'bg-[#252d3a]'
                  }`}
                />
              ))}
            </div>
          </div>
          <div className="px-4 py-2.5 border-t border-[#252d3a] bg-[#0d1015] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#8592a4]">
            <span>&larr; &rarr; move &middot; Space / tap to launch</span>
            <button
              type="button"
              onClick={() => {
                if (gamePhase === 'ready') launchOrRestart();
                else resetGame(true);
              }}
              className="px-2.5 py-1 rounded-[3px] border border-[#364152] bg-[#161b23] hover:bg-[#1c232d] text-[#f2efe9] font-semibold uppercase tracking-[0.05em] transition-colors"
            >
              {gamePhase === 'ready' ? 'Launch ball' : gamePhase === 'playing' ? 'Restart' : 'Play again'}
            </button>
          </div>
          <p className="sr-only" role="status">
            {gameStatus}
          </p>
        </div>
      )}

      {/* Mode 2: Cursor trail */}
      {mode === 'pointer' && (
        <div>
          <canvas
            ref={pointerCanvasRef}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 480;
              const y = ((e.clientY - rect.top) / rect.height) * 256;
              pointerRef.current.x = x;
              pointerRef.current.y = y;
              pointerRef.current.active = true;
              setCursorCoords({ x: Math.round(x), y: Math.round(y) });
            }}
            onPointerLeave={() => {
              pointerRef.current.active = false;
            }}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 480;
              const y = ((e.clientY - rect.top) / rect.height) * 256;
              pointerRef.current.bursts.push({ x, y, born: performance.now() / 1000 });
            }}
            className="w-full h-[220px] sm:h-[256px] block cursor-crosshair"
            aria-label="Interactive cursor trail playfield. Move pointer or tap to trigger ripple burst."
          />
          <div className="px-4 py-2.5 border-t border-[#252d3a] bg-[#0d1015] flex items-center justify-between gap-2 font-mono text-[11px] text-[#8592a4]">
            <span>Move or click to emit pointer burst</span>
            <span className="text-[#38bdf8] tabular-nums">
              X:{cursorCoords.x} Y:{cursorCoords.y}
            </span>
          </div>
        </div>
      )}

      {/* Mode 3: AI thinking */}
      {mode === 'signal' && (
        <div>
          <div className="h-[220px] sm:h-[256px] bg-[#0d1015] p-6 flex flex-col items-center justify-center gap-4">
            <div
              role="status"
              className="inline-flex items-center gap-3 px-4 py-2 rounded-full border border-[#364152] bg-[#161b23]"
            >
              <span className="flex items-center gap-1" aria-hidden="true">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className="w-2 h-2 rounded-full bg-[#38bdf8] animate-pulse"
                    style={{ animationDelay: `${dot * 180}ms` }}
                  />
                ))}
              </span>
              <span className="font-mono text-[12.5px] font-semibold text-[#f2efe9]">
                {activeStage.label}
              </span>
              <Sparkles className="w-3.5 h-3.5 text-[#ffb020]" aria-hidden="true" />
            </div>

            <div className="w-full max-w-sm rounded-[4px] border border-[#252d3a] bg-[#11151b] p-3 font-mono text-[11.5px] text-[#b8ff3b] overflow-x-auto">
              <code>{activeStage.code}</code>
            </div>

            <div className="flex items-center gap-2">
              {AI_STAGES.map((st, idx) => (
                <span
                  key={st.label}
                  className={`px-2 py-0.5 rounded-[2px] font-mono text-[10px] uppercase tracking-[0.06em] border ${
                    idx <= signalStep
                      ? 'border-[rgba(184,255,59,0.45)] bg-[rgba(184,255,59,0.12)] text-[#b8ff3b]'
                      : 'border-[#252d3a] bg-[#161b23] text-[#6e7b8c]'
                  }`}
                >
                  {st.label}
                </span>
              ))}
            </div>
          </div>

          <div className="px-4 py-2.5 border-t border-[#252d3a] bg-[#0d1015] flex items-center justify-between gap-2 font-mono text-[11px] text-[#8592a4]">
            <span>AI thinking &amp; streaming pipeline cue</span>
            <button
              type="button"
              onClick={() => setSignalKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#364152] bg-[#161b23] hover:bg-[#1c232d] text-[#f2efe9] font-semibold uppercase tracking-[0.05em] transition-colors"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Replay</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
