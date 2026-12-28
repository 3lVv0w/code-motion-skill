# Remotion Shell, Project Layout & Style Registry

This reference covers both the **monorepo engine** (`examples/tutorial/`) and the **standalone Remotion shell** for installing `code-motion` into a separate repository.

## 1. Directory Structure (`examples/tutorial/` or Standalone Shell)

```text
<video-app>/
  package.json
  tsconfig.json
  .gitignore
  scripts/
    render.ts             # bun run render <id>: WAV -> MP4 -> -14 LUFS polish (--aspect, --hook, --lang, --audio, --loop)
    stills.ts             # bun run stills <id> <t1> <t2>...: PNGs for storyboards & checks
    lint-stills.ts        # bun run lint-stills <id>: automated text bounds, safe-zone & caption overlap check
    static-lint.ts        # bun run lint:static <id>: determinism, Thai slice, explicit lang & ID check
    lint-policy.ts        # bun run lint:policy <id>: 4-platform 2025-2026 policy guardrails
    preflight.ts          # bun run preflight <id>: unified static-lint + verify + lint-stills + lint:policy gate
    verify.ts             # bun run verify [<id>]: static-lint, tsc, bun test, fonts.css, inkbox & ffmpeg checks
    inkbox.ts             # bun run inkbox <margin> <png>... [--ignore x,y,w,h]: safe-margin ink check
    thumbnail.ts          # bun run thumbnail <id>: 16:9 YouTube thumb & 9:16 profile-grid cover
    voiceover.ts          # bun run voiceover <id>: local-first TTS + paid APIs + multi-speaker cast & effects
    voiceover-beats.ts    # bun run voiceover-beats <id>: per-beat TTS + word-timed captions JSON + .srt
    setup-local-tts.sh    # bun run tts:local / tts:local:check: self-hosted F5-TTS-TH-V2 + mlx-audio (:8880)
    captions.ts           # bun run captions <id>: rebuild word-timed captions JSON + .srt from cached beats
    music.ts              # bun run music <id>: procedural, ACE-Step 1.5, Gemini Lyria, or ElevenLabs Music
    audio-polish.ts       # -14 LUFS broadcast loudnorm + optional seamless loop micro-fades
    variants.ts           # bun run variants <id>: batch hook × language × aspect rendering
    social.ts             # bun run social <id>: export .social.json + YouTube chapters
    generate-project.ts   # bun run generate: scaffold explainer or commercial ad project
    pipeline.ts           # bun run pipeline: stateful Topic -> Render -> Multi-Platform Submit
    mapcast.ts            # bun run mapcast <id>: maps.json -> public/maps/<id>/*
    schedule-social.ts    # bun run schedule: 6-platform (yt,ig,fb,tt,x,li) optimal UTC scheduling
    reboost-youtube.ts    # bun run reboost:yt: YouTube old-video packaging & thumbnail revival CLI
    cost.ts / tokens.ts   # bun run cost / bun run tokens: production spend & LLM token tracking
  src/
    index.ts              # registerRoot
    config.ts             # default size, ASPECT_PRESETS, 60 fps, 14 OFL fonts, logo, BRAND
    Root.tsx              # video, audio, and thumbnail compositions
    VideoCanvas.tsx       # canvas renderer, mapcast clips, KineticCaptions, creator & brand overlays
    KineticCaptions.tsx   # word-timed spring captions (6 themes)
    ThumbnailCanvas.tsx   # dedicated thumbnail & 9:16 cover canvas
    videos/index.ts       # imports lib, 32 style engines, canonical videos & local projects/index.ts
    videos/<id>/          # timing.js, visuals.js, score.js, optional narration.json, music.json, maps.json
    lib/                  # harness, sound, sfx, layout, adKit, motionKit, world-atlas, map, clips,
                          # aiPlatform, brandOverlay, creatorOverlay, thumbnailOverlay
    style/                # 32 style projection engines + registry.js (window.STYLE_CATALOG)
  public/fonts/           # 14 self-hosted OFL font families + fonts.css
```

## 2. `package.json` & Dependencies (Monorepo Sync)

