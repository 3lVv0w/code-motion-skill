'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import { useCopyFeedback } from '@/hooks/useCopyFeedback';

type AgentTabId = 'antigravity' | 'claude' | 'codex' | 'bun';
type AspectId = '16:9' | '9:16' | '1:1';
type PresetStyleId = 'manga' | 'blueprint' | 'tech-glow' | 'risograph' | 'editorial-map';

const AGENT_TABS: Array<{ id: AgentTabId; label: string; command: string }> = [
  {
    id: 'antigravity',
    label: 'Antigravity',
    command: 'git clone https://github.com/3lVv0w/code-motion-skill.git',
  },
  {
    id: 'claude',
    label: 'Claude Code',
    command: 'cat skills/code-motion/SKILL.md && cd examples/tutorial && bun install',
  },
  {
    id: 'codex',
    label: 'Codex',
    command: 'cd examples/tutorial && bun run generate --topic "Product Launch" --style tech-glow',
  },
  {
    id: 'bun',
    label: 'Bun CLI',
    command: 'cd examples/tutorial && bun run render tutorial && bun run ui',
  },
];

const ASPECT_OPTIONS: Array<{ id: AspectId; dims: string }> = [
  { id: '16:9', dims: '1280×720' },
  { id: '9:16', dims: '1080×1920' },
  { id: '1:1', dims: '1080×1080' },
];

const ASPECT_RATIOS: Record<AspectId, number> = {
  '16:9': 16 / 9,
  '9:16': 9 / 16,
  '1:1': 1,
};

const STYLE_OPTIONS: Array<{
  id: PresetStyleId;
  label: string;
  stroke: string;
  bg: string;
  accent: string;
  helperCall: string;
}> = [
  {
    id: 'manga',
    label: 'Manga',
    stroke: '#f2efe9',
    bg: '#111318',
    accent: '#ffb020',
    helperCall: 'MANGA.speedLines(ctx, W/2, H/2, t);',
  },
  {
    id: 'blueprint',
    label: 'Blueprint',
    stroke: '#38bdf8',
    bg: '#0d1522',
    accent: '#ff4d2e',
    helperCall: 'BP.orthographicOrbit(ctx, r, t);',
  },
  {
    id: 'tech-glow',
    label: 'Tech Glow',
    stroke: '#38bdf8',
    bg: '#090d16',
    accent: '#a78bfa',
    helperCall: 'TECH_GLOW.gridFloor(ctx, W, H, t);',
  },
  {
    id: 'risograph',
    label: 'Risograph',
    stroke: '#ff4d2e',
    bg: '#161412',
    accent: '#b8ff3b',
    helperCall: 'RISO.misprintLayer(ctx, r, t);',
  },
  {
    id: 'editorial-map',
    label: 'Editorial Map',
    stroke: '#f2efe9',
    bg: '#0c1826',
    accent: '#ff4d2e',
    helperCall: 'DOC_MAP.routeArc(ctx, suez, t);',
  },
];

const TELEMETRY_CELLS = [
  {
    label: 'Style Engines',
    value: '32 MIT / 3 PRO',
    toneClass: 'text-[#38bdf8]',
    sub: 'Deterministic Canvas 2D + SOUND.kit',
  },
  {
    label: 'Export Master',
    value: '60 FPS · -14 LUFS',
    toneClass: 'text-[#b8ff3b]',
    sub: 'Bit-exact Remotion H.264 MP4',
  },
  {
    label: 'Multi-Aspect',
    value: '16:9 · 9:16 · 1:1',
    toneClass: 'text-[#ffb020]',
    sub: 'One shared timing.js timeline',
  },
  {
    label: 'Social CLI',
    value: '6 PLATFORMS',
    toneClass: 'text-[#a78bfa]',
    sub: 'YT · TT · IG · FB · X · LI Safe-Mode',
  },
  {
    label: 'Licensing',
    value: '$0 MIT / $39 PRO',
    toneClass: 'text-[#ff7158]',
    sub: '฿15k 48h TH/SEA sprint available',
  },
];

