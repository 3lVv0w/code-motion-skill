# Code Motion — 2027 Product, Architecture & Monetization Roadmap

> **Baseline:** `v0.7.14` **Living MIT Core** (January 2027 — upon merging `stage`; `v0.7.13` currently tagged on `main`) — Full-featured, MIT-licensed AI video-as-code engine and broadcast Studio (`studio/`) with:
> - **32 deterministic Canvas 2D style engines** (incl. Emoji Sticker) + **47 UI micro-interaction motifs** (`motionKit.js`), offline/satellite cartography (`mapcast`), kinetic captions, multi-variant batching (`variants.ts`), commercial ad kit (`adKit.js`), Connected TV (`--tv`) 4K preset, and AI/procedural music.
> - **8 TTS engines & Voice Clone Studio**: Edge TTS, ElevenLabs, Paxa Labs, Google Gemini TTS, GCP Chirp 3 HD, OpenAI `gpt-4o-mini-tts`, macOS Say, and **Self-Hosted Local TTS** (`F5-TTS-TH` + Apple Silicon `mlx-audio` Kokoro-82M / **Qwen3-TTS zero-shot English voice cloning**) with `TTS_FALLBACK_CHAIN` and Studio mic recorder/library.
> - **End-to-End Broadcast Studio (`studio/`)**: Live `@remotion/player` preview, managed Remotion Studio with broadcast skin, Content Calendar & scheduling, Services & Credits Budget Hub + **Monthly Usage & Cap Enforcement** (`MonthlyUsageView`, `403 MONTHLY_BUDGET_CAP_REACHED`), Growth Lab + AiPASS LLM advisor, 4-platform Channel Hub (YT/TT/IG/FB), and incremental Cloud Storage Sync (R2/S3/GCS/Google Drive OAuth/Local Mirror).
> - **Publishing, Compliance, Open Interop & Web**: 6-platform syndication CLIs, **4-platform Policy Guardrails** (`lint:policy`, synthetic media disclosures, cross-channel upload ledger, 9-point QA checklist), preflight `static-lint` & 10/10 quality gate, **`VIDEO.md` open-format interop (`videomd` export/import/check/inspect — shipped)**, multi-language YouTube Localizations (`localize:yt`), YPP Monetization Tracker (`track:yt`), YouTube Old-Video Re-Boost (`reboost:yt`), official static showcase website (`apps/web/`), and per-user branding/privacy isolation.
> - **Hardened Modular Foundation**: Route-modularized `studio/server.ts` (`studio/routes/*`), decomposed Studio UI tabs/hooks, global Host-header & SSRF/credential-exfil guards, and sandboxed Local TTS / asset-sync boundaries.
>
> **Operating Model & Guardrails (Solo Founder + AI Agents, 40+ hrs/wk):**
> - **Strict Stage-Gate & Thin-MVP Policy:** All 8 major 2027 bets stay on the roadmap, but each downstream phase unlocks strictly when its prior revenue/traction gate is hit (unmet gates slip cleanly rather than causing parallel overcommit).
> - **Agency Retainer Guardrail:** Cap active done-for-you Thai/SEA retainers at **2–3 concurrent clients (≤ 10 hrs/wk via `cm-pro` automation)**; graduate clients to the `$99/mo` self-serve Agency tier or hire a creative ops contractor once MRR reaches **\$3,000/mo**.
>
> **2027 North Star:** Transform `code-motion-skill` into a **cleanly packaged Living Open-Core & Cloud SaaS business** (`v0.7.14` → `v0.8.0` → `v1.0.0` → `v1.5.0` → `v2.0.0`) serving AI-native creators, SaaS founders, and 1–3 seat performance-marketing agencies globally and in SEA/Thailand.

---

## Strategic Thesis: Living Open-Core + Cloud Flywheel

```mermaid
flowchart LR
  oss["Living MIT Core<br/>(CLI, Skill, Local Studio, 32 Engines, VIDEO.md)"] --> pro["Code Motion Pro<br/>(Ad Matrix CLI, Brand Kits & Pro Ad Styles)"]
  oss --> cloud["Code Motion Cloud<br/>(Hosted MCP/API, Playwright Renderer & Credits)"]
  media["Owned Media Channels<br/>& Case Studies"] --> oss
  pro --> cloud
  cloud --> api["Agency Workspaces &<br/>Gated Style Marketplace"]
```