```json
{
  "name": "code-motion-tutorial",
  "private": true,
  "scripts": {
    "studio": "remotion studio src/index.ts",
    "ui": "bun run ../../studio/server.ts",
    "cost": "bun scripts/cost.ts",
    "cost:backfill": "bun scripts/cost.ts --backfill",
    "tokens": "bun scripts/tokens.ts",
    "render": "bun scripts/render.ts",
    "stills": "bun scripts/stills.ts",
    "thumbnail": "bun scripts/thumbnail.ts",
    "voiceover": "bun scripts/voiceover.ts",
    "voiceover-beats": "bun scripts/voiceover-beats.ts",
    "tts:local": "bash scripts/setup-local-tts.sh --start",
    "tts:local:check": "bash scripts/setup-local-tts.sh --check",
    "music": "bun scripts/music.ts",
    "captions": "bun scripts/captions.ts",
    "variants": "bun scripts/variants.ts",
    "lint-stills": "bun scripts/lint-stills.ts",
    "lint:static": "bun scripts/static-lint.ts",
    "lint:policy": "bun scripts/lint-policy.ts",
    "lint:policy:all": "bun scripts/lint-policy.ts --all",
    "lint:policy:backfill": "bun scripts/lint-policy.ts --backfill-ledger",
    "preflight": "bun scripts/preflight.ts",
    "social": "bun scripts/social.ts",
    "generate": "bun scripts/generate-project.ts",
    "videomd": "bun scripts/videomd.ts",
    "discover": "bun scripts/discover-topics.ts",
    "pipeline": "bun scripts/pipeline.ts",
    "mapcast": "bun scripts/mapcast.ts",
    "inkbox": "bun scripts/inkbox.ts",
    "setup-style": "bun scripts/setup-style.ts",
    "new-style": "bun scripts/new-style.ts",
    "upload:yt": "bun scripts/upload-youtube.ts",
    "reboost:yt": "bun scripts/reboost-youtube.ts",
    "localize:yt": "bun scripts/localize-youtube.ts",
    "track:yt": "bun scripts/track-youtube.ts",
    "analytics:yt": "bun scripts/analytics-youtube.ts",
    "upload:ig": "bun scripts/upload-instagram.ts",
    "upload:fb": "bun scripts/upload-facebook.ts",
    "upload:tt": "bun scripts/upload-tiktok.ts",
    "upload:x": "bun scripts/upload-x.ts",
    "upload:li": "bun scripts/upload-linkedin.ts",
    "schedule": "bun scripts/schedule-social.ts",
    "typecheck": "bunx tsc --noEmit",
    "test": "bun test",
    "verify": "bun scripts/verify.ts"
  },
  "dependencies": {
    "@remotion/bundler": "4.0.549",
    "@remotion/cli": "4.0.549",
    "@remotion/renderer": "4.0.549",
    "msedge-tts": "^2.1.0",
    "react": "19.2.7",
    "react-dom": "19.2.7",
    "remotion": "4.0.549"
  },
  "devDependencies": {
    "@types/bun": "^1.4.5",
    "@types/react": "^19.3.3",
    "@types/react-dom": "^19.3.0",
    "typescript": "^7.0.2"
  }
}
```

> **Note on `msedge-tts`:** Kept only for backwards compatibility with explicit `--engine edge` legacy calls. New projects default to local TTS (`bun run tts:local`) or configured paid TTS engines.

## 3. Standalone Shell Minimal Files

When setting up a fresh video app outside `examples/tutorial/`:

- **`tsconfig.json`**: `target: "ES2022"`, `module: "ESNext"`, `moduleResolution: "Bundler"`, `jsx: "react-jsx"`, `strict: true`, `allowJs: true`, `types: ["bun"]`.
- **`.gitignore`**: exclude `node_modules/`, `out/`, `*.mp4`, `*.wav`, `*.mp3`, `*.webm`, `*.mov`, `.remotion/`, `.env`, `.env.*`.
- **`src/index.ts`**: `import { registerRoot } from "remotion"; import { Root } from "./Root"; registerRoot(Root)`.
- **`src/config.ts`**: exports `FPS = 60`, `WIDTH = 1280`, `HEIGHT = 720`, `SAMPLE_RATE = 48000`, `ASPECT_PRESETS`, `FONT_SPECS`, `FONT_SAMPLE`, `LOGO`, and `BRAND` (`ctaMode: "auto"`).
- **`src/videos/index.ts`**: imports `../lib/*` first, then `../style/*`, then each video's `timing.js`, `visuals.js`, `score.js` (and optional `vertical.js` / `square.js`). Video IDs must match `[a-zA-Z0-9-]+`.

## 4. 32 Built-In Style Engines (`src/style/registry.js`)

Preview all 32 live in `examples/tutorial/style-gallery.html`. Most slugs match `src/style/<slug>.js` ↔ `prompts/<slug>.md` 1:1; note the **5 non-identical mappings** below:

| Style ID (`registry.js`) | Engine File (`src/style/`) | Prompt Template (`prompts/`) |
| --- | --- | --- |
| `manga` | `manga.js` | `voiceover-video-prompts.md` |
| `music-video` | `music-video.js` | `suno-music-video-prompt.md` |
| `product-launch` | `product-launch.js` | `product-launch-keynote.md` |
| `vintage-lithograph` | `lithograph.js` | `vintage-lithograph.md` |
| `voxel` | `voxel.js` | `voxel-diorama.md` |

All other 27 style IDs match `src/style/<id>.js` ↔ `prompts/<id>.md` directly (`blueprint`, `wireframe`, `low-poly`, `flat-science`, `tech-glow`, `chalkboard-math`, `risograph`, `retro-crt`, `synthwave`, `film-noir`, `whiteboard`, `watercolor`, `clay-iso`, `editorial-map`, `swiss-bauhaus`, `news-journal`, `brutalist`, `circuit-pcb`, `xray-scan`, `pixel-rpg`, `ukiyoe`, `art-deco`, `origami`, `visual-parable`, `data-chart`, `timeline`, `emoji-sticker`).

Add more styles anytime via:
- Futurepedia AI Style Atlas extraction: `bun run setup-style prompts/<slug>.md --register`
- Custom internal engine scaffold: `bun run new-style <slug>`

