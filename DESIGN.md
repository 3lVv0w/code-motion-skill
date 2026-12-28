---
name: Code Motion
description: Broadcast Control Deck dark-mode design system matching Code Motion Studio for video-as-code documentation, 32 style engines, and ad matrix workflows.
colors:
  studio-canvas: "#0b0d10"
  studio-deck: "#11151b"
  studio-panel: "#161b23"
  studio-panel-hover: "#1c232d"
  studio-inset: "#0d1015"
  border-hairline: "#252d3a"
  border-strong: "#364152"
  ink-primary: "#f2efe9"
  ink-secondary: "#a8b3c2"
  ink-muted: "#8592a4"
  ink-dim: "#6e7b8c"
  accent-signal: "#ff4d2e"
  accent-signal-hover: "#ff6448"
  accent-signal-ink: "#ff7158"
  accent-lime: "#b8ff3b"
  accent-amber: "#ffb020"
  accent-cyan: "#38bdf8"
  accent-violet: "#a78bfa"
typography:
  display:
    fontFamily: "'Oswald', 'Kanit', 'IBM Plex Sans Thai', sans-serif"
    fontSize: "2.45vw"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "0.02em"
  heading:
    fontFamily: "'Oswald', 'Kanit', 'IBM Plex Sans Thai', sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "0.02em"
  card-title:
    fontFamily: "'Oswald', 'Kanit', 'IBM Plex Sans Thai', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.03em"
  body:
    fontFamily: "'IBM Plex Sans Thai', 'Kanit', -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  code-mono:
    fontFamily: "'IBM Plex Mono', 'Space Mono', ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "0.04em"
rounded:
  xs: "2px"
  sm: "4px"
  md: "6px"
spacing:
  xs: "4px"
  sm: "12px"
  md: "20px"
  lg: "32px"
  xl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.accent-signal}"
    textColor: "{colors.studio-canvas}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.accent-signal-hover}"
  button-secondary:
    backgroundColor: "{colors.studio-panel}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
  button-secondary-hover:
    backgroundColor: "{colors.studio-panel-hover}"
  card-surface:
    backgroundColor: "{colors.studio-panel}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "20px"
  workbench-stage:
    backgroundColor: "{colors.studio-deck}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "0px"
---

# Design System: Code Motion

## Overview
**Creative North Star: "The Broadcast Control Deck"**
The Code Motion website shares the exact visual architecture of **Code Motion Studio** (`studio/src/styles.css`) and **Style Gallery** (`examples/tutorial/style-gallery.html`). Deep obsidian canvas grounds (`#0b0d10`) overlaid with a 32×32px calibration grid house layered dark-slate decks (`#11151b`) and panels (`#161b23`), pairing condensed uppercase `Oswald` broadcast display headers with `IBM Plex Mono` controls and `IBM Plex Sans Thai` / `Kanit` readable bilingual copy.

Semantic signal colors perform strict duty across every screen: Broadcast REC Signal (`#ff4d2e`) marks live actions and primary conversion buttons, Phosphor Lime (`#b8ff3b`) designates MIT open-source status and verified masters, Telemetry Cyan (`#38bdf8`) handles links, focus rings, and inline code symbols, and Studio Amber (`#ffb020`) anchors Thai/SEA Sprint highlights.

**Key Characteristics:**
- Deep obsidian broadcast ground (`#0b0d10`) with fixed `32px` hairline calibration grid (`rgba(255, 255, 255, 0.018)`)
- Condensed `Oswald` uppercase display lockups (`CODE-MOTION`) and section titles paired with `IBM Plex Mono` UI tabs, pills, and terminal readouts plus `IBM Plex Sans Thai` / `Kanit` bilingual prose
- Sharp machined corners (`2px` badges/segments, `4px` buttons/inputs, `6px` panels/workbench) with `1px` slate hairlines (`#252d3a` / `#364152`)
- Live interactive Canvas 2D deterministic workbench viewport rendering synced directly on `#0d1015`

