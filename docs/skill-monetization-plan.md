# Code Motion — Skill Monetization & Agency GTM Plan

> **Status:** Confirmed Architecture (January 2027) · **Living MIT Core Baseline:** [`v0.7.14`](../README.md) (`32` built-in style engines; `v0.7.13` tagged) · **Commercial Repo:** Private sibling `code-motion-pro`

---

## 1. Strategic Thesis: Phased Open-Core + Agency Cash Flow

Plain Markdown skills (`SKILL.md`) are easy to copy, so distribution is free while monetization sits on **execution speed, commercial workflow tooling, exclusive ad styles, and delivery packaging**:

- **60–90 Day Goal:** Hybrid — generate fast upfront cash from **2–3 Thai/SEA performance agency pilots** while building recurring SaaS revenue from **Global EN self-serve Pro** subscriptions.
- **Beachhead ICP:** Performance marketing & creative agencies running multi-hook, multi-aspect paid social ad matrices (Meta Reels, TikTok Ads, YouTube Shorts/In-Stream).
  - **1–3 Seat Boutique Agencies First:** Remotion permits free commercial usage for companies with up to 3 team members. Organizations with 4+ employees running Remotion locally are documented as **BYO Remotion Company License** in Phase 1 until our Phase 2 Playwright + `ffmpeg` deterministic Canvas renderer ships.
- **Bilingual Dual-Track:**
  - **Track A — Thai/SEA Agency Pilot Sprints (Fast Cash Flow):** 48-Hour Ad Creative Matrix Sprint at **฿15,000** for 12–18 rendered ad variants (3 hooks × 2–3 aspects), paid via **PromptPay / Thai bank transfer**, with 100% of the sprint fee credited toward a **฿35,000–฿50,000/mo** creative retainer if the batch beats the client's control ad. **Solo-Founder Guardrail:** cap concurrent active hands-on retainers at **2–3 clients (≤ 10 hrs/wk via `cm-pro` automation)** and graduate clients to `$99/mo` self-serve Agency (or hire a creative ops contractor) once MRR reaches **\$3,000/mo**.
  - **Track B — Global EN Self-Serve Pro (Recurring MRR):** Monthly subscription from Day 1 — **\$39/mo Solo Pro (1 seat)** and **\$99/mo Agency (up to 3 seats)** — billed via **Direct Stripe (Thailand)**.

---

## 2. MIT vs. Commercial Repository Boundary

| Repository | License | Baseline / Scope | What Lives Here |
| :--- | :--- | :--- | :--- |
| **`code-motion-skill`** (this repo) | **MIT (Free Forever)** | **Living MIT Core (`v0.7.14+`)** | `skills/code-motion/SKILL.md`, all **32** built-in Canvas 2D style engines + 47 UI motion motifs, `adKit.js`, `variants.ts`, `lint-stills.ts`, `lint:policy`, `reboost:yt`, `localize:yt`, `videomd`, local Broadcast Studio (`studio/` + `MonthlyUsageView` caps), `apps/web/`, BYO-key publishing, plus Q2 **basic structured Beat Editor** (form-based) and Q2 **thin 3D clip-ingest & headless Blender bridge**. |
| **`code-motion-pro`** (private sibling repo) | **Commercial Proprietary** | **Commercial Add-On (`@code-motion/pro`)** | Multi-harness `code-motion-pro` plugin (`SKILL.md`, `.claude-plugin`, `.codex-plugin`, `.antigravity-plugin`), `cm-pro` CLI, Multi-Brand Kits (`brand.json`), **5 Commercial Ad Blueprints**, **3 Pro-Only Ad Style Engines**, CSV-to-Matrix compiler, **Ad-Manager Delivery Bundle** (`review.html`, `ad-copy.csv`, policy proof report), Pro Studio Matrix UI & Reference-to-Brand Remakes, commercial 3D template packs, Cloudflare Worker Stripe + KV License Gate, and TH/EN Agency Pilot Kit. |

