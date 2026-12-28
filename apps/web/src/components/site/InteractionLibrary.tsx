'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, Check, Copy, Search } from 'lucide-react';
import { useCopyFeedback } from '@/hooks/useCopyFeedback';
import { MIT_STYLE_COUNT } from './siteMetrics';
import {
  INTERACTION_COLLECTIONS,
  INTERACTION_RESOURCES,
  InteractionCollectionId,
  InteractionResource,
  ZER0TH_SOURCE_URL,
} from './interactionCatalog';
import { drawInteractionPreview } from './interactionPreviews';
import { InteractionPlayground } from './InteractionPlayground';

function ResourcePreviewCanvas({
  previewId,
  hovered,
  label,
}: {
  previewId: string;
  hovered: boolean;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoveredRef = useRef(hovered);
  hoveredRef.current = hovered;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 320;
    const h = 160;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const paintAt = (t: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawInteractionPreview(ctx, previewId, w, h, t, hoveredRef.current);
      ctx.restore();
    };

    paintAt(0.85);
    if (reducedMotion) return;

    let rafId = 0;
    let visible = false;
    let simTime = 0.85;
    let lastTs = performance.now();

    const loop = (now: number) => {
      if (!visible) return;
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      simTime += dt;
      paintAt(simTime);
      rafId = window.requestAnimationFrame(loop);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        visible = entry.isIntersecting;
        if (visible) {
          if (!rafId) {
            lastTs = performance.now();
            rafId = window.requestAnimationFrame(loop);
          }
        } else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { rootMargin: '80px' }
    );

    observer.observe(canvas);
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [previewId]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className="w-full h-[156px] block"
    />
  );
}

const MOTION_KIT_SNIPPET = `// Inside src/videos/<id>/visuals.js
MOTION_KIT.button.arrowSlide(ctx, W * 0.5, H * 0.65, 220, 52, t);
MOTION_KIT.number.rollingDigits(ctx, W * 0.5, H * 0.35, '$39.00', t);
MOTION_KIT.loader.thinkingPill(ctx, W * 0.5, H * 0.18, t);`;

