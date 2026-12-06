// bun run voiceover <id>: one TTS clip per beat, each placed at its beat start, mixed into
// public/<id>-voice.mp3 trimmed to the video length. Narration can't drift or run past the end.
//
// Reads src/videos/<id>/narration.json (or projects/<id>/narration.json):
//   {
//     engine?: "edge" | "elevenlabs" | "paxa" | "gemini",
//     voice?, rate?, pitch?, gap?, duration,
//     cast?: {
//       [speaker]: string | {
//         engine?, voice?, rate?, pitch?, volume?, effect?,
//         elevenlabs?: { voice?, model? },
//         paxa?: { voice?, model?, speed? },
//         gemini?: { voice?, model?, style?, languageCode? }
//       }
//     },
//     beats: [{ start, text, speaker?, engine?, voice?, rate?, pitch?, volume?, effect?, elevenlabs?, paxa?, gemini? }],
//     elevenlabs?: { voice?, model? },
//     paxa?: { voice?, model?, speed? },
//     gemini?: { voice?, model?, style?, languageCode? }
//   }
//
// Supports four engines:
//   - edge: free Microsoft Edge TTS (default unless spec.engine or --engine is set)
//   - elevenlabs: ElevenLabs API via ELEVENLABS_API_KEY (use eleven_v3 for Thai)
//   - paxa: Paxa Labs API via PAXALABS_API_KEY (native Thai/Isan/multilingual voices)
//   - gemini: Google Gemini TTS via GEMINI_API_KEY (free tier supported; default model gemini-3.8-flash-tts)
// Flags override the file: --engine edge|elevenlabs|paxa|gemini, --voice, --model, --force, --captions.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts"
import {
  DEFAULT_GEMINI_TTS_MODEL,
  DEFAULT_GEMINI_TTS_VOICE,
  type GeminiTtsConfig,
  synthesizeGeminiClip,
} from "./gemini-tts"
import { resolveProjectDir, stripAspectSuffix } from "./project-paths"
import { loadSocialEnv, parseArgs } from "./social-utils"

export type VoiceEngine = "edge" | "elevenlabs" | "paxa" | "gemini"
export type VoiceEffect = "ghost" | "whisper" | "phone" | "echo"

export const EFFECT_FILTERS: Record<VoiceEffect, string> = {
  ghost: "highpass=f=220,lowpass=f=3200,aecho=0.8:0.7:70|160:0.45|0.28,volume=1.15",
  whisper: "highpass=f=450,lowpass=f=4500,aecho=0.8:0.5:45:0.25,volume=0.95",
  phone: "highpass=f=300,lowpass=f=3000,acompressor=threshold=-18dB:ratio=4",
  echo: "aecho=0.8:0.8:120|260:0.4|0.22",
}

export interface CastProfile {
  engine?: VoiceEngine
  voice?: string
  rate?: string
  pitch?: string
  volume?: string
  effect?: VoiceEffect
  elevenlabs?: { voice?: string; model?: string }
  paxa?: { voice?: string; model?: string; speed?: number }
  gemini?: GeminiTtsConfig
}

export interface NarrationBeat {
  start: number
  text: string
  speaker?: string
  engine?: VoiceEngine
  voice?: string
  rate?: string
  pitch?: string
  volume?: string
  effect?: VoiceEffect
  elevenlabs?: { voice?: string; model?: string }
  paxa?: { voice?: string; model?: string; speed?: number }
  gemini?: GeminiTtsConfig
}

export interface NarrationSpec {
  engine?: VoiceEngine
  voice?: string
  rate?: string
  pitch?: string
  volume?: string
  gap?: number
  duration: number
  cast?: Record<string, CastProfile | string>
  beats: NarrationBeat[]
  elevenlabs?: { voice?: string; model?: string }
  paxa?: { voice?: string; model?: string; speed?: number }
  gemini?: GeminiTtsConfig
}