export function HeroWorkbench() {
  const [activeAgent, setActiveAgent] = useState<AgentTabId>('antigravity');
  const { copiedKey, copy } = useCopyFeedback(1800);
  const copied = copiedKey === 'install';
  const [aspect, setAspect] = useState<AspectId>('16:9');
  const [styleId, setStyleId] = useState<PresetStyleId>('blueprint');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const currentTab = AGENT_TABS.find((t) => t.id === activeAgent) ?? AGENT_TABS[0];
  const currentAspect = ASPECT_OPTIONS.find((a) => a.id === aspect) ?? ASPECT_OPTIONS[0];
  const currentStyle = STYLE_OPTIONS.find((s) => s.id === styleId) ?? STYLE_OPTIONS[1];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const start = performance.now();

    const drawFrame = (now: number) => {
      const t = prefersReduced ? 1.4 : (now - start) / 1000;
      const W = canvas.width;
      const H = canvas.height;

      // Inset Studio backing
      ctx.fillStyle = '#0d1015';
      ctx.fillRect(0, 0, W, H);

      // Compute inner frame for chosen aspect ratio
      const boxRatio = ASPECT_RATIOS[aspect];
      const maxW = W * 0.86;
      const maxH = H * 0.74;
      let frameW = maxW;
      let frameH = frameW / boxRatio;
      if (frameH > maxH) {
        frameH = maxH;
        frameW = frameH * boxRatio;
      }
      const fx = (W - frameW) / 2;
      const fy = (H - frameH) / 2 - H * 0.03;

      ctx.save();
      ctx.fillStyle = currentStyle.bg;
      ctx.fillRect(fx, fy, frameW, frameH);
      ctx.strokeStyle = 'rgba(168, 179, 194, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(fx, fy, frameW, frameH);

      // Corner crop brackets
      const br = 12;
      ctx.strokeStyle = currentStyle.accent;
      ctx.lineWidth = 2;
      const corners = [
        [fx, fy, 1, 1],
        [fx + frameW, fy, -1, 1],
        [fx, fy + frameH, 1, -1],
        [fx + frameW, fy + frameH, -1, -1],
      ];
      for (const [cx0, cy0, sx, sy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx0, cy0 + sy * br);
        ctx.lineTo(cx0, cy0);
        ctx.lineTo(cx0 + sx * br, cy0);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.rect(fx, fy, frameW, frameH);
      ctx.clip();

      const cx = fx + frameW / 2;
      const cy = fy + frameH / 2;
      const r = Math.min(frameW, frameH) * 0.32;

      // Subtle viewport calibration grid
      ctx.strokeStyle = 'rgba(168, 179, 194, 0.09)';
      ctx.lineWidth = 1;
      for (let gx = fx + 28; gx < fx + frameW; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, fy);
        ctx.lineTo(gx, fy + frameH);
        ctx.stroke();
      }
      for (let gy = fy + 28; gy < fy + frameH; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(fx, gy);
        ctx.lineTo(fx + frameW, gy);
        ctx.stroke();
      }

      // Crosshairs
      ctx.strokeStyle = 'rgba(168, 179, 194, 0.2)';
      ctx.beginPath();
      ctx.moveTo(fx, cy);
      ctx.lineTo(fx + frameW, cy);
      ctx.moveTo(cx, fy);
      ctx.lineTo(cx, fy + frameH);
      ctx.stroke();

      // Style-specific deterministic vector stage
      ctx.save();
      ctx.translate(cx, cy);
      if (styleId === 'manga') {
        for (let i = 0; i < 18; i += 1) {
          const ang = (i / 18) * Math.PI * 2 + t * 0.22;
          ctx.strokeStyle = i % 3 === 0 ? currentStyle.accent : currentStyle.stroke;
          ctx.lineWidth = i % 2 === 0 ? 2.2 : 1;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * r * 0.56, Math.sin(ang) * r * 0.56);
          ctx.lineTo(Math.cos(ang) * r * 1.48, Math.sin(ang) * r * 1.48);
          ctx.stroke();
        }
        ctx.strokeStyle = currentStyle.stroke;
        ctx.lineWidth = 3;
        ctx.strokeRect(-r * 0.52, -r * 0.52, r * 1.04, r * 1.04);
      } else if (styleId === 'risograph') {
        ctx.globalCompositeOperation = 'screen';
        const ox = Math.cos(t * 1.15) * 9;
        const oy = Math.sin(t * 1.15) * 6;
        ctx.fillStyle = currentStyle.stroke;
        ctx.beginPath();
        ctx.arc(-r * 0.28 + ox, oy, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = currentStyle.accent;
        ctx.beginPath();
        ctx.arc(r * 0.28 - ox, -oy, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
      } else if (styleId === 'editorial-map') {
        ctx.strokeStyle = 'rgba(242, 239, 233, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.45, r * 0.92, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = currentStyle.accent;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-r * 0.65, r * 0.22);
        ctx.quadraticCurveTo(0, -r * 0.72, r * 0.65, -r * 0.12);
        ctx.stroke();
        const pulse = 5 + Math.sin(t * 3) * 2;
        ctx.fillStyle = '#b8ff3b';
        ctx.beginPath();
        ctx.arc(r * 0.65, -r * 0.12, pulse, 0, Math.PI * 2);
        ctx.fill();
      } else if (styleId === 'tech-glow') {
        ctx.strokeStyle = currentStyle.stroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(t * 0.65);
        ctx.strokeStyle = currentStyle.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(-r * 0.56, -r * 0.56, r * 1.12, r * 1.12);
        ctx.strokeStyle = '#f2efe9';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Blueprint default Studio orbital stage
        ctx.strokeStyle = currentStyle.stroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.save();
        ctx.rotate(t * 0.55);
        ctx.strokeStyle = '#f2efe9';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-r * 0.54, -r * 0.54, r * 1.08, r * 1.08);

        // Vertex nodes
        const nodes: Array<[number, number, string]> = [
          [-r * 0.54, -r * 0.54, currentStyle.accent],
          [r * 0.54, -r * 0.54, '#b8ff3b'],
          [r * 0.54, r * 0.54, '#ffb020'],
          [-r * 0.54, r * 0.54, currentStyle.stroke],
        ];
        for (const [nx, ny, nc] of nodes) {
          ctx.fillStyle = nc;
          ctx.beginPath();
          ctx.arc(nx, ny, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Inner ring & orbiting REC marker
        ctx.strokeStyle = currentStyle.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
        ctx.stroke();

        const orbX = Math.cos(t * 1.1) * r * 0.96;
        const orbY = Math.sin(t * 1.1) * r * 0.96;
        ctx.fillStyle = currentStyle.accent;
        ctx.beginPath();
        ctx.arc(orbX, orbY, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();

      // Bottom timecode tick ruler
      const tickY = H * 0.87;
      const tickStart = W * 0.16;
      const tickEnd = W * 0.84;
      ctx.strokeStyle = 'rgba(168, 179, 194, 0.38)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i <= 24; i += 1) {
        const x = tickStart + ((tickEnd - tickStart) * i) / 24;
        const h = i % 6 === 0 ? 11 : 5;
        ctx.beginPath();
        ctx.moveTo(x, tickY - h);
        ctx.lineTo(x, tickY);
        ctx.stroke();
      }
      // Animated playhead indicator on tick ruler
      const playX = tickStart + ((tickEnd - tickStart) * ((t * 0.2) % 1));
      ctx.strokeStyle = '#ff4d2e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playX, tickY - 14);
      ctx.lineTo(playX, tickY + 2);
      ctx.stroke();

      if (!prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const initialNow = performance.now();
    drawFrame(initialNow);
    return () => cancelAnimationFrame(rafId);
  }, [aspect, currentStyle, styleId]);

  return (
    <section
      aria-label="Deterministic video workbench"
      className="relative z-10 w-full bg-transparent pt-7 md:pt-[2.25vw]"
    >
      <div className="px-4 md:px-0">
        {/* Hero Headline */}
        <h1
          data-thesis="hero-headline"
          className="mx-auto text-center font-display font-bold text-[#f2efe9] uppercase tracking-[0.02em] leading-[1.08] text-[28px] md:text-[2.45vw] md:max-w-[50vw]"
        >
          Product videos &amp; ad matrices{' '}
          <span className="md:whitespace-nowrap">as deterministic code</span>
        </h1>

        {/* Primary & Secondary CTAs */}
        <div className="mt-5 md:mt-[1.65vw] flex flex-wrap items-center justify-center gap-2.5 md:gap-[0.75vw]">
          <a
            href="/gallery/index.html"
            data-action="cta-primary"
            className="inline-flex items-center justify-center gap-2 px-5 h-10 md:h-[2.7vw] rounded-[4px] bg-[#ff4d2e] hover:bg-[#ff6448] border border-[#ff4d2e] text-[#0b0d10] font-mono font-semibold text-[12px] md:text-[0.82vw] uppercase tracking-[0.06em] transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>Open 32-Style Playground</span>
          </a>
          <a
            href="/pricing/"
            className="inline-flex items-center justify-center px-5 h-10 md:h-[2.7vw] rounded-[4px] bg-[#161b23] hover:bg-[#1c232d] border border-[#364152] hover:border-[#a8b3c2] text-[#f2efe9] font-mono font-semibold text-[12px] md:text-[0.82vw] uppercase tracking-[0.06em] transition-colors whitespace-nowrap"
          >
            Pro Pricing ($39/mo)
          </a>
        </div>

        {/* Interactive Agent CLI Bar */}
        <div className="mx-auto mt-5 md:mt-[1.5vw] max-w-xl md:max-w-none md:w-[42vw] rounded-[4px] border border-[#252d3a] bg-[#11151b] overflow-hidden">
          <div
            role="tablist"
            aria-label="Coding agent setup"
            className="flex items-center border-b border-[#252d3a] px-2 md:px-[0.5vw] h-10 md:h-[2.45vw] gap-1"
          >
            {AGENT_TABS.map((tab) => {
              const active = tab.id === activeAgent;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveAgent(tab.id)}
                  className={`h-[28px] md:h-[1.85vw] px-2.5 md:px-[0.65vw] rounded-[2px] border font-mono text-[11px] md:text-[0.76vw] font-semibold uppercase tracking-[0.06em] transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[rgba(255,77,46,0.14)] border-[rgba(255,77,46,0.45)] text-[#f2efe9]'
                      : 'border-transparent text-[#8592a4] hover:text-[#f2efe9] hover:bg-white/[0.04]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 px-3 md:px-[0.9vw] h-11 md:h-[2.85vw] bg-[#0d1015]">
            <code className="font-mono text-[12px] md:text-[0.82vw] tracking-[-0.01em] text-[#f2efe9] truncate">
              {currentTab.command}
            </code>
            <button
              type="button"
              onClick={() => copy('install', currentTab.command)}
              aria-label="Copy install command"
              className="shrink-0 p-1.5 rounded-[4px] border border-transparent text-[#8592a4] hover:text-[#f2efe9] hover:border-[#252d3a] hover:bg-[#161b23] transition-colors"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#b8ff3b]" />
              ) : (
                <Copy className="w-4 h-4 md:w-[0.98vw] md:h-[0.98vw]" />
              )}
            </button>
          </div>
        </div>

        {/* 3-Pane Deterministic Workbench Stage */}
        <div className="mx-auto mt-6 md:mt-[1.6vw] md:w-[75.3vw] rounded-[6px] overflow-hidden border border-[#364152] bg-[#11151b] shadow-deck grid grid-cols-1 md:grid-cols-[22.62vw_38.54vw_14.14vw] md:h-[22.15vw]">
          {/* Left Code Editor Pane */}
          <div className="bg-[#11151b] border-b md:border-b-0 md:border-r border-[#252d3a] p-4 md:p-[1.2vw] font-mono text-[11.5px] md:text-[0.8vw] leading-[1.62] text-[#f2efe9] overflow-x-auto">
            <div className="grid grid-cols-[1.6em_1fr] gap-x-2">
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">1</span>
              <span>
                <span className="text-[#38bdf8]">function</span>{' '}
                <span className="text-[#f2efe9]">draw</span>(ctx, W, H, t) {'{'}
              </span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">2</span>
              <span className="pl-3">
                <span className="text-[#38bdf8]">const</span> r = W *{' '}
                <span className="text-[#ffb020]">0.35</span>;
              </span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">3</span>
              <span className="pl-3">ctx.translate(W/2, H/2);</span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">4</span>
              <span className="pl-3">
                ctx.rotate(t * Math.PI * <span className="text-[#ffb020]">0.5</span>);
              </span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">5</span>
              <span className="pl-3">
                ctx.strokeStyle = <span className="text-[#b8ff3b]">&apos;{currentStyle.stroke}&apos;</span>;
              </span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">6</span>
              <span className="pl-3 text-[#f2efe9]">{currentStyle.helperCall}</span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">7</span>
              <span>{'}'}</span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">8</span>
              <span>&nbsp;</span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">9</span>
              <span>
                <span className="text-[#38bdf8]">function</span>{' '}
                <span className="text-[#f2efe9]">score</span>(k) {'{'}
              </span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">10</span>
              <span className="pl-3">
                <span className="text-[#38bdf8]">return</span> Math.sin(k *{' '}
                <span className="text-[#ffb020]">2.1</span>) * <span className="text-[#ffb020]">0.5</span> +{' '}
                <span className="text-[#ffb020]">0.5</span>;
              </span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">11</span>
              <span>{'}'}</span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">12</span>
              <span>&nbsp;</span>
              <span className="text-[#6e7b8c] select-none text-right tabular-nums">13</span>
              <span className="text-[#8592a4]">// deterministic 60 fps in Git</span>
            </div>
          </div>

          {/* Center Canvas Stage */}
          <div className="relative bg-[#0d1015] min-h-[220px] md:min-h-0 flex flex-col justify-center overflow-hidden">
            <canvas
              key={`${styleId}-${aspect}`}
              ref={canvasRef}
              width={760}
              height={434}
              aria-label={`Live Canvas preview in ${currentStyle.label} style at ${aspect}`}
              className="w-full h-full block cm-canvas-swap"
            />

            <div className="pointer-events-none absolute inset-x-0 bottom-2 md:bottom-[0.65vw] flex justify-center">
              <div className="px-2.5 py-0.5 rounded-[2px] bg-[#0b0d10]/85 border border-[#252d3a] font-mono text-[10.5px] md:text-[0.74vw] font-medium tracking-[0.04em] text-[#a8b3c2] tabular-nums">
                {currentAspect.dims} &middot; 60 fps &middot; -14 LUFS
              </div>
            </div>
          </div>

          {/* Right Aspect & Style Rail */}
          <div className="bg-[#161b23] border-t md:border-t-0 md:border-l border-[#252d3a] p-3.5 md:pt-[1.2vw] md:px-[1.1vw] md:pb-[1.1vw] flex flex-col justify-between gap-3">
            <fieldset className="grid grid-cols-3 rounded-[4px] bg-[#0d1015] border border-[#252d3a] p-[3px] h-8 md:h-[2.3vw] gap-0.5 min-w-0 m-0">
              <legend className="sr-only">Aspect ratio</legend>
              {ASPECT_OPTIONS.map((opt) => {
                const active = opt.id === aspect;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setAspect(opt.id)}
                    className={`flex items-center justify-center rounded-[2px] font-mono text-[11px] md:text-[0.82vw] leading-none font-semibold transition-colors ${
                      active
                        ? 'bg-[#ff4d2e] text-[#0b0d10]'
                        : 'text-[#a8b3c2] hover:text-[#f2efe9]'
                    }`}
                  >
                    {opt.id}
                  </button>
                );
              })}
            </fieldset>

            <div className="grid grid-cols-2 sm:grid-cols-5 md:grid-cols-1 gap-1.5 md:gap-[0.42vw]">
              {STYLE_OPTIONS.map((st) => {
                const active = st.id === styleId;
                return (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStyleId(st.id)}
                    className={`flex items-center justify-between px-3 md:px-[0.75vw] py-2 md:py-[0.44vw] rounded-[4px] text-left font-mono text-[11.5px] md:text-[0.8vw] border transition-colors ${
                      active
                        ? 'bg-[rgba(255,77,46,0.14)] border-[rgba(255,77,46,0.55)] text-[#f2efe9] font-semibold'
                        : 'bg-[#11151b] border-[#252d3a] text-[#a8b3c2] hover:border-[#364152] hover:text-[#f2efe9]'
                    }`}
                  >
                    <span className="truncate">{st.label}</span>
                    {active && (
                      <Check className="w-3.5 h-3.5 md:w-[0.95vw] md:h-[0.95vw] text-[#ff4d2e] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Studio Telemetry Ribbon */}
      <div className="mt-8 md:mt-[2.2vw] border-t border-b border-[#252d3a] bg-[#11151b]">
        <div className="mx-auto max-w-7xl grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          {TELEMETRY_CELLS.map((cell, idx) => {
            const isLast = idx === TELEMETRY_CELLS.length - 1;
            return (
              <div
                key={cell.label}
                className={`px-4 md:px-5 py-3.5 border-b lg:border-b-0 border-r border-[#252d3a] last:border-r-0 flex flex-col gap-0.5 ${
                  isLast ? 'col-span-2 sm:col-span-1 border-b-0' : ''
                }`}
              >
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8592a4]">
                {cell.label}
              </span>
              <span
                className={`font-display text-[20px] md:text-[22px] font-bold tracking-[0.03em] leading-[1.1] tabular-nums ${cell.toneClass}`}
              >
                {cell.value}
              </span>
              <span className="font-mono text-[10.5px] text-[#8592a4] truncate">
                {cell.sub}
              </span>
            </div>
            );
          })}
        </div>
      </div>

      {/* Dual-Track Overview Band */}
      <div className="bg-[#0b0d10]">
        <div className="mx-auto px-4 md:px-0 md:w-[75.3vw] pt-7 md:pt-[2vw] pb-12 md:pb-16 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-[1.75vw]">
          {/* Free MIT Core Card */}
          <div className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 md:p-[1.25vw_1.45vw] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold uppercase tracking-[0.03em] text-[17px] md:text-[1.15vw] text-[#f2efe9]">
                  Free MIT Core ($0)
                </h2>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-[2px] bg-[rgba(184,255,59,0.12)] border border-[rgba(184,255,59,0.45)] font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#b8ff3b] shrink-0">
                  Open Source
                </span>
              </div>
              <ul className="mt-3 space-y-2 text-[13.5px] md:text-[0.92vw] text-[#a8b3c2]">
                <li className="flex items-start gap-2 font-semibold text-[#f2efe9]">
                  <span aria-hidden="true" className="text-[#b8ff3b] font-bold">&bull;</span>
                  <span>Local rendering CLI &amp; core engine</span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-[#b8ff3b] font-bold">&bull;</span>
                  <span>32 MIT Canvas 2D style engines + style-gallery.html</span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-[#b8ff3b] font-bold">&bull;</span>
                  <span>Edge TTS / ElevenLabs / Paxa voiceover &amp; -14 LUFS polish</span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-[#b8ff3b] font-bold">&bull;</span>
                  <span>Local Studio dashboard (bun run ui) &amp; 6-platform CLI</span>
                </li>
              </ul>
            </div>
            <div className="mt-5 pt-4 border-t border-[#252d3a] flex items-center justify-between gap-3">
              <span className="font-mono text-[12px] text-[#8592a4]">MIT v0.7.13 baseline</span>
              <a
                href="/ide/"
                className="font-mono text-[12.5px] font-semibold text-[#38bdf8] hover:underline transition-colors"
              >
                Install Free Skill &rarr;
              </a>
            </div>
          </div>

          {/* Code Motion Pro Card */}
          <div className="rounded-[6px] border border-[#364152] bg-[#161b23] p-5 md:p-[1.25vw_1.45vw] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold uppercase tracking-[0.03em] text-[17px] md:text-[1.15vw] text-[#f2efe9]">
                  Code Motion Pro ($39 / $99 / ฿15k Sprint)
                </h2>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-[2px] bg-[#ff4d2e] font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0b0d10] shrink-0">
                  PRO
                </span>
              </div>
              <ul className="mt-3 space-y-2 text-[13.5px] md:text-[0.92vw] text-[#a8b3c2]">
                <li className="flex items-start gap-2 font-semibold text-[#f2efe9]">
                  <span aria-hidden="true" className="text-[#ff4d2e] font-bold">&bull;</span>
                  <span>Cloud matrix rendering &amp; team collaboration</span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-[#ff4d2e] font-bold">&bull;</span>
                  <span>Multi-Brand Kits (brand.json), 3 Pro ad engines &amp; 5 ad blueprints</span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-[#ff4d2e] font-bold">&bull;</span>
                  <span>CSV batch matrix &amp; offline review.html client sign-off portal</span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-[#ff4d2e] font-bold">&bull;</span>
                  <span>48-Hour TH/SEA Agency Sprint (฿15,000, 100% credited to retainer)</span>
                </li>
              </ul>
            </div>
            <div className="mt-5 pt-4 border-t border-[#252d3a] flex items-center justify-between gap-3">
              <span className="font-mono text-[12px] text-[#8592a4]">
                1–3 seats &middot; Direct Stripe or PromptPay
              </span>
              <a
                href="/pricing/"
                className="font-mono text-[12.5px] font-semibold text-[#38bdf8] hover:underline transition-colors"
              >
                Compare Plans &amp; Sprint &rarr;
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
