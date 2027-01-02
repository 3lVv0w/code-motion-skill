import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { resolveCredentialFileForRead } from "./project-paths"
import { loadSocialConfig, loadSocialEnv, parseArgs } from "./social-utils"
import { resolveYouTubeChannelProfile, resolveYouTubeTokenPath } from "./youtube-meta"
import {
  formatStudioCommentsUrl,
  getPostPublishQueuePath,
  hasMatchingChannelComment,
  isEntryDue,
  loadPostPublishQueue,
  savePostPublishQueue,
  upsertPostPublishEntry,
  type PostPublishEntry,
  type PostPublishQueue,
  type YouTubeCommentThreadLike,
} from "./youtube-post-publish-lib"
import { extractYouTubeVideoId } from "./youtube-reboost-lib"

const root = join(import.meta.dir, "..")
const repoRoot = join(root, "..", "..")
loadSocialEnv(root)

const BOOLEAN_FLAGS = new Set([
  "apply",
  "dry-run",
  "list",
  "add",
  "force",
  "json",
  "help",
  "h",
])

const { flags } = parseArgs(process.argv.slice(2), BOOLEAN_FLAGS)

if (flags.help || flags.h) {
  console.log(`
Usage: bun run post-publish:yt [options]

Checks the post-publish comment queue (pending-post-publish.json) and posts first
engagement comments to YouTube videos once their scheduled publishAt turns them public.

Safe by default: runs in dry-run mode unless --apply is passed.
Zero-quota fast exit: exits immediately without calling YouTube API when no pending items are due.

Modes:
  (default)                   Process due pending items (dry-run unless --apply)
  --list                      Show all queued items without calling YouTube API
  --add                       Add or update a queued item manually

Options:
  --channel <profile>         Filter by YouTube channel profile (or specify channel with --add)
  --video <videoId|url>       Filter to one video ID/URL (or target video with --add)
  --project <projectId>       Project ID (required with --add)
  --publish-at <ISO-8601>     Scheduled publish timestamp (optional with --add)
  --title "<text>"            Optional video title metadata (with --add)
  --comment "<text>"          Override comment text (with --add; defaults to social.json youtube.pinnedComment)
  --force                     Check all pending items regardless of publishAt (ignores schedule gate)
  --apply                     Execute live YouTube API calls and persist queue updates
  --dry-run                   Preview planned actions without mutating YouTube or saving queue
  --json                      Output summary as JSON
`)
  process.exit(0)
}

function loadOAuthClientCreds(): { clientId?: string; clientSecret?: string } {
  let clientId = process.env.YOUTUBE_CLIENT_ID
  let clientSecret = process.env.YOUTUBE_CLIENT_SECRET
  const clientSecretsPath = resolveCredentialFileForRead(root, "client_secrets.json", { includeRepoRoot: true })
  if ((!clientId || !clientSecret) && existsSync(clientSecretsPath)) {
    try {
      const raw = JSON.parse(readFileSync(clientSecretsPath, "utf8"))
      const creds = raw.installed || raw.web || raw
      clientId = creds.client_id
      clientSecret = creds.client_secret
    } catch (err) {
      console.warn(`[WARN] Failed to read ${clientSecretsPath}:`, err)
    }
  }
  return { clientId, clientSecret }
}

