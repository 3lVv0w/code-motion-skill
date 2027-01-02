# Overlays, Kits, Mapcast, Thumbnails & Automation

## 1. Automatic Brand, Copyright & AI Platform Overlays (`brandOverlay.ts` & `aiPlatform.ts`)

`VideoCanvas.tsx` automatically calls `drawBrandOverlay(ctx, ...)` after `video.draw(ctx, width, height, t)` on every video:

- **Copyright Watermark:** Subtle frosted pill rendered throughout (bottom-right in `16:9` and `1:1`, top-right in `9:16`).
- **Subscribe / Follow CTA Pill:** Animated pill in the final `ctaDurationSec` seconds (default `4.0 s`, top-right in `16:9`, top-center in `9:16` and `1:1`).
  - `ctaMode: "auto"` uses watermark-safe **`"clean"`** mode (target handle only, zero competitor platform grid) on both **`9:16` portrait** and **`1:1` square**, and `"multi-platform"` on `16:9`. Override per video with `brand: { ctaMode: "multi-platform" | "clean" }`.
  - Commercial ads: set `safeMode: "ad"` and `brand: { ctaStyle: "commercial", ctaHeadline, ctaButtonLabel, ctaUrl, ctaAccent }`.
- **AI Platform Badge (`#buildwith<platform>`):** Automatically detects the active platform (`aiPlatform.ts` → Gemini/Antigravity, Claude Code, Codex, Cursor, Windsurf, Copilot, etc.) and draws its vector logo + `#buildwith<platform>` pill (bottom-left in `16:9`/`1:1`, top-left in `9:16`; automatically shifts when map `attribution` is present).
  - For non-tech entertainment (horror, folklore, horoscopes, drama), pass `--ai-platform none` or set `brand: { aiPlatform: "none" }` and `youtube.aiPlatform: "none"` in `social.json`.
- **Language Adaptation:** Reads `video.brand.lang` → `video.lang` → `BRAND.defaultLang`. Always set `lang: "en"` or `"th"` on `window.VIDEOS[<id>]`.
- **Global & Env Overrides:** Configure `BRAND` in `src/config.ts` or `.env` (`REMOTION_COPYRIGHT_OWNER`, `REMOTION_COPYRIGHT_YEAR`, `REMOTION_SOCIAL_HANDLE`, `REMOTION_TIKTOK_HANDLE`, `REMOTION_INSTAGRAM_HANDLE`, `REMOTION_FACEBOOK_HANDLE`, `REMOTION_BRAND_LANG`, `REMOTION_AI_PLATFORM`, `REMOTION_SHOW_AI_PLATFORM`).

## 2. Creator Growth Overlays (`creatorOverlay.ts`) & Kinetic Captions (`KineticCaptions.tsx`)

Configure directly on `window.VIDEOS[<id>]`:
- `presenter`: foreground talking-head `videoSrc` PiP or audio-reactive circular `image` avatar pulsing via `computeSpeechActivity`.
- `series`: `{ name, episode, total, nextTitle, cliffhangerSec }` renders a corner episode badge (`EP. 01 / 05`) and final cliffhanger card (auto-hides top-left badge on portrait during top-center Brand CTA).
- `engagementPrompts`: timed `comment` / `save` / `poll` / `like` / `follow` cards (avoid A/B comment vote-bait on TikTok/IG/FB).
- `progressBar`: retention progress bar with optional beat `markers`.
- `captions`, `captionBottom`, `captionTheme` (`default`, `neon-tech`, `horror`, `gold-editorial`, `minimal-pill`, `pop-coral`), `highlightWords`: spring-animated word-timed captions rendered by `KineticCaptions.tsx`.

## 3. Safe Zones, Micro-SFX, Commercial Ad Kit & Micro-Motion Kit

- **Responsive Safe Zones (`src/lib/layout.js` / `window.LAYOUT`):**
  - `const vp = LAYOUT.viewport(W, H)` (or `{ mode: "ad" }` for `AD_ZONES`, keeping the bottom 30% clear on `9:16` for TikTok/Reels Shop Now bars).
  - Provides `vp.vertical`, `vp.square`, `vp.wide`, `vp.aspect`, `vp.scale`, `vp.safe` (`left`, `top`, `right`, `bottom`, `w`, `h`, `cx`, `cy`), `vp.captionBottom`, `LAYOUT.wrap(...)`, `LAYOUT.textBlock(...)`, and `LAYOUT.strings(table, lang)`.
- **Procedural Micro-SFX (`src/lib/sfx.js` / `k.sfx`):**
  - `k.sfx.pop(t, { f, gain, pan })` · `k.sfx.click(t, { f, gain, pan })` · `k.sfx.whoosh(t, { dur, dir, gain, pan })` · `k.sfx.subDrop(t, { dur, gain })` · `k.sfx.riser(t, { dur, gain, f0, f1 })`.
- **Commercial Ad Kit (`src/lib/adKit.js` / `window.ADKIT`):**
  - Deterministic Canvas 2D ad helpers: `packshot`, `priceSlash`, `promoBadge`, `promoCode`, `reviewCard`, `beforeAfter`, `countdownBar`, `endCard`, `fontFor` (`IBM Plex Sans Thai` + `Kanit` + `Inter`).
