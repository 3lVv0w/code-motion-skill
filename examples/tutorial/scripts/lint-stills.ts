// bun run lint-stills <id> [t1 t2 ...] [--tv] [--4k | --1080p] [--no-captions] [--aspect 16:9|9:16|1:1 | --square] [--hook <id>] [--lang <code>]
// Renders a still per check time (default: half a second into every beat, and the last frame), records
// where every piece of canvas text landed, and reports:
//   error    text running off the canvas
//   warning  text outside the safe area that platform UI covers (src/lib/layout.js ZONES)
//   warning  text under the caption overlay
// Writes <outDir>/lint-<id>[-<variant>]/ with the stills, a contact sheet and report.json. Exits 1 on errors.
import { execFileSync } from "node:child_process"
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { bundle } from "@remotion/bundler"
import { ensureBrowser, openBrowser, renderStill, selectComposition } from "@remotion/renderer"
import { hasNarration, loadSpec, root, validatePathSlug, variantMedia } from "./narration"
import { resolveProjectDir, syncProjectAssetsToPublic } from "./project-paths"
import { loadSocialEnv } from "./social-utils"
import { parseVariantArgs } from "./variant-args"

type Box = [number, number, number, number]
type Frame = { frame: number; texts: { text: string; box: Box; fontSize?: number }[]; captions: Box | null }
type Issue = { level: "error" | "warning"; rule: string; text: string; times: number[] }

loadSocialEnv(root)

const { flags, positional, variant, suffix, mediaSuffix, dimensions, tvMode, disableCaptions, aiPlatformProp, key } = parseVariantArgs(
  process.argv.slice(2)
)
const [id, ...given] = positional
const safeMode = flags["safe-mode"] === "ad" ? "ad" : "organic"
if (aiPlatformProp && !process.env.REMOTION_AI_PLATFORM) {
  process.env.REMOTION_AI_PLATFORM = aiPlatformProp
}
if (!id)
  throw new Error(
    "Usage: bun run lint-stills <id> [t1 t2 ...] [--tv] [--4k | --1080p] [--no-captions] [--aspect 16:9|9:16|1:1 | --square] [--safe-mode organic|ad] [--hook <id>] [--lang <code>]"
  )
validatePathSlug(id, "video id")

// Remotion echoes every browser console line to the terminal; the LINT records are for us, not the reader.
for (const method of ["log", "info", "debug"] as const) {
  const original = console[method].bind(console)
  console[method] = (...args: unknown[]) => {
    if (!args.some((a) => typeof a === "string" && a.includes("LINT {"))) original(...args)
  }
}

const projectDir = resolveProjectDir(root, id)
if (projectDir) {
  syncProjectAssetsToPublic(root, projectDir)
}
const outBase = projectDir ? join(projectDir, "out") : join(root, "out")
const name = suffix ? `${id}-${suffix}` : id
const dir = join(outBase, `lint-${name}`)
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })

const timeoutInMilliseconds = 10 * 60 * 1000
const serveUrl = await bundle({ entryPoint: join(root, "src/index.ts"), symlinkPublicDir: true })
const { captionsFile } = variantMedia(id, key, mediaSuffix, false) as { captionsFile?: string }
const inputProps = {
  id,
  withAudio: false,
  variant,
  lint: true,
  ...(disableCaptions ? { disableCaptions: true } : {}),
  ...(aiPlatformProp ? { aiPlatform: aiPlatformProp } : {}),
  ...(dimensions ?? {}),
  ...(captionsFile ? { captionsFile } : {}),
}

await ensureBrowser()
const puppeteerInstance = await openBrowser("chrome")

