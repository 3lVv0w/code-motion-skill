# Code Motion — 2027 Product & Monetization Roadmap

> **Baseline:** `v0.7.0` (December 2026) — Single-player, MIT-licensed AI video-as-code engine with 19 deterministic Canvas 2D style engines, offline/satellite cartography, kinetic captions, multi-variant batching, commercial ad kit, AI/procedural music, 6-platform syndication scripts, cost/token tracking, and local Studio UI (`studio/`).
>
> **2027 North Star:** Evolve `code-motion-skill` from a developer's local power tool into a **sustainable Open-Core & Cloud SaaS business** (`v1.0` → `v2.0`) serving AI-native creators, SaaS founders, and performance-marketing agencies globally and in SEA/Thailand.

---

## Strategic Thesis: Open-Core + Cloud Flywheel

```mermaid
flowchart LR
  oss["MIT Open-Core CLI & Skill<br/>(Free Distribution Flywheel)"] --> pro["Code Motion Pro<br/>(Local License / Style & Ad Packs)"]
  oss --> cloud["Code Motion Cloud<br/>(Hosted SaaS + Unified Credits)"]
  media["Owned Media Channels<br/>& Case Studies"] --> oss
  pro --> cloud
  cloud --> api["Agency Workspaces &<br/>Programmatic Video API"]
```

### Free vs. Commercial Boundary

Because commits through `v0.7.0` are released under [LICENSE](LICENSE) (MIT), existing public code remains MIT. Starting in Q1 2027, architecture and packaging split cleanly into three layers:

| Layer | License / Distribution | Included Capabilities |
| :--- | :--- | :--- |
| **Community Core** (`code-motion-skill`) | **MIT (Free Forever)** | Agent skill (`SKILL.md`), local CLI (`render`, `stills`, `verify`), 5 starter styles (`flat-science`, `whiteboard`, `blueprint`, `manga`, `retro-crt`), Edge TTS, offline procedural music, single-video local render, community attribution badge. |
| **Code Motion Pro** (`@code-motion/pro`) | **Commercial License** (Subscription or Annual) | Full Pro Style Library (15+ commercial/editorial/3D styles + `mapcast` presets), Commercial Ad Kit (`ADKIT` templates & brand packs), Multi-Hook × Multi-Language Variant Matrix (`variants.ts`), Visual Lint Gate & High-CTR Thumbnail Engine, White-Label (watermark removal), Enhanced Local Studio Pro UI. |
| **Code Motion Cloud** (`app.codemotion.*`) | **Hosted SaaS + Usage Credits** | Zero-setup cloud rendering (no Bun/Chrome/`ffmpeg`), unified billing credits (LLM + ElevenLabs/Paxa Labs TTS + Lyria/ACE-Step music), 1-click Managed OAuth across 6 social platforms, hosted storyboard client approvals, closed-loop Growth Lab analytics, REST/MCP Render API. |

---

## Quarterly Roadmap (Q1 – Q4 2027)

### Q1 2027 (`v0.8.0`) — Revenue Validation, Package Extraction & Licensing Readiness
**Theme:** *Get first paying customers fast while preparing the codebase and legal foundations for `v1.0`.*

#### Engineering & Architecture
- [x] **TH-AI Passport (AiPASS 3.0) OpenAI-Compatible Wrapper:** Shipped native `aipass` LLM provider (`studio/lib/llm.ts`), `OPENAI_BASE_URL` support, JSON-mode retry, `$0` token accounting, and Asia/Bangkok 02:00 ICT daily quota guard across `generate-project.ts` and `studio/lib/advisor.ts`.
- [ ] **TH-AI Passport Developer Route Activation (Jan 4 – Apr 30, 2027):** Complete `aipass.go.th` Developer Route course and claim free API key (**Jan 4–31, 2027**, 50,000-key cap); activate live **10M tokens/day** Thailand GPU inference (`deepseek-flash` / `nvidia-nemotron`) on **Feb 1 – Apr 30, 2027** for ฿0 Thai/EN script generation & Growth Lab coaching (keep active within the 14-day inactivity window).
- [ ] **Monorepo / Package Extraction:** Decouple the core engine out of `examples/tutorial/` into clean, versioned packages (`packages/core`, `packages/cli`, `packages/styles-community`, `packages/studio`).
- [ ] **Renderer License & Cloud Architecture Decision:** Finalize commercial rendering path before launching hosted SaaS:
  - *Option A:* Obtain a **Remotion Company / SaaS License** (fastest time-to-cloud).
  - *Option B:* Build an owned headless **Playwright + `ffmpeg` deterministic Canvas frame renderer** (leverages pure `draw(ctx, W, H, t)` + offline Web Audio to eliminate per-seat SaaS licensing fees).