### Living MIT Core (`v0.7.14+`) vs. Commercial Boundary

Commits in `code-motion-skill` remain permanently MIT under [LICENSE](LICENSE). Unlike a hard feature freeze, **core developer tooling stays alive in MIT** while net-new commercial workflows, paid ad packs, and hosted SaaS infrastructure live in the private **`code-motion-pro`** (`CODE_MOTION_PROJECTS_DIR` plugin architecture) and Phase 2 Cloud repositories (see [docs/skill-monetization-plan.md](docs/skill-monetization-plan.md)):

| Layer | License / Distribution | Included Capabilities |
| :--- | :--- | :--- |
| **Living MIT Core** (`code-motion-skill`) | **MIT (Free Forever)** | Everything in `v0.7.14`: Agent skill (`SKILL.md`), local CLI (`render`, `stills`, `voiceover`, `lint:policy`, `reboost:yt`, `localize:yt`), `VIDEO.md` open-format interop (`videomd`), **32 base style engines**, 47 UI motion motifs (`motionKit.js`), `adKit.js`, `variants.ts`, Local TTS / Voice Clone Lab, local Broadcast Studio (`studio/` + `MonthlyUsageView` caps), `apps/web/`, plus ongoing core CLI/Studio improvements, Q2 **basic structured Beat Editor** (form editing `narration.json`/`timing.js`/captions/`adKit`), and Q2 **thin Hybrid 3D clip-ingest & headless Blender bridge**. |
| **Code Motion Pro** (`code-motion-pro`, private repo) | **Commercial License** (`$39/mo` Solo · `$99/mo` Agency up to 3 seats) | **Multi-Harness Pro Skill + `cm-pro` CLI** (~7k lines built), **Multi-Brand Kits** (`brand.json`), **5 Commercial Ad Blueprints** (`flash-sale`, `before-after`, `social-proof`, `us-vs-them`, `saas-launch`), **3 Pro-Only Commercial Ad Styles** (`flash-sale-commerce`, `before-after-split`, `social-proof-card`), **CSV-to-Matrix batch builder**, **Ad-Manager Delivery Bundle** (`review.html` client approval gallery, `ad-copy.csv`, policy proof sheet), **Pro Studio Matrix UI & Reference-to-Brand Remakes**, and commercial 3D template packs. |
| **Code Motion Cloud** (`app.codemotion.*`, Phase 2 — **Hard Gate: ≥ 2 Paid Pilots OR ≥ \$1,000 MRR**) | **Hosted SaaS + Usage Credits** | **Hosted MCP Server & Render REST API**, zero-royalty **Playwright + `ffmpeg` Canvas renderer**, **Unified Credit Wallet** (`1 Credit = $0.05`, bundling `300` / `1,200` monthly credits automatically for existing `$39` / `$99` Pro/Agency subscribers), **1-Click Managed OAuth** (YouTube + Meta first), Browser Cloud Studio UI, hosted `review.html` client portals, and optional GPU headless Blender workers. |

---

## Immediate 14-Day Revenue Launch Sprint (Jan 2 – Jan 16, 2027)

*Executed **before** any Q1 monorepo or Studio refactor so monetization and real-world agency validation ship immediately:*

