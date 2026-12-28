// bun run preflight <id> [--aspect 9:16|16:9|1:1] [--platforms yt,tt,ig,fb] [--channel <profile>] [--skip-stills] [--skip-verify] [--strict] [--json]
// Unified pre-ship quality gate combining:
//   1. Static code lints     (bun run lint:static <id>)
//   2. Repo & media verify   (bun run verify <id> --skip-static)
//   3. Visual still lints    (bun run lint-stills <id>)
//   4. Policy guardrails     (bun run lint:policy <id>)
import { spawnSync } from "node:child_process"
import { resolve } from "node:path"
import { validatePathSlug } from "./narration"
import { stripAspectSuffix } from "./project-paths"
import { parseArgs } from "./social-utils"
import { formatStaticLintReport, lintProjectStatic, resolveStaticLintDir } from "./static-lint"

export interface PreflightStageResult {
  stage: "static-lint" | "verify" | "lint-stills" | "lint-policy"
  label: string
  status: "passed" | "failed" | "skipped"
  durationMs: number
  detail?: string
}

export interface PreflightReport {
  projectId: string
  baseId: string
  ok: boolean
  stages: PreflightStageResult[]
}

function runBunChild(
  tutorialRoot: string,
  scriptRelPath: string,
  args: string[],
  quiet: boolean
): { ok: boolean; durationMs: number; output?: string } {
  const start = Date.now()
  const res = spawnSync("bun", ["run", scriptRelPath, ...args], {
    cwd: tutorialRoot,
    encoding: "utf8",
    stdio: quiet ? "pipe" : "inherit",
  })
  const durationMs = Date.now() - start
  const ok = res.status === 0
  const output = quiet ? `${res.stdout ?? ""}\n${res.stderr ?? ""}`.trim() : undefined
  return { ok, durationMs, output }
}

export function buildPreflightPlan(opts: {
  id: string
  aspect?: string
  platforms?: string
  channel?: string
  skipVerify?: boolean
  skipStills?: boolean
  strict?: boolean
}) {
  const baseId = stripAspectSuffix(opts.id)
  const rawAspect = opts.aspect?.trim()
  const inferredAspect =
    rawAspect === "16:9" || rawAspect === "9:16" || rawAspect === "1:1"
      ? rawAspect
      : opts.id.endsWith("-vertical")
        ? "9:16"
        : opts.id.endsWith("-square")
          ? "1:1"
          : undefined

  const verifyArgs = [baseId, "--skip-static"]
  const lintStillsArgs = [baseId, ...(inferredAspect ? ["--aspect", inferredAspect] : [])]
  const lintPolicyArgs = [
    baseId,
    ...(inferredAspect === "16:9" ? ["--landscape"] : inferredAspect === "1:1" ? ["--square"] : []),
    ...(opts.platforms ? ["--platforms", opts.platforms] : []),
    ...(opts.channel ? ["--channel", opts.channel] : []),
    ...(opts.strict ? ["--strict"] : []),
  ]

  return {
    baseId,
    inferredAspect,
    verifyArgs,
    lintStillsArgs,
    lintPolicyArgs,
  }
}

