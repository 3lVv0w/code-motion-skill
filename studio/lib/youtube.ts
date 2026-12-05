import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { loadWorkspaceEnv } from "./metrics"
import { upsertPlatformPerformance, upsertProjectOverride } from "./store"
import type {
  DetectedYouTubeVideo,
  ProjectRecord,
  StudioDataFile,
  YouTubeChannelSyncState,
} from "./types"

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
}

export function normalizeYouTubeHandle(raw: string | undefined): {
  handle: string
  channelUrl: string
  channelIdDirect?: string
} {
  const fallback = "@KMVSD"
  const input = (raw || "").trim() || fallback

  // Direct UC... channel ID
  if (/^UC[a-zA-Z0-9_-]{22}$/.test(input)) {
    return {
      handle: input,
      channelUrl: `https://www.youtube.com/channel/${input}`,
      channelIdDirect: input,
    }
  }

  // URL form
  if (/^https?:\/\//i.test(input)) {
    try {
      const u = new URL(input)
      const handleMatch = u.pathname.match(/\/(@[^/]+)/)
      if (handleMatch) {
        return {
          handle: handleMatch[1],
          channelUrl: `https://www.youtube.com/${handleMatch[1]}`,
        }
      }
      const cidMatch = u.pathname.match(/\/channel\/(UC[a-zA-Z0-9_-]{22})/)
      if (cidMatch) {
        return {
          handle: cidMatch[1],
          channelUrl: `https://www.youtube.com/channel/${cidMatch[1]}`,
          channelIdDirect: cidMatch[1],
        }
      }
    } catch {
      // Fall through
    }
  }

  const handle = input.startsWith("@") ? input : `@${input.replace(/^\/+/, "")}`
  return {
    handle,
    channelUrl: `https://www.youtube.com/${handle}`,
  }
}

export function parseCompactCount(text: string | undefined): number {
  if (!text) return 0
  const cleaned = text.replace(/,/g, "").trim()
  const match = cleaned.match(/(\d+(?:\.\d+)?)\s*([KMB])?/i)
  if (!match) return 0
  const base = Number(match[1])
  if (!Number.isFinite(base)) return 0
  const suffix = (match[2] || "").toUpperCase()
  if (suffix === "K") return Math.round(base * 1_000)
  if (suffix === "M") return Math.round(base * 1_000_000)
  if (suffix === "B") return Math.round(base * 1_000_000_000)
  return Math.round(base)
}

async function getOptionalYouTubeApiAuth(
  repoRoot: string
): Promise<{ bearer?: string; apiKey?: string }> {
  loadWorkspaceEnv(repoRoot)
  const tutorialRoot = join(repoRoot, "examples", "tutorial")
  const tokenPath = join(tutorialRoot, ".youtube-token.json")

  if (existsSync(tokenPath)) {
    try {
      const tokenData = JSON.parse(readFileSync(tokenPath, "utf8")) as {
        access_token?: string
        refresh_token?: string
        expiry_date?: number
      }
      if (tokenData.access_token && tokenData.expiry_date && tokenData.expiry_date > Date.now() + 60_000) {
        return { bearer: tokenData.access_token }
      }
      let clientId = process.env.YOUTUBE_CLIENT_ID
      let clientSecret = process.env.YOUTUBE_CLIENT_SECRET
      const secretsPath = join(tutorialRoot, "client_secrets.json")
      if ((!clientId || !clientSecret) && existsSync(secretsPath)) {
        const raw = JSON.parse(readFileSync(secretsPath, "utf8"))
        const creds = raw.installed || raw.web || raw
        clientId = creds.client_id
        clientSecret = creds.client_secret
      }
      if (tokenData.refresh_token && clientId && clientSecret) {
        const res = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            refresh_token: tokenData.refresh_token,
            grant_type: "refresh_token",
          }).toString(),
        })
        if (res.ok) {
          const fresh = (await res.json()) as { access_token: string; expires_in: number }
          tokenData.access_token = fresh.access_token
          tokenData.expiry_date = Date.now() + fresh.expires_in * 1000
          writeFileSync(tokenPath, JSON.stringify(tokenData, null, 2))
          return { bearer: fresh.access_token }
        }
      }
    } catch {
      // Ignore invalid token
    }
  }

  if (process.env.YOUTUBE_API_KEY) {
    return { apiKey: process.env.YOUTUBE_API_KEY }
  }
  return {}
}

