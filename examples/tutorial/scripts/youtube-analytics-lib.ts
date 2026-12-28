import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { resolveCredentialFileForRead, resolveProjectsRoot } from "./project-paths"
import { resolveYouTubeChannelProfile, resolveYouTubeTokenPath } from "./youtube-meta"

export interface ContentTypeWatchHoursBreakdown {
  vodMinutes: number
  liveStreamMinutes: number
  shortsMinutes: number
  unspecifiedMinutes: number
  totalMinutes: number
  vodHours: number
  liveStreamHours: number
  vodPlusLiveHours: number
  shortsHours: number
  totalHours: number
}

/**
 * Parses YouTube Analytics API v2 `dimensions=creatorContentType` rows,
 * handling both camelCase (`videoOnDemand`, `liveStream`, `shorts`) and uppercase/snake_case values.
 */
export function parseCreatorContentTypeWatchHours(
  rows: Array<{ creatorContentType?: string; estimatedMinutesWatched?: number | string }>
): ContentTypeWatchHoursBreakdown {
  let vodMinutes = 0
  let liveStreamMinutes = 0
  let shortsMinutes = 0
  let unspecifiedMinutes = 0

  for (const r of rows) {
    const type = String(r.creatorContentType ?? "").trim().toLowerCase()
    const mins = Number(r.estimatedMinutesWatched ?? 0) || 0
    if (type === "videoondemand" || type === "video_on_demand") {
      vodMinutes += mins
    } else if (type === "livestream" || type === "live_stream") {
      liveStreamMinutes += mins
    } else if (type === "shorts" || type === "short") {
      shortsMinutes += mins
    } else {
      unspecifiedMinutes += mins
    }
  }

  const totalMinutes = vodMinutes + liveStreamMinutes + shortsMinutes + unspecifiedMinutes
  return {
    vodMinutes,
    liveStreamMinutes,
    shortsMinutes,
    unspecifiedMinutes,
    totalMinutes,
    vodHours: Number((vodMinutes / 60).toFixed(1)),
    liveStreamHours: Number((liveStreamMinutes / 60).toFixed(1)),
    vodPlusLiveHours: Number(((vodMinutes + liveStreamMinutes) / 60).toFixed(1)),
    shortsHours: Number((shortsMinutes / 60).toFixed(1)),
    totalHours: Number((totalMinutes / 60).toFixed(1)),
  }
}

export type KillGateVerdict = "SCALE" | "ITERATE_HOOK" | "KILL" | "PENDING_14D"

export interface KillGateThresholds {
  minAgeDays: number
  minViewsScale: number
  minLikeRatePct: number
  minSubsPer1k: number
  minViewsIterate: number
  minRetentionIterate: number
}

export const DEFAULT_KILL_GATE_THRESHOLDS: KillGateThresholds = {
  minAgeDays: 14,
  minViewsScale: 700,
  minLikeRatePct: 1.5,
  minSubsPer1k: 3.0,
  minViewsIterate: 300,
  minRetentionIterate: 55,
}

export interface KillGateVideoInput {
  videoId: string
  title: string
  publishedAt: string
  isShort: boolean
  views: number
  likes: number
  subscribersGained?: number | null
  avgWatchPercent?: number | null
}

export interface KillGateEvaluation {
  videoId: string
  title: string
  publishedAt: string
  isShort: boolean
  ageDays: number
  views: number
  likes: number
  likeRatePct: number
  subscribersGained: number
  subsPer1k: number
  avgWatchPercent: number | null
  verdict: KillGateVerdict
  reasons: string[]
  studioReminder: string
}