- **UI Micro-Motion Kit (`src/lib/motionKit.js` / `window.MOTION_KIT`):**
  - 47 deterministic UI micro-interactions indexed from `docs/interaction-library-zer0th.md` across `button`, `number`, `text`, `icon`, `loader`, `cursor`, plus `MOTION_KIT.drawPreview(ctx, previewId, w, h, t)`.

## 4. Animated Satellite & Choropleth Maps (`mapcast`)

- For 100% offline vector cartography and routes, use `window.MAP` + `window.DOC_MAP` (`prompts/editorial-map.md`).
- For real satellite imagery, 4,500+ admin boundaries, flag fills, disputed-border POVs, choropleths, or 3D globes, pair with `mapcast` (`prompts/satellite-mapcast.md`):
  1. Author scenes in `maps.json` (`maps-vertical.json` / `maps-square.json` for alternate framing).
  2. Run `bun run mapcast <id>` (writes cached assets to `public/maps/<id>/`).
  3. Attach `clips: [{ src: 'maps/<id>/clip.mp4', from, duration, fadeIn, fadeOut }]` and `images: [...]` on `window.VIDEOS[<id>]`.
  4. **Mandatory Attribution:** Copy the printed `credit:` line into `brand: { attribution: "..." }` so `drawBrandOverlay` renders the satellite credit pill.

## 4b. Hybrid 3D Animation (Blender & Unreal Engine)

- Pair pre-rendered 3D animations with transparent Canvas 2D HUDs, `KineticCaptions`, and Web Audio SFX (`prompts/hybrid-3d-blender.md`):
  - **Blender-as-Code (`bun run blender <id>`):** Declare shots in `scenes.json` (`scenes-vertical.json` / `scenes-square.json` for alternate ratios) with optional `"beat": "<beatId>"` synced to `timing.js`, using built-in presets (`product-turntable`, `hero-orbit`, `logo-extrude`) or custom `.blend`/`.py` scenes. Outputs deterministic `60 fps` MP4 or alpha VP9 WebM clips into `public/3d/<id>/` with SHA-256 caching (`.blender-cache.json`).
  - **Unreal Engine MRQ (`bun run ingest:3d <id>`):** Export `3d-markers.json` + CMX 3600 `3d-markers.edl` from `timing.js` (`--export-markers`), then normalize rendered MP4/MOV or numbered PNG/EXR sequences (`--input ... --name ... --beat ... [--alpha | --matte ...]`) to composition-exact `60 fps` Rec.709 assets in `public/3d/<id>/`.
  - **Compositing (`window.VIDEOS[<id>].clips`):** Set `layer: "background"` (default, beneath Canvas 2D HUD) or `layer: "foreground"` (alpha WebM over Canvas), plus optional `blendMode` (`"screen"`, `"multiply"`, `"lighten"`, `"overlay"`) for additive VFX/Niagara passes.

## 5. Dedicated Thumbnails (`ThumbnailCanvas.tsx`), Multi-Variant Batching & Autonomous Pipeline

- **Thumbnails (`bun run thumbnail <id>`):**
  - Generates dedicated `16:9` YouTube thumbnails and `9:16` TikTok/IG profile-grid-safe covers (`--title "<2-4 punchy words>" --badge "..." --at <sec> --aspect 16:9|9:16|1:1|all --theme neon-cyan|bold-yellow|horror-red|editorial-gold|clean-light --variants --safe-grid`).
  - Never ship raw frame 0 (`-0.png`) as a YouTube thumbnail.
- **Multi-Variant Matrix (`bun run variants <id>`):**
  - Define `hooks: [{ id, text }]` + beat `chapter` titles in `narration.json` and translations in `narration-<lang>.json`.
  - Confirm batch size/cost with the user before running `bun run variants <id> --hooks all --langs en,th --aspects all`.
  - Export social metadata & validated YouTube chapters via `bun run social <id>`.
- **Autonomous Project Generator & Pipeline (`bun run generate` / `bun run pipeline`):**
  - `bun run generate --topic "<topic>" [--format explainer|ad] [--style <style>] [--lang en|th] [--provider auto|gemini|anthropic|openai|template]` scaffolds `timing.js`, `narration.json`, `visuals.js`, `score.js`, and `social.json` in `projects/<id>/` and registers in `projects/index.ts`.
  - `bun run pipeline` tracks state in `projects/.pipeline-state.json` through Generate → Voiceover & Captions → Static Lint → Lint Stills → Render → Thumbnail → Social Manifest → Policy Audit → Safe-Mode Submit (`yt`, `ig`, `fb`, `tt`, `x`, `li`; `--publish` only when explicitly asked).
  - Launch Code Motion Studio UI anytime with `bun run ui` (`http://127.0.0.1:4310`) to view Kanban status, click **Run Preflight**, manage the **10/10 Quality Gate**, sync analytics, and review cost/token telemetry.
