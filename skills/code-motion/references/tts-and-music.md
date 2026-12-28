# Voiceover TTS, Music Generation & Cost Guardrails

## 1. Local-First TTS Priority & Edge TTS Deprecation

Default TTS resolution in `tts-engines.ts`, `voiceover.ts`, `voiceover-beats.ts`, `generate-project.ts`, and `pipeline.ts` follows:

1. **Explicit override:** `--engine <name>` CLI flag, `narration.json` `"engine"`, or `.env` `DEFAULT_TTS_ENGINE`.
2. **Self-hosted Local TTS (`local` — default $0 unlimited):**
   - Start & check via `bun run tts:local` / `bun run tts:local:check` (`setup-local-tts.sh` on `http://127.0.0.1:8880/v1`, `LOCAL_TTS_URL`).
   - Uses **F5-TTS-TH-V2** for Thai/voice cloning and **mlx-audio** (Kokoro-82M / Qwen3-TTS on Apple Silicon) for English/multilingual.
   - Use `--preset creator` (or `--engine creator`) with `CREATOR_VOICE_REF_AUDIO` for your own voice clone (best YouTube YPP authenticity).
3. **Configured Paid Cloud TTS (user confirmation required before invoking):**
   - Priority chain when configured: `gcp` → `paxa` → `openai` → `elevenlabs` → `gemini`.
   - Automatic fallback chain (`TTS_FALLBACK_CHAIN`) skips unconfigured providers and **never** falls back silently to Edge TTS.
4. **Legacy Edge TTS (`--engine edge`) — DEPRECATED:**
   - Edge TTS is no longer the default and is excluded from automatic fallback chains.
   - Passing `--engine edge` prints a deprecation warning, and `bun run lint:policy` flags any `narration.json` using stock Edge/Microsoft `*Neural` voices as a blocking **`GENERIC_EDGE_TTS` error** on YouTube (common Inauthentic Content trigger).

> **Cost Guardrail (Mandatory):** Always ask the user for confirmation before running paid TTS/music APIs (`elevenlabs`, `paxa`, `openai`, `gcp`, `gemini`, `lyria`) or multiplying API/render usage via `bun run variants <id>`. Track actual spend and LLM usage with `bun run cost` and `bun run tokens`.

## 2. TTS Engine Reference Table

| Engine | Flag / Key | Best For | Notes |
| --- | --- | --- | --- |
| **Local Self-Hosted** | `--engine local` / `LOCAL_TTS_URL` | Thai/EN unlimited $0 + creator voice clone | Recommended default (`bun run tts:local`) |
| **Creator Preset** | `--preset creator` / `CREATOR_VOICE_REF_AUDIO` | Monetized YouTube channels | Resolves local clone → ElevenLabs clone → GCP → OpenAI |
| **Google Cloud Chirp 3: HD** | `--engine gcp` / `GOOGLE_CLOUD_TTS_API_KEY` | High-quota EN/TH (`en-US-Chirp3-HD-Kore`, `th-TH-Chirp3-HD-Kore`) | Auto-strips unsupported pitch on Chirp3 voices |
| **OpenAI TTS** | `--engine openai` / `OPENAI_API_KEY` | Steerable EN/TH (`gpt-4o-mini-tts`, `coral`) | Supports tone `instructions` |
| **Paxa Labs** | `--engine paxa` / `PAXALABS_API_KEY` | Native Thai, Isan & regional voices (`khanomkrok`) | Built-in retry pacing |
| **ElevenLabs** | `--engine elevenlabs` / `ELEVENLABS_API_KEY` | Expressive EN (`eleven_multilingual_v2`) & Thai (`eleven_v3`) | `eleven_v3` length varies — re-check beat slots; library voices need paid plan |
| **Gemini TTS** | `--engine gemini` / `GEMINI_API_KEY` | Multi-style expressive (`gemini-3.8-flash-tts`) | Supports `style` prompt |
| **macOS `say`** | `--engine say` | Offline macOS quick timing draft | Local macOS only (`Daniel`, `Kanya`) |
| **Edge TTS** *(Deprecated)* | `--engine edge` | Legacy tests only | Triggers `GENERIC_EDGE_TTS` policy error on YouTube |

## 3. Per-Beat Narration (`narration.json`) & Captions

Generate **one clip per beat** placed at its exact beat `start` time so audio never drifts:

```json
{
  "engine": "local",
  "gap": 0.4,
  "duration": 36,
  "hooks": [{ "id": "curiosity", "text": "Why one missing flag cost $440M in 45 minutes." }],
  "cast": {
    "narrator": { "engine": "local", "voice": "creator_en" },
    "ghost": { "engine": "paxa", "voice": "khanomkrok", "effect": "ghost" }
  },
  "beats": [
    { "start": 0.5, "chapter": "The $440M Bug", "speaker": "narrator", "text": "First beat narration." },
    { "start": 8.4, "chapter": "How It Happened", "text": "Second beat narration." }
  ],
  "elevenlabs": { "voice": "JBFqnCBsd6RMkjVDRZzb", "model": "eleven_multilingual_v2" }
}
```

- **Timing budget:** ~2.1–2.5 English words/sec (~20 words per 10 s beat), ~4–5 Thai syllables/sec. Start beats ~0.4–0.6 s after visual cuts (except hook Beat 1 on Shorts, which opens at `0.05`–`0.2s`).
- **Voice effects (`voiceover.ts`):** `ghost`, `whisper`, `phone`, `echo` via `ffmpeg` filter chains.
- **Word-timed captions:** `bun run voiceover-beats <id> [--hook <id>] [--lang <code>]` outputs `public/<id>[-<variant>]-voice.mp3`, word-level `public/<id>[-<variant>]-captions.json`, and native `.srt`. Rebuild captions without calling TTS via `bun run captions <id> [--estimate]`.
- **Cache & overrun exit codes:** Clips are SHA-256 cached in `out/voice-<id>/cache.json` (`--force` to regenerate). Exit code `2` means a beat overran its slot before the next beat — shorten text or extend timing in `timing.js` before proceeding.

## 4. Background Music (`lib/sound.js` & `scripts/music.ts`)

1. **In-score deterministic beds (`score.js`):**
   ```js
   k.music("tech", 0, D, { underVoice: true, voGain: 0.32 })
   ```
   Supported presets: `pad`, `pulse`, `chip`, `lofi`, `tech`, `noir`, `doc`, `cinematic`, `upbeat`.
2. **Standalone ducked music track (`bun run music <id>`):**
   - Writes `public/<id>-music.mp3` (normalized to `-18 LUFS`, looped/trimmed to video duration).
   - **Providers:** `procedural` (free offline, <1 s) · `acestep` (free local server `:8001`, `bash scripts/setup-acestep.sh --start`) · `acestep-hf` (free ZeroGPU Gradio Space `ACESTEP_HF_SPACE`) · `lyria` *(paid, Google Gemini)* · `elevenlabs` *(paid, ElevenLabs Music)*.
   - Wire into `window.VIDEOS[<id>]`: `music: "<id>-music.mp3"`, `musicVolume: 0.42`, `duckVolume: 0.14`. `VideoCanvas.tsx` ducks BGM automatically during speech.
3. **Final mix normalization (`audio-polish.ts`):**
   - `bun run render <id>` normalizes final MP4 audio to `-14 LUFS`, `-1.5 dBTP`, `LRA 11`, with `-movflags +faststart` (`--loop` adds seamless loop micro-fades; `--no-normalize` skips).
   - Mix mode reminder: render `score.js` with `{ voiceover: true }` when `video.voice` is set, `{}` otherwise.