function extractYtInitialData(html: string): unknown | null {
  const patterns = [
    /var ytInitialData = (\{[\s\S]*?\});<\/script>/,
    /window\["ytInitialData"\] = (\{[\s\S]*?\});/,
  ]
  for (const re of patterns) {
    const m = html.match(re)
    if (m?.[1]) {
      try {
        return JSON.parse(m[1])
      } catch {
        continue
      }
    }
  }
  return null
}

function collectPublicTabVideos(
  node: unknown,
  isShortTab: boolean,
  out: Map<string, Partial<DetectedYouTubeVideo>>
): void {
  if (!node || typeof node !== "object") return
  if (Array.isArray(node)) {
    for (const item of node) collectPublicTabVideos(item, isShortTab, out)
    return
  }

  const obj = node as Record<string, unknown>

  // Standard videoRenderer
  if (obj.videoRenderer && typeof obj.videoRenderer === "object") {
    const vr = obj.videoRenderer as Record<string, any>
    const videoId = typeof vr.videoId === "string" ? vr.videoId : null
    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      const title =
        vr.title?.runs?.map((r: any) => r.text).join("") ||
        vr.title?.simpleText ||
        ""
      const viewText =
        vr.viewCountText?.simpleText ||
        vr.shortViewCountText?.simpleText ||
        vr.viewCountText?.runs?.map((r: any) => r.text).join("") ||
        ""
      const views = parseCompactCount(viewText)
      const prev = out.get(videoId)
      out.set(videoId, {
        ...(prev ?? {}),
        videoId,
        title: title || prev?.title || videoId,
        url: isShortTab
          ? `https://www.youtube.com/shorts/${videoId}`
          : `https://www.youtube.com/watch?v=${videoId}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        isShort: isShortTab || Boolean(prev?.isShort) || /#shorts\b/i.test(title),
        views: Math.max(views, prev?.views ?? 0),
        likes: prev?.likes ?? 0,
        comments: prev?.comments ?? 0,
        source: prev?.source ?? "youtube-public",
      })
    }
  }

  // Shorts shortsLockupViewModel
  if (obj.shortsLockupViewModel && typeof obj.shortsLockupViewModel === "object") {
    const sl = obj.shortsLockupViewModel as Record<string, any>
    const entityId = typeof sl.entityId === "string" ? sl.entityId : ""
    const videoId =
      sl.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId ||
      entityId.replace(/^shorts-shelf-item-/, "")
    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      const title =
        sl.overlayMetadata?.primaryText?.content ||
        sl.accessibilityText?.split(",")[0] ||
        ""
      const viewText =
        sl.overlayMetadata?.secondaryText?.content || sl.accessibilityText || ""
      const views = parseCompactCount(viewText)
      const prev = out.get(videoId)
      out.set(videoId, {
        ...(prev ?? {}),
        videoId,
        title: title || prev?.title || videoId,
        url: `https://www.youtube.com/shorts/${videoId}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        isShort: true,
        views: Math.max(views, prev?.views ?? 0),
        likes: prev?.likes ?? 0,
        comments: prev?.comments ?? 0,
        source: prev?.source ?? "youtube-public",
      })
    }
  }

  for (const val of Object.values(obj)) {
    if (val && typeof val === "object") {
      collectPublicTabVideos(val, isShortTab, out)
    }
  }
}