if (import.meta.main) {
  const tutorialRoot = resolve(import.meta.dir, "..")
  const { flags, positional } = parseArgs(
    process.argv.slice(2),
    new Set(["skip-stills", "skip-verify", "strict", "json", "help", "h"])
  )
  const id = positional[0]
  if (!id || flags.help || flags.h) {
    console.log(
      "Usage: bun run preflight <id> [--aspect 9:16|16:9|1:1] [--platforms yt,tt,ig,fb] [--channel <profile>] [--skip-stills] [--skip-verify] [--strict] [--json]"
    )
    process.exit(id ? 0 : 1)
  }

  validatePathSlug(id, "video id")
  const jsonMode = Boolean(flags.json)
  const skipVerify = Boolean(flags["skip-verify"])
  const skipStills = Boolean(flags["skip-stills"])
  const strict = Boolean(flags.strict)
  const aspect = typeof flags.aspect === "string" ? flags.aspect : undefined
  const platforms = typeof flags.platforms === "string" ? flags.platforms : undefined
  const channel = typeof flags.channel === "string" ? flags.channel : undefined

  const plan = buildPreflightPlan({ id, aspect, platforms, channel, skipVerify, skipStills, strict })
  const stages: PreflightStageResult[] = []

  // Stage 1: Static code lints
  const staticStart = Date.now()
  const staticDir = resolveStaticLintDir(tutorialRoot, id)
  const staticRes = lintProjectStatic(staticDir, id)
  if (!jsonMode) {
    console.log(`\n==> [1/4] Static Code Lints (${id})`)
    console.log(formatStaticLintReport(staticRes))
  }
  stages.push({
    stage: "static-lint",
    label: "Static Code Lints",
    status: staticRes.ok ? "passed" : "failed",
    durationMs: Date.now() - staticStart,
    detail: staticRes.ok ? `${staticRes.checkedFiles.length} file(s) clean` : `${staticRes.errors.length} error(s)`,
  })

  // Stage 2: Typecheck, unit tests, font/CSS, inkbox & ffmpeg checks
  if (skipVerify) {
    if (!jsonMode) console.log("\n==> [2/4] Repo & Media Verify (skipped via --skip-verify)")
    stages.push({ stage: "verify", label: "Repo & Media Verify", status: "skipped", durationMs: 0 })
  } else {
    if (!jsonMode) console.log(`\n==> [2/4] Repo & Media Verify (${plan.baseId})`)
    const r = runBunChild(tutorialRoot, "scripts/verify.ts", plan.verifyArgs, jsonMode)
    stages.push({
      stage: "verify",
      label: "Repo & Media Verify",
      status: r.ok ? "passed" : "failed",
      durationMs: r.durationMs,
      ...(jsonMode && !r.ok && r.output ? { detail: r.output.slice(-600) } : {}),
    })
  }

  // Stage 3: Visual still safe-zones & overlap checks
  if (skipStills) {
    if (!jsonMode) console.log("\n==> [3/4] Visual Still Lints (skipped via --skip-stills)")
    stages.push({ stage: "lint-stills", label: "Visual Still Lints", status: "skipped", durationMs: 0 })
  } else {
    if (!jsonMode) console.log(`\n==> [3/4] Visual Still Lints (${plan.lintStillsArgs.join(" ")})`)
    const r = runBunChild(tutorialRoot, "scripts/lint-stills.ts", plan.lintStillsArgs, jsonMode)
    stages.push({
      stage: "lint-stills",
      label: "Visual Still Lints",
      status: r.ok ? "passed" : "failed",
      durationMs: r.durationMs,
      ...(jsonMode && !r.ok && r.output ? { detail: r.output.slice(-600) } : {}),
    })
  }

  // Stage 4: Multi-platform 2025-2026 policy guardrails
  if (!jsonMode) console.log(`\n==> [4/4] Platform Policy Guardrails (${plan.baseId})`)
  const pol = runBunChild(
    tutorialRoot,
    "scripts/lint-policy.ts",
    [...plan.lintPolicyArgs, ...(jsonMode ? ["--json"] : [])],
    jsonMode
  )
  stages.push({
    stage: "lint-policy",
    label: "Platform Policy Guardrails",
    status: pol.ok ? "passed" : "failed",
    durationMs: pol.durationMs,
    ...(jsonMode && !pol.ok && pol.output ? { detail: pol.output.slice(-600) } : {}),
  })

  const ok = stages.every((s) => s.status !== "failed")
  const report: PreflightReport = { projectId: id, baseId: plan.baseId, ok, stages }

  if (jsonMode) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    console.log("\n====================================================================")
    console.log(`🚦 PREFLIGHT SUMMARY — ${id} (${ok ? "PASS" : "BLOCKED"})`)
    console.log("====================================================================")
    for (const s of stages) {
      const icon = s.status === "passed" ? "✅" : s.status === "skipped" ? "⏭️" : "❌"
      const dur = s.status === "skipped" ? "skipped" : `${(s.durationMs / 1000).toFixed(1)}s`
      console.log(`  ${icon} ${s.label.padEnd(28)} ${s.status.toUpperCase().padEnd(8)} (${dur})${s.detail ? ` — ${s.detail}` : ""}`)
    }
    console.log("====================================================================\n")
  }

  process.exit(ok ? 0 : 1)
}
