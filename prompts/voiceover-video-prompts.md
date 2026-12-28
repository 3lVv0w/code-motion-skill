# Example prompts: videos with voiceover

Copy a prompt, fill in the brackets, and send it to your coding agent with the `code-motion` skill
installed (Claude Code, Codex, Cursor, Antigravity…), or to Claude Desktop with
[claude-desktop-prompt.md](claude-desktop-prompt.md) as project instructions.

Every prompt asks for the storyboard and transcript **first**. Approve or correct them before any
code is written. Changing a sentence is free at that stage and slow afterwards.

## What to specify

| Field        | Options                                                        | Why it matters |
| ------------ | -------------------------------------------------------------- | -------------- |
| Topic + goal | what it is about, who watches it, what they should remember     | Drives the beats |
| Duration     | 15–30 s promo, 60–90 s explainer, 120 s mini-documentary        | Sets how many words fit (table below) |
| Format       | 16:9 1920×1080 / 1280×720 (YouTube) · 9:16 1080×1920 (Reels, Shorts, TikTok) · 1:1 1080×1080 (Feed) · all | Responsive layout via `LAYOUT.viewport(W, H)` |
| FPS          | 60 (default, smooth motion) · 30 (optional, smaller files)     | Set per video |
| Language     | English, Thai, bilingual (EN + TH via `narration-<lang>.json`) | Picks the voice, captions locale, and fonts |
| Voice style  | gender, accent, tone (documentary, news, warm, casual, multi-speaker cast) | Picks the voice; see table below |
| Visual style | Any of the 32 built-in engines (`tech-glow`, `flat-science`, `wireframe`, `editorial-map`, `film-noir`, `voxel`, …) or AI Style Atlas prompt | The look |
| Captions & Overlays | `KineticCaptions` (`captionTheme`), `series` badge/cliffhanger, `presenter` avatar, `engagementPrompts`, `ADKIT` for commercial ads | Boosts retention & CTR |
| Sensitivity  | anything to handle with restraint                              | Keeps tone right |

### How many words fit

Narration must end before its scene does. At normal speed:

| Duration | English (≈2.2 words/s, minus pauses) | Thai (≈4–5 syllables/s) |
| -------- | ------------------------------------ | ----------------------- |
| 15 s     | ~30 words                            | ~60 syllables           |
| 30 s     | ~60 words                            | ~120 syllables          |
| 60 s     | ~120 words                           | ~240 syllables          |
| 90 s     | ~180 words                           | ~360 syllables          |
| 120 s    | ~240 words                           | ~480 syllables          |

`bun run voiceover-beats <id>` (with word-timed `KineticCaptions` + `.srt`) and `bun run voiceover <id>` (also supports `--engine paxa` with `PAXALABS_API_KEY`, multi-speaker `cast`, and `effect`: `ghost`/`whisper`/`phone`/`echo`) refuse to finish if a beat runs long, so the agent will tell you.

### Voice styles (Local-First + Cloud)

`bun run tts:local` (free self-hosted F5-TTS-TH-V2 + `mlx-audio`) and `--preset creator` are recommended first so voices stay unique to your channel. When using paid cloud APIs (confirm spend first):

| Style                        | Local / GCP Chirp 3: HD / OpenAI                   | ElevenLabs (`ELEVENLABS_API_KEY`) / Paxa (`PAXALABS_API_KEY`) |
| ---------------------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| Documentary, authoritative   | Local creator clone · GCP `en-US-Chirp3-HD-Charon` | ElevenLabs `eleven_multilingual_v2` |
| News, confident              | Local `mlx-audio` · GCP `en-US-Chirp3-HD-Kore`     | ElevenLabs `eleven_multilingual_v2` |
| Warm product explainer       | Local `mlx-audio` · OpenAI `gpt-4o-mini-tts` (`coral`) | ElevenLabs `eleven_multilingual_v2` |
| Casual social clip           | Local `mlx-audio` · Gemini `gemini-3.8-flash-tts`  | ElevenLabs `eleven_v3` (more expressive) |
| Thai                         | Local `F5-TTS-TH-V2` · GCP `th-TH-Chirp3-HD-Kore`  | Paxa Labs (`--engine paxa`, `khanomkrok`) · ElevenLabs `eleven_v3` |

> **Note:** Legacy Edge TTS (`*Neural`) is deprecated and triggers `GENERIC_EDGE_TTS` policy errors on YouTube.

---

## Template

```text
/code-motion Make a video with voiceover.

- Topic: [what it is about]
- Audience and goal: [who watches it, what they should remember]
- Duration: [e.g. 60] seconds
- Format: [9:16 1080x1920 | 16:9 1920x1080 | both]
- FPS: [60 | 30]
- Language: [English | Thai | ...]
- Voice: [style, gender, accent], e.g. [local voice clone / GCP `en-US-Chirp3-HD-Kore` / ElevenLabs]. Confirm with me before using paid APIs.
- Visual style: [AI Style Atlas style name, or palette and mood]
- Handle with care: [sensitive topics, or "none"]

First, show me the storyboard: one panel per beat (6–10 beats) with the time range, on-screen
text, visuals, sound cues, and the exact narration for that beat. Keep each beat's narration
short enough to finish inside the beat. Wait for my approval before writing code.
After approval: build it, generate the voiceover per beat, run `bun run preflight <id>`, and render the MP4.
```

