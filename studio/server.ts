import { randomBytes } from "node:crypto"
import { existsSync, readFileSync, statSync } from "node:fs"
import { extname, join, resolve } from "node:path"
import {
  buildTikTokAuthorizeUrl,
  deleteTikTokTokenFile,
  escapeHtml,
  exchangeTikTokAuthCode,
  generateTikTokCodeChallenge,
  generateTikTokCodeVerifier,
  loadTikTokClientConfig,
  parseTikTokScopes,
  readTikTokTokenFile,
  writeTikTokTokenFile,
} from "../examples/tutorial/scripts/tiktok-auth"
import { resolveProjectDir, syncProjectAssetsToPublic } from "../examples/tutorial/scripts/project-paths"
import { buildGrowthReport, runAiGrowthAdvisor } from "./lib/advisor"
import { buildStudioClientBundle } from "./lib/bundler"
import {
  buildCloudSyncStatusPayload,
  buildIntegrationChecks,
  isCloudSyncConfigured,
  pullCloudSync,
  pushCloudSync,
  readStoredCloudSecrets,
  saveCloudSecrets,
  saveGoogleDriveClientCredentials,
  testCloudStorageConnection,
} from "./lib/cloud-sync"
import {
  buildGoogleDriveAuthorizeUrl,
  deleteGoogleDriveToken,
  exchangeGoogleDriveAuthCode,
  generateGoogleCodeChallenge,
  generateGoogleCodeVerifier,
  getGoogleDriveAuthStatus,
  resolveGoogleDriveClientConfig,
  writeGoogleDriveToken,
} from "./lib/google-drive"
import { backfillProjectCostArtifacts, buildCostSummary } from "./lib/cost"
import { listJobs, startEngineJob } from "./lib/jobs"
import {
  deleteLocalTtsVoice,
  getLocalTtsStatus,
  getLocalTtsStatusSync,
  isAllowedLocalTtsPreviewModel,
  isLocalTtsInstalled,
  isValidLocalTtsPort,
  isValidLocalTtsVoiceName,
  listLocalTtsVoices,
  MAX_VOICE_UPLOAD_BYTES,
  resolveLocalTtsVoiceAudio,
  sanitizeLocalTtsVoiceName,
  saveLocalTtsVoiceAsync,
  startLocalTtsServer,
  stopLocalTtsServer,
  stopLocalTtsServerAsync,
  updateLocalTtsVoiceTranscript,
} from "./lib/local-tts"
import {
  getRemotionStudioStatus,
  getRemotionStudioStatusSync,
  startRemotionStudio,
  stopRemotionStudio,
} from "./lib/remotion-studio"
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
  VALID_WORKFLOW_STATUSES,
} from "./lib/server-helpers"
import {
  appendProjectTokenEvent,
  importLocalAgentSessions,
  removeProjectTokenEvent,
  sanitizeTokenEvent,
} from "./lib/tokens"
import {
  fetchYouTubeVideoStats,
  loadWorkspaceEnv,
  MetricsImportError,
  parseMetricsImport,
} from "./lib/metrics"
import { isSafeProjectId, scanAllProjects, slugifyProjectId, STYLE_LIST } from "./lib/scanner"
import {
  buildServiceBudgetSummary,
  slugifyServiceId,
  syncLiveServiceCredits,
} from "./lib/services-budget"
import {
  applySyncedPostStatus,
  deleteCustomServiceBudget,
  deleteDraftProject,
  getStudioDataPath,
  loadStudioData,
  recordCloudSyncRun,
  sanitizeCloudSyncConfig,
  saveOrUpdateIdea,
  saveStudioData,
  updateCostRates,
  updateServiceBudgetSettings,
  updateStudioSettings,
  upsertPlatformPerformance,
  upsertProjectCost,
  upsertProjectOverride,
  upsertServiceBudgetItem,
  withStudioDataLock,
} from "./lib/store"
import {
  addManualOrOembedChannelPost,
  getAllChannelSyncStates,
  syncSocialChannel,
  updateChannelProfileState,
} from "./lib/social-sync"
import { normalizeYouTubeHandle, syncYouTubeChannel } from "./lib/youtube"
import type {
  CloudSyncConfig,
  CostRates,
  EngineActionId,
  IdeaSuggestion,
  PlatformCode,
  ProjectCostOverride,
  ServiceBudgetConfig,
  ServiceBudgetSettings,
  SocialChannelPlatform,
  StudioSettings,
  TokenUsageEvent,
  WorkflowStatus,
} from "./lib/types"
import { ALL_PLATFORMS, SOCIAL_CHANNEL_PLATFORMS } from "./lib/types"

const STUDIO_DIR = import.meta.dir
const REPO_ROOT = resolve(STUDIO_DIR, "..")
const TUTORIAL_ROOT = join(REPO_ROOT, "examples", "tutorial")
const PUBLIC_DIR = join(TUTORIAL_ROOT, "public")
const FONTS_DIR = join(PUBLIC_DIR, "fonts")
const DATA_PATH = getStudioDataPath(REPO_ROOT)

loadWorkspaceEnv(REPO_ROOT)

const PORT = Number(process.env.STUDIO_PORT || process.env.PORT || 4310)
const HOST = process.env.STUDIO_HOST || "127.0.0.1"

async function buildClientBundle(): Promise<string> {
  return await buildStudioClientBundle(STUDIO_DIR, REPO_ROOT)
}

let cachedClientJs = await buildClientBundle()

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}

function getContentType(filePath: string): string {
  switch (extname(filePath).toLowerCase()) {
    case ".mp4":
      return "video/mp4"
    case ".webm":
      return "video/webm"
    case ".png":
      return "image/png"
    case ".jpg":
    case ".jpeg":
      return "image/jpeg"
    case ".webp":
      return "image/webp"
    case ".gif":
      return "image/gif"
    case ".svg":
      return "image/svg+xml"
    case ".html":
      return "text/html; charset=utf-8"
    case ".css":
      return "text/css; charset=utf-8"
    case ".js":
      return "application/javascript; charset=utf-8"
    case ".json":
      return "application/json; charset=utf-8"
    case ".vtt":
      return "text/vtt; charset=utf-8"
    case ".srt":
    case ".txt":
      return "text/plain; charset=utf-8"
    case ".woff2":
      return "font/woff2"
    case ".woff":
      return "font/woff"
    case ".ttf":
      return "font/ttf"
    case ".otf":
      return "font/otf"
    case ".mp3":
      return "audio/mpeg"
    case ".wav":
      return "audio/wav"
    case ".ogg":
      return "audio/ogg"
    case ".m4a":
      return "audio/mp4"
    default:
      return "application/octet-stream"
  }
}

function serveStaticPublicFile(req: Request, fullPath: string): Response {
  const st = statSync(fullPath)
  if (!st.isFile()) return new Response("Not found", { status: 404 })

  const contentType = getContentType(fullPath)
  const ext = extname(fullPath).toLowerCase()
  const securityHeaders: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
  }
  if (ext === ".svg") {
    securityHeaders["Content-Security-Policy"] = "sandbox"
  }

  const size = st.size
  if (req.method === "HEAD") {
    return new Response(null, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Accept-Ranges": "bytes",
        "Content-Length": String(size),
        "Cache-Control": "no-store",
        ...securityHeaders,
      },
    })
  }

  const rangeHeader = req.headers.get("range")
  const file = Bun.file(fullPath)
  if (rangeHeader) {
    const parsed = parseByteRange(rangeHeader, size)
    if (parsed) {
      if (!parsed.ok) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${size}` },
        })
      }
      const { start, end } = parsed
      return new Response(file.slice(start, end + 1), {
        status: 206,
        headers: {
          "Content-Type": contentType,
          "Content-Range": `bytes ${start}-${end}/${size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(end - start + 1),
          ...securityHeaders,
        },
      })
    }
  }

  const isFont = contentType.startsWith("font/")
  return new Response(file, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Content-Length": String(size),
      "Cache-Control": isFont ? "public, max-age=86400" : "no-store",
      ...securityHeaders,
    },
  })
}

function serveMediaFile(req: Request, relPath: string): Response {
  let cleanRel: string
  try {
    cleanRel = decodeURIComponent(relPath).replace(/^\/+/, "")
  } catch {
    return new Response("Not found", { status: 404 })
  }
  const fullPath = resolve(REPO_ROOT, cleanRel)
  if (!isAllowedMediaPath(REPO_ROOT, fullPath) || !existsSync(fullPath)) {
    return new Response("Not found", { status: 404 })
  }
  const st = statSync(fullPath)
  if (!st.isFile()) return new Response("Not found", { status: 404 })

  const contentType = getContentType(fullPath)
  const ext = extname(fullPath).toLowerCase()
  const securityHeaders: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
  }
  if (ext === ".html") {
    securityHeaders["Content-Security-Policy"] = "sandbox allow-scripts"
  } else if (ext === ".svg") {
    securityHeaders["Content-Security-Policy"] = "sandbox"
  }
  const size = st.size
  const rangeHeader = req.headers.get("range")
  const file = Bun.file(fullPath)

  if (rangeHeader) {
    const parsed = parseByteRange(rangeHeader, size)
    if (parsed) {
      if (!parsed.ok) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${size}` },
        })
      }
      const { start, end } = parsed
      return new Response(file.slice(start, end + 1), {
        status: 206,
        headers: {
          "Content-Type": contentType,
          "Content-Range": `bytes ${start}-${end}/${size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(end - start + 1),
          ...securityHeaders,
        },
      })
    }
  }

  return new Response(file, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Content-Length": String(size),
      "Cache-Control": contentType.startsWith("image/") ? "public, max-age=15" : "no-store",
      ...securityHeaders,
    },
  })
}

function buildStatePayload() {
  const studioData = loadStudioData(DATA_PATH)
  const projects = scanAllProjects(REPO_ROOT, studioData)
  const growth = buildGrowthReport(REPO_ROOT, projects, studioData)
  const channels = getAllChannelSyncStates(REPO_ROOT, studioData)
  const serviceBudget = buildServiceBudgetSummary(
    REPO_ROOT,
    projects,
    growth.costSummary,
    studioData.costRates,
    studioData.serviceBudget
  )
  const defaultYt = normalizeYouTubeHandle(
    process.env.REMOTION_YOUTUBE_URL || process.env.REMOTION_YOUTUBE_HANDLE || ""
  )
  return {
    projects,
    growth,
    styles: STYLE_LIST,
    jobs: listJobs(),
    remotionStudio: getRemotionStudioStatusSync(),
    localTts: getLocalTtsStatusSync(REPO_ROOT, studioData.settings.localTts.port),
    goals: studioData.channelGoals,
    settings: studioData.settings,
    cloudSync: buildCloudSyncStatusPayload(REPO_ROOT, studioData, getStudioGoogleDriveRedirectUri()),
    integrations: buildIntegrationChecks(REPO_ROOT, studioData),
    costRates: studioData.costRates,
    serviceBudget,
    channels,
    youtubeSync: studioData.youtubeSync ?? {
      handle: defaultYt.handle,
      channelUrl: defaultYt.channelUrl,
      videos: [],
      subscriberHistory: [],
    },
    aiAdviceHistory: studioData.aiAdviceHistory.slice(0, 8),
  }
}

