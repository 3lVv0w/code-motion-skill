import type {
  MonthlyBudgetLockReason,
  MonthlyUsageBucket,
  MonthlyUsageProjectItem,
  MonthlyUsageSummary,
  ProjectRecord,
  ServiceBudgetSettings,
} from "./types"

const MONTH_SHORT_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const

const DEFAULT_TOTAL_BUDGET_USD = 50
const DEFAULT_TIMELINE_MONTHS = 6
const MAX_TIMELINE_MONTHS = 24

function round4(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 10_000) / 10_000
}

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

/** Returns local calendar `YYYY-MM` key for a Date. */
export function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
}

export function parseMonthKey(monthKey: string): { year: number; monthIndex: number } | null {
  const m = monthKey.match(/^(\d{4})-(\d{2})$/)
  if (!m) return null
  const year = Number(m[1])
  const monthNum = Number(m[2])
  if (!Number.isInteger(year) || !Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
    return null
  }
  return { year, monthIndex: monthNum - 1 }
}

export function addMonthsToKey(monthKey: string, deltaMonths: number): string {
  const parsed = parseMonthKey(monthKey)
  if (!parsed) return monthKey
  const d = new Date(parsed.year, parsed.monthIndex + deltaMonths, 1, 12, 0, 0, 0)
  return getMonthKey(d)
}

export function formatMonthLabel(monthKey: string): { label: string; shortLabel: string } {
  const parsed = parseMonthKey(monthKey)
  if (!parsed) return { label: monthKey, shortLabel: monthKey }
  const mon = MONTH_SHORT_NAMES[parsed.monthIndex] ?? "Jan"
  const yy = String(parsed.year).slice(-2)
  return {
    label: `${mon} ${parsed.year}`,
    shortLabel: `${mon} '${yy}`,
  }
}

export function getMonthlyCycleBounds(now = new Date()): {
  currentMonthKey: string
  currentMonthLabel: string
  cycleStartIso: string
  nextResetAtIso: string
  nextResetDateLabel: string
  daysUntilReset: number
  hoursUntilReset: number
} {
  const currentMonthKey = getMonthKey(now)
  const currentMonthLabel = formatMonthLabel(currentMonthKey).label
  const cycleStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
  const nextReset = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0)
  const msRemaining = Math.max(0, nextReset.getTime() - now.getTime())
  const totalHours = Math.floor(msRemaining / 3_600_000)
  const daysUntilReset = Math.floor(totalHours / 24)
  const hoursUntilReset = totalHours % 24
  const nextResetMonthName = MONTH_SHORT_NAMES[nextReset.getMonth()] ?? "Jan"
  const nextResetDateLabel = `${nextResetMonthName} ${nextReset.getDate()}, ${nextReset.getFullYear()}`

  return {
    currentMonthKey,
    currentMonthLabel,
    cycleStartIso: cycleStart.toISOString(),
    nextResetAtIso: nextReset.toISOString(),
    nextResetDateLabel,
    daysUntilReset,
    hoursUntilReset,
  }
}

export function formatMonthlyResetCountdown(
  summary: Pick<MonthlyUsageSummary, "nextResetDateLabel" | "daysUntilReset" | "hoursUntilReset">
): string {
  if (summary.daysUntilReset > 0) {
    return `Resets ${summary.nextResetDateLabel} (${summary.daysUntilReset}d ${summary.hoursUntilReset}h left)`
  }
  if (summary.hoursUntilReset > 0) {
    return `Resets ${summary.nextResetDateLabel} (${summary.hoursUntilReset}h left)`
  }
  return `Resets ${summary.nextResetDateLabel} (<1h left)`
}