1. **Enroll in TH-AI Passport (`aipass.go.th`) Developer Route (Jan 4, 2027):** Complete ThaID / ทางรัฐ e-KYC and claim the free API key before the **Jan 31 / 50,000-key cap** so the live **10M tokens/day** Thailand GPU quota activates on **Feb 1 – Apr 30, 2027** (respecting the 14-day inactivity window).
2. **Merge `stage` & Tag `v0.7.14`:** Cleanly finalize and merge `stage` (`apps/web/`, Emoji Sticker `#32`, preflight `static-lint`, `MonthlyUsageView` budget caps, `videomd`) and tag **`v0.7.14`** as the Living MIT Core baseline.
3. **Initialize Private `code-motion-pro` Git Repo & Render 18 Sample Pilot MP4s:** Commit and push `code-motion-pro` (currently ~7k lines with 0 git commits) to its private GitHub repo, and render the **18 missing MP4s + stills** into `pilot-kit/sample-delivery/videos/` and `stills/` (currently `renderedCount: 0, storyboardCount: 18`).
4. **Deploy Cloudflare Worker + Direct Stripe (Thailand) & Exit Waitlist Mode:** Replace placeholder KV IDs in `code-motion-pro/worker/wrangler.toml`, provision the production KV namespace, Ed25519 signing keys (`DEFAULT_LICENSE_PUBLIC_KEY`), and Direct Stripe (Thailand) webhook/price secrets, deploy the Worker, and configure `NEXT_PUBLIC_CHECKOUT_SOLO_URL`, `NEXT_PUBLIC_CHECKOUT_AGENCY_URL`, and `NEXT_PUBLIC_SPRINT_CONTACT_URL` in `apps/web/`.
5. **Launch Thai/SEA Agency Pilot Outreach:** Pitch 10 boutique performance agencies via Line / Messenger / LinkedIn with live 6–18 variant spec matrices (`review.html` + rendered MP4s) for the **฿15,000 48-Hour Ad Matrix Sprint** (PromptPay / Thai bank transfer, 100% credited toward a ฿35k–฿50k/mo retainer, strictly capped at **2–3 concurrent retainers**).

---

## Quarterly Roadmap (Q1 – Q4 2027)

### Q1 2027 (`v0.8.0`) — Revenue First, Surgical Shared Extraction & OAuth Prep
**Theme:** *Close the first paying pilots and Pro subscribers in the opening weeks, then pay down the exact cross-package, OAuth, and Studio performance seams blocking v1.0.*

#### Already Shipped Entering Q1
- [x] **TH-AI Passport (AiPASS 3.0) OpenAI-Compatible Wrapper:** Native `aipass` LLM provider (`studio/lib/llm.ts`), `OPENAI_BASE_URL` support, JSON-mode retry, `$0` token accounting, and Asia/Bangkok 02:00 ICT daily quota guard.
- [x] **Multi-Engine & Self-Hosted Local TTS Foundation:** Shipped Gemini TTS, GCP Chirp 3 HD, OpenAI TTS, Local TTS (`F5-TTS-TH` + MLX Kokoro/Qwen3-TTS voice cloning), `TTS_FALLBACK_CHAIN`, and Voice Clone Studio.
- [x] **Multi-User Privacy Isolation & Security Hardening (v0.7.10+):** Removed hardcoded personal handles/logos, split `studio/server.ts` into `studio/routes/*`, decomposed `ProjectDrawer`/`SettingsModal`/`App`, enforced global Host-header validation, S3 SSRF/credential-exfil guards, `local-tts-server.py` `VOICES_DIR` containment, and symlink-safe asset sync.
- [x] **`VIDEO.md` Open-Format Interop (MIT Core):** Shipped and tested `bun run videomd export|import|check|inspect` (`examples/tutorial/scripts/videomd.ts`, `videomd-lib.ts`, `tests/videomd.test.ts`).

#### Q1 Engineering & Architecture (Post-14-Day Launch)
- [ ] **Surgical `packages/shared` Extraction (Defer Full Split to Q2):** Extract **only `packages/shared`** — unified `project-paths`, consolidated LLM router (Gemini/Anthropic/OpenAI/AiPASS), `cost`, `tokens`, `types`, shared Google/YouTube/Meta OAuth token helpers, and a **schema-validated Capability & Pricing Catalog** (with commercial flags, `verified.date`, and 90-day CI staleness check) — to break the bidirectional `studio/` ↔ `examples/tutorial/` import cycle without disrupting `code-motion-pro`'s `--mit-repo` bridge. **Defer `packages/core` & `packages/cli` extraction to Q2 `v1.0.0`.**
- [ ] **Toolchain & TypeScript `5.8.x` Consolidation:** Align `typescript` on **`5.8.x`** across `studio/`, `examples/tutorial/` (currently `^7.0.2`), `apps/web/`, and `code-motion-pro/`, and unify `react`, `react-dom`, `@types/react`, and `@types/bun` under a single root `bun.lock` (eliminating `studio/tsconfig.json` path shims).
- [ ] **Targeted Studio Performance & Maintainability:**
  - Replace sync large-file reads (`sha256File` / `pushCloudSync` in `cloud-sync.ts`) with streaming hashing/uploads, replace `execFileSync("ffprobe")` in `local-tts.ts` with async probes, add cross-process lockfile coordination between CLI (`cost.ts`, `discover-topics.ts`) and Studio writes, and add incremental `buildStatePayload()` cache invalidation.
  - Opportunistically split the largest Studio views (`CalendarView.tsx` 1,186L, `VoiceCloneLab.tsx` 1,050L, `ServicesBudgetView.tsx` 1,045L, `ChannelHubModal.tsx` 969L, `MonthlyUsageView.tsx` 916L) into sub-components/hooks as touched.
