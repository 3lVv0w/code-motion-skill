import { describe, expect, test } from "bun:test"
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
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
} from "../scripts/youtube-post-publish-lib"

describe("youtube-post-publish-lib", () => {
  test("formatStudioCommentsUrl returns direct Studio comments link", () => {
    expect(formatStudioCommentsUrl("QNS472QEtGM")).toBe(
      "https://studio.youtube.com/video/QNS472QEtGM/comments"
    )
  })

  test("getPostPublishQueuePath respects CODE_MOTION_PROJECTS_DIR", () => {
    const tmp = mkdtempSync(join(tmpdir(), "yt-post-publish-path-"))
    try {
      const repoRoot = join(tmp, "repo")
      const customProjects = join(tmp, "custom-projects")
      const queuePath = getPostPublishQueuePath(repoRoot, {
        CODE_MOTION_PROJECTS_DIR: customProjects,
      })
      expect(queuePath).toBe(join(customProjects, "pending-post-publish.json"))

      const defaultPath = getPostPublishQueuePath(repoRoot, {})
      expect(defaultPath).toBe(join(repoRoot, "projects", "pending-post-publish.json"))
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("loadPostPublishQueue handles missing files and backs up corrupt JSON", () => {
    const tmp = mkdtempSync(join(tmpdir(), "yt-post-publish-load-"))
    try {
      const missingPath = join(tmp, "missing.json")
      expect(loadPostPublishQueue(missingPath)).toEqual({ version: 1, items: [] })

      const corruptPath = join(tmp, "pending-post-publish.json")
      writeFileSync(corruptPath, "{not valid json", "utf8")
      const warnOrig = console.warn
      console.warn = () => {}
      try {
        const loaded = loadPostPublishQueue(corruptPath)
        expect(loaded).toEqual({ version: 1, items: [] })
      } finally {
        console.warn = warnOrig
      }

      const files = readdirSync(tmp)
      expect(files.some((f) => f.startsWith("pending-post-publish.json.corrupt.") && f.endsWith(".bak"))).toBe(true)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("savePostPublishQueue atomically writes formatted JSON and reloads cleanly", () => {
    const tmp = mkdtempSync(join(tmpdir(), "yt-post-publish-save-"))
    try {
      const queuePath = join(tmp, "nested", "pending-post-publish.json")
      const queue: PostPublishQueue = {
        version: 1,
        items: [
          {
            videoId: "QNS472QEtGM",
            projectId: "horoscope-2570-jan-luck-top3",
            channel: "kmvsd-motion",
            publishAt: "2027-01-04T13:00:00.000Z",
            comment: "พิมพ์ราศีของคุณ ✨",
            status: "pending",
            createdAt: "2027-01-02T07:00:00.000Z",
            studioCommentsUrl: "https://studio.youtube.com/video/QNS472QEtGM/comments",
          },
        ],
      }

      savePostPublishQueue(queuePath, queue)
      expect(existsSync(queuePath)).toBe(true)
      expect(readFileSync(queuePath, "utf8").endsWith("\n")).toBe(true)
      expect(loadPostPublishQueue(queuePath)).toEqual(queue)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("upsertPostPublishEntry inserts, deduplicates, sorts by publishAt, and preserves posted status unless resetStatus", () => {
    let queue: PostPublishQueue = { version: 1, items: [] }

    // Insert later video first, unscheduled video, then earlier video
    queue = upsertPostPublishEntry(queue, {
      videoId: "VID_JAN_08",
      projectId: "proj-08",
      channel: "kmvsd-motion",
      comment: "Comment 08",
      publishAt: "2027-01-08T13:00:00.000Z",
      now: new Date("2027-01-02T01:00:00.000Z"),
    })
    queue = upsertPostPublishEntry(queue, {
      videoId: "VID_UNSCHED",
      projectId: "proj-unsched",
      channel: "kmvsd-motion",
      comment: "Comment unsched",
      now: new Date("2027-01-02T02:00:00.000Z"),
    })
    queue = upsertPostPublishEntry(queue, {
      videoId: "VID_JAN_04",
      projectId: "proj-04",
      channel: "kmvsd-motion",
      comment: "Comment 04",
      publishAt: "2027-01-04T13:00:00.000Z",
      now: new Date("2027-01-02T03:00:00.000Z"),
    })

    expect(queue.items.map((i) => i.videoId)).toEqual(["VID_JAN_04", "VID_JAN_08", "VID_UNSCHED"])

    // Simulate posted state on VID_JAN_04
    queue.items[0]!.status = "posted"
    queue.items[0]!.postedAt = "2027-01-04T13:05:00.000Z"
    queue.items[0]!.commentId = "Ugx123"

    // Deduplicate upsert without resetStatus preserves posted state
    queue = upsertPostPublishEntry(queue, {
      videoId: "VID_JAN_04",
      projectId: "proj-04",
      channel: "kmvsd-motion",
      comment: "New comment ignored while posted",
      title: "Updated Title",
      publishAt: "2027-01-04T13:00:00.000Z",
      now: new Date("2027-01-04T14:00:00.000Z"),
    })
    expect(queue.items).toHaveLength(3)
    const jan04 = queue.items.find((i) => i.videoId === "VID_JAN_04")!
    expect(jan04.status).toBe("posted")
    expect(jan04.postedAt).toBe("2027-01-04T13:05:00.000Z")
    expect(jan04.commentId).toBe("Ugx123")
    expect(jan04.title).toBe("Updated Title")

    // With resetStatus: true, transitions back to pending and replaces comment
    queue = upsertPostPublishEntry(queue, {
      videoId: "VID_JAN_04",
      projectId: "proj-04",
      channel: "kmvsd-motion",
      comment: "Reset comment",
      publishAt: "2027-01-04T13:00:00.000Z",
      now: new Date("2027-01-05T00:00:00.000Z"),
      resetStatus: true,
    })
    const jan04Reset = queue.items.find((i) => i.videoId === "VID_JAN_04")!
    expect(jan04Reset.status).toBe("pending")
    expect(jan04Reset.comment).toBe("Reset comment")
    expect(jan04Reset.postedAt).toBeUndefined()
    expect(jan04Reset.commentId).toBeUndefined()
  })

  test("isEntryDue checks pending status, publishAt timestamp, and force flag", () => {
    const base: PostPublishEntry = {
      videoId: "VID_1",
      projectId: "p1",
      channel: "kmvsd-motion",
      publishAt: "2027-01-04T13:00:00.000Z",
      comment: "hi",
      status: "pending",
      createdAt: "2027-01-02T00:00:00.000Z",
      studioCommentsUrl: "https://studio.youtube.com/video/VID_1/comments",
    }

    const beforeMs = Date.parse("2027-01-04T12:59:59.000Z")
    const exactMs = Date.parse("2027-01-04T13:00:00.000Z")
    const afterMs = Date.parse("2027-01-04T13:05:00.000Z")

    expect(isEntryDue(base, beforeMs, false)).toBe(false)
    expect(isEntryDue(base, beforeMs, true)).toBe(true)
    expect(isEntryDue(base, exactMs, false)).toBe(true)
    expect(isEntryDue(base, afterMs, false)).toBe(true)
    expect(isEntryDue({ ...base, publishAt: undefined }, beforeMs, false)).toBe(true)
    expect(isEntryDue({ ...base, status: "posted" }, afterMs, true)).toBe(false)
    expect(isEntryDue({ ...base, status: "failed" }, afterMs, true)).toBe(false)
  })

  test("hasMatchingChannelComment normalizes whitespace and filters by channelId when known", () => {
    const threads = [
      {
        snippet: {
          topLevelComment: {
            snippet: {
              textOriginal: "  พิมพ์ราศี\nของคุณ   +  'น้อมรับ'  ",
              authorChannelId: { value: "UC_OTHER" },
            },
          },
        },
      },
      {
        snippet: {
          topLevelComment: {
            snippet: {
              textOriginal: "  พิมพ์ราศี   ของคุณ\t+  'น้อมรับ' ",
              authorChannelId: { value: "UC_OWNER" },
            },
          },
        },
      },
    ]

    expect(hasMatchingChannelComment(threads, "พิมพ์ราศี ของคุณ + 'น้อมรับ'", "UC_OWNER")).toBe(true)
    expect(hasMatchingChannelComment(threads, "พิมพ์ราศี ของคุณ + 'น้อมรับ'", "UC_MISSING")).toBe(false)
    expect(hasMatchingChannelComment(threads, "อื่น", "UC_OWNER")).toBe(false)
    // When channelId is omitted, matches any matching comment text
    expect(hasMatchingChannelComment([threads[0]!], "พิมพ์ราศี ของคุณ + 'น้อมรับ'")).toBe(true)
  })
})