export interface ResolvedBeatVoice {
  engine: VoiceEngine
  speaker: string
  voice: string
  model: string
  rate?: string
  pitch?: string
  volume?: string
  speed?: number
  style?: string
  languageCode?: string
  effect?: VoiceEffect
}

export function resolveBeatVoice(
  spec: NarrationSpec,
  beat: NarrationBeat,
  defaultEngine: VoiceEngine,
  overrides?: { engine?: VoiceEngine; voice?: string; model?: string }
): ResolvedBeatVoice {
  const rawCast = beat.speaker ? spec.cast?.[beat.speaker] : undefined
  if (beat.speaker && spec.cast && rawCast === undefined) {
    throw new Error(`Unknown speaker "${beat.speaker}" (available cast: ${Object.keys(spec.cast).join(", ")})`)
  }
  const profile: CastProfile = typeof rawCast === "string" ? { voice: rawCast } : rawCast ?? {}
  const engine: VoiceEngine = overrides?.engine ?? beat.engine ?? profile.engine ?? defaultEngine
  const effect = beat.effect ?? profile.effect
  if (effect && !(effect in EFFECT_FILTERS)) {
    throw new Error(`Unsupported voice effect "${effect}" (expected ${Object.keys(EFFECT_FILTERS).join(", ")})`)
  }

  let model = ""
  let voice = ""
  if (engine === "elevenlabs") {
    model = overrides?.model ?? beat.elevenlabs?.model ?? profile.elevenlabs?.model ?? spec.elevenlabs?.model ?? "eleven_multilingual_v2"
    voice = overrides?.voice ?? beat.elevenlabs?.voice ?? profile.elevenlabs?.voice ?? spec.elevenlabs?.voice ?? "JBFqnCBsd6RMkjVDRZzb"
  } else if (engine === "paxa") {
    model = overrides?.model ?? beat.paxa?.model ?? profile.paxa?.model ?? spec.paxa?.model ?? "paxa-tts-flash-v2"
    voice = overrides?.voice ?? beat.paxa?.voice ?? profile.paxa?.voice ?? spec.paxa?.voice ?? "khanomkrok"
  } else if (engine === "gemini") {
    model =
      overrides?.model ??
      beat.gemini?.model ??
      profile.gemini?.model ??
      spec.gemini?.model ??
      process.env.GEMINI_TTS_MODEL?.trim() ??
      DEFAULT_GEMINI_TTS_MODEL
    voice =
      overrides?.voice ??
      beat.gemini?.voice ??
      profile.gemini?.voice ??
      spec.gemini?.voice ??
      DEFAULT_GEMINI_TTS_VOICE
  } else {
    voice = overrides?.voice ?? beat.voice ?? profile.voice ?? spec.voice ?? "en-US-AriaNeural"
  }

  return {
    engine,
    speaker: beat.speaker ?? "default",
    voice,
    model,
    rate: beat.rate ?? profile.rate ?? spec.rate,
    pitch: beat.pitch ?? profile.pitch ?? spec.pitch,
    volume: beat.volume ?? profile.volume ?? spec.volume,
    speed: beat.paxa?.speed ?? profile.paxa?.speed ?? spec.paxa?.speed,
    style: beat.gemini?.style ?? profile.gemini?.style ?? spec.gemini?.style,
    languageCode: beat.gemini?.languageCode ?? profile.gemini?.languageCode ?? spec.gemini?.languageCode,
    effect,
  }
}

export function buildMixFilter(clips: { start: number; effect?: VoiceEffect }[], duration: number): string {
  const chains = clips.map((c, i) => {
    const fx = c.effect ? `${EFFECT_FILTERS[c.effect]},` : ""
    return `[${i}:a]${fx}adelay=${Math.round(c.start * 1000)}:all=1[a${i}]`
  })
  const mix = `${clips.map((_, i) => `[a${i}]`).join("")}amix=inputs=${clips.length}:normalize=0,apad,atrim=0:${duration}[out]`
  return `${chains.join(";")};${mix}`
}