export function parseYouTubeRssXml(xml: string): DetectedYouTubeVideo[] {
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
  const out: DetectedYouTubeVideo[] = []

  for (const m of entries) {
    const block = m[1]
    const videoId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim()
    if (!videoId) continue
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? videoId
    const title = decodeHtmlEntities(rawTitle.trim())
    const rawDesc = block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] ?? ""
    const description = decodeHtmlEntities(rawDesc.trim())
    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim()
    const views = Number(block.match(/<media:statistics[^>]*views="(\d+)"/)?.[1] ?? 0)
    const likes = Number(block.match(/<media:starRating[^>]*count="(\d+)"/)?.[1] ?? 0)
    const isShort = /#shorts?\b/i.test(title) || /#shorts?\b/i.test(description)

    out.push({
      videoId,
      title,
      description,
      url: isShort
        ? `https://www.youtube.com/shorts/${videoId}`
        : `https://www.youtube.com/watch?v=${videoId}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      publishedAt,
      isShort,
      views: Number.isFinite(views) ? views : 0,
      likes: Number.isFinite(likes) ? likes : 0,
      comments: 0,
      source: "youtube-rss",
      matchConfidence: 0,
    })
  }
  return out
}

async function fetchViaYouTubeDataApi(
  auth: { bearer?: string; apiKey?: string },
  handle: string,
  channelIdDirect?: string
): Promise<{
  channelId: string
  channelTitle: string
  subscriberCount?: number
  subscriberLabel?: string
  videos: DetectedYouTubeVideo[]
} | null> {
  const headers: Record<string, string> = {}
  if (auth.bearer) headers.Authorization = `Bearer ${auth.bearer}`

  const chUrl = new URL("https://www.googleapis.com/youtube/v3/channels")
  chUrl.searchParams.set("part", "snippet,statistics,contentDetails")
  if (auth.bearer && !channelIdDirect && !handle) {
    chUrl.searchParams.set("mine", "true")
  } else if (channelIdDirect) {
    chUrl.searchParams.set("id", channelIdDirect)
  } else if (handle.startsWith("@")) {
    chUrl.searchParams.set("forHandle", handle)
  } else if (auth.bearer) {
    chUrl.searchParams.set("mine", "true")
  }
  if (auth.apiKey && !auth.bearer) chUrl.searchParams.set("key", auth.apiKey)

  const chRes = await fetch(chUrl.toString(), { headers })
  if (!chRes.ok) return null
  const chData = (await chRes.json()) as { items?: Array<Record<string, any>> }
  const channel = chData.items?.[0]
  if (!channel) return null

  const channelId = String(channel.id)
  const channelTitle = String(channel.snippet?.title || handle)
  const subscriberCount = channel.statistics?.subscriberCount
    ? Number(channel.statistics.subscriberCount)
    : undefined
  const uploadsPlaylistId = channel.contentDetails?.relatedPlaylists?.uploads
  if (!uploadsPlaylistId) {
    return {
      channelId,
      channelTitle,
      subscriberCount,
      subscriberLabel: subscriberCount !== undefined ? `${subscriberCount.toLocaleString()} subscribers` : undefined,
      videos: [],
    }
  }

  const plUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems")
  plUrl.searchParams.set("part", "contentDetails")
  plUrl.searchParams.set("playlistId", uploadsPlaylistId)
  plUrl.searchParams.set("maxResults", "50")
  if (auth.apiKey && !auth.bearer) plUrl.searchParams.set("key", auth.apiKey)

  const plRes = await fetch(plUrl.toString(), { headers })
  if (!plRes.ok) return null
  const plData = (await plRes.json()) as {
    items?: Array<{ contentDetails?: { videoId?: string } }>
  }
  const ids = (plData.items ?? [])
    .map((i) => i.contentDetails?.videoId)
    .filter((id): id is string => Boolean(id))

  if (ids.length === 0) {
    return {
      channelId,
      channelTitle,
      subscriberCount,
      subscriberLabel: subscriberCount !== undefined ? `${subscriberCount.toLocaleString()} subscribers` : undefined,
      videos: [],
    }
  }

  const vidUrl = new URL("https://www.googleapis.com/youtube/v3/videos")
  vidUrl.searchParams.set("part", "snippet,statistics,contentDetails")
  vidUrl.searchParams.set("id", ids.join(","))
  if (auth.apiKey && !auth.bearer) vidUrl.searchParams.set("key", auth.apiKey)

  const vidRes = await fetch(vidUrl.toString(), { headers })
  if (!vidRes.ok) return null
  const vidData = (await vidRes.json()) as { items?: Array<Record<string, any>> }

  const videos: DetectedYouTubeVideo[] = (vidData.items ?? []).map((item) => {
    const id = String(item.id)
    const title = String(item.snippet?.title || id)
    const description = String(item.snippet?.description || "")
    const isoDur = String(item.contentDetails?.duration || "")
    const secMatch = isoDur.match(/^PT(?:(\d+)M)?(?:(\d+)S)?$/)
    const totalSec = secMatch
      ? Number(secMatch[1] || 0) * 60 + Number(secMatch[2] || 0)
      : 999
    const isShort = totalSec <= 65 || /#shorts?\b/i.test(title)

    return {
      videoId: id,
      title,
      description,
      url: isShort
        ? `https://www.youtube.com/shorts/${id}`
        : `https://www.youtube.com/watch?v=${id}`,
      thumbnailUrl:
        item.snippet?.thumbnails?.high?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      publishedAt: item.snippet?.publishedAt,
      isShort,
      views: Number(item.statistics?.viewCount ?? 0),
      likes: Number(item.statistics?.likeCount ?? 0),
      comments: Number(item.statistics?.commentCount ?? 0),
      source: "youtube-api",
      matchConfidence: 0,
    }
  })

  return {
    channelId,
    channelTitle,
    subscriberCount,
    subscriberLabel: subscriberCount !== undefined ? `${subscriberCount.toLocaleString()} subscribers` : undefined,
    videos,
  }
}