- [ ] **Motion-Aware Post-Render Visual QA (`verify:video`):** Extend beyond `verify.ts` static checks with deterministic frame-delta checks (frozen frames, blank/black frames, brightness spikes, audio-visual lag) plus optional cached sequential frame inspection.
- [ ] **Close Existing OAuth Gaps & Submit Platform App Reviews:**
  - Wire YouTube OAuth into `studio/routes/oauth.ts` (currently CLI-only loopback `:8085`).
  - Add `instagram_content_publish` and `pages_manage_posts` to `META_DEFAULT_SCOPES` (`studio/lib/meta-auth.ts`) and update `upload-instagram.ts` / `upload-facebook.ts` to read `.meta-token.json` instead of `.env`-only.
  - Submit developer app reviews for **YouTube Data API**, **Meta Graph API (IG/FB)**, **TikTok Content Posting API v2**, **X**, and **LinkedIn** so 1-click managed publishing clears ahead of Q3.
- [ ] **TH-AI Passport Developer Route Activation (Jan 4 – Apr 30, 2027):** Claim key in Jan (`50,000`-key cap); operate live **10M tokens/day** Thailand GPU inference on **Feb 1 – Apr 30, 2027** for ฿0 Thai/EN generation & Growth Lab coaching while tracking the 14-day inactivity limit.

#### Q1 Go-To-Market & Monetization
- [ ] **Thai/SEA Agency Pilot Sprints:** Close 2–3 boutique agencies via ฿15,000 48h sprints (PromptPay) → convert to ฿35k–฿50k/mo retainers (**hard cap: 2–3 concurrent retainers / ≤ 10 hrs/wk**).
- [ ] **Direct Stripe (Thailand) Self-Serve Pro Live:** Activate `$39/mo` Solo Pro & `$99/mo` Agency checkout in `apps/web/` backed by the Cloudflare Worker KV License Gate.
- [ ] **Owned Media Proof Engine:** Publish weekly TH + EN demos (`1 CSV → 18 ad variants`) on X, YouTube, and TikTok with *"Made with Code Motion"* attribution.

**Q1 Exit Gate:** Live `code-motion-pro` + Stripe/Worker checkout, **≥ 2 paid agency pilots OR ≥ \$1,000 MRR** (unlocking Q3 Phase 2), `packages/shared` + TS `5.8.x` landed, and OAuth app reviews submitted.

---

### Q2 2027 (`v1.0.0`) — Public Open-Core Launch, Structured Beat Editor & Thin 3D Seam
**Theme:** *Ship a clean `v1.0.0` CLI + Skill for developers, give creators a thin no-code Beat Editor in Living MIT Studio, and unlock Pro-only agency workflows.*