- [ ] **Commercial Pro Packaging:** Set up private commercial package registry + license key validation (Polar / Stripe / Lemon Squeezy) for `@code-motion/pro`.
- [ ] **Commercial TTS & Music Defaults:** Ensure paid workflows default to SLA-backed APIs (**ElevenLabs**, **Paxa Labs** for TH/Isan, **Gemini Lyria**, hosted **ACE-Step**) rather than unofficial `msedge-tts`.
- [ ] **Platform OAuth App Reviews (Start Early):** Submit developer app verification for **YouTube Data API**, **Meta Graph API (IG/FB)**, **TikTok Content Posting API v2**, **X**, and **LinkedIn** so managed 1-click publishing is approved by Q3.

#### Go-To-Market & Monetization
- [ ] **Productized Service Pilot (Immediate Cash Flow):** Onboard 3–5 paid pilot clients (SaaS launch videos via `product-launch-keynote` at \$500–\$1,500/video; e-commerce/performance ad variant packs via `adKit.js` + `variants.ts` at \$1,500–\$3,000/mo).
- [ ] **Owned Media Proof Engine:** Publish consistent weekly series (Thai + English) using your own pipeline with *"Made with Code Motion"* attribution to build organic top-of-funnel traffic.
- [ ] **Early-Access Pro Pre-Orders:** Launch Founding Member Pro licenses (\$99–\$149/yr) to first 50 creators/developers.

**Q1 Exit Gate:** Core engine decoupled from `examples/tutorial/`, renderer licensing resolved, 3+ paid pilot clients, and OAuth verification apps submitted.

---

### Q2 2027 (`v1.0.0`) — Public Open-Core Launch & Studio Pro
**Theme:** *Ship a polished `v1.0` for developers and AI-native creators; turn `studio/` into a must-have paid desktop/local studio.*

#### Engineering & Product
- [ ] **`code-motion` v1.0.0 CLI & Agent Skill Release:** One-command project bootstrap (`bunx code-motion init`), strict schema validation for `narration.json` / `timing.js`, and official integrations for Claude Code, Cursor, Codex, and Antigravity.
- [ ] **Studio Pro Visual Beat Editor (`studio/`):**
  - Edit narration copy, swap styles, tweak `ADKIT` offers/prices/promo codes, and preview caption themes live in the browser without hand-editing JS.
  - **Brand Kits:** Save reusable brand profiles (logos, custom fonts, palettes, intro/outro CTAs, copyright footers) per channel or client.
- [ ] **Turnkey Template Packs (Pro):** Ship 10+ production-ready commercial blueprints:
  - SaaS Feature Launch & Changelog Recap
  - E-commerce Product Ad (Hook → Problem → Demo → Offer → Countdown)
  - Geopolitics / Finance Documentary Map (`editorial-map` + `mapcast`)
  - Episodic Storytelling & Faceless Channel Pack (with cliffhanger + series continuity)
- [ ] **Built-In Viral Attribution:** Clean, non-intrusive `"Built with Code Motion"` badge on Free exports; 1-click white-label removal on Pro.

#### Go-To-Market & Monetization
- [ ] **Public `v1.0` Launch Campaign:** Coordinated launch across GitHub, Product Hunt, Hacker News, X, YouTube (demo video rendered by Code Motion itself), and Thai developer/AI communities.
- [ ] **TH-AI Passport Hackathon & Max Key Upgrade (May 2027):** Submit a `code-motion` Thai video/ad automation showcase built on the AiPASS Developer Route API to compete for **Max Key** (**30M tokens/day**) and drive Thai creator/developer adoption for `v1.0`.
- [ ] **Self-Serve Pro & Agency Plans Live:** Automated checkout, license provisioning, and onboarding docs (EN + TH).

**Q2 Exit Gate:** `v1.0.0` launched publicly, Studio Pro usable by semi-technical creators, and repeatable self-serve Pro subscription revenue.

---

### Q3 2027 (`v1.5.0`) — Code Motion Cloud Beta (Hosted SaaS & Unified Credits)
**Theme:** *Remove all local setup friction (Bun, Chrome, `ffmpeg`, 6 API keys) and unlock non-coder creators and recurring credit margins.*

