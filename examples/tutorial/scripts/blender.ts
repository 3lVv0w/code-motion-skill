// bun run blender <id>: renders declarative Blender 3D scenes (scenes.json) into
// public/3d/<id>/<name>.<ext> (and projects/<id>/3d/<id>/ for local projects)
// with content-hash caching, timing.js beat sync, and headless Python bridge execution.
//
// Reads src/videos/<id>/scenes.json or projects/<id>/scenes.json (plus -vertical / -square overrides).
// Flags: --only <name>, --force, --dry-run, --engine eevee|cycles, --samples <n>, --bin <path>, --check, --help
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { ASPECT_PRESETS, FPS, HEIGHT, parseAspectRatio, SQUARE_SIZE, WIDTH } from "../src/config"
import type { ClipBlendMode, ClipLayer } from "../src/lib/clips"
import { validatePathSlug } from "./narration"
import { resolveProjectDir, resolveProjectsRootFromTutorial, stripAspectSuffix } from "./project-paths"
import { loadSocialEnv, parseArgs } from "./social-utils"
import { loadVideoTimingTable, type LoadedTimingTable } from "./timing-loader"

export type BlenderFormat = "mp4" | "webm" | "png"
export type BlenderEngine = "eevee" | "cycles"
export type BlenderSceneSpec = Record<string, unknown>

export interface BlenderClipSpec {
  name: string
  format?: BlenderFormat
  beat?: string
  at?: number
  from?: number
  duration?: number
  startFrom?: number
  opacity?: number
  fit?: "cover" | "contain" | "fill"
  fadeIn?: number
  fadeOut?: number
  layer?: ClipLayer
  blendMode?: ClipBlendMode
  scene: BlenderSceneSpec
}

export interface BlenderManifest {
  defaults?: BlenderSceneSpec
  clips: BlenderClipSpec[]
}

export interface BlenderCacheEntry {
  hash: string
  format: BlenderFormat
  output: string
  engine: BlenderEngine
  updatedAt: string
}

export type BlenderCache = Record<string, BlenderCacheEntry>

const VALID_FORMATS = new Set<BlenderFormat>(["mp4", "webm", "png"])
const VALID_ENGINES = new Set<BlenderEngine>(["eevee", "cycles"])
const VALID_LAYERS = new Set<ClipLayer>(["background", "foreground"])
const VALID_BLEND_MODES = new Set<ClipBlendMode>(["normal", "screen", "multiply", "lighten", "overlay"])
const CLIP_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/
const BOOLEAN_FLAGS = new Set(["force", "dry-run", "check", "help", "h"])

function isWithinDir(candidate: string, base: string): boolean {
  const rel = relative(base, candidate)
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
}

export function sanitizeClipName(name: string): string {
  const trimmed = name.trim()
  if (!trimmed || !CLIP_NAME_RE.test(trimmed)) {
    throw new Error(
      `Invalid blender clip name "${name}": must start with alphanumeric and contain only letters, digits, "-" or "_"`
    )
  }
  return trimmed
}