export function evaluateKillGate(
  video: KillGateVideoInput,
  nowMs: number = Date.now(),
  thresholds: KillGateThresholds = DEFAULT_KILL_GATE_THRESHOLDS
): KillGateEvaluation {
  const pubMs = Date.parse(video.publishedAt)
  const ageDays = Number.isFinite(pubMs)
    ? Math.max(0, Number(((nowMs - pubMs) / (24 * 3600 * 1000)).toFixed(1)))
    : 0
  const views = Math.max(0, Number(video.views || 0))
  const likes = Math.max(0, Number(video.likes || 0))
  const subs = Math.max(0, Number(video.subscribersGained ?? 0))
  const likeRatePct = views > 0 ? Number(((likes / views) * 100).toFixed(2)) : 0
  const subsPer1k = views > 0 ? Number(((subs / views) * 1000).toFixed(2)) : 0
  const avgWatchPercent =
    typeof video.avgWatchPercent === "number" && Number.isFinite(video.avgWatchPercent)
      ? Number(video.avgWatchPercent.toFixed(1))
      : null

  const reasons: string[] = []
  let verdict: KillGateVerdict

  if (ageDays < thresholds.minAgeDays) {
    verdict = "PENDING_14D"
    reasons.push(`Age ${ageDays}d < ${thresholds.minAgeDays}d evaluation window`)
  } else {
    const viewsPass = views >= thresholds.minViewsScale
    const engagementPass =
      likeRatePct >= thresholds.minLikeRatePct || subsPer1k >= thresholds.minSubsPer1k
    if (viewsPass && engagementPass) {
      verdict = "SCALE"
      reasons.push(
        `Views ${views} >= ${thresholds.minViewsScale} & strong conversion (${likeRatePct}% likes, ${subsPer1k} subs/1K)`
      )
    } else if (
      views >= thresholds.minViewsIterate ||
      (avgWatchPercent !== null && avgWatchPercent >= thresholds.minRetentionIterate)
    ) {
      verdict = "ITERATE_HOOK"
      if (!viewsPass) reasons.push(`Views ${views} < ${thresholds.minViewsScale} scale bar`)
      if (!engagementPass) {
        reasons.push(
          `Engagement ${likeRatePct}% likes / ${subsPer1k} subs/1K below ${thresholds.minLikeRatePct}% / ${thresholds.minSubsPer1k}`
        )
      }
      if (avgWatchPercent !== null && avgWatchPercent >= thresholds.minRetentionIterate) {
        reasons.push(`Retention ${avgWatchPercent}% >= ${thresholds.minRetentionIterate}% — fix frame-0 hook/packaging`)
      }
    } else {
      verdict = "KILL"
      reasons.push(
        `Views ${views} < ${thresholds.minViewsIterate} after ${ageDays}d with weak engagement`
      )
    }
  }

  return {
    videoId: video.videoId,
    title: video.title,
    publishedAt: video.publishedAt,
    isShort: video.isShort,
    ageDays,
    views,
    likes,
    likeRatePct,
    subscribersGained: subs,
    subsPer1k,
    avgWatchPercent,
    verdict,
    reasons,
    studioReminder: "Check YouTube Studio UI -> Engagement: Viewed vs. Swiped Away >= 65%",
  }
}

export interface StudioFallbackVideoInput {
  videoId: string
  isShort: boolean
  dataApiViews: number
  averageViewDurationSec: number | null
  averageViewPercentage: number | null
  subscribersGained: number | null
}

export function computeStudioFallbackEstimates(videos: StudioFallbackVideoInput[]): {
  estimatedTotalWatchMinutes: number
  estimatedTotalWatchHours: number
  estimatedLongFormWatchHours: number
  videosWithRetentionCount: number
  weightedAverageViewDurationSec: number | null
  weightedAverageViewPercentage: number | null
  sumSubscribersGained: number
} {
  let totalMins = 0
  let longFormMins = 0
  let videosWithRetentionCount = 0
  let retentionViews = 0
  let pctViews = 0
  let durSum = 0
  let pctSum = 0
  let sumSubscribersGained = 0

  for (const v of videos) {
    if (v.averageViewDurationSec !== null) {
      videosWithRetentionCount++
      const estMins = (v.dataApiViews * v.averageViewDurationSec) / 60
      totalMins += estMins
      if (!v.isShort) longFormMins += estMins
      retentionViews += v.dataApiViews
      durSum += v.dataApiViews * v.averageViewDurationSec
    }
    if (v.averageViewPercentage !== null) {
      pctViews += v.dataApiViews
      pctSum += v.dataApiViews * v.averageViewPercentage
    }
    if (typeof v.subscribersGained === "number") {
      sumSubscribersGained += v.subscribersGained
    }
  }

  return {
    estimatedTotalWatchMinutes: Number(totalMins.toFixed(2)),
    estimatedTotalWatchHours: Number((totalMins / 60).toFixed(2)),
    estimatedLongFormWatchHours: Number((longFormMins / 60).toFixed(2)),
    videosWithRetentionCount,
    weightedAverageViewDurationSec:
      retentionViews > 0 ? Number((durSum / retentionViews).toFixed(1)) : null,
    weightedAverageViewPercentage:
      pctViews > 0 ? Number((pctSum / pctViews).toFixed(1)) : null,
    sumSubscribersGained,
  }
}