#### Engineering & Product
- [ ] **Full Workspace Split & `code-motion` v1.0.0 CLI / Skill:** Complete `packages/core` & `packages/cli` extraction (keeping `examples/tutorial` as a thin runnable starter), ship `bunx code-motion init`, strict JSON Schema validation for `narration.json` / `timing.js` / `social.json`, multi-harness plugin manifests (`.claude-plugin/`, `.codex-plugin/`, `.agents/plugins/`, `install_skill.sh`), and official guides for Claude Code, Cursor, Codex, and Antigravity.
- [ ] **Reference-to-Brand Remake Studio (Pro):** Build atop the shipped MIT `VIDEO.md` interop (`videomd`) to remap extracted reference pacing/hooks into client Brand Kits + `ADKIT` offers with spatial, color, and timing-lag alignment scoring.
- [ ] **Structured Creator & Agent Memory (`prefs.json` + `corrections.jsonl`):** Persist recurring creator preferences and visual/copy corrections locally, surfacing them as `SKILL.md` pre-flight hints after appearing in 2+ projects without silently mutating classifier/template defaults.
- [ ] **Structured Beat Editor (Living MIT Thin v1 + Pro/Cloud Workflows):**
  - *Living MIT Core (Thin Form Editor — **not** a drag-and-drop NLE):* Add validated `GET/PUT /api/projects/:id/narration`, `/timing`, and `/adkit` Studio routes wrapped in `autoSync.suppressSelfWatch()`, paired with runtime parameter overrides in `RemotionPreview.tsx` (updating beat copy, voice assignments, style choices, captions, and `adKit` offers live without full client rebundles).
  - *Code Motion Pro (`@code-motion/pro`):* Gate **Multi-Brand Kits UI**, **CSV-to-Matrix UI**, **10+ Turnkey Commercial Blueprint Packs** (SaaS Changelog, E-commerce Ad Matrix, Geopolitics/Finance `mapcast` `--tv`, Episodic Storytelling), and **Reference-to-Brand Remakes**.
- [ ] **Unified 4-Platform Policy Gate in Studio UI:** Wire the existing `lint-policy.ts` CLI (YouTube, TikTok, Instagram, Facebook) directly into the Studio drawer alongside the 9-point QA checklist.
- [ ] **Hybrid 3D Animation Pipeline *(Post-`v1.0` Core Launch, Living MIT Thin Seam)*:**
  - **Clip Compositing Extensions:** Extend `VideoClip` in `examples/tutorial/src/lib/clips.ts` and `VideoCanvas.tsx` with `layer: "back" | "front"`, `mixBlendMode`, alpha/luma matte support, `playbackRate`, and `loop` (reusing `syncProjectAssetsToPublic()` for `projects/<id>/clips/`).
  - **Headless Blender CLI (`bun run blender <id>`):** Add a `scenes.json` manifest + SHA-256 content-hash cache (mirroring `mapcast.ts`) driving `blender --background --python ...` synced to `timing.js` into `public/3d/<id>/`. Keep commercial 3D scene packs & GPU Blender workers in Pro/Cloud.
  - **Unreal Engine (Sequencer / Movie Render Queue) Ingestion:** Document clip-ingest workflow (`public/3d/<id>/`, `60 fps` / Rec.709 alignment, beat-marker export from `timing.js`, optional 2D screen-space anchor metadata for Canvas HUD callout locking).

#### Go-To-Market & Monetization
- [ ] **Public `v1.0` Launch Campaign:** Coordinated launch on GitHub, Product Hunt, Hacker News, X, YouTube (launch film rendered with Code Motion itself), and Thai AI/dev communities.
- [ ] **TH-AI Passport Hackathon & Max Key Upgrade (May 2027):** Submit a `code-motion` Thai video/ad automation showcase on AiPASS Developer Route API to compete for **Max Key (30M tokens/day)** and accelerate Thai creator adoption.
- [ ] **Retainer Graduation Valve:** Once MRR reaches **\$3,000/mo**, graduate hands-on retainers into `$99/mo` self-serve Agency seats or delegate ops to a part-time creative contractor.

**Q2 Exit Gate:** `v1.0.0` launched publicly, structured Beat Editor & `lint:policy` live in Studio, repeatable self-serve Pro MRR, and hands-on agency load ≤ 10 hrs/wk.

---

### Q3 2027 (`v1.5.0`) — Hosted MCP, Render API & Playwright Canvas Renderer
**Hard Unlock Gate:** *Do **not** start Phase 2 Cloud infrastructure until hitting **≥ 2 paid agency pilots OR ≥ \$1,000 MRR**. Eliminates local setup friction and Remotion commercial licensing at scale.*

#### Engineering & Infrastructure (MCP + API Wedge First, Then Cloud Studio UI)
- [ ] **Wedge 1 — Hosted MCP Server, Render REST API & Unified Credit Wallet:**
  - Reuse `code-motion-pro/worker`'s Cloudflare auth/KV layer as the API & metered credit gateway (`1 Credit = $0.05`, targeting **60%–70% gross margin** / 2.5×–3× markup across Render + LLM + TTS + Music via `services-budget.ts`, `cost.ts`, and `tokens.ts`).
  - Automatically include **300** (`$39/mo` Solo Pro) and **1,200** (`$99/mo` Agency) bundled monthly credits on existing subscriptions, plus top-up packs and encrypted **BYOK** on developer tiers.
  - Expose token-efficient `VIDEO.md` L0/L1 summaries via Hosted MCP and headless REST endpoints (`POST /v1/generate`, `/remake`, `/variants`, `/render`, `/reboost`) with webhook callbacks.
