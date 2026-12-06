import { describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { buildGrowthReport } from "../lib/advisor"
import { buildStudioClientBundle } from "../lib/bundler"
import {
  buildIntegrationChecks,
  getCloudCredentialsStatus,
  getCloudSecretsPath,
  isSafeSyncRelPath,
  pullCloudSync,
  pushCloudSync,
  saveCloudSecrets,
  testCloudStorageConnection,
  validateLocalMirrorDir,
} from "../lib/cloud-sync"
import { buildCommandArgs, parseJobProgressLine, startEngineJob } from "../lib/jobs"
import { buildRemotionStudioUrl, getRemotionStudioStatusSync } from "../lib/remotion-studio"
import {
  isAllowedFontPath,
  isAllowedHostHeader,
  isAllowedMediaPath,
  isAllowedPublicAssetPath,
  isSafeHttpUrl,
  parseByteRange,
  resolveUniqueProjectId,
  sanitizeGoalsPatch,
  sanitizeProjectPatch,
  validateMutatingRequest,
} from "../lib/server-helpers"
import {
  backfillProjectCostArtifacts,
  buildCostSummary,
  buildVideoCostArtifact,
  calculateProjectCost,
  DEFAULT_COST_RATES,
  formatCurrency,
} from "../lib/cost"
import {
  computeTokenEventCostUsd,
  extractAnthropicUsage,
  extractGeminiUsage,
  extractOpenAiUsage,
  importLocalAgentSessions,
} from "../lib/tokens"
import { extractYouTubeVideoId, MetricsImportError, parseMetricsImport } from "../lib/metrics"
import { scanAllProjects, slugifyProjectId } from "../lib/scanner"
import {
  extractExternalPostId,
  getAllChannelSyncStates,
  matchChannelPostsToProjects,
  normalizeChannelHandle,
  syncTikTokApi,
  updateChannelProfileState,
} from "../lib/social-sync"
import {
  matchYouTubeVideosToProjects,
  normalizeYouTubeHandle,
  parseCompactCount,
  parseYouTubeRssXml,
} from "../lib/youtube"
import {
  DEFAULT_CLOUD_SYNC_CONFIG,
  DEFAULT_STUDIO_DATA,
  deleteDraftProject,
  loadStudioData,
  recordCloudSyncRun,
  saveStudioData,
  updateCostRates,
  updateStudioSettings,
  upsertPlatformPerformance,
  upsertProjectCost,
  upsertProjectOverride,
  withStudioDataLock,
} from "../lib/store"

const REPO_ROOT = resolve(import.meta.dir, "../..")

describe("code-motion Studio scanner & analytics", () => {
  test("auto-scans local projects/ and canonical examples with accurate metadata", () => {
    const data = structuredClone(DEFAULT_STUDIO_DATA)
    const projects = scanAllProjects(REPO_ROOT, data)

    expect(projects.length).toBeGreaterThanOrEqual(4)
    // Shared asset directories should never appear as video cards
    expect(projects.some((p) => p.id.endsWith("-shared"))).toBe(false)

    const tutorial = projects.find((p) => p.id === "tutorial")
    expect(tutorial).toBeDefined()
    expect(tutorial?.source).toBe("canonical")
    expect(tutorial?.style).toBe("manga")

    // Check a Wave E local project if present
    const knightV2 = projects.find((p) => p.id === "knight-capital-bug-v2")
    if (knightV2) {
      expect(knightV2.style).toBe("wireframe")
      expect(knightV2.wave).toBe("Wave E")
      expect(knightV2.media.mp4s.length).toBeGreaterThan(0)
      expect(knightV2.status).toBe("ready-to-review")
      expect(knightV2.capabilities.lintStatus).toBe("pass")
    }

    // Storyboard-only projects should infer as in-progress
    const pqc = projects.find((p) => p.id === "pqc-readiness")
    if (pqc) {
      expect(pqc.status).toBe("in-progress")
      expect(pqc.capabilities.hasStoryboard).toBe(true)
    }
  })

  test("store tracks draft creation, workflow moves, performance snapshots, and deletion", () => {
    const data = structuredClone(DEFAULT_STUDIO_DATA)
    const id = slugifyProjectId("Mars Orbiter $125M Bug!")
    expect(id).toBe("mars-orbiter-125m-bug")

    upsertProjectOverride(data, id, {
      title: "Mars Orbiter $125M Bug",
      status: "draft",
      style: "wireframe",
      isDraftOnly: true,
    })
    expect(data.overrides[id]?.status).toBe("draft")

    upsertPlatformPerformance(data, id, "tt", {
      views: 15000,
      likes: 1200,
      comments: 95,
      shares: 210,
      saves: 340,
      followersGained: 240,
      avgWatchPercent: 83.2,
    })

    expect(data.overrides[id]?.performance?.tt?.views).toBe(15000)
    expect(data.overrides[id]?.snapshots?.length).toBe(1)

    const deleted = deleteDraftProject(data, id)
    expect(deleted).toBe(true)
    expect(data.overrides[id]).toBeUndefined()
  })

  test("extracts YouTube video IDs and parses CSV/JSON imports", () => {
    expect(extractYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ")
    expect(extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=12")).toBe("dQw4w9WgXcQ")
    expect(extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ")
    expect(extractYouTubeVideoId("dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ")
    expect(extractYouTubeVideoId("not-a-valid-id")).toBeNull()

    const csv = [
      "projectId,platform,views,likes,comments,shares,saves,followersGained,avgWatchPercent,ctrPercent",
      "knight-capital-bug-v2,yt,12000,900,80,120,150,180,81.5,7.2",
      "kmvsd-motion-intro,tiktok,20000,1500,110,300,400,40,48.0,",
    ].join("\n")

    const rows = parseMetricsImport(csv)
    expect(rows.length).toBe(2)
    expect(rows[0].platform).toBe("yt")
    expect(rows[0].metrics.views).toBe(12000)
    expect(rows[1].platform).toBe("tt")
    expect(rows[1].metrics.followersGained).toBe(40)
  })

  test("growth advisor diagnoses conversion leaks, style winners, remakes, and ideas", () => {
    const data = structuredClone(DEFAULT_STUDIO_DATA)
    upsertPlatformPerformance(data, "knight-capital-bug-v2", "yt", {
      views: 12000,
      likes: 950,
      comments: 110,
      shares: 180,
      saves: 240,
      followersGained: 192,
      avgWatchPercent: 82.0,
      ctrPercent: 7.5,
    })
    upsertPlatformPerformance(data, "kmvsd-motion-intro", "tt", {
      views: 8000,
      likes: 400,
      comments: 20,
      shares: 15,
      saves: 30,
      followersGained: 12,
      avgWatchPercent: 46.0,
    })

    const projects = scanAllProjects(REPO_ROOT, data)
    const report = buildGrowthReport(REPO_ROOT, projects, data)

    expect(report.summary.totalViews).toBe(20000)
    expect(report.summary.totalFollowersGained).toBe(204)
    expect(report.actions.some((a) => a.id.startsWith("conv-leak-"))).toBe(true)
    expect(report.actions.some((a) => a.id.startsWith("retention-"))).toBe(true)
    expect(report.ideas.length).toBeGreaterThan(0)
    expect(report.optimalWindows.length).toBe(8)
  })

  test("YouTube auto-detector parses handles, compact counts, RSS XML, and matches local projects", () => {
    expect(normalizeYouTubeHandle("https://www.youtube.com/@KMVSD").handle).toBe("@KMVSD")
    expect(normalizeYouTubeHandle("KMVSD").channelUrl).toBe("https://www.youtube.com/@KMVSD")
    expect(parseCompactCount("445 subscribers")).toBe(445)
    expect(parseCompactCount("1.4K views")).toBe(1400)
    expect(parseCompactCount("2.5M")).toBe(2500000)

    const sampleXml = `<feed>
      <entry>
        <yt:videoId>wRR6j88nmKE</yt:videoId>
        <title>How a zipper actually locks</title>
        <published>2026-10-24T05:57:43+00:00</published>
        <media:group>
          <media:description>Each tooth has a bump on top and a hollow underneath.</media:description>
          <media:community>
            <media:starRating count="18" />
            <media:statistics views="1374" />
          </media:community>
        </media:group>
      </entry>
      <entry>
        <yt:videoId>K2Er_XFVJvc</yt:videoId>
        <title>Why Thailand Floods Every Decade #shorts</title>
        <published>2026-10-25T08:23:21+00:00</published>
        <media:group>
          <media:description>Why does Thailand face devastating floods again and again?</media:description>
          <media:community>
            <media:starRating count="4" />
            <media:statistics views="592" />
          </media:community>
        </media:group>
      </entry>
    </feed>`

    const parsed = parseYouTubeRssXml(sampleXml)
    expect(parsed.length).toBe(2)
    expect(parsed[0].views).toBe(1374)
    expect(parsed[0].likes).toBe(18)
    expect(parsed[1].isShort).toBe(true)

    const projects = scanAllProjects(REPO_ROOT, structuredClone(DEFAULT_STUDIO_DATA))
    const matched = matchYouTubeVideosToProjects(parsed, projects)
    if (projects.some((p) => p.id === "zipper-loop")) {
      expect(matched[0].matchedProjectId).toBe("zipper-loop")
    }
    if (projects.some((p) => p.id === "thailand-flood-loop")) {
      expect(matched[1].matchedProjectId).toBe("thailand-flood-loop")
    }
  })

  test("multi-channel hub handles TikTok, Instagram, and Facebook profiles, post IDs, and matching", () => {
    const data = structuredClone(DEFAULT_STUDIO_DATA)
    const channels = getAllChannelSyncStates(REPO_ROOT, data)

    expect(channels.yt.handle).toBe("@KMVSD")
    expect(channels.tt.handle).toBe("@kmvsd.motion")
    expect(channels.ig.handle).toBe("@krseisenh")
    expect(channels.fb.handle).toBe("krseisenh.m.vivek")

    expect(normalizeChannelHandle("tt", "kmvsd.motion", REPO_ROOT).profileUrl).toBe(
      "https://www.tiktok.com/@kmvsd.motion"
    )
    expect(normalizeChannelHandle("ig", "https://www.instagram.com/krseisenh/", REPO_ROOT).handle).toBe(
      "@krseisenh"
    )
    expect(extractExternalPostId("tt", "https://www.tiktok.com/@kmvsd.motion/video/7445123456789012345")).toBe(
      "7445123456789012345"
    )
    expect(extractExternalPostId("ig", "https://www.instagram.com/reel/DD123AbCdEf/")).toBe(
      "DD123AbCdEf"
    )
    expect(extractExternalPostId("fb", "https://www.facebook.com/reel/987654321012345")).toBe(
      "987654321012345"
    )

    const updatedTt = updateChannelProfileState(REPO_ROOT, "tt", data, { followerCount: 320 })
    expect(updatedTt.followerCount).toBe(320)
    expect(updatedTt.followerHistory.length).toBe(1)

    const projects = scanAllProjects(REPO_ROOT, data)
    const matched = matchChannelPostsToProjects(
      "tt",
      [
        {
          platform: "tt",
          externalId: "7445123456789012345",
          title: "How 1 Forgotten Server Lost $440M in 45 Minutes Knight Capital",
          url: "https://www.tiktok.com/@kmvsd.motion/video/7445123456789012345",
          views: 14500,
          likes: 1120,
          comments: 95,
          shares: 210,
          saves: 330,
          source: "tiktok-api",
          matchConfidence: 0,
        },
      ],
      projects
    )
    if (projects.some((p) => p.id === "knight-capital-bug-v2" || p.id === "knight-capital-bug")) {
      expect(matched[0].matchedProjectId).toMatch(/^knight-capital-bug/)
    }
  })

  test("calculates itemized video costs across TTS, music, AI tokens, render, custom items, and modes", () => {
    const emptyTotals = {
      views: 10000,
      likes: 800,
      comments: 60,
      shares: 120,
      saves: 200,
      followersGained: 100,
      engagementRate: 11.8,
      followersPer1k: 10,
      avgWatchPercent: 80,
      avgCtrPercent: 6.5,
      platformsPublished: ["yt" as const],
    }

    // ElevenLabs v3 (1.0x) + Flash (0.5x) mixed cast + Suno music + 2 MP4s + custom ad boost
    const full = calculateProjectCost({
      signals: {
        narrationSpecs: [
          {
            engine: "elevenlabs",
            elevenlabs: { model: "eleven_v3" },
            cast: {
              fast: { engine: "elevenlabs", elevenlabs: { model: "eleven_flash_v2_5" } },
              free: { engine: "edge" },
            },
            beats: [
              { text: "a".repeat(1000) }, // 1000 chars @ $0.22 = $0.22
              { speaker: "fast", text: "b".repeat(1000) }, // 1000 chars @ $0.11 = $0.11
              { speaker: "free", text: "c".repeat(500) }, // 500 chars @ $0.00 = $0.00
            ],
          },
        ],
        hasVoice: true,
        hasScore: true,
        hasMusicMp3: true,
        hasLyrics: true,
        authoredChars: 16000,
        detectedAiPlatform: "gemini",
      },
      durationSec: 60,
      fps: 60,
      mp4s: [
        { name: "v-vertical.mp4", relPath: "projects/v/out/v-vertical.mp4", aspect: "9:16", sizeMB: 25, updatedAt: new Date().toISOString() },
        { name: "v.mp4", relPath: "projects/v/out/v.mp4", aspect: "16:9", sizeMB: 30, updatedAt: new Date().toISOString() },
      ],
      totals: emptyTotals,
      rates: DEFAULT_COST_RATES,
      override: {
        voiceRuns: 2,
        customItems: [{ id: "ad1", label: "TikTok Promote", category: "ads", amountUsd: 5.0 }],
      },
    })

    expect(full.voiceChars).toBe(2500)
    expect(full.voiceoverUsd).toBeCloseTo(0.66, 4) // ($0.22 + $0.11) * 2 runs
    expect(full.musicProvider).toBe("suno")
    expect(full.musicUsd).toBeCloseTo(0.05, 4)
    expect(full.renderedFrames).toBe(7200)
    expect(full.renderUsd).toBeCloseTo(0.036, 4)
    expect(full.aiUsd).toBeGreaterThan(0)
    expect(full.customUsd).toBe(5)
    expect(full.totalUsd).toBeCloseTo(full.fullTotalUsd, 4)
    expect(full.apiOnlyUsd).toBeCloseTo(0.66 + 0.05 + 5.0, 4)
    expect(full.costPer1kViewsUsd).toBeCloseTo((full.totalUsd / 10000) * 1000, 4)
    expect(full.costPerFollowerUsd).toBeCloseTo(full.totalUsd / 100, 4)

    // Switching to api-only mode excludes estimated AI tokens & local render
    const apiOnly = calculateProjectCost({
      signals: {
        narrationSpecs: [{ engine: "elevenlabs", elevenlabs: { model: "eleven_v3" }, beats: [{ text: "x".repeat(1000) }] }],
        hasVoice: true,
        hasScore: true,
        hasMusicMp3: false,
        hasLyrics: false,
        authoredChars: 16000,
      },
      durationSec: 60,
      fps: 60,
      mp4s: [
        { name: "v.mp4", relPath: "projects/v/out/v.mp4", aspect: "16:9", sizeMB: 20, updatedAt: new Date().toISOString() },
      ],
      totals: emptyTotals,
      rates: { ...DEFAULT_COST_RATES, mode: "api-only" },
    })

    expect(apiOnly.voiceoverUsd).toBeCloseTo(0.22, 4)
    expect(apiOnly.aiUsd).toBe(0)
    expect(apiOnly.renderUsd).toBe(0)
    expect(apiOnly.totalUsd).toBeCloseTo(0.22, 4)
    expect(apiOnly.fullTotalUsd).toBeGreaterThan(apiOnly.totalUsd)

    // Currency formatting
    expect(formatCurrency(1.5, { currency: "USD", thbPerUsd: 34.5 })).toBe("$1.50")
    expect(formatCurrency(1, { currency: "THB", thbPerUsd: 35 })).toBe("฿35.00")
    expect(formatCurrency(0, DEFAULT_COST_RATES, { zeroLabel: "FREE" })).toBe("FREE")
  })

  test("scans real workspace video costs, persists per-video overrides, and computes aggregate summary", () => {
    const data = structuredClone(DEFAULT_STUDIO_DATA)
    upsertProjectCost(data, "kmvsd-motion-intro", {
      customItems: [{ id: "boost", label: "IG Boost", category: "ads", amountUsd: 3.5 }],
    })
    updateCostRates(data, { currency: "THB", thbPerUsd: 35 })

    const projects = scanAllProjects(REPO_ROOT, data)
    const report = buildGrowthReport(REPO_ROOT, projects, data)
    const summary = buildCostSummary(projects)

    expect(data.costRates.currency).toBe("THB")
    expect(report.costSummary.totalCostUsd).toBeCloseTo(summary.totalCostUsd, 4)
    expect(summary.totalCostUsd).toBeGreaterThan(0)

    const intro = projects.find((p) => p.id === "kmvsd-motion-intro")
    if (intro) {
      expect(intro.cost.musicProvider).toBe("acestep")
      expect(intro.cost.musicUsd).toBe(0)
      expect(intro.cost.customUsd).toBe(3.5)
      expect(intro.cost.hasOverrides).toBe(true)
    }

    const ghost = projects.find((p) => p.id === "isan-ghost-ep01")
    if (ghost) {
      expect(ghost.cost.voiceEngine).toBe("elevenlabs")
      expect(ghost.cost.voiceoverUsd).toBeGreaterThan(0)
      const artifact = buildVideoCostArtifact(ghost, DEFAULT_COST_RATES)
      expect(artifact.schemaVersion).toBe(1)
      expect(artifact.totals.totalUsd).toBeCloseTo(ghost.cost.totalUsd, 4)
      expect(artifact.totals.apiOnlyUsd).toBeCloseTo(ghost.cost.apiOnlyUsd, 4)
    }

    // Verify any existing backfilled cost.json on disk is valid, and test backfill in a temp dir
    const diskProjects = projects.filter((p) => p.source !== "draft-only" && p.dirPath)
    for (const p of diskProjects) {
      const costPath = join(REPO_ROOT, p.dirPath!, "cost.json")
      if (!existsSync(costPath)) continue
      const parsed = JSON.parse(readFileSync(costPath, "utf8"))
      expect(parsed.id).toBe(p.id)
      expect(typeof parsed.totals.fullTotalUsd).toBe("number")
      expect(typeof parsed.totals.apiOnlyUsd).toBe("number")
    }

    const tmpCostRepo = mkdtempSync(join(tmpdir(), "cm-cost-backfill-"))
    try {
      const sample = diskProjects[0]
      expect(sample).toBeDefined()
      if (sample) {
        const fakeDir = join(tmpCostRepo, "projects", sample.id)
        mkdirSync(fakeDir, { recursive: true })
        const fakeProj = { ...sample, source: "local" as const, dirPath: `projects/${sample.id}` }
        const res = backfillProjectCostArtifacts(tmpCostRepo, [fakeProj], DEFAULT_COST_RATES)
        expect(res.written.length).toBe(1)
        const writtenPath = join(fakeDir, "cost.json")
        expect(existsSync(writtenPath)).toBe(true)
        const parsed = JSON.parse(readFileSync(writtenPath, "utf8"))
        expect(parsed.id).toBe(sample.id)
        expect(typeof parsed.totals.fullTotalUsd).toBe("number")
        expect(typeof parsed.totals.apiOnlyUsd).toBe("number")
      }
    } finally {
      rmSync(tmpCostRepo, { recursive: true, force: true })
    }
  })

  test("tracks exact per-video token usage from API responses, model pricing, and local session imports", () => {
    // 1. Provider response extractors
    expect(
      extractGeminiUsage({
        usageMetadata: { promptTokenCount: 12000, cachedContentTokenCount: 4000, candidatesTokenCount: 3000 },
      })
    ).toEqual({ inputTokens: 8000, outputTokens: 3000, cachedInputTokens: 4000 })

    expect(
      extractAnthropicUsage({
        usage: { input_tokens: 5000, output_tokens: 2000, cache_read_input_tokens: 20000, cache_creation_input_tokens: 1000 },
      })
    ).toEqual({
      inputTokens: 5000,
      outputTokens: 2000,
      cachedInputTokens: 20000,
      cacheCreationTokens: 1000,
    })

    expect(
      extractOpenAiUsage({
        usage: {
          prompt_tokens: 10000,
          completion_tokens: 2500,
          prompt_tokens_details: { cached_tokens: 3000 },
        },
      })
    ).toEqual({ inputTokens: 7000, outputTokens: 2500, cachedInputTokens: 3000 })

    // 2. Model-aware pricing
    const sonnetCost = computeTokenEventCostUsd(
      {
        model: "claude-sonnet-4-20250514",
        inputTokens: 100_000, // $0.30
        outputTokens: 20_000, // $0.30
        cachedInputTokens: 100_000, // $0.03
      },
      DEFAULT_COST_RATES
    )
    expect(sonnetCost).toBeCloseTo(0.63, 4)

    const flashCost = computeTokenEventCostUsd(
      {
        model: "gemini-2.5-flash",
        inputTokens: 100_000, // $0.03
        outputTokens: 20_000, // $0.05
        cachedInputTokens: 0,
      },
      DEFAULT_COST_RATES
    )
    expect(flashCost).toBeCloseTo(0.08, 4)

    // 3. Tracked events override artifact-size estimate & count as direct API spend
    const calc = calculateProjectCost({
      signals: {
        narrationSpecs: [],
        hasVoice: false,
        hasScore: true,
        hasMusicMp3: false,
        hasLyrics: false,
        authoredChars: 12_000,
        tokenEvents: [
          {
            id: "ev1",
            at: "2026-12-06T01:00:00.000Z",
            source: "api",
            stage: "generate",
            provider: "gemini",
            model: "gemini-2.5-flash",
            inputTokens: 100_000,
            outputTokens: 20_000,
            cachedInputTokens: 0,
          },
        ],
      },
      durationSec: 40,
      fps: 60,
      mp4s: [],
      totals: {
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        followersGained: 0,
        engagementRate: 0,
        followersPer1k: 0,
        avgWatchPercent: null,
        avgCtrPercent: null,
        platformsPublished: [],
      },
      rates: { ...DEFAULT_COST_RATES, mode: "api-only" },
    })

    expect(calc.tokenSource).toBe("tracked")
    expect(calc.inputTokens).toBe(100_000)
    expect(calc.outputTokens).toBe(20_000)
    expect(calc.totalTokens).toBe(120_000)
    expect(calc.aiUsd).toBeCloseTo(0.08, 4)
    expect(calc.apiOnlyUsd).toBeCloseTo(0.08, 4)
    expect(calc.totalUsd).toBeCloseTo(0.08, 4)

    // 4. Local Claude Code JSONL importer attributes turns touching projects/<id>/ idempotently
    const tmp = mkdtempSync(join(tmpdir(), "cm-tok-test-"))
    try {
      const fakeRepo = join(tmp, "repo")
      const projDir = join(fakeRepo, "projects", "demo-vid")
      mkdirSync(projDir, { recursive: true })
      const encoded = resolve(fakeRepo).replace(/[^a-zA-Z0-9]/g, "-")
      const claudeBase = join(tmp, "claude-projects")
      const claudeDir = join(claudeBase, encoded)
      mkdirSync(claudeDir, { recursive: true })

      const jsonl = [
        JSON.stringify({
          timestamp: "2026-12-06T01:10:00.000Z",
          message: { role: "user", content: "Edit projects/demo-vid/visuals.js" },
        }),
        JSON.stringify({
          timestamp: "2026-12-06T01:10:15.000Z",
          uuid: "msg-1",
          message: {
            id: "msg_01",
            role: "assistant",
            model: "claude-sonnet-4-20250514",
            usage: { input_tokens: 15000, output_tokens: 4000, cache_read_input_tokens: 30000 },
          },
        }),
      ].join("\n")
      writeFileSync(join(claudeDir, "sess-abc.jsonl"), jsonl + "\n", "utf8")

      const mockProjects = [
        { id: "demo-vid", source: "local" as const, dirPath: "projects/demo-vid" },
      ] as any

      const first = importLocalAgentSessions(fakeRepo, mockProjects, {
        sources: ["claude-code"],
        claudeDir: claudeBase,
      })
      expect(first.importedEvents).toBe(1)
      expect(first.affectedProjects).toEqual(["demo-vid"])
      expect(first.byProject["demo-vid"]?.inputTokens).toBe(15000)
      expect(first.byProject["demo-vid"]?.outputTokens).toBe(4000)

      // Second run must dedupe completely
      const second = importLocalAgentSessions(fakeRepo, mockProjects, {
        sources: ["claude-code"],
        claudeDir: claudeBase,
      })
      expect(second.importedEvents).toBe(0)
      expect(second.skippedDuplicates).toBe(1)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("server security helpers block hidden files, secrets, traversal, and symlink escapes", () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-studio-sec-"))
    try {
      const repo = join(tmp, "repo")
      const projectsDir = join(repo, "projects", "demo", "out")
      const fontsDir = join(repo, "examples", "tutorial", "public", "fonts")
      mkdirSync(projectsDir, { recursive: true })
      mkdirSync(fontsDir, { recursive: true })

      const okMp4 = join(projectsDir, "demo.mp4")
      const okHtml = join(projectsDir, "storyboard.html")
      const blockedTs = join(repo, "examples", "tutorial", "scripts", "render.ts")
      const blockedJson = join(projectsDir, "social.json")
      const hiddenStudioData = join(repo, "projects", ".studio-data.json")
      const secretEnv = join(repo, "examples", "tutorial", ".env")
      const tokenFile = join(repo, "examples", "tutorial", "tiktok-token.json")
      const outsideSecret = join(tmp, "outside.txt")
      const escapedLink = join(projectsDir, "escape.mp4")
      const okFont = join(fontsDir, "test.woff2")
      const escapedFont = join(fontsDir, "escape.woff2")

      mkdirSync(join(repo, "examples", "tutorial", "scripts"), { recursive: true })
      writeFileSync(okMp4, "mp4")
      writeFileSync(okHtml, "<html></html>")
      writeFileSync(blockedTs, "console.log('src')")
      writeFileSync(blockedJson, "{}")
      writeFileSync(hiddenStudioData, "{}")
      writeFileSync(secretEnv, "SECRET=1")
      writeFileSync(tokenFile, "{}")
      writeFileSync(outsideSecret, "top-secret")
      writeFileSync(okFont, "woff2")
      symlinkSync(outsideSecret, escapedLink)
      symlinkSync(outsideSecret, escapedFont)

      expect(isAllowedMediaPath(repo, okMp4)).toBe(true)
      expect(isAllowedMediaPath(repo, okHtml)).toBe(true)
      expect(isAllowedMediaPath(repo, blockedTs)).toBe(false)
      expect(isAllowedMediaPath(repo, blockedJson)).toBe(false)
      expect(isAllowedMediaPath(repo, hiddenStudioData)).toBe(false)
      expect(isAllowedMediaPath(repo, secretEnv)).toBe(false)
      expect(isAllowedMediaPath(repo, tokenFile)).toBe(false)
      expect(isAllowedMediaPath(repo, join(repo, "projects", "..", "README.md"))).toBe(false)
      expect(isAllowedMediaPath(repo, escapedLink)).toBe(false)

      expect(isAllowedFontPath(fontsDir, okFont)).toBe(true)
      expect(isAllowedFontPath(fontsDir, join(fontsDir, ".hidden"))).toBe(false)
      expect(isAllowedFontPath(fontsDir, join(fontsDir, "..", "secret.txt"))).toBe(false)
      expect(isAllowedFontPath(fontsDir, escapedFont)).toBe(false)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("parseByteRange and sanitizeProjectPatch validate HTTP ranges and project PATCH payloads", () => {
    expect(parseByteRange("bytes=0-99", 1000)).toEqual({ ok: true, start: 0, end: 99 })
    expect(parseByteRange("bytes=500-", 1000)).toEqual({ ok: true, start: 500, end: 999 })
    expect(parseByteRange("bytes=-200", 1000)).toEqual({ ok: true, start: 800, end: 999 })
    expect(parseByteRange("bytes=1000-1200", 1000)).toEqual({ ok: false })
    expect(parseByteRange("bytes=500-100", 1000)).toEqual({ ok: false })
    expect(parseByteRange("items=0-5", 1000)).toBeNull()

    const valid = sanitizeProjectPatch({
      status: "ready-to-review",
      notes: "Checked audio",
      priority: "high",
      checklist: { hook3s: true, ignoredKey: true } as any,
      isDraftOnly: true,
      arbitraryInjected: "nope",
    })
    expect(valid.ok).toBe(true)
    if (valid.ok) {
      expect(valid.patch.status).toBe("ready-to-review")
      expect(valid.patch.notes).toBe("Checked audio")
      expect(valid.patch.priority).toBe("high")
      expect(valid.patch.checklist).toEqual({ hook3s: true })
      expect("isDraftOnly" in valid.patch).toBe(false)
      expect("arbitraryInjected" in valid.patch).toBe(false)
    }

    const badStatus = sanitizeProjectPatch({ status: "hacked" })
    expect(badStatus.ok).toBe(false)
    const badPriority = sanitizeProjectPatch({ priority: "urgent" })
    expect(badPriority.ok).toBe(false)
  })

  test("jobs buildCommandArgs covers engine actions and rejects unsafe project IDs", () => {
    expect(
      buildCommandArgs({ repoRoot: REPO_ROOT, projectId: "demo-vid", action: "render-vertical" }).args
    ).toEqual(["bun", "run", "render", "demo-vid-vertical"])
    expect(
      buildCommandArgs({ repoRoot: REPO_ROOT, projectId: "demo-vid", action: "tiktok-inbox" }).args
    ).toEqual(["bun", "run", "upload:tt", "demo-vid", "--inbox", "--non-interactive"])
    expect(
      buildCommandArgs({
        repoRoot: REPO_ROOT,
        projectId: "demo-vid",
        action: "generate",
        topic: "DNS",
        style: "blueprint",
        lang: "th",
        series: "net",
        episode: 2,
      }).args
    ).toEqual([
      "bun",
      "run",
      "generate",
      "--id",
      "demo-vid",
      "--topic",
      "DNS",
      "--style",
      "blueprint",
      "--lang",
      "th",
      "--series",
      "net",
      "--episode",
      "2",
    ])

    expect(() =>
      startEngineJob({ repoRoot: REPO_ROOT, projectId: "../evil", action: "stills" })
    ).toThrow(/Invalid project id/)
  })

  test("syncTikTokApi surfaces /v2/user/info/ auth failures instead of silently returning empty posts", async () => {
    const origFetch = globalThis.fetch
    try {
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ error: { code: "access_token_invalid", message: "Token expired" } }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        })) as unknown as typeof fetch

      await expect(
        syncTikTokApi("expired-token", new Set(["user.info.basic", "video.upload"]))
      ).rejects.toThrow(/TikTok user info error \(401\)/)
    } finally {
      globalThis.fetch = origFetch
    }
  })

  test("CSRF, Host, URL, goals, and unique project ID helpers enforce Studio API boundaries", () => {
    expect(isAllowedHostHeader("127.0.0.1:4310", "127.0.0.1", 4310)).toBe(true)
    expect(isAllowedHostHeader("localhost:4310", "127.0.0.1", 4310)).toBe(true)
    expect(isAllowedHostHeader("evil.example:4310", "127.0.0.1", 4310)).toBe(false)

    // Cross-origin simple POST (text/plain) must be rejected
    const csrfReq = new Request("http://127.0.0.1:4310/api/projects/demo/actions", {
      method: "POST",
      headers: {
        Host: "127.0.0.1:4310",
        Origin: "https://evil.example",
        "Content-Type": "text/plain",
      },
      body: JSON.stringify({ action: "tiktok-inbox" }),
    })
    expect(validateMutatingRequest(csrfReq, "127.0.0.1", 4310).ok).toBe(false)

    // Same-origin text/plain without X-Studio-Request or application/json is rejected
    const noHeaderReq = new Request("http://127.0.0.1:4310/api/projects/demo/actions", {
      method: "POST",
      headers: {
        Host: "127.0.0.1:4310",
        Origin: "http://127.0.0.1:4310",
        "Content-Type": "text/plain",
      },
      body: "{}",
    })
    expect(validateMutatingRequest(noHeaderReq, "127.0.0.1", 4310).ok).toBe(false)

    // Valid Studio UI request passes
    const validReq = new Request("http://127.0.0.1:4310/api/projects/demo/actions", {
      method: "POST",
      headers: {
        Host: "127.0.0.1:4310",
        Origin: "http://127.0.0.1:4310",
        "Content-Type": "application/json",
        "X-Studio-Request": "1",
      },
      body: "{}",
    })
    expect(validateMutatingRequest(validReq, "127.0.0.1", 4310)).toEqual({ ok: true })

    // URL scheme validation
    expect(isSafeHttpUrl("https://www.tiktok.com/@kmvsd.motion/video/123")).toBe(true)
    expect(isSafeHttpUrl("http://localhost:4310/test")).toBe(true)
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false)
    expect(isSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false)

    // Goals sanitization
    const goodGoals = sanitizeGoalsPatch({
      targetFollowers: 25000,
      weeklyUploadsTarget: 5,
      primaryNiche: "Explainers",
      targetAudience: "th",
      injected: "ignored",
    })
    expect(goodGoals.ok).toBe(true)
    if (goodGoals.ok) {
      expect(goodGoals.patch).toEqual({
        targetFollowers: 25000,
        weeklyUploadsTarget: 5,
        primaryNiche: "Explainers",
        targetAudience: "th",
      })
    }
    expect(sanitizeGoalsPatch({ targetFollowers: -5 }).ok).toBe(false)
    expect(sanitizeGoalsPatch({ targetAudience: "mars" }).ok).toBe(false)

    // Unique project ID avoids clobbering existing projects on import
    const existing = new Set(["tutorial", "tutorial-abc123"])
    expect(resolveUniqueProjectId("new-vid", existing, "xyz999")).toBe("new-vid")
    expect(resolveUniqueProjectId("tutorial", existing, "xyz999")).toBe("tutorial-xyz999")
    expect(resolveUniqueProjectId("tutorial", existing, "abc123")).toBe("tutorial-2")

    // Clearing hookText, series, and aiIterations via null works
    const cleared = sanitizeProjectPatch({ hookText: null, series: null })
    expect(cleared.ok).toBe(true)
    if (cleared.ok) {
      expect("hookText" in cleared.patch).toBe(true)
      expect(cleared.patch.hookText).toBeUndefined()
      expect("series" in cleared.patch).toBe(true)
      expect(cleared.patch.series).toBeUndefined()
    }
    const costStore = structuredClone(DEFAULT_STUDIO_DATA)
    upsertProjectCost(costStore, "demo", { aiIterations: 4 })
    expect(costStore.overrides.demo?.cost?.aiIterations).toBe(4)
    upsertProjectCost(costStore, "demo", { aiIterations: null })
    expect(costStore.overrides.demo?.cost?.aiIterations).toBeUndefined()

    // Malformed JSON throws MetricsImportError instead of raw SyntaxError
    expect(() => parseMetricsImport("{bad json")).toThrow(MetricsImportError)
  })

  test("withStudioDataLock and saveStudioData serialize concurrent writes without temp-file races", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-store-lock-"))
    try {
      const dataPath = join(tmp, ".studio-data.json")
      saveStudioData(dataPath, structuredClone(DEFAULT_STUDIO_DATA))

      await Promise.all(
        Array.from({ length: 8 }, (_, idx) =>
          withStudioDataLock(dataPath, async () => {
            const d = loadStudioData(dataPath)
            await new Promise((r) => setTimeout(r, 2))
            upsertProjectOverride(d, `proj-${idx}`, { title: `Project ${idx}`, isDraftOnly: true })
            saveStudioData(dataPath, d)
          })
        )
      )

      const finalData = loadStudioData(dataPath)
      for (let i = 0; i < 8; i++) {
        expect(finalData.overrides[`proj-${i}`]?.title).toBe(`Project ${i}`)
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("Remotion integration validates public assets, parses render progress, builds studio URLs, and bundles UI", async () => {
    // 1. Public asset path validation for staticFile(...)
    const tmp = mkdtempSync(join(tmpdir(), "cm-public-assets-"))
    try {
      const publicDir = join(tmp, "public")
      mkdirSync(join(publicDir, "images"), { recursive: true })
      const okPng = join(publicDir, "images", "logo.png")
      const okWav = join(publicDir, "demo.wav")
      const okJson = join(publicDir, "demo-captions.json")
      const blockedEnv = join(publicDir, ".env")
      const blockedToken = join(publicDir, "tiktok-token.json")
      const blockedTs = join(publicDir, "evil.ts")
      const outside = join(tmp, "outside.png")
      writeFileSync(okPng, "png")
      writeFileSync(okWav, "wav")
      writeFileSync(okJson, "{}")
      writeFileSync(blockedEnv, "SECRET=1")
      writeFileSync(blockedToken, "{}")
      writeFileSync(blockedTs, "export {}")
      writeFileSync(outside, "png")
      const escapedLink = join(publicDir, "escaped.png")
      symlinkSync(outside, escapedLink)

      expect(isAllowedPublicAssetPath(publicDir, okPng)).toBe(true)
      expect(isAllowedPublicAssetPath(publicDir, okWav)).toBe(true)
      expect(isAllowedPublicAssetPath(publicDir, okJson)).toBe(true)
      expect(isAllowedPublicAssetPath(publicDir, blockedEnv)).toBe(false)
      expect(isAllowedPublicAssetPath(publicDir, blockedToken)).toBe(false)
      expect(isAllowedPublicAssetPath(publicDir, blockedTs)).toBe(false)
      expect(isAllowedPublicAssetPath(publicDir, outside)).toBe(false)
      expect(isAllowedPublicAssetPath(publicDir, escapedLink)).toBe(false)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }

    // 2. Structured render progress parsing + render-audio command
    expect(parseJobProgressLine("normal log line")).toBeNull()
    expect(parseJobProgressLine("[PROGRESS] {bad json")).toBeNull()
    const prog = parseJobProgressLine(
      '[PROGRESS] {"stage":"render","pct":58,"stagePct":50,"renderedFrames":900,"encodedFrames":860,"totalFrames":1800,"label":"Rendering 900/1800 frames"}'
    )
    expect(prog).not.toBeNull()
    expect(prog?.stage).toBe("render")
    expect(prog?.pct).toBe(58)
    expect(prog?.renderedFrames).toBe(900)
    expect(prog?.totalFrames).toBe(1800)
    expect(prog?.label).toBe("Rendering 900/1800 frames")

    const clamped = parseJobProgressLine('[PROGRESS] {"stage":"done","pct":145}')
    expect(clamped?.pct).toBe(100)

    const audioCmd = buildCommandArgs({
      repoRoot: REPO_ROOT,
      projectId: "tutorial",
      action: "render-audio",
    })
    expect(audioCmd.args).toEqual(["bun", "run", "render", "tutorial", "--audio"])

    // 3. Remotion Studio status & URL builder
    expect(buildRemotionStudioUrl(3003, "tutorial-vertical")).toBe(
      "http://127.0.0.1:3003/tutorial-vertical"
    )
    const studioStatus = getRemotionStudioStatusSync()
    expect(["stopped", "starting", "running", "error"]).toContain(studioStatus.status)
    expect(studioStatus.port).toBeGreaterThan(0)

    // 4. Studio client bundle builds cleanly with @remotion/player + virtual:local-projects
    const studioDir = resolve(import.meta.dir, "..")
    const js = await buildStudioClientBundle(studioDir, REPO_ROOT)
    expect(js.length).toBeGreaterThan(50_000)
  })

  test("Studio settings persistence, 0600 cloud secrets, and incremental Cloud Storage push/pull sync", async () => {
    // 1. Settings sanitization, clamping & reset
    const data = structuredClone(DEFAULT_STUDIO_DATA)
    const updated = updateStudioSettings(data, {
      general: { defaultStyle: "wireframe", defaultLang: "th", defaultAspect: "1:1" },
      remotion: { studioPort: 3099, defaultMonitorMode: "studio", targetLufs: -16 },
      cloudSync: { enabled: true, provider: "r2", bucket: "my-bucket", prefix: "/studio///" },
    })
    expect(updated.general.defaultStyle).toBe("wireframe")
    expect(updated.general.defaultLang).toBe("th")
    expect(updated.remotion.studioPort).toBe(3099)
    expect(updated.remotion.targetLufs).toBe(-16)
    expect(updated.cloudSync.prefix).toBe("studio")

    const reset = updateStudioSettings(data, {}, true)
    expect(reset.general.defaultStyle).toBe("tech-glow")
    expect(reset.cloudSync.enabled).toBe(false)

    // 2. Sync path & mirror dir security guards
    expect(isSafeSyncRelPath("studio-data.json")).toBe(true)
    expect(isSafeSyncRelPath("projects/demo-video/visuals.js")).toBe(true)
    expect(isSafeSyncRelPath("projects/demo-video/out/demo-video-vertical.mp4")).toBe(true)
    expect(isSafeSyncRelPath("projects/demo-video/.env")).toBe(false)
    expect(isSafeSyncRelPath("projects/.studio-secrets.json")).toBe(false)
    expect(isSafeSyncRelPath("projects/demo-video/tiktok-token.json")).toBe(false)
    expect(isSafeSyncRelPath("../outside.txt")).toBe(false)

    // 3. End-to-end isolated workspace test: secrets + incremental push + skip + pull restore
    const tmp = mkdtempSync(join(tmpdir(), "cm-cloud-sync-"))
    try {
      const fakeRepo = join(tmp, "repo")
      const mirrorDir = join(tmp, "cloud-mirror")
      const projDir = join(fakeRepo, "projects", "demo-clip")
      mkdirSync(join(projDir, "out"), { recursive: true })
      saveStudioData(join(fakeRepo, "projects", ".studio-data.json"), structuredClone(DEFAULT_STUDIO_DATA))
      writeFileSync(join(projDir, "visuals.js"), "window.VIDEOS['demo-clip'] = { duration: 10 }\n")
      writeFileSync(join(projDir, "out", "demo-clip-vertical.mp4"), "FAKE_MP4_BYTES_12345")
      writeFileSync(join(projDir, ".env"), "SUPER_SECRET=should_never_sync\n")

      // Mirror dir cannot overlap projects/
      expect(() => validateLocalMirrorDir(fakeRepo, join(fakeRepo, "projects", "backup"))).toThrow()

      // Save 0600 credentials and verify masked status
      const savedCreds = saveCloudSecrets(fakeRepo, {
        accessKeyId: "AKIA1234567890TEST",
        secretAccessKey: "super-secret-value-xyz",
      })
      expect(savedCreds.source).toBe("secrets-file")
      expect(savedCreds.hasAccessKey).toBe(true)
      expect(savedCreds.hasSecretKey).toBe(true)
      expect(savedCreds.accessKeyPreview).toBe("AKIA••••TEST")
      expect(existsSync(getCloudSecretsPath(fakeRepo))).toBe(true)

      const cloudCfg = {
        ...DEFAULT_CLOUD_SYNC_CONFIG,
        enabled: true,
        provider: "local-mirror" as const,
        localMirrorDir: mirrorDir,
        prefix: "studio-backup",
      }

      // Connection test
      const conn = await testCloudStorageConnection(fakeRepo, cloudCfg)
      expect(conn.ok).toBe(true)
      expect(conn.hasManifest).toBe(false)

      // First push: uploads studio-data.json + visuals.js + mp4, excludes .env and .studio-secrets.json
      const push1 = await pushCloudSync(fakeRepo, cloudCfg)
      expect(push1.entry.ok).toBe(true)
      expect(push1.entry.uploaded).toBe(3)
      expect(push1.uploadedFiles.some((f) => f.includes(".env") || f.includes("secrets"))).toBe(false)
      expect(existsSync(join(mirrorDir, "studio-backup", "manifest.json"))).toBe(true)

      recordCloudSyncRun(data, push1.entry, push1.projectUpdates)
      expect(data.cloudSyncHistory.length).toBe(1)
      expect(data.cloudSyncedProjects["demo-clip"]?.fileCount).toBe(2)

      // Second push with no changes: 0 uploads, 3 skipped via SHA-256 diff
      const push2 = await pushCloudSync(fakeRepo, cloudCfg)
      expect(push2.entry.uploaded).toBe(0)
      expect(push2.entry.skipped).toBe(3)

      // Delete local mp4, then pull from cloud mirror to restore it
      rmSync(join(projDir, "out", "demo-clip-vertical.mp4"))
      expect(existsSync(join(projDir, "out", "demo-clip-vertical.mp4"))).toBe(false)
      const pull1 = await pullCloudSync(fakeRepo, cloudCfg, { projectId: "demo-clip" })
      expect(pull1.entry.ok).toBe(true)
      expect(pull1.entry.downloaded).toBe(1)
      expect(readFileSync(join(projDir, "out", "demo-clip-vertical.mp4"), "utf8")).toBe(
        "FAKE_MP4_BYTES_12345"
      )

      // Clear credentials removes .studio-secrets.json
      saveCloudSecrets(fakeRepo, { clear: true })
      expect(existsSync(getCloudSecretsPath(fakeRepo))).toBe(false)
      expect(getCloudCredentialsStatus(fakeRepo).source).not.toBe("secrets-file")

      // Integration checks return structured rows
      const checks = buildIntegrationChecks(fakeRepo, data)
      expect(checks.some((c) => c.id === "cloud")).toBe(true)
      expect(checks.some((c) => c.id === "gemini")).toBe(true)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})
