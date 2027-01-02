// bun run ingest:3d <id>:
//   1. Export timing.js beat markers for Unreal Engine Sequencer / Blender Timeline:
//      bun run ingest:3d <id> --export-markers [--fps 60] [--out-dir <dir>] [--dry-run]
//   2. Normalize Unreal MRQ / Blender renders (MP4/MOV/WebM or numbered PNG/EXR sequences)
//      into composition-aligned 60 fps Rec.709 assets under public/3d/<id>/:
//      bun run ingest:3d <id> --input <file-or-dir> --name <clip-name> [--beat <beatId> | --from <sec> --duration <sec>] [--aspect 16:9|9:16|1:1] [--fit cover|contain] [--fps 60] [--alpha] [--matte <path>] [--layer background|foreground] [--blend <mode>] [--dry-run] [--force]
import { spawnSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { dirname, extname, join, resolve } from "node:path"
import { ASPECT_PRESETS, type AspectRatio, FPS, parseAspectRatio } from "../src/config"
import type { ClipBlendMode, ClipLayer } from "../src/lib/clips"
import { sanitizeClipName } from "./blender"
import { validatePathSlug } from "./narration"
import { resolveProjectDir } from "./project-paths"
import { loadSocialEnv, parseArgs } from "./social-utils"
import { loadVideoTimingTable, type LoadedTimingTable } from "./timing-loader"

export interface BeatMarker {
  index: number
  id: string
  label: string
  startSec: number
  endSec: number
  durationSec: number
  startFrame: number
  endFrame: number
  durationFrames: number
  tcIn: string
  tcOut: string
}

export interface BeatMarkersManifest {
  id: string
  fps: number
  durationSec: number
  totalFrames: number
  markers: BeatMarker[]
}

export interface ImageSequenceInfo {
  pattern: string
  startNumber: number
  frameCount: number
  ext: string
}

export interface ProbedVideoMedia {
  width: number
  height: number
  fps: number
  durationSec: number
  codec: string
  pixFmt: string
  hasAlpha: boolean
}

const BOOLEAN_FLAGS = new Set(["export-markers", "alpha", "dry-run", "force", "help", "h"])
const VALID_FITS = new Set(["cover", "contain"] as const)
const VALID_LAYERS = new Set<ClipLayer>(["background", "foreground"])
const VALID_BLEND_MODES = new Set<ClipBlendMode>(["normal", "screen", "multiply", "lighten", "overlay"])
const IMAGE_SEQ_RE = /^(.*?)(\d+)\.(png|exr|tga|jpe?g)$/i

export function formatTimecode(seconds: number, fps: number): string {
  const safeFps = Math.max(1, Math.round(fps))
  const totalFrames = Math.max(0, Math.round(seconds * safeFps))
  const ff = totalFrames % safeFps
  const totalSeconds = Math.floor(totalFrames / safeFps)
  const ss = totalSeconds % 60
  const totalMinutes = Math.floor(totalSeconds / 60)
  const mm = totalMinutes % 60
  const hh = Math.floor(totalMinutes / 60)
  const pad2 = (n: number) => String(n).padStart(2, "0")
  return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}:${pad2(ff)}`
}

export function buildBeatMarkers(
  id: string,
  timing: LoadedTimingTable,
  fps: number = FPS
): BeatMarkersManifest {
  const safeFps = Math.max(1, Math.round(fps))
  const markers: BeatMarker[] = timing.beats.map((beat, idx) => {
    const startFrame = Math.max(0, Math.round(beat.start * safeFps))
    const endFrame = Math.max(startFrame, Math.round(beat.end * safeFps))
    const durationFrames = Math.max(1, endFrame - startFrame)
    return {
      index: idx + 1,
      id: beat.id,
      label: beat.label ?? beat.id.toUpperCase(),
      startSec: beat.start,
      endSec: beat.end,
      durationSec: beat.len,
      startFrame,
      endFrame,
      durationFrames,
      tcIn: formatTimecode(beat.start, safeFps),
      tcOut: formatTimecode(beat.end, safeFps),
    }
  })

  return {
    id,
    fps: safeFps,
    durationSec: timing.duration,
    totalFrames: Math.max(0, Math.round(timing.duration * safeFps)),
    markers,
  }
}

export function formatMarkersAsEdl(title: string, markers: BeatMarker[]): string {
  const lines = [`TITLE: ${title}`, "FCM: NON-DROP FRAME", ""]
  for (const marker of markers) {
    const eventNum = String(marker.index).padStart(3, "0")
    lines.push(
      `${eventNum}  AX       V     C        ${marker.tcIn} ${marker.tcOut} ${marker.tcIn} ${marker.tcOut}`
    )
    lines.push(`* FROM CLIP NAME: ${marker.id} - ${marker.label}`)
  }
  lines.push("")
  return lines.join("\n")
}

export function resolveTargetDimensions(
  id: string,
  aspectFlag?: string
): { width: number; height: number; aspect: AspectRatio } {
  const parsed = parseAspectRatio(aspectFlag)
  const aspect: AspectRatio =
    parsed ?? (/-vertical$/i.test(id) ? "9:16" : /-square$/i.test(id) ? "1:1" : "16:9")
  const preset = ASPECT_PRESETS[aspect]
  return { width: preset.width, height: preset.height, aspect }
}

export function detectImageSequence(dirPath: string): ImageSequenceInfo | null {
  if (!existsSync(dirPath) || !statSync(dirPath).isDirectory()) return null

  const groups = new Map<
    string,
    {
      prefix: string
      ext: string
      numbers: number[]
      widths: Set<number>
      hasLeadingZeros: boolean
    }
  >()

  for (const entry of readdirSync(dirPath)) {
    if (entry.startsWith(".")) continue
    const match = entry.match(IMAGE_SEQ_RE)
    if (!match) continue
    const prefix = match[1] ?? ""
    const numStr = match[2]!
    const ext = match[3]!
    const key = `${prefix}::${ext.toLowerCase()}`
    const num = Number.parseInt(numStr, 10)
    const hasLeadingZeros = numStr.length > 1 && numStr.startsWith("0")
    const existing = groups.get(key)
    if (existing) {
      existing.numbers.push(num)
      existing.widths.add(numStr.length)
      if (hasLeadingZeros) existing.hasLeadingZeros = true
    } else {
      groups.set(key, {
        prefix,
        ext,
        numbers: [num],
        widths: new Set([numStr.length]),
        hasLeadingZeros,
      })
    }
  }

  let best:
    | {
        prefix: string
        ext: string
        numbers: number[]
        widths: Set<number>
        hasLeadingZeros: boolean
      }
    | null = null
  for (const group of groups.values()) {
    if (!best || group.numbers.length > best.numbers.length) {
      best = group
    }
  }
  if (!best || best.numbers.length === 0) return null

  const minNum = Math.min(...best.numbers)
  const onlyWidth = best.widths.size === 1 ? Array.from(best.widths)[0]! : null
  const numSpec =
    onlyWidth !== null && (best.hasLeadingZeros || onlyWidth > 1) ? `%0${onlyWidth}d` : "%d"

  return {
    pattern: join(dirPath, `${best.prefix}${numSpec}.${best.ext}`),
    startNumber: minNum,
    frameCount: best.numbers.length,
    ext: best.ext.toLowerCase(),
  }
}

function buildScaleFilter(
  width: number,
  height: number,
  fps: number,
  fit: "cover" | "contain",
  transparentPad: boolean
): string {
  if (fit === "contain") {
    const padColor = transparentPad ? "black@0.0" : "black"
    return `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:${padColor},fps=${fps},setsar=1`
  }
  return `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${fps},setsar=1`
}

export function buildFfmpegIngestArgs(opts: {
  inputPath: string
  outPath: string
  width: number
  height: number
  fps: number
  fit?: "cover" | "contain"
  alpha?: boolean
  mattePath?: string
  sequence?: ImageSequenceInfo | null
  matteSequence?: ImageSequenceInfo | null
  inFps?: number
}): string[] {
  const fit = opts.fit ?? "cover"
  const useAlpha = Boolean(opts.alpha || opts.mattePath)
  const args: string[] = ["-y"]

  if (opts.sequence) {
    args.push(
      "-framerate",
      String(opts.inFps ?? opts.fps),
      "-start_number",
      String(opts.sequence.startNumber),
      "-i",
      opts.sequence.pattern
    )
  } else {
    args.push("-i", opts.inputPath)
  }

  if (opts.matteSequence) {
    args.push(
      "-framerate",
      String(opts.inFps ?? opts.fps),
      "-start_number",
      String(opts.matteSequence.startNumber),
      "-i",
      opts.matteSequence.pattern
    )
  } else if (opts.mattePath) {
    args.push("-i", opts.mattePath)
  }

  if (opts.mattePath) {
    const fgVf = buildScaleFilter(opts.width, opts.height, opts.fps, fit, true)
    const matteVf = buildScaleFilter(opts.width, opts.height, opts.fps, fit, false)
    args.push(
      "-filter_complex",
      `[0:v]${fgVf},format=rgba[fg];[1:v]${matteVf},format=gray[a];[fg][a]alphamerge[v]`,
      "-map",
      "[v]"
    )
  } else {
    const vf = buildScaleFilter(opts.width, opts.height, opts.fps, fit, useAlpha)
    args.push("-vf", vf)
  }

  if (useAlpha) {
    args.push(
      "-c:v",
      "libvpx-vp9",
      "-pix_fmt",
      "yuva420p",
      "-auto-alt-ref",
      "0",
      "-crf",
      "24",
      "-b:v",
      "0",
      "-an",
      opts.outPath
    )
  } else {
    args.push(
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "18",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "bt709",
      "-movflags",
      "+faststart",
      "-an",
      opts.outPath
    )
  }

  return args
}

function parseFrameRate(raw: unknown): number {
  if (typeof raw !== "string" || !raw.includes("/")) return Number(raw) || 0
  const [numStr, denStr] = raw.split("/")
  const num = Number(numStr)
  const den = Number(denStr)
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return 0
  return Math.round((num / den) * 1000) / 1000
}

export function probeVideoMedia(filePath: string): ProbedVideoMedia {
  const res = spawnSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height,r_frame_rate,avg_frame_rate,codec_name,pix_fmt:stream_tags=alpha_mode",
      "-show_entries",
      "format=duration",
      "-of",
      "json",
      filePath,
    ],
    { encoding: "utf8" }
  )
  if (res.error) {
    throw new Error(`Failed to run ffprobe on "${filePath}": ${res.error.message}`)
  }
  if (res.status !== 0) {
    throw new Error(`ffprobe failed for "${filePath}": ${(res.stderr ?? "").trim()}`)
  }
  const parsed = JSON.parse(res.stdout) as {
    streams?: Array<Record<string, unknown>>
    format?: Record<string, unknown>
  }
  const stream = parsed.streams?.[0]
  if (!stream) {
    throw new Error(`No video stream found in "${filePath}"`)
  }
  const fps = parseFrameRate(stream.avg_frame_rate) || parseFrameRate(stream.r_frame_rate)
  const durationSec = Number(parsed.format?.duration ?? stream.duration ?? 0)
  const pixFmt = String(stream.pix_fmt ?? "")
  const tags = stream.tags as Record<string, unknown> | undefined
  const hasAlpha = pixFmt === "yuva420p" || pixFmt === "rgba" || String(tags?.alpha_mode ?? "") === "1"
  return {
    width: Number(stream.width ?? 0),
    height: Number(stream.height ?? 0),
    fps,
    durationSec: Number.isFinite(durationSec) ? Math.round(durationSec * 1000) / 1000 : 0,
    codec: String(stream.codec_name ?? ""),
    pixFmt,
    hasAlpha,
  }
}

function resolveDefaultMarkersDir(root: string, id: string, projectDir: string | null): string {
  if (projectDir) return projectDir
  return join(root, "public/3d", id)
}

function parseNumericCliFlag(
  val: string | boolean | undefined,
  flagName: string,
  allowZero: boolean
): number | undefined {
  if (val === undefined) return undefined
  if (typeof val === "boolean" || val.trim() === "") {
    throw new Error(`Invalid --${flagName} value "${String(val)}"`)
  }
  const num = Number(val)
  if (!Number.isFinite(num) || (allowZero ? num < 0 : num <= 0)) {
    throw new Error(
      `Invalid --${flagName} value "${val}" (expected ${allowZero ? "non-negative" : "positive"} number)`
    )
  }
  return num
}

function printUsage() {
  console.log(
    [
      "Usage:",
      "  bun run ingest:3d <id> --export-markers [--fps 60] [--out-dir <dir>] [--dry-run]",
      "  bun run ingest:3d <id> --input <file-or-seq-dir> --name <clip-name> [--beat <beatId> | --from <sec> --duration <sec>] [--aspect 16:9|9:16|1:1] [--fit cover|contain] [--fps 60] [--alpha] [--matte <path>] [--layer background|foreground] [--blend <mode>] [--dry-run] [--force]",
    ].join("\n")
  )
}

async function main() {
  const { flags, positional } = parseArgs(process.argv.slice(2), BOOLEAN_FLAGS)
  if (flags.help || flags.h) {
    printUsage()
    process.exit(0)
  }

  const id = positional[0]
  if (!id) {
    printUsage()
    process.exit(1)
  }
  validatePathSlug(id, "video id")

  const root = join(import.meta.dir, "..")
  loadSocialEnv(root)
  const projectDir = resolveProjectDir(root, id)
  const dryRun = Boolean(flags["dry-run"])
  const fps = flags.fps !== undefined ? Number(flags.fps) : FPS
  if (!Number.isFinite(fps) || fps < 1) {
    throw new Error(`Invalid --fps value "${String(flags.fps)}"`)
  }

  const timing = loadVideoTimingTable(root, id, projectDir)

  if (flags["export-markers"]) {
    if (!timing) {
      throw new Error(`No timing.js found for "${id}" — cannot export beat markers.`)
    }
    const manifest = buildBeatMarkers(id, timing, fps)
    const edl = formatMarkersAsEdl(`${id.toUpperCase()} BEATS`, manifest.markers)
    const outDir =
      typeof flags["out-dir"] === "string"
        ? resolve(flags["out-dir"])
        : resolveDefaultMarkersDir(root, id, projectDir)

    const jsonPath = join(outDir, "3d-markers.json")
    const edlPath = join(outDir, "3d-markers.edl")

    console.log(
      `[ingest:3d] ${id}: ${manifest.markers.length} beat marker(s), ${manifest.durationSec}s (${manifest.totalFrames} frames @ ${manifest.fps}fps)`
    )
    for (const m of manifest.markers) {
      console.log(
        `  #${m.index} ${m.id.padEnd(14)} ${m.tcIn} -> ${m.tcOut} (frames ${m.startFrame}..${m.endFrame}, ${m.durationSec}s) "${m.label}"`
      )
    }
    if (dryRun) {
      console.log(`[dry-run] Would write ${jsonPath} and ${edlPath}`)
      return
    }
    mkdirSync(outDir, { recursive: true })
    writeFileSync(jsonPath, `${JSON.stringify(manifest, null, 2)}\n`)
    writeFileSync(edlPath, edl)
    console.log(`[ingest:3d] Wrote ${jsonPath}`)
    console.log(`[ingest:3d] Wrote ${edlPath}`)
    return
  }

  const rawInput = typeof flags.input === "string" ? flags.input.trim() : ""
  const rawName = typeof flags.name === "string" ? flags.name.trim() : ""
  if (!rawInput || !rawName) {
    printUsage()
    throw new Error("Both --input <file-or-seq-dir> and --name <clip-name> are required (or use --export-markers).")
  }

  const clipName = sanitizeClipName(rawName)
  const inputPath = resolve(rawInput)
  if (!existsSync(inputPath)) {
    throw new Error(`Input path does not exist: ${inputPath}`)
  }

  const sequence = statSync(inputPath).isDirectory() ? detectImageSequence(inputPath) : null
  if (statSync(inputPath).isDirectory() && !sequence) {
    throw new Error(`No numbered image sequence (.png/.exr/.tga/.jpg) found in directory: ${inputPath}`)
  }

  const rawMatte = typeof flags.matte === "string" ? flags.matte.trim() : ""
  const mattePath = rawMatte ? resolve(rawMatte) : undefined
  if (mattePath && !existsSync(mattePath)) {
    throw new Error(`Matte path does not exist: ${mattePath}`)
  }
  const matteSequence = mattePath && statSync(mattePath).isDirectory() ? detectImageSequence(mattePath) : null
  if (mattePath && statSync(mattePath).isDirectory() && !matteSequence) {
    throw new Error(`No numbered matte sequence found in directory: ${mattePath}`)
  }

  const fitRaw = typeof flags.fit === "string" ? flags.fit.trim() : "cover"
  if (!VALID_FITS.has(fitRaw as "cover" | "contain")) {
    throw new Error(`Invalid --fit "${fitRaw}" (expected cover or contain)`)
  }
  const fit = fitRaw as "cover" | "contain"

  const layer = typeof flags.layer === "string" ? (flags.layer.trim() as ClipLayer) : undefined
  if (layer && !VALID_LAYERS.has(layer)) {
    throw new Error(`Invalid --layer "${layer}" (expected background or foreground)`)
  }

  const blendMode = typeof flags.blend === "string" ? (flags.blend.trim() as ClipBlendMode) : undefined
  if (blendMode && !VALID_BLEND_MODES.has(blendMode)) {
    throw new Error(`Invalid --blend "${blendMode}" (expected normal, screen, multiply, lighten, overlay)`)
  }

  const useAlpha = Boolean(flags.alpha || mattePath)
  const ext = useAlpha ? "webm" : "mp4"
  const { width, height, aspect } = resolveTargetDimensions(
    id,
    typeof flags.aspect === "string" ? flags.aspect : undefined
  )

  let from = parseNumericCliFlag(flags.from, "from", true)
  let duration = parseNumericCliFlag(flags.duration, "duration", false)
  if (typeof flags.beat === "string" && flags.beat.trim()) {
    const beatId = flags.beat.trim()
    if (!timing) {
      throw new Error(`--beat "${beatId}" specified, but no timing.js was found for "${id}"`)
    }
    const entry = timing.B[beatId]
    if (!entry) {
      throw new Error(
        `Unknown beat "${beatId}" in ${timing.sourcePath} (available: ${timing.beats.map((b) => b.id).join(", ")})`
      )
    }
    if (from === undefined) from = entry.start
    if (duration === undefined) duration = entry.len
  }

  const relPath = `3d/${id}/${clipName}.${ext}`
  const publicOutDir = join(root, "public/3d", id)
  const publicTarget = join(publicOutDir, `${clipName}.${ext}`)
  const projectOutDir = projectDir ? join(projectDir, "3d", id) : null
  const projectTarget = projectOutDir ? join(projectOutDir, `${clipName}.${ext}`) : null
  const renderTarget = projectTarget ?? publicTarget

  if (existsSync(renderTarget) && !flags.force && !dryRun) {
    throw new Error(`Output already exists: ${renderTarget} (pass --force to overwrite)`)
  }

  const inFps = parseNumericCliFlag(flags["in-fps"], "in-fps", false)
  const ffArgs = buildFfmpegIngestArgs({
    inputPath,
    outPath: renderTarget,
    width,
    height,
    fps,
    fit,
    alpha: Boolean(flags.alpha),
    mattePath,
    sequence,
    matteSequence,
    inFps,
  })

  if (dryRun) {
    console.log(
      `[dry-run] ingest ${sequence ? sequence.pattern : inputPath} -> public/${relPath} (${width}x${height} ${aspect}, ${fps}fps, fit=${fit}${useAlpha ? ", alpha=yuva420p" : ", Rec.709"})`
    )
    console.log(`  ffmpeg ${ffArgs.join(" ")}`)
    return
  }

  mkdirSync(dirname(renderTarget), { recursive: true })
  mkdirSync(publicOutDir, { recursive: true })

  console.log(`[ingest:3d] Normalizing -> ${renderTarget} (${width}x${height}, ${fps}fps, ${ext.toUpperCase()})`)
  const ffRes = spawnSync("ffmpeg", ffArgs, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 })
  if (ffRes.error) {
    throw new Error(`Failed to run ffmpeg: ${ffRes.error.message}`)
  }
  if (ffRes.status !== 0) {
    throw new Error(`ffmpeg failed (exit ${ffRes.status}):\n${(ffRes.stderr ?? "").trim()}`)
  }

  if (projectTarget && projectTarget !== publicTarget) {
    copyFileSync(projectTarget, publicTarget)
  }

  const probed = probeVideoMedia(publicTarget)
  const effectiveDuration = duration ?? (probed.durationSec || 4)
  console.log(
    `[ingest:3d] Verified: ${probed.width}x${probed.height}, ${probed.fps}fps, ${probed.durationSec}s, codec=${probed.codec}, pix_fmt=${probed.pixFmt}`
  )

  const extra: string[] = []
  if (fit !== "cover") extra.push(`fit: '${fit}'`)
  if (layer) extra.push(`layer: '${layer}'`)
  if (blendMode) extra.push(`blendMode: '${blendMode}'`)
  const extraStr = extra.length ? `, ${extra.join(", ")}` : ""
  console.log("\nClip ready for window.VIDEOS:")
  console.log(
    `  { src: '${relPath}', from: ${from ?? 0}, duration: ${effectiveDuration}${extraStr} }`
  )
}

if (import.meta.main) {
  main().catch((err) => {
    console.error(`[ingest:3d] ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  })
}