## Colors
Strict dark-surface layering keeps `ink-primary` (`#f2efe9`) and `ink-secondary` (`#a8b3c2`) effortlessly legible while reserving high-saturation broadcast signals strictly for semantic roles.

### Primary & Surface Roles
- **Studio Canvas (`#0b0d10`)**: Global background ground with fixed 32×32px drafting grid and primary text ink (`#0b0d10`) on solid `#ff4d2e` / `#ffb020` buttons.
- **Studio Deck (`#11151b`)**: Telemetry ribbon, filter bars, command switcher header, alternating bands, and footer ground.
- **Studio Panel / Hover (`#161b23` / `#1c232d`)**: Comparison cards, style tiles, pricing tiers, and secondary control surfaces.
- **Studio Inset (`#0d1015`)**: Terminal blocks, search inputs, segmented rails, and Canvas viewport backing.
- **Border Hairline / Strong (`#252d3a` / `#364152`)**: Crisp 1px structural rules framing panes and cards.
- **Ink Primary / Secondary / Muted (`#f2efe9` / `#a8b3c2` / `#8592a4`)**: Bone white headlines, cool silver body prose, and accessible muted metadata labels (`>= 4.5:1` AA on `#161b23`).
- **Broadcast Signal (`#ff4d2e` / `#ff6448` / `#ff7158`)**: REC status dot, active nav/filter segments, and primary CTA buttons (`#0b0d10` text).
- **Phosphor Lime (`#b8ff3b`)**: MIT open-source badges, copy confirmations, and mastered audio telemetry.
- **Telemetry Cyan (`#38bdf8`)**: Inline code highlights, focus outlines, and interactive navigation links.
- **Studio Amber (`#ffb020`) & Violet (`#a78bfa`)**: Numeric literals, timing callouts, and 48h SEA Sprint highlights.

### Named Rules
**The Broadcast Signal Rule.** `#ff4d2e` is reserved for REC dots, active control-rail tabs, Pro indicators, and primary CTAs—always paired with `#0b0d10` text when solid-filled.
**The Machined Corner Rule.** Corners stay crisp (`2px`, `4px`, `6px`) with `1px` structural hairlines rather than soft rounded pill containers or drop-shadow bloat.

## Typography
**Display / Body / Code / Thai Fonts:** Self-hosted `Oswald` (400–700), `Kanit` (400, 600, 800 Latin + Thai), `IBM Plex Sans Thai` (400, 600, 700 Latin + Thai), `IBM Plex Mono` (400, 600), and `Space Mono` (700) served locally from `/fonts/` with zero external stylesheet fetches and zero `Inter`.

### Hierarchy
- **Display** (`Oswald` 700 uppercase, `2.45vw` on desktop / `28px` mobile, `0.02em` tracking, `1.08` line-height): Hero statement proportional to the broadcast viewport.
- **Section Heading** (`Oswald` 700 uppercase, `24px–36px`, `0.02em` tracking, `1.15` line-height): Page titles and section leads inside `max-w-6xl` decks.
- **Card Title** (`Oswald` 700 uppercase, `16px–18px`, `0.03em` tracking, `1.3` line-height): Panel headings paired cleanly with compact `2px` monospace pills.
- **Body** (`IBM Plex Sans Thai` / `Kanit` 400–500, `13.5px–16px`, `1.6` line-height): Readable bilingual English and Thai explanations.
- **Code & Controls** (`IBM Plex Mono` 400–600, `11px–13.5px`, `tabular-nums`): Control rail tabs, CLI snippets, button labels, and telemetry readouts.

## Layout
- **Container & Gutters:** Hero workbench aligns to `75.3vw` at desktop widths `>= 768px`, paired with a full-width 5-column Studio Telemetry Ribbon (`max-w-7xl`) and `max-w-6xl` (`1152px`) lower bands (`px-4 md:px-6`).
- **Breakpoints:** Tailwind `sm` (`640px`), `md` (`768px` — shifts stacked workbench into horizontal 3-pane stage), `lg` (`1024px`), `xl` (`1280px`).
- **Band Cadence:** Alternating `#0b0d10` (canvas) and `#11151b` (deck) sections separated by `1px solid #252d3a` rules (`py-16 md:py-20`).