async function getStoredAccessToken(channelArg?: string) {
  const channelProfile = resolveYouTubeChannelProfile(channelArg, process.env)
  const tokenPath = resolveYouTubeTokenPath(root, channelProfile.id, process.env)
  if (!existsSync(tokenPath)) {
    throw new Error(
      `No stored YouTube OAuth token for channel "${channelProfile.id}" (${channelProfile.tokenFileName}).\n` +
        `Run \`bun run upload:yt --auth-only --channel ${channelProfile.id}\` first to authorize.`
    )
  }

  const tokenData = JSON.parse(readFileSync(tokenPath, "utf8")) as {
    access_token?: string
    refresh_token?: string
    expiry_date?: number
  }
  const now = Date.now()
  if (tokenData.access_token && tokenData.expiry_date && tokenData.expiry_date > now + 60_000) {
    return { token: tokenData.access_token, channelProfile }
  }

  if (!tokenData.refresh_token) {
    throw new Error(
      `Stored token ${channelProfile.tokenFileName} is expired and has no refresh_token.\n` +
        `Re-authorize with \`bun run upload:yt --auth-only --channel ${channelProfile.id}\`.`
    )
  }

  const { clientId, clientSecret } = loadOAuthClientCreds()
  if (!clientId || !clientSecret) {
    throw new Error(
      `Missing YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET (or examples/tutorial/client_secrets.json) to refresh token.`
    )
  }

  console.log(`[YouTube:${channelProfile.id}] Refreshing expired access token...`)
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
  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Token refresh failed (${res.status}): ${errText}`)
  }

  const fresh = (await res.json()) as { access_token: string; expires_in: number }
  tokenData.access_token = fresh.access_token
  tokenData.expiry_date = Date.now() + fresh.expires_in * 1000
  mkdirSync(dirname(tokenPath), { recursive: true })
  writeFileSync(tokenPath, JSON.stringify(tokenData, null, 2), { mode: 0o600 })
  try {
    chmodSync(tokenPath, 0o600)
  } catch {
    // Ignore on filesystems without POSIX chmod
  }
  return { token: tokenData.access_token, channelProfile }
}

interface YouTubeVideoDetail {
  id: string
  snippet?: {
    title?: string
    channelId?: string
  }
  status?: {
    privacyStatus?: string
    publishAt?: string
  }
}

async function fetchVideosDetails(token: string, videoIds: string[]): Promise<Map<string, YouTubeVideoDetail>> {
  const map = new Map<string, YouTubeVideoDetail>()
  for (let i = 0; i < videoIds.length; i += 50) {
    const chunk = videoIds.slice(i, i + 50)
    const url = new URL("https://www.googleapis.com/youtube/v3/videos")
    url.searchParams.set("part", "status,snippet")
    url.searchParams.set("id", chunk.join(","))
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) {
      throw new Error(`Failed to fetch videos.list: ${res.status} ${await res.text()}`)
    }
    const data = (await res.json()) as { items?: YouTubeVideoDetail[] }
    for (const item of data.items ?? []) {
      if (item?.id) map.set(item.id, item)
    }
  }
  return map
}

function formatBkkTimestamp(iso?: string): string {
  if (!iso) return "—"
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return iso
  return new Date(ms).toLocaleString("en-US", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }) + " BKK"
}

function formatListTable(items: PostPublishEntry[], queuePath: string): void {
  if (items.length === 0) {
    console.log(`📭 Post-publish queue is empty (${queuePath}).`)
    return
  }
  console.log(`\n📋 Post-Publish First-Comment Queue (${items.length} item${items.length === 1 ? "" : "s"}): ${queuePath}\n`)
  for (const [idx, item] of items.entries()) {
    const icon =
      item.status === "posted"
        ? "✅"
        : item.status === "pending"
          ? "⏳"
          : item.status === "missing"
            ? "❓"
            : "❌"
    const timeLabel = item.publishAt ? `${item.publishAt} (${formatBkkTimestamp(item.publishAt)})` : "immediate / unscheduled"
    console.log(
      `${idx + 1}. ${icon} [${item.status.toUpperCase()}] ${item.videoId} · ${item.projectId} (@${item.channel})`
    )
    console.log(`   Publish At: ${timeLabel}`)
    console.log(`   Comment:    "${item.comment}"`)
    console.log(`   Studio Pin: ${item.studioCommentsUrl || formatStudioCommentsUrl(item.videoId)}`)
    if (item.postedAt) console.log(`   Posted At:  ${item.postedAt}`)
    if (item.lastError) console.log(`   Last Error: ${item.lastError}`)
  }
  console.log("")
}

function handleAddCommand(queuePath: string): void {
  const rawVideo = typeof flags.video === "string" ? flags.video.trim() : ""
  const videoId = extractYouTubeVideoId(rawVideo)
  if (!videoId) {
    throw new Error("--add requires a valid --video <videoId|url>.")
  }

  const projectId = typeof flags.project === "string" ? flags.project.trim() : ""
  if (!projectId) {
    throw new Error("--add requires --project <projectId>.")
  }

  const { config } = loadSocialConfig(root, projectId)
  const channelArg =
    typeof flags.channel === "string" && flags.channel.trim()
      ? flags.channel.trim()
      : config.youtube?.channel || "default"
  const channelProfile = resolveYouTubeChannelProfile(channelArg, process.env)

  const cliComment = typeof flags.comment === "string" ? flags.comment.trim() : ""
  const configComment = config.youtube?.pinnedComment?.trim() || ""
  const comment = cliComment || configComment
  if (!comment) {
    throw new Error(
      `No comment provided via --comment and no youtube.pinnedComment found in ${projectId}/social.json.`
    )
  }

  const publishAt =
    typeof flags["publish-at"] === "string" && flags["publish-at"].trim()
      ? flags["publish-at"].trim()
      : config.youtube?.publishAt
  const title =
    typeof flags.title === "string" && flags.title.trim() ? flags.title.trim() : config.youtube?.title

  const queue = loadPostPublishQueue(queuePath)
  const updated = upsertPostPublishEntry(queue, {
    videoId,
    projectId,
    channel: channelProfile.id,
    comment,
    ...(publishAt ? { publishAt } : {}),
    ...(title ? { title } : {}),
    resetStatus: Boolean(flags.force),
  })
  savePostPublishQueue(queuePath, updated)

  const savedEntry = updated.items.find((item) => item.videoId === videoId)!
  if (flags.json) {
    console.log(JSON.stringify({ action: "added", queuePath, entry: savedEntry }, null, 2))
    return
  }
  console.log(`✅ Queued ${savedEntry.videoId} (${savedEntry.projectId}) for @${channelProfile.handle.replace(/^@/, "")}`)
  console.log(`   Publish At: ${savedEntry.publishAt ?? "unscheduled"} (${formatBkkTimestamp(savedEntry.publishAt)})`)
  console.log(`   Comment:    "${savedEntry.comment}"`)
  console.log(`   Studio Pin: ${savedEntry.studioCommentsUrl}`)
  console.log(`   Queue File: ${queuePath}`)
}

async function run(): Promise<void> {
  const queuePath = getPostPublishQueuePath(repoRoot)

  if (flags.list) {
    const queue = loadPostPublishQueue(queuePath)
    if (flags.json) {
      console.log(JSON.stringify({ queuePath, items: queue.items }, null, 2))
    } else {
      formatListTable(queue.items, queuePath)
    }
    return
  }

  if (flags.add) {
    handleAddCommand(queuePath)
    return
  }

  const apply = Boolean(flags.apply) && !Boolean(flags["dry-run"])
  const dryRun = !apply
  const force = Boolean(flags.force)
  const filterChannelRaw = typeof flags.channel === "string" && flags.channel.trim() ? flags.channel.trim() : undefined
  const filterChannelId = filterChannelRaw ? resolveYouTubeChannelProfile(filterChannelRaw, process.env).id : undefined
  const filterVideoId =
    typeof flags.video === "string" && flags.video.trim() ? extractYouTubeVideoId(flags.video.trim()) : null
  if (typeof flags.video === "string" && flags.video.trim() && !filterVideoId) {
    throw new Error(`Invalid --video ID/URL: "${flags.video}"`)
  }

  const queue: PostPublishQueue = loadPostPublishQueue(queuePath)
  const pendingItems = queue.items.filter((item) => {
    if (item.status !== "pending") return false
    if (filterChannelId && item.channel !== filterChannelId) return false
    if (filterVideoId && item.videoId !== filterVideoId) return false
    return true
  })

  const nowMs = Date.now()
  const dueItems = pendingItems.filter((item) => isEntryDue(item, nowMs, force))

  // Zero-quota fast exit when nothing is due yet
  if (dueItems.length === 0) {
    const nextUpcoming = pendingItems.find((item) => item.publishAt && !Number.isNaN(Date.parse(item.publishAt)))
    const summary = {
      mode: dryRun ? "dry-run" : "apply",
      queuePath,
      pendingCount: pendingItems.length,
      dueCount: 0,
      nextPublishAt: nextUpcoming?.publishAt ?? null,
      posted: [] as Array<{ videoId: string; projectId: string; studioCommentsUrl: string }>,
      stillPrivate: [] as Array<{ videoId: string; projectId: string; publishAt?: string }>,
      errors: [] as Array<{ videoId: string; projectId: string; error: string }>,
    }
    if (flags.json) {
      console.log(JSON.stringify(summary, null, 2))
    } else {
      const nextMsg = nextUpcoming
        ? ` Next upcoming: ${nextUpcoming.videoId} (${nextUpcoming.projectId}) at ${nextUpcoming.publishAt} (${formatBkkTimestamp(nextUpcoming.publishAt)}).`
        : ""
      console.log(
        `✅ No due post-publish comments (${pendingItems.length} waiting in queue). Zero YouTube API quota used.${nextMsg}`
      )
    }
    return
  }

  console.log(
    `\n🚀 Post-Publish YouTube Check (${dryRun ? "DRY-RUN" : "LIVE APPLY"}) — ${dueItems.length} due item${dueItems.length === 1 ? "" : "s"}\n`
  )

  const byChannel = new Map<string, PostPublishEntry[]>()
  for (const item of dueItems) {
    const list = byChannel.get(item.channel) ?? []
    list.push(item)
    byChannel.set(item.channel, list)
  }

  const postedResults: Array<{ videoId: string; projectId: string; studioCommentsUrl: string; commentId?: string; note?: string }> = []
  const stillPrivateResults: Array<{ videoId: string; projectId: string; publishAt?: string }> = []
  const errorResults: Array<{ videoId: string; projectId: string; error: string }> = []

  const itemsByVideoId = new Map(queue.items.map((item) => [item.videoId, item]))

  for (const [channelId, channelItems] of byChannel.entries()) {
    const { token, channelProfile } = await getStoredAccessToken(channelId)
    console.log(`📺 Channel: ${channelProfile.handle} [${channelProfile.id}] (${channelItems.length} video${channelItems.length === 1 ? "" : "s"})`)

    const details = await fetchVideosDetails(
      token,
      channelItems.map((i) => i.videoId)
    )

    for (const entry of channelItems) {
      const target = itemsByVideoId.get(entry.videoId)!
      const nowIso = new Date().toISOString()
      const videoDetail = details.get(entry.videoId)
      const studioUrl = entry.studioCommentsUrl || formatStudioCommentsUrl(entry.videoId)

      if (!videoDetail) {
        console.warn(`  ❓ ${entry.videoId} (${entry.projectId}): not found via videos.list`)
        if (apply) {
          target.status = "missing"
          target.lastCheckedAt = nowIso
          target.lastError = "Video not found in videos.list"
          target.updatedAt = nowIso
        }
        errorResults.push({ videoId: entry.videoId, projectId: entry.projectId, error: "Video not found in videos.list" })
        continue
      }

      const privacyStatus = videoDetail.status?.privacyStatus ?? "unknown"
      if (privacyStatus === "private") {
        console.log(
          `  ⏳ ${entry.videoId} (${entry.projectId}): Still private (publishAt=${videoDetail.status?.publishAt ?? entry.publishAt ?? "unset"})`
        )
        if (apply) {
          target.lastCheckedAt = nowIso
          target.updatedAt = nowIso
        }
        stillPrivateResults.push({
          videoId: entry.videoId,
          projectId: entry.projectId,
          publishAt: videoDetail.status?.publishAt ?? entry.publishAt,
        })
        continue
      }

      // Video is public or unlisted — check existing top-level comments to avoid duplicates
      let alreadyPresent = false
      try {
        const listUrl = new URL("https://www.googleapis.com/youtube/v3/commentThreads")
        listUrl.searchParams.set("part", "snippet")
        listUrl.searchParams.set("videoId", entry.videoId)
        listUrl.searchParams.set("maxResults", "20")
        const listRes = await fetch(listUrl, { headers: { Authorization: `Bearer ${token}` } })
        if (listRes.ok) {
          const listData = (await listRes.json()) as { items?: YouTubeCommentThreadLike[] }
          alreadyPresent = hasMatchingChannelComment(
            listData.items ?? [],
            entry.comment,
            videoDetail.snippet?.channelId
          )
        } else {
          const errText = await listRes.text()
          if (listRes.status === 403 && errText.includes("commentsDisabled")) {
            console.warn(`  ⚠️ ${entry.videoId} (${entry.projectId}): Comments disabled on YouTube (${errText})`)
          } else {
            console.warn(`  ⚠️ ${entry.videoId} (${entry.projectId}): commentThreads.list returned ${listRes.status}`)
          }
        }
      } catch (err) {
        console.warn(`  ⚠️ ${entry.videoId} (${entry.projectId}): commentThreads.list check error:`, err)
      }

      if (alreadyPresent) {
        console.log(`  ✅ ${entry.videoId} (${entry.projectId}): Matching channel comment already present — tap Pin: ${studioUrl}`)
        if (apply) {
          target.status = "posted"
          target.postedAt = target.postedAt ?? nowIso
          target.lastCheckedAt = nowIso
          target.note = "Already present on YouTube"
          delete target.lastError
          target.updatedAt = nowIso
        }
        postedResults.push({
          videoId: entry.videoId,
          projectId: entry.projectId,
          studioCommentsUrl: studioUrl,
          note: "Already present on YouTube",
        })
        continue
      }

      if (dryRun) {
        console.log(`  [DRY-RUN] Would post comment to ${entry.videoId} (${entry.projectId}, ${privacyStatus}): "${entry.comment}"`)
        console.log(`            Studio Pin URL: ${studioUrl}`)
        postedResults.push({
          videoId: entry.videoId,
          projectId: entry.projectId,
          studioCommentsUrl: studioUrl,
          note: "dry-run",
        })
        continue
      }

      try {
        const postRes = await fetch("https://www.googleapis.com/youtube/v3/commentThreads?part=snippet", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json; charset=UTF-8",
          },
          body: JSON.stringify({
            snippet: {
              videoId: entry.videoId,
              topLevelComment: {
                snippet: { textOriginal: entry.comment },
              },
            },
          }),
        })

        if (postRes.ok) {
          const postData = (await postRes.json()) as { id?: string }
          target.status = "posted"
          target.postedAt = nowIso
          target.lastCheckedAt = nowIso
          if (postData.id) target.commentId = postData.id
          delete target.lastError
          target.updatedAt = nowIso
          console.log(`  ✅ Comment posted on ${entry.videoId} (${entry.projectId}) — tap Pin in Studio: ${studioUrl}`)
          postedResults.push({
            videoId: entry.videoId,
            projectId: entry.projectId,
            studioCommentsUrl: studioUrl,
            ...(postData.id ? { commentId: postData.id } : {}),
          })
        } else {
          const errText = await postRes.text()
          const attempts = (target.attempts ?? 0) + 1
          target.attempts = attempts
          target.lastCheckedAt = nowIso
          target.lastError = `HTTP ${postRes.status}: ${errText}`
          target.updatedAt = nowIso
          if (attempts >= 5) {
            target.status = "failed"
          }
          console.warn(`  ❌ Failed to post comment on ${entry.videoId} (${entry.projectId}) [attempt ${attempts}/5]: ${target.lastError}`)
          errorResults.push({ videoId: entry.videoId, projectId: entry.projectId, error: target.lastError })
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err)
        const attempts = (target.attempts ?? 0) + 1
        target.attempts = attempts
        target.lastCheckedAt = nowIso
        target.lastError = errMsg
        target.updatedAt = nowIso
        if (attempts >= 5) {
          target.status = "failed"
        }
        console.warn(`  ❌ Error posting comment on ${entry.videoId} (${entry.projectId}) [attempt ${attempts}/5]: ${errMsg}`)
        errorResults.push({ videoId: entry.videoId, projectId: entry.projectId, error: errMsg })
      }
    }
  }

  if (apply) {
    savePostPublishQueue(queuePath, queue)
  }

  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          mode: dryRun ? "dry-run" : "apply",
          queuePath,
          checkedCount: dueItems.length,
          posted: postedResults,
          stillPrivate: stillPrivateResults,
          errors: errorResults,
        },
        null,
        2
      )
    )
    return
  }

  console.log(`\n📊 Post-Publish Summary (${dryRun ? "DRY-RUN" : "SAVED"}):`)
  console.log(`   - ${dryRun ? "Ready to post" : "Posted"}: ${postedResults.length}`)
  console.log(`   - Still private: ${stillPrivateResults.length}`)
  console.log(`   - Errors:        ${errorResults.length}`)
  if (postedResults.length > 0 && !dryRun) {
    console.log(`\n📌 Tap Pin in YouTube Studio (YouTube Data API cannot pin comments automatically):`)
    for (const item of postedResults) {
      console.log(`   - ${item.projectId} (${item.videoId}): ${item.studioCommentsUrl}`)
    }
  }
  console.log("")
}

run().catch((err) => {
  console.error(`\n❌ [ERROR] ${err instanceof Error ? err.message : String(err)}`)
  process.exit(1)
})
