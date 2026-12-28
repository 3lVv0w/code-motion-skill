// bun run analytics:yt [--channel <profile>|all] [--out <path>] [--save-tracker] [--kill-gate] [--json]
// Pulls full YouTube Data API v3 + YouTube Analytics API v2 reports, scores Shorts against the
// 14-day kill gate, and optionally saves updated VOD watch hours into the workspace monetization tracker.
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { listCredentialDirsForScan } from "./project-paths"
import { loadSocialEnv, parseArgs } from "./social-utils"
import {
  fetchChannelFullAnalytics,
  type KillGateEvaluation,
} from "./youtube-analytics-lib"
import { resolveYouTubeChannelProfile, resolveYouTubeTokenPath } from "./youtube-meta"

const root = join(import.meta.dir, "..")
const repoRoot = join(root, "..", "..")
loadSocialEnv(root)

const BOOLEAN_FLAGS = new Set(["all", "save-tracker", "kill-gate", "json", "help", "h"])
const { flags } = parseArgs(process.argv.slice(2), BOOLEAN_FLAGS)

if (flags.help || flags.h) {
  console.log(`
Usage: bun run analytics:yt [options]

Options:
  --channel <profile|all>   Channel profile slug or "all" (default: REMOTION_YOUTUBE_CHANNEL or all)
  --out <file.json>         Write combined analytics JSON report to disk
  --save-tracker            Also run track:yt for OAuth-active channels using exact 365d VOD watch hours
  --kill-gate               Print 14-day Shorts kill-gate scorecard (SCALE / ITERATE_HOOK / KILL)
  --json                    Print raw combined JSON to stdout
`)
  process.exit(0)
}

function discoverNamedProfiles(): string[] {
  const found = new Set<string>()
  for (const dir of listCredentialDirsForScan(repoRoot, process.env)) {
    try {
      for (const name of readdirSync(dir)) {
        const m = name.match(/^\.youtube-token\.([a-z0-9._-]+)\.json$/i)
        if (m?.[1]) found.add(m[1])
      }
    } catch {
      // Ignore unreadable dir
    }
  }
  if (found.size === 0 && existsSync(resolveYouTubeTokenPath(root, "default", process.env))) {
    found.add("default")
  }
  return Array.from(found)
}

function formatKillGateTable(profileId: string, handle: string, rows: KillGateEvaluation[]) {
  console.log(`\n🎯 14-DAY KILL-GATE SCORECARD: ${handle} [${profileId}]`)
  console.log(`   Gate: SCALE = Views>=700 & (Like%>=1.5 OR Subs/1K>=3.0) | Studio check: Viewed vs Swiped >= 65%`)
  const sorted = [...rows].sort((a, b) => b.views - a.views)
  for (const r of sorted.slice(0, 20)) {
    const icon =
      r.verdict === "SCALE"
        ? "🔥 SCALE"
        : r.verdict === "ITERATE_HOOK"
          ? "🔧 ITERATE"
          : r.verdict === "KILL"
            ? "🛑 KILL"
            : "⏳ <14D"
    const retStr = r.avgWatchPercent !== null ? `${r.avgWatchPercent}%` : "lag"
    console.log(
      `   ${icon.padEnd(11)} | ${String(r.views).padStart(5)}v | ${r.likeRatePct.toFixed(1).padStart(4)}%L | ${r.subsPer1k.toFixed(1).padStart(4)}s/1K | ret:${retStr.padStart(5)} | ${String(r.ageDays).padStart(4)}d | ${r.title.slice(0, 48)}`
    )
  }
}