function resolveCapSettings(raw?: Partial<ServiceBudgetSettings> | null): {
  monthlyVideoCap: number | null
  enforceMonthlySpendCap: boolean
  monthlySpendCapUsd: number | null
} {
  let monthlyVideoCap: number | null = null
  if (
    raw?.monthlyVideoCap !== undefined &&
    raw?.monthlyVideoCap !== null &&
    String(raw.monthlyVideoCap).trim() !== ""
  ) {
    const n = Number(raw.monthlyVideoCap)
    if (Number.isFinite(n) && n >= 1) {
      monthlyVideoCap = Math.min(10_000, Math.round(n))
    }
  }

  const enforceMonthlySpendCap = Boolean(raw?.enforceMonthlySpendCap)
  const budgetPeriod = raw?.budgetPeriod === "total" ? "total" : "monthly"
  const rawTotal = raw?.totalBudgetUsd
  const totalBudgetUsd =
    rawTotal !== undefined && rawTotal !== null && Number.isFinite(Number(rawTotal))
      ? round4(Math.min(10_000_000, Math.max(0, Number(rawTotal))))
      : DEFAULT_TOTAL_BUDGET_USD

  const monthlySpendCapUsd =
    totalBudgetUsd > 0 && (budgetPeriod === "monthly" || enforceMonthlySpendCap)
      ? totalBudgetUsd
      : null

  return {
    monthlyVideoCap,
    enforceMonthlySpendCap,
    monthlySpendCapUsd,
  }
}

interface MonthAccumulator {
  projects: ProjectRecord[]
  totalSpendUsd: number
  apiSpendUsd: number
  voiceoverSpendUsd: number
  musicSpendUsd: number
  aiSpendUsd: number
  renderSpendUsd: number
  customSpendUsd: number
  totalTokens: number
}

function createEmptyMonthAccumulator(): MonthAccumulator {
  return {
    projects: [],
    totalSpendUsd: 0,
    apiSpendUsd: 0,
    voiceoverSpendUsd: 0,
    musicSpendUsd: 0,
    aiSpendUsd: 0,
    renderSpendUsd: 0,
    customSpendUsd: 0,
    totalTokens: 0,
  }
}

function getOrCreateMonthAccumulator(
  byMonth: Map<string, MonthAccumulator>,
  monthKey: string
): MonthAccumulator {
  let acc = byMonth.get(monthKey)
  if (!acc) {
    acc = createEmptyMonthAccumulator()
    byMonth.set(monthKey, acc)
  }
  return acc
}

function buildBucketForMonth(
  monthKey: string,
  acc: MonthAccumulator,
  currentMonthKey: string,
  monthlyVideoCap: number | null,
  monthlySpendCapUsd: number | null
): MonthlyUsageBucket {
  const { label, shortLabel } = formatMonthLabel(monthKey)
  let publishedCount = 0
  let scheduledCount = 0
  let inProgressCount = 0
  let draftCount = 0
  let totalViews = 0
  let totalFollowersGained = 0

  const items: MonthlyUsageProjectItem[] = acc.projects
    .map((p) => {
      if (p.status === "published") publishedCount += 1
      else if (p.status === "scheduled") scheduledCount += 1
      else if (p.status === "in-progress" || p.status === "ready-to-review") inProgressCount += 1
      else draftCount += 1

      totalViews += p.totals.views
      totalFollowersGained += p.totals.followersGained

      return {
        id: p.id,
        title: p.title,
        status: p.status,
        styleName: p.styleName,
        createdAt: p.createdAt || p.updatedAt,
        costUsd: round4(p.cost.totalUsd),
        apiCostUsd: round4(p.cost.apiOnlyUsd),
        totalTokens: Math.round(p.cost.totalTokens),
        views: Math.round(p.totals.views),
        followersGained: Math.round(p.totals.followersGained),
      }
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id))

  const videosCreated = items.length
  const roundedTotalSpend = round4(acc.totalSpendUsd)
  const avgCostPerVideoUsd = videosCreated > 0 ? round4(roundedTotalSpend / videosCreated) : 0
  const videoCapUsedPct =
    monthlyVideoCap !== null && monthlyVideoCap > 0
      ? Math.min(999, Math.round((videosCreated / monthlyVideoCap) * 1000) / 10)
      : null
  const spendCapUsedPct =
    monthlySpendCapUsd !== null && monthlySpendCapUsd > 0
      ? Math.min(999, Math.round((roundedTotalSpend / monthlySpendCapUsd) * 1000) / 10)
      : null

  return {
    monthKey,
    label,
    shortLabel,
    isCurrentMonth: monthKey === currentMonthKey,
    videosCreated,
    publishedCount,
    scheduledCount,
    inProgressCount,
    draftCount,
    totalSpendUsd: roundedTotalSpend,
    apiSpendUsd: round4(acc.apiSpendUsd),
    voiceoverSpendUsd: round4(acc.voiceoverSpendUsd),
    musicSpendUsd: round4(acc.musicSpendUsd),
    aiSpendUsd: round4(acc.aiSpendUsd),
    renderSpendUsd: round4(acc.renderSpendUsd),
    customSpendUsd: round4(acc.customSpendUsd),
    totalTokens: Math.round(acc.totalTokens),
    totalViews: Math.round(totalViews),
    totalFollowersGained: Math.round(totalFollowersGained),
    avgCostPerVideoUsd,
    videoCap: monthlyVideoCap,
    videoCapUsedPct,
    spendCapUsd: monthlySpendCapUsd,
    spendCapUsedPct,
    projects: items,
  }
}