#### Engineering & Infrastructure
- [ ] **Multi-Tenant Web App & Auth:** Cloud-hosted `studio/` with user accounts, cloud project storage (R2/S3), and browser-based video preview.
- [ ] **Distributed Cloud Render Queue:** Stateless render workers executing `lint-stills` → audio synthesis → headless video render → `-14 LUFS` polish → thumbnail generation with real-time progress streaming.
- [ ] **Unified Credit Ledger & Billing:** Productionize the itemized cost engine already built in `studio/lib/cost.ts` and `studio/lib/tokens.ts` into a metered credit wallet:
  - Single subscription + top-up credits covering **Compute + LLM + TTS + AI Music**.
  - Target **60%–70% gross margin** (2.5×–3× markup over raw API/compute costs).
  - Support encrypted **BYOK (Bring Your Own Key)** for official **TH-AI Passport (AiPASS)** and custom OpenAI-compatible gateways on developer plans without relying on unofficial web-session scraping.
- [ ] **Managed 1-Click Social Syndication:** Hosted OAuth token vault & scheduled publishing queue for YouTube, Instagram, Facebook, TikTok, X, and LinkedIn using `optimal-schedule.ts` (`global` / `th` / `us` / `eu` audience peaks).
- [ ] **Closed-Loop Growth Lab:** Auto-sync post-publish views, retention, and CTR across connected channels into `studio/lib/advisor.ts` to score styles, hooks, and posting windows.

#### Go-To-Market & Monetization
- [ ] **Cloud Private Beta → Open Beta:** Convert existing local Pro users + waitlist to Cloud plans.
- [ ] **Creator Affiliate Program:** 20–30% recurring commission for YouTube/TikTok AI educators reviewing Code Motion Cloud.

**Q3 Exit Gate:** Non-coders can go from Topic/Product URL → Published 6-Platform Campaign entirely in the browser with unified credit billing.

---

### Q4 2027 (`v2.0.0`) — Agency Scale, Programmatic API & Ecosystem
**Theme:** *Move upmarket into B2B agencies, e-commerce automation, and a third-party style ecosystem.*

#### Engineering & Product
- [ ] **Programmatic Video API & MCP Server (`v1`):**
  - Headless endpoints (`POST /v1/generate`, `POST /v1/variants`, `POST /v1/render`) with webhook callbacks for SaaS changelogs (GitHub PR → Release Video), Shopify/e-commerce catalogs (Product URL → 9:16 Ad Pack), and automated news/data briefings.
  - Official hosted **Code Motion MCP Server** so any AI agent can render and publish via API credits without local compute.
- [ ] **Agency Workspaces & Client Review Portals:**
  - Multi-seat RBAC (`Admin`, `Producer`, `Client Reviewer`).
  - Shareable hosted `storyboard.html` approval links with beat-level client comments and sign-off before spending render credits.
  - Automated client ROI & production cost reports exported in USD/THB (`cost.ts`).
- [ ] **Autonomous A/B Creative Optimizer:** Generate 3–5 hook variants (`variants.ts`), test across social/ad channels, pull performance metrics, and auto-propose next iteration winners.
- [ ] **Style Engine SDK & Creator Marketplace:** Public spec for third-party Canvas 2D / WebGL style packs with an **80/20 revenue split** for style authors.

#### Go-To-Market & Monetization
- [ ] **Agency Partner Program:** Annual Agency seats + bulk credit tiers + dedicated onboarding for SEA & global creative agencies.
- [ ] **Enterprise / API Custom Contracts:** Dedicated render pools, custom brand-locked style engines, and SLA guarantees.

**Q4 Exit Gate:** Diversified revenue across Creator Cloud subscriptions, Agency seats, metered API credits, and Marketplace take-rate.

---

## 2027 Pricing & Packaging Blueprint

| Tier | Target User | Pricing | Core Value |
| :--- | :--- | :--- | :--- |
| **Community** | Developers & Hobbyists | **\$0 / mo** | MIT CLI + Agent Skill, 5 starter styles, local render, Edge TTS, procedural music, subtle attribution badge. |
| **Creator Pro** | Solo Creators & Indie Founders | **\$29 – \$49 / mo** *(or \$199/yr local license)* | All 19+ styles + `mapcast`, Studio Pro Visual Beat Editor, Brand Kits, Thumbnails, White-Label, monthly starter cloud credits. |
| **Agency / Growth** | Agencies & Performance Marketers | **\$99 – \$199 / mo** | Commercial Ad Kit, Multi-Hook × Multi-Lang Variants, 6-Platform Managed OAuth Scheduling, Client Storyboard Approvals, 3–5 seats, Growth Lab analytics. |
| **Cloud Credits** | All Cloud & API Users | **Pay-as-you-go packs** | Unified compute + LLM + ElevenLabs/Paxa TTS + Lyria/ACE-Step music credits (tracked automatically via `cost.ts`). |
| **Enterprise / API** | SaaS & E-commerce Platforms | **\$499+ / mo** | Programmatic Video API & hosted MCP, custom brand style engines, dedicated render workers, SLA. |

