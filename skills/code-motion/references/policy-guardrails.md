# Policy Guardrails, Static Lints & Quality Gate

## 1. Unified Pre-Ship Gate (`bun run preflight <id>`)

Run `bun run preflight <id>` before rendering final release cuts or scheduling uploads. It executes 4 stages in sequence:

| Stage | Command / Module | What It Checks |
| --- | --- | --- |
| **1. Static Code Lints** | `bun run lint:static <id>` (`static-lint.ts`) | Video ID format, determinism (`Math.random`/`Date.now`), Thai/clustered `.slice()` safety, explicit `lang:` |
| **2. Repo & Media Verify** | `bun run verify <id> --skip-static` | `tsc --noEmit`, `bun test`, `fonts.css` integrity, `inkbox` 64px margin, `ffmpeg` volume/silence |
| **3. Visual Still Lints** | `bun run lint-stills <id>` | Canvas text clipping (`error`), platform safe-zone overflow (`warn`), caption-overlay overlap (`warn`) |
| **4. 4-Platform Policy Audit** | `bun run lint:policy <id>` | YouTube, TikTok, Instagram Reels & Facebook Reels 2025–2026 compliance rules |

Useful flags: `--aspect 16:9|9:16|1:1`, `--platforms yt,tt,ig,fb`, `--skip-verify`, `--skip-stills`, `--strict`, `--json`.

---

## 2. Static Code Linter Rules (`static-lint.ts`)

All 4 rules emit **blocking errors**:

| Rule ID | Check | Remediation |
| --- | --- | --- |
| `valid-video-id` | Base ID (after stripping `-vertical`/`-square`) matches `/^[a-zA-Z0-9-]+$/` | Rename folder & `window.VIDEOS[id]` using ASCII letters, digits, hyphens |
| `no-nondeterministic-rng` | Bans `Math.random()` and `Date.now()` in `visuals.js` & `score.js` | Use `H.rng(seed)` or fixed step `Math.floor(t * 24)` |
| `no-thai-char-slice` | In Thai/clustered-script `visuals.js`, bans character `.slice()`/`.substring()`/`.substr()` on text | Reveal full string with `ctx.clip()`, or slice `Intl.Segmenter` grapheme arrays (`segs.slice(0, n).join('')`) |
| `explicit-lang` | Requires `window.VIDEOS[...]` registration with explicit `lang: 'en'` / `'th'` (or BCP-47) | Set `lang` on `window.VIDEOS[<id>]` |

**Inline escape hatch:** Add `// code-motion-ignore <rule-id>` (or `// code-motion-ignore all`) on the line itself or the line directly above it.

---

## 3. Multi-Platform 2025–2026 Policy Guardrails (`lint-policy.ts`)

`bun run lint:policy <id>` (or `--all`) audits **YouTube**, **TikTok**, **Instagram Reels**, and **Facebook Reels**:

### YouTube (`youtube-policy.ts`)
- **`GENERIC_EDGE_TTS` (`error`):** Blocks stock Edge/Microsoft `*Neural` narration. Switch to `bun run tts:local` or `--preset creator`.
- **`CROSS_CHANNEL_DUPLICATE` (`error`):** Checks `projects/.youtube-uploads.json` by `projectId` and MP4 `sha256` to prevent Reused Content strikes across multiple channels. Keep each channel's uploads unique; never duplicate Video + Short uploads across channels.
- **`SAME_CHANNEL_DUPLICATE` (`error` on upload):** Prevents accidental re-upload of the same `(channel, projectId, aspect)` or identical MP4 hash.
- **`LEGACY_UNTRACKED_VOICE` (`warn`):** Pre-baked `-voice.mp3` without `narration.json`.
- **`YMYL_SENSITIVE_ADVICE` (`warn`):** Medical/financial/legal claims require clear disclaimers or human on-camera commentary.
- **`TEMPLATE_BURST` (`warn`):** Horoscope/zodiac/listicle templates or uploading >2 episodes of the same series within 48 hours.
- **`STANDALONE_AI_MUSIC` (`warn`):** AI music videos without human commentary/narration.
- **`TRADEMARK_SPEC_AD` (`warn`):** Uncommissioned commercial spec ads featuring major third-party brand trademarks.
- **`NEAR_DUPLICATE_MOVIE_CUTS` (`warn`):** Multiple full-length alternate-ending movie cuts in `out/`.
- **Short-form checks (`warn`):** Flags `SHORT_SERIALIZED_EPISODE_TITLE`, `SHORT_SLOW_OPENING_HOOK` (first beat > `0.5s` or non-instant hook enter), and `SHORT_MISSING_FUNNEL_CTA`.
- **Synthetic Media (`containsSyntheticMedia`):** Automatically inferred from realistic AI video cues (`Veo`, `Sora`, `Kling`, `Wan2.2`, `Runway`, `HeyGen`, etc.) or configured explicitly via `social.json` / CLI. Styled 2D Canvas graphics default to `false`, and secondary channels get a human-authorship provenance footer.

