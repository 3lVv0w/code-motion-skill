import { describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildGrowthReport } from "../lib/advisor"
import { buildOverallAnalyticsSummary } from "../lib/analytics-summary"
import type { StudioAutoSyncController, StudioEventBus } from "../lib/auto-sync"
import { buildCostSummary, DEFAULT_COST_RATES } from "../lib/cost"
import {
  buildMonthlyUsageSummary,
  checkMonthlyVideoCreationAllowed,
  formatMonthlyResetCountdown,
  formatMonthlyUsageCsv,
  getMonthKey,
  getMonthlyCycleBounds,
} from "../lib/monthly-usage"
import { buildServiceBudgetSummary, DEFAULT_SERVICE_BUDGET_SETTINGS } from "../lib/services-budget"
import { getAllChannelSyncStates } from "../lib/social-sync"
import {
  DEFAULT_STUDIO_DATA,
  loadStudioData,
  saveStudioData,
  updateServiceBudgetSettings,
  upsertProjectOverride,
  upsertServiceBudgetItem,
} from "../lib/store"
import type { ProjectRecord, ServiceBudgetSettings } from "../lib/types"
import { handleBudgetAndCostRoutes } from "../routes/budget-costs"
import type { StudioContext } from "../routes/context"
import { handleGrowthRoutes } from "../routes/growth"
import { handleProjectRoutes } from "../routes/projects"

function makeTempContext(repoRoot: string): StudioContext {
  const dataPath = join(repoRoot, "projects", ".studio-data.json")
  mkdirSync(join(repoRoot, "studio"), { recursive: true })
  mkdirSync(join(repoRoot, "projects"), { recursive: true })
  mkdirSync(join(repoRoot, "examples", "tutorial", "public"), { recursive: true })
  mkdirSync(join(repoRoot, "examples", "tutorial", "src", "videos"), { recursive: true })

  return {
    studioDir: join(repoRoot, "studio"),
    repoRoot,
    tutorialRoot: join(repoRoot, "examples", "tutorial"),
    publicDir: join(repoRoot, "examples", "tutorial", "public"),
    fontsDir: join(repoRoot, "examples", "tutorial", "public"),
    dataPath,
    host: "127.0.0.1",
    port: 4310,
    getClientJs: async () => "",
    getTikTokRedirectUri: () => "http://127.0.0.1:4310/api/oauth/tiktok/callback",
    getGoogleDriveRedirectUri: () => "http://127.0.0.1:4310/api/oauth/google-drive/callback",
    getMetaRedirectUri: () => "http://127.0.0.1:4310/api/meta/callback",
    eventBus: {} as StudioEventBus,
    autoSync: {
      getStatus: () => ({
        sseClients: 0,
        workspaceWatch: { enabled: false, running: false, watchedDirs: 0, lastRunAt: undefined },
        socialSync: { enabled: false, running: false },
        creditsTokensSync: { enabled: false, running: false },
        cloudPull: { enabled: false, running: false },
      }),
      notifyStateChanged: () => {},
    } as unknown as StudioAutoSyncController,
  }
}

function makeMockProject(overrides: Partial<ProjectRecord> & { id: string }): ProjectRecord {
  const nowIso = new Date(2026, 11, 15, 10, 0, 0).toISOString()
  return {
    title: overrides.id,
    topic: overrides.id,
    source: "local",
    status: "draft",
    statusSource: "manual",
    style: "tech-glow",
    styleName: "Tech Glow HUD",
    wave: "Wave E",
    lang: "en",
    beatCount: 4,
    beats: [],
    tags: [],
    notes: "",
    priority: "medium",
    targetPlatforms: ["yt", "tt", "ig"],
    checklist: {
      hook3s: false,
      staticCodeClean: false,
      lintClean: false,
      audioNormalized: false,
      captionsSynced: false,
      thumbnailReady: false,
      ctaAndSeries: false,
      syntheticDisclosureReviewed: false,
      originalVoiceAndScript: false,
      channelUnique: false,
    },
    capabilities: {
      hasVisuals: false,
      hasScore: false,
      hasTiming: false,
      hasNarration: false,
      hasVoice: false,
      hasCaptions: false,
      hasSrt: false,
      hasSocial: false,
      hasStoryboard: false,
      hasExplainer: false,
      hasThumb: false,
      hasVerticalCover: false,
      hasTiktokKit: false,
      hasCreatorOverlay: false,
      hasLayoutZones: false,
      hasSfx: false,
      lintStatus: "none",
      lintIssueCount: 0,
    },
    media: { mp4s: [], stills: [] },
    pipelineUploads: {},
    performance: {},
    snapshots: [],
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
    cost: {
      totalUsd: 0,
      fullTotalUsd: 0,
      apiOnlyUsd: 0,
      voiceoverUsd: 0,
      musicUsd: 0,
      aiUsd: 0,
      renderUsd: 0,
      customUsd: 0,
      voiceEngine: "none",
      voiceChars: 0,
      voiceRuns: 0,
      musicProvider: "none",
      musicRuns: 0,
      aiProvider: "none",
      aiIterations: 0,
      tokenSource: "none",
      inputTokens: 0,
      outputTokens: 0,
      cachedInputTokens: 0,
      totalTokens: 0,
      estimatedInputTokens: 0,
      estimatedOutputTokens: 0,
      tokenEvents: [],
      renderedFrames: 0,
      costPerMinuteUsd: null,
      costPer1kViewsUsd: null,
      costPerFollowerUsd: null,
      hasOverrides: false,
      items: [],
      customItems: [],
    },
    createdAt: nowIso,
    updatedAt: nowIso,
    ...overrides,
  }
}

