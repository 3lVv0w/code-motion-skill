'use client';

import { useState } from 'react';
import { Check, Copy, ExternalLink, Terminal } from 'lucide-react';
import { useCopyFeedback } from '@/hooks/useCopyFeedback';
import { GITHUB_REPO_URL } from './siteMetrics';

type HarnessId = 'antigravity' | 'claude' | 'codex' | 'cursor' | 'cli';
type OsMode = 'unix' | 'windows';

interface InstallStep {
  title: string;
  description: string;
  unixCode: string;
  windowsCode: string;
}

interface HarnessSpec {
  id: HarnessId;
  label: string;
  summary: string;
  highlights: string[];
  steps: InstallStep[];
}

const HARNESS_SPECS: HarnessSpec[] = [
  {
    id: 'antigravity',
    label: 'Antigravity',
    summary:
      'Add the code-motion skill into Antigravity so your agent reads SKILL.md, builds HTML storyboards for approval, and renders MP4s with Bun + Remotion.',
    highlights: [
      'Reads skills/code-motion/SKILL.md and REFERENCE.md gates automatically',
      'Preview frame-by-frame in Remotion Studio (localhost:3000) or Studio UI (127.0.0.1:4310)',
      'Auto-detects Antigravity / Gemini platform badge for #buildwithgemini overlays',
    ],
    steps: [
      {
        title: '1. Clone code-motion-skill and install engine dependencies',
        description: 'Requires Bun 1.x+ and Git.',
        unixCode: `git clone ${GITHUB_REPO_URL}.git
cd code-motion-skill/examples/tutorial
bun install`,
        windowsCode: `git clone ${GITHUB_REPO_URL}.git
cd code-motion-skill\\examples\\tutorial
bun install`,
      },
      {
        title: '2. Link the skill into Antigravity global skills',
        description: 'Makes /code-motion available across any local workspace.',
        unixCode: `mkdir -p ~/.gemini/config/skills
ln -sfn "$(pwd)/../../skills/code-motion" ~/.gemini/config/skills/code-motion`,
        windowsCode: `New-Item -ItemType Directory -Force "$env:USERPROFILE\\.gemini\\config\\skills" | Out-Null
cmd /c mklink /J "$env:USERPROFILE\\.gemini\\config\\skills\\code-motion" "$((Resolve-Path '..\\..\\skills\\code-motion').Path)"`,
      },
      {
        title: '3. Verify rendering and open Code Motion Studio',
        description: 'Verify TypeScript, unit tests, fonts, and launch the local Studio UI.',
        unixCode: `bun run verify tutorial
bun run ui`,
        windowsCode: `bun run verify tutorial
bun run ui`,
      },
    ],
  },
  {
    id: 'claude',
    label: 'Claude Code',
    summary:
      'Use code-motion directly inside Claude Code or Claude Desktop. Claude inspects your repository, writes an HTML storyboard first, and compiles visuals.js + score.js.',
    highlights: [
      'Works from project .claude/skills/ or user ~/.claude/skills/',
      'Deterministic Canvas 2D + Web Audio rendered headless via Remotion',
      'Optional prompts/claude-desktop-prompt.md for chat-driven workflows',
    ],
    steps: [
      {
        title: '1. Clone and install dependencies',
        description: 'Install Remotion bundler/renderer and TTS tooling.',
        unixCode: `git clone ${GITHUB_REPO_URL}.git
cd code-motion-skill/examples/tutorial
bun install`,
        windowsCode: `git clone ${GITHUB_REPO_URL}.git
cd code-motion-skill\\examples\\tutorial
bun install`,
      },
      {
        title: '2. Install into Claude Code skills',
        description: 'Symlink or copy skills/code-motion into ~/.claude/skills.',
        unixCode: `mkdir -p ~/.claude/skills
ln -sfn "$(pwd)/../../skills/code-motion" ~/.claude/skills/code-motion`,
        windowsCode: `New-Item -ItemType Directory -Force "$env:USERPROFILE\\.claude\\skills" | Out-Null
Copy-Item -Recurse -Force "..\\..\\skills\\code-motion" "$env:USERPROFILE\\.claude\\skills\\code-motion"`,
      },
      {
        title: '3. Start a new video from prompt or CLI',
        description: 'Ask Claude for a trailer or run the interactive generator.',
        unixCode: `bun run generate --topic "Why GPS Needs Einstein's Relativity" --style flat-science
bun run render tutorial`,
        windowsCode: `bun run generate --topic "Why GPS Needs Einstein's Relativity" --style flat-science
bun run render tutorial`,
      },
    ],
  },
  {
    id: 'codex',
    label: 'Codex',
    summary:
      'Configure OpenAI Codex CLI or desktop agent to follow skills/code-motion/SKILL.md and execute Bun + ffmpeg + Remotion commands cleanly.',
    highlights: [
      'Full access to all 32 MIT style engines and prompt templates',
      'Automated lint-stills check catches overflow before full MP4 renders',
      'Multi-aspect variants (--aspect 16:9, 9:16, 1:1) from one timing table',
    ],
    steps: [
      {
        title: '1. Clone repository and install packages',
        description: 'Set up the tutorial Remotion engine and font assets.',
        unixCode: `git clone ${GITHUB_REPO_URL}.git
cd code-motion-skill/examples/tutorial
bun install`,
        windowsCode: `git clone ${GITHUB_REPO_URL}.git
cd code-motion-skill\\examples\\tutorial
bun install`,
      },
      {
        title: '2. Register the skill in Codex home',
        description: 'Expose skills/code-motion to Codex sessions.',
        unixCode: `mkdir -p ~/.codex/skills
ln -sfn "$(pwd)/../../skills/code-motion" ~/.codex/skills/code-motion`,
        windowsCode: `New-Item -ItemType Directory -Force "$env:USERPROFILE\\.codex\\skills" | Out-Null
Copy-Item -Recurse -Force "..\\..\\skills\\code-motion" "$env:USERPROFILE\\.codex\\skills\\code-motion"`,
      },
      {
        title: '3. Render and inspect stills',
        description: 'Extract contact frames and normalize output to -14 LUFS.',
        unixCode: `bun run lint-stills tutorial
bun run render tutorial`,
        windowsCode: `bun run lint-stills tutorial
bun run render tutorial`,
      },
    ],
  },
  {
    id: 'cursor',
    label: 'Cursor & OpenCode',
    summary:
      'Point Cursor Rules or OpenCode directly at skills/code-motion/SKILL.md inside any project workspace so your editor writes reproducible video code.',
    highlights: [
      'Zero proprietary editor lock-in: plain Markdown skill + Bun CLI',
      'All personal projects stay gitignored under projects/<id>/',
      'Reviewable diffs on visuals.js, score.js, and timing.js',
    ],
    steps: [
      {
        title: '1. Clone and bootstrap dependencies',
        description: 'Works inside any workspace folder.',
        unixCode: `git clone ${GITHUB_REPO_URL}.git
cd code-motion-skill/examples/tutorial
bun install`,
        windowsCode: `git clone ${GITHUB_REPO_URL}.git
cd code-motion-skill\\examples\\tutorial
bun install`,
      },
      {
        title: '2. Reference SKILL.md & REFERENCE.md',
        description: 'Mention @skills/code-motion/SKILL.md in Cursor or copy into .cursor/skills/.',
        unixCode: `mkdir -p ../../.cursor/skills
cp -R ../../skills/code-motion ../../.cursor/skills/code-motion`,
        windowsCode: `New-Item -ItemType Directory -Force "..\\..\\.cursor\\skills" | Out-Null
Copy-Item -Recurse -Force "..\\..\\skills\\code-motion" "..\\..\\.cursor\\skills\\code-motion"`,
      },
      {
        title: '3. Preview styles and scrub timelines',
        description: 'Open Remotion Studio or the standalone 32-style gallery.',
        unixCode: `bun run studio`,
        windowsCode: `bun run studio`,
      },
    ],
  },
  {
    id: 'cli',
    label: 'Standalone Bun CLI',
    summary:
      'Drive the entire video pipeline directly from your shell: generate explainers, synthesize TTS + music, lint safe zones, render MP4s, and schedule uploads.',
    highlights: [
      'Single-command project generator (bun run generate --topic "...")',
      'Visual Kanban Studio UI at http://127.0.0.1:4310 (bun run ui)',
      'Autonomous queue runner (bun run pipeline) and 6-platform scheduler',
    ],
    steps: [
      {
        title: '1. Install Bun and clone the repo',
        description: 'Install dependencies inside examples/tutorial.',
        unixCode: `git clone ${GITHUB_REPO_URL}.git
cd code-motion-skill/examples/tutorial
bun install`,
        windowsCode: `git clone ${GITHUB_REPO_URL}.git
cd code-motion-skill\\examples\\tutorial
bun install`,
      },
      {
        title: '2. Render a canonical example',
        description: 'Produces out/tutorial.mp4 normalized to -14 LUFS.',
        unixCode: `bun run render tutorial
bun run variants tutorial --aspects all`,
        windowsCode: `bun run render tutorial
bun run variants tutorial --aspects all`,
      },
      {
        title: '3. Launch Code Motion Studio UI',
        description: 'Manage projects, trigger renders, and inspect analytics locally.',
        unixCode: `bun run ui`,
        windowsCode: `bun run ui`,
      },
    ],
  },
];