/**
 * Aggregates per-month video creation, production spend, token consumption, and
 * cap enforcement state across user-created projects (`source !== "canonical"`).
 * Automatically resets at 00:00 local time on the 1st of each calendar month.
 */
export function buildMonthlyUsageSummary(
  projects: ProjectRecord[],
  rawBudgetSettings?: Partial<ServiceBudgetSettings> | null,
  now = new Date()
): MonthlyUsageSummary {
  const bounds = getMonthlyCycleBounds(now)
  const { monthlyVideoCap, enforceMonthlySpendCap, monthlySpendCapUsd } =
    resolveCapSettings(rawBudgetSettings)

  const userProjects = projects.filter((p) => p.source !== "canonical")
  const byMonth = new Map<string, MonthAccumulator>()
  let earliestKey: string | null = null
  const minMonthKey = (curr: string | null, key: string): string =>
    !curr || key < curr ? key : curr

  for (const p of userProjects) {
    const rawTs = p.createdAt || p.updatedAt
    const parsedTs = rawTs ? Date.parse(rawTs) : NaN
    const d = Number.isFinite(parsedTs) ? new Date(parsedTs) : now
    const projMonthKey = getMonthKey(d)
    const projInRange = projMonthKey <= bounds.currentMonthKey
    const hasTokenEvents = p.cost.tokenEvents.length > 0

    // Exclude future-dated outliers from historical timeline rollover unless same month
    if (projInRange) {
      const projAcc = getOrCreateMonthAccumulator(byMonth, projMonthKey)
      projAcc.projects.push(p)
      projAcc.voiceoverSpendUsd += p.cost.voiceoverUsd
      projAcc.musicSpendUsd += p.cost.musicUsd
      projAcc.renderSpendUsd += p.cost.renderUsd
      projAcc.customSpendUsd += p.cost.customUsd
      if (hasTokenEvents) {
        projAcc.totalSpendUsd += Math.max(0, p.cost.totalUsd - p.cost.aiUsd)
        projAcc.apiSpendUsd += Math.max(0, p.cost.apiOnlyUsd - p.cost.aiUsd)
      } else {
        projAcc.totalSpendUsd += p.cost.totalUsd
        projAcc.apiSpendUsd += p.cost.apiOnlyUsd
        projAcc.aiSpendUsd += p.cost.aiUsd
        projAcc.totalTokens += p.cost.totalTokens
      }
      earliestKey = minMonthKey(earliestKey, projMonthKey)
    }

    if (hasTokenEvents) {
      for (const ev of p.cost.tokenEvents) {
        const evTs = ev.at ? Date.parse(ev.at) : NaN
        const evMonthKey = Number.isFinite(evTs) ? getMonthKey(new Date(evTs)) : projMonthKey
        if (evMonthKey > bounds.currentMonthKey) continue
        if (!Number.isFinite(evTs) && !projInRange) continue
        const evAcc = getOrCreateMonthAccumulator(byMonth, evMonthKey)
        const evCost = ev.costUsd ?? 0
        const evTokens = ev.inputTokens + ev.outputTokens + ev.cachedInputTokens
        evAcc.totalSpendUsd += evCost
        evAcc.apiSpendUsd += evCost
        evAcc.aiSpendUsd += evCost
        evAcc.totalTokens += evTokens
        earliestKey = minMonthKey(earliestKey, evMonthKey)
      }
    }
  }

  const defaultStart = addMonthsToKey(bounds.currentMonthKey, -(DEFAULT_TIMELINE_MONTHS - 1))
  const minAllowedStart = addMonthsToKey(bounds.currentMonthKey, -(MAX_TIMELINE_MONTHS - 1))
  let startKey = defaultStart
  if (earliestKey && earliestKey < defaultStart) {
    startKey = earliestKey < minAllowedStart ? minAllowedStart : earliestKey
  }

  const monthKeys: string[] = []
  let cursor = startKey
  for (let i = 0; i < MAX_TIMELINE_MONTHS; i++) {
    monthKeys.push(cursor)
    if (cursor >= bounds.currentMonthKey) break
    cursor = addMonthsToKey(cursor, 1)
  }

  const months = monthKeys.map((key) =>
    buildBucketForMonth(
      key,
      byMonth.get(key) ?? createEmptyMonthAccumulator(),
      bounds.currentMonthKey,
      monthlyVideoCap,
      monthlySpendCapUsd
    )
  )

  const currentMonth =
    months.find((m) => m.isCurrentMonth) ??
    buildBucketForMonth(
      bounds.currentMonthKey,
      byMonth.get(bounds.currentMonthKey) ?? createEmptyMonthAccumulator(),
      bounds.currentMonthKey,
      monthlyVideoCap,
      monthlySpendCapUsd
    )

  const videosUsedThisMonth = currentMonth.videosCreated
  const videosRemainingThisMonth =
    monthlyVideoCap !== null ? Math.max(0, monthlyVideoCap - videosUsedThisMonth) : null
  const spendUsedThisMonthUsd = currentMonth.totalSpendUsd
  const spendRemainingThisMonthUsd =
    monthlySpendCapUsd !== null ? round4(monthlySpendCapUsd - spendUsedThisMonthUsd) : null

  const lockReasons: MonthlyBudgetLockReason[] = []
  if (monthlyVideoCap !== null && videosUsedThisMonth >= monthlyVideoCap) {
    lockReasons.push("video-cap")
  }
  if (
    enforceMonthlySpendCap &&
    monthlySpendCapUsd !== null &&
    spendUsedThisMonthUsd >= monthlySpendCapUsd
  ) {
    lockReasons.push("spend-cap")
  }

  const creationLocked = lockReasons.length > 0
  let lockMessage: string | null = null
  if (lockReasons.includes("video-cap") && lockReasons.includes("spend-cap")) {
    lockMessage = `Monthly video cap (${videosUsedThisMonth}/${monthlyVideoCap}) and spend cap ($${spendUsedThisMonthUsd.toFixed(2)}/$${monthlySpendCapUsd!.toFixed(2)}) reached for ${bounds.currentMonthLabel}. New video creation is disabled until monthly reset on ${bounds.nextResetDateLabel}.`
  } else if (lockReasons.includes("video-cap")) {
    lockMessage = `Monthly video budget cap reached (${videosUsedThisMonth}/${monthlyVideoCap} videos in ${bounds.currentMonthLabel}). New video creation is disabled until monthly reset on ${bounds.nextResetDateLabel}.`
  } else if (lockReasons.includes("spend-cap")) {
    lockMessage = `Monthly production spend cap reached ($${spendUsedThisMonthUsd.toFixed(2)} / $${monthlySpendCapUsd!.toFixed(2)} in ${bounds.currentMonthLabel}). New video creation is disabled until monthly reset on ${bounds.nextResetDateLabel}.`
  }

  const activeMonths = months.filter((m) => m.videosCreated > 0 || m.totalSpendUsd > 0)
  const totalMonthsTracked = activeMonths.length
  const totalVideos = activeMonths.reduce((s, m) => s + m.videosCreated, 0)
  const totalSpendUsd = round4(activeMonths.reduce((s, m) => s + m.totalSpendUsd, 0))
  const totalTokens = months.reduce((s, m) => s + m.totalTokens, 0)
  const avgVideosPerMonth =
    totalMonthsTracked > 0 ? Math.round((totalVideos / totalMonthsTracked) * 10) / 10 : 0
  const avgSpendPerMonthUsd =
    totalMonthsTracked > 0 ? round4(totalSpendUsd / totalMonthsTracked) : 0

  let peakMonthKey: string | null = null
  let peakMonthVideos = 0
  for (const m of activeMonths) {
    if (m.videosCreated >= peakMonthVideos && m.videosCreated > 0) {
      peakMonthVideos = m.videosCreated
      peakMonthKey = m.monthKey
    }
  }

  return {
    currentMonthKey: bounds.currentMonthKey,
    currentMonthLabel: bounds.currentMonthLabel,
    cycleStartIso: bounds.cycleStartIso,
    nextResetAtIso: bounds.nextResetAtIso,
    nextResetDateLabel: bounds.nextResetDateLabel,
    daysUntilReset: bounds.daysUntilReset,
    hoursUntilReset: bounds.hoursUntilReset,
    monthlyVideoCap,
    enforceMonthlySpendCap,
    monthlySpendCapUsd,
    videosUsedThisMonth,
    videosRemainingThisMonth,
    videoCapUsedPct: currentMonth.videoCapUsedPct,
    spendUsedThisMonthUsd,
    spendRemainingThisMonthUsd,
    spendCapUsedPct: currentMonth.spendCapUsedPct,
    creationLocked,
    lockReasons,
    lockMessage,
    currentMonth,
    months,
    totals: {
      totalMonthsTracked,
      totalVideos,
      totalSpendUsd,
      totalTokens,
      avgVideosPerMonth,
      avgSpendPerMonthUsd,
      peakMonthKey,
      peakMonthVideos,
    },
  }
}

