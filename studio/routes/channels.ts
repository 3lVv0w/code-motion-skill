import { activeYouTubeProfileId, MetricsImportError, parseMetricsImport } from "../lib/metrics"
import { isSafeProjectId, scanAllProjects, slugifyProjectId } from "../lib/scanner"
import { isSafeHttpUrl, resolveUniqueProjectId } from "../lib/server-helpers"
import {
  addManualOrOembedChannelPost,
  getAllChannelSyncStates,
  syncSocialChannel,
  updateChannelProfileState,
} from "../lib/social-sync"
import {
  loadStudioData,
  saveStudioData,
  upsertPlatformPerformance,
  upsertProjectOverride,
  withStudioDataLock,
} from "../lib/store"
import type {
  ChannelSyncResultItem,
  DetectedYouTubeVideo,
  SocialChannelPlatform,
  StudioDataFile,
  YouTubeProfileSyncResult,
} from "../lib/types"
import { SOCIAL_CHANNEL_PLATFORMS } from "../lib/types"
import { syncYouTubeChannel } from "../lib/youtube"
import {
  syncInactiveYouTubeChannels,
  syncYouTubeProfile,
  UnknownYouTubeProfileError,
} from "../lib/youtube-channels"
import {
  canSyncActiveYouTubeChannel,
  getYouTubeChannelState,
  setYouTubeChannelState,
} from "../lib/youtube-profiles"
import {
  buildStatePayload,
  jsonResponse,
  mergeChannelSyncResult,
  parseJsonBody,
  type RouteHandler,
  safeDecodeParam,
  type StudioContext,
} from "./context"

/** Names the YouTube channel a platform-level sync line is about (the active one). */
function youtubeProfileOf(platform: SocialChannelPlatform): { profileId?: string } {
  return platform === "yt" ? { profileId: activeYouTubeProfileId() } : {}
}

/** Applies a manual link to the active YouTube channel's stored copy of a video. */
function updateActiveYouTubeVideo(
  studioData: StudioDataFile,
  videoId: string,
  link: Pick<DetectedYouTubeVideo, "matchedProjectId" | "matchConfidence" | "matchReason" | "linkedManually">
): void {
  const profileId = activeYouTubeProfileId()
  const state = getYouTubeChannelState(studioData, profileId)
  if (!state?.videos.some((v) => v.videoId === videoId)) return
  setYouTubeChannelState(studioData, profileId, {
    ...state,
    videos: state.videos.map((v) => (v.videoId === videoId ? { ...v, ...link } : v)),
  })
}

