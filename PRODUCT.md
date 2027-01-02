# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

apps/web/ using Next.js static export (`output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`) + Tailwind CSS + TypeScript, with synced zero-backend 32-style Canvas gallery (`/gallery/index.html`)

## Users

1. **Developers & AI-Native Creators:** Engineers and technical founders working inside Claude Code, Codex, Cursor, OpenCode, or Antigravity who want reproducible product launch trailers, animated explainers, technical documentaries, and social Shorts authored as deterministic JavaScript (`visuals.js`, `score.js`, `timing.js`) and versioned in Git rather than locked in timeline video editors.
2. **Performance Marketing & Creative Agencies (1–3 Seat Boutiques in Thailand/SEA & Global):** Lean performance teams running multi-hook × multi-aspect paid social creative matrices (Meta Reels, TikTok Ads, YouTube Shorts/In-Stream) using Code Motion Pro (`@code-motion/pro`) CSV batch compilation, multi-brand kits, and client review bundles.

## Product Purpose

Official showcase, multi-harness install hub, 32-style directory, 47-resource UI Interaction Library (`/resources/`), live zero-backend Canvas style playground (`/gallery/index.html`), and Code Motion Pro / Agency Sprint pricing site (`apps/web/`) for the **Code Motion** ecosystem (`code-motion-skill` + `code-motion-pro`). Visitors can inspect how pure-function Canvas 2D + Web Audio renders to `-14 LUFS` MP4 via Remotion, install the MIT skill in minutes, test all 32 built-in visual styles and 47 UI micro-interaction motifs live in the browser, or upgrade to Code Motion Pro (`$39/mo` Solo Pro, `$99/mo` Agency) or book the `฿15,000` Thai/SEA 48-Hour Agency Pilot Sprint.

## Positioning

Code-authored video production where every frame is a pure deterministic function `draw(ctx, W, H, t)` and every sound is synthesized or beat-synced in `score(k)`, paired with 32 MIT-licensed Canvas 2D style engines, word-timed kinetic captions, automated still/safe-zone linting, and multi-platform social scheduling. Unlike timeline-based NLE editors or black-box AI video generators, the entire video lives in Git as inspectable, diffable, deterministic code that can be reviewed in a PR and re-rendered identically at `16:9`, `9:16`, or `1:1`.

## Operating Context

- **Living MIT Core Track (`code-motion-skill`, `v0.7.14` baseline upon `stage` merge; `v0.7.13` tagged):** Installed into Claude Code, Codex, Cursor, OpenCode, or Antigravity via `skills/code-motion/SKILL.md` and run locally with Bun + Remotion (`examples/tutorial/`) plus the local Code Motion Studio dashboard (`bun run ui` at `http://127.0.0.1:4310`) and Remotion Studio (`bun run studio` at `http://localhost:3000`), including `VIDEO.md` interop (`videomd`) and `MonthlyUsageView` budget caps on `stage`.
- **Commercial Track (`code-motion-pro`):** Private commercial plugin (`@code-motion/pro`) integrating cleanly into any Living MIT Core (`v0.7.13+`) checkout via `CODE_MOTION_PROJECTS_DIR`, adding `cm-pro` CLI, Multi-Brand Kits (`brand.json`), 5 Commercial Ad Blueprints, 3 Pro-only ad styles, CSV-to-Matrix compiler, `review.html` + `ad-copy.csv` Ad-Manager Delivery Bundles, and Cloudflare Worker + Stripe license validation.
- **Website Runtime:** Pure static export (`apps/web/`) with zero backend API, auth, or database; live Stripe checkout and sprint booking links read from `NEXT_PUBLIC_CHECKOUT_SOLO_URL`, `NEXT_PUBLIC_CHECKOUT_AGENCY_URL`, and `NEXT_PUBLIC_SPRINT_CONTACT_URL` with an honest GitHub / waitlist fallback (`#get-pro`) when unset.

## Capabilities and Constraints

