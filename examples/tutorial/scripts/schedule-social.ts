import { join } from "node:path"
import { spawn } from "node:child_process"
import {
  type AudienceRegion,
  computeOptimalSchedulePlan,
  formatSchedulePlanTable,
  parseAudienceRegion,
} from "./optimal-schedule"
import { detectContentLanguage, loadSocialConfig, loadSocialEnv, parseArgs } from "./social-utils"

export type PlatformCode = "yt" | "ig" | "fb" | "tt" | "x" | "li"

export const PLATFORM_META: Record<PlatformCode, { label: string; script: string }> = {
  yt: { label: "YouTube", script: "upload-youtube.ts" },
  ig: { label: "Instagram", script: "upload-instagram.ts" },
  fb: { label: "Facebook", script: "upload-facebook.ts" },
  tt: { label: "TikTok", script: "upload-tiktok.ts" },
  x: { label: "X", script: "upload-x.ts" },
  li: { label: "LinkedIn", script: "upload-linkedin.ts" },
}

const PLATFORM_ALIAS: Record<string, PlatformCode> = {
  yt: "yt",
  youtube: "yt",
  ig: "ig",
  instagram: "ig",
  fb: "fb",
  facebook: "fb",
  tt: "tt",
  tiktok: "tt",
  x: "x",
  twitter: "x",
  li: "li",
  linkedin: "li",
}

export function resolveTargetPlatforms(
  rawPlatform: string,
  env: NodeJS.ProcessEnv = process.env,
  opts: { exportKit?: boolean } = {}
): PlatformCode[] {
  const norm = rawPlatform.trim().toLowerCase()
  if (!norm || norm === "all") {
    const list: PlatformCode[] = ["yt", "ig", "tt", "x", "li"]
    if (env.FACEBOOK_PAGE_ID?.trim()) list.push("fb")
    if (opts.exportKit && !list.includes("tt")) list.push("tt")
    return list
  }

  const out: PlatformCode[] = []
  for (const token of norm.split(",").map((s) => s.trim()).filter(Boolean)) {
    const mapped = PLATFORM_ALIAS[token]
    if (!mapped) {
      throw new Error(
        `Unknown platform "${token}". Supported: all, yt (youtube), ig (instagram), fb (facebook), tt (tiktok), x (twitter), li (linkedin).`
      )
    }
    if (!out.includes(mapped)) out.push(mapped)
  }
  return out
}

export function buildPlatformArgs(
  platform: PlatformCode,
  opts: {
    dryRun?: boolean
    publish?: boolean
    schedule?: string
    square?: boolean
    landscape?: boolean
    exportKit?: boolean
    inbox?: boolean
  }
): string[] {
  const args: string[] = []
  if (opts.dryRun) args.push("--dry-run")
  if (opts.publish) args.push("--publish")

  if (platform === "yt") {
    if (opts.schedule) args.push("--schedule", opts.schedule)
    if (opts.square) args.push("--square")
    else if (opts.landscape) args.push("--landscape")
  } else if (platform === "ig") {
    if (opts.schedule) args.push("--schedule", opts.schedule)
    if (opts.square) args.push("--square")
  } else if (platform === "fb") {
    if (opts.schedule) args.push("--schedule", opts.schedule)
  } else if (platform === "tt") {
    if (opts.schedule) args.push("--schedule", opts.schedule)
    if (opts.exportKit) args.push("--export-kit")
    if (opts.inbox) args.push("--inbox")
  } else if (platform === "x") {
    if (opts.schedule) args.push("--schedule", opts.schedule)
    if (opts.square) args.push("--square")
    else if (opts.landscape) args.push("--landscape")
  } else if (platform === "li") {
    if (opts.schedule) args.push("--schedule", opts.schedule)
    if (opts.square) args.push("--square")
    else if (opts.landscape) args.push("--landscape")
  }

  return args
}

export async function runChildUploader(
  root: string,
  id: string,
  platform: PlatformCode,
  extraArgs: string[] = []
): Promise<boolean> {
  const { script } = PLATFORM_META[platform]
  return new Promise((resolve) => {
    const scriptPath = join(root, "scripts", script)
    const procArgs = ["run", scriptPath, id, ...extraArgs]

    console.log(`\n▶️ Executing: bun ${procArgs.join(" ")}`)
    const child = spawn("bun", procArgs, {
      cwd: root,
      stdio: "inherit",
    })

    child.on("close", (code) => {
      resolve(code === 0)
    })
  })
}

export function detectProjectLanguage(root: string, id: string): "en" | "th" {
  try {
    const { config } = loadSocialConfig(root, id)
    const sample = [config.youtube?.title, config.youtube?.description, config.instagram?.caption].filter(Boolean).join(" ")
    return detectContentLanguage(sample, config.youtube?.defaultLanguage)
  } catch {
    return "en"
  }
}