## 5. Video Script Contract & Shared Timing Table

Keep every event timestamp in `timing.js` so `visuals.js`, `score.js`, and scrolling camera stops never drift:

```js
// src/videos/<id>/timing.js
;(function () {
  const beats = [
    { id: "cover", start: 0, dur: 2.5 },
    { id: "problem", items: [0.4, 1.1, 1.8], dur: 3.5 },
    { id: "demo", items: [0.3, 1.6], dur: 4 },
    { id: "cta", items: [0.5], dur: 3 },
  ]
  let t = 0
  for (const b of beats) {
    b.start = t
    b.at = (b.items || []).map((dt) => b.start + dt)
    t = b.start + (b.dur || 2.5)
  }
  const shift = (fromId, dt) => {
    let on = false
    for (const b of beats) {
      if (b.id === fromId) on = true
      if (on) { b.start += dt; b.at = b.at.map((x) => x + dt) }
    }
  }
  const T = Object.fromEntries(beats.map((b) => [b.id, b]))
  window.TIMING = window.TIMING || {}
  window.TIMING["<id>"] = { beats, T, shift, duration: t }
})()
```

```js
// src/videos/<id>/visuals.js
;(function () {
  const draw = (ctx, W, H, t) => { /* pure deterministic function of t */ }
  window.VIDEOS = window.VIDEOS || {}
  window.VIDEOS["<id>"] = {
    ...window.VIDEOS["<id>"],
    draw,
    duration: window.TIMING["<id>"].duration,
    lang: "en", // required: "en" | "th" | BCP-47
  }
})()

// src/videos/<id>/score.js
;(function () {
  window.VIDEOS["<id>"].score = (k) => {
    /* k.sfx / k.play / SOUND.kit synced to window.TIMING["<id>"].T */
  }
})()
```

## 6. Multiple Aspect Ratios (`16:9`, `9:16`, `1:1`) & Frame Rate

Register additional aspect cuts or render on the fly via `--aspect 9:16` / `--aspect 1:1` / `--square`:

```js
// vertical.js (1080×1920)
window.VIDEOS["<id>-vertical"] = { ...window.VIDEOS["<id>"], width: 1080, height: 1920 }
// square.js (1080×1080)
window.VIDEOS["<id>-square"] = { ...window.VIDEOS["<id>"], width: 1080, height: 1080 }
```

- Always read `const vp = window.LAYOUT.viewport(W, H)` (`vp.vertical`, `vp.square`, `vp.wide`, `vp.safe`, `vp.captionBottom`) instead of hardcoding `H > W`.
- For portrait-first videos, prefer one tall scrolling canvas (`camY(t)` advancing on beat ends) over shrunk landscape panels, keeping critical content clear of top 220 px and bottom 340 px phone UI.
- Default FPS is `60` (`fps: 30` optional per video). Step grain/flicker on a fixed clock (`Math.floor(t * 24)`).

## 7. Self-Hosted Fonts & Clustered Scripts (Thai, Devanagari, Khmer)

- **14 self-hosted OFL families** live in `public/fonts/fonts.css`: `Archivo Black`, `Fredoka`, `IBM Plex Mono`, `IBM Plex Sans Thai`, `Inter`, `Kanit`, `Mali`, `Montserrat`, `Oswald`, `Patrick Hand`, `Silkscreen`, `Space Mono`, `Special Elite`, `VT323`.
- Every font used on canvas must appear in `FONT_SPECS` and `FONT_SAMPLE` (`src/config.ts`).
- Switch fonts conditionally for non-Latin scripts:
  ```js
  const THAI = /[\u0E00-\u0E7F]/
  const F = (size, s) => (THAI.test(s) ? `700 ${size}px "Mali"` : `400 ${size}px "Patrick Hand"`)
  ```
- **Never** animate Thai/clustered scripts with `.slice()` / `.substring()` on raw code units (vowels/tone marks detach into dotted circles). Draw the full string and reveal with a `ctx.clip()` rect, or split grapheme clusters first:
  ```js
  const GRAPHEME = new Intl.Segmenter("th", { granularity: "grapheme" })
  const segs = [...GRAPHEME.segment(text)].map((g) => g.segment)
  const shown = segs.slice(0, count).join("")
  ```

## 8. Stills, Headless Chrome & Audio Verification

- `bun run stills <id> 0 <beat times...> <last>` uses Remotion's headless Chrome (`ensureBrowser()` / `openBrowser("chrome")`) in one pass so CI/headless environments without desktop Chrome still work.
- `bun run preflight <id>` and `bun run verify <id>` automate:
  - Static code checks (`static-lint.ts`)
  - TypeScript (`bunx tsc --noEmit`) & unit tests (`bun test`)
  - `public/fonts/fonts.css` integrity
  - Safe-margin ink check (`scripts/inkbox.ts 64 out/<id>-*.png --ignore x,y,w,h`)
  - `ffmpeg` peak/loudness (`volumedetect`, target `-6` to `-1` dB max after `-14 LUFS` normalization) & silence detection (`silencedetect=noise=-50dB:d=1`)