async function fetchViaPublicChannel(
  channelUrl: string,
  channelIdDirect?: string
): Promise<{
  channelId: string
  channelTitle: string
  subscriberCount?: number
  subscriberLabel?: string
  videos: DetectedYouTubeVideo[]
}> {
  const headers = {
    "User-Agent": USER_AGENT,
    "Accept-Language": "en-US,en;q=0.9",
  }

  const homeRes = await fetch(channelUrl, { headers })
  if (!homeRes.ok) {
    throw new Error(`Could not load YouTube channel ${channelUrl} (HTTP ${homeRes.status}).`)
  }
  const homeHtml = await homeRes.text()
  const channelId =
    channelIdDirect ||
    homeHtml.match(/"channelId":"(UC[a-zA-Z0-9_-]{22})"/)?.[1] ||
    homeHtml.match(/channel_id=(UC[a-zA-Z0-9_-]{22})/)?.[1] ||
    homeHtml.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/)?.[1]

  if (!channelId) {
    throw new Error(`Could not resolve YouTube channel ID from ${channelUrl}.`)
  }

  const channelTitle = decodeHtmlEntities(
    homeHtml.match(/<meta property="og:title" content="([^"]+)"/)?.[1] || channelId
  )
  const subMatch = homeHtml.match(/(\d+(?:,\d+)*(?:\.\d+)?[KMB]?)\s+subscribers?/i)
  const subscriberLabel = subMatch?.[0]
  const subscriberCount = subMatch ? parseCompactCount(subMatch[1]) : undefined

  // Fetch RSS + /shorts + /videos in parallel
  const [rssRes, shortsRes, videosRes] = await Promise.allSettled([
    fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, { headers }),
    fetch(`${channelUrl.replace(/\/+$/, "")}/shorts`, { headers }),
    fetch(`${channelUrl.replace(/\/+$/, "")}/videos`, { headers }),
  ])

  const merged = new Map<string, DetectedYouTubeVideo>()

  // 1. Parse official Atom RSS (exact views, likes, publish date, full description)
  if (rssRes.status === "fulfilled" && rssRes.value.ok) {
    const xml = await rssRes.value.text()
    for (const entry of parseYouTubeRssXml(xml)) {
      merged.set(entry.videoId, entry)
    }
  }

  // 2. Parse /shorts and /videos tabs for full catalog beyond RSS 15-item limit + accurate isShort flag
  const tabCollector = new Map<string, Partial<DetectedYouTubeVideo>>()
  if (shortsRes.status === "fulfilled" && shortsRes.value.ok) {
    const data = extractYtInitialData(await shortsRes.value.text())
    if (data) collectPublicTabVideos(data, true, tabCollector)
  }
  if (videosRes.status === "fulfilled" && videosRes.value.ok) {
    const data = extractYtInitialData(await videosRes.value.text())
    if (data) collectPublicTabVideos(data, false, tabCollector)
  }

  for (const [videoId, tabInfo] of tabCollector.entries()) {
    const existing = merged.get(videoId)
    if (existing) {
      merged.set(videoId, {
        ...existing,
        isShort: existing.isShort || Boolean(tabInfo.isShort),
        url: tabInfo.isShort ? `https://www.youtube.com/shorts/${videoId}` : existing.url,
        views: Math.max(existing.views, tabInfo.views ?? 0),
      })
    } else {
      merged.set(videoId, {
        videoId,
        title: tabInfo.title || videoId,
        url: tabInfo.url || `https://www.youtube.com/watch?v=${videoId}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        isShort: Boolean(tabInfo.isShort),
        views: tabInfo.views ?? 0,
        likes: tabInfo.likes ?? 0,
        comments: 0,
        source: "youtube-public",
        matchConfidence: 0,
      })
    }
  }

  const videos = Array.from(merged.values()).sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0
    if (ta !== tb) return tb - ta
    return b.views - a.views
  })

  return {
    channelId,
    channelTitle,
    subscriberCount,
    subscriberLabel,
    videos,
  }
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "this", "that", "from", "into", "your", "you", "how",
  "why", "what", "when", "where", "who", "are", "was", "were", "have", "has", "not",
  "but", "all", "can", "will", "just", "more", "about", "shorts", "short", "video",
  "videos", "youtube", "loop", "vertical", "square", "code", "motion", "kmvsd", "every",
  "one", "two", "minutes", "minute", "seconds", "second", "explained",
])

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/#shorts?\b/gi, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
}

function buildProjectFingerprint(p: ProjectRecord): {
  idTokens: Set<string>
  titleTokens: Set<string>
  bodyTokens: Set<string>
  normalizedTitle: string
} {
  const idTokens = new Set(tokenize(p.id.replace(/[-_]/g, " ")))
  const titleTokens = new Set(tokenize(`${p.title} ${p.topic} ${p.series ?? ""}`))
  const beatsText = p.beats.slice(0, 4).map((b) => b.text).join(" ")
  const bodyTokens = new Set(tokenize(`${p.hookText ?? ""} ${beatsText} ${p.tags.join(" ")}`))
  return {
    idTokens,
    titleTokens,
    bodyTokens,
    normalizedTitle: p.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(),
  }
}

export function scoreYouTubeMatch(
  video: DetectedYouTubeVideo,
  project: ProjectRecord
): { score: number; reason: string } {
  // 1. Already explicitly linked by videoId or URL
  const existingYt = project.performance.yt
  if (
    existingYt?.externalId === video.videoId ||
    (existingYt?.url && existingYt.url.includes(video.videoId))
  ) {
    return { score: 1.0, reason: "Linked video ID" }
  }

  const fp = buildProjectFingerprint(project)
  const ytTitleNorm = video.title
    .toLowerCase()
    .replace(/#shorts?\b/gi, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()

  if (ytTitleNorm.length >= 8 && fp.normalizedTitle.length >= 8) {
    if (ytTitleNorm === fp.normalizedTitle) {
      return { score: 0.98, reason: "Exact title match" }
    }
    if (ytTitleNorm.includes(fp.normalizedTitle) || fp.normalizedTitle.includes(ytTitleNorm)) {
      return { score: 0.86, reason: "Title phrase match" }
    }
  }

  const ytTitleTokens = new Set(tokenize(video.title))
  const ytDescTokens = new Set(tokenize(video.description || ""))
  const ytAllTokens = new Set([...ytTitleTokens, ...ytDescTokens])

  let idHits = 0
  for (const t of fp.idTokens) {
    if (ytTitleTokens.has(t)) idHits += 1.4
    else if (ytDescTokens.has(t)) idHits += 0.9
  }
  const idScore = fp.idTokens.size > 0 ? Math.min(1, idHits / Math.max(1.2, fp.idTokens.size)) : 0

  let titleHits = 0
  for (const t of fp.titleTokens) {
    if (ytTitleTokens.has(t)) titleHits += 1.2
    else if (ytDescTokens.has(t)) titleHits += 0.6
  }
  const titleScore =
    fp.titleTokens.size > 0
      ? Math.min(1, titleHits / Math.max(2, Math.min(fp.titleTokens.size, 5)))
      : 0

  let bodyHits = 0
  for (const t of fp.bodyTokens) {
    if (ytAllTokens.has(t)) bodyHits += 1
  }
  const bodyScore =
    fp.bodyTokens.size >= 4
      ? Math.min(1, bodyHits / Math.max(4, Math.min(fp.bodyTokens.size, 10)))
      : 0

  // Bonus for direct narration phrase overlap (e.g., zipper-loop description = beat 1 narration!)
  let narrationPhraseBonus = 0
  if (project.hookText && video.description) {
    const hookNorm = project.hookText.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
    const descNorm = video.description.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
    if (hookNorm.length >= 20 && descNorm.includes(hookNorm.slice(0, 32))) {
      narrationPhraseBonus = 0.45
    }
  }

  // Penalize explicit year mismatch (e.g. project "flutter-2026" vs video "Meetup 2024")
  const projYears = new Set((`${project.id} ${project.title}`).match(/\b20\d{2}\b/g) ?? [])
  const ytYears = new Set(video.title.match(/\b20\d{2}\b/g) ?? [])
  let yearPenalty = 0
  if (projYears.size > 0 && ytYears.size > 0) {
    const anyShared = [...projYears].some((y) => ytYears.has(y))
    if (!anyShared) yearPenalty = 0.4
  }

  const matchedWords = [...fp.idTokens, ...fp.titleTokens].filter((t) => ytAllTokens.has(t))
  const uniqueWords = Array.from(new Set(matchedWords)).slice(0, 4)

  // Require at least 2 distinct keyword matches unless there is a direct narration phrase match
  const weakSingleWordPenalty = narrationPhraseBonus === 0 && uniqueWords.length < 2 ? 0.25 : 0

  const combined = Math.max(
    0,
    Math.min(
      0.96,
      idScore * 0.48 +
        titleScore * 0.34 +
        bodyScore * 0.22 +
        narrationPhraseBonus -
        yearPenalty -
        weakSingleWordPenalty
    )
  )

  const reason =
    narrationPhraseBonus > 0
      ? "Narration script match"
      : uniqueWords.length > 0
        ? `Matched keywords: ${uniqueWords.join(", ")}`
        : "Low overlap"

  return { score: Math.round(combined * 100) / 100, reason }
}

export function matchYouTubeVideosToProjects(
  videos: DetectedYouTubeVideo[],
  projects: ProjectRecord[],
  prevVideos: DetectedYouTubeVideo[] = []
): DetectedYouTubeVideo[] {
  const prevManualLinks = new Map<string, string>()
  for (const pv of prevVideos) {
    if (pv.linkedManually && pv.matchedProjectId) {
      prevManualLinks.set(pv.videoId, pv.matchedProjectId)
    }
  }

  const projectIds = new Set(projects.map((p) => p.id))
  const assignedVideos = new Map<string, { projectId: string; confidence: number; reason: string; manual?: boolean }>()
  const usedProjects = new Set<string>()

  // 1. Respect explicit/manual links & existing performance.yt.externalId links first
  for (const video of videos) {
    const manualProj = prevManualLinks.get(video.videoId)
    if (manualProj && projectIds.has(manualProj)) {
      assignedVideos.set(video.videoId, {
        projectId: manualProj,
        confidence: 1,
        reason: "Manual link",
        manual: true,
      })
      usedProjects.add(manualProj)
      continue
    }
    const alreadyLinked = projects.find(
      (p) =>
        p.performance.yt?.externalId === video.videoId ||
        (p.performance.yt?.url && p.performance.yt.url.includes(video.videoId))
    )
    if (alreadyLinked) {
      assignedVideos.set(video.videoId, {
        projectId: alreadyLinked.id,
        confidence: 1,
        reason: "Linked video ID",
      })
      usedProjects.add(alreadyLinked.id)
    }
  }

  // 2. Greedy 1-to-1 best match for remaining videos
  const candidates: Array<{
    videoId: string
    projectId: string
    score: number
    reason: string
  }> = []

  for (const video of videos) {
    if (assignedVideos.has(video.videoId)) continue
    for (const proj of projects) {
      if (usedProjects.has(proj.id)) continue
      const { score, reason } = scoreYouTubeMatch(video, proj)
      if (score >= 0.48) {
        candidates.push({ videoId: video.videoId, projectId: proj.id, score, reason })
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score)

  for (const c of candidates) {
    if (assignedVideos.has(c.videoId) || usedProjects.has(c.projectId)) continue
    assignedVideos.set(c.videoId, {
      projectId: c.projectId,
      confidence: c.score,
      reason: c.reason,
    })
    usedProjects.add(c.projectId)
  }

  return videos.map((v) => {
    const match = assignedVideos.get(v.videoId)
    if (!match) {
      return { ...v, matchedProjectId: undefined, matchConfidence: 0, matchReason: undefined }
    }
    return {
      ...v,
      matchedProjectId: match.projectId,
      matchConfidence: match.confidence,
      matchReason: match.reason,
      linkedManually: match.manual,
    }
  })
}

export async function syncYouTubeChannel(
  repoRoot: string,
  projects: ProjectRecord[],
  studioData: StudioDataFile,
  requestedHandleOrUrl?: string
): Promise<{
  sync: YouTubeChannelSyncState
  matchedCount: number
  updatedProjects: string[]
}> {
  loadWorkspaceEnv(repoRoot)
  const rawTarget =
    requestedHandleOrUrl?.trim() ||
    studioData.youtubeSync?.handle ||
    process.env.REMOTION_YOUTUBE_URL ||
    process.env.REMOTION_YOUTUBE_HANDLE ||
    "@KMVSD"

  const { handle, channelUrl, channelIdDirect } = normalizeYouTubeHandle(rawTarget)
  const auth = await getOptionalYouTubeApiAuth(repoRoot)

  let syncMode: "youtube-api" | "public-feed" = "public-feed"
  let fetched: {
    channelId: string
    channelTitle: string
    subscriberCount?: number
    subscriberLabel?: string
    videos: DetectedYouTubeVideo[]
  } | null = null

  if (auth.bearer || auth.apiKey) {
    try {
      fetched = await fetchViaYouTubeDataApi(auth, handle, channelIdDirect)
      if (fetched) syncMode = "youtube-api"
    } catch {
      fetched = null
    }
  }

  if (!fetched) {
    fetched = await fetchViaPublicChannel(channelUrl, channelIdDirect)
    syncMode = "public-feed"
  }

  const matchedVideos = matchYouTubeVideosToProjects(
    fetched.videos,
    projects,
    studioData.youtubeSync?.videos ?? []
  )

  const updatedProjects: string[] = []
  for (const video of matchedVideos) {
    if (!video.matchedProjectId) continue
    const projId = video.matchedProjectId
    const existingYt = studioData.overrides[projId]?.performance?.yt
    upsertPlatformPerformance(studioData, projId, "yt", {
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
      source: syncMode === "youtube-api" ? "youtube-api" : "youtube-auto",
    })
    // Auto-move matched projects to Published if they weren't manually moved elsewhere
    const ov = studioData.overrides[projId]
    if (!ov?.status || ov.status === "ready-to-review") {
      upsertProjectOverride(studioData, projId, { status: "published" })
    }
    updatedProjects.push(projId)
  }

  const now = new Date().toISOString()
  const prevHistory = studioData.youtubeSync?.subscriberHistory ?? []
  const subscriberHistory = [...prevHistory]
  if (typeof fetched.subscriberCount === "number") {
    const last = subscriberHistory[subscriberHistory.length - 1]
    if (!last || last.count !== fetched.subscriberCount) {
      subscriberHistory.push({ at: now, count: fetched.subscriberCount })
    }
  }

  const sync: YouTubeChannelSyncState = {
    handle,
    channelUrl,
    channelId: fetched.channelId,
    channelTitle: fetched.channelTitle,
    subscriberCount: fetched.subscriberCount,
    subscriberLabel: fetched.subscriberLabel,
    lastSyncedAt: now,
    syncMode,
    videos: matchedVideos,
    subscriberHistory: subscriberHistory.slice(-90),
  }

  studioData.youtubeSync = sync

  return {
    sync,
    matchedCount: updatedProjects.length,
    updatedProjects,
  }
}
