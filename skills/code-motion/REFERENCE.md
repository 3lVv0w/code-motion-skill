# Code Motion Technical Reference Index

This index organizes the `code-motion` technical specification into focused reference files so agents load only what the current task requires.

| Need | Reference File | Contents |
| --- | --- | --- |
| **Shell, Styles, Timing, Fonts & Verification** | [references/shell-setup.md](references/shell-setup.md) | Monorepo & standalone Remotion shell (`4.0.549`), all `package.json` scripts, 32 built-in style engines + filename mappings, `timing.js`, `16:9`/`9:16`/`1:1` responsive setup, 14 OFL fonts, Thai grapheme/clip rules, `inkbox` & `ffmpeg` checks |
| **TTS Voiceover, Music & Cost Guardrails** | [references/tts-and-music.md](references/tts-and-music.md) | Local-first TTS (`bun run tts:local`), `--preset creator`, paid engine matrix (`gcp`/`paxa`/`openai`/`elevenlabs`/`gemini`), Edge TTS deprecation, `narration.json` casts/effects, `bun run cost`/`tokens` confirmation, procedural & AI music |
| **Policy Guardrails, Static Lints & Quality Gate** | [references/policy-guardrails.md](references/policy-guardrails.md) | Unified `bun run preflight <id>`, `static-lint.ts` rules + inline ignore syntax, 4-platform 2025–2026 `lint:policy` rules (`YT`/`TT`/`IG`/`FB`), synthetic media disclosure, upload ledger, platform-safe CTAs, 10/10 Studio Quality Gate |
| **Overlays, Kits, Mapcast, Thumbnails & Pipeline** | [references/overlays-and-kits.md](references/overlays-and-kits.md) | `brandOverlay`, `#buildwith<platform>` badges, `creatorOverlay`, `KineticCaptions`, `LAYOUT` (`ZONES`/`AD_ZONES`), `ADKIT`, `MOTION_KIT`, `k.sfx`, `mapcast`, `ThumbnailCanvas`, `variants`, autonomous `generate` / `pipeline`, Studio UI (`bun run ui`) |