const VALID_STYLE_IDS = new Set(STYLE_LIST.map((s) => s.id))
const VALID_LANGS = new Set(["en", "th", "bilingual"])
const VALID_PRIORITIES = new Set(["high", "medium", "low"])

function mergeChannelSyncResult(
  target: ReturnType<typeof loadStudioData>,
  scratch: ReturnType<typeof loadStudioData>,
  platform: SocialChannelPlatform,
  updatedProjects: string[]
) {
  if (!target.channelSyncs) target.channelSyncs = {}
  if (scratch.channelSyncs?.[platform]) {
    target.channelSyncs[platform] = scratch.channelSyncs[platform]
  }
  if (platform === "yt" && scratch.youtubeSync) {
    target.youtubeSync = scratch.youtubeSync
  }
  for (const projId of updatedProjects) {
    const syncedPerf = scratch.overrides[projId]?.performance?.[platform]
    if (syncedPerf) {
      const { platform: _p, ...metrics } = syncedPerf
      upsertPlatformPerformance(target, projId, platform, metrics)
    }
    applySyncedPostStatus(target, projId, platform, syncedPerf?.publishedAt)
  }
}

const VALID_STATUSES: WorkflowStatus[] = VALID_WORKFLOW_STATUSES
const VALID_ACTIONS: EngineActionId[] = [
  "render-vertical",
  "render-landscape",
  "render-audio",
  "stills",
  "lint-stills",
  "thumbnail",
  "voiceover",
  "captions",
  "tiktok-kit",
  "tiktok-inbox",
  "schedule-dry-run",
  "generate",
]

interface PendingTikTokOAuth {
  codeVerifier: string
  redirectUri: string
  scopes: string[]
  createdAt: number
}

const pendingTikTokOAuth = new Map<string, PendingTikTokOAuth>()

function prunePendingTikTokOAuth() {
  const cutoff = Date.now() - 10 * 60_000
  for (const [k, v] of pendingTikTokOAuth.entries()) {
    if (v.createdAt < cutoff) pendingTikTokOAuth.delete(k)
  }
}

function getStudioTikTokRedirectUri(): string {
  const host = HOST === "0.0.0.0" ? "127.0.0.1" : HOST
  return `http://${host}:${PORT}/api/tiktok/callback/`
}

interface PendingGoogleDriveOAuth {
  codeVerifier: string
  redirectUri: string
  createdAt: number
}

const pendingGoogleDriveOAuth = new Map<string, PendingGoogleDriveOAuth>()

function prunePendingGoogleDriveOAuth() {
  const cutoff = Date.now() - 10 * 60_000
  for (const [k, v] of pendingGoogleDriveOAuth.entries()) {
    if (v.createdAt < cutoff) pendingGoogleDriveOAuth.delete(k)
  }
}

function getStudioGoogleDriveRedirectUri(): string {
  const host = HOST === "0.0.0.0" ? "127.0.0.1" : HOST
  return `http://${host}:${PORT}/api/gdrive/callback`
}

function getGoogleDriveAuthStatusPayload() {
  loadWorkspaceEnv(REPO_ROOT)
  return getGoogleDriveAuthStatus(
    REPO_ROOT,
    getStudioGoogleDriveRedirectUri(),
    readStoredCloudSecrets(REPO_ROOT)
  )
}

function getTikTokAuthStatusPayload() {
  loadWorkspaceEnv(REPO_ROOT)
  const cfg = loadTikTokClientConfig(getStudioTikTokRedirectUri(), { mode: "studio" })
  const token = readTikTokTokenFile(TUTORIAL_ROOT)
  const envToken = process.env.TIKTOK_ACCESS_TOKEN?.trim()
  const connected = Boolean(token?.access_token || envToken)
  return {
    connected,
    source: token ? "oauth-file" : envToken ? "env" : "none",
    hasClientCredentials: Boolean(cfg.clientKey && cfg.clientSecret),
    openId: token?.open_id,
    scopes: token?.scope ? parseTikTokScopes(token.scope) : cfg.scopes,
    expiresAt: token?.expiry_date ? new Date(token.expiry_date).toISOString() : undefined,
    redirectUri: cfg.redirectUri,
  }
}

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}

