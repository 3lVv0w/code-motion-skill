import { join, resolve } from "node:path"
import { buildStudioClientBundle } from "./lib/bundler"
import {
  getLocalTtsStatus,
  isLocalTtsInstalled,
  startLocalTtsServer,
  stopLocalTtsServer,
  stopLocalTtsServerAsync,
} from "./lib/local-tts"
import { loadWorkspaceEnv } from "./lib/metrics"
import { stopRemotionStudio } from "./lib/remotion-studio"
import { scanAllProjects } from "./lib/scanner"
import { isAllowedHostHeader, validateMutatingRequest } from "./lib/server-helpers"
import { getAllChannelSyncStates, syncSocialChannel } from "./lib/social-sync"
import { getStudioDataPath, loadStudioData, saveStudioData, withStudioDataLock } from "./lib/store"
import type { SocialChannelPlatform } from "./lib/types"
import { SOCIAL_CHANNEL_PLATFORMS } from "./lib/types"
import { handleBudgetAndCostRoutes } from "./routes/budget-costs"
import { handleChannelRoutes } from "./routes/channels"
import {
  BadRequestError,
  jsonResponse,
  mergeChannelSyncResult,
  type RouteHandler,
  type StudioContext,
} from "./routes/context"
import { handleGrowthRoutes } from "./routes/growth"
import { handleLocalTtsRoutes } from "./routes/local-tts"
import { handleOAuthRoutes } from "./routes/oauth"
import { handleProjectRoutes } from "./routes/projects"
import { handleRuntimeRoutes } from "./routes/runtime"
import { handleSettingsAndCloudRoutes } from "./routes/settings-cloud"
import { handlePublicFallbackRoute, handleStaticRoutes } from "./routes/static"

const STUDIO_DIR = import.meta.dir
const REPO_ROOT = resolve(STUDIO_DIR, "..")
const TUTORIAL_ROOT = join(REPO_ROOT, "examples", "tutorial")
const PUBLIC_DIR = join(TUTORIAL_ROOT, "public")
const FONTS_DIR = join(PUBLIC_DIR, "fonts")
const DATA_PATH = getStudioDataPath(REPO_ROOT)

loadWorkspaceEnv(REPO_ROOT)

const PORT = Number(process.env.STUDIO_PORT || process.env.PORT || 4310)
const HOST = process.env.STUDIO_HOST || "127.0.0.1"

let cachedClientJs = await buildStudioClientBundle(STUDIO_DIR, REPO_ROOT)

const ctx: StudioContext = {
  studioDir: STUDIO_DIR,
  repoRoot: REPO_ROOT,
  tutorialRoot: TUTORIAL_ROOT,
  publicDir: PUBLIC_DIR,
  fontsDir: FONTS_DIR,
  dataPath: DATA_PATH,
  host: HOST,
  port: PORT,
  async getClientJs() {
    if (process.env.STUDIO_DEV === "1") {
      cachedClientJs = await buildStudioClientBundle(STUDIO_DIR, REPO_ROOT)
    }
    return cachedClientJs
  },
  getTikTokRedirectUri() {
    const host = HOST === "0.0.0.0" ? "127.0.0.1" : HOST
    return `http://${host}:${PORT}/api/tiktok/callback/`
  },
  getGoogleDriveRedirectUri() {
    const host = HOST === "0.0.0.0" ? "127.0.0.1" : HOST
    return `http://${host}:${PORT}/api/gdrive/callback`
  },
}

const apiRouteHandlers: RouteHandler[] = [
  handleRuntimeRoutes,
  handleLocalTtsRoutes,
  handleSettingsAndCloudRoutes,
  handleBudgetAndCostRoutes,
  handleProjectRoutes,
  handleOAuthRoutes,
  handleChannelRoutes,
  handleGrowthRoutes,
]

const server = Bun.serve({
  hostname: HOST,
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url)
    const { pathname } = url

    // Global DNS-rebinding guard across all static, media, and API routes
    if (!isAllowedHostHeader(req.headers.get("host"), HOST, PORT)) {
      return jsonResponse({ error: "Forbidden host header." }, 403)
    }

    try {
      const staticRes = await handleStaticRoutes(req, url, ctx)
      if (staticRes) return staticRes

      if (pathname.startsWith("/api/")) {
        if (req.method !== "GET" && req.method !== "HEAD") {
          const check = validateMutatingRequest(req, HOST, PORT)
          if (!check.ok) {
            return jsonResponse({ error: check.error }, check.status)
          }
        }
        for (const handler of apiRouteHandlers) {
          const res = await handler(req, url, ctx)
          if (res) return res
        }
        return jsonResponse({ error: "Not found" }, 404)
      }

      const fallbackRes = await handlePublicFallbackRoute(req, url, ctx)
      if (fallbackRes) return fallbackRes

      return jsonResponse({ error: "Not found" }, 404)
    } catch (err) {
      if (err instanceof BadRequestError) {
        return jsonResponse({ error: err.message }, err.status)
      }
      const message = err instanceof Error ? err.message : String(err)
      console.error(`[studio] Unhandled error on ${req.method} ${pathname}:`, err)
      return jsonResponse({ error: message }, 500)
    }
  },
})

