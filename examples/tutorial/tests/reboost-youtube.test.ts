import { describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  auditVideoForReboost,
  buildVideoSnippetUpdatePayload,
  cleanYouTubeTags,
  extractYouTubeVideoId,
  formatReboostAuditReport,
  parseReboostManifest,
  resolveThumbnailMimeType,
  validateThumbnailFile,
  YOUTUBE_MAX_TAGS_TOTAL_CHARS,
  YOUTUBE_MAX_THUMBNAIL_BYTES,
  YOUTUBE_MAX_TITLE_CHARS,
} from "../scripts/youtube-reboost-lib"

describe("youtube-reboost-lib", () => {
  test("extractYouTubeVideoId parses raw IDs and YouTube URLs", () => {
    expect(extractYouTubeVideoId("OeyJQUwUpLU")).toBe("OeyJQUwUpLU")
    expect(extractYouTubeVideoId("https://youtu.be/CsFAqF3snLc")).toBe("CsFAqF3snLc")
    expect(extractYouTubeVideoId("https://www.youtube.com/watch?v=kyeQMxUMOl8&t=12")).toBe("kyeQMxUMOl8")
    expect(extractYouTubeVideoId("https://studio.youtube.com/video/M_P-KbJwINc/edit")).toBe("M_P-KbJwINc")
    expect(extractYouTubeVideoId("https://www.youtube.com/shorts/o37SDdNRxhw")).toBe("o37SDdNRxhw")
    expect(extractYouTubeVideoId("invalid")).toBeNull()
  })

  test("cleanYouTubeTags deduplicates, trims, and respects 500-char cap", () => {
    const cleaned = cleanYouTubeTags("  Flutter , flutter,  สอน   Flutter , , FVM , kmvsd ")
    expect(cleaned).toEqual(["Flutter", "สอน Flutter", "FVM", "kmvsd"])

    const huge = Array.from({ length: 80 }, (_, i) => `flutter tutorial keyword number ${i}`)
    const capped = cleanYouTubeTags(huge)
    const totalCost = capped.reduce(
      (acc, tag, idx) => acc + (tag.includes(" ") ? tag.length + 2 : tag.length) + (idx > 0 ? 1 : 0),
      0
    )
    expect(capped.length).toBeGreaterThan(5)
    expect(capped.length).toBeLessThan(huge.length)
    expect(totalCost).toBeLessThanOrEqual(YOUTUBE_MAX_TAGS_TOTAL_CHARS)
  })

  test("buildVideoSnippetUpdatePayload preserves categoryId and trims/truncates safely", () => {
    const existing = {
      title: "Old Title",
      description: "Old Desc",
      tags: ["old"],
      categoryId: "27",
      defaultLanguage: "th",
      defaultAudioLanguage: "th",
    }
    const longTitle = "วิธีอัปเกรดและดาวน์เกรด Flutter ".repeat(10)
    const payload = buildVideoSnippetUpdatePayload("OeyJQUwUpLU", existing, {
      title: longTitle,
      tags: ["flutter", "Flutter", "สอน flutter"],
    })
    expect(payload.id).toBe("OeyJQUwUpLU")
    expect(payload.snippet.categoryId).toBe("27")
    expect(payload.snippet.defaultLanguage).toBe("th")
    expect(payload.snippet.defaultAudioLanguage).toBe("th")
    expect(payload.snippet.description).toBe("Old Desc")
    expect(payload.snippet.title.length).toBeLessThanOrEqual(YOUTUBE_MAX_TITLE_CHARS)
    expect(payload.snippet.tags).toEqual(["flutter", "สอน flutter"])
  })

  test("resolveThumbnailMimeType & validateThumbnailFile enforce MIME and 2MB limit", () => {
    expect(resolveThumbnailMimeType("cover.jpg")).toBe("image/jpeg")
    expect(resolveThumbnailMimeType("cover.JPEG")).toBe("image/jpeg")
    expect(resolveThumbnailMimeType("cover.png")).toBe("image/png")
    expect(resolveThumbnailMimeType("cover.webp")).toBeNull()

    const dir = mkdtempSync(join(tmpdir(), "reboost-thumb-test-"))
    try {
      const okJpg = join(dir, "ok.jpg")
      writeFileSync(okJpg, Buffer.alloc(1024, 0xff))
      const okRes = validateThumbnailFile(okJpg)
      expect(okRes.valid).toBe(true)
      expect(okRes.mimeType).toBe("image/jpeg")
      expect(okRes.sizeBytes).toBe(1024)

      const emptyPng = join(dir, "empty.png")
      writeFileSync(emptyPng, Buffer.alloc(0))
      expect(validateThumbnailFile(emptyPng).valid).toBe(false)

      const tooBig = join(dir, "huge.jpg")
      writeFileSync(tooBig, Buffer.alloc(YOUTUBE_MAX_THUMBNAIL_BYTES + 10, 0xaa))
      const bigRes = validateThumbnailFile(tooBig)
      expect(bigRes.valid).toBe(false)
      expect(bigRes.error).toContain("2 MB")

      expect(validateThumbnailFile(join(dir, "missing.jpg")).valid).toBe(false)
      expect(validateThumbnailFile(join(dir, "bad.gif")).valid).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test("parseReboostManifest resolves relative thumbnails and playlists", () => {
    const manifest = parseReboostManifest(
      {
        channel: "kmvsd",
        videos: [
          {
            url: "https://youtu.be/OeyJQUwUpLU",
            title: "วิธีอัปเกรดและดาวน์เกรด Flutter | Flutter EP3",
            tags: "flutter, Flutter, สอน flutter",
            thumbnail: "./thumbs/ep3.jpg",
          },
        ],
        playlists: {
          create: [{ title: "KKP Flutter Meetup 2024", privacyStatus: "public" }],
          update: [{ playlistId: "PL3s6Odp1p6uxU70G7yUAYWYAENQ81Uvpx", title: "สอน Flutter ภาษาไทย" }],
          move: [
            {
              fromPlaylistId: "PL3s6Odp1p6uxU70G7yUAYWYAENQ81Uvpx",
              toPlaylistTitle: "KKP Flutter Meetup 2024",
              videoIds: ["https://youtu.be/9aNw4N0rdpw", "lL20gUqDXzk"],
            },
          ],
        },
      },
      "/tmp/reboost-base"
    )

    expect(manifest.channel).toBe("kmvsd")
    expect(manifest.videos).toHaveLength(1)
    expect(manifest.videos[0]!.videoId).toBe("OeyJQUwUpLU")
    expect(manifest.videos[0]!.thumbnail).toBe("/tmp/reboost-base/thumbs/ep3.jpg")
    expect(manifest.videos[0]!.tags).toEqual(["flutter", "สอน flutter"])
    expect(manifest.playlists?.move?.[0]!.videoIds).toEqual(["9aNw4N0rdpw", "lL20gUqDXzk"])
  })

  test("auditVideoForReboost prioritizes evergreen videos and skips obsolete migrations", () => {
    const ep3 = auditVideoForReboost({
      videoId: "OeyJQUwUpLU",
      title: "Flutter Learning EP3: Flutter Upgrade Flutter Downgrade",
      description: "Free Content for Thailand Flutter Developer Community",
      tags: ["flutter", "thailand"],
      durationSec: 1326,
      views: 1588,
      hasCustomThumbnail: false,
      targetLang: "th",
    })
    expect(ep3.priority).toBe("high")
    const codes = ep3.findings.map((f) => f.code)
    expect(codes).toContain("missing-custom-thumbnail")
    expect(codes).toContain("leading-ep-prefix")
    expect(codes).toContain("missing-thai-keywords")
    expect(codes).toContain("missing-chapters")

    const ep5 = auditVideoForReboost({
      videoId: "vFzqvFAi3n0",
      title: "Flutter Learning EP5: Migrate existing application to sound null safety",
      description: "Null safety migration guide",
      tags: ["flutter"],
      durationSec: 1200,
      views: 299,
      hasCustomThumbnail: false,
      targetLang: "th",
    })
    expect(ep5.priority).toBe("skip")
    expect(ep5.findings.some((f) => f.code === "obsolete-topic")).toBe(true)

    const report = formatReboostAuditReport([ep3, ep5])
    expect(report).toContain("HIGH")
    expect(report).toContain("SKIP")
    expect(report).toContain("OeyJQUwUpLU")
  })
})