const WORKFLOW_GATES = [
  '1. Brief (topic, length, aspect, voice, brand)',
  '2. Style Prompt (pick from 32 engines or AI Style Atlas)',
  '3. Facts (pull real numbers & copy from repo/docs)',
  '4. HTML Storyboard (approve canvas panels + narration first)',
  '5. Build (timing.js + visuals.js + score.js + narration.json)',
  '6. Lint & Preview (bun run lint-stills + Studio check)',
  '7. Render & Thumbnail (-14 LUFS MP4 + dedicated cover)',
  '8. Ship (commit code to Git; Safe-Mode social schedule)',
];

export function IdeInstallHub() {
  const [activeHarness, setActiveHarness] = useState<HarnessId>('antigravity');
  const [osMode, setOsMode] = useState<OsMode>('unix');
  const { copiedKey: copiedId, copy: handleCopy } = useCopyFeedback(1600);

  const currentSpec =
    HARNESS_SPECS.find((item) => item.id === activeHarness) ?? HARNESS_SPECS[0];

  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 md:px-6 py-12 md:py-16 space-y-12 text-[#f2efe9]">
      <div className="max-w-3xl">
        <h1 className="font-display font-bold uppercase tracking-[0.02em] text-3xl md:text-4xl text-[#f2efe9]">
          Install Code Motion in your coding agent or CLI
        </h1>
        <p className="mt-3 text-[15px] md:text-base text-[#a8b3c2] leading-relaxed">
          The MIT-licensed skill (
          <code className="font-mono text-[13px] bg-[#161b23] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
            skills/code-motion/SKILL.md
          </code>
          ) works with any agent that reads Markdown and executes Bun shell commands. Choose your harness below.
        </p>
      </div>

      {/* Harness + OS Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#252d3a] pb-4">
        <div
          role="tablist"
          aria-label="Select AI harness"
          className="inline-flex flex-wrap gap-1.5 rounded-[4px] border border-[#252d3a] bg-[#11151b] p-1"
        >
          {HARNESS_SPECS.map((item) => {
            const active = item.id === activeHarness;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveHarness(item.id)}
                className={`px-3.5 py-1.5 rounded-[2px] font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] border transition-colors ${
                  active
                    ? 'bg-[rgba(255,77,46,0.14)] border-[rgba(255,77,46,0.45)] text-[#f2efe9]'
                    : 'border-transparent text-[#8592a4] hover:text-[#f2efe9] hover:bg-white/[0.04]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <fieldset className="inline-flex rounded-[4px] border border-[#252d3a] bg-[#11151b] p-1 self-start min-w-0 m-0">
          <legend className="sr-only">Operating system</legend>
          <button
            type="button"
            aria-pressed={osMode === 'unix'}
            onClick={() => setOsMode('unix')}
            className={`px-3 py-1 rounded-[2px] font-mono text-[11.5px] font-semibold uppercase tracking-[0.04em] transition-colors ${
              osMode === 'unix'
                ? 'bg-[#1c232d] text-[#f2efe9] border border-[#364152]'
                : 'text-[#8592a4] hover:text-[#f2efe9] border border-transparent'
            }`}
          >
            macOS / Linux
          </button>
          <button
            type="button"
            aria-pressed={osMode === 'windows'}
            onClick={() => setOsMode('windows')}
            className={`px-3 py-1 rounded-[2px] font-mono text-[11.5px] font-semibold uppercase tracking-[0.04em] transition-colors ${
              osMode === 'windows'
                ? 'bg-[#1c232d] text-[#f2efe9] border border-[#364152]'
                : 'text-[#8592a4] hover:text-[#f2efe9] border border-transparent'
            }`}
          >
            Windows PowerShell
          </button>
        </fieldset>
      </div>

      {/* Active Harness Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-6 space-y-5">
          <div>
            <h2 className="font-display font-bold uppercase tracking-[0.03em] text-xl text-[#f2efe9]">
              {currentSpec.label}
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#a8b3c2]">
              {currentSpec.summary}
            </p>
          </div>
          <ul className="space-y-2.5 text-[13.5px] text-[#f2efe9]">
            {currentSpec.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#b8ff3b] shrink-0 mt-0.5" />
                <span className="text-[#a8b3c2]">{h}</span>
              </li>
            ))}
          </ul>
          <div className="pt-4 border-t border-[#252d3a] flex flex-col gap-2.5">
            <a
              href="/gallery/index.html"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#ff4d2e] hover:bg-[#ff6448] border border-[#ff4d2e] font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#0b0d10] transition-colors"
            >
              Open 32-Style Playground
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[4px] border border-[#364152] bg-[#11151b] hover:bg-[#1c232d] hover:border-[#a8b3c2] font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#f2efe9] transition-colors"
            >
              View Repository on GitHub
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-5">
          {currentSpec.steps.map((step) => {
            const code = osMode === 'unix' ? step.unixCode : step.windowsCode;
            const key = `${currentSpec.id}-${step.title}`;
            return (
              <div
                key={key}
                className="rounded-[6px] border border-[#252d3a] bg-[#161b23] overflow-hidden"
              >
                <div className="p-5 pb-3 border-b border-[#252d3a]">
                  <h3 className="font-display font-bold uppercase tracking-[0.03em] text-[16px] text-[#f2efe9]">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-[13.5px] text-[#a8b3c2]">{step.description}</p>
                </div>
                <div className="relative bg-[#0d1015] text-[#f2efe9] px-5 py-4 font-mono text-[12.5px] leading-relaxed overflow-x-auto">
                  <pre className="pr-10 whitespace-pre">{code}</pre>
                  <button
                    type="button"
                    onClick={() => handleCopy(key, code)}
                    aria-label={`Copy ${step.title}`}
                    className="absolute top-3 right-3 p-1.5 rounded-[4px] border border-[#252d3a] bg-[#161b23] text-[#a8b3c2] hover:text-[#f2efe9] hover:border-[#364152] transition-colors"
                  >
                    {copiedId === key ? (
                      <Check className="w-4 h-4 text-[#b8ff3b]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SKILL.md Workflow Gates & Studio UI */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
        <div className="rounded-[6px] border border-[#252d3a] bg-[#11151b] p-6">
          <h2 className="font-display font-bold uppercase tracking-[0.03em] text-lg text-[#f2efe9]">
            SKILL.md Quality &amp; Storyboard Gates
          </h2>
          <p className="mt-2 text-[13.5px] text-[#a8b3c2] leading-relaxed">
            The skill prevents hallucinated edits by requiring an approved HTML storyboard and automated still linting before final render:
          </p>
          <ol className="mt-4 space-y-2 text-[13px] text-[#f2efe9]">
            {WORKFLOW_GATES.map((gate) => (
              <li
                key={gate}
                className="font-mono text-[12px] bg-[#0d1015] border border-[#252d3a] rounded-[4px] px-3 py-2"
              >
                {gate}
              </li>
            ))}
          </ol>
        </div>

        <div className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display font-bold uppercase tracking-[0.03em] text-lg text-[#f2efe9]">
              Local Code Motion Studio &amp; Remotion Scrubbing
            </h2>
            <p className="mt-2 text-[13.5px] text-[#a8b3c2] leading-relaxed">
              Run{' '}
              <code className="font-mono text-[12px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
                bun run ui
              </code>{' '}
              inside{' '}
              <code className="font-mono text-[12px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
                examples/tutorial/
              </code>{' '}
              to open the local Bun + React Studio dashboard at{' '}
              <code className="font-mono text-[12px] text-[#f2efe9]">http://127.0.0.1:4310</code>.
            </p>
            <ul className="mt-4 space-y-2 text-[13.5px] text-[#a8b3c2]">
              <li>&bull; Kanban Pipeline Board tracking local and tracked projects</li>
              <li>&bull; Live Job Drawer for TTS, lint-stills, renders &amp; media previews</li>
              <li>&bull; Interactive 32-Style Gallery embedded cleanly offline</li>
              <li>&bull; Local-only runtime state (never committed to Git)</li>
            </ul>
          </div>
          <div className="mt-6 pt-4 border-t border-[#252d3a] flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#a8b3c2]">
              <Terminal className="w-4 h-4 text-[#38bdf8]" />
              http://127.0.0.1:4310
            </span>
            <a
              href="/pricing/"
              className="font-mono text-[12.5px] font-semibold text-[#38bdf8] hover:underline"
            >
              Need Pro Ad Matrix CLI? &rarr;
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
