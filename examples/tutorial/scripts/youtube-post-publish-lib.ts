import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { resolveProjectsRoot } from "./project-paths"

export type PostPublishStatus = "pending" | "posted" | "missing" | "failed"

export interface PostPublishEntry {
  videoId: string
  projectId: string
  channel: string
  publishAt?: string
  title?: string
  comment: string
  status: PostPublishStatus
  createdAt: string
  updatedAt?: string
  lastCheckedAt?: string
  postedAt?: string
  commentId?: string
  studioCommentsUrl: string
  attempts?: number
  lastError?: string
  note?: string
}

export interface PostPublishQueue {
  version: 1
  items: PostPublishEntry[]
}

export interface UpsertPostPublishInput {
  videoId: string
  projectId: string
  channel: string
  comment: string
  publishAt?: string
  title?: string
  now?: Date
  resetStatus?: boolean
}

export interface YouTubeCommentThreadLike {
  snippet?: {
    topLevelComment?: {
      snippet?: {
        textOriginal?: string
        authorChannelId?: {
          value?: string
        }
      }
    }
  }
}

export function getPostPublishQueuePath(repoRoot: string, env: NodeJS.ProcessEnv = process.env): string {
  return join(resolveProjectsRoot(repoRoot, env), "pending-post-publish.json")
}

export function formatStudioCommentsUrl(videoId: string): string {
  return `https://studio.youtube.com/video/${videoId}/comments`
}

export function loadPostPublishQueue(queuePath: string): PostPublishQueue {
  if (!existsSync(queuePath)) {
    return { version: 1, items: [] }
  }
  try {
    const raw = JSON.parse(readFileSync(queuePath, "utf8")) as Partial<PostPublishQueue>
    return {
      version: 1,
      items: Array.isArray(raw.items) ? raw.items : [],
    }
  } catch (err) {
    const backupPath = `${queuePath}.corrupt.${Date.now()}.bak`
    try {
      copyFileSync(queuePath, backupPath)
      console.warn(
        `[youtube-post-publish] ⚠️ Malformed post-publish queue at ${queuePath} (${err instanceof Error ? err.message : String(err)}); backed up to ${backupPath}.`
      )
    } catch {
      console.warn(`[youtube-post-publish] ⚠️ Malformed post-publish queue at ${queuePath}; starting fresh in memory.`)
    }
    return { version: 1, items: [] }
  }
}

export function savePostPublishQueue(queuePath: string, queue: PostPublishQueue): void {
  mkdirSync(dirname(queuePath), { recursive: true })
  const tmpPath = `${queuePath}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmpPath, JSON.stringify(queue, null, 2) + "\n")
  renameSync(tmpPath, queuePath)
}

function compareEntriesByPublishAt(a: PostPublishEntry, b: PostPublishEntry): number {
  const aMs = a.publishAt ? Date.parse(a.publishAt) : Number.NaN
  const bMs = b.publishAt ? Date.parse(b.publishAt) : Number.NaN
  const aValid = !Number.isNaN(aMs)
  const bValid = !Number.isNaN(bMs)
  if (aValid && bValid && aMs !== bMs) return aMs - bMs
  if (aValid && !bValid) return -1
  if (!aValid && bValid) return 1
  return a.createdAt.localeCompare(b.createdAt)
}

export function upsertPostPublishEntry(
  queue: PostPublishQueue,
  input: UpsertPostPublishInput
): PostPublishQueue {
  const nowIso = (input.now ?? new Date()).toISOString()
  const items = queue.items.map((item) => ({ ...item }))
  const existingIdx = items.findIndex((item) => item.videoId === input.videoId)
  const studioCommentsUrl = formatStudioCommentsUrl(input.videoId)

  if (existingIdx !== -1) {
    const existing = items[existingIdx]!
    if (existing.status === "posted" && !input.resetStatus) {
      items[existingIdx] = {
        ...existing,
        projectId: input.projectId,
        channel: input.channel,
        ...(input.publishAt !== undefined ? { publishAt: input.publishAt } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        studioCommentsUrl,
        updatedAt: nowIso,
      }
    } else {
      const next: PostPublishEntry = {
        ...existing,
        videoId: input.videoId,
        projectId: input.projectId,
        channel: input.channel,
        comment: input.comment,
        status: "pending",
        studioCommentsUrl,
        updatedAt: nowIso,
      }
      if (input.publishAt !== undefined) next.publishAt = input.publishAt
      if (input.title !== undefined) next.title = input.title
      if (input.resetStatus) {
        delete next.postedAt
        delete next.commentId
        delete next.lastError
        delete next.attempts
        delete next.note
      }
      items[existingIdx] = next
    }
  } else {
    const created: PostPublishEntry = {
      videoId: input.videoId,
      projectId: input.projectId,
      channel: input.channel,
      ...(input.publishAt !== undefined ? { publishAt: input.publishAt } : {}),
      ...(input.title !== undefined ? { title: input.title } : {}),
      comment: input.comment,
      status: "pending",
      createdAt: nowIso,
      studioCommentsUrl,
    }
    items.push(created)
  }

  items.sort(compareEntriesByPublishAt)
  return {
    version: 1,
    items,
  }
}

export function isEntryDue(
  entry: PostPublishEntry,
  nowMs: number = Date.now(),
  force: boolean = false
): boolean {
  if (entry.status !== "pending") return false
  if (force) return true
  if (!entry.publishAt) return true
  const publishMs = Date.parse(entry.publishAt)
  if (Number.isNaN(publishMs)) return true
  return publishMs <= nowMs
}

function normalizeCommentText(text: string): string {
  return text.trim().replace(/\s+/g, " ")
}

export function hasMatchingChannelComment(
  threads: YouTubeCommentThreadLike[],
  expectedComment: string,
  channelId?: string
): boolean {
  const normalizedExpected = normalizeCommentText(expectedComment)
  if (!normalizedExpected) return false

  for (const thread of threads) {
    const topSnippet = thread?.snippet?.topLevelComment?.snippet
    const textOriginal = topSnippet?.textOriginal
    if (typeof textOriginal !== "string") continue
    if (normalizeCommentText(textOriginal) !== normalizedExpected) continue

    const authorChannelId = topSnippet?.authorChannelId?.value
    if (channelId && authorChannelId && authorChannelId !== channelId) {
      continue
    }
    return true
  }
  return false
}