async function main() {
  const rawChannel = typeof flags.channel === "string" ? flags.channel.trim() : undefined
  const envChannel = process.env.REMOTION_YOUTUBE_CHANNEL?.trim() || undefined
  const selectedChannel = rawChannel || envChannel
  const runAll = Boolean(flags.all) || selectedChannel?.toLowerCase() === "all" || !selectedChannel
  const profiles = runAll
    ? discoverNamedProfiles()
    : [resolveYouTubeChannelProfile(selectedChannel, process.env).id]

  if (profiles.length === 0) {
    throw new Error("No YouTube channel tokens found.")
  }

  const endDate = new Date().toISOString().slice(0, 10)
  const report: Record<string, any> = {
    generatedAt: new Date().toISOString(),
    endDate,
    channels: {},
  }

  for (const pid of profiles) {
    const data = await fetchChannelFullAnalytics({
      root,
      repoRoot,
      channelProfileId: pid,
      endDate,
    })
    report.channels[pid] = data
  }

  if (typeof flags.out === "string" && flags.out.trim()) {
    const outPath = resolve(root, flags.out.trim())
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8")
    const logSaved = flags.json ? console.error : console.log
    logSaved(`💾 Saved analytics JSON: ${outPath}`)
  }

  if (flags["save-tracker"]) {
    for (const [pid, data] of Object.entries(report.channels) as Array<[string, any]>) {
      if (data.authMode !== "oauth") {
        console.warn(`⚠️ Skipping track:yt for "${pid}" (OAuth re-auth needed: ${data.oauthError}).`)
        continue
      }
      const watchHrs = data.watchHoursSummary?.recommendedWatchHours365d
      const args = ["run", join(root, "scripts", "track-youtube.ts"), "--channel", pid]
      if (typeof watchHrs === "number" && Number.isFinite(watchHrs)) {
        args.push("--watch-hours", String(watchHrs))
      }
      const res = spawnSync("bun", args, {
        cwd: root,
        stdio: flags.json ? ["ignore", "pipe", "inherit"] : "inherit",
        encoding: "utf8",
      })
      if (flags.json && res.stdout) {
        process.stderr.write(res.stdout)
      }
      if (res.status !== 0) {
        console.warn(`⚠️ track:yt exited with status ${res.status} for "${pid}"`)
      }
    }
  }

  if (flags.json) {
    console.log(JSON.stringify(report, null, 2))
    return
  }

  for (const [pid, data] of Object.entries(report.channels) as Array<[string, any]>) {
    console.log(`\n================================================================`)
    console.log(`📊 YOUTUBE ANALYTICS: ${data.channel.title} (${data.channel.handle}) [${pid}] (${data.authMode})`)
    console.log(`================================================================`)
    console.log(
      `👥 Subs: ${data.channel.subscribers} | 👁️ Channel Views: ${data.channel.totalViews} | 🎬 Public: ${data.channel.publicCount} (90d: ${data.channel.publicUploads90d})`
    )
    if (data.authMode === "oauth") {
      const p28 = data.periods.last28d
      const p90 = data.periods.last90d
      const p365 = data.periods.last365d
      if (p28.ok) console.log(`   28d:  ${p28.views} views · ${p28.watchHours} hrs · ${p28.averageViewDurationSec}s avg (${p28.averageViewPercentage}%) · net subs ${p28.netSubscribers >= 0 ? "+" : ""}${p28.netSubscribers}`)
      if (p90.ok) console.log(`   90d:  ${p90.views} views · ${p90.watchHours} hrs · ${p90.averageViewDurationSec}s avg (${p90.averageViewPercentage}%) · net subs ${p90.netSubscribers >= 0 ? "+" : ""}${p90.netSubscribers}`)
      if (p365.ok) console.log(`   365d: ${p365.views} views · ${p365.watchHours} hrs (VOD=${data.watchHoursSummary.vodWatchHours365d}h, Live=${data.watchHoursSummary.liveStreamWatchHours365d}h, Shorts=${data.watchHoursSummary.shortsWatchHours365d}h)`)
    } else {
      console.log(`   ⚠️ OAuth re-auth needed (${data.oauthError})`)
      console.log(`   ↳ Studio cached weighted ret: ${data.studioCachedSummary?.weightedAverageViewPercentage ?? "—"}% | est total watch hrs: ${data.watchHoursSummary.estimatedTotalWatchHoursFromStudioAvgDur}h`)
      console.log(`   ↳ Run: ${data.reauthCommand}`)
    }

    if (flags["kill-gate"] && Array.isArray(data.killGate)) {
      formatKillGateTable(pid, data.channel.handle || pid, data.killGate)
    }
  }
}

main().catch((err) => {
  console.error(`\n❌ [ERROR] ${err instanceof Error ? err.message : String(err)}`)
  process.exit(1)
})