function parseIsoDurationSecLocal(iso: string | undefined): number {
  if (!iso || iso === "P" || iso === "PT") return 0
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(iso)
  if (!m) return 0
  return (
    Number(m[1] || 0) * 86400 +
    Number(m[2] || 0) * 3600 +
    Number(m[3] || 0) * 60 +
    Number(m[4] || 0)
  )
}

function loadOAuthClientCreds(root: string): { clientId?: string; clientSecret?: string } {
  let clientId = process.env.YOUTUBE_CLIENT_ID
  let clientSecret = process.env.YOUTUBE_CLIENT_SECRET
  const secretsPath = resolveCredentialFileForRead(root, "client_secrets.json", { includeRepoRoot: true })
  if ((!clientId || !clientSecret) && existsSync(secretsPath)) {
    const raw = JSON.parse(readFileSync(secretsPath, "utf8"))
    const c = raw.installed || raw.web || raw
    clientId = clientId || c.client_id
    clientSecret = clientSecret || c.client_secret
  }
  return { clientId, clientSecret }
}

export function tokenHasAnalyticsScope(tokenData: { scope?: string } | null | undefined): boolean {
  return Boolean(tokenData?.scope && /yt-analytics\.readonly/i.test(tokenData.scope))
}

export async function getAnalyticsAccessToken(
  root: string,
  channelProfileId: string
): Promise<{ accessToken: string; hasAnalyticsScope: boolean }> {
  const tokenPath = resolveYouTubeTokenPath(root, channelProfileId, process.env)
  if (!existsSync(tokenPath)) {
    throw new Error(
      `No OAuth token found for channel "${channelProfileId}" at ${tokenPath}. Run \`bun run upload:yt --auth-only --channel ${channelProfileId}\` first.`
    )
  }
  const tokenData = JSON.parse(readFileSync(tokenPath, "utf8")) as {
    access_token?: string
    refresh_token?: string
    expiry_date?: number
    scope?: string
  }
  const now = Date.now()
  if (tokenData.access_token && tokenData.expiry_date && tokenData.expiry_date > now + 60_000) {
    return {
      accessToken: tokenData.access_token,
      hasAnalyticsScope: tokenHasAnalyticsScope(tokenData),
    }
  }
  const { clientId, clientSecret } = loadOAuthClientCreds(root)
  if (!clientId || !clientSecret || !tokenData.refresh_token) {
    throw new Error(`Cannot refresh YouTube OAuth token for "${channelProfileId}".`)
  }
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
  const fresh = (await res.json().catch(() => ({}))) as Record<string, any>
  if (!res.ok || !fresh.access_token) {
    const code = fresh.error || `HTTP_${res.status}`
    const desc = fresh.error_description || "Token refresh failed"
    throw new Error(`${code} (${desc})`)
  }
  tokenData.access_token = String(fresh.access_token)
  tokenData.expiry_date = Date.now() + Number(fresh.expires_in || 3600) * 1000
  if (typeof fresh.scope === "string" && fresh.scope) tokenData.scope = fresh.scope
  mkdirSync(dirname(tokenPath), { recursive: true })
  writeFileSync(tokenPath, JSON.stringify(tokenData, null, 2), { mode: 0o600 })
  try {
    chmodSync(tokenPath, 0o600)
  } catch {
    // ignore
  }
  return {
    accessToken: tokenData.access_token,
    hasAnalyticsScope: tokenHasAnalyticsScope(tokenData),
  }
}

export interface AnalyticsQueryResult {
  ok: boolean
  status?: number
  error?: string
  rows: Array<Record<string, string | number>>
}

export async function queryYouTubeAnalyticsReport(
  accessToken: string,
  params: Record<string, string>
): Promise<AnalyticsQueryResult> {
  const url = new URL("https://youtubeanalytics.googleapis.com/v2/reports")
  url.search = new URLSearchParams({
    ids: "channel==MINE",
    ...params,
  }).toString()
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const json = (await res.json().catch(() => ({}))) as Record<string, any>
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: json.error?.message || `HTTP ${res.status}`,
      rows: [],
    }
  }
  const headers: Array<{ name: string }> = json.columnHeaders || []
  const rawRows: unknown[][] = json.rows || []
  const rows = rawRows.map((r) => {
    const obj: Record<string, string | number> = {}
    headers.forEach((h, i) => {
      const v = r[i]
      obj[h.name] = typeof v === "number" || typeof v === "string" ? v : String(v ?? "")
    })
    return obj
  })
  return { ok: true, status: res.status, rows }
}

