// bun run render <id> [--aspect 16:9|9:16|1:1 | --square] [--hook <id>] [--lang <code>] [--props <json>] [--suffix <name>] [--out <path>] [--audio] [--no-normalize] [--lufs -14] [--loop]
// Renders the score to public/<id>[-<suffix>].wav, then the video to out/<id>[-<suffix>].mp4 (or projects/<id>/out/).
import { mkdirSync, unlinkSync, writeFileSync } from "node:fs"
import { dirname, isAbsolute, join } from "node:path"
import { bundle } from "@remotion/bundler"
import { ensureBrowser, openBrowser, renderMedia, selectComposition } from "@remotion/renderer"
import { polishRenderedMp4 } from "./audio-polish"
import { variantMedia } from "./narration"
import { resolveProjectDir, syncProjectAssetsToPublic } from "./project-paths"
import { loadSocialEnv } from "./social-utils"
import { parseVariantArgs } from "./variant-args"

const root = join(import.meta.dir, "..")
loadSocialEnv(root)
const { flags, positional, variant, suffix, mediaSuffix, dimensions, aiPlatform, aiPlatformProp, key } = parseVariantArgs(
  process.argv.slice(2)
)
const id = positional[0]
if (!id) {
  throw new Error(
    "Usage: bun run render <id> [--aspect 16:9|9:16|1:1 | --square] [--hook <id>] [--lang <code>] [--ai-platform <id|none>] [--props <json>] [--suffix <name>] [--out <path>] [--audio]"
  )
}
const audioOnly = Boolean(flags.audio)

if (aiPlatformProp && !process.env.REMOTION_AI_PLATFORM) {
  process.env.REMOTION_AI_PLATFORM = aiPlatformProp
}
if (aiPlatform) {
  console.log(`[brand] AI platform badge: ${aiPlatform.name} (${aiPlatform.hashtag}) [${aiPlatform.source ?? "auto"}]`)
}
const entryPoint = join(root, "src/index.ts")
// A pen-heavy score or complex canvas scene can take longer than Remotion's 28 s default.
const timeoutInMilliseconds = 10 * 60 * 1000

const projectDir = resolveProjectDir(root, id)
if (projectDir) {
  syncProjectAssetsToPublic(root, projectDir)
}

const name = suffix ? `${id}-${suffix}` : id
const scoreAudio = `${name}.wav`

await ensureBrowser()
const puppeteerInstance = await openBrowser("chrome")

try {
  // symlinkPublicDir keeps public/ live inside the throwaway bundle so a newly written WAV
  // is served immediately without bundling Webpack a second time.
  const serveUrl = await bundle({ entryPoint, symlinkPublicDir: true })
  let hasSynthesizedAudio = false

  try {
    const audio = await selectComposition({
      serveUrl,
      id: `${id}-audio`,
      inputProps: { variant },
      puppeteerInstance,
      timeoutInMilliseconds,
    })
    const { pcm, sampleRate } = audio.props as { pcm: string; sampleRate: number }
    if (pcm && pcm.length > 0) {
      const data = Buffer.from(pcm, "base64")
      const header = Buffer.alloc(44)
      header.write("RIFF", 0)
      header.writeUInt32LE(36 + data.length, 4)
      header.write("WAVEfmt ", 8)
      header.writeUInt32LE(16, 16)
      header.writeUInt16LE(1, 20) // PCM
      header.writeUInt16LE(2, 22) // stereo
      header.writeUInt32LE(sampleRate, 24)
      header.writeUInt32LE(sampleRate * 4, 28)
      header.writeUInt16LE(4, 32)
      header.writeUInt16LE(16, 34)
      header.write("data", 36)
      header.writeUInt32LE(data.length, 40)
      const wavBuffer = Buffer.concat([header, data])
      const publicWav = join(root, `public/${scoreAudio}`)
      try {
        unlinkSync(publicWav)
      } catch {}
      writeFileSync(publicWav, wavBuffer)
      if (projectDir) {
        writeFileSync(join(projectDir, scoreAudio), wavBuffer)
      }
      hasSynthesizedAudio = true
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    // Only ignore missing -audio composition when the video intentionally omits a score.
    if (!msg.includes("Could not find composition")) {
      throw err
    }
  }

  if (audioOnly) {
    console.log(hasSynthesizedAudio ? `Synthesized audio ready for ${name}` : `No synthesized audio score for ${name}`)
    process.exit(0)
  }

  const base = await selectComposition({
    serveUrl,
    id,
    puppeteerInstance,
    timeoutInMilliseconds,
  })
  const inputProps = {
    variant,
    scoreAudio,
    ...(aiPlatformProp ? { aiPlatform: aiPlatformProp } : {}),
    ...(dimensions ?? {}),
    ...variantMedia(id, key, mediaSuffix, Boolean(base.props.voiceAudio)),
  }
  const composition = await selectComposition({
    serveUrl,
    id,
    inputProps,
    puppeteerInstance,
    timeoutInMilliseconds,
  })
  const outDir = projectDir ? join(projectDir, "out") : join(root, "out")
  const outputLocation = flags.out
    ? isAbsolute(flags.out)
      ? flags.out
      : join(root, flags.out)
    : join(outDir, `${name}.mp4`)
  mkdirSync(dirname(outputLocation), { recursive: true })
  await renderMedia({
    serveUrl,
    composition,
    codec: "h264",
    outputLocation,
    inputProps,
    puppeteerInstance,
    timeoutInMilliseconds,
  })
  if (flags["no-normalize"] !== "true") {
    const targetLufs = flags.lufs !== undefined ? Number(flags.lufs) : -14
    const isLoop = flags.loop === "true"
    const polished = polishRenderedMp4(outputLocation, {
      targetLufs: Number.isFinite(targetLufs) ? targetLufs : -14,
      loop: isLoop,
      durationSec: composition.durationInFrames / composition.fps,
    })
    if (polished) {
      console.log(
        `Audio normalized: ${Number.isFinite(targetLufs) ? targetLufs : -14} LUFS${isLoop ? " + seamless loop fade" : ""} (+faststart)`
      )
    }
  }
  console.log(`Rendered: ${outputLocation}`)
} finally {
  await puppeteerInstance.close({ silent: false })
}
