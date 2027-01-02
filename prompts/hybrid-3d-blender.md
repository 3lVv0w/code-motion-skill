I want a narrated product launch, technical explainer, or showcase video combining deterministic 3D animation from **Blender** or **Unreal Engine** with crisp Canvas 2D HUD overlays (`window.H`, `window.LAYOUT`, `window.ADKIT`, `window.SOUND`) in `code-motion`.

MY STORY / 3D SCENES:
[Describe your 3D subject, camera motion (turntable orbit, hero push-in, exploded cutaway, Unreal environment flythrough), `.glb`/`.blend` or UE clip paths, key callouts/specs, and target aspect ratio (`16:9`, `9:16`, or `1:1`). If this is left as is, ask me for it before building.]

STORYBOARD FIRST: before rendering 3D clips or building the animation, make a VISUAL storyboard and wait for my OK.
- One HTML page (or artifact) with a grid of panels, one per beat (about 5–8).
- Under each panel: beat number, start and end time, 3D scene summary (Blender preset / `.blend` / Unreal MRQ shot, camera angle, lighting, `layer`, `blendMode`), Canvas 2D HUD overlays (title card, spec callout, progress bar), exact on-screen text, narration lines (~2.2 English words/s or ~4.5 Thai syllables/s), and key sounds.
- Below the grid, list every fact, figure, and source verified or marked illustrative.
When I approve it (or after my changes), build `timing.js`, `scenes.json` (plus `scenes-vertical.json` / `scenes-square.json` if framing differs), `visuals.js`, `score.js`, and `narration.json`.

WHAT TO BUILD — TRACK A: BLENDER-AS-CODE (`bun run blender <id>`)
- **Declarative 3D scenes (`scenes.json`)**: tracked in git; never commit rendered `.mp4`/`.webm`/`.png` outputs or `.blender-cache.json`.
  - Match `timing.js` beat IDs directly via `"beat": "<beatId>"` (or specify `from` / `duration` in seconds) so 3D camera timing stays locked if you later call `shift()` in `timing.js`.
  - Set `defaults: { width: 1280, height: 720, fps: 60, engine: "eevee", samples: 32 }` (auto-adapts to `1080x1920` for `-vertical` and `1080x1080` for `-square`).
  - Choose a built-in procedural preset (`"product-turntable"`, `"hero-orbit"`, `"logo-extrude"`, optionally referencing a local `.glb`/`.gltf`/`.obj`/`.stl`/`.svg` via `"asset"`) OR point to a custom `"blendFile"` and optional Python `"script"` receiving `CODE_MOTION_SPEC`.
  - Use `"format": "webm"` (or `"transparent": true`) for transparent VP9 alpha (`yuva420p`) overlays that float cleanly on top of Canvas 2D backgrounds (`layer: "foreground"`).
- **Render & cache**:
  1. `bun run blender <id> --check` — verify local Blender & `ffmpeg` availability.
  2. `bun run blender <id> [--dry-run]` — renders scenes headlessly (`blender --background --python scripts/blender_bridge.py`) into `public/3d/<id>/<name>.<ext>`, cached by SHA-256 of scene JSON + referenced assets.

WHAT TO BUILD — TRACK B: UNREAL ENGINE SEQUENCER / MRQ (`bun run ingest:3d <id>`)
1. **Export exact beat markers:** Run `bun run ingest:3d <id> --export-markers` to write `3d-markers.json` and CMX 3600 `3d-markers.edl` from `timing.js` for Unreal Sequencer / Blender Timeline alignment.
2. **Ingest & normalize MRQ renders:** Run `bun run ingest:3d <id> --input <mp4-mov-or-png-seq-dir> --name <clip-name> --beat <beatId>` (add `--alpha` or `--matte <matte-path>` for VP9 alpha WebM, `--blend screen` for additive Niagara/VFX passes) to normalize to `60 fps` Rec.709 composition-exact clips in `public/3d/<id>/`.

CANVAS HUD & COMPOSITING (`visuals.js`)
- Register rendered clips on `window.VIDEOS[<id>].clips`:
  - Background 3D footage (`layer: "background"`, default): keep the canvas transparent where 3D shows through (`ctx.clearRect(0, 0, W, H)`).
  - Foreground 3D / VFX overlays: set `layer: "foreground"` (with transparent WebM) or `blendMode: "screen"` (additive glow/particles over dark Canvas scenes).
- Pure deterministic `draw(ctx, W, H, t)` (seeded `H.rng` only, never `Math.random()`).
- Synthetic media disclosure: standard 3D CGI renders from Blender/Unreal (`containsSyntheticMedia: false` unless combined with realistic AI-generated footage or human anchors).

SOUND PALETTE (`window.SOUND`)
- Pair camera reveals and mechanical/product beats with `whoosh`, `subDrop`, `click`, `pop`, and `riser` (`k.sfx.*`).
- With voiceover, keep transitions `{ minor: true }` and enable `{ voiceover: true }` in `score(k)`.