export function checkMonthlyVideoCreationAllowed(
  projects: ProjectRecord[],
  rawBudgetSettings?: Partial<ServiceBudgetSettings> | null,
  now = new Date()
): { allowed: boolean; message: string | null; summary: MonthlyUsageSummary } {
  const summary = buildMonthlyUsageSummary(projects, rawBudgetSettings, now)
  return {
    allowed: !summary.creationLocked,
    message: summary.lockMessage,
    summary,
  }
}

export function formatMonthlyUsageCsv(summary: MonthlyUsageSummary): string {
  const header = [
    "monthKey",
    "label",
    "videosCreated",
    "videoCap",
    "videoCapUsedPct",
    "published",
    "scheduled",
    "inProgress",
    "draft",
    "totalSpendUsd",
    "apiSpendUsd",
    "avgCostPerVideoUsd",
    "totalTokens",
    "totalViews",
    "totalFollowersGained",
  ].join(",")

  const rows = [...summary.months]
    .reverse()
    .map((m) =>
      [
        m.monthKey,
        `"${m.label.replace(/"/g, '""')}"`,
        m.videosCreated,
        m.videoCap ?? "",
        m.videoCapUsedPct ?? "",
        m.publishedCount,
        m.scheduledCount,
        m.inProgressCount,
        m.draftCount,
        m.totalSpendUsd.toFixed(4),
        m.apiSpendUsd.toFixed(4),
        m.avgCostPerVideoUsd.toFixed(4),
        m.totalTokens,
        m.totalViews,
        m.totalFollowersGained,
      ].join(",")
    )

  return [header, ...rows].join("\n")
}