async function main() {
  const { flags, positional } = parseArgs(process.argv.slice(2))
  const id = positional[0]
  if (!id || flags.help || flags.h) {
    console.log("Usage: bun run voiceover <id> [--engine edge|elevenlabs|paxa|gemini] [--voice <name or id>] [--model <model>] [--force] [--captions]")
    process.exit(id ? 0 : 1)
  }

  const root = join(import.meta.dir, "..")
  loadSocialEnv(root)

  const projectDir = resolveProjectDir(root, id)
  const baseId = stripAspectSuffix(id)
  const candidateBuiltIn = join(root, `src/videos/${id}/narration.json`)
  const candidateBuiltInBase = join(root, `src/videos/${baseId}/narration.json`)
  const candidateProject = projectDir ? join(projectDir, "narration.json") : join(root, `../../projects/${baseId}/narration.json`)
  const specPath = existsSync(candidateBuiltIn)
    ? candidateBuiltIn
    : existsSync(candidateBuiltInBase)
      ? candidateBuiltInBase
      : candidateProject
  if (!existsSync(specPath)) {
    throw new Error(`Missing narration.json (checked ${candidateBuiltIn} and ${candidateProject})`)
  }

  const spec = JSON.parse(readFileSync(specPath, "utf8")) as NarrationSpec
  if (typeof spec.duration !== "number" || spec.duration <= 0 || !Array.isArray(spec.beats) || spec.beats.length === 0) {
    throw new Error(`Invalid narration.json at ${specPath}: expected positive duration and non-empty beats array`)
  }
  for (const [idx, beat] of spec.beats.entries()) {
    if (typeof beat.start !== "number" || beat.start < 0 || typeof beat.text !== "string" || !beat.text.trim()) {
      throw new Error(`Invalid beat #${idx + 1} in ${specPath}: expected numeric start >= 0 and non-empty text`)
    }
  }

  const gap = spec.gap ?? 0.4
  const forced = typeof flags.engine === "string" ? (flags.engine as VoiceEngine) : undefined
  const validEngines: VoiceEngine[] = ["edge", "elevenlabs", "paxa", "gemini"]
  if (forced && !validEngines.includes(forced)) {
    throw new Error(`Unsupported --engine "${forced}". Expected "edge", "elevenlabs", "paxa", or "gemini".`)
  }
  if (spec.engine && !validEngines.includes(spec.engine)) {
    throw new Error(`Unsupported spec.engine "${spec.engine}". Expected "edge", "elevenlabs", "paxa", or "gemini".`)
  }

  const hasElevenKey = Boolean(process.env.ELEVENLABS_API_KEY)
  const hasPaxaKey = Boolean(process.env.PAXALABS_API_KEY || process.env.PAXA_API_KEY)
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)

  let defaultEngine: VoiceEngine = forced ?? spec.engine ?? "edge"
  const voiceFlag = typeof flags.voice === "string" ? flags.voice : undefined
  const modelFlag = typeof flags.model === "string" ? flags.model : undefined
  const force = Boolean(flags.force)
  const emitCaptions = Boolean(flags.captions)

  const workDir = projectDir ? join(projectDir, "out", `voice-${id}`) : join(root, `out/voice-${id}`)
  mkdirSync(workDir, { recursive: true })
  mkdirSync(join(root, "public"), { recursive: true })

  const cachePath = join(workDir, "cache.json")
  interface BeatCacheEntry {
    hash: string
    words?: { word: string; start: number; end: number }[]
  }
  let beatCache: Record<string, BeatCacheEntry> = {}
  if (existsSync(cachePath)) {
    try {
      beatCache = JSON.parse(readFileSync(cachePath, "utf8")) as Record<string, BeatCacheEntry>
    } catch {
      beatCache = {}
    }
  }

  const hashBeat = (resolved: ResolvedBeatVoice, text: string) =>
    createHash("sha256")
      .update(
        JSON.stringify({
          engine: resolved.engine,
          voice: resolved.voice,
          rate: resolved.rate ?? "",
          pitch: resolved.pitch ?? "",
          volume: resolved.volume ?? "",
          speed: resolved.speed ?? "",
          style: resolved.style ?? "",
          languageCode: resolved.languageCode ?? "",
          model: resolved.model,
          text,
        })
      )
      .digest("hex")
      .slice(0, 16)

  const probe = (file: string) =>
    Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim())

  interface WordBoundary {
    word: string
    start: number
    end: number
  }

  async function edgeClip(text: string, out: string, resolved: ResolvedBeatVoice): Promise<WordBoundary[]> {
    const prosody: { rate?: string; pitch?: string; volume?: string } = {}
    if (resolved.rate) prosody.rate = resolved.rate
    if (resolved.pitch) prosody.pitch = resolved.pitch
    if (resolved.volume) prosody.volume = resolved.volume
    const hasProsody = Object.keys(prosody).length > 0

    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        const tts = new MsEdgeTTS()
        await tts.setMetadata(resolved.voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
          wordBoundaryEnabled: emitCaptions,
        })
        const { audioStream, metadataStream } = tts.toStream(text, hasProsody ? prosody : undefined)
        const file = createWriteStream(out)
        const words: WordBoundary[] = []
        let settled = false

        await new Promise<void>((resolve, reject) => {
          const fail = (err: unknown) => {
            if (settled) return
            settled = true
            reject(err)
          }
          const onUncaught = (err: Error) => fail(err)
          process.once("uncaughtException", onUncaught)

          const cleanup = () => {
            process.off("uncaughtException", onUncaught)
            tts.close?.()
          }

          if (metadataStream) {
            metadataStream.on("data", (chunk: Buffer) => {
              try {
                const parsed = JSON.parse(chunk.toString()) as {
                  Metadata?: { Type?: string; Data?: { Offset?: number; Duration?: number; text?: { Text?: string } } }[]
                }
                for (const item of parsed.Metadata ?? []) {
                  if (item.Type === "WordBoundary" && item.Data?.text?.Text) {
                    const start = (item.Data.Offset ?? 0) / 1e7
                    const dur = (item.Data.Duration ?? 0) / 1e7
                    words.push({ word: item.Data.text.Text, start, end: start + dur })
                  }
                }
              } catch {
                // Ignore partial/malformed metadata chunks
              }
            })
          }

          audioStream.pipe(file)
          file.on("finish", () => {
            cleanup()
            if (!settled) {
              settled = true
              resolve()
            }
          })
          file.on("error", (err) => {
            cleanup()
            fail(err)
          })
          audioStream.on("error", (err) => {
            cleanup()
            fail(err)
          })
        })

        if (probe(out) > 0.35) return words
        throw new Error("empty clip")
      } catch (err) {
        if (attempt === 4) throw err
        await new Promise((r) => setTimeout(r, 1500))
      }
    }
    return []
  }

  async function elevenClip(text: string, out: string, resolved: ResolvedBeatVoice): Promise<WordBoundary[]> {
    const key = process.env.ELEVENLABS_API_KEY
    if (!key) throw new Error("ELEVENLABS_API_KEY is not set")
    // eleven_v3 only accepts stability 0, 0.5 or 1.
    const voice_settings = resolved.model === "eleven_v3" ? { stability: 0.5 } : { stability: 0.55, similarity_boost: 0.8 }
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${resolved.voice}`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: resolved.model, voice_settings }),
    })
    if (res.status === 402) {
      throw new Error(`ElevenLabs 402 (voice ${resolved.voice} needs a paid plan, pick a premade voice): ${await res.text()}`)
    }
    if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`)
    writeFileSync(out, Buffer.from(await res.arrayBuffer()))
    return []
  }

  async function paxaClip(text: string, out: string, resolved: ResolvedBeatVoice): Promise<WordBoundary[]> {
    const key = process.env.PAXALABS_API_KEY || process.env.PAXA_API_KEY
    if (!key) throw new Error("PAXALABS_API_KEY is not set")
    const payload: Record<string, unknown> = {
      model: resolved.model || "paxa-tts-flash-v2",
      voice: resolved.voice || "khanomkrok",
      input: text,
      response_format: "mp3",
    }
    if (typeof resolved.speed === "number") payload.speed = resolved.speed

    for (let attempt = 1; attempt <= 7; attempt++) {
      const res = await fetch("https://api.paxalabs.com/v1/audio/speech", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        writeFileSync(out, Buffer.from(await res.arrayBuffer()))
        // Gentle inter-request pacing to avoid hitting Paxa burst rate limits on long multi-beat scripts
        await new Promise((r) => setTimeout(r, 450))
        return []
      }
      const errText = await res.text()
      if ((res.status === 429 || res.status >= 500) && attempt < 7) {
        const retryHeader = Number(res.headers.get("retry-after") || "0")
        const waitMs = Math.max(retryHeader > 0 ? retryHeader * 1000 : 0, attempt * 3500)
        console.warn(`  [paxa] HTTP ${res.status} (attempt ${attempt}/7), waiting ${(waitMs / 1000).toFixed(1)}s before retry...`)
        await new Promise((r) => setTimeout(r, waitMs))
        continue
      }
      throw new Error(`Paxa Labs ${res.status}: ${errText}`)
    }
    return []
  }

  async function geminiClip(text: string, out: string, resolved: ResolvedBeatVoice): Promise<WordBoundary[]> {
    await synthesizeGeminiClip({
      text,
      out,
      voice: resolved.voice,
      model: resolved.model,
      style: resolved.style,
      languageCode: resolved.languageCode,
    })
    return []
  }

  const isValidClip = (file: string) => {
    if (!existsSync(file)) return false
    try {
      return probe(file) > 0
    } catch {
      return false
    }
  }

  async function makeClips(regenerate = force, allowFlags = true, overrideEngine?: VoiceEngine) {
    const castCount = spec.cast ? Object.keys(spec.cast).length : 0
    const firstResolved = resolveBeatVoice(spec, spec.beats[0], defaultEngine, {
      engine: overrideEngine ?? (allowFlags ? forced : undefined),
      voice: allowFlags ? voiceFlag : undefined,
      model: allowFlags ? modelFlag : undefined,
    })
    console.log(
      `[voiceover] ${id}: ${spec.beats.length} beats, engine=${overrideEngine ?? defaultEngine}, ${
        castCount > 0 && !(allowFlags && voiceFlag) ? `cast=${castCount} speakers` : `voice=${firstResolved.voice}`
      }${firstResolved.model ? `, model=${firstResolved.model}` : ""}`
    )

    const clips: { file: string; start: number; effect?: VoiceEffect }[] = []
    const allWords: WordBoundary[] = []
    let overruns = 0

    for (const [i, beat] of spec.beats.entries()) {
      const resolved = resolveBeatVoice(spec, beat, defaultEngine, {
        engine: overrideEngine ?? (allowFlags ? forced : undefined),
        voice: allowFlags ? voiceFlag : undefined,
        model: allowFlags ? modelFlag : undefined,
      })
      const key = `beat-${String(i + 1).padStart(2, "0")}`
      const file = join(workDir, `${key}.mp3`)
      const hash = hashBeat(resolved, beat.text)
      const cached = beatCache[key]
      const canReuse = !regenerate && cached?.hash === hash && isValidClip(file) && (!emitCaptions || Array.isArray(cached.words))

      let words: WordBoundary[] = []
      if (canReuse) {
        words = cached?.words ?? []
      } else if (resolved.engine === "elevenlabs") {
        words = await elevenClip(beat.text, file, resolved)
        beatCache[key] = { hash, words }
      } else if (resolved.engine === "paxa") {
        words = await paxaClip(beat.text, file, resolved)
        beatCache[key] = { hash, words }
      } else if (resolved.engine === "gemini") {
        words = await geminiClip(beat.text, file, resolved)
        beatCache[key] = { hash, words }
        // Persist cache immediately so free-tier quota hits never lose already-generated beats
        writeFileSync(cachePath, JSON.stringify(beatCache, null, 2))
      } else {
        try {
          words = await edgeClip(beat.text, file, resolved)
          beatCache[key] = { hash, words }
        } catch (err) {
          throw new Error(`beat ${i + 1} (${resolved.speaker}) after 4 attempts: ${err instanceof Error ? err.message : err}`)
        }
      }

      for (const w of words) {
        allWords.push({
          word: w.word,
          start: Number((beat.start + w.start).toFixed(3)),
          end: Number((beat.start + w.end).toFixed(3)),
        })
      }

      const len = probe(file)
      const slotEnd = (spec.beats[i + 1]?.start ?? spec.duration) - gap
      const slot = slotEnd - beat.start
      const flag = len > slot ? "  OVERRUNS SLOT" : ""
      if (len > slot) overruns++
      const speakerTag = beat.speaker
        ? ` [${beat.speaker}:${resolved.engine}/${resolved.voice}${resolved.effect ? `+${resolved.effect}` : ""}]`
        : ""
      console.log(`  beat ${i + 1}${speakerTag}: ${beat.start.toFixed(1)}s -> ends ${(beat.start + len).toFixed(2)}s (clip ${len.toFixed(2)}s / slot ${slot.toFixed(2)}s)${flag}`)
      clips.push({ file, start: beat.start, effect: resolved.effect })
    }

    writeFileSync(cachePath, JSON.stringify(beatCache, null, 2))
    return { clips, overruns, allWords }
  }

  let result: Awaited<ReturnType<typeof makeClips>>
  try {
    result = await makeClips(force, true)
  } catch (err) {
    if (defaultEngine !== "edge" || forced) {
      throw err
    }
    console.error(`[voiceover] Edge TTS failed on ${err instanceof Error ? err.message : err}`)
    if (hasElevenKey) {
      console.error("[voiceover] Falling back to ElevenLabs for every beat.")
      defaultEngine = "elevenlabs"
      result = await makeClips(true, false, "elevenlabs")
    } else if (hasPaxaKey) {
      console.error("[voiceover] Falling back to Paxa Labs for every beat.")
      defaultEngine = "paxa"
      result = await makeClips(true, false, "paxa")
    } else if (hasGeminiKey) {
      console.error("[voiceover] Falling back to Gemini TTS for every beat.")
      defaultEngine = "gemini"
      result = await makeClips(true, false, "gemini")
    } else {
      console.error("[voiceover] Edge TTS may be refusing the connection. Retry later, or set GEMINI_API_KEY / ELEVENLABS_API_KEY / PAXALABS_API_KEY in .env.")
      process.exit(1)
    }
  }
  const { clips, overruns, allWords } = result

  const inputs = clips.flatMap((c) => ["-i", c.file])
  const filterComplex = buildMixFilter(clips, spec.duration)
  const publicVoice = join(root, `public/${id}-voice.mp3`)
  const targetVoice = projectDir ? join(projectDir, `${id}-voice.mp3`) : publicVoice

  execFileSync("ffmpeg", ["-y", "-v", "error", ...inputs, "-filter_complex", filterComplex, "-map", "[out]", "-ar", "48000", "-b:a", "128k", targetVoice])
  if (projectDir) {
    // Remotion serves concrete files cleanly (symlinks return 404 in Studio and serve-handler).
    try {
      unlinkSync(publicVoice)
    } catch {}
    copyFileSync(targetVoice, publicVoice)
  }
  console.log(`Wrote ${targetVoice} (${probe(targetVoice).toFixed(2)}s)`)

  if (emitCaptions && allWords.length > 0) {
    const captionsOut = projectDir ? join(projectDir, `${id}-captions.json`) : join(root, `public/${id}-captions.json`)
    writeFileSync(captionsOut, JSON.stringify(allWords, null, 2))
    if (projectDir) {
      copyFileSync(captionsOut, join(root, `public/${id}-captions.json`))
    }
    console.log(`Wrote ${captionsOut} (${allWords.length} word timings)`)
  }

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