async function callRoute(
  handler: typeof handleProjectRoutes,
  ctx: StudioContext,
  method: string,
  path: string,
  body?: unknown
) {
  const url = new URL(`http://127.0.0.1:4310${path}`)
  const req = new Request(url.toString(), {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Studio-Request": "1",
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  const res = await handler(req, url, ctx)
  if (!res) throw new Error(`Expected route ${method} ${path} to be handled`)
  return { status: res.status, data: (await res.json()) as Record<string, any> }
}

describe("Monthly Video Budget Cap & Monthly Usage Analytics", () => {
  test("computes local calendar bounds, year-end rollover countdown, and excludes canonical examples", () => {
    const dec31 = new Date(2026, 11, 31, 14, 0, 0, 0)
    const bounds = getMonthlyCycleBounds(dec31)
    expect(bounds.currentMonthKey).toBe("2026-12")
    expect(bounds.currentMonthLabel).toBe("Dec 2026")
    expect(bounds.nextResetDateLabel).toBe("Jan 1, 2027")
    expect(bounds.daysUntilReset).toBe(0)
    expect(bounds.hoursUntilReset).toBe(10)
    expect(formatMonthlyResetCountdown(bounds)).toBe("Resets Jan 1, 2027 (10h left)")

    const decProjects: ProjectRecord[] = [
      makeMockProject({
        id: "canonical-tutorial",
        source: "canonical",
        status: "published",
        createdAt: new Date(2026, 11, 10, 9, 0, 0).toISOString(),
        cost: {
          ...makeMockProject({ id: "x" }).cost,
          totalUsd: 100,
        },
      }),
      makeMockProject({
        id: "user-dec-1",
        source: "local",
        status: "published",
        createdAt: new Date(2026, 11, 5, 11, 0, 0).toISOString(),
        totals: { ...makeMockProject({ id: "x" }).totals, views: 1500, followersGained: 25 },
        cost: {
          ...makeMockProject({ id: "x" }).cost,
          totalUsd: 2.5,
          apiOnlyUsd: 2.0,
          voiceoverUsd: 1.5,
          aiUsd: 0.5,
          renderUsd: 0.5,
          totalTokens: 12_000,
        },
      }),
      makeMockProject({
        id: "user-nov-1",
        source: "draft-only",
        status: "draft",
        createdAt: new Date(2026, 10, 12, 11, 0, 0).toISOString(),
        cost: {
          ...makeMockProject({ id: "x" }).cost,
          totalUsd: 1.0,
          apiOnlyUsd: 1.0,
          aiUsd: 1.0,
          totalTokens: 5_000,
        },
      }),
    ]

    const summary = buildMonthlyUsageSummary(
      decProjects,
      { ...DEFAULT_SERVICE_BUDGET_SETTINGS, monthlyVideoCap: 2, totalBudgetUsd: 50 },
      dec31
    )

    expect(summary.videosUsedThisMonth).toBe(1)
    expect(summary.videosRemainingThisMonth).toBe(1)
    expect(summary.spendUsedThisMonthUsd).toBe(2.5)
    expect(summary.creationLocked).toBe(false)
    expect(summary.months.length).toBeGreaterThanOrEqual(6)
    expect(summary.currentMonth.monthKey).toBe("2026-12")
    expect(summary.currentMonth.projects.map((p) => p.id)).toEqual(["user-dec-1"])

    const novBucket = summary.months.find((m) => m.monthKey === "2026-11")
    expect(novBucket?.videosCreated).toBe(1)
    expect(novBucket?.totalSpendUsd).toBe(1)

    expect(summary.totals.totalVideos).toBe(2)
    expect(summary.totals.totalSpendUsd).toBe(3.5)
    expect(summary.totals.totalTokens).toBe(17_000)

    const csv = formatMonthlyUsageCsv(summary)
    const lines = csv.split("\n")
    expect(lines[0]).toContain("monthKey,label,videosCreated,videoCap")
    expect(lines[1]).toContain("2026-12")
  })

  test("enforces video-cap and optional spend-cap, and automatically unlocks on monthly reset", () => {
    const dec20 = new Date(2026, 11, 20, 10, 0, 0, 0)
    const jan01 = new Date(2027, 0, 1, 0, 5, 0, 0)

    const twoVideos = [
      makeMockProject({
        id: "vid-1",
        createdAt: new Date(2026, 11, 2, 10, 0, 0).toISOString(),
        cost: { ...makeMockProject({ id: "x" }).cost, totalUsd: 4.5 },
      }),
      makeMockProject({
        id: "vid-2",
        createdAt: new Date(2026, 11, 14, 10, 0, 0).toISOString(),
        cost: { ...makeMockProject({ id: "x" }).cost, totalUsd: 5.5 },
      }),
    ]

    const capSettings: Partial<ServiceBudgetSettings> = {
      ...DEFAULT_SERVICE_BUDGET_SETTINGS,
      monthlyVideoCap: 2,
      totalBudgetUsd: 10,
      enforceMonthlySpendCap: false,
    }

    // 1. Video cap reached in Dec 2026 -> creation locked
    const lockedDec = checkMonthlyVideoCreationAllowed(twoVideos, capSettings, dec20)
    expect(lockedDec.allowed).toBe(false)
    expect(lockedDec.summary.lockReasons).toEqual(["video-cap"])
    expect(lockedDec.message).toContain("2/2 videos")
    expect(lockedDec.message).toContain("Jan 1, 2027")

    // 2. Advances to Jan 1, 2027 -> automatic monthly reset unlocks creation while preserving Dec history
    const unlockedJan = checkMonthlyVideoCreationAllowed(twoVideos, capSettings, jan01)
    expect(unlockedJan.allowed).toBe(true)
    expect(unlockedJan.summary.currentMonthKey).toBe("2027-01")
    expect(unlockedJan.summary.videosUsedThisMonth).toBe(0)
    expect(unlockedJan.summary.videosRemainingThisMonth).toBe(2)
    expect(unlockedJan.summary.creationLocked).toBe(false)
    const decHistory = unlockedJan.summary.months.find((m) => m.monthKey === "2026-12")
    expect(decHistory?.videosCreated).toBe(2)
    expect(decHistory?.totalSpendUsd).toBe(10)

    // 3. Optional USD spend cap enforcement (video cap unlimited, spend cap $10 enforced)
    const spendAdvisory = checkMonthlyVideoCreationAllowed(
      twoVideos,
      { ...DEFAULT_SERVICE_BUDGET_SETTINGS, monthlyVideoCap: null, totalBudgetUsd: 10, enforceMonthlySpendCap: false },
      dec20
    )
    expect(spendAdvisory.allowed).toBe(true)

    const spendEnforced = checkMonthlyVideoCreationAllowed(
      twoVideos,
      { ...DEFAULT_SERVICE_BUDGET_SETTINGS, monthlyVideoCap: null, totalBudgetUsd: 10, enforceMonthlySpendCap: true },
      dec20
    )
    expect(spendEnforced.allowed).toBe(false)
    expect(spendEnforced.summary.lockReasons).toEqual(["spend-cap"])
    expect(spendEnforced.message).toContain("spend cap reached")
  })

  test("store updateServiceBudgetSettings preserves and clears monthlyVideoCap cleanly", () => {
    const data = structuredClone(DEFAULT_STUDIO_DATA)
    const setCap = updateServiceBudgetSettings(data, {
      monthlyVideoCap: 8,
      enforceMonthlySpendCap: true,
    })
    expect(setCap.monthlyVideoCap).toBe(8)
    expect(setCap.enforceMonthlySpendCap).toBe(true)

    // Unrelated update keeps monthlyVideoCap intact
    const keepCap = updateServiceBudgetSettings(data, { totalBudgetUsd: 75 })
    expect(keepCap.monthlyVideoCap).toBe(8)
    expect(keepCap.totalBudgetUsd).toBe(75)

    // Explicit null clears cap to unlimited
    const clearedCap = updateServiceBudgetSettings(data, {
      monthlyVideoCap: null,
      enforceMonthlySpendCap: false,
    })
    expect(clearedCap.monthlyVideoCap).toBeNull()
    expect(clearedCap.enforceMonthlySpendCap).toBe(false)
  })

  test("HTTP routes enforce monthly budget cap on POST /api/projects, /api/ideas/promote, and generate action", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-monthly-cap-routes-"))
    try {
      const ctx = makeTempContext(tmp)

      // Add a canonical tutorial project to verify it does NOT consume the user's monthly quota
      const canonicalDir = join(tmp, "examples", "tutorial", "src", "videos", "sample-canonical")
      mkdirSync(canonicalDir, { recursive: true })
      writeFileSync(join(canonicalDir, "visuals.js"), "window.VIDEOS = {};\n")

      // Configure monthlyVideoCap = 2 via PATCH /api/services/budget
      const patchCap = await callRoute(handleBudgetAndCostRoutes, ctx, "PATCH", "/api/services/budget", {
        monthlyVideoCap: 2,
      })
      expect(patchCap.status).toBe(200)
      expect(patchCap.data.monthlyUsage.monthlyVideoCap).toBe(2)
      expect(patchCap.data.monthlyUsage.videosUsedThisMonth).toBe(0)
      expect(patchCap.data.monthlyUsage.creationLocked).toBe(false)

      // Create video 1 & video 2 -> succeeds (201)
      const create1 = await callRoute(handleProjectRoutes, ctx, "POST", "/api/projects", {
        id: "cap-vid-1",
        title: "First Monthly Video",
      })
      expect(create1.status).toBe(201)
      expect(create1.data.state.monthlyUsage.videosUsedThisMonth).toBe(1)
      expect(create1.data.state.monthlyUsage.creationLocked).toBe(false)

      const create2 = await callRoute(handleProjectRoutes, ctx, "POST", "/api/projects", {
        id: "cap-vid-2",
        title: "Second Monthly Video",
      })
      expect(create2.status).toBe(201)
      expect(create2.data.state.monthlyUsage.videosUsedThisMonth).toBe(2)
      expect(create2.data.state.monthlyUsage.videosRemainingThisMonth).toBe(0)
      expect(create2.data.state.monthlyUsage.creationLocked).toBe(true)

      // Attempt video 3 via POST /api/projects -> blocked 403
      const blockedCreate = await callRoute(handleProjectRoutes, ctx, "POST", "/api/projects", {
        id: "cap-vid-3",
        title: "Third Monthly Video",
      })
      expect(blockedCreate.status).toBe(403)
      expect(blockedCreate.data.code).toBe("MONTHLY_BUDGET_CAP_REACHED")
      expect(blockedCreate.data.monthlyUsage.creationLocked).toBe(true)
      expect(loadStudioData(ctx.dataPath).overrides["cap-vid-3"]).toBeUndefined()

      // Attempt idea promotion via POST /api/ideas/promote -> blocked 403
      const blockedPromote = await callRoute(handleGrowthRoutes, ctx, "POST", "/api/ideas/promote", {
        idea: {
          id: "idea-1",
          title: "Promoted Idea Video",
          hook: "Hook",
          pillar: "Tech",
          style: "tech-glow",
          styleName: "Tech Glow HUD",
          lang: "en",
          targetDurationSec: 45,
          rationale: "Why",
          followerAngle: "Angle",
          viralScore: 80,
          followerScore: 85,
          source: "heuristic",
          platforms: ["yt", "tt"],
        },
        scaffold: false,
      })
      expect(blockedPromote.status).toBe(403)
      expect(blockedPromote.data.code).toBe("MONTHLY_BUDGET_CAP_REACHED")
      expect(loadStudioData(ctx.dataPath).overrides["promoted-idea-video"]).toBeUndefined()

      // Attempt brand-new generate action via POST /api/projects/:id/actions -> blocked 403
      const blockedAction = await callRoute(
        handleProjectRoutes,
        ctx,
        "POST",
        "/api/projects/brand-new-gen/actions",
        { action: "generate", topic: "Blocked Generate" }
      )
      expect(blockedAction.status).toBe(403)
      expect(blockedAction.data.code).toBe("MONTHLY_BUDGET_CAP_REACHED")

      // Editing an existing project while locked still works
      const patchExisting = await callRoute(handleProjectRoutes, ctx, "PATCH", "/api/projects/cap-vid-1", {
        notes: "Updated notes while monthly cap is reached",
      })
      expect(patchExisting.status).toBe(200)

      // GET /api/monthly-usage returns the locked state
      const getUsage = await callRoute(handleBudgetAndCostRoutes, ctx, "GET", "/api/monthly-usage")
      expect(getUsage.status).toBe(200)
      expect(getUsage.data.monthlyUsage.creationLocked).toBe(true)
      expect(getUsage.data.monthlyUsage.videosUsedThisMonth).toBe(2)

      // Increasing cap or resetting to null unlocks creation
      const raiseCap = await callRoute(handleBudgetAndCostRoutes, ctx, "PATCH", "/api/services/budget", {
        monthlyVideoCap: 3,
      })
      expect(raiseCap.status).toBe(200)
      expect(raiseCap.data.monthlyUsage.creationLocked).toBe(false)

      const create3 = await callRoute(handleProjectRoutes, ctx, "POST", "/api/projects", {
        id: "cap-vid-3",
        title: "Third Monthly Video",
      })
      expect(create3.status).toBe(201)
      expect(create3.data.state.monthlyUsage.videosUsedThisMonth).toBe(3)
      expect(create3.data.state.monthlyUsage.creationLocked).toBe(true)

      // Backdate a project to previous month (day 15 avoids 31->30 month overflow) -> frees up current month slot
      const data = loadStudioData(ctx.dataPath)
      const now = new Date()
      const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 15, 12, 0, 0)
      data.overrides["cap-vid-1"]!.createdAt = prevMonthDate.toISOString()
      saveStudioData(ctx.dataPath, data)

      const afterReset = await callRoute(handleBudgetAndCostRoutes, ctx, "GET", "/api/monthly-usage")
      expect(afterReset.status).toBe(200)
      expect(afterReset.data.monthlyUsage.videosUsedThisMonth).toBe(2)
      expect(afterReset.data.monthlyUsage.creationLocked).toBe(false)

      // Suppress unused DEFAULT_COST_RATES warning if any
      expect(DEFAULT_COST_RATES.currency).toBe("USD")
      expect(getMonthKey(new Date(2026, 0, 15))).toBe("2026-01")
      void upsertProjectOverride
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("auto-resets monthly service usage & credits on Jan 1 00:00 local time while preserving Dec 2026 analytics", () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-jan1-reset-"))
    try {
      const dec15Iso = new Date(2026, 11, 15, 14, 0, 0, 0).toISOString()
      const dec20Iso = new Date(2026, 11, 20, 10, 0, 0, 0).toISOString()
      const dec31Late = new Date(2026, 11, 31, 23, 55, 0, 0)
      const jan01Early = new Date(2027, 0, 1, 0, 5, 0, 0)
      const jan02Iso = new Date(2027, 0, 2, 11, 0, 0, 0).toISOString()

      const data = structuredClone(DEFAULT_STUDIO_DATA)
      // Configure total GCP grant on Gemini alongside monthly services
      upsertServiceBudgetItem(data, "gemini", {
        billingCycle: "total",
        monthlyBudgetUsd: 40,
        creditUnit: "usd",
        totalCredits: 310,
      })
      // Stale Dec 2026 manual offsets & cached ElevenLabs live snapshot
      data.serviceBudget!.services.paxa = {
        ...data.serviceBudget!.services.paxa!,
        usedCreditsManualOffset: 500,
        usedUsdManualOffset: 0.5,
        updatedAt: dec20Iso,
      }
      data.serviceBudget!.services.elevenlabs = {
        ...data.serviceBudget!.services.elevenlabs!,
        liveTotalCredits: 30_000,
        liveUsedCredits: 7_500,
        liveRemainingCredits: 22_500,
        liveSyncedAt: dec20Iso,
        liveNextResetAt: new Date(2027, 0, 1, 0, 0, 0, 0).toISOString(),
        updatedAt: dec20Iso,
      }

      const decCostBase = makeMockProject({ id: "x" }).cost
      const decProjectA = makeMockProject({
        id: "dec-horoscope-1",
        status: "published",
        createdAt: dec15Iso,
        updatedAt: dec20Iso,
        totals: {
          ...makeMockProject({ id: "x" }).totals,
          views: 4200,
          likes: 180,
          comments: 14,
          followersGained: 32,
          platformsPublished: ["yt"],
        },
        cost: {
          ...decCostBase,
          totalUsd: 12.6,
          fullTotalUsd: 12.6,
          apiOnlyUsd: 12.0,
          voiceoverUsd: 1.0,
          musicUsd: 0.05,
          aiUsd: 11.0,
          renderUsd: 0.15,
          customUsd: 0.4,
          voiceEngine: "elevenlabs",
          voiceChars: 5000,
          voiceRuns: 1,
          musicProvider: "suno",
          musicRuns: 1,
          aiProvider: "anthropic",
          totalTokens: 200_000,
          tokenEvents: [
            {
              id: "ev-dec-ant",
              at: dec15Iso,
              source: "api",
              stage: "visuals",
              provider: "anthropic",
              model: "claude-sonnet-4-20250514",
              inputTokens: 150_000,
              outputTokens: 50_000,
              cachedInputTokens: 0,
              costUsd: 11.0,
            },
          ],
        },
      })

      const decProjectB = makeMockProject({
        id: "dec-gemini-1",
        status: "published",
        createdAt: dec15Iso,
        updatedAt: dec20Iso,
        totals: {
          ...makeMockProject({ id: "x" }).totals,
          views: 1800,
          likes: 60,
          followersGained: 12,
          platformsPublished: ["yt"],
        },
        cost: {
          ...decCostBase,
          totalUsd: 2.5,
          fullTotalUsd: 2.5,
          apiOnlyUsd: 2.5,
          aiUsd: 2.5,
          aiProvider: "gemini",
          totalTokens: 500_000,
          tokenEvents: [
            {
              id: "ev-dec-gem",
              at: dec15Iso,
              source: "api",
              stage: "generate",
              provider: "gemini",
              model: "gemini-3.5-flash-lite",
              inputTokens: 400_000,
              outputTokens: 100_000,
              cachedInputTokens: 0,
              costUsd: 2.5,
            },
          ],
        },
      })

      const projects = [decProjectA, decProjectB]
      const costSummary = buildCostSummary(projects)

      // 1. Before midnight on Dec 31, 2026: Dec usage and credits are active
      const decBudget = buildServiceBudgetSummary(
        tmp,
        projects,
        costSummary,
        DEFAULT_COST_RATES,
        data.serviceBudget,
        {},
        dec31Late
      )
      expect(decBudget.activeCycleStartDate).toBe("2026-12-01")
      expect(decBudget.nextResetDateLabel).toBe("Jan 1, 2027")
      expect(decBudget.totalSpentUsd).toBeCloseTo(15.6, 2) // 12.6 + 2.5 + 0.5 Paxa Dec offset
      expect(decBudget.services.find((s) => s.id === "anthropic")?.usedCredits).toBeCloseTo(11.0, 2)
      expect(decBudget.services.find((s) => s.id === "elevenlabs")?.usedCredits).toBe(7500)
      expect(decBudget.services.find((s) => s.id === "elevenlabs")?.source).toBe("live-api")
      expect(decBudget.services.find((s) => s.id === "paxa")?.usedCredits).toBe(500)
      expect(decBudget.services.find((s) => s.id === "suno")?.usedCredits).toBe(10)

      // 2. After midnight on Jan 1, 2027: monthly budget & monthly credits reset to 0 while total grant stays cumulative
      const janBudget = buildServiceBudgetSummary(
        tmp,
        projects,
        costSummary,
        DEFAULT_COST_RATES,
        data.serviceBudget,
        {},
        jan01Early
      )
      expect(janBudget.activeCycleStartDate).toBe("2027-01-01")
      expect(janBudget.nextResetDateLabel).toBe("Feb 1, 2027")
      expect(janBudget.totalSpentUsd).toBe(0)
      expect(janBudget.remainingBudgetUsd).toBe(50)
      expect(janBudget.budgetUsedPct).toBe(0)
      expect(janBudget.totalTrackedApiUsd).toBe(0)
      expect(janBudget.totalTrackedFullUsd).toBe(0)

      const janEl = janBudget.services.find((s) => s.id === "elevenlabs")!
      expect(janEl.usedCredits).toBe(0)
      expect(janEl.remainingCredits).toBe(30_000)
      expect(janEl.totalSpendUsd).toBe(0)
      expect(janEl.source).toBe("manual")

      const janPaxa = janBudget.services.find((s) => s.id === "paxa")!
      expect(janPaxa.usedCredits).toBe(0)
      expect(janPaxa.remainingCredits).toBe(10_000)
      expect(janPaxa.totalSpendUsd).toBe(0)

      const janAnt = janBudget.services.find((s) => s.id === "anthropic")!
      expect(janAnt.usedCredits).toBe(0)
      expect(janAnt.remainingCredits).toBe(20)
      expect(janAnt.totalSpendUsd).toBe(0)

      const janSuno = janBudget.services.find((s) => s.id === "suno")!
      expect(janSuno.usedCredits).toBe(0)
      expect(janSuno.remainingCredits).toBe(2500)
      expect(janSuno.totalSpendUsd).toBe(0)

      // Gemini has billingCycle: "total" ($310 GCP grant) -> monthly spend resets to $0, cumulative credit pool stays $307.50 / $310
      const janGem = janBudget.services.find((s) => s.id === "gemini")!
      expect(janGem.totalSpendUsd).toBe(0)
      expect(janGem.remainingBudgetUsd).toBe(40)
      expect(janGem.usedCredits).toBeCloseTo(2.5, 4)
      expect(janGem.remainingCredits).toBeCloseTo(307.5, 4)

      // 3. Explicit cycleStartDate scopes even "total" pool when requested
      const explicitScoped = buildServiceBudgetSummary(
        tmp,
        projects,
        costSummary,
        DEFAULT_COST_RATES,
        { ...data.serviceBudget!, cycleStartDate: "2027-01-01" },
        {},
        jan01Early
      )
      expect(explicitScoped.services.find((s) => s.id === "gemini")?.usedCredits).toBe(0)
      expect(explicitScoped.services.find((s) => s.id === "gemini")?.remainingCredits).toBe(310)

      // 4. Bumping updatedAt in Jan 2027 (social sync) does NOT re-bill Dec 2026 project; only a Jan 2027 token event counts
      const syncedDecProject = {
        ...decProjectA,
        updatedAt: jan02Iso,
        cost: {
          ...decProjectA.cost,
          aiUsd: 11.75,
          totalUsd: 13.35,
          fullTotalUsd: 13.35,
          apiOnlyUsd: 12.75,
          tokenEvents: [
            ...decProjectA.cost.tokenEvents,
            {
              id: "ev-jan-ant",
              at: jan02Iso,
              source: "api" as const,
              stage: "fix" as const,
              provider: "anthropic" as const,
              model: "claude-sonnet-4-20250514",
              inputTokens: 10_000,
              outputTokens: 5_000,
              cachedInputTokens: 0,
              costUsd: 0.75,
            },
          ],
        },
      }
      const janAfterSync = buildServiceBudgetSummary(
        tmp,
        [syncedDecProject, decProjectB],
        buildCostSummary([syncedDecProject, decProjectB]),
        DEFAULT_COST_RATES,
        data.serviceBudget,
        {},
        new Date(2027, 0, 2, 12, 0, 0, 0)
      )
      expect(janAfterSync.totalSpentUsd).toBeCloseTo(0.75, 4)
      expect(janAfterSync.totalTrackedApiUsd).toBeCloseTo(0.75, 4)
      expect(janAfterSync.services.find((s) => s.id === "anthropic")?.usedCredits).toBeCloseTo(0.75, 4)
      expect(janAfterSync.services.find((s) => s.id === "elevenlabs")?.usedCredits).toBe(0)

      // 5. Analytics remain 100% preserved across the Jan 1 rollover
      const janMonthlyUsage = buildMonthlyUsageSummary(projects, data.serviceBudget, jan01Early)
      const decBucket = janMonthlyUsage.months.find((m) => m.monthKey === "2026-12")!
      expect(decBucket.videosCreated).toBe(2)
      expect(decBucket.totalSpendUsd).toBeCloseTo(15.1, 2)
      expect(decBucket.totalViews).toBe(6000)
      expect(decBucket.totalFollowersGained).toBe(44)
      expect(janMonthlyUsage.videosUsedThisMonth).toBe(0)
      expect(janMonthlyUsage.totals.totalVideos).toBe(2)
      expect(janMonthlyUsage.totals.totalSpendUsd).toBeCloseTo(15.1, 2)
      expect(janMonthlyUsage.totals.totalTokens).toBe(700_000)

      const growth = buildGrowthReport(tmp, projects, data)
      const channels = getAllChannelSyncStates(tmp, data)
      const overall = buildOverallAnalyticsSummary({
        projects,
        growth,
        serviceBudget: janBudget,
        channels,
        goals: data.channelGoals,
      })
      expect(overall.reach.totalViews).toBe(6000)
      expect(overall.reach.totalFollowersGained).toBe(44)
      expect(overall.economics.totalCostUsd).toBeCloseTo(15.1, 2)
      expect(overall.economics.remainingBudgetUsd).toBe(50)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("regression guards: clearing cycleStartDate, cross-month tokenEvents spend lock, mid-month liveNextResetAt, and atomic generate cap reservation", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-monthly-regress-"))
    try {
      const ctx = makeTempContext(tmp)

      // 1. Setting and clearing cycleStartDate via PATCH /api/services/budget
      const setCycle = await callRoute(handleBudgetAndCostRoutes, ctx, "PATCH", "/api/services/budget", {
        cycleStartDate: "2027-01-05",
      })
      expect(setCycle.status).toBe(200)
      expect(setCycle.data.serviceBudget.config.cycleStartDate).toBe("2027-01-05")

      const clearCycle = await callRoute(handleBudgetAndCostRoutes, ctx, "PATCH", "/api/services/budget", {
        cycleStartDate: "",
      })
      expect(clearCycle.status).toBe(200)
      expect(clearCycle.data.serviceBudget.config.cycleStartDate).toBeUndefined()

      // 2. Cross-month tokenEvents count toward the event's month spend & enforceMonthlySpendCap
      const dec15Iso = new Date(2026, 11, 15, 10, 0, 0, 0).toISOString()
      const jan02Iso = new Date(2027, 0, 2, 11, 0, 0, 0).toISOString()
      const jan02Now = new Date(2027, 0, 2, 14, 0, 0, 0)
      const baseCost = makeMockProject({ id: "x" }).cost
      const crossMonthProject = makeMockProject({
        id: "cross-month-proj",
        createdAt: dec15Iso,
        updatedAt: jan02Iso,
        cost: {
          ...baseCost,
          voiceoverUsd: 1.0,
          aiUsd: 10.0,
          totalUsd: 11.0,
          apiOnlyUsd: 11.0,
          totalTokens: 150_000,
          tokenEvents: [
            {
              id: "ev-dec",
              at: dec15Iso,
              source: "api",
              stage: "generate",
              provider: "anthropic",
              model: "claude-sonnet-4-20250514",
              inputTokens: 80_000,
              outputTokens: 20_000,
              cachedInputTokens: 0,
              costUsd: 4.0,
            },
            {
              id: "ev-jan",
              at: jan02Iso,
              source: "api",
              stage: "fix",
              provider: "anthropic",
              model: "claude-sonnet-4-20250514",
              inputTokens: 40_000,
              outputTokens: 10_000,
              cachedInputTokens: 0,
              costUsd: 6.0,
            },
          ],
        },
      })

      const crossSummary = buildMonthlyUsageSummary(
        [crossMonthProject],
        { ...DEFAULT_SERVICE_BUDGET_SETTINGS, totalBudgetUsd: 5, enforceMonthlySpendCap: true },
        jan02Now
      )
      const decBucket = crossSummary.months.find((m) => m.monthKey === "2026-12")!
      expect(decBucket.videosCreated).toBe(1)
      expect(decBucket.totalSpendUsd).toBeCloseTo(5.0, 4) // 1.0 voiceover + 4.0 Dec AI
      expect(decBucket.totalTokens).toBe(100_000)

      expect(crossSummary.currentMonth.monthKey).toBe("2027-01")
      expect(crossSummary.currentMonth.videosCreated).toBe(0)
      expect(crossSummary.spendUsedThisMonthUsd).toBeCloseTo(6.0, 4)
      expect(crossSummary.currentMonth.totalTokens).toBe(50_000)
      expect(crossSummary.creationLocked).toBe(true)
      expect(crossSummary.lockReasons).toEqual(["spend-cap"])

      // 3. Mid-month liveNextResetAt stays live-api across Jan 1 rollover until its actual reset date
      const data = structuredClone(DEFAULT_STUDIO_DATA)
      data.serviceBudget!.services.elevenlabs = {
        ...data.serviceBudget!.services.elevenlabs!,
        liveTotalCredits: 30_000,
        liveUsedCredits: 7_500,
        liveRemainingCredits: 22_500,
        liveSyncedAt: dec15Iso,
        liveNextResetAt: new Date(2027, 0, 15, 0, 0, 0, 0).toISOString(),
        updatedAt: dec15Iso,
      }
      const midMonthBudget = buildServiceBudgetSummary(
        tmp,
        [],
        buildCostSummary([]),
        DEFAULT_COST_RATES,
        data.serviceBudget,
        {},
        jan02Now
      )
      const elRow = midMonthBudget.services.find((s) => s.id === "elevenlabs")!
      expect(elRow.source).toBe("live-api")
      expect(elRow.usedCredits).toBe(7_500)
      expect(elRow.remainingCredits).toBe(22_500)

      // 4. POST /api/projects/:id/actions (generate) atomically reserves slot when cap=1
      await callRoute(handleBudgetAndCostRoutes, ctx, "PATCH", "/api/services/budget", {
        monthlyVideoCap: 1,
        enforceMonthlySpendCap: false,
      })
      const genFirst = await callRoute(
        handleProjectRoutes,
        ctx,
        "POST",
        "/api/projects/gen-atomic-1/actions",
        { action: "generate", topic: "Atomic Gen 1" }
      )
      expect(genFirst.status).toBe(202)
      expect(loadStudioData(ctx.dataPath).overrides["gen-atomic-1"]).toBeDefined()

      const genSecond = await callRoute(
        handleProjectRoutes,
        ctx,
        "POST",
        "/api/projects/gen-atomic-2/actions",
        { action: "generate", topic: "Atomic Gen 2" }
      )
      expect(genSecond.status).toBe(403)
      expect(genSecond.data.code).toBe("MONTHLY_BUDGET_CAP_REACHED")
      expect(loadStudioData(ctx.dataPath).overrides["gen-atomic-2"]).toBeUndefined()

      // Allow spawned nonexistent-script child process from genFirst to exit before removing tmp
      await new Promise((r) => setTimeout(r, 80))
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})