---

## 2027 Target Milestones (Solo / Lean-Team Benchmarks)

| Quarter | Version | Community (GitHub / Weekly CLI) | Paying Customers | Target MRR | Primary Focus |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Q1 2027** | `v0.8` | 500+ stars · 100+ weekly installs | 3–5 agency pilots + 30–50 founding Pro | \$2k – \$5k *(incl. services)* | Validate willingness to pay, decouple packages, clear licensing. |
| **Q2 2027** | `v1.0` | 2,000+ stars · 500+ weekly installs | 150–250 Pro / Agency | \$5k – \$10k MRR | Public `v1.0` launch + self-serve Studio Pro. |
| **Q3 2027** | `v1.5` | 4,000+ stars · 1,000+ weekly installs | 350–500 Cloud + Pro | \$15k – \$25k MRR | Hosted Cloud Beta, unified credits, 1-click social sync. |
| **Q4 2027** | `v2.0` | 7,500+ stars · 2,000+ weekly installs | 600–1,000+ (incl. 20+ agencies / API) | \$35k – \$50k+ MRR | Agency scale, Render API/MCP, Style Marketplace. |

---

## Key Risks & Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Remotion SaaS / Company Licensing** | Hosting Remotion in a paid SaaS without a commercial license violates Remotion's license terms. | Decide in Q1: budget for Remotion SaaS licensing once MRR > \$5k, or build a lightweight Playwright + `ffmpeg` Canvas frame-capture backend (feasible because visuals are pure Canvas 2D + Web Audio). |
| **MIT License Scope Creep** | Accidentally committing proprietary Pro/Cloud features into the MIT repo makes them permanently open-source. | Enforce strict repo separation starting Q1 (`code-motion-skill` = MIT Community Core; `code-motion-pro` & `code-motion-cloud` = private commercial repos). |
| **Social Platform OAuth Review Delays** | TikTok and Meta Graph API reviews can take 4–12 weeks and reject apps without live demo videos. | Submit app reviews in Q1 using live `studio/` demos; offer local BYO-key + TikTok Creator Kit export as a fallback until approved. |
| **Cloud Render Cost Spikes** | Long 60 fps multi-variant renders can erode SaaS margins if billed flat-rate. | Meter all cloud renders by rendered frames + TTS/LLM/music usage using `studio/lib/cost.ts`; enforce `lint-stills` + storyboard approval gates before full MP4 renders. |
| **Unofficial Edge TTS Breakage** | `msedge-tts` can throttle or break without notice on commercial workloads. | Restrict Edge TTS to the Free local tier; route paid Cloud plans through official ElevenLabs, Paxa Labs, and Google/OpenAI TTS APIs. |
| **TH-AI Passport Key Expiry / Program Window** | AiPASS 3.0 Developer Route keys revoke after **14 days of inactivity**, and the free 10M tokens/day window runs Feb 1 – Apr 30, 2027 (plus consumer web credits have no official billing API). | Track `daysSinceLastUse` and daily ICT quota in `studio/lib/llm.ts`, auto-fall back to Gemini/Anthropic/OpenAI when capped or post-window, and never rely on unofficial cookie-scraping proxies in Cloud. |

---

## Immediate Next 30 Days (Dec 2026 → Jan 2027)

1. **Freeze `v0.7.0` as the MIT Community baseline** and create the private `@code-motion/pro` repo for all net-new commercial modules.
2. **Package 2 flagship paid offers** using existing code (`product-launch-keynote` SaaS Launch Video + `adKit.js` / `variants.ts` 18-variant Performance Ad Pack) and close 3 pilot customers.
3. **Audit renderer options** (benchmark Playwright + `ffmpeg` vs. Remotion Cloud licensing cost per 60-second 60 fps video).
4. **Submit Meta, TikTok, and YouTube OAuth app verifications** so 1-click publishing is unblocked well ahead of Q3 Cloud Beta.
5. **Prepare TH-AI Passport (`aipass.go.th`) for Jan 4, 2027:** Finish ThaID / ทางรัฐ e-KYC now, then enroll in **AiPASS 3.0 Developer Route** on Jan 4 (before the Jan 31 / 50,000-key cutoff) to claim the 10M tokens/day key going live Feb 1, 2027.