**Zero-Fork Integration Mechanism:** `code-motion-pro` plugs cleanly into any Living MIT Core checkout (`v0.7.13+`) using `CODE_MOTION_PROJECTS_DIR` (resolved by [`scripts/remotion-webpack.ts`](../examples/tutorial/scripts/remotion-webpack.ts) and [`scripts/project-paths.ts`](../examples/tutorial/scripts/project-paths.ts)). Pro styles are copied into `<projectsRoot>/_pro-styles/` and imported in `<projectsRoot>/index.ts` right before generated campaigns, requiring zero edits to MIT source files.

---

## 3. Billing, License Gate & Phase 2 Transition

### 3.1 Phase 1 Billing & Cloudflare Worker License Gate
*Note: Lemon Squeezy closed new merchant sign-ups in November 2026 and sunsets all payments by March 31, 2027. We standardize on **Direct Stripe (Thailand)** + a lean **Cloudflare Worker**.*

```mermaid
flowchart LR
  buyer["Global Buyer ($39 / $99 mo)"] --> stripe["Direct Stripe (Thailand)"]
  stripe -- "Signed Webhook" --> worker["Cloudflare Worker Gate"]
  worker --> kv[("Cloudflare KV\nLicense Keys & Seats")]
  worker -- "Collaborator Invite" --> gh["Private GitHub Repo\n(code-motion-pro)"]
  cli["cm-pro CLI"] -- "POST /v1/validate\n+ 7-day offline cache" --> worker
  thai["Thai/SEA Agency (฿15k Sprint)"] --> pp["PromptPay / Bank Transfer"]
```

1. **Stripe Webhook Provisioning (`POST /webhooks/stripe`):** Verifies `Stripe-Signature` via Web Crypto HMAC-SHA256 (300s replay guard), generates `CMPRO-SOLO-...` (1 seat) or `CMPRO-AGENCY-...` (3 seats) in `LICENSES_KV`, and optionally invites the buyer's `github_username` metadata as a read-only (`pull`) collaborator on `code-motion-pro`.
2. **CLI Validation & 7-Day Offline Cache (`POST /v1/validate`):** `cm-pro` reads `CODE_MOTION_PRO_KEY` or `~/.codemotion/license.json`, validates seat counts per `machineId`, verifies the signed entitlement response, and caches it locally for **7 days** so agency renders continue working reliably offline or mid-campaign.
3. **Revocation (`customer.subscription.deleted`):** Marks the KV record revoked and removes the GitHub collaborator automatically.

### 3.2 Milestone-Gated Phase 2: Hosted MCP + Render API + Playwright Renderer
We do **not** build multi-tenant cloud infrastructure prematurely. Phase 2 unlocks strictly after achieving **≥ 2 paid agency pilots OR ≥ \$1,000 MRR**:
- **Wedge First — Hosted MCP Server, Render REST API & Unified Credits:** Reuses the exact `code-motion-pro/worker` Cloudflare auth/KV layer as the API & credit-ledger gateway (`1 Credit = $0.05`) before layering the full Browser Cloud Studio UI on top.
- **Zero-Royalty Playwright + `ffmpeg` Canvas-Only Renderer:** Because all 32 styles and `window.SOUND.renderOffline` are already pure deterministic Canvas 2D + Web Audio, Phase 2 replaces only the 4 Remotion seams (`KineticCaptions` spring helper, RGBA Canvas + `ffmpeg` `filter_complex` clip compositing, `ffmpeg` audio ducking graph, and static loader) while keeping Remotion for local MIT until parity is proven.
- **YouTube + Meta 1-Click OAuth First:** Managed Cloud publishing launches with **YouTube, Instagram, and Facebook** first; TikTok, X, and LinkedIn managed OAuth follow as platform app reviews clear.
- **Seamless Upgrade for Phase 1 Subscribers:** Existing **\$39/mo Solo Pro** and **\$99/mo Agency** subscribers automatically receive **300** and **1,200** bundled monthly MCP credits on the same subscription.
- **Q4 Ecosystem Gate (≥ \$10,000 MRR):** The Style Engine SDK & 80/20 Creator Marketplace and Autonomous A/B Creative Optimizer unlock strictly after reaching **\$10,000+ MRR** (slipping cleanly to 2028 if unmet).