const server = Bun.serve({
  hostname: HOST,
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url)
    const { pathname } = url

    try {
      // Static UI routes
      if (pathname === "/" || pathname === "/index.html") {
        const html = readFileSync(join(STUDIO_DIR, "src", "index.html"), "utf8")
        return new Response(html, {
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        })
      }
      if (pathname === "/app.js") {
        if (process.env.STUDIO_DEV === "1") {
          cachedClientJs = await buildClientBundle()
        }
        return new Response(cachedClientJs, {
          headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store" },
        })
      }
      if (pathname === "/styles.css") {
        const css = readFileSync(join(STUDIO_DIR, "src", "styles.css"), "utf8")
        return new Response(css, {
          headers: { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "no-store" },
        })
      }
      if (pathname.startsWith("/fonts/")) {
        let fontFile: string
        try {
          fontFile = decodeURIComponent(pathname.slice("/fonts/".length))
        } catch {
          return new Response("Font not found", { status: 404 })
        }
        const full = resolve(FONTS_DIR, fontFile)
        if (!isAllowedFontPath(FONTS_DIR, full) || !existsSync(full)) {
          return new Response("Font not found", { status: 404 })
        }
        return new Response(Bun.file(full), {
          headers: {
            "Content-Type": getContentType(full),
            "Cache-Control": "public, max-age=86400",
          },
        })
      }
      if (pathname.startsWith("/media/")) {
        return serveMediaFile(req, pathname.slice("/media/".length))
      }

      // API Routes — enforce local Host header and CSRF checks on mutating requests
      if (pathname.startsWith("/api/")) {
        if (!isAllowedHostHeader(req.headers.get("host"), HOST, PORT)) {
          return jsonResponse({ error: "Forbidden host header." }, 403)
        }
        if (req.method !== "GET" && req.method !== "HEAD") {
          const check = validateMutatingRequest(req, HOST, PORT)
          if (!check.ok) {
            return jsonResponse({ error: check.error }, check.status)
          }
        }
      }

      if (pathname === "/api/state" && req.method === "GET") {
        return jsonResponse(buildStatePayload())
      }

      if (pathname === "/api/jobs" && req.method === "GET") {
        return jsonResponse({ jobs: listJobs() })
      }

      if (pathname === "/api/remotion-studio" && req.method === "GET") {
        return jsonResponse({ remotionStudio: await getRemotionStudioStatus() })
      }

      if (pathname === "/api/remotion-studio/start" && req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as { port?: number }
        const studioData = loadStudioData(DATA_PATH)
        const remotionStudio = await startRemotionStudio(REPO_ROOT, {
          port:
            typeof body.port === "number" ? body.port : studioData.settings.remotion.studioPort,
        })
        return jsonResponse({ remotionStudio })
      }

      if (pathname === "/api/remotion-studio/stop" && req.method === "POST") {
        const remotionStudio = stopRemotionStudio()
        return jsonResponse({ remotionStudio })
      }

      if (pathname === "/api/local-tts" && req.method === "GET") {
        const studioData = loadStudioData(DATA_PATH)
        return jsonResponse({
          localTts: await getLocalTtsStatus(REPO_ROOT, studioData.settings.localTts.port),
        })
      }

      if (pathname === "/api/local-tts/start" && req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as { port?: unknown }
        let requestedPort: number | undefined
        if (body.port !== undefined) {
          if (!isValidLocalTtsPort(body.port)) {
            return jsonResponse(
              { error: "Invalid Local TTS port. Must be an integer between 1024 and 65535." },
              400
            )
          }
          requestedPort = body.port
        }
        const studioData = loadStudioData(DATA_PATH)
        const localTts = await startLocalTtsServer(REPO_ROOT, {
          port: requestedPort ?? studioData.settings.localTts.port,
        })
        return jsonResponse({ localTts })
      }

      if (pathname === "/api/local-tts/stop" && req.method === "POST") {
        const localTts = stopLocalTtsServer()
        return jsonResponse({ localTts })
      }

      if (pathname === "/api/local-tts/voices" && req.method === "GET") {
        const studioData = loadStudioData(DATA_PATH)
        const { voicesDir, voices } = listLocalTtsVoices(REPO_ROOT)
        const localTts = await getLocalTtsStatus(REPO_ROOT, studioData.settings.localTts.port)
        return jsonResponse({ voices, voicesDir, localTts })
      }

      if (pathname === "/api/local-tts/voices" && req.method === "POST") {
        try {
          const contentLength = Number(req.headers.get("content-length") || "0")
          const maxBodyBytes = Math.ceil(MAX_VOICE_UPLOAD_BYTES * 1.4) + 64 * 1024
          if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
            return jsonResponse({ error: "Audio upload is too large (max 25 MB)." }, 413)
          }

          const contentType = (req.headers.get("content-type") || "").toLowerCase()
          let rawName = ""
          let transcript = ""
          let audioBytes: Uint8Array | null = null
          let sourceExt = ".webm"

          if (contentType.includes("multipart/form-data")) {
            const form = await req.formData()
            rawName = String(form.get("name") ?? "")
            transcript = String(form.get("transcript") ?? "")
            const file = form.get("audio")
            if (file instanceof Blob) {
              if (file.size > MAX_VOICE_UPLOAD_BYTES) {
                return jsonResponse({ error: "Audio file is too large (max 25 MB)." }, 413)
              }
              audioBytes = new Uint8Array(await file.arrayBuffer())
              const fileName = "name" in file && typeof file.name === "string" ? file.name : ""
              const extMatch = fileName.match(/(\.[a-z0-9]{1,8})$/i)
              if (extMatch) {
                sourceExt = extMatch[1].toLowerCase()
              } else if (file.type.includes("wav")) {
                sourceExt = ".wav"
              } else if (file.type.includes("mp4") || file.type.includes("m4a")) {
                sourceExt = ".m4a"
              } else if (file.type.includes("mpeg") || file.type.includes("mp3")) {
                sourceExt = ".mp3"
              } else if (file.type.includes("ogg")) {
                sourceExt = ".ogg"
              } else if (file.type.includes("flac")) {
                sourceExt = ".flac"
              }
            }
          } else {
            const body = (await req.json().catch(() => ({}))) as {
              name?: string
              transcript?: string
              audioBase64?: string
              mimeType?: string
            }
            rawName = String(body.name ?? "")
            transcript = String(body.transcript ?? "")
            if (typeof body.audioBase64 === "string" && body.audioBase64.trim()) {
              const stripped = body.audioBase64.replace(/^data:[^;]+;base64,/, "")
              if (stripped.length > Math.ceil((MAX_VOICE_UPLOAD_BYTES * 4) / 3) + 4) {
                return jsonResponse({ error: "Audio file is too large (max 25 MB)." }, 413)
              }
              audioBytes = new Uint8Array(Buffer.from(stripped, "base64"))
              const mt = (body.mimeType || "").toLowerCase()
              if (mt.includes("wav")) sourceExt = ".wav"
              else if (mt.includes("mp4") || mt.includes("m4a")) sourceExt = ".m4a"
              else if (mt.includes("mpeg") || mt.includes("mp3")) sourceExt = ".mp3"
              else if (mt.includes("ogg")) sourceExt = ".ogg"
              else if (mt.includes("flac")) sourceExt = ".flac"
            }
          }

          const cleanName = isValidLocalTtsVoiceName(rawName.trim())
            ? rawName.trim()
            : sanitizeLocalTtsVoiceName(rawName)
          if (!isValidLocalTtsVoiceName(cleanName)) {
            return jsonResponse(
              { error: "Invalid voice name. Use letters, numbers, hyphens, or underscores." },
              400
            )
          }
          if (!audioBytes || audioBytes.byteLength === 0) {
            return jsonResponse({ error: "Missing audio file or microphone recording." }, 400)
          }

          const voice = await saveLocalTtsVoiceAsync(REPO_ROOT, {
            name: cleanName,
            audioBytes,
            sourceExt,
            transcript,
          })
          const studioData = loadStudioData(DATA_PATH)
          const { voicesDir, voices } = listLocalTtsVoices(REPO_ROOT)
          const localTts = await getLocalTtsStatus(REPO_ROOT, studioData.settings.localTts.port)
          return jsonResponse({ voice, voices, voicesDir, localTts }, 201)
        } catch (err) {
          return jsonResponse(
            { error: err instanceof Error ? err.message : "Failed to save voice sample." },
            400
          )
        }
      }

      const voiceAudioMatch = pathname.match(/^\/api\/local-tts\/voices\/([^/]+)\/audio$/)
      if (voiceAudioMatch && req.method === "GET") {
        let voiceName = ""
        try {
          voiceName = decodeURIComponent(voiceAudioMatch[1])
        } catch {
          return jsonResponse({ error: "Invalid voice name." }, 400)
        }
        const resolved = resolveLocalTtsVoiceAudio(REPO_ROOT, voiceName)
        if (!resolved) {
          return jsonResponse({ error: "Voice audio not found." }, 404)
        }
        const file = Bun.file(resolved.path)
        const total = file.size
        const rangeHeader = req.headers.get("range")
        if (rangeHeader) {
          const parsedRange = parseByteRange(rangeHeader, total)
          if (!parsedRange || !parsedRange.ok) {
            return new Response(null, {
              status: 416,
              headers: { "Content-Range": `bytes */${total}` },
            })
          }
          const { start, end } = parsedRange
          return new Response(file.slice(start, end + 1), {
            status: 206,
            headers: {
              "Content-Type": resolved.contentType,
              "Accept-Ranges": "bytes",
              "Content-Range": `bytes ${start}-${end}/${total}`,
              "Content-Length": String(end - start + 1),
              "Cache-Control": "no-store",
            },
          })
        }
        return new Response(file, {
          headers: {
            "Content-Type": resolved.contentType,
            "Accept-Ranges": "bytes",
            "Content-Length": String(total),
            "Cache-Control": "no-store",
          },
        })
      }

      const voiceItemMatch = pathname.match(/^\/api\/local-tts\/voices\/([^/]+)$/)
      if (voiceItemMatch && req.method === "PATCH") {
        let voiceName = ""
        try {
          voiceName = decodeURIComponent(voiceItemMatch[1])
        } catch {
          return jsonResponse({ error: "Invalid voice name." }, 400)
        }
        const body = (await req.json().catch(() => ({}))) as { transcript?: unknown }
        if (typeof body.transcript !== "string") {
          return jsonResponse({ error: "Missing transcript string." }, 400)
        }
        try {
          const voice = updateLocalTtsVoiceTranscript(REPO_ROOT, voiceName, body.transcript)
          const { voicesDir, voices } = listLocalTtsVoices(REPO_ROOT)
          return jsonResponse({ voice, voices, voicesDir })
        } catch (err) {
          return jsonResponse(
            { error: err instanceof Error ? err.message : "Failed to update voice." },
            400
          )
        }
      }

      if (voiceItemMatch && req.method === "DELETE") {
        let voiceName = ""
        try {
          voiceName = decodeURIComponent(voiceItemMatch[1])
        } catch {
          return jsonResponse({ error: "Invalid voice name." }, 400)
        }
        try {
          const deleted = deleteLocalTtsVoice(REPO_ROOT, voiceName)
          const studioData = loadStudioData(DATA_PATH)
          const { voicesDir, voices } = listLocalTtsVoices(REPO_ROOT)
          const localTts = await getLocalTtsStatus(REPO_ROOT, studioData.settings.localTts.port)
          return jsonResponse({ deleted, voices, voicesDir, localTts })
        } catch (err) {
          return jsonResponse(
            { error: err instanceof Error ? err.message : "Failed to delete voice." },
            400
          )
        }
      }

      if (pathname === "/api/local-tts/preview" && req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          text?: unknown
          voice?: unknown
          model?: unknown
          speed?: unknown
        }
        const text = typeof body.text === "string" ? body.text.trim() : ""
        if (!text) {
          return jsonResponse({ error: "Preview text is required." }, 400)
        }
        if (text.length > 2000) {
          return jsonResponse({ error: "Preview text must be 2000 characters or fewer." }, 400)
        }
        const voice = typeof body.voice === "string" && body.voice.trim() ? body.voice.trim() : "default"
        if (!isValidLocalTtsVoiceName(voice)) {
          return jsonResponse({ error: "Invalid voice name." }, 400)
        }
        const model = typeof body.model === "string" && body.model.trim() ? body.model.trim() : "auto"
        const speedRaw = Number(body.speed)
        const speed = Number.isFinite(speedRaw) ? Math.max(0.5, Math.min(2.0, speedRaw)) : 1.0

        const studioData = loadStudioData(DATA_PATH)
        const port = studioData.settings.localTts.port || 8880
        let ttsStatus = await getLocalTtsStatus(REPO_ROOT, port)
        if (!isAllowedLocalTtsPreviewModel(model, ttsStatus.enCloneModel)) {
          return jsonResponse(
            { error: `Unsupported Local TTS model "${model}". Use auto, f5-tts-th, qwen3-tts, or kokoro.` },
            400
          )
        }
        if (ttsStatus.status !== "running") {
          if (isLocalTtsInstalled(REPO_ROOT)) {
            ttsStatus = await startLocalTtsServer(REPO_ROOT, { port })
          }
          if (ttsStatus.status !== "running") {
            return jsonResponse(
              {
                error:
                  ttsStatus.error ||
                  "Local TTS server is not running. Launch it first from Settings → Remotion & Render.",
              },
              503
            )
          }
        }

        try {
          const upstream = await fetch(`${ttsStatus.url}/audio/speech`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer local",
            },
            body: JSON.stringify({
              model,
              input: text,
              voice,
              speed,
              response_format: "mp3",
            }),
            signal: AbortSignal.timeout(240_000),
          })
          if (!upstream.ok) {
            const errText = await upstream.text().catch(() => "")
            let detail = errText
            try {
              const parsed = JSON.parse(errText) as { detail?: string; error?: string }
              detail = parsed.detail || parsed.error || errText
            } catch {
              // Keep raw text
            }
            return jsonResponse(
              { error: detail || `Local TTS synthesis failed (${upstream.status})` },
              upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502
            )
          }
          const audioBuf = await upstream.arrayBuffer()
          return new Response(audioBuf, {
            headers: {
              "Content-Type": upstream.headers.get("content-type") || "audio/mpeg",
              "Cache-Control": "no-store",
            },
          })
        } catch (err) {
          return jsonResponse(
            {
              error:
                err instanceof Error
                  ? `Local TTS preview failed: ${err.message}`
                  : "Local TTS preview failed.",
            },
            502
          )
        }
      }

      if (pathname === "/api/settings" && req.method === "GET") {
        const studioData = loadStudioData(DATA_PATH)
        return jsonResponse({
          settings: studioData.settings,
          goals: studioData.channelGoals,
          cloudSync: buildCloudSyncStatusPayload(REPO_ROOT, studioData, getStudioGoogleDriveRedirectUri()),
          integrations: buildIntegrationChecks(REPO_ROOT, studioData),
        })
      }

      if (pathname === "/api/settings" && req.method === "PATCH") {
        const body = (await req.json().catch(() => ({}))) as {
          general?: Partial<StudioSettings["general"]>
          remotion?: Partial<StudioSettings["remotion"]>
          localTts?: Partial<StudioSettings["localTts"]>
          cloudSync?: Partial<CloudSyncConfig>
          goals?: Record<string, unknown>
          cloudCredentials?: { accessKeyId?: string; secretAccessKey?: string; clear?: boolean }
          googleDriveCredentials?: { clientId?: string; clientSecret?: string; clear?: boolean }
          reset?: boolean
        }

        let validatedGoals: Partial<typeof body.goals> | undefined
        if (body.goals) {
          const check = sanitizeGoalsPatch(body.goals)
          if (!check.ok) {
            return jsonResponse({ error: check.error }, 400)
          }
          validatedGoals = check.patch
        }

        if (body.cloudCredentials) {
          saveCloudSecrets(REPO_ROOT, body.cloudCredentials)
        }
        if (body.googleDriveCredentials) {
          saveGoogleDriveClientCredentials(REPO_ROOT, body.googleDriveCredentials)
        }

        await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          if (body.reset || body.general || body.remotion || body.localTts || body.cloudSync) {
            updateStudioSettings(
              studioData,
              {
                general: body.general,
                remotion: body.remotion,
                localTts: body.localTts,
                cloudSync: body.cloudSync,
              },
              Boolean(body.reset)
            )
          }
          if (validatedGoals) {
            studioData.channelGoals = {
              ...studioData.channelGoals,
              ...validatedGoals,
            }
          }
          saveStudioData(DATA_PATH, studioData)
        })

        const nextState = buildStatePayload()
        return jsonResponse({
          settings: nextState.settings,
          goals: nextState.goals,
          cloudSync: nextState.cloudSync,
          integrations: nextState.integrations,
          state: nextState,
        })
      }

      if (pathname === "/api/cloud-sync/status" && req.method === "GET") {
        const studioData = loadStudioData(DATA_PATH)
        return jsonResponse({
          cloudSync: buildCloudSyncStatusPayload(REPO_ROOT, studioData, getStudioGoogleDriveRedirectUri()),
          config: studioData.settings.cloudSync,
        })
      }

      if (pathname === "/api/cloud-sync/test" && req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          config?: Partial<CloudSyncConfig>
        }
        const studioData = loadStudioData(DATA_PATH)
        const testConfig = body.config
          ? sanitizeCloudSyncConfig({ ...studioData.settings.cloudSync, ...body.config })
          : studioData.settings.cloudSync
        const result = await testCloudStorageConnection(REPO_ROOT, testConfig)
        return jsonResponse({ result })
      }

      if (pathname === "/api/cloud-sync/push" && req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          projectId?: string
          dryRun?: boolean
        }
        let targetProjectId: string | undefined
        if (body.projectId !== undefined && body.projectId !== null && String(body.projectId).trim()) {
          const id = String(body.projectId).trim()
          if (!isSafeProjectId(id)) {
            return jsonResponse({ error: "Invalid project id for cloud sync." }, 400)
          }
          targetProjectId = id
        }
        const snapshot = loadStudioData(DATA_PATH)
        const result = await pushCloudSync(REPO_ROOT, snapshot.settings.cloudSync, {
          projectId: targetProjectId,
          dryRun: Boolean(body.dryRun),
        })
        if (!body.dryRun) {
          await withStudioDataLock(DATA_PATH, () => {
            const latest = loadStudioData(DATA_PATH)
            recordCloudSyncRun(latest, result.entry, result.projectUpdates)
            saveStudioData(DATA_PATH, latest)
          })
        }
        return jsonResponse({ result, state: buildStatePayload() })
      }

      if (pathname === "/api/cloud-sync/pull" && req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          projectId?: string
          dryRun?: boolean
        }
        let targetProjectId: string | undefined
        if (body.projectId !== undefined && body.projectId !== null && String(body.projectId).trim()) {
          const id = String(body.projectId).trim()
          if (!isSafeProjectId(id)) {
            return jsonResponse({ error: "Invalid project id for cloud sync." }, 400)
          }
          targetProjectId = id
        }
        const result = await withStudioDataLock(DATA_PATH, async () => {
          const snapshot = loadStudioData(DATA_PATH)
          const res = await pullCloudSync(REPO_ROOT, snapshot.settings.cloudSync, {
            projectId: targetProjectId,
            dryRun: Boolean(body.dryRun),
          })
          if (!body.dryRun) {
            const reloaded = loadStudioData(DATA_PATH)
            reloaded.settings.cloudSync = snapshot.settings.cloudSync
            recordCloudSyncRun(reloaded, res.entry)
            saveStudioData(DATA_PATH, reloaded)
          }
          return res
        })
        return jsonResponse({ result, state: buildStatePayload() })
      }

      if (pathname === "/api/goals" && req.method === "PATCH") {
        const body = await req.json()
        const validated = sanitizeGoalsPatch(body)
        if (!validated.ok) {
          return jsonResponse({ error: validated.error }, 400)
        }
        const goals = await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          studioData.channelGoals = {
            ...studioData.channelGoals,
            ...validated.patch,
          }
          saveStudioData(DATA_PATH, studioData)
          return studioData.channelGoals
        })
        return jsonResponse({ goals })
      }

      if (pathname === "/api/cost-rates" && req.method === "PATCH") {
        const body = (await req.json()) as Partial<CostRates> & { reset?: boolean }
        const { reset, ...patch } = body
        const nextRates = await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          const updated = updateCostRates(studioData, patch, Boolean(reset))
          saveStudioData(DATA_PATH, studioData)
          return updated
        })
        return jsonResponse({ costRates: nextRates, state: buildStatePayload() })
      }

      if (pathname === "/api/services/budget" && req.method === "GET") {
        const state = buildStatePayload()
        return jsonResponse({ serviceBudget: state.serviceBudget })
      }

      if (pathname === "/api/services/budget" && req.method === "PATCH") {
        const body = (await req.json()) as Partial<ServiceBudgetSettings> & { reset?: boolean }
        const { reset, ...patch } = body
        await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          updateServiceBudgetSettings(studioData, patch, Boolean(reset))
          saveStudioData(DATA_PATH, studioData)
        })
        const nextState = buildStatePayload()
        return jsonResponse({ serviceBudget: nextState.serviceBudget, state: nextState })
      }

      if (pathname === "/api/services/budget/service" && req.method === "POST") {
        const body = (await req.json()) as Partial<ServiceBudgetConfig> & {
          topUpCredits?: number
          topUpBudgetUsd?: number
          clearLiveSnapshot?: boolean
        }
        const id = slugifyServiceId(body.id || body.name || "")
        if (!id) {
          return jsonResponse({ error: "Service name or id is required." }, 400)
        }
        const { topUpCredits, topUpBudgetUsd, clearLiveSnapshot, ...rest } = body
        const service = await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          const existing = studioData.serviceBudget?.services?.[id]
          const nextPatch: Partial<ServiceBudgetConfig> = { ...rest, id }
          if (typeof topUpCredits === "number" && Number.isFinite(topUpCredits) && topUpCredits !== 0) {
            nextPatch.totalCredits = Math.max(0, (existing?.totalCredits ?? 0) + topUpCredits)
            if (typeof existing?.liveTotalCredits === "number") {
              nextPatch.liveTotalCredits = Math.max(0, existing.liveTotalCredits + topUpCredits)
              nextPatch.liveRemainingCredits = Math.max(
                0,
                (existing.liveRemainingCredits ?? 0) + topUpCredits
              )
            }
          }
          if (
            typeof topUpBudgetUsd === "number" &&
            Number.isFinite(topUpBudgetUsd) &&
            topUpBudgetUsd !== 0
          ) {
            nextPatch.monthlyBudgetUsd = Math.max(
              0,
              (existing?.monthlyBudgetUsd ?? 0) + topUpBudgetUsd
            )
          }
          if (clearLiveSnapshot) {
            nextPatch.liveRemainingCredits = null
            nextPatch.liveUsedCredits = null
            nextPatch.liveTotalCredits = null
          }
          const saved = upsertServiceBudgetItem(studioData, id, nextPatch)
          saveStudioData(DATA_PATH, studioData)
          return saved
        })
        const nextState = buildStatePayload()
        return jsonResponse({ service, serviceBudget: nextState.serviceBudget, state: nextState })
      }

      const svcDelMatch = pathname.match(/^\/api\/services\/budget\/service\/([^/]+)$/)
      if (svcDelMatch && req.method === "DELETE") {
        const id = slugifyServiceId(decodeURIComponent(svcDelMatch[1]))
        const deleted = await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          const ok = deleteCustomServiceBudget(studioData, id)
          if (ok) saveStudioData(DATA_PATH, studioData)
          return ok
        })
        if (!deleted) {
          return jsonResponse(
            { error: "Built-in services cannot be deleted (you can disable or zero them instead)." },
            400
          )
        }
        const nextState = buildStatePayload()
        return jsonResponse({ serviceBudget: nextState.serviceBudget, state: nextState })
      }

      if (pathname === "/api/services/budget/sync" && req.method === "POST") {
        const results = await syncLiveServiceCredits(REPO_ROOT)
        await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          let changed = false
          for (const r of results) {
            if (r.ok && r.patch) {
              upsertServiceBudgetItem(studioData, r.serviceId, r.patch)
              changed = true
            }
          }
          if (changed) saveStudioData(DATA_PATH, studioData)
        })
        const nextState = buildStatePayload()
        return jsonResponse({ results, serviceBudget: nextState.serviceBudget, state: nextState })
      }

      if (pathname === "/api/costs/backfill" && req.method === "POST") {
        const { written, skipped, summary } = await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          const projects = scanAllProjects(REPO_ROOT, studioData)
          const res = backfillProjectCostArtifacts(REPO_ROOT, projects, studioData.costRates)
          saveStudioData(DATA_PATH, studioData)
          return { ...res, summary: buildCostSummary(projects) }
        })
        return jsonResponse({
          written,
          skipped,
          summary,
          state: buildStatePayload(),
        })
      }

      if (pathname === "/api/tokens/import" && req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          sources?: Array<"claude-code" | "codex">
          dryRun?: boolean
        }
        const result = await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          const projects = scanAllProjects(REPO_ROOT, studioData)
          const res = importLocalAgentSessions(REPO_ROOT, projects, {
            sources: Array.isArray(body.sources) && body.sources.length > 0 ? body.sources : undefined,
            dryRun: Boolean(body.dryRun),
          })
          if (!body.dryRun && res.affectedProjects.length > 0) {
            const refreshed = scanAllProjects(REPO_ROOT, studioData).filter((p) =>
              res.affectedProjects.includes(p.id)
            )
            backfillProjectCostArtifacts(REPO_ROOT, refreshed, studioData.costRates)
          }
          return res
        })
        return jsonResponse({ ...result, state: buildStatePayload() })
      }

      if (pathname === "/api/projects" && req.method === "POST") {
        const body = (await req.json()) as {
          id?: string
          title?: string
          topic?: string
          style?: string
          lang?: "en" | "th" | "bilingual"
          series?: string
          episode?: number
          hookText?: string
          notes?: string
          priority?: "high" | "medium" | "low"
          targetDate?: string
          scheduledAt?: string
          scheduledPlatforms?: PlatformCode[]
          scheduleNotes?: string
          targetPlatforms?: PlatformCode[]
          tags?: string[]
          status?: WorkflowStatus
          scaffold?: boolean
        }
        const title = (body.title || body.topic || "").trim()
        if (!title) {
          return jsonResponse({ error: "Title or topic is required." }, 400)
        }
        const id = (body.id?.trim() || slugifyProjectId(title)) || `idea-${Date.now()}`
        if (!isSafeProjectId(id)) {
          return jsonResponse({ error: `Invalid project id "${id}". Use lowercase letters, numbers, and hyphens.` }, 400)
        }
        const style = typeof body.style === "string" && body.style.trim() ? body.style.trim() : "tech-glow"
        if (!VALID_STYLE_IDS.has(style)) {
          return jsonResponse({ error: `Unsupported style "${style}".` }, 400)
        }
        const lang = body.lang ?? "en"
        if (!VALID_LANGS.has(lang)) {
          return jsonResponse({ error: "Invalid language (expected en, th, or bilingual)." }, 400)
        }
        const priority = body.priority ?? "medium"
        if (!VALID_PRIORITIES.has(priority)) {
          return jsonResponse({ error: "Invalid priority (expected high, medium, or low)." }, 400)
        }
        let episode: number | undefined
        if (body.episode !== undefined && body.episode !== null && String(body.episode) !== "") {
          const ep = Number(body.episode)
          if (!Number.isFinite(ep) || ep < 0) {
            return jsonResponse({ error: "Invalid episode number." }, 400)
          }
          episode = Math.round(ep)
        }

        const status: WorkflowStatus =
          body.status && VALID_STATUSES.includes(body.status)
            ? body.status
            : body.scaffold
              ? "in-progress"
              : "draft"

        const targetDate =
          typeof body.targetDate === "string" && body.targetDate.trim()
            ? body.targetDate.trim().slice(0, 10)
            : undefined
        if (targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
          return jsonResponse({ error: "Invalid targetDate (expected YYYY-MM-DD)." }, 400)
        }
        const scheduledAt =
          typeof body.scheduledAt === "string" && body.scheduledAt.trim()
            ? body.scheduledAt.trim()
            : undefined
        if (scheduledAt && Number.isNaN(Date.parse(scheduledAt))) {
          return jsonResponse({ error: "Invalid scheduledAt timestamp." }, 400)
        }
        const scheduledPlatforms = Array.isArray(body.scheduledPlatforms)
          ? Array.from(new Set(body.scheduledPlatforms.filter((p) => ALL_PLATFORMS.includes(p))))
          : undefined
        const scheduleNotes =
          typeof body.scheduleNotes === "string" && body.scheduleNotes.trim()
            ? body.scheduleNotes.trim().slice(0, 500)
            : undefined

        await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          upsertProjectOverride(studioData, id, {
            title,
            topic: body.topic?.trim() || title,
            status,
            style,
            lang,
            series: body.series?.trim() || undefined,
            episode,
            hookText: body.hookText?.trim() || undefined,
            notes: body.notes?.trim() || "",
            priority,
            targetDate: targetDate ?? (scheduledAt ? scheduledAt.slice(0, 10) : undefined),
            scheduledAt,
            scheduledPlatforms: scheduledPlatforms?.length ? scheduledPlatforms : undefined,
            scheduleNotes,
            targetPlatforms:
              Array.isArray(body.targetPlatforms) && body.targetPlatforms.length > 0
                ? body.targetPlatforms.filter((p) => ALL_PLATFORMS.includes(p))
                : ["yt", "tt", "ig"],
            tags: Array.isArray(body.tags)
              ? body.tags.filter((t): t is string => typeof t === "string").map((t) => t.trim()).filter(Boolean)
              : [],
            isDraftOnly: !body.scaffold,
          })
          saveStudioData(DATA_PATH, studioData)
        })

        let job = null
        if (body.scaffold) {
          job = startEngineJob({
            repoRoot: REPO_ROOT,
            projectId: id,
            action: "generate",
            topic: body.topic?.trim() || title,
            style,
            lang: lang === "th" ? "th" : "en",
            series: body.series?.trim() || undefined,
            episode,
          })
        }

        return jsonResponse({ id, job, state: buildStatePayload() }, 201)
      }

      // Project-specific routes: /api/projects/:id[/sub]
      const projMatch = pathname.match(/^\/api\/projects\/([^/]+)(?:\/(.+))?$/)
      if (projMatch) {
        let projectId: string
        try {
          projectId = decodeURIComponent(projMatch[1])
        } catch {
          return jsonResponse({ error: "Invalid project id encoding" }, 400)
        }
        const sub = projMatch[2]
        if (!isSafeProjectId(projectId)) {
          return jsonResponse({ error: "Invalid project id" }, 400)
        }

        if (!sub && req.method === "PATCH") {
          const body = (await req.json()) as Record<string, unknown>
          const validated = sanitizeProjectPatch(body)
          if (!validated.ok) {
            return jsonResponse({ error: validated.error }, 400)
          }
          await withStudioDataLock(DATA_PATH, () => {
            const studioData = loadStudioData(DATA_PATH)
            upsertProjectOverride(studioData, projectId, validated.patch)
            saveStudioData(DATA_PATH, studioData)
          })
          return jsonResponse({ state: buildStatePayload() })
        }

        if (!sub && req.method === "DELETE") {
          const deleted = await withStudioDataLock(DATA_PATH, () => {
            const studioData = loadStudioData(DATA_PATH)
            const ok = deleteDraftProject(studioData, projectId)
            if (ok) saveStudioData(DATA_PATH, studioData)
            return ok
          })
          if (!deleted) {
            return jsonResponse(
              { error: "Only draft-only ideas can be deleted from the UI. Disk projects are protected." },
              400
            )
          }
          return jsonResponse({ state: buildStatePayload() })
        }

        if (sub === "cost" && req.method === "PATCH") {
          const body = (await req.json()) as Partial<ProjectCostOverride> & { reset?: boolean }
          const { reset, ...patch } = body
          await withStudioDataLock(DATA_PATH, () => {
            const studioData = loadStudioData(DATA_PATH)
            upsertProjectCost(studioData, projectId, patch, Boolean(reset))
            saveStudioData(DATA_PATH, studioData)
            const refreshed = scanAllProjects(REPO_ROOT, studioData).filter((p) => p.id === projectId)
            if (refreshed.length > 0) {
              backfillProjectCostArtifacts(REPO_ROOT, refreshed, studioData.costRates)
            }
          })
          return jsonResponse({ state: buildStatePayload() })
        }

        if (sub === "tokens" && req.method === "POST") {
          const body = (await req.json()) as Partial<TokenUsageEvent>
          const ev = sanitizeTokenEvent({ ...body, source: body.source ?? "manual" })
          if (ev.inputTokens === 0 && ev.outputTokens === 0 && ev.cachedInputTokens === 0) {
            return jsonResponse({ error: "Enter at least one non-zero token count." }, 400)
          }
          await withStudioDataLock(DATA_PATH, () => {
            const studioData = loadStudioData(DATA_PATH)
            const projects = scanAllProjects(REPO_ROOT, studioData)
            const proj = projects.find((p) => p.id === projectId)
            if (proj?.dirPath && proj.source !== "draft-only") {
              appendProjectTokenEvent(resolve(REPO_ROOT, proj.dirPath), projectId, ev)
              const refreshed = scanAllProjects(REPO_ROOT, studioData).filter((p) => p.id === projectId)
              if (refreshed.length > 0) {
                backfillProjectCostArtifacts(REPO_ROOT, refreshed, studioData.costRates)
              }
            } else {
              const existing = studioData.overrides[projectId]?.cost?.tokenEvents ?? []
              upsertProjectCost(studioData, projectId, { tokenEvents: [ev, ...existing] })
              saveStudioData(DATA_PATH, studioData)
            }
          })
          return jsonResponse({ event: ev, state: buildStatePayload() }, 201)
        }

        if (sub && sub.startsWith("tokens/") && req.method === "DELETE") {
          let eventId: string
          try {
            eventId = decodeURIComponent(sub.slice("tokens/".length))
          } catch {
            return jsonResponse({ error: "Invalid token event id encoding" }, 400)
          }
          await withStudioDataLock(DATA_PATH, () => {
            const studioData = loadStudioData(DATA_PATH)
            const projects = scanAllProjects(REPO_ROOT, studioData)
            const proj = projects.find((p) => p.id === projectId)
            if (proj?.dirPath && proj.source !== "draft-only") {
              removeProjectTokenEvent(resolve(REPO_ROOT, proj.dirPath), projectId, eventId)
            }
            const existingOv = studioData.overrides[projectId]?.cost?.tokenEvents
            if (existingOv?.some((e) => e.id === eventId)) {
              upsertProjectCost(studioData, projectId, {
                tokenEvents: existingOv.filter((e) => e.id !== eventId),
              })
              saveStudioData(DATA_PATH, studioData)
            }
            if (proj?.dirPath && proj.source !== "draft-only") {
              const refreshed = scanAllProjects(REPO_ROOT, studioData).filter((p) => p.id === projectId)
              if (refreshed.length > 0) {
                backfillProjectCostArtifacts(REPO_ROOT, refreshed, studioData.costRates)
              }
            }
          })
          return jsonResponse({ state: buildStatePayload() })
        }

        if (sub === "performance" && req.method === "POST") {
          const body = (await req.json()) as {
            platform: PlatformCode
            url?: string
            externalId?: string
            publishedAt?: string
            views?: number
            likes?: number
            comments?: number
            shares?: number
            saves?: number
            followersGained?: number
            avgWatchPercent?: number
            ctrPercent?: number
            notes?: string
            markPublished?: boolean
          }
          if (!body.platform || !ALL_PLATFORMS.includes(body.platform)) {
            return jsonResponse({ error: "Valid platform (yt, tt, ig, fb, x, li) is required." }, 400)
          }
          const cleanUrl = body.url?.trim() || undefined
          if (cleanUrl && !isSafeHttpUrl(cleanUrl)) {
            return jsonResponse({ error: "URL must start with http:// or https://." }, 400)
          }
          await withStudioDataLock(DATA_PATH, () => {
            const studioData = loadStudioData(DATA_PATH)
            upsertPlatformPerformance(studioData, projectId, body.platform, {
              url: cleanUrl,
              externalId: body.externalId?.trim() || undefined,
              publishedAt: body.publishedAt?.trim() || undefined,
              views: Number(body.views ?? 0),
              likes: Number(body.likes ?? 0),
              comments: Number(body.comments ?? 0),
              shares: Number(body.shares ?? 0),
              saves: Number(body.saves ?? 0),
              followersGained: Number(body.followersGained ?? 0),
              avgWatchPercent:
                body.avgWatchPercent !== undefined && String(body.avgWatchPercent) !== ""
                  ? Number(body.avgWatchPercent)
                  : undefined,
              ctrPercent:
                body.ctrPercent !== undefined && String(body.ctrPercent) !== ""
                  ? Number(body.ctrPercent)
                  : undefined,
              notes: body.notes?.trim() || undefined,
              source: "manual",
            })
            if (body.markPublished) {
              upsertProjectOverride(studioData, projectId, { status: "published" })
            }
            saveStudioData(DATA_PATH, studioData)
          })
          return jsonResponse({ state: buildStatePayload() })
        }

        if (sub === "sync-youtube" && req.method === "POST") {
          const body = (await req.json()) as { urlOrId?: string }
          const snapshot = loadStudioData(DATA_PATH)
          const existingYt = snapshot.overrides[projectId]?.performance?.yt
          const target = body.urlOrId?.trim() || existingYt?.externalId || existingYt?.url
          if (!target) {
            return jsonResponse({ error: "Provide a YouTube URL or 11-character video ID to sync." }, 400)
          }
          const stats = await fetchYouTubeVideoStats(REPO_ROOT, target)
          await withStudioDataLock(DATA_PATH, () => {
            const studioData = loadStudioData(DATA_PATH)
            const latestYt = studioData.overrides[projectId]?.performance?.yt
            upsertPlatformPerformance(studioData, projectId, "yt", {
              url: stats.url,
              externalId: stats.videoId,
              publishedAt: stats.publishedAt ?? latestYt?.publishedAt,
              views: stats.views,
              likes: stats.likes,
              comments: stats.comments,
              shares: latestYt?.shares ?? 0,
              saves: latestYt?.saves ?? 0,
              followersGained: latestYt?.followersGained ?? 0,
              avgWatchPercent: latestYt?.avgWatchPercent,
              ctrPercent: latestYt?.ctrPercent,
              notes: latestYt?.notes,
              source: "youtube-api",
            })
            upsertProjectOverride(studioData, projectId, { status: "published" })
            saveStudioData(DATA_PATH, studioData)
          })
          return jsonResponse({ synced: stats, state: buildStatePayload() })
        }

        if (sub === "preview-assets" && req.method === "GET") {
          let synced = false
          const projectDir = resolveProjectDir(TUTORIAL_ROOT, projectId)
          if (projectDir) {
            syncProjectAssetsToPublic(TUTORIAL_ROOT, projectDir)
            synced = true
          }
          const queryFiles = url.searchParams
            .getAll("file")
            .flatMap((v) => v.split(","))
            .map((v) => v.trim())
            .filter(Boolean)
          const defaults = [
            `${projectId}.wav`,
            `${projectId}-vertical.wav`,
            `${projectId}-square.wav`,
            `${projectId}-voice.mp3`,
            `${projectId}-captions.json`,
          ]
          const filesToCheck = Array.from(new Set([...defaults, ...queryFiles]))
          const publicFiles: Record<string, boolean> = {}
          for (const rel of filesToCheck) {
            const clean = rel.replace(/^\/+/, "")
            const full = resolve(PUBLIC_DIR, clean)
            publicFiles[clean] =
              isAllowedPublicAssetPath(PUBLIC_DIR, full) &&
              existsSync(full) &&
              statSync(full).isFile()
          }
          return jsonResponse({ projectId, synced, publicFiles })
        }

        if (sub === "actions" && req.method === "POST") {
          const body = (await req.json()) as {
            action: EngineActionId
            topic?: string
            style?: string
            lang?: string
            series?: string
            episode?: number
          }
          if (!VALID_ACTIONS.includes(body.action)) {
            return jsonResponse({ error: `Unsupported action: ${body.action}` }, 400)
          }
          let safeStyle: string | undefined
          if (body.style !== undefined) {
            if (typeof body.style !== "string" || !VALID_STYLE_IDS.has(body.style.trim())) {
              return jsonResponse({ error: `Unsupported style: ${String(body.style)}` }, 400)
            }
            safeStyle = body.style.trim()
          }
          let safeEpisode: number | undefined
          if (body.episode !== undefined && body.episode !== null && String(body.episode) !== "") {
            const ep = Number(body.episode)
            if (!Number.isFinite(ep) || ep < 0) {
              return jsonResponse({ error: "Invalid episode number." }, 400)
            }
            safeEpisode = Math.round(ep)
          }
          const studioSnapshot = loadStudioData(DATA_PATH)
          const remCfg = studioSnapshot.settings.remotion
          const job = startEngineJob({
            repoRoot: REPO_ROOT,
            projectId,
            action: body.action,
            topic: typeof body.topic === "string" ? body.topic.trim() : undefined,
            style: safeStyle,
            lang: body.lang === "th" ? "th" : body.lang === "en" ? "en" : undefined,
            series: typeof body.series === "string" ? body.series.trim() : undefined,
            episode: safeEpisode,
            normalizeAudio: remCfg.normalizeAudio,
            targetLufs: remCfg.targetLufs,
            onFinished: async (finishedJob) => {
              if (
                finishedJob.exitCode === 0 &&
                (finishedJob.action === "render-vertical" ||
                  finishedJob.action === "render-landscape")
              ) {
                const latest = loadStudioData(DATA_PATH)
                const cloudCfg = latest.settings.cloudSync
                if (cloudCfg.autoSyncAfterRender && isCloudSyncConfigured(REPO_ROOT, cloudCfg)) {
                  finishedJob.logs.push(
                    `[Cloud Sync] Auto-pushing "${projectId}" to ${cloudCfg.provider.toUpperCase()}...`
                  )
                  const syncRes = await pushCloudSync(REPO_ROOT, cloudCfg, { projectId })
                  await withStudioDataLock(DATA_PATH, () => {
                    const fresh = loadStudioData(DATA_PATH)
                    recordCloudSyncRun(fresh, syncRes.entry, syncRes.projectUpdates)
                    saveStudioData(DATA_PATH, fresh)
                  })
                  finishedJob.logs.push(
                    `[Cloud Sync] Uploaded ${syncRes.entry.uploaded} file(s), skipped ${syncRes.entry.skipped}.`
                  )
                }
              }
            },
          })
          return jsonResponse({ job, jobs: listJobs() }, 202)
        }
      }

      if (pathname === "/api/metrics/import" && req.method === "POST") {
        const body = (await req.json()) as { content?: string }
        if (!body.content?.trim()) {
          return jsonResponse({ error: "Paste CSV or JSON performance data to import." }, 400)
        }
        let rows: ReturnType<typeof parseMetricsImport>
        try {
          rows = parseMetricsImport(body.content)
        } catch (err) {
          if (err instanceof MetricsImportError) {
            return jsonResponse({ error: err.message }, 400)
          }
          throw err
        }
        if (rows.length === 0) {
          return jsonResponse({ error: "No valid rows found. Check column headers (projectId, platform, views, ...)." }, 400)
        }
        const imported = await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          let count = 0
          for (const row of rows) {
            if (!isSafeProjectId(row.projectId)) continue
            if (row.metrics.url && !isSafeHttpUrl(row.metrics.url)) {
              row.metrics.url = undefined
            }
            upsertPlatformPerformance(studioData, row.projectId, row.platform, row.metrics)
            count += 1
          }
          saveStudioData(DATA_PATH, studioData)
          return count
        })
        return jsonResponse({ imported, state: buildStatePayload() })
      }

      if (pathname === "/api/tiktok/auth/status" && req.method === "GET") {
        return jsonResponse(getTikTokAuthStatusPayload())
      }

      if (pathname === "/api/tiktok/auth/disconnect" && req.method === "POST") {
        deleteTikTokTokenFile(TUTORIAL_ROOT)
        return jsonResponse({
          status: getTikTokAuthStatusPayload(),
          state: buildStatePayload(),
        })
      }

      if (pathname === "/api/tiktok/auth/start" && req.method === "GET") {
        loadWorkspaceEnv(REPO_ROOT)
        prunePendingTikTokOAuth()
        const cfg = loadTikTokClientConfig(getStudioTikTokRedirectUri(), { mode: "studio" })
        if (!cfg.clientKey || !cfg.clientSecret) {
          return htmlResponse(
            `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:40px;background:#0b0f17;color:#f8fafc;max-width:640px;margin:auto;">` +
              `<h2>TikTok Desktop Credentials Missing</h2>` +
              `<p>Add <code>TIKTOK_CLIENT_KEY</code> and <code>TIKTOK_CLIENT_SECRET</code> to your <code>.env</code> file, and register this Redirect URI under <strong>Login Kit (Desktop)</strong>:</p>` +
              `<pre style="background:#161d2b;padding:12px;border-radius:6px;">${escapeHtml(cfg.redirectUri)}</pre>` +
              `<p><a href="/" style="color:#60a5fa;">← Back to Code Motion Studio</a></p>` +
              `</body></html>`,
            400
          )
        }
        const scopesParam = url.searchParams.get("scopes")
        const scopes = scopesParam ? parseTikTokScopes(scopesParam) : cfg.scopes
        const state = randomBytes(16).toString("hex")
        const codeVerifier = generateTikTokCodeVerifier(64)
        const codeChallenge = generateTikTokCodeChallenge(codeVerifier)

        pendingTikTokOAuth.set(state, {
          codeVerifier,
          redirectUri: cfg.redirectUri,
          scopes,
          createdAt: Date.now(),
        })

        const authorizeUrl = buildTikTokAuthorizeUrl({
          clientKey: cfg.clientKey,
          redirectUri: cfg.redirectUri,
          scopes,
          state,
          codeChallenge,
        })
        return Response.redirect(authorizeUrl, 302)
      }

      if (
        (pathname === "/api/tiktok/callback" || pathname === "/api/tiktok/callback/") &&
        req.method === "GET"
      ) {
        loadWorkspaceEnv(REPO_ROOT)
        prunePendingTikTokOAuth()
        const error = url.searchParams.get("error")
        const errorDesc = url.searchParams.get("error_description")
        const state = url.searchParams.get("state") || ""
        const code = url.searchParams.get("code") || ""

        if (error) {
          if (state) pendingTikTokOAuth.delete(state)
          return htmlResponse(
            `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:40px;background:#0b0f17;color:#f8fafc;max-width:640px;margin:auto;">` +
              `<h2>TikTok Authorization Cancelled</h2>` +
              `<p>${escapeHtml(error)}: ${escapeHtml(errorDesc || "Authorization was not granted.")}</p>` +
              `<p><a href="/" style="color:#60a5fa;">← Return to Studio</a></p>` +
              `</body></html>`,
            400
          )
        }

        const pending = pendingTikTokOAuth.get(state)
        pendingTikTokOAuth.delete(state)
        if (!pending || !code) {
          return htmlResponse(
            `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:40px;background:#0b0f17;color:#f8fafc;max-width:640px;margin:auto;">` +
              `<h2>Invalid or Expired TikTok OAuth State</h2>` +
              `<p>Please start the connection again from Code Motion Studio.</p>` +
              `<p><a href="/" style="color:#60a5fa;">← Return to Studio</a></p>` +
              `</body></html>`,
            400
          )
        }

        const cfg = loadTikTokClientConfig(pending.redirectUri, { mode: "studio" })
        if (!cfg.clientKey || !cfg.clientSecret) {
          return htmlResponse(
            `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:40px;background:#0b0f17;color:#f8fafc;">` +
              `<h2>Missing TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET</h2>` +
              `<p><a href="/" style="color:#60a5fa;">← Return to Studio</a></p>` +
              `</body></html>`,
            500
          )
        }

        const token = await exchangeTikTokAuthCode({
          clientKey: cfg.clientKey,
          clientSecret: cfg.clientSecret,
          code,
          redirectUri: pending.redirectUri,
          codeVerifier: pending.codeVerifier,
        })
        writeTikTokTokenFile(TUTORIAL_ROOT, token)

        return htmlResponse(
          `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:40px;background:#0b0f17;color:#f8fafc;max-width:640px;margin:auto;">` +
            `<h2>✅ TikTok Connected</h2>` +
            `<p>Saved local token to <code>examples/tutorial/.tiktok-token.json</code>.</p>` +
            `<p>Scopes: <code>${escapeHtml(token.scope || pending.scopes.join(","))}</code></p>` +
            `<p>Redirecting back to Code Motion Studio...</p>` +
            `<script>setTimeout(function(){ if(window.opener && !window.opener.closed){ window.opener.postMessage({type:"tiktok-oauth-connected"}, window.location.origin); window.close(); } else { window.location.replace("/?tiktok=connected"); } }, 600);</script>` +
            `<p><a href="/?tiktok=connected" style="color:#60a5fa;">Continue to Studio →</a></p>` +
            `</body></html>`
        )
      }

      if (pathname === "/api/gdrive/auth/status" && req.method === "GET") {
        return jsonResponse(getGoogleDriveAuthStatusPayload())
      }

      if (pathname === "/api/gdrive/auth/disconnect" && req.method === "POST") {
        deleteGoogleDriveToken(REPO_ROOT)
        return jsonResponse({
          status: getGoogleDriveAuthStatusPayload(),
          state: buildStatePayload(),
        })
      }

      if (pathname === "/api/gdrive/auth/start" && req.method === "GET") {
        loadWorkspaceEnv(REPO_ROOT)
        prunePendingGoogleDriveOAuth()
        const redirectUri = getStudioGoogleDriveRedirectUri()
        const cfg = resolveGoogleDriveClientConfig(REPO_ROOT, readStoredCloudSecrets(REPO_ROOT))
        if (!cfg.clientId || !cfg.clientSecret) {
          return htmlResponse(
            `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:40px;background:#0b0f17;color:#f8fafc;max-width:640px;margin:auto;">` +
              `<h2>Google Drive OAuth Credentials Missing</h2>` +
              `<p>Add <code>GOOGLE_DRIVE_CLIENT_ID</code> &amp; <code>GOOGLE_DRIVE_CLIENT_SECRET</code> in Settings (or <code>.env</code> / <code>client_secrets.json</code>), and register this Authorized Redirect URI in Google Cloud Console:</p>` +
              `<pre style="background:#161d2b;padding:12px;border-radius:6px;">${escapeHtml(redirectUri)}</pre>` +
              `<p><a href="/" style="color:#60a5fa;">← Back to Code Motion Studio</a></p>` +
              `</body></html>`,
            400
          )
        }
        const state = randomBytes(16).toString("hex")
        const codeVerifier = generateGoogleCodeVerifier()
        const codeChallenge = generateGoogleCodeChallenge(codeVerifier)

        pendingGoogleDriveOAuth.set(state, {
          codeVerifier,
          redirectUri,
          createdAt: Date.now(),
        })

        const authorizeUrl = buildGoogleDriveAuthorizeUrl({
          clientId: cfg.clientId,
          redirectUri,
          state,
          codeChallenge,
        })
        return Response.redirect(authorizeUrl, 302)
      }

      if (
        (pathname === "/api/gdrive/callback" || pathname === "/api/gdrive/callback/") &&
        req.method === "GET"
      ) {
        loadWorkspaceEnv(REPO_ROOT)
        prunePendingGoogleDriveOAuth()
        const error = url.searchParams.get("error")
        const state = url.searchParams.get("state") || ""
        const code = url.searchParams.get("code") || ""

        if (error) {
          if (state) pendingGoogleDriveOAuth.delete(state)
          return htmlResponse(
            `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:40px;background:#0b0f17;color:#f8fafc;max-width:640px;margin:auto;">` +
              `<h2>Google Drive Authorization Cancelled</h2>` +
              `<p>${escapeHtml(error)}</p>` +
              `<p><a href="/" style="color:#60a5fa;">← Return to Studio</a></p>` +
              `</body></html>`,
            400
          )
        }

        const pending = pendingGoogleDriveOAuth.get(state)
        pendingGoogleDriveOAuth.delete(state)
        if (!pending || !code) {
          return htmlResponse(
            `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:40px;background:#0b0f17;color:#f8fafc;max-width:640px;margin:auto;">` +
              `<h2>Invalid or Expired Google Drive OAuth State</h2>` +
              `<p>Please start the connection again from Studio Settings → Cloud Storage Sync.</p>` +
              `<p><a href="/" style="color:#60a5fa;">← Return to Studio</a></p>` +
              `</body></html>`,
            400
          )
        }

        const cfg = resolveGoogleDriveClientConfig(REPO_ROOT, readStoredCloudSecrets(REPO_ROOT))
        if (!cfg.clientId || !cfg.clientSecret) {
          return htmlResponse(
            `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:40px;background:#0b0f17;color:#f8fafc;">` +
              `<h2>Missing Google OAuth Client Credentials</h2>` +
              `<p><a href="/" style="color:#60a5fa;">← Return to Studio</a></p>` +
              `</body></html>`,
            500
          )
        }

        const token = await exchangeGoogleDriveAuthCode({
          clientId: cfg.clientId,
          clientSecret: cfg.clientSecret,
          code,
          redirectUri: pending.redirectUri,
          codeVerifier: pending.codeVerifier,
        })
        writeGoogleDriveToken(REPO_ROOT, token)

        return htmlResponse(
          `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:40px;background:#0b0f17;color:#f8fafc;max-width:640px;margin:auto;">` +
            `<h2>✅ Google Drive Connected</h2>` +
            `<p>Connected account: <strong>${escapeHtml(token.email || "Google Drive")}</strong></p>` +
            `<p>Saved local token to <code>projects/.gdrive-token.json</code> (0600, excluded from sync).</p>` +
            `<p>Redirecting back to Code Motion Studio...</p>` +
            `<script>setTimeout(function(){ if(window.opener && !window.opener.closed){ window.opener.postMessage({type:"gdrive-oauth-connected"}, window.location.origin); window.close(); } else { window.location.replace("/?gdrive=connected"); } }, 600);</script>` +
            `<p><a href="/?gdrive=connected" style="color:#60a5fa;">Continue to Studio →</a></p>` +
            `</body></html>`
        )
      }

      if (pathname === "/api/channels/sync-all" && req.method === "POST") {
        const scratchData = loadStudioData(DATA_PATH)
        const projects = scanAllProjects(REPO_ROOT, scratchData)
        const channels = getAllChannelSyncStates(REPO_ROOT, scratchData)
        const results: Array<{ platform: SocialChannelPlatform; ok: boolean; detail: string }> = []
        const syncedPlatforms: Array<{ platform: SocialChannelPlatform; updatedProjects: string[] }> = []

        for (const p of SOCIAL_CHANNEL_PLATFORMS) {
          if (p === "yt" && !channels.yt.handle) {
            results.push({
              platform: p,
              ok: false,
              detail: "Set your YouTube @handle or REMOTION_YOUTUBE_HANDLE first",
            })
            continue
          }
          if (p !== "yt" && !channels[p].apiConfigured) {
            results.push({
              platform: p,
              ok: false,
              detail: `Missing ${channels[p].missingEnvKeys.join(" & ")}`,
            })
            continue
          }
          try {
            const res = await syncSocialChannel(REPO_ROOT, p, projects, scratchData)
            syncedPlatforms.push({ platform: p, updatedProjects: res.updatedProjects })
            results.push({
              platform: p,
              ok: true,
              detail: `${res.channel.posts.length} posts (${res.matchedCount} matched)`,
            })
          } catch (err) {
            results.push({
              platform: p,
              ok: false,
              detail: err instanceof Error ? err.message : String(err),
            })
          }
        }
        if (syncedPlatforms.length > 0) {
          await withStudioDataLock(DATA_PATH, () => {
            const latest = loadStudioData(DATA_PATH)
            for (const { platform: p, updatedProjects } of syncedPlatforms) {
              mergeChannelSyncResult(latest, scratchData, p, updatedProjects)
            }
            saveStudioData(DATA_PATH, latest)
          })
        }
        return jsonResponse({ results, state: buildStatePayload() })
      }

      const chanMatch = pathname.match(/^\/api\/channels\/(yt|tt|ig|fb)\/(sync|profile|add-post|link|import)$/)
      if (chanMatch) {
        const platform = chanMatch[1] as SocialChannelPlatform
        const op = chanMatch[2]

        if (op === "sync" && req.method === "POST") {
          const body = (await req.json().catch(() => ({}))) as { handleOrUrl?: string }
          const scratchData = loadStudioData(DATA_PATH)
          const projects = scanAllProjects(REPO_ROOT, scratchData)
          const result = await syncSocialChannel(
            REPO_ROOT,
            platform,
            projects,
            scratchData,
            body.handleOrUrl
          )
          await withStudioDataLock(DATA_PATH, () => {
            const latest = loadStudioData(DATA_PATH)
            mergeChannelSyncResult(latest, scratchData, platform, result.updatedProjects)
            saveStudioData(DATA_PATH, latest)
          })
          return jsonResponse({ ...result, state: buildStatePayload() })
        }

        if (op === "profile" && req.method === "PATCH") {
          const body = (await req.json()) as { handleOrUrl?: string; followerCount?: number }
          const channel = await withStudioDataLock(DATA_PATH, () => {
            const studioData = loadStudioData(DATA_PATH)
            const updated = updateChannelProfileState(REPO_ROOT, platform, studioData, body)
            saveStudioData(DATA_PATH, studioData)
            return updated
          })
          return jsonResponse({ channel, state: buildStatePayload() })
        }

        if (op === "add-post" && req.method === "POST") {
          const body = (await req.json()) as {
            url?: string
            title?: string
            views?: number
            likes?: number
            comments?: number
            shares?: number
            saves?: number
            followersGained?: number
            projectId?: string
          }
          if (!body.url?.trim()) {
            return jsonResponse({ error: "Post URL is required." }, 400)
          }
          if (!isSafeHttpUrl(body.url)) {
            return jsonResponse({ error: "Post URL must start with http:// or https://." }, 400)
          }
          if (body.projectId && !isSafeProjectId(body.projectId)) {
            return jsonResponse({ error: "Invalid projectId." }, 400)
          }
          const res = await withStudioDataLock(DATA_PATH, async () => {
            const studioData = loadStudioData(DATA_PATH)
            const projects = scanAllProjects(REPO_ROOT, studioData)
            const added = await addManualOrOembedChannelPost(REPO_ROOT, platform, projects, studioData, {
              url: body.url!,
              title: body.title,
              views: body.views,
              likes: body.likes,
              comments: body.comments,
              shares: body.shares,
              saves: body.saves,
              followersGained: body.followersGained,
              projectId: body.projectId,
            })
            saveStudioData(DATA_PATH, studioData)
            return added
          })
          return jsonResponse({ ...res, state: buildStatePayload() }, 201)
        }

        if (op === "link" && req.method === "POST") {
          const body = (await req.json()) as { externalId?: string; projectId?: string | null }
          if (!body.externalId) return jsonResponse({ error: "externalId is required." }, 400)
          if (body.projectId && !isSafeProjectId(body.projectId)) {
            return jsonResponse({ error: "Invalid projectId." }, 400)
          }
          const found = await withStudioDataLock(DATA_PATH, () => {
            const studioData = loadStudioData(DATA_PATH)
            if (!studioData.channelSyncs) studioData.channelSyncs = {}
            const all = getAllChannelSyncStates(REPO_ROOT, studioData)
            const channel = all[platform]
            const post = channel.posts.find((p) => p.externalId === body.externalId)
            if (!post) return false

            if (!body.projectId) {
              post.matchedProjectId = undefined
              post.matchConfidence = 0
              post.matchReason = undefined
              post.linkedManually = false
            } else {
              for (const other of channel.posts) {
                if (other.externalId !== post.externalId && other.matchedProjectId === body.projectId) {
                  other.matchedProjectId = undefined
                  other.matchConfidence = 0
                  other.linkedManually = false
                }
              }
              post.matchedProjectId = body.projectId
              post.matchConfidence = 1
              post.matchReason = "Manual link"
              post.linkedManually = true

              const prev = studioData.overrides[body.projectId]?.performance?.[platform]
              upsertPlatformPerformance(studioData, body.projectId, platform, {
                url: post.url,
                externalId: post.externalId,
                publishedAt: post.publishedAt ?? prev?.publishedAt,
                views: Math.max(post.views, prev?.views ?? 0),
                likes: Math.max(post.likes, prev?.likes ?? 0),
                comments: Math.max(post.comments, prev?.comments ?? 0),
                shares: Math.max(post.shares, prev?.shares ?? 0),
                saves: Math.max(post.saves, prev?.saves ?? 0),
                followersGained: prev?.followersGained ?? 0,
                avgWatchPercent: prev?.avgWatchPercent,
                ctrPercent: prev?.ctrPercent,
                notes: prev?.notes,
                source:
                  post.source === "youtube-rss" || post.source === "youtube-public"
                    ? "youtube-auto"
                    : post.source,
              })
              upsertProjectOverride(studioData, body.projectId, { status: "published" })
            }

            // Keep legacy youtubeSync in sync too
            if (platform === "yt" && studioData.youtubeSync) {
              const legacy = studioData.youtubeSync.videos.find((v) => v.videoId === body.externalId)
              if (legacy) {
                legacy.matchedProjectId = post.matchedProjectId
                legacy.matchConfidence = post.matchConfidence
                legacy.matchReason = post.matchReason
                legacy.linkedManually = post.linkedManually
              }
            }

            studioData.channelSyncs[platform] = channel
            saveStudioData(DATA_PATH, studioData)
            return true
          })
          if (!found) return jsonResponse({ error: "Post not found." }, 404)
          return jsonResponse({ state: buildStatePayload() })
        }

        if (op === "import" && req.method === "POST") {
          const body = (await req.json()) as { externalId?: string }
          if (!body.externalId) return jsonResponse({ error: "externalId is required." }, 400)
          const id = await withStudioDataLock(DATA_PATH, () => {
            const studioData = loadStudioData(DATA_PATH)
            if (!studioData.channelSyncs) studioData.channelSyncs = {}
            const all = getAllChannelSyncStates(REPO_ROOT, studioData)
            const channel = all[platform]
            const post = channel.posts.find((p) => p.externalId === body.externalId)
            if (!post) return null

            const existingIds = new Set(scanAllProjects(REPO_ROOT, studioData).map((p) => p.id))
            const baseId = slugifyProjectId(post.title) || `${platform}-${post.externalId.slice(-8).toLowerCase()}`
            const uniqueId = resolveUniqueProjectId(baseId, existingIds, post.externalId)
            upsertProjectOverride(studioData, uniqueId, {
              title: post.title,
              topic: post.title,
              status: "published",
              style: "custom",
              lang: /[\u0E00-\u0E7F]/.test(post.title) ? "th" : "en",
              hookText: post.description?.split("\n")[0]?.slice(0, 180),
              notes: `Auto-imported from ${platform.toUpperCase()} (${post.url})`,
              targetPlatforms: [platform],
              isDraftOnly: true,
            })
            upsertPlatformPerformance(studioData, uniqueId, platform, {
              url: post.url,
              externalId: post.externalId,
              publishedAt: post.publishedAt,
              views: post.views,
              likes: post.likes,
              comments: post.comments,
              shares: post.shares,
              saves: post.saves,
              followersGained: 0,
              source:
                post.source === "youtube-rss" || post.source === "youtube-public"
                  ? "youtube-auto"
                  : post.source,
            })
            post.matchedProjectId = uniqueId
            post.matchConfidence = 1
            post.matchReason = `Imported from ${platform.toUpperCase()}`
            post.linkedManually = true
            studioData.channelSyncs[platform] = channel
            saveStudioData(DATA_PATH, studioData)
            return uniqueId
          })
          if (!id) return jsonResponse({ error: "Post not found." }, 404)
          return jsonResponse({ id, state: buildStatePayload() }, 201)
        }
      }

      if (pathname === "/api/youtube/sync" && req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as { handleOrUrl?: string }
        const scratchData = loadStudioData(DATA_PATH)
        const projects = scanAllProjects(REPO_ROOT, scratchData)
        const result = await syncYouTubeChannel(REPO_ROOT, projects, scratchData, body.handleOrUrl)
        await withStudioDataLock(DATA_PATH, () => {
          const latest = loadStudioData(DATA_PATH)
          mergeChannelSyncResult(latest, scratchData, "yt", result.updatedProjects)
          saveStudioData(DATA_PATH, latest)
        })
        return jsonResponse({ ...result, state: buildStatePayload() })
      }

      if (pathname === "/api/youtube/link" && req.method === "POST") {
        const body = (await req.json()) as { videoId?: string; projectId?: string | null }
        if (!body.videoId) {
          return jsonResponse({ error: "videoId is required." }, 400)
        }
        if (body.projectId && !isSafeProjectId(body.projectId)) {
          return jsonResponse({ error: "Invalid projectId." }, 400)
        }
        const status = await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          const sync = studioData.youtubeSync
          if (!sync) return "no-sync" as const
          const video = sync.videos.find((v) => v.videoId === body.videoId)
          if (!video) return "not-found" as const

          if (!body.projectId) {
            video.matchedProjectId = undefined
            video.matchConfidence = 0
            video.matchReason = undefined
            video.linkedManually = false
            saveStudioData(DATA_PATH, studioData)
            return "ok" as const
          }

          // Clear any other video linked to the same projectId
          for (const other of sync.videos) {
            if (other.videoId !== video.videoId && other.matchedProjectId === body.projectId) {
              other.matchedProjectId = undefined
              other.matchConfidence = 0
              other.linkedManually = false
            }
          }

          video.matchedProjectId = body.projectId
          video.matchConfidence = 1
          video.matchReason = "Manual link"
          video.linkedManually = true

          const existingYt = studioData.overrides[body.projectId]?.performance?.yt
          upsertPlatformPerformance(studioData, body.projectId, "yt", {
            url: video.url,
            externalId: video.videoId,
            publishedAt: video.publishedAt ?? existingYt?.publishedAt,
            views: Math.max(video.views, existingYt?.views ?? 0),
            likes: Math.max(video.likes, existingYt?.likes ?? 0),
            comments: Math.max(video.comments, existingYt?.comments ?? 0),
            shares: existingYt?.shares ?? 0,
            saves: existingYt?.saves ?? 0,
            followersGained: existingYt?.followersGained ?? 0,
            avgWatchPercent: existingYt?.avgWatchPercent,
            ctrPercent: existingYt?.ctrPercent,
            notes: existingYt?.notes,
            source: video.source === "youtube-api" ? "youtube-api" : "youtube-auto",
          })
          upsertProjectOverride(studioData, body.projectId, { status: "published" })
          saveStudioData(DATA_PATH, studioData)
          return "ok" as const
        })
        if (status === "no-sync") return jsonResponse({ error: "Run YouTube Auto-Detect first." }, 400)
        if (status === "not-found") return jsonResponse({ error: `Detected video "${body.videoId}" not found.` }, 404)
        return jsonResponse({ state: buildStatePayload() })
      }

      if (pathname === "/api/youtube/import" && req.method === "POST") {
        const body = (await req.json()) as { videoId?: string }
        if (!body.videoId) return jsonResponse({ error: "videoId is required." }, 400)
        const id = await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          const video = studioData.youtubeSync?.videos.find((v) => v.videoId === body.videoId)
          if (!video) return null

          const existingIds = new Set(scanAllProjects(REPO_ROOT, studioData).map((p) => p.id))
          const baseId = slugifyProjectId(video.title) || `yt-${video.videoId.toLowerCase()}`
          const uniqueId = resolveUniqueProjectId(baseId, existingIds, video.videoId)
          upsertProjectOverride(studioData, uniqueId, {
            title: video.title,
            topic: video.title,
            status: "published",
            style: "custom",
            lang: /[\u0E00-\u0E7F]/.test(video.title) ? "th" : "en",
            hookText: video.description?.split("\n")[0]?.slice(0, 180),
            notes: `Auto-imported from YouTube (${video.url})`,
            targetPlatforms: ["yt"],
            isDraftOnly: true,
          })
          upsertPlatformPerformance(studioData, uniqueId, "yt", {
            url: video.url,
            externalId: video.videoId,
            publishedAt: video.publishedAt,
            views: video.views,
            likes: video.likes,
            comments: video.comments,
            shares: 0,
            saves: 0,
            followersGained: 0,
            source: video.source === "youtube-api" ? "youtube-api" : "youtube-auto",
          })
          video.matchedProjectId = uniqueId
          video.matchConfidence = 1
          video.matchReason = "Imported from YouTube"
          video.linkedManually = true
          saveStudioData(DATA_PATH, studioData)
          return uniqueId
        })
        if (!id) return jsonResponse({ error: "Detected video not found." }, 404)
        return jsonResponse({ id, state: buildStatePayload() }, 201)
      }

      if (pathname === "/api/ideas/save" && req.method === "POST") {
        const idea = (await req.json()) as IdeaSuggestion
        if (!idea?.title) return jsonResponse({ error: "Idea title required" }, 400)
        await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          saveOrUpdateIdea(studioData, idea)
          saveStudioData(DATA_PATH, studioData)
        })
        return jsonResponse({ state: buildStatePayload() })
      }

      if (pathname === "/api/ideas/promote" && req.method === "POST") {
        const body = (await req.json()) as { idea: IdeaSuggestion; scaffold?: boolean }
        const idea = body.idea
        if (!idea?.title) return jsonResponse({ error: "Idea payload required" }, 400)
        const id = slugifyProjectId(idea.title) || `idea-${Date.now()}`
        const safeStyle = idea.style && VALID_STYLE_IDS.has(idea.style) ? idea.style : "tech-glow"
        const safeLang = idea.lang && VALID_LANGS.has(idea.lang) ? idea.lang : "en"
        await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          upsertProjectOverride(studioData, id, {
            title: idea.title,
            topic: idea.title,
            status: body.scaffold ? "in-progress" : "draft",
            style: safeStyle,
            lang: safeLang,
            series: idea.series,
            hookText: idea.hook,
            notes: [
              idea.rationale ? `Rationale: ${idea.rationale}` : "",
              idea.followerAngle ? `Follower angle: ${idea.followerAngle}` : "",
              idea.pollPrompt ? `Poll prompt: ${idea.pollPrompt}` : "",
            ]
              .filter(Boolean)
              .join("\n"),
            priority: "high",
            targetPlatforms: idea.platforms?.length
              ? idea.platforms.filter((p) => ALL_PLATFORMS.includes(p))
              : ["yt", "tt", "ig"],
            isDraftOnly: !body.scaffold,
          })
          saveOrUpdateIdea(studioData, { ...idea, promotedProjectId: id })
          saveStudioData(DATA_PATH, studioData)
        })

        let job = null
        if (body.scaffold) {
          job = startEngineJob({
            repoRoot: REPO_ROOT,
            projectId: id,
            action: "generate",
            topic: idea.title,
            style: safeStyle,
            lang: safeLang === "th" ? "th" : "en",
            series: idea.series,
          })
        }

        return jsonResponse({ id, job, state: buildStatePayload() }, 201)
      }

      if (pathname === "/api/advisor/ai" && req.method === "POST") {
        const body = (await req.json()) as { focus?: string }
        const snapshot = loadStudioData(DATA_PATH)
        const projects = scanAllProjects(REPO_ROOT, snapshot)
        const report = buildGrowthReport(REPO_ROOT, projects, snapshot)
        const result = await runAiGrowthAdvisor(
          REPO_ROOT,
          projects,
          report,
          body.focus?.trim() || "Grow followers fastest across YouTube Shorts, TikTok, and Instagram Reels"
        )
        await withStudioDataLock(DATA_PATH, () => {
          const studioData = loadStudioData(DATA_PATH)
          studioData.aiAdviceHistory.unshift({
            at: new Date().toISOString(),
            provider: result.provider,
            focus: body.focus?.trim() || "Follower Growth",
            summary: result.summary,
            ideas: result.ideas,
            followerTactics: result.followerTactics,
          })
          studioData.aiAdviceHistory = studioData.aiAdviceHistory.slice(0, 12)
          for (const idea of result.ideas) {
            saveOrUpdateIdea(studioData, idea)
          }
          saveStudioData(DATA_PATH, studioData)
        })
        return jsonResponse({ result, state: buildStatePayload() })
      }

      // Fallback: serve Remotion staticFile(...) assets from examples/tutorial/public/
      if (
        (req.method === "GET" || req.method === "HEAD") &&
        !pathname.startsWith("/api/") &&
        !pathname.startsWith("/media/")
      ) {
        let rel: string | null = null
        try {
          rel = decodeURIComponent(pathname).replace(/^\/+/, "")
        } catch {
          rel = null
        }
        if (rel) {
          const full = resolve(PUBLIC_DIR, rel)
          if (isAllowedPublicAssetPath(PUBLIC_DIR, full) && existsSync(full)) {
            return serveStaticPublicFile(req, full)
          }
        }
      }

      return jsonResponse({ error: "Not found" }, 404)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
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
    if (!autoStartWithStudio) {
      await getLocalTtsStatus(REPO_ROOT, port)
      return
    }
    if (!isLocalTtsInstalled(REPO_ROOT)) {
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
      `[Social Auto-Detect] Startup sync skipped: ${err instanceof Error ? err.message : String(err)}`
    )
  }
})()