---

## Examples

### 1. Mini-documentary · English · 9:16 · 60 fps · 120 s

```text
/code-motion Make a 120-second vertical video about the history of the Apollo program.

- Audience: curious viewers on Reels and YouTube Shorts; they should remember the key missions
  and why Apollo 11 mattered
- Format: 9:16, 1080x1920, 60 fps
- Language: English
- Voice: calm, authoritative British male documentary narrator (local voice clone or GCP `en-GB-Chirp3-HD-Charon` / ElevenLabs `eleven_multilingual_v2`)
- Visual style: archival film look, sepia and off-white, abstract maps and diagrams, no photos
- 10 beats of about 12 seconds each, narration at most ~25 words per beat

Show me the storyboard and full transcript first and wait for my approval.
```

### 2. Product explainer · English · 16:9 + 9:16 · 30 fps · 30 s

```text
/code-motion Make a 30-second explainer for our app, in both 16:9 (1920x1080) and 9:16 (1080x1920),
30 fps.

- Take the features and wording from this repo's README and docs, not from memory
- Use our real logo from public/logo.svg
- Voice: warm, friendly American female (local `mlx-audio` or OpenAI `gpt-4o-mini-tts` / ElevenLabs `eleven_multilingual_v2`)
- Visual style: [AI Style Atlas style name]
- 6 beats; the last beat is a call to action with the URL on screen

Storyboard with narration per beat first, then wait for my approval.
```

### 3. History explainer · Thai · 9:16 · 30 fps · 90 s

```text
/code-motion ทำวิดีโอแนวตั้ง 9:16 (1080x1920) 30 fps ความยาว 90 วินาที เรื่องประวัติศาสตร์กรุงศรีอยุธยา

- ผู้ชม: คนทั่วไปบน Reels / TikTok ดูจบแล้วจำเหตุการณ์สำคัญได้
- ภาษา: ไทย พร้อมข้อความบนจอภาษาไทย
- เสียงบรรยาย: ผู้ชาย น้ำเสียงสารคดี สุขุม (ใช้ local F5-TTS-TH-V2 ผ่าน `bun run tts:local` หรือ Paxa Labs / ElevenLabs model `eleven_v3` ถ้ามีคีย์และยืนยันแล้ว)
- สไตล์ภาพ: ทองและแดงชาด ลายไทย แผนที่แบบเรียบ ไม่ใช้ภาพถ่าย
- 9 จังหวะ จังหวะละประมาณ 10 วินาที บทบรรยายไม่เกินราว 45 พยางค์ต่อจังหวะ

ทำสตอรี่บอร์ดพร้อมบทบรรยายทุกจังหวะให้ดูก่อน แล้วรอให้ฉันอนุมัติ
```

### 4. Social teaser · English · 9:16 · 60 fps · 15 s

```text
/code-motion Make a 15-second vertical teaser (1080x1920, 60 fps) announcing [launch / event] on
[date].

- Voice: energetic, casual American male (local `mlx-audio` or OpenAI `gpt-4o-mini-tts` / ElevenLabs `eleven_v3`)
- 4 beats: hook (0–3 s), what it is, why it matters, date + call to action
- Narration under 30 words total; big, bold on-screen text that works with the sound off

Storyboard and transcript first, wait for my approval.
```

---

## Which models fit

**The coding agent's model** writes the storyboard, the drawing code, the sound score and the
narration. It needs to be good at long, multi-file code, precise with timings, and careful with
layout. Use the strongest agentic coding model your tool offers: the current top tier from
Anthropic (Claude), Google (Gemini) or OpenAI (GPT). Small, fast models tend to produce text that
overlaps, sounds that don't line up with visuals, and narration too long for its beats. If you
have a choice, use the top model for the storyboard and build, and a cheaper one for small edits.

**The voice model** reads the approved narration:

| Need                                  | Use                                                       |
| ------------------------------------- | --------------------------------------------------------- |
| Free, unlimited, channel-unique       | Self-hosted Local TTS (`bun run tts:local` / `--preset creator`) |
| High-quota cloud EN/TH                | Google Cloud Chirp 3: HD (`--engine gcp`) or OpenAI `gpt-4o-mini-tts` (`--engine openai`) |
| Most natural English and European languages | ElevenLabs `eleven_multilingual_v2`                 |
| Most expressive delivery, or Thai      | ElevenLabs `eleven_v3` (listen to each clip; it varies more) |
| Native Thai / Isan & multilingual casts | Paxa Labs (`--engine paxa`, `PAXALABS_API_KEY`)          |
| Legacy Edge TTS                       | **Deprecated** — excluded by default; triggers `GENERIC_EDGE_TTS` on YouTube |
| Real-time / low latency               | Not needed: narration is generated once, before rendering |

Set a consistent voice ID or `refAudio` in `narration.json` (or `.env`) so re-runs stay reproducible. With ElevenLabs, set `"elevenlabs": { "voice": "...", "model": "..." }`.