export async function fetchChannel365dVodWatchHours(
  accessToken: string,
  endDate: string = new Date().toISOString().slice(0, 10)
): Promise<{ vodHours: number; breakdown: ContentTypeWatchHoursBreakdown } | null> {
  const endMs = Date.parse(`${endDate}T00:00:00Z`)
  const startDate = new Date(endMs - 364 * 24 * 3600 * 1000).toISOString().slice(0, 10)
  const res = await queryYouTubeAnalyticsReport(accessToken, {
    startDate,
    endDate,
    dimensions: "creatorContentType",
    metrics: "views,estimatedMinutesWatched",
  })
  if (!res.ok) return null
  const breakdown = parseCreatorContentTypeWatchHours(res.rows)
  return { vodHours: breakdown.vodHours, breakdown }
}

interface DataApiCatalogVideo {
  videoId: string
  title: string
  publishedAt: string
  privacyStatus: string
  publishAt?: string
  durationSec: number
  isShort: boolean
  views: number
  likes: number
  comments: number
  url: string
}

async function pullDataApiCatalog(params: {
  accessToken?: string
  apiKey?: string
  handle?: string
  profileId: string
}) {
  const headers: Record<string, string> = {}
  if (params.accessToken) headers.Authorization = `Bearer ${params.accessToken}`

  const chUrl = new URL("https://www.googleapis.com/youtube/v3/channels")
  chUrl.searchParams.set("part", "snippet,statistics,contentDetails")
  if (params.accessToken) {
    chUrl.searchParams.set("mine", "true")
  } else if (params.apiKey && params.handle) {
    chUrl.searchParams.set("forHandle", params.handle)
    chUrl.searchParams.set("key", params.apiKey)
  } else {
    throw new Error(`No auth or handle available for ${params.profileId}`)
  }

  const chRes = await fetch(chUrl.toString(), { headers })
  const chJson = (await chRes.json().catch(() => ({}))) as Record<string, any>
  if (!chRes.ok || !chJson.items?.length) {
    throw new Error(`channels.list failed (${chRes.status}): ${chJson.error?.message || "No channel"}`)
  }
  const ch = chJson.items[0]
  const uploadsPlaylistId: string | undefined = ch.contentDetails?.relatedPlaylists?.uploads

  const videoIds: string[] = []
  const seenVideoIds = new Set<string>()
  let pageToken: string | undefined
  for (let page = 0; page < 4 && uploadsPlaylistId; page++) {
    const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems")
    url.searchParams.set("part", "snippet,contentDetails")
    url.searchParams.set("playlistId", uploadsPlaylistId)
    url.searchParams.set("maxResults", "50")
    if (pageToken) url.searchParams.set("pageToken", pageToken)
    if (!params.accessToken && params.apiKey) url.searchParams.set("key", params.apiKey)
    const plRes = await fetch(url.toString(), { headers })
    const plJson = (await plRes.json().catch(() => ({}))) as Record<string, any>
    if (!plRes.ok) break
    for (const item of plJson.items || []) {
      const vid = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId
      if (vid && !seenVideoIds.has(vid)) {
        seenVideoIds.add(vid)
        videoIds.push(vid)
      }
    }
    pageToken = plJson.nextPageToken
    if (!pageToken) break
  }

  const videos: DataApiCatalogVideo[] = []
  const partStr = params.accessToken
    ? "snippet,statistics,contentDetails,status"
    : "snippet,statistics,contentDetails"

  for (let i = 0; i < videoIds.length; i += 50) {
    const batch = videoIds.slice(i, i + 50)
    const vUrl = new URL("https://www.googleapis.com/youtube/v3/videos")
    vUrl.searchParams.set("part", partStr)
    vUrl.searchParams.set("id", batch.join(","))
    if (!params.accessToken && params.apiKey) vUrl.searchParams.set("key", params.apiKey)
    const vRes = await fetch(vUrl.toString(), { headers })
    const vJson = (await vRes.json().catch(() => ({}))) as Record<string, any>
    if (!vRes.ok) continue
    for (const v of vJson.items || []) {
      const title = String(v.snippet?.title || v.id)
      const durationSec = parseIsoDurationSecLocal(v.contentDetails?.duration)
      const isShort = (durationSec > 0 && durationSec <= 180) || /#shorts?\b/i.test(title)
      const privacyStatus = params.accessToken ? String(v.status?.privacyStatus || "unknown") : "public"
      videos.push({
        videoId: String(v.id),
        title,
        publishedAt: String(v.snippet?.publishedAt || ""),
        privacyStatus,
        publishAt: v.status?.publishAt ? String(v.status.publishAt) : undefined,
        durationSec,
        isShort,
        views: Number(v.statistics?.viewCount || 0),
        likes: Number(v.statistics?.likeCount || 0),
        comments: Number(v.statistics?.commentCount || 0),
        url: isShort ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`,
      })
    }
  }

  const nowMs = Date.now()
  const cutoff90dMs = nowMs - 90 * 24 * 3600 * 1000
  const publicVideos = videos.filter((v) => v.privacyStatus === "public")
  const scheduledVideos = videos.filter(
    (v) => v.privacyStatus === "private" && v.publishAt && Date.parse(v.publishAt) > nowMs
  )
  const public90d = publicVideos.filter((v) => {
    const t = Date.parse(v.publishedAt)
    return Number.isFinite(t) && t >= cutoff90dMs
  })

  return {
    channelId: String(ch.id),
    title: String(ch.snippet?.title || params.profileId),
    handle: String(ch.snippet?.customUrl || params.handle || ""),
    publishedAt: String(ch.snippet?.publishedAt || ""),
    country: ch.snippet?.country ? String(ch.snippet.country) : undefined,
    subscribers: Number(ch.statistics?.subscriberCount || 0),
    hiddenSubscriberCount: Boolean(ch.statistics?.hiddenSubscriberCount),
    totalViews: Number(ch.statistics?.viewCount || 0),
    totalPublicVideos: Number(ch.statistics?.videoCount || 0),
    fetchedUploadItems: videos.length,
    publicCount: publicVideos.length,
    scheduledCount: scheduledVideos.length,
    otherNonPublicCount: videos.length - publicVideos.length - scheduledVideos.length,
    publicUploads90d: public90d.length,
    publicShortsViews90d: public90d.filter((v) => v.isShort).reduce((s, v) => s + v.views, 0),
    publicLongFormViews90d: public90d.filter((v) => !v.isShort).reduce((s, v) => s + v.views, 0),
    videos,
  }
}

export async function fetchChannelFullAnalytics(params: {
  root: string
  repoRoot: string
  channelProfileId: string
  endDate?: string
}) {
  const todayIso = new Date().toISOString().slice(0, 10)
  const endDate = params.endDate ?? todayIso
  const endMs = Date.parse(`${endDate}T00:00:00Z`)
  const evalNowMs = endDate === todayIso ? Date.now() : endMs + 24 * 3600 * 1000 - 1
  const dayOffset = (days: number) => new Date(endMs - days * 24 * 3600 * 1000).toISOString().slice(0, 10)
  const start28d = dayOffset(28)
  const start90d = dayOffset(90)
  const start365d = dayOffset(364)

  const profile = resolveYouTubeChannelProfile(params.channelProfileId, process.env)

  try {
    const { accessToken } = await getAnalyticsAccessToken(params.root, profile.id)
    const dataApi = await pullDataApiCatalog({ accessToken, profileId: profile.id })
    const periodMetrics =
      "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,dislikes,comments,shares,subscribersGained,subscribersLost"

    const [
      totals28d,
      totals90d,
      totals365d,
      contentType365d,
      daily28d,
      perVideo365d,
      trafficSources90d,
      countries90d,
      devices90d,
    ] = await Promise.all([
      queryYouTubeAnalyticsReport(accessToken, { startDate: start28d, endDate, metrics: periodMetrics }),
      queryYouTubeAnalyticsReport(accessToken, { startDate: start90d, endDate, metrics: periodMetrics }),
      queryYouTubeAnalyticsReport(accessToken, { startDate: start365d, endDate, metrics: periodMetrics }),
      queryYouTubeAnalyticsReport(accessToken, {
        startDate: start365d,
        endDate,
        dimensions: "creatorContentType",
        metrics: "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained",
      }),
      queryYouTubeAnalyticsReport(accessToken, {
        startDate: start28d,
        endDate,
        dimensions: "day",
        sort: "day",
        metrics: "views,estimatedMinutesWatched,averageViewDuration,likes,comments,shares,subscribersGained,subscribersLost",
      }),
      queryYouTubeAnalyticsReport(accessToken, {
        startDate: start365d,
        endDate,
        dimensions: "video",
        sort: "-views",
        maxResults: "200",
        metrics: "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,comments,shares,subscribersGained,subscribersLost",
      }),
      queryYouTubeAnalyticsReport(accessToken, {
        startDate: start90d,
        endDate,
        dimensions: "insightTrafficSourceType",
        sort: "-views",
        metrics: "views,estimatedMinutesWatched",
      }),
      queryYouTubeAnalyticsReport(accessToken, {
        startDate: start90d,
        endDate,
        dimensions: "country",
        sort: "-views",
        maxResults: "15",
        metrics: "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage",
      }),
      queryYouTubeAnalyticsReport(accessToken, {
        startDate: start90d,
        endDate,
        dimensions: "deviceType",
        sort: "-views",
        metrics: "views,estimatedMinutesWatched",
      }),
    ])

    const videoMetaMap = new Map(dataApi.videos.map((v) => [v.videoId, v]))
    const perVideoJoined = perVideo365d.rows.map((row) => {
      const vid = String(row.video || "")
      const meta = videoMetaMap.get(vid)
      const estMins = Number(row.estimatedMinutesWatched || 0)
      return {
        videoId: vid,
        title: meta?.title ?? "(unlisted/older video not in last 200 uploads)",
        publishedAt: meta?.publishedAt ?? null,
        privacyStatus: meta?.privacyStatus ?? "unknown",
        durationSec: meta?.durationSec ?? null,
        isShort: meta?.isShort ?? null,
        url: meta?.url ?? `https://www.youtube.com/watch?v=${vid}`,
        dataApiViews: meta?.views ?? null,
        dataApiLikes: meta?.likes ?? null,
        dataApiComments: meta?.comments ?? null,
        analyticsViews365d: Number(row.views || 0),
        estimatedMinutesWatched: estMins,
        watchHours: Number((estMins / 60).toFixed(2)),
        averageViewDurationSec: Number(row.averageViewDuration || 0),
        averageViewPercentage: Number(Number(row.averageViewPercentage || 0).toFixed(2)),
        likes: Number(row.likes || 0),
        comments: Number(row.comments || 0),
        shares: Number(row.shares || 0),
        subscribersGained: Number(row.subscribersGained || 0),
        subscribersLost: Number(row.subscribersLost || 0),
        netSubscribers: Number(row.subscribersGained || 0) - Number(row.subscribersLost || 0),
      }
    })

    const formatPeriod = (res: AnalyticsQueryResult) => {
      if (!res.ok) return { ok: false, status: res.status, error: res.error }
      const row = res.rows[0] || {}
      const estMins = Number(row.estimatedMinutesWatched || 0)
      const gained = Number(row.subscribersGained || 0)
      const lost = Number(row.subscribersLost || 0)
      return {
        ok: true,
        views: Number(row.views || 0),
        estimatedMinutesWatched: estMins,
        watchHours: Number((estMins / 60).toFixed(2)),
        averageViewDurationSec: Number(row.averageViewDuration || 0),
        averageViewPercentage: Number(Number(row.averageViewPercentage || 0).toFixed(2)),
        likes: Number(row.likes || 0),
        dislikes: Number(row.dislikes || 0),
        comments: Number(row.comments || 0),
        shares: Number(row.shares || 0),
        subscribersGained: gained,
        subscribersLost: lost,
        netSubscribers: gained - lost,
      }
    }

    const breakdown = contentType365d.ok
      ? parseCreatorContentTypeWatchHours(contentType365d.rows)
      : null
    const p365 = formatPeriod(totals365d)
    const recommendedWatchHours365d = breakdown
      ? breakdown.vodHours
      : p365.ok
        ? Number(((p365.estimatedMinutesWatched ?? 0) / 60).toFixed(1))
        : 0

    const analyticsSeenIds = new Set(perVideoJoined.map((r) => r.videoId))
    const pendingLagVideos = dataApi.videos
      .filter((v) => v.privacyStatus === "public" && !analyticsSeenIds.has(v.videoId))
      .map((v) => ({
        videoId: v.videoId,
        title: v.title,
        publishedAt: v.publishedAt,
        durationSec: v.durationSec,
        isShort: v.isShort,
        url: v.url,
        dataApiViews: v.views,
        dataApiLikes: v.likes,
        dataApiComments: v.comments,
      }))

    const perVideoMap = new Map(perVideoJoined.map((r) => [r.videoId, r]))
    const killGateCandidates: KillGateEvaluation[] = dataApi.videos
      .filter((v) => v.privacyStatus === "public" && v.isShort && Date.parse(v.publishedAt) >= Date.parse(start90d))
      .map((v) => {
        const a = perVideoMap.get(v.videoId)
        return evaluateKillGate(
          {
            videoId: v.videoId,
            title: v.title,
            publishedAt: v.publishedAt,
            isShort: v.isShort,
            views: v.views,
            likes: v.likes,
            subscribersGained: a?.subscribersGained ?? 0,
            avgWatchPercent: a?.averageViewPercentage ?? null,
          },
          evalNowMs
        )
      })

    const { videos: _dropVideos, ...channelSummary } = dataApi

    return {
      profileId: profile.id,
      authMode: "oauth" as const,
      oauthError: null,
      fetchedAt: new Date().toISOString(),
      dateRanges: { endDate, start28d, start90d, start365d },
      channel: channelSummary,
      watchHoursSummary: {
        recommendedWatchHours365d,
        basis: breakdown ? "videoOnDemand" : "total_estimatedMinutesWatched",
        vodWatchHours365d: breakdown?.vodHours ?? null,
        liveStreamWatchHours365d: breakdown?.liveStreamHours ?? null,
        vodPlusLiveWatchHours365d: breakdown?.vodPlusLiveHours ?? null,
        shortsWatchHours365d: breakdown?.shortsHours ?? null,
        totalWatchHours365d: breakdown?.totalHours ?? (p365.ok ? Number((p365.watchHours ?? 0).toFixed(1)) : null),
      },
      periods: {
        last28d: formatPeriod(totals28d),
        last90d: formatPeriod(totals90d),
        last365d: p365,
      },
      contentTypeBreakdown365d: contentType365d.ok
        ? {
            ok: true,
            rows: contentType365d.rows.map((r) => ({
              creatorContentType: String(r.creatorContentType || ""),
              views: Number(r.views || 0),
              estimatedMinutesWatched: Number(r.estimatedMinutesWatched || 0),
              watchHours: Number((Number(r.estimatedMinutesWatched || 0) / 60).toFixed(2)),
              averageViewDurationSec: Number(r.averageViewDuration || 0),
              averageViewPercentage: Number(Number(r.averageViewPercentage || 0).toFixed(2)),
              subscribersGained: Number(r.subscribersGained || 0),
            })),
          }
        : { ok: false, status: contentType365d.status, error: contentType365d.error },
      dailyTrend28d: daily28d.ok ? { ok: true, rows: daily28d.rows } : { ok: false, status: daily28d.status, error: daily28d.error },
      perVideo365d: perVideo365d.ok
        ? {
            ok: true,
            count: perVideoJoined.length,
            rows: perVideoJoined,
            pendingReportingLagPublicVideos: pendingLagVideos,
          }
        : { ok: false, status: perVideo365d.status, error: perVideo365d.error },
      trafficSources90d: trafficSources90d.ok
        ? { ok: true, rows: trafficSources90d.rows }
        : { ok: false, status: trafficSources90d.status, error: trafficSources90d.error },
      topCountries90d: countries90d.ok
        ? { ok: true, rows: countries90d.rows }
        : { ok: false, status: countries90d.status, error: countries90d.error },
      deviceTypes90d: devices90d.ok
        ? { ok: true, rows: devices90d.rows }
        : { ok: false, status: devices90d.status, error: devices90d.error },
      killGate: killGateCandidates,
      dataApiCatalog: dataApi.videos,
    }
  } catch (err) {
    const oauthError = err instanceof Error ? err.message : String(err)
    const apiKey = process.env.YOUTUBE_API_KEY?.trim()
    if (!apiKey || !profile.handle) {
      throw err
    }
    const dataApi = await pullDataApiCatalog({
      apiKey,
      handle: profile.handle,
      profileId: profile.id,
    })

    const projectsRoot = resolveProjectsRoot(params.repoRoot)
    const studioPath = join(projectsRoot, ".studio-data.json")
    let studioChannel: Record<string, any> | undefined
    if (existsSync(studioPath)) {
      try {
        const studioData = JSON.parse(readFileSync(studioPath, "utf8"))
        studioChannel = studioData?.youtubeChannels?.[profile.id]
      } catch {
        // ignore unreadable studio cache
      }
    }

    const studioVideoMap = new Map<string, Record<string, any>>()
    for (const sv of studioChannel?.videos || []) {
      if (sv?.videoId) studioVideoMap.set(String(sv.videoId), sv)
    }

    const mergedVideos = dataApi.videos.map((v) => {
      const sv = studioVideoMap.get(v.videoId)
      const avgDur = typeof sv?.avgViewDurationSec === "number" ? sv.avgViewDurationSec : null
      const avgPct = typeof sv?.avgWatchPercent === "number" ? sv.avgWatchPercent : null
      const subsGained = typeof sv?.subscribersGained === "number" ? sv.subscribersGained : null
      return {
        videoId: v.videoId,
        title: v.title,
        publishedAt: v.publishedAt,
        privacyStatus: v.privacyStatus,
        durationSec: v.durationSec,
        isShort: v.isShort,
        url: v.url,
        matchedProjectId: sv?.matchedProjectId ?? null,
        dataApiViews: v.views,
        dataApiLikes: v.likes,
        dataApiComments: v.comments,
        studioSyncViews: typeof sv?.views === "number" ? sv.views : null,
        averageViewDurationSec: avgDur,
        averageViewPercentage: avgPct,
        subscribersGained: subsGained,
        estimatedWatchMinutesFromStudioAvgDur:
          avgDur !== null ? Number(((v.views * avgDur) / 60).toFixed(2)) : null,
      }
    })

    const fallbackEst = computeStudioFallbackEstimates(mergedVideos)
    const requiresReauthErr = {
      ok: false,
      error: `Unavailable without OAuth (${oauthError}). Re-authorize channel "${profile.id}" to fetch Analytics API v2 reports.`,
    }
    const killGateCandidates: KillGateEvaluation[] = mergedVideos
      .filter(
        (v) =>
          v.privacyStatus === "public" &&
          v.isShort &&
          Date.parse(v.publishedAt) >= Date.parse(start90d)
      )
      .map((v) =>
        evaluateKillGate(
          {
            videoId: v.videoId,
            title: v.title,
            publishedAt: v.publishedAt,
            isShort: v.isShort,
            views: v.dataApiViews,
            likes: v.dataApiLikes,
            subscribersGained: v.subscribersGained,
            avgWatchPercent: v.averageViewPercentage,
          },
          evalNowMs
        )
      )

    const { videos: _dropVideos, ...channelSummary } = dataApi

    return {
      profileId: profile.id,
      authMode: "api_key_plus_studio_cache" as const,
      oauthError,
      reauthCommand: `bun run upload:yt --auth-only --channel ${profile.id}`,
      fetchedAt: new Date().toISOString(),
      studioSyncTimestamp: studioChannel?.lastSyncedAt ?? null,
      dateRanges: { endDate, start28d, start90d, start365d },
      channel: channelSummary,
      watchHoursSummary: {
        recommendedWatchHours365d: null,
        basis: "requires_oauth_reauth",
        estimatedTotalWatchMinutesFromStudioAvgDur: fallbackEst.estimatedTotalWatchMinutes,
        estimatedTotalWatchHoursFromStudioAvgDur: fallbackEst.estimatedTotalWatchHours,
        estimatedLongFormWatchHoursFromStudioAvgDur: fallbackEst.estimatedLongFormWatchHours,
        note: "Estimate only from live Data API views * cached Studio avgViewDurationSec.",
      },
      studioCachedSummary: {
        studioSyncTimestamp: studioChannel?.lastSyncedAt ?? null,
        studioSubscriberCount: studioChannel?.subscriberCount ?? null,
        studioVideoCount: studioChannel?.videos?.length ?? 0,
        videosWithRetentionCount: fallbackEst.videosWithRetentionCount,
        weightedAverageViewDurationSec: fallbackEst.weightedAverageViewDurationSec,
        weightedAverageViewPercentage: fallbackEst.weightedAverageViewPercentage,
        sumSubscribersGainedAcrossSyncedVideos: fallbackEst.sumSubscribersGained,
        subscriberHistory: studioChannel?.subscriberHistory ?? [],
      },
      periods: {
        last28d: requiresReauthErr,
        last90d: requiresReauthErr,
        last365d: requiresReauthErr,
      },
      contentTypeBreakdown365d: requiresReauthErr,
      dailyTrend28d: requiresReauthErr,
      perVideoMerged: {
        ok: true,
        source: "live_data_api_plus_studio_cache",
        count: mergedVideos.length,
        rows: [...mergedVideos].sort((a, b) => b.dataApiViews - a.dataApiViews),
      },
      trafficSources90d: requiresReauthErr,
      topCountries90d: requiresReauthErr,
      deviceTypes90d: requiresReauthErr,
      killGate: killGateCandidates,
      dataApiCatalog: dataApi.videos,
    }
  }
}
