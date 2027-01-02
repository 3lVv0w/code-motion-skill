---
name: code-motion
description: Make, edit or re-render product videos and animated explainers as code — canvas visuals and Web Audio sound, rendered to MP4 with Remotion, styled from an AI Style Atlas prompt. Use when the user asks for a trailer, explainer, promo, documentary loop or social clip of their product, wants to change one, or wants a lost MP4 rendered again.
---

# Code motion

A video is two plain browser scripts plus a shared timing table inside a thin Remotion shell:

- `src/videos/<id>/timing.js` — `window.TIMING[<id>]` single source of truth for beat starts & event times.
- `src/videos/<id>/visuals.js` — `draw(ctx, W, H, t)` paints the frame at time `t` (seconds).
- `src/videos/<id>/score.js` — `score(k)` schedules every sound with `k.sfx` and the style's synth kit.

Every frame is a pure function of `t` and sound is synthesized or beat-synced, so the MP4 and WAV are build output: never commit them, re-render instead. See [REFERENCE.md](REFERENCE.md) for the modular technical docs under `references/`.

## Pick the workflow

| Request | Workflow | Details |
| --- | --- | --- |
| First video in a standalone repo | [Set up](#set-up), then New video | [references/shell-setup.md](references/shell-setup.md) |
| New hand-crafted video or ad | [New video](#new-video) | Storyboard HTML approval required first |
| Batch / autonomous pipeline | `bun run generate` / `bun run pipeline` | [references/overlays-and-kits.md](references/overlays-and-kits.md) |
| Export / import `VIDEO.md` blueprint | `bun run videomd export <id>` / `import <dir>` / `check <dir>` | `scripts/videomd.ts` |
| Visual project board & 10/10 QA | `bun run ui` (`http://127.0.0.1:4310`) | [references/policy-guardrails.md](references/policy-guardrails.md) |
| Change text, numbers or scenes | [Edit](#edit-a-video) | Edit `timing.js` + `visuals.js` |
| "I lost the MP4", "render it again" | [Re-render](#re-render) | Re-run TTS/music/preflight/render |
| Revive old YouTube videos | [Re-boost old videos](#re-boost-old-videos) (`bun run reboost:yt`) | [../../docs/youtube-reboost-guide.md](../../docs/youtube-reboost-guide.md) |

## Set up

Only if there is no video app yet. Ask where it should live (default `apps/video` in a monorepo, `video/` or `examples/tutorial` otherwise), then ask before installing packages. Create the shell from [references/shell-setup.md](references/shell-setup.md).

## New video

1. **Brief.** Ask once, in a single question, for any missing details: topic and audience, format (`explainer` or commercial `ad`), language, length (default 20–30 s; up to 120 s for documentaries/loops), aspect ratio (`16:9`, `9:16`, `1:1`, or multiple), frame rate (`60` default), brand assets (logo file, fonts, colors, copyright owner/year, social handles), and voiceover preference (local zero-cost `bun run tts:local` first, or confirm before calling paid APIs like GCP Chirp 3, OpenAI, ElevenLabs, Paxa, or Gemini; see [references/tts-and-music.md](references/tts-and-music.md)).
2. **Style prompt.** Pick one of the **32 built-in style engines** in `examples/tutorial/src/style/` (indexed in `src/style/registry.js` / `window.STYLE_CATALOG` and previewable in `examples/tutorial/style-gallery.html`) with its prompt template in `prompts/`, OR scaffold a custom engine (`bun run new-style <slug>`), OR extract a Futurepedia AI Style Atlas prompt (`bun run setup-style prompts/<style>.md --register`). Read the chosen template's reference code, helpers, and sound kit completely.
3. **Facts.** Pull features and wording from the codebase, docs, or research — never from memory. Any invented/demo number must be explicitly labeled illustrative in both the storyboard and README.
4. **Storyboard approval gate.**
   - **Hand-crafted new videos (mandatory):** Write an HTML page with one canvas panel per beat (6–10) drawn with the style's own functions. Under each panel list time range, exact on-screen text, transition, key sounds, and narration (~2.2 EN words/s or ~4.5 TH syllables/s) naming the exact voice. Show the storyboard and **wait for user approval** before writing video code.
   - **Explicit exemptions:** Autonomous `bun run generate` / `bun run pipeline` runs and minor text/timing edits do not require stopping for an HTML storyboard.
5. **Build.** Write `timing.js`, `visuals.js`, and `score.js` in `src/videos/<id>/` (or `projects/<id>/`) and register in `src/videos/index.ts` (or `projects/index.ts`).
   - Set `lang: 'th'` or `'en'` (required) plus optional `brand`, `safeMode`, `logo`, `captionTheme`, `highlightWords`, `presenter`, `series`, `engagementPrompts`, `progressBar` on `window.VIDEOS[<id>]`.
   - Use `LAYOUT.viewport(W, H)` (`vp.safe`, `vp.captionBottom`; `{ mode: 'ad' }` + `window.ADKIT` for ads; `window.MOTION_KIT` for UI micro-interactions).
   - Register `<id>-vertical` / `<id>-square` (or pass `--aspect 9:16` / `1:1` / `--square`). `brandOverlay.ts` automatically uses watermark-safe `"clean"` CTA mode on both `9:16` and `1:1` (no competitor platform logos).
   - For satellite/globe/choropleth maps via `mapcast`, write `maps.json`, run `bun run mapcast <id>`, attach `clips` / `images`, and pass the printed `credit:` line into `brand.attribution`.
   - For Blender or Unreal Engine 3D animations (`prompts/hybrid-3d-blender.md`), write `scenes.json` and run `bun run blender <id>` — or export `timing.js` markers and normalize Unreal MRQ renders with `bun run ingest:3d <id>` — then attach `clips` (`layer: 'background' | 'foreground'`, `blendMode`) on `window.VIDEOS[<id>]`.
   - For voiceover, write `narration.json` (one clip per beat, optional `hooks`, `chapter`, `cast`, `effect`) and run `bun run voiceover-beats <id>` (writes audio + word-timed `captions.json` + `.srt`) or `bun run voiceover <id>`; fix any beat overruns before continuing.
   - For music, either schedule `k.music(preset, 0, D, { underVoice: true })` in `score.js` or run `bun run music <id>` (free `procedural` / `acestep` first; confirm before paid `lyria` / `elevenlabs`).
6. **Preview & Preflight.** Run `bun run render <id> --audio`, preview in `bun run studio` (`http://localhost:3000`) or `bun run ui` (`http://127.0.0.1:4310`), and run **`bun run preflight <id>`** (static code checks, verify, `lint-stills`, and 4-platform `lint:policy`). Fix every error before rendering final MP4s.
7. **Render & Package.** Render with `bun run render <id>` (auto-applies `-14 LUFS` polish via `audio-polish.ts`; `--loop` for seamless shorts). Confirm with the user before batch-rendering `bun run variants <id>`. Generate dedicated covers via `bun run thumbnail <id> --title "<2-4 punchy words>" --variants` and export social copy via `bun run social <id>`.
8. **Ship.** Commit code on a branch (never build media or `.env`). Run `bun run schedule` or `bun run pipeline` in **Safe Mode by default** (`--publish` only when explicitly requested). Route entertainment/stories to a dedicated channel via `--channel <profile>` and use `--no-notify` for off-niche tests.

## Edit a video

Change text and drawing in `visuals.js`. Change times **only** in `timing.js` using `shift("<next beat>", seconds)` so `visuals.js`, `score.js`, and camera stops move together — never add fixed offsets in one script alone. Sync updated beat starts to `narration.json`, re-run `bun run voiceover-beats <id>`, run `bun run preflight <id>`, and re-render.

## Re-render

```bash
bun install
# if src/lib/ or src/style/ are gitignored, copy them from prompts/<style>.md first
bun run mapcast <id>               # only if maps.json exists
bun run blender <id>               # only if scenes.json exists
bun run voiceover-beats <id>       # or `bun run voiceover <id>` if narration.json exists
bun run music <id>                 # only if music.json exists
bun run preflight <id>             # static lints + verify + lint-stills + 4-platform policy audit
bun run render <id>                # writes public/<id>.wav, out/<id>.mp4 (-14 LUFS polished)
bun run thumbnail <id> --variants  # 16:9 YouTube thumb + 9:16 profile-grid cover
```

For an older commit, check it out in a worktree first. Output matches in picture and sound (float rounding may shift audio samples by 1 LSB).

## Re-boost old videos

Revive evergreen YouTube tutorials without re-uploading MP4s (full playbook in [../../docs/youtube-reboost-guide.md](../../docs/youtube-reboost-guide.md)):

1. **Audit & triage:** Run `bun run reboost:yt --audit --playlist <playlistId> --channel default` (or `--videos <ids>`). Target high-retention (>35–40%) + low-CTR (<4%) or steady Search videos; skip obsolete version-locked migrations or off-niche legacy uploads.
2. **Repackage metadata:** Front-load the search outcome in the audience's language, move episode tags (`| EP3`) to the end, remove expired dates, fix tag typos, and add clickable YouTube Chapters (`00:00 ...`).
3. **Branded 1280×720 thumbnails (`<= 2 MB`):** Replace auto-captured frames with dark high-contrast covers featuring the real logo top-right and `© <owner>` bottom-left (clear of the bottom-right duration overlay).
4. **Dry-run first, then `--apply`:** Preserve `categoryId` via `videos.update`, `thumbnails.set`, `commentThreads.insert`, and playlist reorganization (`bun run reboost:yt --manifest ./reboost.json --channel default [--apply | --thumbnails-only --apply]`).
5. **Follow up:** Pin the cross-link comment, trim slow intros in Studio Editor, link 1–2 Shorts via Related Video, and wait **7–14 days** before evaluating CTR/impressions.

## Pre-Ship Checklist (Aligned 1:1 with `bun run preflight <id>` & 10/10 Studio Quality Gate)

Run `bun run preflight <id>` and inspect stills (`bun run stills <id> 0 <beat times...> <last>`) to confirm all 10 Studio Quality Gate criteria pass:

- [ ] **1. `hook3s` — 0-Second Visual & Spoken Hook:** Frame 0 (`t = 0`) opens mid-action with high-contrast motion, conflict, or payoff (never a static title card, blank dark frame, or light slide deck), spoken hook starts cleanly (`<= 0.5 s` on Shorts), and `KineticCaptions` appear within `0.2 s`.
- [ ] **2. `staticCodeClean` — Static Code Lints Clean:** `bun run lint:static <id>` exits `0` — base ID matches `[a-zA-Z0-9-]+`, zero `Math.random()` / `Date.now()`, `lang` set explicitly on `window.VIDEOS[<id>]`, and Thai/clustered text uses `ctx.clip()` or `Intl.Segmenter` grapheme clusters (never raw `.slice()` / `.substring()`).
- [ ] **3. `lintClean` — Visual Still & Safe-Zone Lints Clean:** `bun run lint-stills <id>` reports `0` errors across rendered aspect ratios (no text clipping, safe-zone violation against `LAYOUT.ZONES`/`AD_ZONES`, or caption overlap), and `bun run verify <id>` (`inkbox` 64 px safe margin) exits `0`.
- [ ] **4. `audioNormalized` — Audio & Voice Mix (`-14 LUFS`):** Score uses `{ voiceover: true }` when narration exists (else `{}`), all scheduled `SOUND.kit` options are supported, `bun run render` normalizes to `-14 LUFS` / `-1.5 dBTP`, and `bun run verify <id>` confirms `max_volume` between `-6` and `-1 dB` with no unplanned `>= 1 s` silences.
- [ ] **5. `captionsSynced` — Kinetic Captions / SRT Verified:** `bun run voiceover-beats <id>` exits `0` with no beat overruns, `public/<id>-voice.mp3` fits within video duration, and word-timed `-captions.json` + `.srt` match rendered speech.
- [ ] **6. `thumbnailReady` — Thumbnail & Vertical Cover Ready:** Dedicated cover generated via `bun run thumbnail <id> --variants` with a 2–4 word curiosity-gap `--title` (never raw `-0.png`), 50–65 char hook-first single-language YouTube title (no Markdown `**...**`), and real logo file (`public/logo.svg` or `video.logo`), never redrawn.
- [ ] **7. `ctaAndSeries` — Overlays, Series & Attribution Clean:** Copyright watermark, final-4s Subscribe/Follow CTA (`clean` single-handle on `9:16` & `1:1`), `series`/cliffhanger/`engagementPrompts`, `mapcast` `brand.attribution`, and `#buildwith<platform>` badge (`--ai-platform none` for non-tech entertainment) render without overlaps in the target language.
- [ ] **8. `syntheticDisclosureReviewed` — Synthetic Media Disclosure Checked:** `youtube.containsSyntheticMedia` (and TikTok `is_aigc` / Meta AI Info) explicitly verified (`true` whenever realistic AI footage/anchors/models like Veo/Sora/Kling/Wan/Runway are used; `false` for pure Canvas 2D), plus `lint:policy` clean of trademark spec-ad / YMYL / template-burst risks.
- [ ] **9. `originalVoiceAndScript` — Human Script & Non-Generic Voice:** Uses local TTS (`bun run tts:local`), `--preset creator`, or an approved paid engine (`gcp`, `openai`, `paxa`, `elevenlabs`, `gemini`) matching the storyboard — **not** deprecated stock Edge TTS (`GENERIC_EDGE_TTS` fails `lint:policy`). All facts come from research/codebase or are marked illustrative.
- [ ] **10. `channelUnique` — Channel-Unique & Platform-Sanitized:** `bun run lint:policy <id>` confirms no `CROSS_CHANNEL_DUPLICATE` / `SAME_CHANNEL_DUPLICATE` in `.youtube-uploads.json`, no duplicate Video + Short uploads (individual episodes as `9:16` Shorts; `16:9` for compilations/Search tutorials), and `social.json` copy for TT/IG/FB strips competitor handles/links and engagement bait.

---

## Rules (By Severity Tier)

### Tier 1 — Hard Blockers (Never Violate)
1. **Deterministic pure frames:** Only seeded RNG (`H.rng`) and fixed step clocks (`Math.floor(t * 24)`); never `Math.random()` or `Date.now()`.
2. **Clustered-script safety:** Never `.slice()` / `.substring()` raw Thai, Devanagari, or Khmer strings — draw whole strings under `ctx.clip()` or split via `Intl.Segmenter`.
3. **Single timing source of truth:** Keep all beat & SFX timestamps in `timing.js` and use `shift()`; valid video IDs must match `[a-zA-Z0-9-]+` and declare `lang` on `window.VIDEOS[<id>]`.
4. **Storyboard approval gate:** Hand-crafted new videos require an approved HTML storyboard before coding (exempts `bun run generate` / `bun run pipeline` and minor edits).
5. **Confirm before installs or spend:** Always ask before installing packages, invoking paid TTS/music APIs (`elevenlabs`, `paxa`, `openai`, `gcp`, `gemini`, `lyria`), or running `bun run variants` batches (`bun run cost` / `bun run tokens`).
6. **Preflight passes with 0 errors:** `bun run preflight <id>` (`static-lint`, `verify`, `lint-stills`, `lint:policy`) must pass before shipping. Never use `--publish` without explicit user permission.
7. **Repo, prompt & secret hygiene:** Never commit `out/`, `public/maps/`, `public/3d/`, `public/*.wav`, `public/*.mp3`, or `.env`; never print/paste API keys into `narration.json`; keep `prompts/` verbatim (and in `.prettierignore` alongside `src/lib/`). Document gitignored `src/lib/` / `src/style/` re-copy steps in README if excluded.

### Tier 2 — Platform & Brand Requirements
1. **Local-first, non-generic voiceover:** Default to `bun run tts:local` or `--preset creator` (then confirmed paid engines); Edge TTS is deprecated and blocked by `GENERIC_EDGE_TTS` on YouTube.
2. **Mandatory on-video overlays:** Copyright watermark + final-4s CTA (`ctaMode: "clean"` on `9:16` & `1:1`; `"multi-platform"` on `16:9`) + `#buildwith<platform>` badge (pass `--ai-platform none` on non-tech entertainment) + `mapcast` `brand.attribution` when using satellite imagery.
3. **Platform-safe social copy:** Strip competitor platform handles/links (`YT:`, `IG:`, `FB:`, `TikTok`) and A/B vote/like-bait from TT/IG/FB captions (`social.json`); disclose realistic AI media (`containsSyntheticMedia` / `is_aigc`).
4. **Channel uniqueness & self-hosted fonts:** Never cross-post identical videos across YouTube channels; route unrelated animated stories to a dedicated `--channel <profile>` (`--no-notify` for off-niche tests). Self-host all fonts in `public/fonts/` and add script-specific faces in `FONT_SPECS` / `FONT_SAMPLE`.

### Tier 3 — Creative & Growth Targets (Guidance)
1. **Shorts retention benchmarks:** Target `>65%` Stayed to Watch and `>80%` Average Percentage Viewed by cutting slow intros, opening mid-action at `t = 0`, keeping standalone explainers 25–45 s (`--loop`), and reserving `16:9` for compilations/Search tutorials.
2. **Packaging & pacing:** Aim for 50–65 character hook-first YouTube titles, 2–4 word curiosity-gap thumbnails, ~2.2 English words/sec (~4.5 Thai syllables/sec) narration density, and 7–14 day evaluation windows after `reboost:yt`.