## Elevation & Depth
Dark panels gain clarity through background value steps (`#0b0d10` -> `#11151b` -> `#161b23` -> `#1c232d`) and crisp `1px` borders (`#252d3a` / `#364152`). Only the centerpiece workbench stage and highlighted Agency tier carry `--shadow-deck` (`0 18px 50px rgba(0, 0, 0, 0.55)`).

## Shapes
- **Pills & Segments** (`2px` radius): Status badges (`MIT`, `PRO`, `Open Source`), nav-tab items, filter pills, and inline code spans.
- **Controls & Inputs** (`4px` radius): Primary/secondary buttons, control bars, terminal blocks, search fields, and deliverable sub-cards.
- **Panels & Workbench** (`6px` radius): Cards, tier columns, IDE install blocks, closing CTA deck, and the 3-pane workbench stage.

## Components
- **Broadcast Control Rail Navbar:** Sticky `52px` translucent bar (`bg-[#0b0d10]/95 backdrop-blur-md border-b border-[#252d3a]`) with pulsing-style REC dot + `CODE-MOTION` uppercase `Oswald` mark left, segmented `.nav-tabs` capsule (`Install`, `32 Styles`, `Examples`, `Pricing`) center with active route highlight (`rgba(255,77,46,0.14)`), and solid `#ff4d2e` `Style Playground` button right.
- **Studio Telemetry Ribbon:** 5-cell tabular metrics bar below the hero stage displaying factual counts (`32 MIT / 3 PRO`, `60 FPS · -14 LUFS`, `16:9 · 9:16 · 1:1`, `6 PLATFORMS`, `$0 MIT / $39 PRO`).
- **Tri-Pane Deterministic Workbench:** `#11151b` `6px`-rounded deck (`1px solid #364152`) split `30% / 51% / 19%` on desktop: syntax-highlighted `draw()`/`score()` editor left, `#0d1015` live synchronous Canvas 2D renderer center (showing Blueprint orbital geometry, Manga speed lines, Tech Glow radar, Risograph halftones, or Editorial Map routes at `16:9`, `9:16`, or `1:1`), and `#161b23` aspect/style selector rail right.
- **Catalog, CLI & Pricing Panels:** `#161b23` `6px`-rounded containers (`1px solid #252d3a`) with `Oswald` headings, semantic `2px` monospace pills, dark `#0d1015` copyable CLI strips, and bilingual EN/TH Sprint controls.

## Do's and Don'ts

### Do:
- **Do** self-host all `.woff2` fonts in `/fonts/` (`Oswald`, `Kanit`, `IBM Plex Sans Thai`, `IBM Plex Mono`, `Space Mono`) and keep `/gallery/index.html` synced from `examples/tutorial/style-gallery.html`.
- **Do** match Studio visual parity across all routes (`/`, `/ide/`, `/styles/`, `/pricing/`, `/feedback/`, `/privacy/`, `/terms/`, and `/gallery/index.html`).
- **Do** render `#0b0d10` text on `#ff4d2e` signal and `#ffb020` amber solid buttons (`>= 4.5:1` contrast) and disclose the Remotion 1–3 seat vs. 4+ employee Company License rule transparently on `/pricing/`.
- **Do** separate MIT `v0.7.13` capabilities cleanly from `@code-motion/pro` and fall back honestly to `#get-pro` when checkout env vars are unset.

### Don't:
- **Don't** place small eyebrow or kicker badges above `<h1>`–`<h3>` headings.
- **Don't** introduce `Inter`, soft daylight light-mode backgrounds, gradient text, or `4px 4px 0` hard offset shadows in `apps/web/`.
- **Don't** invent customer logos, user metrics, or testimonials.
- **Don't** load external font stylesheets or analytics scripts from remote CDNs.