async function main() {
  const root = join(import.meta.dir, "..")
  loadSocialEnv(root)

  const { flags, positional } = parseArgs(process.argv.slice(2))
  const id = positional[0]

  if (!id || flags.help || flags.h) {
    console.log(`
Usage: bun run schedule <projectId> [options]

Options:
  --platform <targets>     Target platform(s): all | yt | ig | fb | tt | x | li
                           or comma-separated (e.g. yt,ig,tt,x,li)
                           (default: all -> YouTube, Instagram, TikTok, X, LinkedIn + Facebook if configured)
  --schedule <time|auto>   ISO 8601 timestamp (e.g. 2026-12-10T15:30:00Z), OR "auto" to assign each
                           platform its own optimal global/regional peak UTC slot automatically
  --audience <region>      Target audience for --schedule auto: auto | global | th | us | eu
                           (default: auto -> Thai slots for Thai content, Global slots for English)
  --day-offset <N>         Shift --schedule auto forward by N days (default: 0)
  --publish                Publish live immediately on all targets (default is safe mode: private/scheduled/draft)
  --landscape              Prefer 16:9 landscape video where supported (YT / X / LinkedIn)
  --square                 Prefer 1:1 square video where supported (YT / IG / X / LinkedIn)
  --export-kit             For TikTok, export ready-to-post Creator Kit instead of calling TikTok API
  --inbox                  For TikTok, upload to Creator Inbox as a draft
  --dry-run                Validate configurations and preview payloads without uploading

Examples:
  bun run schedule knight-capital-bug-v2 --schedule auto --audience global --dry-run
  bun run schedule isan-ghost-ep01 --schedule auto --audience auto --dry-run
  bun run schedule knight-capital-bug-v2 --platform yt,ig,tt,x,li --schedule "2026-12-10T15:30:00Z"
  bun run schedule knight-capital-bug-v2 --platform yt,x,li --publish
`)
    process.exit(0)
  }

  const rawPlatform = (typeof flags.platform === "string" ? flags.platform : "all").toLowerCase()
  const isDryRun = Boolean(flags["dry-run"])
  const isPublish = Boolean(flags.publish)
  const rawSchedule = typeof flags.schedule === "string" ? flags.schedule.trim() : undefined
  const audience: AudienceRegion = parseAudienceRegion(typeof flags.audience === "string" ? flags.audience : "auto")
  const dayOffset = typeof flags["day-offset"] === "string" ? Number(flags["day-offset"]) : 0
  const targets = resolveTargetPlatforms(rawPlatform, process.env, { exportKit: Boolean(flags["export-kit"]) })

  const isAutoSchedule = rawSchedule?.toLowerCase() === "auto"
  const autoPlan = isAutoSchedule
    ? computeOptimalSchedulePlan(targets, {
        audience,
        contentLang: detectProjectLanguage(root, id),
        dayOffset: Number.isFinite(dayOffset) ? dayOffset : 0,
      })
    : null

  console.log(`\n======================================================`)
  console.log(`🚀 CODE-MOTION SOCIAL SYNDICATION: ${id}`)
  console.log(`======================================================`)
  console.log(`Targets: ${targets.map((t) => PLATFORM_META[t].label).join(", ")}`)
  console.log(
    `Mode:    ${isDryRun ? "DRY RUN (no network mutations)" : isPublish ? "LIVE PUBLISH (--publish)" : "SAFE MODE (private / scheduled / draft)"}`
  )
  if (autoPlan) {
    const resolvedAud = Object.values(autoPlan)[0]?.audience ?? audience
    console.log(`Audience: ${resolvedAud.toUpperCase()} (--schedule auto)`)
    console.log(`\n${formatSchedulePlanTable(autoPlan, PLATFORM_META)}`)
  } else if (rawSchedule) {
    console.log(`Schedule: ${rawSchedule}`)
  }

  const results: Record<string, boolean> = {}

  for (const platform of targets) {
    const meta = PLATFORM_META[platform]
    const platformSchedule = autoPlan ? autoPlan[platform]?.iso : rawSchedule
    console.log(`\n[${meta.label}] Processing ${meta.label} Submission...`)
    const args = buildPlatformArgs(platform, {
      dryRun: isDryRun,
      publish: isPublish,
      schedule: platformSchedule,
      square: Boolean(flags.square),
      landscape: Boolean(flags.landscape),
      exportKit: Boolean(flags["export-kit"]),
      inbox: Boolean(flags.inbox),
    })
    results[meta.label] = await runChildUploader(root, id, platform, args)
  }

  console.log(`\n======================================================`)
  console.log(`📊 EXECUTION SUMMARY`)
  console.log(`======================================================`)
  for (const [name, ok] of Object.entries(results)) {
    console.log(`- ${name.padEnd(12)} ${ok ? "✅ Succeeded" : "❌ Failed"}`)
  }
  console.log(`======================================================\n`)

  if (Object.values(results).some((ok) => !ok)) {
    process.exit(1)
  }
}

if (import.meta.main) {
  main().catch((err) => {
    console.error("Fatal error:", err)
    process.exit(1)
  })
}