- **Confirmed MIT Capabilities:** 32 pure Canvas 2D style engines (`src/style/registry.js`), 47 deterministic UI micro-interaction motifs across 6 collections (`src/lib/motionKit.js` / `window.MOTION_KIT`, curated from `zer0th.pages.dev` and showcased at `/resources/`), 13 self-hosted OFL fonts (`examples/tutorial/public/fonts/`), offline Natural Earth 110m vector cartography (`window.MAP`), hybrid `mapcast` 3D satellite/globe/choropleth clips, word-timed `KineticCaptions` (6 themes, Edge TTS / ElevenLabs / Paxa Labs), procedural 9-preset + AI music (`music.ts` with ACE-Step 1.5, Gemini Lyria, ElevenLabs Music), automated `-14 LUFS` / `-1.5 dBTP` loudness normalization (`audio-polish.ts`), visual safe-zone & text-clipping still linter (`bun run lint-stills`), dedicated high-CTR thumbnails (`bun run thumbnail`), 6-platform syndication CLI (YouTube, Instagram, Facebook, TikTok, X, LinkedIn), and YouTube re-boost (`bun run reboost:yt`).
- **Confirmed Pro Capabilities:** `$39/mo` Solo Pro (1 seat, 300 monthly Phase 2 Cloud/MCP credits on launch), `$99/mo` Agency (up to 3 seats, 1,200 monthly Phase 2 Cloud/MCP credits on launch), `฿15,000` Thai/SEA 48-Hour Agency Pilot Sprint (12–18 rendered ad variants across 3 hooks × 2–3 aspects, PromptPay / Thai bank transfer, 100% credited toward `฿35,000–฿50,000/mo` retainer), 3 Pro styles (`flash-sale-commerce`, `before-after-split`, `social-proof-card`), and 5 commercial blueprints (`flash-sale`, `before-after`, `social-proof`, `us-vs-them`, `saas-launch`).
- **Licensing & Technical Transparency:** Remotion permits free commercial use for teams of up to 3 members; organizations with 4+ employees running Remotion locally require a BYO Remotion Company License in Phase 1 until the Phase 2 Playwright + `ffmpeg` deterministic Canvas renderer ships.
- **Language Policy:** English primary across all routes (`/`, `/ide/`, `/styles/`, `/resources/`, `/pricing/`, `/feedback/`, `/privacy/`, `/terms/`, `/gallery/index.html`) with bilingual EN / ภาษาไทย details on the Thai/SEA 48-Hour Agency Pilot Sprint section of `/pricing/`.

## Brand Commitments

- **Brand Name:** Code Motion (`code-motion`, `code-motion-skill`, `@code-motion/pro`).
- **MIT vs. Commercial Boundary:** Never misrepresent private `code-motion-pro` code as MIT, and never lock the 32 Living MIT Core style engines (`v0.7.14` baseline) or core `SKILL.md` behind a paywall.
- **Zero-Backend Style Playground:** Keep the interactive 32-style Canvas gallery synced at `/gallery/index.html` (`apps/web/scripts/sync-gallery.mjs`).
- **Visual Benchmark (Standing Canon Commitment):** Clean developer-product craft on light surfaces calibrated alongside **Remotion (`remotion.dev`)**, **Linear / Vercel** developer clarity, **CircuitLab (`circuit-lab/apps/web`)** dual-track install/playground/pricing architecture, and **Raycast / Tailwind CSS** crisp light-mode execution with dense interactive previews.

## Evidence on Hand

- MIT Repository: `https://github.com/3lVv0w/code-motion-skill` (Living MIT Core `v0.7.14` baseline upon `stage` merge; `v0.7.13` tagged, `README.md`, `skills/code-motion/SKILL.md`, `skills/code-motion/REFERENCE.md`, `videomd`, `MonthlyUsageView`).
- Monetization & Pro Spec: `docs/skill-monetization-plan.md` and sibling `code-motion-pro/README.md`.
- 32 MIT Style Engines & Prompt Templates: `examples/tutorial/src/style/registry.js` and `prompts/*.md`.
- 47-Resource UI Interaction Library & Deterministic Primitives: `docs/interaction-library-zer0th.md`, `examples/tutorial/src/lib/motionKit.js` (`window.MOTION_KIT`), and `apps/web/src/app/resources/`.
- Live Style Gallery Source: `examples/tutorial/style-gallery.html` + 13 self-hosted OFL fonts in `examples/tutorial/public/fonts/`.
- 4 Tracked Canonical Examples: `tutorial` (1280×720 / 34.0s, Manga Page), `launch` (1920×1080 / 32.77s, Product Launch Reveal), `suez-story` (1280×720 / 27.0s, Editorial Map), and `asia-gdp-map` (1280×720 / 24.0s, Hybrid `mapcast` + Editorial Map).
- CLI Scripts: `examples/tutorial/package.json` (`render`, `stills`, `lint-stills`, `thumbnail`, `voiceover-beats`, `music`, `variants`, `mapcast`, `generate`, `pipeline`, `reboost:yt`, `ui`, `studio`, `verify`).
- **Absences (must never be fabricated):** No customer logos, no agency testimonials, no user/download/view counts, no invented ROAS/CTR benchmarks, and no live Stripe checkout URLs unless supplied via build-time environment variables.

## Product Principles

1. **Deterministic Code First:** Frames and audio are pure functions of time in Git, not opaque timelines.
2. **Honest Open-Core Boundary:** Clear separation between free-forever Living MIT Core tools (`v0.7.14` baseline) and commercial `code-motion-pro` / Cloud automation.
3. **Verifiable Craft:** Showcase live Canvas 2D engines, exact CLI commands, and real specs without synthetic testimonials or hype metrics.
4. **Transparency on Licensing & Checkout:** State Remotion team-size rules and checkout/waitlist status plainly.