---

## 4. `@code-motion/pro` v1 Product Specification

1. **Multi-Brand Kits (`brand.json`):** Reusable client brand profiles storing palette, Thai/EN display & body fonts, logo path, default TTS engine/voice, CTA label/URL/handle, and compliance flags (`syntheticDisclosure`, `adSafeZone`, `watermarkSafe`).
2. **3 Net-New Pro-Only Commercial Ad Styles:**
   - `flash-sale-commerce.js` (`window.FLASH_SALE`) — promo burst stickers, diagonal ticker marquee, strikethrough price-slash card, countdown urgency pill, bottom safe-zone CTA bar.
   - `before-after-split.js` (`window.BEFORE_AFTER`) — adaptive horizontal (`16:9` / `1:1`) or vertical (`9:16`) split-screen wipe with animated handle, muted BEFORE vs. vivid AFTER treatment, and delta proof badge.
   - `social-proof-card.js` (`window.SOCIAL_PROOF`) — layered UGC customer review stack, animated 5-star burst, verified buyer pill, and trust counter ribbon.
3. **5 Commercial Ad Blueprints (CSV Row → Runnable Project):**
   - `flash-sale` — Hook → Problem → Product Demo → Price Anchor → Countdown CTA
   - `before-after` — Hook → Pain (Before) → Wipe Reveal (After) → Proof Metric → Offer CTA
   - `social-proof` — Hook → Pain → 5-Star Review Stack → Verified Count → Offer CTA
   - `us-vs-them` — Hook → Old Way vs. New Way Comparison Split → Speed/Cost Proof → Offer CTA
   - `saas-launch` — Hook → Pain Metric → Product UI Spotlight → Feature/ROI Bullets → Free Trial CTA
4. **CSV-to-Matrix CLI (`cm-pro matrix`) & Ad-Manager Delivery Bundle (`cm-pro export-ads`):**
   - Expands a single UTF-8 CSV brief across `hooks × langs × aspects` and computes projected COGS before rendering.
   - Exports agency-named MP4s (`<Brand>_<Angle>_<Hook>_<Lang>_<Aspect>_<Style>.mp4`), UTF-8 BOM `ad-copy.csv` for Meta & TikTok Ads Manager (with UTM tracking), `policy-safezone-report.json/html`, and an offline single-file **`review.html`** Client Approval Matrix Gallery (filterable by aspect/hook/lang/status with `localStorage` approvals + feedback export).

---

## 5. Immediate 14-Day Go-To-Market Playbook (Jan 2 – Jan 16, 2027)

1. **Complete Launch Ops Prerequisites:** Commit and push private `code-motion-pro` (currently ~7k lines with 0 git commits), render the **18 missing sample MP4s + stills** into `pilot-kit/sample-delivery/`, provision production Cloudflare KV + Ed25519 keys + Direct Stripe (Thailand) secrets in `worker/wrangler.toml`, deploy the Worker, and wire `NEXT_PUBLIC_CHECKOUT_*` into `apps/web/` to exit waitlist mode.
2. **Thai/SEA Agency Spec Outreach (Line / Facebook Messenger / LinkedIn):** Pick 10 boutique performance agencies, deliver the live 6–18 variant spec matrix (`review.html` + rendered MP4s) for one of their active client products, and pitch the **฿15,000 48-Hour Sprint** (100% credited toward a **฿35k–฿50k/mo** retainer, capped at 2–3 concurrent active retainers).
3. **MIT Open-Core Upgrade Funnel:** Merge `stage` and tag `v0.7.14` (Living MIT Core), surface `@code-motion/pro` in the MIT [README.md](../README.md), CLI help/docs, and Studio UI, and distribute the free skill across Claude Code, Cursor, Codex, and Antigravity plugin registries.
4. **Build-in-Public Matrix Demos (X / YouTube / TikTok):** Publish side-by-side demos showing **`1 CSV → 18 rendered, policy-checked ad variants in minutes`**, linking directly to Stripe checkout (`$39/mo` / `$99/mo`) and the 48h agency sprint page.