### TikTok, Instagram Reels & Facebook Reels (`social-policy.ts`)
- **Watermark-Safe Clean CTA (`brandOverlay.ts` + `social-utils.ts`):**
  - `ctaMode: "auto"` automatically uses **`"clean"` (single native handle only, zero competitor logos/grids)** on both **`9:16` portrait** and **`1:1` square**; only `16:9` wide shows the multi-platform grid.
  - Auto-appended footers in `social-utils.ts` omit competitor platform links/handles on `tiktok`, `instagram`, and `facebook`.
  - User-written `social.json` captions are **never silently mutated**; instead `lint:policy` flags competitor platform mentions (`youtube.com`, `yt:`, `tiktok`, `ig:`, `fb:`) and engagement-bait phrasing (`"comment A or B"`, `"พิมพ์ A/B"`, `"double tap"`) so you can clean them up cleanly before uploading.
- **Platform Disclosures & Ceilings:**
  - **TikTok:** Requires `is_aigc` when `containsSyntheticMedia` is true (`error`), checks commercial `brandOrganicToggle`/`brandContentToggle` (blocks `SELF_ONLY` + `brandContentToggle`), warns under 60 s (`TIKTOK_UNDER_60S_PAYOUT`), and enforces 9:16 vertical path.
  - **IG / FB Reels:** Requires Meta AI Info (`containsSyntheticMedia`) disclosure (`error`), enforces IG 180 s max duration (`error`), and warns over 90 s on FB/IG.

---

## 4. Studio 10/10 Pre-Publish Quality Gate (`studio/lib/quality-gate.ts`)

Moving a project in Studio UI from **`Ready to Review`** → **`Scheduled`** enforces **10/10** checks (aligned 1:1 with `SKILL.md`):

| # | Key | Check | Auto-Evaluated By |
| --- | --- | --- | --- |
| 1 | `hook3s` | 0–3 s Visual & Spoken Hook | Hook text ≥ 12 chars + Frame 0 check |
| 2 | `staticCodeClean` | Static Code Lints Clean (Determinism, Thai Reveal, ID & Lang) | `lintProjectStatic()` in `scanner.ts` |
| 3 | `lintClean` | Still Lint / Safe Zones Clean | `bun run lint-stills` report (`0` errors) |
| 4 | `audioNormalized` | Audio & Voice Mix (`-14 LUFS`) | Score + voice track + `audio-polish.ts` |
| 5 | `captionsSynced` | Kinetic Captions / SRT Verified | `-captions.json` or `.srt` present |
| 6 | `thumbnailReady` | Thumbnail & Vertical Cover Ready | `16:9` thumb + `9:16` cover generated |
| 7 | `ctaAndSeries` | CTA, Poll & Series Cliffhanger | Creator/series/engagement config |
| 8 | `syntheticDisclosureReviewed` | YT Synthetic Media Disclosure Checked | Explicit `containsSyntheticMedia` boolean |
| 9 | `originalVoiceAndScript` | Human Script & Non-Generic Voiceover | Narration present + not Edge TTS |
| 10 | `channelUnique` | Unique to Target Channel (no cross-channel duplicate) | `.youtube-uploads.json` ledger ≤ 1 channel |