export function parseBlenderManifest(raw: unknown): { defaults: BlenderSceneSpec; clips: BlenderClipSpec[] } {
  let defaults: BlenderSceneSpec = {}
  let rawClips: unknown

  if (Array.isArray(raw)) {
    rawClips = raw
  } else if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>
    if (obj.defaults !== undefined) {
      if (!obj.defaults || typeof obj.defaults !== "object" || Array.isArray(obj.defaults)) {
        throw new Error("scenes.json: 'defaults' must be an object")
      }
      defaults = obj.defaults as BlenderSceneSpec
    }
    rawClips = obj.clips
  }

  if (!Array.isArray(rawClips) || rawClips.length === 0) {
    throw new Error("scenes.json must contain a non-empty 'clips' array (or be a non-empty array of clip specs)")
  }

  const seen = new Set<string>()
  const clips: BlenderClipSpec[] = rawClips.map((entry, idx) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(`scenes.json clip[${idx}] must be an object`)
    }
    const rec = entry as Record<string, unknown>
    if (typeof rec.name !== "string") {
      throw new Error(`scenes.json clip[${idx}] is missing a string 'name'`)
    }
    const name = sanitizeClipName(rec.name)
    if (seen.has(name)) {
      throw new Error(`scenes.json contains duplicate clip name "${name}"`)
    }
    seen.add(name)

    const format = (rec.format ?? "mp4") as BlenderFormat
    if (!VALID_FORMATS.has(format)) {
      throw new Error(
        `scenes.json clip "${name}" has unsupported format "${String(rec.format)}" (expected mp4, webm, png)`
      )
    }
    if (!rec.scene || typeof rec.scene !== "object" || Array.isArray(rec.scene)) {
      throw new Error(`scenes.json clip "${name}" is missing a 'scene' object`)
    }
    for (const numField of ["at", "from", "duration"] as const) {
      const val = rec[numField]
      if (val !== undefined && (typeof val !== "number" || Number.isNaN(val) || val < 0)) {
        throw new Error(`scenes.json clip "${name}" has invalid '${numField}' value`)
      }
    }
    if (rec.beat !== undefined && (typeof rec.beat !== "string" || !rec.beat.trim())) {
      throw new Error(`scenes.json clip "${name}" has invalid 'beat' string`)
    }
    if (rec.layer !== undefined && !VALID_LAYERS.has(rec.layer as ClipLayer)) {
      throw new Error(`scenes.json clip "${name}" has unsupported layer "${String(rec.layer)}"`)
    }
    if (rec.blendMode !== undefined && !VALID_BLEND_MODES.has(rec.blendMode as ClipBlendMode)) {
      throw new Error(`scenes.json clip "${name}" has unsupported blendMode "${String(rec.blendMode)}"`)
    }

    return {
      ...(rec as unknown as BlenderClipSpec),
      name,
      format,
      scene: rec.scene as BlenderSceneSpec,
    }
  })

  return { defaults, clips }
}