let errors = 0
try {
  const composition = await selectComposition({ serveUrl, id, inputProps, puppeteerInstance, timeoutInMilliseconds })
  const { width: W, height: H, fps, durationInFrames } = composition
  const last = (durationInFrames - 1) / fps

  let times = given.map(Number)
  if (!times.length) {
    const starts = hasNarration(id) ? loadSpec(id, key).beats.map((b) => b.start) : Array.from({ length: 8 }, (_, i) => (i * last) / 8)
    times = [...starts.map((s) => s + 0.5), last]
  }
  times = [...new Set(times.map((t) => Math.round(Math.min(last, Math.max(0, t)) * 100) / 100))].sort((a, b) => a - b)

  // Same zones as LAYOUT.viewport in src/lib/layout.js (organic or paid-ad safe mode).
  const vertical = H > W * 1.1
  const square = !vertical && W <= H * 1.1
  const Z =
    safeMode === "ad"
      ? vertical
        ? { top: 0.12, bottom: 0.3, left: 0.06, right: 0.15 }
        : square
          ? { top: 0.08, bottom: 0.16, left: 0.06, right: 0.06 }
          : { top: 0.07, bottom: 0.16, left: 0.06, right: 0.08 }
      : vertical
        ? { top: 0.1, bottom: 0.2, left: 0.06, right: 0.14 }
        : square
          ? { top: 0.07, bottom: 0.12, left: 0.06, right: 0.06 }
          : { top: 0.06, bottom: 0.1, left: 0.06, right: 0.06 }
  const safe: Box = [W * Z.left, H * Z.top, W * (1 - Z.right), H * (1 - Z.bottom)]

  const SLACK = 2
  const overlaps = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
  const issues = new Map<string, Issue>()
  const flag = (level: Issue["level"], rule: string, text: string, t: number) => {
    // Group text that differs only in digits (timers, counters) into one finding.
    const k = `${rule}\u0000${text.replace(/\d/g, "#")}`
    const issue = issues.get(k) ?? { level, rule, text, times: [] }
    issue.times.push(t)
    issues.set(k, issue)
  }

  const frames: (Frame & { t: number; png: string })[] = []
  for (const t of times) {
    let logged: Frame | null = null
    const png = join(dir, `${t.toFixed(2)}.png`)
    await renderStill({
      serveUrl,
      composition,
      frame: Math.round(t * fps),
      output: png,
      inputProps,
      puppeteerInstance,
      timeoutInMilliseconds,
      onBrowserLog: (log) => {
        if (log.text.startsWith("LINT ")) logged = JSON.parse(log.text.slice(5)) as Frame
      },
    })
    if (!logged) throw new Error(`No LINT record at ${t}s; is the composition rendering through VideoCanvas?`)
    const f = logged as Frame
    frames.push({ ...f, t, png })
    const minTvFontHeightPx = tvMode ? Math.round(H * 0.022) : 0
    for (const { text, box, fontSize } of f.texts) {
      const [x0, y0, x1, y1] = box
      if (x0 < -SLACK || y0 < -SLACK || x1 > W + SLACK || y1 > H + SLACK) flag("error", "runs off the canvas", text, t)
      else if (x0 < safe[0] - SLACK || y0 < safe[1] - SLACK || x1 > safe[2] + SLACK || y1 > safe[3] + SLACK)
        flag("warning", "outside the safe area", text, t)
      if (f.captions && overlaps(box, f.captions)) flag("warning", "under the captions", text, t)
      const measuredHeight = fontSize && fontSize > 0 ? fontSize : y1 - y0
      if (tvMode && measuredHeight > 0 && measuredHeight < minTvFontHeightPx && text.trim().length > 2) {
        flag("warning", `too small for 3m TV viewing (<${minTvFontHeightPx}px tall)`, text, t)
      }
    }
  }

  // Contact sheet: up to 6 stills per row, scaled down.
  const cols = Math.min(6, frames.length)
  const rows = Math.ceil(frames.length / cols)
  const sheet = join(dir, "sheet.png")
  const offset = (n: number, unit: string) => (n ? Array.from({ length: n }, () => unit).join("+") : "0")
  const tileWidth = vertical ? 270 : square ? 360 : 480
  const scaled = frames.map((_, i) => `[${i}]scale=${tileWidth}:-1[s${i}]`).join(";")
  const stack =
    frames.length === 1
      ? `${scaled};[s0]null`
      : `${scaled};${frames.map((_, i) => `[s${i}]`).join("")}xstack=inputs=${frames.length}:fill=black:layout=` +
        frames.map((_, i) => `${offset(i % cols, "w0")}_${offset(Math.floor(i / cols), "h0")}`).join("|")
  execFileSync("ffmpeg", ["-y", "-v", "error", ...frames.flatMap((f) => ["-i", f.png]), "-filter_complex", stack, sheet])

  const list = [...issues.values()].sort((a, b) => (a.level === b.level ? 0 : a.level === "error" ? -1 : 1))
  writeFileSync(join(dir, "report.json"), JSON.stringify({ id, variant, size: [W, H], safe, times, issues: list, frames }, null, 2))

  errors = list.filter((i) => i.level === "error").length
  console.log(`[lint-stills] ${name}: ${times.length} stills, ${errors} error(s), ${list.length - errors} warning(s)  (${rows}x${cols} sheet)`)
  for (const i of list) {
    const shown = i.text.length > 40 ? `${i.text.slice(0, 37)}...` : i.text
    console.log(`  ${i.level === "error" ? "ERROR" : "warn "}  "${shown}" ${i.rule} at ${i.times.map((t) => `${t}s`).join(", ")}`)
  }
  console.log(`Stills, sheet.png and report.json in ${dir}`)
} finally {
  await puppeteerInstance.close({ silent: false })
}
process.exit(errors ? 1 : 0)
