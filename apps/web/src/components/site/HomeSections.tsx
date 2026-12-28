'use client';

import { useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { useCopyFeedback } from '@/hooks/useCopyFeedback';
import { CANONICAL_EXAMPLES, MIT_STYLE_COUNT } from './siteMetrics';
import { MIT_STYLES } from './styleCatalog';
import { CLI_CATEGORIES, CLI_COMMANDS, CliCategory } from './cliCatalog';

const FEATURED_STYLE_IDS = [
  'manga',
  'blueprint',
  'risograph',
  'tech-glow',
  'editorial-map',
  'clay-iso',
  'brutalist',
  'circuit-pcb',
  'data-chart',
];

const PIPELINE_STEPS = [
  {
    step: 'Step 1',
    title: 'Brief, Style & Facts',
    detail:
      'Pick one of 32 built-in style engines or extract an AI Style Atlas prompt. Pull real wording and numbers straight from your repo or brief.',
    artifact: 'prompts/<style>.md',
  },
  {
    step: 'Step 2',
    title: 'HTML Canvas Storyboard Gate',
    detail:
      'Generate a browser storyboard with one live Canvas panel per beat plus spoken narration timing (~2.2 words/s) and wait for review.',
    artifact: 'storyboard.html',
  },
  {
    step: 'Step 3',
    title: 'Deterministic Code + Audio',
    detail:
      'Write visuals.js (draw(ctx, W, H, t)), score.js (k.sfx + Web Audio), and shared timing.js so picture and sound move together in Git.',
    artifact: 'visuals.js · score.js · timing.js',
  },
  {
    step: 'Step 4',
    title: 'Lint Stills & Export -14 LUFS MP4',
    detail:
      'Check safe zones and text bounds (bun run lint-stills), render 16:9 / 9:16 / 1:1 MP4s mastered to -14 LUFS, and schedule to 6 channels.',
    artifact: 'out/<id>.mp4',
  },
];

export function HomeSections() {
  const [selectedCategory, setSelectedCategory] = useState<CliCategory>('All');
  const { copiedKey: copiedCmd, copy: copyCommand } = useCopyFeedback(1600);

  const featuredStyles = FEATURED_STYLE_IDS.map((id) =>
    MIT_STYLES.find((s) => s.id === id)
  ).filter((s): s is NonNullable<typeof s> => Boolean(s));

  const visibleCommands =
    selectedCategory === 'All'
      ? CLI_COMMANDS
      : CLI_COMMANDS.filter((c) => c.category === selectedCategory);

  return (
    <div className="relative z-10 text-[#f2efe9]">
      {/* How Video-as-Code Works */}
      <section className="border-t border-[#252d3a] py-16 md:py-20 bg-[#11151b]">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display font-bold uppercase tracking-[0.02em] text-2xl md:text-3xl text-[#f2efe9]">
              How video-as-code works from prompt to PR
            </h2>
            <p className="mt-3 text-[15px] md:text-base text-[#a8b3c2] leading-relaxed">
              Every frame is a pure function of time{' '}
              <code className="font-mono text-[13px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
                t
              </code>{' '}
              and every sound cue is bound to a shared timing table—so changing a beat shifts visuals, narration, captions, and SFX together.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PIPELINE_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-bold uppercase tracking-[0.03em] text-[16px] text-[#f2efe9]">
                      {item.title}
                    </h3>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] px-2 py-0.5 rounded-[2px] bg-[rgba(56,189,248,0.14)] border border-[rgba(56,189,248,0.4)] text-[#38bdf8] shrink-0">
                      {item.step}
                    </span>
                  </div>
                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#a8b3c2]">
                    {item.detail}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#252d3a] font-mono text-[11.5px] text-[#f2efe9] truncate">
                  {item.artifact}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured 32 Style Engines */}
      <section className="border-t border-[#252d3a] py-16 md:py-20 bg-[#0b0d10]">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display font-bold uppercase tracking-[0.02em] text-2xl md:text-3xl text-[#f2efe9]">
                {MIT_STYLE_COUNT} built-in Canvas 2D style engines
              </h2>
              <p className="mt-3 text-[15px] md:text-base text-[#a8b3c2] leading-relaxed">
                Zero external video-stock dependencies. Each engine exports deterministic helpers, paired SOUND.kit macros, and self-hosted OFL fonts. Test all {MIT_STYLE_COUNT} live right in your browser.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="/styles/"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[4px] border border-[#364152] bg-[#161b23] hover:bg-[#1c232d] hover:border-[#a8b3c2] font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-[#f2efe9] transition-colors"
              >
                Browse All {MIT_STYLE_COUNT} Styles
              </a>
              <a
                href="/gallery/index.html"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[4px] bg-[#ff4d2e] hover:bg-[#ff6448] border border-[#ff4d2e] font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-[#0b0d10] transition-colors"
              >
                <span>Open Style Playground</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredStyles.map((style) => (
              <div
                key={style.id}
                className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 flex flex-col justify-between hover:border-[#364152] transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-bold uppercase tracking-[0.03em] text-[17px] text-[#f2efe9]">
                      {style.name}
                    </h3>
                    <div className="flex items-center gap-1 pt-1 shrink-0" aria-label="Color palette swatches">
                      {style.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="w-3.5 h-3.5 rounded-[2px] border border-[#364152]"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#8592a4]">
                    {style.family}
                  </p>
                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#a8b3c2]">
                    {style.summary}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#252d3a] flex items-center justify-between gap-2 font-mono text-[12px]">
                  <code className="text-[#f2efe9] bg-[#0d1015] border border-[#252d3a] px-2 py-0.5 rounded-[2px]">
                    window.{style.global}
                  </code>
                  <a
                    href={`/gallery/index.html#${style.id}`}
                    className="font-semibold text-[#38bdf8] hover:underline transition-colors"
                  >
                    Live Preview &rarr;
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Canonical Examples */}
      <section id="examples" className="border-t border-[#252d3a] py-16 md:py-20 bg-[#11151b]">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display font-bold uppercase tracking-[0.02em] text-2xl md:text-3xl text-[#f2efe9]">
              Canonical compositions shipped in the repo
            </h2>
            <p className="mt-3 text-[15px] md:text-base text-[#a8b3c2] leading-relaxed">
              Every example in{' '}
              <code className="font-mono text-[13px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
                examples/tutorial/src/videos/
              </code>{' '}
              renders deterministically from source across desktop, vertical Shorts, and square feeds.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {CANONICAL_EXAMPLES.map((ex) => (
              <div
                key={ex.id}
                className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-bold uppercase tracking-[0.03em] text-[17px] text-[#f2efe9]">
                      {ex.title}
                    </h3>
                    <span className="font-mono text-[11.5px] font-semibold text-[#ffb020] tabular-nums shrink-0 pt-0.5">
                      {ex.durationSec}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#8592a4]">
                    <span className="font-mono font-semibold text-[#38bdf8]">{ex.id}</span> &middot;{' '}
                    {ex.styleName} &middot; {ex.audioSummary}
                  </p>
                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#a8b3c2]">
                    {ex.summary}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {ex.aspects.map((aspectLabel) => (
                      <span
                        key={aspectLabel}
                        className="px-2 py-0.5 rounded-[2px] bg-[#0d1015] border border-[#252d3a] font-mono text-[11px] text-[#a8b3c2]"
                      >
                        {aspectLabel}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#252d3a] flex items-center justify-between gap-2">
                  <code className="font-mono text-[11.5px] text-[#f2efe9] truncate">
                    $ {ex.renderCmd}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyCommand(`ex:${ex.id}`, ex.renderCmd)}
                    aria-label={`Copy command for ${ex.id}`}
                    className="shrink-0 p-1.5 rounded-[4px] border border-transparent text-[#8592a4] hover:text-[#f2efe9] hover:border-[#252d3a] hover:bg-[#0d1015] transition-colors"
                  >
                    {copiedCmd === `ex:${ex.id}` ? (
                      <Check className="w-4 h-4 text-[#b8ff3b]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CLI & Studio Capabilities */}
      <section className="border-t border-[#252d3a] py-16 md:py-20 bg-[#0b0d10]">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display font-bold uppercase tracking-[0.02em] text-2xl md:text-3xl text-[#f2efe9]">
                CLI scripts &amp; local Broadcast Studio
              </h2>
              <p className="mt-3 text-[15px] md:text-base text-[#a8b3c2] leading-relaxed">
                Run headless renders, still linting, TTS word timing, AI/procedural music beds, and Safe-Mode 6-platform scheduling from the terminal or the visual Kanban dashboard (
                <code className="font-mono text-[13px] bg-[#161b23] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
                  bun run ui
                </code>
                ).
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Filter CLI commands"
            className="mt-8 inline-flex flex-wrap gap-1.5 rounded-[4px] border border-[#252d3a] bg-[#11151b] p-1"
          >
            {CLI_CATEGORIES.map((cat) => {
              const active = cat === selectedCategory;
              return (
                <button
                  key={cat}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-[2px] font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] border transition-colors ${
                    active
                      ? 'bg-[rgba(255,77,46,0.14)] border-[rgba(255,77,46,0.45)] text-[#f2efe9]'
                      : 'border-transparent text-[#8592a4] hover:text-[#f2efe9] hover:bg-white/[0.04]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleCommands.map((entry) => (
              <div
                key={entry.command}
                className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-mono font-semibold text-[13.5px] text-[#f2efe9]">
                      {entry.command}
                    </code>
                    <span
                      className={`px-2 py-0.5 rounded-[2px] font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] border ${
                        entry.license === 'PRO'
                          ? 'bg-[rgba(255,77,46,0.14)] border-[rgba(255,77,46,0.45)] text-[#ff7158]'
                          : 'bg-[rgba(184,255,59,0.12)] border-[rgba(184,255,59,0.45)] text-[#b8ff3b]'
                      }`}
                    >
                      {entry.license}
                    </span>
                  </div>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-[#a8b3c2]">
                    {entry.summary}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 rounded-[4px] border border-[#252d3a] bg-[#0d1015] px-3 py-2 text-[#f2efe9]">
                  <code className="font-mono text-[12px] truncate">$ {entry.example}</code>
                  <button
                    type="button"
                    onClick={() => copyCommand(`cmd:${entry.command}`, entry.example)}
                    aria-label={`Copy ${entry.example}`}
                    className="shrink-0 p-1 rounded-[2px] text-[#8592a4] hover:text-[#f2efe9] transition-colors"
                  >
                    {copiedCmd === `cmd:${entry.command}` ? (
                      <Check className="w-3.5 h-3.5 text-[#b8ff3b]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dual-Track Closing CTA */}
      <section className="border-t border-[#252d3a] py-16 md:py-20 bg-[#0b0d10]">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="rounded-[6px] border border-[#364152] bg-[#11151b] shadow-deck p-8 md:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl">
              <h2 className="font-display font-bold uppercase tracking-[0.02em] text-2xl md:text-3xl text-[#f2efe9]">
                Start free in Git, or ship an agency ad matrix in 48 hours
              </h2>
              <p className="mt-3 text-[15px] text-[#a8b3c2] leading-relaxed">
                Clone the MIT skill for unlimited local product explainers and Shorts, or adopt{' '}
                <code className="font-mono text-[13px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
                  @code-motion/pro
                </code>{' '}
                for Multi-Brand Kits, 5 commercial ad blueprints, and client approval bundles.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="/ide/"
                className="inline-flex items-center justify-center px-5 py-3 rounded-[4px] bg-[#ff4d2e] hover:bg-[#ff6448] border border-[#ff4d2e] font-mono text-[12px] font-semibold uppercase tracking-[0.06em] text-[#0b0d10] transition-colors"
              >
                Install Free MIT Skill
              </a>
              <a
                href="/pricing/"
                className="inline-flex items-center justify-center px-5 py-3 rounded-[4px] bg-[#161b23] hover:bg-[#1c232d] border border-[#364152] hover:border-[#a8b3c2] font-mono text-[12px] font-semibold uppercase tracking-[0.06em] text-[#f2efe9] transition-colors"
              >
                Pro &amp; ฿15k Sprint
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