export function InteractionLibrary() {
  const [query, setQuery] = useState('');
  const [selectedCollection, setSelectedCollection] = useState<'ALL' | InteractionCollectionId>('ALL');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const { copiedKey, copy } = useCopyFeedback(1600);

  const collectionMap = useMemo(() => {
    const map = new Map<InteractionCollectionId, (typeof INTERACTION_COLLECTIONS)[number]>();
    for (const c of INTERACTION_COLLECTIONS) map.set(c.id, c);
    return map;
  }, []);

  const filteredResources = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INTERACTION_RESOURCES.filter((item) => {
      if (selectedCollection !== 'ALL' && item.collection !== selectedCollection) return false;
      if (!q) return true;
      const colName = collectionMap.get(item.collection)?.name.toLowerCase() ?? '';
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q) ||
        item.byline.toLowerCase().includes(q) ||
        item.motionKitHelper.toLowerCase().includes(q) ||
        colName.includes(q)
      );
    });
  }, [collectionMap, query, selectedCollection]);

  const handleSelectCollection = (id: 'ALL' | InteractionCollectionId) => {
    setSelectedCollection(id);
    if (typeof document !== 'undefined') {
      const target = document.getElementById('library-grid');
      if (target && id !== 'ALL') {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 md:px-6 py-12 md:py-16 space-y-12 text-[#f2efe9]">
      {/* Hero + Playground */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[3px] border border-[rgba(56,189,248,0.4)] bg-[rgba(56,189,248,0.12)] font-mono text-[11px] font-semibold uppercase tracking-[0.07em] text-[#38bdf8]">
            <span>Curated from Zer0th &middot; Canvas 2D Motion Kit</span>
          </div>

          <h1 className="font-display font-bold uppercase tracking-[0.02em] text-3xl sm:text-4xl md:text-5xl text-[#f2efe9] leading-[1.05]">
            The Interaction Library<span className="text-[#ff4d2e]">.</span>
          </h1>

          <p className="text-[15px] md:text-base text-[#a8b3c2] leading-relaxed">
            Curated libraries and small experiments for building more expressive interfaces—all{' '}
            <strong className="text-[#f2efe9]">47 open-source resources</strong> across{' '}
            <strong className="text-[#f2efe9]">6 collections</strong> from{' '}
            <a
              href={ZER0TH_SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#38bdf8] hover:underline"
            >
              Zer0th
            </a>
            , paired with deterministic{' '}
            <code className="font-mono text-[13px] bg-[#161b23] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#b8ff3b]">
              window.MOTION_KIT
            </code>{' '}
            Canvas 2D primitives ready for your Remotion video scripts.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="rounded-[4px] border border-[#252d3a] bg-[#11151b] p-3">
              <div className="font-display font-bold text-2xl text-[#f2efe9] tabular-nums">47</div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#8592a4]">
                Resources
              </div>
            </div>
            <div className="rounded-[4px] border border-[#252d3a] bg-[#11151b] p-3">
              <div className="font-display font-bold text-2xl text-[#38bdf8] tabular-nums">6</div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#8592a4]">
                Collections
              </div>
            </div>
            <div className="rounded-[4px] border border-[#252d3a] bg-[#11151b] p-3">
              <div className="font-display font-bold text-2xl text-[#b8ff3b] tabular-nums">60fps</div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#8592a4]">
                Deterministic
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#library-grid"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[4px] bg-[#ff4d2e] hover:bg-[#ff6448] font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-[#0b0d10] transition-colors"
            >
              <span>Browse 47 resources</span>
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
            </a>
            <a
              href="/styles/"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[4px] border border-[#364152] bg-[#161b23] hover:bg-[#1c232d] font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-[#f2efe9] transition-colors"
            >
              <span>{MIT_STYLE_COUNT} Style Engines &rarr;</span>
            </a>
          </div>
        </div>

        <div className="lg:col-span-6">
          <InteractionPlayground />
        </div>
      </section>

      {/* 6 Collections Overview */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display font-bold uppercase tracking-[0.03em] text-xl md:text-2xl text-[#f2efe9]">
              Browse by collection
            </h2>
            <p className="mt-1 text-[13.5px] text-[#a8b3c2]">
              Click any collection to filter the 47-resource directory and corresponding{' '}
              <code className="font-mono text-[12px] text-[#38bdf8]">MOTION_KIT</code> helpers.
            </p>
          </div>
          {selectedCollection !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedCollection('ALL')}
              className="font-mono text-[11.5px] text-[#38bdf8] hover:underline shrink-0"
            >
              Show all 47 &rarr;
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {INTERACTION_COLLECTIONS.map((col) => {
            const active = selectedCollection === col.id;
            return (
              <button
                key={col.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectCollection(active ? 'ALL' : col.id)}
                className={`text-left rounded-[6px] border p-4 transition-colors flex flex-col justify-between gap-3 ${
                  active
                    ? 'border-[#38bdf8] bg-[#161b23] shadow-[0_0_0_1px_rgba(56,189,248,0.25)]'
                    : 'border-[#252d3a] bg-[#11151b] hover:bg-[#161b23] hover:border-[#364152]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <h3 className="font-display font-bold uppercase tracking-[0.03em] text-[16px] text-[#f2efe9]">
                    {col.name}
                  </h3>
                  <span
                    className="px-2 py-0.5 rounded-[2px] font-mono text-[11px] font-semibold tabular-nums shrink-0 border"
                    style={{
                      color: col.accent,
                      borderColor: `${col.accent}55`,
                      backgroundColor: `${col.accent}18`,
                    }}
                  >
                    {col.count} resources
                  </span>
                </div>
                <p className="text-[13px] text-[#a8b3c2] leading-relaxed">{col.description}</p>
                <div className="pt-2 border-t border-[#252d3a] w-full flex items-center justify-between font-mono text-[11px] text-[#8592a4]">
                  <code className="text-[#b8ff3b]">{col.namespace}</code>
                  <span className="text-[#38bdf8]">{active ? 'Active filter' : 'Filter \u2192'}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Search & Filter Controls */}
      <section id="library-grid" className="scroll-mt-20 space-y-5">
        <div className="rounded-[6px] border border-[#252d3a] bg-[#11151b] p-4 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#8592a4] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search libraries, repos, platforms (e.g., flip, cursor, react)..."
                aria-label="Search interaction resources"
                className="w-full pl-9 pr-3 py-2 rounded-[4px] border border-[#252d3a] bg-[#0d1015] font-mono text-[12.5px] text-[#f2efe9] placeholder:text-[#8592a4] focus:outline-none focus:border-[#38bdf8]"
              />
            </div>

            <div className="flex items-center justify-between md:justify-end gap-3 font-mono text-[11.5px] text-[#8592a4]">
              <span className="tabular-nums">
                Showing <strong className="text-[#f2efe9]">{filteredResources.length}</strong> of{' '}
                {INTERACTION_RESOURCES.length}
              </span>
              {(query || selectedCollection !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedCollection('ALL');
                  }}
                  className="text-[#ff7158] hover:underline font-semibold"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={selectedCollection === 'ALL'}
              onClick={() => setSelectedCollection('ALL')}
              className={`px-3 py-1 rounded-[2px] font-mono text-[11px] font-semibold uppercase tracking-[0.04em] border transition-colors ${
                selectedCollection === 'ALL'
                  ? 'bg-[#ff4d2e] border-[#ff4d2e] text-[#0b0d10]'
                  : 'bg-[#161b23] border-[#252d3a] text-[#a8b3c2] hover:text-[#f2efe9] hover:border-[#364152]'
              }`}
            >
              All ({INTERACTION_RESOURCES.length})
            </button>
            {INTERACTION_COLLECTIONS.map((col) => {
              const active = selectedCollection === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCollection(col.id)}
                  className={`px-3 py-1 rounded-[2px] font-mono text-[11px] font-semibold uppercase tracking-[0.04em] border transition-colors ${
                    active
                      ? 'bg-[rgba(56,189,248,0.14)] border-[rgba(56,189,248,0.55)] text-[#38bdf8]'
                      : 'bg-[#161b23] border-[#252d3a] text-[#a8b3c2] hover:text-[#f2efe9] hover:border-[#364152]'
                  }`}
                >
                  {col.shortLabel} ({col.count})
                </button>
              );
            })}
          </div>
        </div>

        {/* 47 Resource Cards Grid */}
        {filteredResources.length === 0 ? (
          <div className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-10 text-center space-y-3">
            <p className="text-[15px] text-[#a8b3c2]">
              No interaction resources matched your current search or collection filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedCollection('ALL');
              }}
              className="px-4 py-2 rounded-[4px] border border-[#364152] bg-[#11151b] hover:bg-[#1c232d] font-mono text-[12px] text-[#38bdf8]"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredResources.map((item: InteractionResource) => {
              const col = collectionMap.get(item.collection);
              const isCopied = copiedKey === item.id;
              return (
                <article
                  key={item.id}
                  onMouseEnter={() => setHoveredId(item.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                  className="rounded-[6px] border border-[#252d3a] bg-[#161b23] hover:border-[#364152] transition-colors overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {/* Live Canvas 2D preview */}
                    <div className="relative border-b border-[#252d3a] bg-[#0d1015]">
                      <ResourcePreviewCanvas
                        previewId={item.previewId}
                        hovered={hoveredId === item.id}
                        label={`Animated preview for ${item.name}`}
                      />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-[2px] bg-[#11151b]/90 border border-[#252d3a] font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#a8b3c2]">
                        {item.platform}
                      </span>
                      {item.sampleLabel && (
                        <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-[2px] bg-[#0b0d10]/85 border border-[#252d3a] font-mono text-[10px] text-[#38bdf8]">
                          {item.sampleLabel}
                        </span>
                      )}
                    </div>

                    {/* Metadata */}
                    <div className="p-5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display font-bold uppercase tracking-[0.03em] text-[17px] text-[#f2efe9]">
                          {item.name}
                        </h3>
                        {col && (
                          <span
                            className="px-2 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold uppercase tracking-[0.04em] border shrink-0"
                            style={{
                              color: col.accent,
                              borderColor: `${col.accent}55`,
                              backgroundColor: `${col.accent}14`,
                            }}
                          >
                            {col.shortLabel}
                          </span>
                        )}
                      </div>

                      <p className="text-[13.5px] leading-relaxed text-[#a8b3c2]">
                        {item.description}
                      </p>

                      <div className="font-mono text-[11.5px] text-[#8592a4] truncate" title={item.byline}>
                        {item.byline}
                      </div>

                      <button
                        type="button"
                        onClick={() => copy(item.id, item.motionKitHelper)}
                        title="Copy window.MOTION_KIT call"
                        className="w-full text-left px-2.5 py-1.5 rounded-[3px] border border-[#252d3a] bg-[#0d1015] hover:border-[#364152] flex items-center justify-between gap-2 font-mono text-[10.5px] text-[#b8ff3b] transition-colors"
                      >
                        <code className="truncate">{item.motionKitHelper}</code>
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5 shrink-0 text-[#b8ff3b]" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 shrink-0 text-[#8592a4]" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Links footer */}
                  <div className="px-5 py-3 border-t border-[#252d3a] bg-[#11151b] flex items-center justify-between gap-3 font-mono text-[12px]">
                    <a
                      href={item.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${item.githubLabel} for ${item.name}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#f2efe9] hover:text-[#38bdf8] transition-colors"
                    >
                      <span>{item.githubLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>

                    {item.demoUrl ? (
                      <a
                        href={item.demoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open demo for ${item.name}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#38bdf8] hover:underline"
                      >
                        <span>Demo</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-[#6e7b8c]">Canvas preview active</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom Code Motion integration + Zer0th credit */}
      <section className="rounded-[6px] border border-[#252d3a] bg-[#11151b] p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold uppercase tracking-[0.03em] text-[18px] text-[#f2efe9]">
              Use deterministic UI micro-motions inside Code Motion videos
            </h2>
            <p className="mt-1 text-[13.5px] text-[#a8b3c2]">
              All 47 preview motifs live in{' '}
              <code className="font-mono text-[12.5px] text-[#38bdf8]">
                examples/tutorial/src/lib/motionKit.js
              </code>{' '}
              (<code className="font-mono text-[12.5px] text-[#b8ff3b]">window.MOTION_KIT</code>). Original library curation by{' '}
              <a
                href={ZER0TH_SOURCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#38bdf8] hover:underline"
              >
                zer0th.pages.dev
              </a>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={() => copy('snippet', MOTION_KIT_SNIPPET)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[4px] border border-[#364152] bg-[#161b23] hover:bg-[#1c232d] font-mono text-[12px] font-semibold text-[#f2efe9] shrink-0 transition-colors"
          >
            {copiedKey === 'snippet' ? (
              <>
                <Check className="w-4 h-4 text-[#b8ff3b]" aria-hidden="true" />
                <span>Copied snippet</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
                <span>Copy visuals.js snippet</span>
              </>
            )}
          </button>
        </div>

        <pre className="rounded-[4px] border border-[#252d3a] bg-[#0d1015] p-4 font-mono text-[12px] text-[#b8ff3b] overflow-x-auto">
          <code>{MOTION_KIT_SNIPPET}</code>
        </pre>
      </section>
    </div>
  );
}
