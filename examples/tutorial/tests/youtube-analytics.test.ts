import { describe, expect, test } from "bun:test"
import {
  computeStudioFallbackEstimates,
  evaluateKillGate,
  parseCreatorContentTypeWatchHours,
  tokenHasAnalyticsScope,
} from "../scripts/youtube-analytics-lib"

describe("youtube-analytics-lib", () => {
  test("parseCreatorContentTypeWatchHours handles camelCase and snake_case content types", () => {
    const camel = parseCreatorContentTypeWatchHours([
      { creatorContentType: "creatorContentTypeUnspecified", estimatedMinutesWatched: 0 },
      { creatorContentType: "liveStream", estimatedMinutesWatched: 458 },
      { creatorContentType: "shorts", estimatedMinutesWatched: 562 },
      { creatorContentType: "videoOnDemand", estimatedMinutesWatched: 309 },
    ])
    expect(camel.vodMinutes).toBe(309)
    expect(camel.vodHours).toBe(5.2)
    expect(camel.liveStreamHours).toBe(7.6)
    expect(camel.vodPlusLiveHours).toBe(12.8)
    expect(camel.shortsHours).toBe(9.4)
    expect(camel.totalMinutes).toBe(1329)
    expect(camel.totalHours).toBe(22.1)

    const snake = parseCreatorContentTypeWatchHours([
      { creatorContentType: "VIDEO_ON_DEMAND", estimatedMinutesWatched: 120 },
      { creatorContentType: "SHORTS", estimatedMinutesWatched: 60 },
    ])
    expect(snake.vodHours).toBe(2)
    expect(snake.shortsHours).toBe(1)
    expect(snake.totalHours).toBe(3)
  })

  test("evaluateKillGate classifies SCALE, ITERATE_HOOK, KILL, and PENDING_14D accurately", () => {
    const nowMs = Date.parse("2026-12-28T14:00:00Z")

    const pending = evaluateKillGate(
      {
        videoId: "0BoKkFsJeE0",
        title: "12 ราศี ตั้งปณิธานปีใหม่",
        publishedAt: "2026-12-28T12:00:00Z",
        isShort: true,
        views: 916,
        likes: 12,
      },
      nowMs
    )
    expect(pending.verdict).toBe("PENDING_14D")
    expect(pending.ageDays).toBeLessThan(14)

    const scale = evaluateKillGate(
      {
        videoId: "BGAXnFnTnLQ",
        title: "3 ราศีธาตุไฟ ปี 2570",
        publishedAt: "2026-12-08T05:00:17Z",
        isShort: true,
        views: 1340,
        likes: 40,
        subscribersGained: 11,
        avgWatchPercent: 67.6,
      },
      nowMs
    )
    expect(scale.verdict).toBe("SCALE")
    expect(scale.likeRatePct).toBeGreaterThanOrEqual(1.5)
    expect(scale.subsPer1k).toBeGreaterThanOrEqual(3.0)

    const iterateByRetention = evaluateKillGate(
      {
        videoId: "k4aYKSfLAzw",
        title: "ราศีสิงห์ (LEO)",
        publishedAt: "2026-12-13T13:00:16Z",
        isShort: true,
        views: 412,
        likes: 4,
        subscribersGained: 0,
        avgWatchPercent: 85.5,
      },
      nowMs
    )
    expect(iterateByRetention.verdict).toBe("ITERATE_HOOK")

    const kill = evaluateKillGate(
      {
        videoId: "oDgQ14UQRYc",
        title: "เงาอีสาน EP.01 (16:9)",
        publishedAt: "2026-12-06T11:00:00Z",
        isShort: true,
        views: 18,
        likes: 0,
        subscribersGained: 0,
        avgWatchPercent: 42,
      },
      nowMs
    )
    expect(kill.verdict).toBe("KILL")
    expect(kill.studioReminder).toContain("65%")
  })

  test("computeStudioFallbackEstimates and tokenHasAnalyticsScope handle fallback metrics cleanly", () => {
    const est = computeStudioFallbackEstimates([
      {
        videoId: "v1",
        isShort: true,
        dataApiViews: 1200,
        averageViewDurationSec: 60,
        averageViewPercentage: 70,
        subscribersGained: 10,
      },
      {
        videoId: "v2",
        isShort: false,
        dataApiViews: 150,
        averageViewDurationSec: 300,
        averageViewPercentage: 20,
        subscribersGained: 2,
      },
      {
        videoId: "v3",
        isShort: true,
        dataApiViews: 500,
        averageViewDurationSec: null,
        averageViewPercentage: null,
        subscribersGained: null,
      },
    ])
    expect(est.videosWithRetentionCount).toBe(2)
    expect(est.estimatedTotalWatchMinutes).toBe(1950)
    expect(est.estimatedTotalWatchHours).toBe(32.5)
    expect(est.estimatedLongFormWatchHours).toBe(12.5)
    expect(est.sumSubscribersGained).toBe(12)

    const partialPct = computeStudioFallbackEstimates([
      {
        videoId: "a",
        isShort: true,
        dataApiViews: 1000,
        averageViewDurationSec: 30,
        averageViewPercentage: 80,
        subscribersGained: 5,
      },
      {
        videoId: "b",
        isShort: true,
        dataApiViews: 1000,
        averageViewDurationSec: 30,
        averageViewPercentage: null,
        subscribersGained: 0,
      },
    ])
    expect(partialPct.weightedAverageViewDurationSec).toBe(30)
    expect(partialPct.weightedAverageViewPercentage).toBe(80)

    expect(
      tokenHasAnalyticsScope({
        scope: "https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/yt-analytics.readonly",
      })
    ).toBe(true)
    expect(tokenHasAnalyticsScope({ scope: "https://www.googleapis.com/auth/youtube.upload" })).toBe(false)
  })
})