- [ ] **Wedge 2 — Owned Playwright + `ffmpeg` Canvas-Only Renderer:**
  - Build on the verified architecture: all **32 styles** and `window.SOUND.renderOffline` (`sound.js` / `sfx.js`) are already 100% pure Canvas 2D / Web Audio with zero Remotion dependency.
  - Replace strictly the 4 Remotion seams while keeping Remotion for local MIT & complex compositing until parity is proven:
    1. Pure-TS spring helper replacing Remotion hooks in `KineticCaptions`.
    2. RGBA Canvas frame capture + `ffmpeg` `filter_complex` (`trim`, `scale`, `fade`, `overlay`) replacing `<OffthreadVideo>` + `<Sequence>` for `video.clips` and PiP.
    3. `ffmpeg` audio mixing/ducking graph (`computeDuckedVolume`) feeding `audio-polish.ts` (`-14 LUFS` / `-1.5 dBTP`).
    4. Local static asset server + `loadAssets(id)` readiness replacing `staticFile` / `delayRender`.
- [ ] **Wedge 3 — 1-Click Managed OAuth (YouTube + Meta First):**
  - Launch hosted OAuth token vault & scheduled publishing queue (`optimal-schedule.ts` + `lint:policy`) for **YouTube, Instagram, and Facebook** first.
  - Defer managed TikTok, X, and LinkedIn OAuth until platform app reviews clear (keeping local TikTok Creator Kit / draft JSON exports as zero-friction fallbacks).
- [ ] **Layer 4 — Browser Cloud Studio UI & Closed-Loop Growth Lab:**
  - Layer multi-tenant hosted `studio/` (tenant-isolated R2/S3, SSE/WebSocket worker progress) on top of the API/MCP engine.
  - Auto-sync views, retention, CTR, and YPP watch hours (`track:yt`) into `advisor.ts` to rank styles/hooks and trigger one-click `reboost:yt` refreshes.

#### Go-To-Market & Monetization
- [ ] **Cloud Private Beta → Open Beta:** Migrate waitlist and local Pro subscribers seamlessly onto Cloud plans with bundled MCP credits.
- [ ] **Creator Affiliate Program:** 20–30% recurring commission for YouTube/TikTok AI educators reviewing Code Motion Cloud.

**Q3 Exit Gate:** AI agents (via Hosted MCP) and non-coders (via Browser Studio) go from Topic / Product URL → policy-checked, Playwright-rendered, published YouTube/Meta campaign using unified credits.

---

### Q4 2027 (`v2.0.0`) — Agency Scale & Gated Ecosystem
**Theme:** *Expand upmarket into multi-seat agencies and enterprise API contracts; unlock Marketplace & Autonomous A/B Optimization strictly upon hitting `$10,000+ MRR`.*

#### Q4 Core (Always-On)
- [ ] **Agency Workspaces & Client Review Portals:**
  - Multi-seat RBAC (`Admin`, `Producer`, `Client Reviewer`).
  - Shareable hosted `review.html` / `storyboard.html` approval links with beat-level client comments and sign-off before spending render credits.
  - Automated client ROI & production cost reports exported in USD/THB (`cost.ts`).
- [ ] **Agency Partner Program & Enterprise / API Contracts:**
  - Annual Agency seats + bulk credit tiers + dedicated onboarding for SEA & global creative agencies.
  - Custom contracts (`$499+/mo`) with dedicated render pools (incl. optional GPU headless Blender workers), custom brand-locked style engines, and SLA guarantees.

#### Q4 Gated Ecosystem *(Hard Unlock Gate: ≥ \$10,000 MRR — slips cleanly to 2028 if unmet)*
- [ ] **Autonomous A/B Creative Optimizer:** Generate 3–5 hook & thumbnail variants (`variants.ts`), measure real post-publish CTR/retention across connected channels, and auto-propose next-round winners.
- [ ] **Style Engine SDK & Creator Marketplace:** Public SDK + sandbox verifier for third-party Canvas 2D / WebGL style packs and parametric Blender 3D scene templates with an **80/20 revenue split** for style authors.