let shuttingDownStudio = false
const shutdownStudio = () => {
  if (shuttingDownStudio) return
  shuttingDownStudio = true
  stopRemotionStudio()
  void stopLocalTtsServerAsync(2000).finally(() => {
    process.exit(0)
  })
}
process.on("SIGINT", shutdownStudio)
process.on("SIGTERM", shutdownStudio)
process.on("exit", () => {
  stopRemotionStudio()
  stopLocalTtsServer(true)
})

console.log(`
┌─────────────────────────────────────────────────────────────┐
│  CODE-MOTION STUDIO  ·  Broadcast Pipeline & Growth Deck   │
│  http://${server.hostname}:${server.port}                                       │
│  Workspace: ${REPO_ROOT}
└─────────────────────────────────────────────────────────────┘
`)

// Auto-start self-hosted Local TTS with Studio when installed & enabled in Settings
void (async () => {
  try {
    if (process.env.STUDIO_DISABLE_AUTO_LOCAL_TTS === "1") return
    const studioData = loadStudioData(DATA_PATH)
    const { autoStartWithStudio, port } = studioData.settings.localTts
    if (!autoStartWithStudio || !isLocalTtsInstalled(REPO_ROOT)) {
      await getLocalTtsStatus(REPO_ROOT, port)
      return
    }
    const status = await startLocalTtsServer(REPO_ROOT, { port })
    if (status.status === "running") {
      const voicesInfo = status.voices?.length ? ` · voices: ${status.voices.join(", ")}` : ""
      console.log(
        `[local-tts] Ready at ${status.url}${status.external ? " (external)" : " (managed by Studio)"}${voicesInfo}`
      )
    } else if (status.status === "error") {
      console.warn(`[local-tts] Auto-start failed: ${status.error}`)
    }
  } catch (err) {
    console.warn(`[local-tts] Startup check skipped: ${err instanceof Error ? err.message : err}`)
  }
})()

// Auto-detect & sync configured social channels on startup if older than 10 minutes
void (async () => {
  try {
    const scratchData = loadStudioData(DATA_PATH)
    if (!scratchData.settings.general.autoSyncSocialOnStartup) return
    const channels = getAllChannelSyncStates(REPO_ROOT, scratchData)
    const projects = scanAllProjects(REPO_ROOT, scratchData)
    const synced: Array<{ platform: SocialChannelPlatform; updatedProjects: string[] }> = []

    for (const p of SOCIAL_CHANNEL_PLATFORMS) {
      if (p === "yt" && !channels.yt.handle) continue
      if (p !== "yt" && !channels[p].apiConfigured) continue
      const last = channels[p].lastSyncedAt ? Date.parse(channels[p].lastSyncedAt!) : 0
      if (Date.now() - last <= 10 * 60_000) continue
      try {
        const res = await syncSocialChannel(REPO_ROOT, p, projects, scratchData)
        synced.push({ platform: p, updatedProjects: res.updatedProjects })
        console.log(
          `[${p.toUpperCase()} Auto-Detect] ${res.channel.handle} (${res.channel.followerLabel ?? "followers n/a"}) · ${res.channel.posts.length} posts · ${res.matchedCount} auto-matched`
        )
      } catch (err) {
        console.warn(
          `[${p.toUpperCase()} Auto-Detect] Startup sync skipped: ${err instanceof Error ? err.message : String(err)}`
        )
      }
    }
    if (synced.length > 0) {
      await withStudioDataLock(DATA_PATH, () => {
        const latest = loadStudioData(DATA_PATH)
        for (const { platform: p, updatedProjects } of synced) {
          mergeChannelSyncResult(latest, scratchData, p, updatedProjects)
        }
        saveStudioData(DATA_PATH, latest)
      })
    }
  } catch (err) {
    console.warn(
      `[Channel Auto-Detect] Startup sync skipped: ${err instanceof Error ? err.message : String(err)}`
    )
  }
})()