async function linkChannelPost(
  ctx: StudioContext,
  platform: SocialChannelPlatform,
  externalId: string,
  projectId: string | null | undefined
): Promise<boolean> {
  return await withStudioDataLock(ctx.dataPath, () => {
    const studioData = loadStudioData(ctx.dataPath)
    if (!studioData.channelSyncs) studioData.channelSyncs = {}
    const all = getAllChannelSyncStates(ctx.repoRoot, studioData)
    const channel = all[platform]
    const post = channel.posts.find((p) => p.externalId === externalId)
    if (!post) return false

    if (!projectId) {
      post.matchedProjectId = undefined
      post.matchConfidence = 0
      post.matchReason = undefined
      post.linkedManually = false
    } else {
      for (const other of channel.posts) {
        if (other.externalId !== post.externalId && other.matchedProjectId === projectId) {
          other.matchedProjectId = undefined
          other.matchConfidence = 0
          other.linkedManually = false
        }
      }
      post.matchedProjectId = projectId
      post.matchConfidence = 1
      post.matchReason = "Manual link"
      post.linkedManually = true

      const prev = studioData.overrides[projectId]?.performance?.[platform]
      upsertPlatformPerformance(studioData, projectId, platform, {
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
      upsertProjectOverride(studioData, projectId, { status: "published" })
    }

    if (platform === "yt") {
      updateActiveYouTubeVideo(studioData, externalId, {
        matchedProjectId: post.matchedProjectId,
        matchConfidence: post.matchConfidence,
        matchReason: post.matchReason,
        linkedManually: post.linkedManually,
      })
    }

    studioData.channelSyncs[platform] = channel
    saveStudioData(ctx.dataPath, studioData)
    return true
  })
}

async function importChannelPost(
  ctx: StudioContext,
  platform: SocialChannelPlatform,
  externalId: string
): Promise<string | null> {
  return await withStudioDataLock(ctx.dataPath, () => {
    const studioData = loadStudioData(ctx.dataPath)
    if (!studioData.channelSyncs) studioData.channelSyncs = {}
    const all = getAllChannelSyncStates(ctx.repoRoot, studioData)
    const channel = all[platform]
    const post = channel.posts.find((p) => p.externalId === externalId)
    if (!post) return null

    const existingIds = new Set(scanAllProjects(ctx.repoRoot, studioData).map((p) => p.id))
    const baseId =
      slugifyProjectId(post.title) || `${platform}-${post.externalId.slice(-8).toLowerCase()}`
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

    if (platform === "yt") {
      updateActiveYouTubeVideo(studioData, externalId, {
        matchedProjectId: uniqueId,
        matchConfidence: 1,
        matchReason: "Imported from YouTube",
        linkedManually: true,
      })
    }

    studioData.channelSyncs[platform] = channel
    saveStudioData(ctx.dataPath, studioData)
    return uniqueId
  })
}

export const handleChannelRoutes: RouteHandler = async (req, url, ctx) => {
  const { pathname } = url

  if (pathname === "/api/metrics/import" && req.method === "POST") {
    const body = await parseJsonBody<{ content?: string }>(req)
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
      return jsonResponse(
        { error: "No valid rows found. Check column headers (projectId, platform, views, ...)." },
        400
      )
    }
    const imported = await withStudioDataLock(ctx.dataPath, () => {
      const studioData = loadStudioData(ctx.dataPath)
      let count = 0
      for (const row of rows) {
        if (!isSafeProjectId(row.projectId)) continue
        if (row.metrics.url && !isSafeHttpUrl(row.metrics.url)) {
          row.metrics.url = undefined
        }
        upsertPlatformPerformance(studioData, row.projectId, row.platform, row.metrics)
        count += 1
      }
      saveStudioData(ctx.dataPath, studioData)
      return count
    })
    return jsonResponse({ imported, state: buildStatePayload(ctx) })
  }

  if (pathname === "/api/channels/sync-all" && req.method === "POST") {
    const scratchData = loadStudioData(ctx.dataPath)
    const projects = scanAllProjects(ctx.repoRoot, scratchData)
    const channels = getAllChannelSyncStates(ctx.repoRoot, scratchData)
    const results: ChannelSyncResultItem[] = []
    const syncedPlatforms: Array<{
      platform: SocialChannelPlatform
      updatedProjects: string[]
      youtubeProfileId?: string
    }> = []

    for (const p of SOCIAL_CHANNEL_PLATFORMS) {
      if (p === "yt" && !canSyncActiveYouTubeChannel(ctx.repoRoot, scratchData)) {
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
        const res = await syncSocialChannel(ctx.repoRoot, p, projects, scratchData)
        syncedPlatforms.push({ platform: p, updatedProjects: res.updatedProjects })
        results.push({
          platform: p,
          ...youtubeProfileOf(p),
          ok: true,
          detail: `${res.channel.posts.length} posts (${res.matchedCount} matched)`,
        })
      } catch (err) {
        results.push({
          platform: p,
          ...youtubeProfileOf(p),
          ok: false,
          detail: err instanceof Error ? err.message : String(err),
        })
      }
    }
    for (const r of await syncInactiveYouTubeChannels(ctx.repoRoot, projects, scratchData)) {
      results.push({ platform: "yt", profileId: r.profileId, ok: r.ok, detail: r.detail })
      if (r.ok) {
        syncedPlatforms.push({ platform: "yt", updatedProjects: r.updatedProjects, youtubeProfileId: r.profileId })
      }
    }
    if (syncedPlatforms.length > 0) {
      await withStudioDataLock(ctx.dataPath, () => {
        const latest = loadStudioData(ctx.dataPath)
        for (const { platform: p, updatedProjects, youtubeProfileId } of syncedPlatforms) {
          mergeChannelSyncResult(latest, scratchData, p, updatedProjects, youtubeProfileId)
        }
        saveStudioData(ctx.dataPath, latest)
      })
    }
    return jsonResponse({ results, state: buildStatePayload(ctx) })
  }

  const ytProfileMatch = pathname.match(/^\/api\/channels\/yt\/profiles\/([^/]+)\/sync$/)
  if (ytProfileMatch && req.method === "POST") {
    const profileId = safeDecodeParam(ytProfileMatch[1], "profile")
    const scratchData = loadStudioData(ctx.dataPath)
    const projects = scanAllProjects(ctx.repoRoot, scratchData)
    let result: YouTubeProfileSyncResult
    try {
      result = await syncYouTubeProfile(ctx.repoRoot, projects, scratchData, profileId)
    } catch (err) {
      if (err instanceof UnknownYouTubeProfileError) return jsonResponse({ error: err.message }, 404)
      throw err
    }
    if (!result.ok) {
      const status = result.failure === "not-configured" ? 422 : 502
      return jsonResponse({ error: result.detail }, status)
    }
    await withStudioDataLock(ctx.dataPath, () => {
      const latest = loadStudioData(ctx.dataPath)
      mergeChannelSyncResult(latest, scratchData, "yt", result.updatedProjects, profileId)
      saveStudioData(ctx.dataPath, latest)
    })
    return jsonResponse({ result, state: buildStatePayload(ctx) })
  }

  const chanMatch = pathname.match(
    /^\/api\/channels\/(yt|tt|ig|fb)\/(sync|profile|add-post|link|import)$/
  )
  if (chanMatch) {
    const platform = chanMatch[1] as SocialChannelPlatform
    const op = chanMatch[2]

    if (op === "sync" && req.method === "POST") {
      const body = await parseJsonBody<{ handleOrUrl?: string }>(req, { allowEmpty: true })
      const scratchData = loadStudioData(ctx.dataPath)
      const projects = scanAllProjects(ctx.repoRoot, scratchData)
      const result = await syncSocialChannel(
        ctx.repoRoot,
        platform,
        projects,
        scratchData,
        body.handleOrUrl
      )
      await withStudioDataLock(ctx.dataPath, () => {
        const latest = loadStudioData(ctx.dataPath)
        mergeChannelSyncResult(latest, scratchData, platform, result.updatedProjects)
        saveStudioData(ctx.dataPath, latest)
      })
      return jsonResponse({ ...result, state: buildStatePayload(ctx) })
    }

    if (op === "profile" && req.method === "PATCH") {
      const body = await parseJsonBody<{ handleOrUrl?: string; followerCount?: number }>(req)
      const channel = await withStudioDataLock(ctx.dataPath, () => {
        const studioData = loadStudioData(ctx.dataPath)
        const updated = updateChannelProfileState(ctx.repoRoot, platform, studioData, body)
        saveStudioData(ctx.dataPath, studioData)
        return updated
      })
      return jsonResponse({ channel, state: buildStatePayload(ctx) })
    }

    if (op === "add-post" && req.method === "POST") {
      const body = await parseJsonBody<{
        url?: string
        title?: string
        views?: number
        likes?: number
        comments?: number
        shares?: number
        saves?: number
        followersGained?: number
        projectId?: string
      }>(req)
      if (!body.url?.trim()) {
        return jsonResponse({ error: "Post URL is required." }, 400)
      }
      if (!isSafeHttpUrl(body.url)) {
        return jsonResponse({ error: "Post URL must start with http:// or https://." }, 400)
      }
      if (body.projectId && !isSafeProjectId(body.projectId)) {
        return jsonResponse({ error: "Invalid projectId." }, 400)
      }
      const res = await withStudioDataLock(ctx.dataPath, async () => {
        const studioData = loadStudioData(ctx.dataPath)
        const projects = scanAllProjects(ctx.repoRoot, studioData)
        const added = await addManualOrOembedChannelPost(ctx.repoRoot, platform, projects, studioData, {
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
        saveStudioData(ctx.dataPath, studioData)
        return added
      })
      return jsonResponse({ ...res, state: buildStatePayload(ctx) }, 201)
    }

    if (op === "link" && req.method === "POST") {
      const body = await parseJsonBody<{ externalId?: string; projectId?: string | null }>(req)
      if (!body.externalId) return jsonResponse({ error: "externalId is required." }, 400)
      if (body.projectId && !isSafeProjectId(body.projectId)) {
        return jsonResponse({ error: "Invalid projectId." }, 400)
      }
      const found = await linkChannelPost(ctx, platform, body.externalId, body.projectId)
      if (!found) return jsonResponse({ error: "Post not found." }, 404)
      return jsonResponse({ state: buildStatePayload(ctx) })
    }

    if (op === "import" && req.method === "POST") {
      const body = await parseJsonBody<{ externalId?: string }>(req)
      if (!body.externalId) return jsonResponse({ error: "externalId is required." }, 400)
      const id = await importChannelPost(ctx, platform, body.externalId)
      if (!id) return jsonResponse({ error: "Post not found." }, 404)
      return jsonResponse({ id, state: buildStatePayload(ctx) }, 201)
    }
  }

  // Legacy /api/youtube/* aliases delegating to unified channel handlers
  if (pathname === "/api/youtube/sync" && req.method === "POST") {
    const body = await parseJsonBody<{ handleOrUrl?: string }>(req, { allowEmpty: true })
    const scratchData = loadStudioData(ctx.dataPath)
    const projects = scanAllProjects(ctx.repoRoot, scratchData)
    const result = await syncYouTubeChannel(ctx.repoRoot, projects, scratchData, {
      handleOrUrl: body.handleOrUrl,
    })
    await withStudioDataLock(ctx.dataPath, () => {
      const latest = loadStudioData(ctx.dataPath)
      mergeChannelSyncResult(latest, scratchData, "yt", result.updatedProjects, result.profileId)
      saveStudioData(ctx.dataPath, latest)
    })
    return jsonResponse({ ...result, state: buildStatePayload(ctx) })
  }

  if (pathname === "/api/youtube/link" && req.method === "POST") {
    const body = await parseJsonBody<{ videoId?: string; projectId?: string | null }>(req)
    if (!body.videoId) return jsonResponse({ error: "videoId is required." }, 400)
    if (body.projectId && !isSafeProjectId(body.projectId)) {
      return jsonResponse({ error: "Invalid projectId." }, 400)
    }
    const found = await linkChannelPost(ctx, "yt", body.videoId, body.projectId)
    if (!found) return jsonResponse({ error: `Detected video "${body.videoId}" not found.` }, 404)
    return jsonResponse({ state: buildStatePayload(ctx) })
  }

  if (pathname === "/api/youtube/import" && req.method === "POST") {
    const body = await parseJsonBody<{ videoId?: string }>(req)
    if (!body.videoId) return jsonResponse({ error: "videoId is required." }, 400)
    const id = await importChannelPost(ctx, "yt", body.videoId)
    if (!id) return jsonResponse({ error: "Detected video not found." }, 404)
    return jsonResponse({ id, state: buildStatePayload(ctx) }, 201)
  }

  return null
}