**Q4 Exit Gate:** Diversified revenue across Pro/Cloud subscriptions, Agency seats, metered API/MCP credits, and (once gated) Marketplace take-rate.

---

## 2027 Pricing & Packaging Blueprint

| Tier | Target User | Pricing | Core Value |
| :--- | :--- | :--- | :--- |
| **Community (MIT)** | Developers & Local Power Users | **\$0 / mo** | Living MIT `v0.7.14+` CLI + Agent Skill, **32 base style engines**, 47 UI motion motifs, `adKit.js`, `variants.ts`, `videomd`, local Broadcast Studio (`MonthlyUsageView` caps), Local TTS / Voice Clone Lab, Q2 structured Beat Editor & thin 3D seam, BYO-key publishing. |
| **Thai/SEA Agency Pilot Sprint** | Boutique Performance Agencies (TH/SEA) | **฿15,000 / 48h sprint** → **฿35k–฿50k/mo retainer** *(cap: 2–3 active)* | 12–18 rendered ad variants (3 hooks × 2–3 aspects), `review.html` approval gallery, `ad-copy.csv`, safe-zone/policy check. PromptPay / bank transfer; sprint fee 100% credited toward retainer. |
| **Solo Pro** | Solo Creators & Freelance Ad Makers | **\$39 / mo** *(1 seat, Direct Stripe TH)* | `code-motion-pro` plugin, `cm-pro` CLI, Multi-Brand Kits, 5 Ad Blueprints, 3 Pro Ad Styles, Ad-Manager Delivery Bundle + **300 monthly MCP/Cloud credits** upon Phase 2 launch. |
| **Agency** | Boutique Performance Agencies (1–3 seats) | **\$99 / mo** *(up to 3 seats; BYO Remotion license for 4+)* | Multi-Brand Kits across client accounts, unlimited CSV-to-Matrix batches, `review.html` client portals, 3 seats + **1,200 monthly MCP/Cloud credits** upon Phase 2 launch. |
| **Cloud Credits** | Phase 2 Cloud & API Users | **Pay-as-you-go packs (`$0.05/cr`)** | Unified Playwright/`ffmpeg` compute + LLM + ElevenLabs/Paxa/Gemini/OpenAI TTS + Lyria/ACE-Step music credits (metered via `services-budget.ts` & `cost.ts`). |
| **Enterprise / API** | SaaS, 4+ Seat Agencies & E-commerce Platforms | **\$499+ / mo** | Programmatic Video REST API & hosted MCP server, custom brand-locked style engines, dedicated render pools (incl. optional GPU Blender workers), SLA. |

---

## 2027 Unlock Gates vs. Aspirational Stretch Benchmarks

*Decision gates determine **when** engineering scope unlocks; stretch targets serve as solo-founder + AI-agent north-star benchmarks rather than fixed calendar commitments.*

| Quarter | Version | Hard Unlock Gate (Minimum to Advance) | Stretch Community (Stars / Weekly CLI) | Stretch Paying Customers | Stretch Target MRR | Primary Focus |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Q1 2027** | `v0.8.0` | **Pro Checkout Live + ≥ 2 Paid Pilots OR ≥ \$1,000 MRR** *(unlocks Q3 Phase 2)* | 500+ stars · 100+ weekly installs | 3–5 agency pilots + 30–50 founding Pro | \$2k – \$5k *(incl. services)* | 14-day Pro/pilot launch, surgical `packages/shared` + TS `5.8.x`, OAuth fixes/reviews. |
| **Q2 2027** | `v1.0.0` | **Public `v1.0` + ≥ \$3,000 MRR Retainer Graduation Valve** | 2,000+ stars · 500+ weekly installs | 150–250 Pro / Agency | \$5k – \$10k MRR | Full `core`/`cli` launch, structured Beat Editor, `lint:policy` UI, thin 3D seam. |
| **Q3 2027** | `v1.5.0` | **Q1 Gate Met → Ship Hosted MCP/API + Playwright + YT/Meta OAuth** | 4,000+ stars · 1,000+ weekly installs | 350–500 Cloud + Pro | \$15k – \$25k MRR | Hosted MCP/REST API, unified credit wallet, Playwright/`ffmpeg` renderer, Browser Cloud UI. |
| **Q4 2027** | `v2.0.0` | **≥ \$10,000 MRR** *(required to unlock Marketplace & A/B Optimizer)* | 7,500+ stars · 2,000+ weekly installs | 600–1,000+ (incl. 20+ agencies / API) | \$35k – \$50k+ MRR | Agency workspaces, Enterprise API/GPU Blender, gated Style SDK Marketplace & A/B loop. |

