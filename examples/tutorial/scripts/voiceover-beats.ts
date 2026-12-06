// bun run voiceover-beats <id> [--hook <id>] [--lang <code>] [--voice <name>] [--engine edge|elevenlabs|gemini|say]
// One TTS clip per beat, each placed at its beat start, mixed into public/<id>-voice.mp3 trimmed to
// the video length. Narration can't drift or run past the end.
// Reads projects/<id>/narration.json or src/videos/<id>/narration.json (or narration-<lang>.json;
// --hook swaps the opening beat's text, see narration.ts), and suffixes every output with the variant's name.
// Engines: Edge TTS (free, default; automatically falls back to ElevenLabs or Gemini TTS if Edge fails and
// an API key is set). Pass `--engine gemini` or set `spec.engine: "gemini"` to use Google Gemini TTS directly.
// `say` uses macOS's offline voices.
// Also writes word timings to <id>[-<variant>]-captions.json for the caption overlay (see captions-lib.ts).
import { execFileSync } from "node:child_process"
import { copyFileSync, createWriteStream, mkdirSync, unlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts"
import {
  buildTrack,
  type CaptionWord,
  type ClipWords,
  estimateWords,
  localeOf,
  parseEdgeMetadata,
  parseElevenAlignment,
  writeSidecar,
} from "./captions-lib"
import { DEFAULT_GEMINI_TTS_MODEL, DEFAULT_GEMINI_TTS_VOICE, synthesizeGeminiClip } from "./gemini-tts"
import { loadSpec, type NarrationSpec, root, variantFiles, variantName } from "./narration"
import { loadSocialEnv } from "./social-utils"
import { parseFlags } from "./variant-args"

export type VoiceoverBeatsEngine = "edge" | "elevenlabs" | "gemini" | "say"

const VALID_ENGINES = new Set<VoiceoverBeatsEngine>(["edge", "elevenlabs", "gemini", "say"])
// macOS voices by language, for --engine say.
const SAY_VOICES: Record<string, string> = { en: "Daniel", th: "Kanya", ja: "Kyoko", es: "Paulina", de: "Anna" }

/**
 * Resolves the TTS engine for `voiceover-beats`:
 * explicit `--engine` flag > `narration.json` `engine` > `"edge"` (free default).
 */
export function resolveVoiceoverBeatsEngine(
  spec: Pick<NarrationSpec, "engine">,
  flagEngine?: string
): VoiceoverBeatsEngine {
  const candidate = (flagEngine ?? spec.engine ?? "edge").trim().toLowerCase()
  if (!VALID_ENGINES.has(candidate as VoiceoverBeatsEngine)) {
    throw new Error(`Unsupported voiceover engine "${candidate}". Expected edge, elevenlabs, gemini, or say.`)
  }
  return candidate as VoiceoverBeatsEngine
}

export function resolveVoiceoverBeatsVoice(
  engine: VoiceoverBeatsEngine,
  spec: Pick<NarrationSpec, "voice" | "elevenlabs" | "gemini">,
  locale: string,
  flagVoice?: string
): string {
  if (flagVoice) return flagVoice
  if (engine === "elevenlabs") {
    return spec.elevenlabs?.voice ?? "21m00Tcm4TlvDq8ikWAM"
  }
  if (engine === "gemini") {
    return spec.gemini?.voice ?? DEFAULT_GEMINI_TTS_VOICE
  }
  if (engine === "say") {
    return SAY_VOICES[locale.slice(0, 2)] ?? "Samantha"
  }
  return spec.voice ?? "en-US-AriaNeural"
}

async function main() {
  loadSocialEnv(root)

  const { flags, positional } = parseFlags(process.argv.slice(2))
  const id = positional[0]
  if (!id) {
    console.log("Usage: bun run voiceover-beats <id> [--hook <id>] [--lang <code>] [--voice <name>] [--engine edge|elevenlabs|gemini|say]")
    process.exit(1)
  }

  const key = { hook: flags.hook, lang: flags.lang }
  const spec = loadSpec(id, key)
  const files = variantFiles(id, variantName(id, key))
  const gap = spec.gap ?? 0.4 // seconds a clip must end before the next clip starts

  let engine = resolveVoiceoverBeatsEngine(spec, flags.engine)
  const locale = spec.locale ?? localeOf(spec.voice)
  const workDir = files.workDir
  mkdirSync(workDir, { recursive: true })
  mkdirSync(join(root, "public"), { recursive: true })

  const probe = (file: string) =>
    Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim())

  // Both engines return the word timings they reported (clip-relative), or [] if they reported none.
  async function edgeClip(text: string, out: string, voice: string): Promise<CaptionWord[]> {
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        const tts = new MsEdgeTTS()
        await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, { wordBoundaryEnabled: true })
        const { audioStream, metadataStream } = tts.toStream(text, spec.rate ? { rate: spec.rate } : undefined)
        const metadata: string[] = []
        metadataStream?.on("data", (chunk) => metadata.push(chunk.toString()))
        const file = createWriteStream(out)
        await new Promise<void>((resolve, reject) => {
          audioStream.pipe(file)
          file.on("finish", () => resolve())
          file.on("error", reject)
          audioStream.on("error", reject)
        })
        tts.close?.()
        if (probe(out) > 0.5) return parseEdgeMetadata(metadata)
        throw new Error("empty clip")
      } catch (err) {
        if (attempt === 4) throw err
        await new Promise((r) => setTimeout(r, 1500))
      }
    }
    return []
  }

  async function elevenClip(text: string, out: string, voice: string): Promise<CaptionWord[]> {
    const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
    if (!apiKey) {
      throw new Error("ELEVENLABS_API_KEY is not set in .env.")
    }
    const modelId = spec.elevenlabs?.model ?? "eleven_multilingual_v2"
    const voiceSettings =
      modelId === "eleven_v3" ? { stability: 0.5 } : { stability: 0.55, similarity_boost: 0.8 }
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: modelId, voice_settings: voiceSettings }),
    })
    if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`)
    const data = (await res.json()) as { audio_base64: string; alignment?: Parameters<typeof parseElevenAlignment>[0] }
    writeFileSync(out, Buffer.from(data.audio_base64, "base64"))
    return data.alignment ? parseElevenAlignment(data.alignment) : []
  }

  // say speaks ~185 words a minute; Edge-style rates ("+12%") scale that. It reports no word timings.
  async function sayClip(text: string, out: string, voice: string): Promise<CaptionWord[]> {
    const pct = Number(/^([+-]?\d+)%$/.exec(spec.rate ?? "")?.[1] ?? 0)
    const aiff = out.replace(/\.mp3$/, ".aiff")
    execFileSync("say", ["-v", voice, "-r", String(Math.round(185 * (1 + pct / 100))), "-o", aiff, text])
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", aiff, "-ar", "24000", "-ac", "1", "-b:a", "96k", out])
    return []
  }

  async function geminiClip(text: string, out: string, voice: string): Promise<CaptionWord[]> {
    await synthesizeGeminiClip({
      text,
      out,
      voice,
      model: spec.gemini?.model ?? process.env.GEMINI_TTS_MODEL?.trim() ?? DEFAULT_GEMINI_TTS_MODEL,
      style: spec.gemini?.style,
      languageCode: spec.gemini?.languageCode,
    })
    return []
  }

  async function synthesizeAll(activeEngine: VoiceoverBeatsEngine, allowFlagVoice: boolean) {
    const voice = resolveVoiceoverBeatsVoice(activeEngine, spec, locale, allowFlagVoice ? flags.voice : undefined)
    console.log(`[voiceover-beats] ${id}: ${spec.beats.length} beats, engine=${activeEngine}, voice=${voice}`)
    const clips: { file: string; start: number; words: CaptionWord[] }[] = []
    let overruns = 0
    for (const [i, beat] of spec.beats.entries()) {
      const file = join(workDir, `beat-${String(i + 1).padStart(2, "0")}.mp3`)
      const reported =
        activeEngine === "elevenlabs"
          ? await elevenClip(beat.text, file, voice)
          : activeEngine === "gemini"
            ? await geminiClip(beat.text, file, voice)
            : activeEngine === "say"
              ? await sayClip(beat.text, file, voice)
              : await edgeClip(beat.text, file, voice)
      const words: ClipWords = reported.length
        ? { source: activeEngine === "elevenlabs" ? "elevenlabs" : "edge", words: reported }
        : { source: "estimate", words: estimateWords(beat.text, file, locale) }
      writeSidecar(file, words)
      const len = probe(file)
      const slotEnd = (spec.beats[i + 1]?.start ?? spec.duration) - gap
      const slot = slotEnd - beat.start
      const flag = len > slot ? "  ⚠ OVERRUNS SLOT" : ""
      if (len > slot) overruns++
      console.log(
        `  beat ${i + 1}: ${beat.start.toFixed(1)}s → ends ${(beat.start + len).toFixed(2)}s (clip ${len.toFixed(2)}s / slot ${slot.toFixed(2)}s), ${words.words.length} words (${words.source})${flag}`
      )
      clips.push({ file, start: beat.start, words: words.words })
    }
    return { clips, overruns }
  }

  let result: Awaited<ReturnType<typeof synthesizeAll>>
  try {
    result = await synthesizeAll(engine, true)
  } catch (err) {
    if (engine !== "edge" || flags.engine) {
      throw err
    }
    if (process.env.ELEVENLABS_API_KEY?.trim()) {
      console.error(`[voiceover-beats] Edge TTS failed (${err instanceof Error ? err.message : err}); falling back to ElevenLabs.`)
      engine = "elevenlabs"
      result = await synthesizeAll("elevenlabs", false)
    } else if (process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim()) {
      console.error(`[voiceover-beats] Edge TTS failed (${err instanceof Error ? err.message : err}); falling back to Gemini TTS.`)
      engine = "gemini"
      result = await synthesizeAll("gemini", false)
    } else {
      throw err
    }
  }

  const { clips, overruns } = result

  // Place every clip at its start time, mix (no level normalisation), and trim to the video length.
  const inputs = clips.flatMap((c) => ["-i", c.file])
  const delays = clips.map((c, i) => `[${i}:a]adelay=${Math.round(c.start * 1000)}:all=1[a${i}]`).join(";")
  const mix = `${clips.map((_, i) => `[a${i}]`).join("")}amix=inputs=${clips.length}:normalize=0,apad,atrim=0:${spec.duration}[out]`
  const publicVoice = join(root, "public", files.voice)
  const targetVoice = files.projectDir ? join(files.projectDir, files.voice) : publicVoice
  execFileSync("ffmpeg", ["-y", "-v", "error", ...inputs, "-filter_complex", `${delays};${mix}`, "-map", "[out]", "-ar", "48000", "-b:a", "128k", targetVoice])
  if (files.projectDir) {
    try {
      unlinkSync(publicVoice)
    } catch {}
    copyFileSync(targetVoice, publicVoice)
  }
  console.log(`Wrote ${targetVoice} (${probe(targetVoice).toFixed(2)}s)`)

  const captions = buildTrack(
    locale,
    clips.map((c, i) => ({ start: c.start, until: spec.beats[i + 1]?.start ?? spec.duration, words: c.words }))
  )
  const publicCaptions = join(root, "public", files.captions)
  const targetCaptions = files.projectDir ? join(files.projectDir, files.captions) : publicCaptions
  writeFileSync(targetCaptions, JSON.stringify(captions, null, 2))
  if (files.projectDir) {
    try {
      unlinkSync(publicCaptions)
    } catch {}
    copyFileSync(targetCaptions, publicCaptions)
  }
  console.log(`Wrote ${targetCaptions} (${captions.words.length} words)`)
  if (overruns) {
    console.error(`${overruns} clip(s) run longer than their slot. Shorten that text or move the next beat's start.`)
    process.exit(2)
  }
  process.exit(0)
}

if (import.meta.main) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
  })
}
