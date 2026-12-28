'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { ALL_STYLE_FAMILIES, MIT_STYLES, PRO_STYLES, StyleEntry } from './styleCatalog';
import { FUTUREPEDIA_ATLAS_URL } from './siteMetrics';

export function StyleExplorer() {
  const [query, setQuery] = useState('');
  const [family, setFamily] = useState<string>('All');
  const [tierFilter, setTierFilter] = useState<'ALL' | 'MIT' | 'PRO'>('ALL');

  const allStyles = useMemo(() => [...MIT_STYLES, ...PRO_STYLES], []);
  const tierLabels: Record<'ALL' | 'MIT' | 'PRO', string> = {
    ALL: `All (${allStyles.length})`,
    MIT: `MIT Core (${MIT_STYLES.length})`,
    PRO: `Pro Ad Styles (${PRO_STYLES.length})`,
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allStyles.filter((s) => {
      if (tierFilter !== 'ALL' && s.tier !== tierFilter) return false;
      if (family !== 'All' && s.family !== family) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.global.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.family.toLowerCase().includes(q)
      );
    });
  }, [allStyles, family, query, tierFilter]);

  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 md:px-6 py-12 md:py-16 space-y-8 text-[#f2efe9]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="font-display font-bold uppercase tracking-[0.02em] text-3xl md:text-4xl text-[#f2efe9]">
            32 MIT Style Engines + 3 Pro Ad Engines
          </h1>
          <p className="mt-3 text-[15px] md:text-base text-[#a8b3c2] leading-relaxed">
            Every style is a deterministic Canvas 2D library registered on{' '}
            <code className="font-mono text-[13px] bg-[#161b23] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8] whitespace-nowrap">
              window.STYLE_CATALOG
            </code>
            , paired with self-hosted OFL fonts and synthesized Web Audio macros. Add custom styles anytime via{' '}
            <code className="font-mono text-[13px] bg-[#161b23] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8] whitespace-nowrap">
              bun run setup-style
            </code>
            .
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="/resources/"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[4px] border border-[#364152] bg-[#161b23] hover:bg-[#1c232d] hover:border-[#a8b3c2] font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-[#f2efe9] transition-colors"
          >
            <span>Interaction Library (47)</span>
          </a>
          <a
            href="/gallery/index.html"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[4px] bg-[#ff4d2e] hover:bg-[#ff6448] border border-[#ff4d2e] font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-[#0b0d10] transition-colors"
          >
            <span>Launch Interactive Canvas Playground</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-[6px] border border-[#252d3a] bg-[#11151b] p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#8592a4] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search styles (e.g., blueprint, risograph, flash-sale)..."
              aria-label="Search visual styles"
              className="w-full pl-9 pr-3 py-2 rounded-[4px] border border-[#252d3a] bg-[#0d1015] font-mono text-[12.5px] text-[#f2efe9] placeholder:text-[#8592a4] focus:outline-none focus:border-[#38bdf8]"
            />
          </div>

          <div className="inline-flex flex-wrap rounded-[4px] border border-[#252d3a] bg-[#0d1015] p-1 self-start">
            {(['ALL', 'MIT', 'PRO'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                aria-pressed={tierFilter === tier}
                onClick={() => setTierFilter(tier)}
                className={`px-2.5 sm:px-3 py-1 rounded-[2px] font-mono text-[10.5px] sm:text-[11.5px] font-semibold uppercase tracking-[0.04em] transition-colors whitespace-nowrap ${
                  tierFilter === tier
                    ? 'bg-[#ff4d2e] text-[#0b0d10]'
                    : 'text-[#8592a4] hover:text-[#f2efe9]'
                }`}
              >
                {tierLabels[tier]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['All', ...ALL_STYLE_FAMILIES].map((fam) => {
            const active = fam === family;
            return (
              <button
                key={fam}
                type="button"
                aria-pressed={active}
                onClick={() => setFamily(fam)}
                className={`px-3 py-1 rounded-[2px] font-mono text-[11px] font-semibold uppercase tracking-[0.04em] border transition-colors ${
                  active
                    ? 'bg-[rgba(56,189,248,0.14)] border-[rgba(56,189,248,0.55)] text-[#38bdf8]'
                    : 'bg-[#161b23] border-[#252d3a] text-[#a8b3c2] hover:text-[#f2efe9] hover:border-[#364152]'
                }`}
              >
                {fam}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-10 text-center space-y-3">
          <p className="text-[15px] font-semibold text-[#f2efe9]">
            {query.trim()
              ? `No style matched "${query.trim()}"`
              : 'No styles matched the current filters'}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFamily('All');
              setTierFilter('ALL');
            }}
            className="px-4 py-2 rounded-[4px] border border-[#364152] bg-[#11151b] hover:bg-[#1c232d] font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-[#f2efe9]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((style: StyleEntry) => (
            <article
              key={style.id}
              className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 flex flex-col justify-between hover:border-[#364152] transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display font-bold uppercase tracking-[0.03em] text-[17px] text-[#f2efe9]">
                    {style.name}
                  </h2>
                  <div className="flex items-center gap-1.5 pt-0.5 shrink-0">
                    <div className="flex items-center gap-1" aria-label="Color palette swatches">
                      {style.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="w-3.5 h-3.5 rounded-[2px] border border-[#364152]"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-[2px] font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] border ${
                        style.tier === 'PRO'
                          ? 'bg-[rgba(255,77,46,0.14)] border-[rgba(255,77,46,0.45)] text-[#ff7158]'
                          : 'bg-[rgba(184,255,59,0.12)] border-[rgba(184,255,59,0.45)] text-[#b8ff3b]'
                      }`}
                    >
                      {style.tier}
                    </span>
                  </div>
                </div>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#8592a4]">
                  {style.family}
                </p>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#a8b3c2]">
                  {style.summary}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {style.sounds.slice(0, 4).map((snd) => (
                    <span
                      key={snd}
                      className="px-2 py-0.5 rounded-[2px] bg-[#0d1015] border border-[#252d3a] font-mono text-[11px] text-[#a8b3c2]"
                    >
                      sfx.{snd}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#252d3a] flex items-center justify-between gap-2 font-mono text-[12px]">
                <code className="text-[#f2efe9] truncate">{style.file}</code>
                {style.tier === 'MIT' ? (
                  <a
                    href={`/gallery/index.html#${style.id}`}
                    className="font-semibold text-[#38bdf8] hover:underline shrink-0"
                  >
                    Preview &rarr;
                  </a>
                ) : (
                  <a
                    href="/pricing/"
                    className="font-semibold text-[#ff7158] hover:underline shrink-0"
                  >
                    Pro Plan &rarr;
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="rounded-[6px] border border-[#252d3a] bg-[#11151b] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold uppercase tracking-[0.03em] text-[17px] text-[#f2efe9]">
            Extract any external prompt from Futurepedia AI Style Atlas
          </h2>
          <p className="mt-1 text-[13.5px] text-[#a8b3c2]">
            Save any style prompt into{' '}
            <code className="font-mono text-[12.5px] text-[#38bdf8]">prompts/&lt;style&gt;.md</code>{' '}
            and run{' '}
            <code className="font-mono text-[12.5px] text-[#38bdf8]">
              bun run setup-style prompts/&lt;style&gt;.md --register
            </code>
            .
          </p>
        </div>
        <a
          href={FUTUREPEDIA_ATLAS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-[4px] border border-[#364152] bg-[#161b23] hover:bg-[#1c232d] hover:border-[#a8b3c2] font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-[#f2efe9] shrink-0"
        >
          Visit AI Style Atlas &rarr;
        </a>
      </div>
    </div>
  );
}