---

## Key Risks & Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Solo-Founder Agency Delivery Trap** | 3–5 done-for-you client retainers consume 40 hrs/wk and stall `v1.0.0` / Phase 2 Cloud engineering. | **Hard cap at 2–3 concurrent active retainers (≤ 10 hrs/wk via `cm-pro` automation)**; graduate clients to `$99/mo` self-serve Agency or hire a part-time creative ops contractor once MRR reaches `$3,000/mo`. |
| **Remotion SaaS / Company Licensing** | Teams of 4+ employees or hosted SaaS render pools trigger Remotion's commercial/Company license. | Phase 1 targets 1–3 seat boutique agencies (free under Remotion's threshold) and documents BYO Remotion Company License for 4+ seat firms; Phase 2 (gated at ≥ 2 pilots or ≥ `$1k` MRR) ships an owned **Playwright + `ffmpeg` Canvas-only renderer** with zero per-render royalties. |
| **MIT vs. Commercial Scope Creep** | Giving away Pro/Cloud differentiators shrinks willingness to pay, while locking core developer tools hurts OSS adoption. | Maintain a clear **Living MIT Core** (`code-motion-skill` keeps CLI, Studio, 32 base engines, `videomd`, thin Beat Editor, and thin 3D seam) while isolating Multi-Brand Kits, 5 Ad Blueprints, 3 Pro Ad Styles, Matrix/Remake UI, paid 3D packs, Cloud infra, GPU Blender workers, and Hosted MCP/API in private repos via `CODE_MOTION_PROJECTS_DIR`. |
| **Cross-Package Drift & Tech Debt** | Divergent TS versions (`5.8` vs `7.0.2`), duplicated OAuth/LLM callers, and `code-motion-pro` `--mit-repo` breakage slow Q1–Q2 releases. | Execute surgical **`packages/shared` + TS `5.8.x`** alignment in Q1 `v0.8.0` right after the 14-day Pro launch, gated by unified CI typecheck + security regression tests. |
| **Social Platform OAuth Review Delays** | TikTok, Meta, X, and LinkedIn app reviews take 4–12 weeks and frequently block initial submissions. | Fix YouTube/Meta Studio OAuth seams and submit all reviews in Q1; launch Q3 Cloud OAuth with **YouTube + Meta first**, keeping TikTok Creator Kit / draft JSON exports as zero-friction fallbacks until remaining approvals clear. |
| **Cloud Render Cost Spikes** | Long 60 fps / 4K (`--tv`) multi-variant renders can erode SaaS margins if billed flat-rate. | Meter every cloud render by rendered frames + TTS/LLM/music usage via `cost.ts` & `services-budget.ts` (≥ 60% floor GM); enforce `lint-stills` + `lint:policy` + `review.html` storyboard sign-off before full MP4 renders. |
| **Unofficial Edge TTS Breakage** | `msedge-tts` can throttle or break without notice on commercial workloads. | Keep Edge TTS & self-hosted Local TTS for Free/local tiers; route paid Cloud plans through SLA-backed ElevenLabs, Paxa Labs, Gemini, GCP Chirp 3, and OpenAI TTS with `TTS_FALLBACK_CHAIN`. |
| **TH-AI Passport Key Expiry / Program Window** | AiPASS 3.0 Developer Route keys revoke after **14 days of inactivity**, and the free 10M tokens/day window runs Feb 1 – Apr 30, 2027. | Enroll on Jan 4 (before Jan 31 / 50k cap), track `daysSinceLastUse` and daily ICT quota in `studio/lib/llm.ts`, auto-fall back to Gemini/Anthropic/OpenAI when capped or post-window, and never rely on unofficial cookie-scraping proxies in Cloud. |