export function resolveScenesSpecPath(root: string, id: string, projectDir: string | null): string | null {
  const isVertical = /-vertical$/i.test(id)
  const isSquare = /-square$/i.test(id)
  const variantFilename = isVertical ? "scenes-vertical.json" : isSquare ? "scenes-square.json" : null
  const baseId = stripAspectSuffix(id)
  const candidates: string[] = [join(root, `src/videos/${id}/scenes.json`)]
  if (variantFilename) {
    candidates.push(join(root, `src/videos/${baseId}/${variantFilename}`))
  }
  if (projectDir) {
    if (variantFilename) {
      candidates.push(join(projectDir, variantFilename))
    }
    candidates.push(join(projectDir, "scenes.json"))
  } else {
    const projectsRoot = resolveProjectsRootFromTutorial(root)
    if (variantFilename) {
      candidates.push(join(projectsRoot, baseId, variantFilename))
    }
    candidates.push(join(projectsRoot, baseId, "scenes.json"))
  }
  if (variantFilename) {
    candidates.push(join(root, `src/videos/${baseId}/scenes.json`))
  }

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

export function resolveSafeSceneFile(baseDir: string, rawPath: string, label: string): string {
  const trimmed = rawPath.trim()
  if (!trimmed) {
    throw new Error(`Empty ${label} path in scenes.json`)
  }
  if (isAbsolute(trimmed)) {
    throw new Error(`${label} path "${rawPath}" must be relative to the project/video directory`)
  }
  const absBase = resolve(baseDir)
  const candidate = resolve(absBase, trimmed)
  if (!isWithinDir(candidate, absBase)) {
    throw new Error(`${label} path "${rawPath}" escapes project directory`)
  }
  if (existsSync(candidate)) {
    const realBase = realpathSync(absBase)
    const realCandidate = realpathSync(candidate)
    if (!isWithinDir(realCandidate, realBase)) {
      throw new Error(`${label} symlink "${rawPath}" escapes project directory`)
    }
    return realCandidate
  }
  return candidate
}

function mergeNestedRecord(
  base: Record<string, unknown>,
  key: string,
  defaults: BlenderSceneSpec,
  clipScene: BlenderSceneSpec
) {
  const defSub =
    defaults[key] && typeof defaults[key] === "object" && !Array.isArray(defaults[key])
      ? (defaults[key] as Record<string, unknown>)
      : undefined
  const clipSub =
    clipScene[key] && typeof clipScene[key] === "object" && !Array.isArray(clipScene[key])
      ? (clipScene[key] as Record<string, unknown>)
      : undefined
  if (defSub || clipSub) {
    base[key] = {
      ...(defSub ?? {}),
      ...(clipSub ?? {}),
    }
  }
}

export function resolveBlenderScene(
  clip: BlenderClipSpec,
  defaults: BlenderSceneSpec,
  id: string,
  opts?: {
    timing?: LoadedTimingTable | null
    engineOverride?: BlenderEngine
    samplesOverride?: number
  }
): { scene: BlenderSceneSpec; from?: number; duration: number } {
  const isVertical = /-vertical$/i.test(id)
  const isSquare = /-square$/i.test(id)
  const merged: BlenderSceneSpec = {
    ...defaults,
    ...clip.scene,
  }
  mergeNestedRecord(merged, "camera", defaults, clip.scene)
  mergeNestedRecord(merged, "params", defaults, clip.scene)

  let from = clip.from
  let beatDuration: number | undefined
  if (clip.beat) {
    const beatName = clip.beat.trim()
    if (!opts?.timing) {
      throw new Error(
        `Clip "${clip.name}" references beat "${beatName}", but no timing.js was found for "${id}"`
      )
    }
    const entry = opts.timing.B[beatName]
    if (!entry) {
      const available = opts.timing.beats.map((b) => b.id).join(", ")
      throw new Error(`Clip "${clip.name}" references unknown beat "${beatName}" (available: ${available})`)
    }
    if (from === undefined) from = entry.start
    beatDuration = entry.len
  }

  const duration =
    typeof clip.duration === "number" && clip.duration > 0
      ? clip.duration
      : typeof merged.duration === "number" && merged.duration > 0
        ? merged.duration
        : beatDuration ?? 4
  merged.duration = duration

  if (merged.fps === undefined) {
    merged.fps = FPS
  }

  const engine = (opts?.engineOverride ?? merged.engine ?? "eevee") as BlenderEngine
  if (!VALID_ENGINES.has(engine)) {
    throw new Error(`Clip "${clip.name}" has unsupported engine "${String(engine)}" (expected eevee or cycles)`)
  }
  merged.engine = engine

  if (opts?.samplesOverride !== undefined) {
    merged.samples = opts.samplesOverride
  } else if (merged.samples === undefined) {
    merged.samples = engine === "cycles" ? 64 : 32
  }

  if (merged.seed === undefined) {
    merged.seed = 42
  }
  const format = clip.format ?? "mp4"
  if (merged.transparent === undefined) {
    merged.transparent = format === "webm"
  }
  if (format === "mp4" && Boolean(merged.transparent)) {
    throw new Error(
      `Clip "${clip.name}" requests transparent=true with format "mp4"; use format "webm" or "png" for alpha transparency`
    )
  }

  const hasExplicitSize = merged.width !== undefined || merged.height !== undefined
  const hasExplicitAspect = merged.aspect !== undefined
  if (!hasExplicitSize && !hasExplicitAspect) {
    merged.width = isVertical ? 1080 : isSquare ? SQUARE_SIZE : WIDTH
    merged.height = isVertical ? 1920 : isSquare ? SQUARE_SIZE : HEIGHT
  } else if (
    (isVertical || isSquare) &&
    !hasExplicitSize &&
    defaults.width === undefined &&
    clip.scene.aspect === undefined
  ) {
    merged.aspect = isVertical ? "9:16" : "1:1"
  }

  if (merged.width === undefined || merged.height === undefined) {
    const parsedAspect = parseAspectRatio(typeof merged.aspect === "string" ? merged.aspect : undefined) ?? "16:9"
    const preset = ASPECT_PRESETS[parsedAspect]
    if (merged.width === undefined) merged.width = preset.width
    if (merged.height === undefined) merged.height = preset.height
  }

  return { scene: merged, from, duration }
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map((v) => stableStringify(v)).join(",")}]`
  const keys = Object.keys(value as Record<string, unknown>).sort()
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`).join(",")}}`
}

export function hashFileSha256(filePath: string): string {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex").slice(0, 16)
}

export function hashBlenderRequest(
  scene: BlenderSceneSpec,
  format: BlenderFormat,
  opts?: { at?: number; fileHashes?: Record<string, string> }
): string {
  return createHash("sha256")
    .update(
      stableStringify({
        format,
        at: opts?.at ?? null,
        scene,
        fileHashes: opts?.fileHashes ?? {},
      })
    )
    .digest("hex")
    .slice(0, 16)
}

export function resolveBlenderBinary(
  explicitBin?: string,
  env: NodeJS.ProcessEnv = process.env,
  existsFn: (p: string) => boolean = existsSync,
  whichFn?: (name: string) => string | null
): { bin: string | null; searched: string[]; source?: string } {
  const searched: string[] = []
  const candidates: Array<{ path: string; source: string }> = []

  const addCandidate = (raw: string | undefined, source: string) => {
    const trimmed = raw?.trim()
    if (!trimmed) return
    candidates.push({ path: trimmed, source })
  }

  addCandidate(explicitBin, "--bin")
  addCandidate(env.BLENDER_BIN, "BLENDER_BIN")

  const defaultWhich = (name: string): string | null => {
    const finder = process.platform === "win32" ? "where" : "which"
    const res = spawnSync(finder, [name], { encoding: "utf8" })
    if (res.status === 0 && res.stdout) {
      const first = res.stdout.trim().split(/\r?\n/)[0]?.trim()
      return first || null
    }
    return null
  }
  const pathHit = (whichFn ?? defaultWhich)("blender")
  if (pathHit) {
    candidates.push({ path: pathHit, source: "PATH" })
  } else {
    searched.push("PATH:blender")
  }

  const platformDefaults =
    process.platform === "darwin"
      ? [
          "/Applications/Blender.app/Contents/MacOS/Blender",
          "/Applications/Blender/Blender.app/Contents/MacOS/Blender",
          "/opt/homebrew/bin/blender",
        ]
      : process.platform === "win32"
        ? [
            "C:\\Program Files\\Blender Foundation\\Blender 4.3\\blender.exe",
            "C:\\Program Files\\Blender Foundation\\Blender 4.2\\blender.exe",
            "C:\\Program Files\\Blender Foundation\\Blender 4.1\\blender.exe",
            "C:\\Program Files\\Blender Foundation\\Blender 4.0\\blender.exe",
          ]
        : ["/usr/bin/blender", "/usr/local/bin/blender", "/snap/bin/blender"]

  for (const p of platformDefaults) {
    candidates.push({ path: p, source: "standard-install" })
  }

  for (const c of candidates) {
    if (!searched.includes(c.path)) searched.push(c.path)
    if (c.path.includes("/") || c.path.includes("\\")) {
      if (existsFn(c.path)) {
        return { bin: c.path, searched, source: c.source }
      }
    } else {
      const hit = (whichFn ?? defaultWhich)(c.path)
      if (hit) {
        return { bin: hit, searched, source: c.source }
      }
    }
  }

  return { bin: null, searched }
}

export function buildBlenderCommand(opts: {
  bin: string
  bridgeScript: string
  specPath: string
  outDir: string
  blendFile?: string
  frame?: number
}): { cmd: string; args: string[] } {
  const args: string[] = ["--background"]
  if (opts.blendFile) {
    args.push(opts.blendFile)
  } else {
    args.push("--factory-startup")
  }
  args.push(
    "--python-exit-code",
    "1",
    "--python",
    opts.bridgeScript,
    "--",
    "--spec",
    opts.specPath,
    "--out-dir",
    opts.outDir
  )
  if (opts.frame !== undefined) {
    args.push("--frame", String(opts.frame))
  }
  return { cmd: opts.bin, args }
}

export function buildBlenderEncodeArgs(opts: {
  framesDir: string
  outPath: string
  fps: number
  format: "mp4" | "webm"
  transparent?: boolean
}): string[] {
  if (opts.format === "mp4" && opts.transparent) {
    throw new Error(
      `Cannot encode transparent alpha video into MP4 (${opts.outPath}); use format "webm" or "png"`
    )
  }
  const inputPattern = join(opts.framesDir, "frame_%06d.png")
  const base = ["-y", "-framerate", String(opts.fps), "-i", inputPattern]
  if (opts.format === "webm") {
    const withAlpha = opts.transparent !== false
    return [
      ...base,
      "-c:v",
      "libvpx-vp9",
      "-pix_fmt",
      withAlpha ? "yuva420p" : "yuv420p",
      ...(withAlpha ? ["-auto-alt-ref", "0"] : []),
      "-crf",
      "24",
      "-b:v",
      "0",
      "-an",
      opts.outPath,
    ]
  }
  return [
    ...base,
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
    opts.outPath,
  ]
}

function readCache(cachePath: string): BlenderCache {
  if (!existsSync(cachePath)) return {}
  try {
    const parsed = JSON.parse(readFileSync(cachePath, "utf8"))
    return parsed && typeof parsed === "object" ? (parsed as BlenderCache) : {}
  } catch {
    return {}
  }
}

function runCheck(explicitBin?: string) {
  const resolved = resolveBlenderBinary(explicitBin)
  const ffmpegRes = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" })
  const ffmpegOk = ffmpegRes.status === 0
  const ffmpegVersion = ffmpegOk ? ffmpegRes.stdout.split(/\r?\n/)[0]?.trim() : "missing"

  if (!resolved.bin) {
    console.log("[blender] Status: Blender binary NOT found")
    console.log(`  Searched: ${resolved.searched.join(", ")}`)
    console.log("  Install on macOS: brew install --cask blender")
    console.log("  Or set BLENDER_BIN=/path/to/blender (or pass --bin <path>)")
    console.log(`[blender] ffmpeg: ${ffmpegOk ? ffmpegVersion : "NOT found"}`)
    process.exit(1)
  }

  const verRes = spawnSync(resolved.bin, ["--version"], { encoding: "utf8" })
  const blenderVer = verRes.status === 0 ? verRes.stdout.split(/\r?\n/)[0]?.trim() : `exit ${verRes.status}`
  console.log(`[blender] Binary: ${resolved.bin} (${resolved.source ?? "detected"})`)
  console.log(`[blender] Version: ${blenderVer}`)
  console.log(`[blender] ffmpeg: ${ffmpegOk ? ffmpegVersion : "NOT found"}`)
  process.exit(verRes.status === 0 && ffmpegOk ? 0 : 1)
}

async function main() {
  const { flags, positional } = parseArgs(process.argv.slice(2), BOOLEAN_FLAGS)
  const explicitBin = typeof flags.bin === "string" ? flags.bin : undefined

  if (flags.help || flags.h) {
    console.log(
      "Usage: bun run blender <id> [--only <clip-name>] [--force] [--dry-run] [--engine eevee|cycles] [--samples <n>] [--bin <blender-bin>] [--check]"
    )
    process.exit(0)
  }

  if (flags.check) {
    runCheck(explicitBin)
  }

  const id = positional[0]
  if (!id) {
    console.log(
      "Usage: bun run blender <id> [--only <clip-name>] [--force] [--dry-run] [--engine eevee|cycles] [--samples <n>] [--bin <blender-bin>] [--check]"
    )
    process.exit(1)
  }
  validatePathSlug(id, "video id")

  const root = join(import.meta.dir, "..")
  loadSocialEnv(root)

  const projectDir = resolveProjectDir(root, id)
  const specPath = resolveScenesSpecPath(root, id, projectDir)
  if (!specPath) {
    throw new Error(
      `No scenes.json found for "${id}". Checked src/videos/${id}/scenes.json and projects/${stripAspectSuffix(id)}/scenes.json`
    )
  }

  const rawSpec = JSON.parse(readFileSync(specPath, "utf8"))
  const { defaults, clips } = parseBlenderManifest(rawSpec)
  const only = typeof flags.only === "string" ? flags.only.trim() : undefined
  const force = Boolean(flags.force)
  const dryRun = Boolean(flags["dry-run"])

  const engineOverride =
    typeof flags.engine === "string" ? (flags.engine.trim().toLowerCase() as BlenderEngine) : undefined
  if (engineOverride && !VALID_ENGINES.has(engineOverride)) {
    throw new Error(`Unsupported --engine "${engineOverride}" (expected eevee or cycles)`)
  }
  const samplesOverride =
    typeof flags.samples === "string" ? Number(flags.samples) : undefined
  if (samplesOverride !== undefined && (!Number.isFinite(samplesOverride) || samplesOverride < 1)) {
    throw new Error(`Invalid --samples "${String(flags.samples)}"`)
  }

  const selected = only ? clips.filter((c) => c.name === only) : clips
  if (only && selected.length === 0) {
    throw new Error(`Clip "${only}" not found in ${specPath} (available: ${clips.map((c) => c.name).join(", ")})`)
  }

  const timing = loadVideoTimingTable(root, id, projectDir)
  const baseAssetDir = dirname(specPath)
  const publicOutDir = join(root, "public/3d", id)
  const projectOutDir = projectDir ? join(projectDir, "3d", id) : null
  const cachePath = join(projectOutDir ?? publicOutDir, ".blender-cache.json")
  const bridgeScript = join(root, "scripts/blender_bridge.py")
  const bridgeHash = existsSync(bridgeScript) ? hashFileSha256(bridgeScript) : null

  if (!dryRun) {
    mkdirSync(publicOutDir, { recursive: true })
    if (projectOutDir) mkdirSync(projectOutDir, { recursive: true })
  }

  const cache = readCache(cachePath)
  let blenderBin: string | null = null
  const renderedPaths: Array<{
    name: string
    relPath: string
    format: BlenderFormat
    from?: number
    duration: number
    layer?: ClipLayer
    blendMode?: ClipBlendMode
  }> = []

  console.log(`[blender] ${id}: ${selected.length} clip(s) from ${specPath}${timing ? ` (timing: ${timing.sourcePath})` : ""}`)

  for (const clip of selected) {
    const format = clip.format ?? "mp4"
    const { scene, from, duration } = resolveBlenderScene(clip, defaults, id, {
      timing,
      engineOverride,
      samplesOverride,
    })

    const fileHashes: Record<string, string> = {}
    if (bridgeHash) {
      fileHashes.__bridge = bridgeHash
    }
    let resolvedBlendFile: string | undefined
    const resolvedScene: BlenderSceneSpec = { ...scene }

    for (const refKey of ["blendFile", "script", "asset"] as const) {
      const rawVal = scene[refKey]
      if (typeof rawVal === "string" && rawVal.trim()) {
        const safePath = resolveSafeSceneFile(baseAssetDir, rawVal, refKey)
        if (existsSync(safePath)) {
          fileHashes[refKey] = hashFileSha256(safePath)
        } else if (!dryRun) {
          throw new Error(`Missing ${refKey} referenced by clip "${clip.name}": ${safePath}`)
        }
        resolvedScene[refKey] = safePath
        if (refKey === "blendFile") resolvedBlendFile = safePath
      }
    }

    const hash = hashBlenderRequest(resolvedScene, format, { at: clip.at, fileHashes })
    const filename = `${clip.name}.${format}`
    const relPath = `3d/${id}/${filename}`
    const publicTarget = join(publicOutDir, filename)
    const projectTarget = projectOutDir ? join(projectOutDir, filename) : null
    const renderTarget = projectTarget ?? publicTarget

    const cached = cache[clip.name]
    const isFresh = !force && cached?.hash === hash && existsSync(renderTarget)

    renderedPaths.push({
      name: clip.name,
      relPath,
      format,
      from,
      duration,
      layer: clip.layer,
      blendMode: clip.blendMode,
    })

    if (dryRun) {
      const dims = `${String(scene.width)}x${String(scene.height)}`
      const beatInfo = clip.beat ? `, beat=${clip.beat}` : ""
      console.log(
        `  [dry-run] ${clip.name} -> public/${relPath} (${dims}, fps=${String(scene.fps)}, engine=${String(scene.engine)}, samples=${String(scene.samples)}, duration=${duration}s${beatInfo}) ${isFresh ? "[cached]" : "[render]"}`
      )
      continue
    }

    if (isFresh) {
      if (projectTarget && projectTarget !== publicTarget) {
        copyFileSync(projectTarget, publicTarget)
      }
      console.log(`  [cached] ${clip.name} -> public/${relPath}`)
      continue
    }

    if (!blenderBin) {
      const resolved = resolveBlenderBinary(explicitBin)
      if (!resolved.bin) {
        throw new Error(
          `Blender binary not found (searched: ${resolved.searched.join(", ")}). Install Blender (e.g. 'brew install --cask blender') or pass --bin / set BLENDER_BIN.`
        )
      }
      blenderBin = resolved.bin
    }

    const workDir = mkdtempSync(join(tmpdir(), "code-motion-blender-"))
    try {
      const framesDir = join(workDir, "frames")
      mkdirSync(framesDir, { recursive: true })
      const clipSpecFile = join(workDir, "spec.json")
      writeFileSync(clipSpecFile, JSON.stringify(resolvedScene, null, 2))

      const fps = Number(resolvedScene.fps ?? FPS)
      const frame =
        format === "png"
          ? Math.max(1, Math.min(Math.max(1, Math.round(duration * fps)), Math.round((clip.at ?? 0) * fps) + 1))
          : undefined

      const { cmd, args } = buildBlenderCommand({
        bin: blenderBin,
        bridgeScript,
        specPath: clipSpecFile,
        outDir: framesDir,
        blendFile: resolvedBlendFile,
        frame,
      })

      console.log(`  [render] ${clip.name} (${String(resolvedScene.engine)}, ${String(resolvedScene.width)}x${String(resolvedScene.height)} @ ${fps}fps) -> ${renderTarget}`)
      const blenderRes = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 })
      if (blenderRes.error) {
        throw new Error(`Failed to launch "${cmd}" for clip "${clip.name}": ${blenderRes.error.message}`)
      }
      if (blenderRes.status !== 0) {
        const errOut = [blenderRes.stderr, blenderRes.stdout].filter(Boolean).join("\n").trim()
        throw new Error(`Blender failed for clip "${clip.name}" (exit ${blenderRes.status}):\n${errOut}`)
      }

      if (format === "png") {
        const frameNum = String(frame ?? 1).padStart(6, "0")
        const stillSrc = join(framesDir, `frame_${frameNum}.png`)
        if (!existsSync(stillSrc)) {
          throw new Error(`Expected Blender still frame not found: ${stillSrc}`)
        }
        copyFileSync(stillSrc, renderTarget)
      } else {
        const ffArgs = buildBlenderEncodeArgs({
          framesDir,
          outPath: renderTarget,
          fps,
          format,
          transparent: Boolean(resolvedScene.transparent),
        })
        const ffRes = spawnSync("ffmpeg", ffArgs, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 })
        if (ffRes.error) {
          throw new Error(`Failed to run ffmpeg for clip "${clip.name}": ${ffRes.error.message}`)
        }
        if (ffRes.status !== 0) {
          const errOut = [ffRes.stderr, ffRes.stdout].filter(Boolean).join("\n").trim()
          throw new Error(`ffmpeg encode failed for clip "${clip.name}" (exit ${ffRes.status}):\n${errOut}`)
        }
      }

      if (projectTarget && projectTarget !== publicTarget) {
        copyFileSync(projectTarget, publicTarget)
      }

      cache[clip.name] = {
        hash,
        format,
        output: relPath,
        engine: resolvedScene.engine as BlenderEngine,
        updatedAt: new Date().toISOString(),
      }
      writeFileSync(cachePath, `${JSON.stringify(cache, null, 2)}\n`)
    } finally {
      rmSync(workDir, { recursive: true, force: true })
    }
  }

  console.log("\nAssets ready for window.VIDEOS:")
  for (const item of renderedPaths) {
    if (item.format === "png") {
      console.log(`  [images] "${item.relPath}"`)
    } else {
      const extra: string[] = []
      if (item.layer) extra.push(`layer: '${item.layer}'`)
      if (item.blendMode) extra.push(`blendMode: '${item.blendMode}'`)
      const extraStr = extra.length ? `, ${extra.join(", ")}` : ""
      console.log(
        `  [clips] { src: '${item.relPath}', from: ${item.from ?? 0}, duration: ${item.duration}${extraStr} }`
      )
    }
  }
}

if (import.meta.main) {
  main().catch((err) => {
    console.error(`[blender] ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  })
}
