import React, { useEffect, useMemo, useState } from "react"
import {
  formatMonthlyResetCountdown,
  formatMonthlyUsageCsv,
} from "../../lib/monthly-usage"
import type {
  CostRates,
  MonthlyUsageBucket,
  MonthlyUsageSummary,
  ServiceBudgetSettings,
  ServiceBudgetSummary,
} from "../../lib/types"
import { formatCost, formatNumber, formatTokens } from "../api"

interface Props {
  monthlyUsage: MonthlyUsageSummary
  serviceBudget: ServiceBudgetSummary
  costRates: CostRates
  onUpdateBudget: (patch: Partial<ServiceBudgetSettings> & { reset?: boolean }) => Promise<void>
  onSelectProject: (id: string) => void
  onJumpToBudget: () => void
}

const CAP_PRESETS: Array<{ label: string; value: number | null }> = [
  { label: "5 / mo", value: 5 },
  { label: "10 / mo", value: 10 },
  { label: "20 / mo", value: 20 },
  { label: "30 / mo", value: 30 },
  { label: "Unlimited", value: null },
]

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function getStagePillClass(status: string): string {
  switch (status) {
    case "published":
      return "lime"
    case "scheduled":
      return "violet"
    case "ready-to-review":
      return "amber"
    case "in-progress":
      return "wave-d"
    default:
      return ""
  }
}

export function MonthlyUsageView({
  monthlyUsage,
  serviceBudget,
  costRates,
  onUpdateBudget,
  onSelectProject,
  onJumpToBudget,
}: Props) {
  const [selectedMonthKey, setSelectedMonthKey] = useState(monthlyUsage.currentMonthKey)
  const [editingCap, setEditingCap] = useState(false)
  const [videoCapInput, setVideoCapInput] = useState(
    monthlyUsage.monthlyVideoCap !== null ? String(monthlyUsage.monthlyVideoCap) : ""
  )
  const [spendCapInput, setSpendCapInput] = useState(
    String(serviceBudget.config.totalBudgetUsd)
  )
  const [enforceSpendCap, setEnforceSpendCap] = useState(monthlyUsage.enforceMonthlySpendCap)
  const [alertPctInput, setAlertPctInput] = useState(
    String(serviceBudget.config.alertThresholdPct)
  )
  const [savingCap, setSavingCap] = useState(false)

  useEffect(() => {
    if (!monthlyUsage.months.some((m) => m.monthKey === selectedMonthKey)) {
      setSelectedMonthKey(monthlyUsage.currentMonthKey)
    }
  }, [monthlyUsage.currentMonthKey, monthlyUsage.months, selectedMonthKey])

  const openCapEditor = () => {
    setVideoCapInput(
      monthlyUsage.monthlyVideoCap !== null ? String(monthlyUsage.monthlyVideoCap) : ""
    )
    setSpendCapInput(String(serviceBudget.config.totalBudgetUsd))
    setEnforceSpendCap(monthlyUsage.enforceMonthlySpendCap)
    setAlertPctInput(String(serviceBudget.config.alertThresholdPct))
    setEditingCap((v) => !v)
  }

  const handleApplyPreset = async (capValue: number | null) => {
    setSavingCap(true)
    try {
      await onUpdateBudget({ monthlyVideoCap: capValue })
      setVideoCapInput(capValue !== null ? String(capValue) : "")
    } finally {
      setSavingCap(false)
    }
  }

  const handleSaveCap = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingCap(true)
    try {
      const trimmedCap = videoCapInput.trim()
      const parsedCap = trimmedCap === "" ? 0 : Number(trimmedCap)
      const nextVideoCap =
        Number.isFinite(parsedCap) && parsedCap >= 1
          ? Math.min(10_000, Math.round(parsedCap))
          : null

      const parsedSpend = Math.max(0, Number(spendCapInput) || 0)
      const parsedAlert = Math.min(100, Math.max(10, Number(alertPctInput) || 80))

      await onUpdateBudget({
        monthlyVideoCap: nextVideoCap,
        totalBudgetUsd: parsedSpend,
        enforceMonthlySpendCap: enforceSpendCap,
        alertThresholdPct: parsedAlert,
      })
      setEditingCap(false)
    } finally {
      setSavingCap(false)
    }
  }

  const selectedBucket: MonthlyUsageBucket = useMemo(
    () =>
      monthlyUsage.months.find((m) => m.monthKey === selectedMonthKey) ??
      monthlyUsage.currentMonth,
    [monthlyUsage.currentMonth, monthlyUsage.months, selectedMonthKey]
  )

  const reversedMonths = useMemo(
    () => [...monthlyUsage.months].reverse(),
    [monthlyUsage.months]
  )

  const maxVideosInChart = useMemo(
    () =>
      Math.max(
        1,
        monthlyUsage.monthlyVideoCap ?? 0,
        ...monthlyUsage.months.map((m) => m.videosCreated)
      ),
    [monthlyUsage.monthlyVideoCap, monthlyUsage.months]
  )

  const maxSpendInChart = useMemo(
    () =>
      Math.max(
        0.01,
        monthlyUsage.monthlySpendCapUsd ?? 0,
        ...monthlyUsage.months.map((m) => m.totalSpendUsd)
      ),
    [monthlyUsage.monthlySpendCapUsd, monthlyUsage.months]
  )

  const alertThresholdPct = serviceBudget.config.alertThresholdPct
  const videoBarPct =
    monthlyUsage.videoCapUsedPct !== null
      ? Math.min(100, Math.max(0, monthlyUsage.videoCapUsedPct))
      : 0
  const videoBarColor = monthlyUsage.lockReasons.includes("video-cap")
    ? "var(--accent-signal)"
    : (monthlyUsage.videoCapUsedPct ?? 0) >= alertThresholdPct
      ? "var(--accent-amber)"
      : "var(--accent-lime)"

  const spendBarPct =
    monthlyUsage.spendCapUsedPct !== null
      ? Math.min(100, Math.max(0, monthlyUsage.spendCapUsedPct))
      : 0
  const spendBarColor = monthlyUsage.lockReasons.includes("spend-cap")
    ? "var(--accent-signal)"
    : (monthlyUsage.spendCapUsedPct ?? 0) >= alertThresholdPct
      ? "var(--accent-amber)"
      : "var(--accent-cyan)"

  const resetLabel = formatMonthlyResetCountdown(monthlyUsage)
  const peakMonthLabel = monthlyUsage.totals.peakMonthKey
    ? monthlyUsage.months.find((m) => m.monthKey === monthlyUsage.totals.peakMonthKey)?.label ??
      monthlyUsage.totals.peakMonthKey
    : null

  return (
    <div className="page-container">
      {/* Header Row */}
      <div className="calendar-header-row">
        <div>
          <div style={{ fontSize: 10, letterSpacing: "0.14em", color: "var(--accent-cyan)" }}>
            06 / MONTHLY USAGE ANALYTICS &amp; VIDEO BUDGET CAP
          </div>
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 28,
              letterSpacing: "0.04em",
              margin: "2px 0 0",
            }}
          >
            MONTHLY VIDEO USAGE &amp; QUOTA ANALYTICS
          </h1>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCapEditor}>
            {editingCap ? "Hide Cap Settings" : "Edit Monthly Cap"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onJumpToBudget}>
            Budget &amp; Credits →
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              downloadCsv(
                `monthly-video-usage-${monthlyUsage.currentMonthKey}.csv`,
                formatMonthlyUsageCsv(monthlyUsage)
              )
            }
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Current Month Quota & Cap Status Card */}
      <div
        className="section-card"
        style={{
          borderColor: monthlyUsage.creationLocked
            ? "rgba(255,77,46,0.6)"
            : (monthlyUsage.videoCapUsedPct ?? 0) >= alertThresholdPct
              ? "rgba(255,176,32,0.5)"
              : "rgba(56,189,248,0.35)",
        }}
      >
        <div className="section-heading">
          <span>
            {monthlyUsage.currentMonthLabel} Video Quota &amp; Budget Status
          </span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <span className="pill wave-d">{resetLabel}</span>
            {monthlyUsage.creationLocked ? (
              <span className="pill signal">CAP REACHED · CREATION DISABLED</span>
            ) : monthlyUsage.monthlyVideoCap !== null ? (
              <span
                className={`pill ${
                  (monthlyUsage.videoCapUsedPct ?? 0) >= alertThresholdPct ? "amber" : "lime"
                }`}
              >
                ACTIVE · {monthlyUsage.videosRemainingThisMonth} LEFT
              </span>
            ) : (
              <span className="pill">UNLIMITED VIDEOS</span>
            )}
          </div>
        </div>

        {monthlyUsage.creationLocked && monthlyUsage.lockMessage && (
          <div className="monthly-lock-card">
            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <strong style={{ color: "var(--accent-signal)", letterSpacing: "0.04em" }}>
                NEW VIDEO CREATION LOCKED UNTIL {monthlyUsage.nextResetDateLabel.toUpperCase()}
              </strong>
              <span style={{ color: "var(--ink-secondary)" }}>{monthlyUsage.lockMessage}</span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={openCapEditor}>
              Adjust Monthly Cap
            </button>
          </div>
        )}

        <div className="budget-kpi-grid">
          <button
            type="button"
            className="budget-kpi-box monthly-kpi-btn"
            onClick={openCapEditor}
          >
            <span className="budget-kpi-label">Videos Created ({monthlyUsage.currentMonthLabel})</span>
            <span
              className={`budget-kpi-val ${
                monthlyUsage.lockReasons.includes("video-cap")
                  ? "signal"
                  : (monthlyUsage.videoCapUsedPct ?? 0) >= alertThresholdPct
                    ? "amber"
                    : "lime"
              }`}
            >
              {monthlyUsage.videosUsedThisMonth}
              {monthlyUsage.monthlyVideoCap !== null ? ` / ${monthlyUsage.monthlyVideoCap}` : ""}
            </span>
            <span className="budget-kpi-sub">
              {monthlyUsage.monthlyVideoCap !== null
                ? monthlyUsage.videosRemainingThisMonth === 0
                  ? `Limit reached · resets ${monthlyUsage.nextResetDateLabel}`
                  : `${monthlyUsage.videosRemainingThisMonth} slot${monthlyUsage.videosRemainingThisMonth === 1 ? "" : "s"} remaining this month`
                : "No monthly video cap set (click to set limit)"}
            </span>
          </button>

          <button
            type="button"
            className="budget-kpi-box monthly-kpi-btn"
            onClick={openCapEditor}
          >
            <span className="budget-kpi-label">Monthly Production Spend</span>
            <span
              className={`budget-kpi-val ${
                monthlyUsage.lockReasons.includes("spend-cap") ? "signal" : "amber"
              }`}
            >
              {formatCost(monthlyUsage.spendUsedThisMonthUsd, costRates)}
            </span>
            <span className="budget-kpi-sub">
              {monthlyUsage.monthlySpendCapUsd !== null
                ? `of ${formatCost(monthlyUsage.monthlySpendCapUsd, costRates)} (${monthlyUsage.enforceMonthlySpendCap ? "enforced cap" : "advisory"})`
                : `API spend ${formatCost(monthlyUsage.currentMonth.apiSpendUsd, costRates)}`}
            </span>
          </button>

          <div className="budget-kpi-box">
            <span className="budget-kpi-label">Monthly AI Tokens</span>
            <span className="budget-kpi-val cyan">
              {formatTokens(monthlyUsage.currentMonth.totalTokens)}
            </span>
            <span className="budget-kpi-sub">
              {formatNumber(monthlyUsage.currentMonth.totalViews)} views · +
              {formatNumber(monthlyUsage.currentMonth.totalFollowersGained)} followers
            </span>
          </div>

          <div className="budget-kpi-box">
            <span className="budget-kpi-label">Historical Avg &amp; Peak</span>
            <span className="budget-kpi-val">
              {monthlyUsage.totals.avgVideosPerMonth} / mo
            </span>
            <span className="budget-kpi-sub">
              {peakMonthLabel
                ? `Peak: ${peakMonthLabel} (${monthlyUsage.totals.peakMonthVideos} vids) · Avg ${formatCost(monthlyUsage.totals.avgSpendPerMonthUsd, costRates)}`
                : `${monthlyUsage.totals.totalVideos} total user videos`}
            </span>
          </div>
        </div>

        {/* Dual Progress Bars: Video Cap & Monthly Spend Cap */}
        <div className="budget-burn-wrap" style={{ gap: 10 }}>
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 11,
                marginBottom: 4,
              }}
            >
              <span>
                <strong>Monthly Video Cap</strong>{" "}
                <span className="pill" style={{ marginLeft: 4 }}>
                  {monthlyUsage.monthlyVideoCap !== null ? "ENFORCED" : "UNLIMITED"}
                </span>
              </span>
              <span style={{ fontVariantNumeric: "tabular-nums" }}>
                {monthlyUsage.monthlyVideoCap !== null
                  ? `${monthlyUsage.videosUsedThisMonth} / ${monthlyUsage.monthlyVideoCap} videos (${monthlyUsage.videoCapUsedPct ?? 0}%)`
                  : `${monthlyUsage.videosUsedThisMonth} videos created (no cap)`}
              </span>
            </div>
            <div className="budget-burn-track">
              <div
                className="budget-burn-fill"
                style={{
                  width: `${monthlyUsage.monthlyVideoCap !== null ? videoBarPct : 0}%`,
                  background: videoBarColor,
                }}
              />
              {monthlyUsage.monthlyVideoCap !== null && (
                <div
                  className="budget-threshold-mark"
                  style={{ left: `${alertThresholdPct}%` }}
                  title={`Alert threshold: ${alertThresholdPct}%`}
                />
              )}
            </div>
          </div>

          {monthlyUsage.monthlySpendCapUsd !== null && (
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 11,
                  marginBottom: 4,
                }}
              >
                <span>
                  <strong>Monthly Spend Cap</strong>{" "}
                  <span
                    className={`pill ${monthlyUsage.enforceMonthlySpendCap ? "signal" : ""}`}
                    style={{ marginLeft: 4 }}
                  >
                    {monthlyUsage.enforceMonthlySpendCap ? "ENFORCED" : "ADVISORY"}
                  </span>
                </span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>
                  {formatCost(monthlyUsage.spendUsedThisMonthUsd, costRates)} /{" "}
                  {formatCost(monthlyUsage.monthlySpendCapUsd, costRates)} (
                  {monthlyUsage.spendCapUsedPct ?? 0}%)
                </span>
              </div>
              <div className="budget-burn-track">
                <div
                  className="budget-burn-fill"
                  style={{
                    width: `${spendBarPct}%`,
                    background: spendBarColor,
                  }}
                />
                <div
                  className="budget-threshold-mark"
                  style={{ left: `${alertThresholdPct}%` }}
                  title={`Alert threshold: ${alertThresholdPct}%`}
                />
              </div>
            </div>
          )}

          {/* Quick Video Cap Presets */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <div className="monthly-preset-row">
              <span style={{ fontSize: 10, color: "var(--ink-muted)", letterSpacing: "0.08em" }}>
                QUICK MONTHLY CAP:
              </span>
              {CAP_PRESETS.map((preset) => {
                const active = monthlyUsage.monthlyVideoCap === preset.value
                return (
                  <button
                    key={preset.label}
                    type="button"
                    className={`btn btn-sm ${active ? "btn-lime" : "btn-ghost"}`}
                    disabled={savingCap}
                    onClick={() => void handleApplyPreset(preset.value)}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
            <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>
              Canonical repo examples are excluded from monthly quota
            </span>
          </div>
        </div>

        {/* Collapsible Monthly Cap Configuration Form */}
        {editingCap && (
          <form className="master-budget-form" onSubmit={handleSaveCap}>
            <div className="form-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
              <div className="field">
                <label>Monthly Video Cap (videos/mo)</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  max="10000"
                  step="1"
                  placeholder="Unlimited (blank or 0)"
                  value={videoCapInput}
                  onChange={(e) => setVideoCapInput(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Monthly Spend Cap (USD)</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="1"
                  value={spendCapInput}
                  onChange={(e) => setSpendCapInput(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Warning Alert Threshold (%)</label>
                <input
                  className="input"
                  type="number"
                  min="10"
                  max="100"
                  value={alertPctInput}
                  onChange={(e) => setAlertPctInput(e.target.value)}
                />
              </div>
              <div className="field" style={{ justifyContent: "flex-end" }}>
                <label className="settings-checkbox-row" style={{ fontSize: 11, marginTop: 18 }}>
                  <input
                    type="checkbox"
                    checked={enforceSpendCap}
                    onChange={(e) => setEnforceSpendCap(e.target.checked)}
                  />
                  <span>Lock new videos if USD spend cap reached</span>
                </label>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingCap(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-lime btn-sm" disabled={savingCap}>
                {savingCap ? "Saving..." : "Save Monthly Cap Settings"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Interactive Monthly Charts */}
      <div className="grid-asymmetric">
        {/* Chart 1: Videos Created per Month vs Cap */}
        <div className="section-card">
          <div className="section-heading">
            <span>Videos Created per Month</span>
            <span className="pill">
              {monthlyUsage.monthlyVideoCap !== null
                ? `Cap: ${monthlyUsage.monthlyVideoCap}/mo`
                : `${monthlyUsage.totals.totalVideos} total`}
            </span>
          </div>
          <div className="monthly-bar-chart-scroll">
            <div className="monthly-bar-chart" role="group" aria-label="Monthly video creation chart">
              {monthlyUsage.monthlyVideoCap !== null && (
                <div
                  className="monthly-cap-line"
                  style={{
                    bottom: `${30 + Math.round((monthlyUsage.monthlyVideoCap / maxVideosInChart) * 120)}px`,
                  }}
                >
                  <span className="monthly-cap-line-label">
                    CAP {monthlyUsage.monthlyVideoCap}
                  </span>
                </div>
              )}

              {monthlyUsage.months.map((m) => {
                const heightPct =
                  m.videosCreated > 0
                    ? Math.max(4, Math.round((m.videosCreated / maxVideosInChart) * 100))
                    : 0
                const isOverCap =
                  m.videoCap !== null && m.videosCreated >= m.videoCap
                const isNearCap =
                  !isOverCap &&
                  m.videoCapUsedPct !== null &&
                  m.videoCapUsedPct >= alertThresholdPct
                const fillColor = isOverCap
                  ? "var(--accent-signal)"
                  : isNearCap
                    ? "var(--accent-amber)"
                    : m.isCurrentMonth
                      ? "var(--accent-lime)"
                      : "var(--accent-cyan)"

                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    className={`monthly-bar-col ${m.isCurrentMonth ? "current" : ""} ${
                      selectedBucket.monthKey === m.monthKey ? "selected" : ""
                    }`}
                    onClick={() => setSelectedMonthKey(m.monthKey)}
                    title={`${m.label}: ${m.videosCreated} video${m.videosCreated === 1 ? "" : "s"} · ${formatCost(m.totalSpendUsd, costRates)}`}
                  >
                    <span className="monthly-bar-val">{m.videosCreated}</span>
                    <span className="monthly-bar-track">
                      <span
                        className="monthly-bar-fill"
                        style={{
                          height: `${heightPct}%`,
                          background: fillColor,
                        }}
                      />
                    </span>
                    <span className="monthly-bar-lbl">{m.shortLabel}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <div style={{ fontSize: 10, color: "var(--ink-muted)" }}>
            Click any month bar to inspect videos created and cost breakdown for that cycle.
          </div>
        </div>

        {/* Chart 2: Monthly Production Spend Breakdown */}
        <div className="section-card">
          <div className="section-heading">
            <span>Monthly Production Spend</span>
            <span className="pill amber">
              Total {formatCost(monthlyUsage.totals.totalSpendUsd, costRates)}
            </span>
          </div>
          <div className="monthly-bar-chart-scroll">
            <div className="monthly-bar-chart" role="group" aria-label="Monthly production spend chart">
              {monthlyUsage.monthlySpendCapUsd !== null &&
                monthlyUsage.monthlySpendCapUsd <= maxSpendInChart && (
                  <div
                    className="monthly-cap-line"
                    style={{
                      bottom: `${30 + Math.round((monthlyUsage.monthlySpendCapUsd / maxSpendInChart) * 120)}px`,
                    }}
                  >
                    <span className="monthly-cap-line-label">
                      CAP {formatCost(monthlyUsage.monthlySpendCapUsd, costRates, { compact: true })}
                    </span>
                  </div>
                )}

              {monthlyUsage.months.map((m) => {
                const totalH =
                  m.totalSpendUsd > 0
                    ? Math.max(4, (m.totalSpendUsd / maxSpendInChart) * 100)
                    : 0
                const denom = Math.max(0.0001, m.totalSpendUsd)
                const segs = [
                  { key: "voice", val: m.voiceoverSpendUsd, color: "var(--accent-signal)" },
                  { key: "music", val: m.musicSpendUsd, color: "var(--accent-cyan)" },
                  { key: "ai", val: m.aiSpendUsd, color: "var(--accent-amber)" },
                  { key: "render", val: m.renderSpendUsd, color: "var(--ink-secondary)" },
                  { key: "custom", val: m.customSpendUsd, color: "var(--accent-lime)" },
                ]

                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    className={`monthly-bar-col ${m.isCurrentMonth ? "current" : ""} ${
                      selectedBucket.monthKey === m.monthKey ? "selected" : ""
                    }`}
                    onClick={() => setSelectedMonthKey(m.monthKey)}
                    title={`${m.label}: ${formatCost(m.totalSpendUsd, costRates)} (${m.videosCreated} videos)`}
                  >
                    <span className="monthly-bar-val">
                      {m.totalSpendUsd > 0
                        ? formatCost(m.totalSpendUsd, costRates, { compact: true })
                        : "—"}
                    </span>
                    <span className="monthly-bar-track">
                      {totalH > 0 &&
                        segs
                          .filter((s) => s.val > 0)
                          .map((s) => (
                            <span
                              key={s.key}
                              className="monthly-bar-seg"
                              style={{
                                height: `${(s.val / denom) * totalH}%`,
                                background: s.color,
                              }}
                            />
                          ))}
                    </span>
                    <span className="monthly-bar-lbl">{m.shortLabel}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 10, color: "var(--ink-muted)" }}>
            <span>
              <strong style={{ color: "var(--accent-signal)" }}>■</strong> Voice
            </span>
            <span>
              <strong style={{ color: "var(--accent-cyan)" }}>■</strong> Music
            </span>
            <span>
              <strong style={{ color: "var(--accent-amber)" }}>■</strong> AI
            </span>
            <span>
              <strong style={{ color: "var(--ink-secondary)" }}>■</strong> Render
            </span>
            <span>
              <strong style={{ color: "var(--accent-lime)" }}>■</strong> Custom
            </span>
          </div>
        </div>
      </div>

      {/* Selected Month Drill-Down */}
      <div className="section-card">
        <div className="section-heading">
          <span>
            {selectedBucket.label} Breakdown ({selectedBucket.videosCreated} video
            {selectedBucket.videosCreated === 1 ? "" : "s"})
          </span>
          <div className="monthly-month-pills">
            {reversedMonths.map((m) => (
              <button
                key={m.monthKey}
                type="button"
                className={`btn btn-sm ${
                  selectedBucket.monthKey === m.monthKey ? "btn-primary" : "btn-ghost"
                }`}
                onClick={() => setSelectedMonthKey(m.monthKey)}
              >
                {m.shortLabel} ({m.videosCreated})
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
            gap: 10,
          }}
        >
          <div className="proof-metric-item">
            <span>Videos Created</span>
            <span style={{ fontSize: 17 }}>{selectedBucket.videosCreated}</span>
          </div>
          <div className="proof-metric-item">
            <span>Published / Scheduled</span>
            <span style={{ fontSize: 17 }}>
              {selectedBucket.publishedCount} / {selectedBucket.scheduledCount}
            </span>
          </div>
          <div className="proof-metric-item">
            <span>Total Spend</span>
            <span style={{ fontSize: 17, color: "var(--accent-amber)" }}>
              {formatCost(selectedBucket.totalSpendUsd, costRates)}
            </span>
          </div>
          <div className="proof-metric-item">
            <span>API Spend</span>
            <span style={{ fontSize: 17, color: "var(--accent-lime)" }}>
              {formatCost(selectedBucket.apiSpendUsd, costRates)}
            </span>
          </div>
          <div className="proof-metric-item">
            <span>Tokens</span>
            <span style={{ fontSize: 17, color: "var(--accent-cyan)" }}>
              {formatTokens(selectedBucket.totalTokens)}
            </span>
          </div>
          <div className="proof-metric-item">
            <span>Views / Followers</span>
            <span style={{ fontSize: 17 }}>
              {formatNumber(selectedBucket.totalViews)} / +
              {formatNumber(selectedBucket.totalFollowersGained)}
            </span>
          </div>
        </div>

        {selectedBucket.projects.length === 0 ? (
          <div style={{ padding: "18px 0", textAlign: "center", color: "var(--ink-muted)", fontSize: 12 }}>
            No user videos were created in {selectedBucket.label}.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Video / Project</th>
                  <th>Stage</th>
                  <th>Style</th>
                  <th>Created</th>
                  <th className="num">Tokens</th>
                  <th className="num">Cost</th>
                  <th className="num">Views</th>
                  <th className="num">Followers +</th>
                </tr>
              </thead>
              <tbody>
                {selectedBucket.projects.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <button
                        type="button"
                        className="monthly-proj-btn"
                        onClick={() => onSelectProject(p.id)}
                      >
                        {p.title}
                      </button>
                      <div style={{ fontSize: 10, color: "var(--ink-muted)" }}>{p.id}</div>
                    </td>
                    <td>
                      <span className={`pill ${getStagePillClass(p.status)}`}>{p.status}</span>
                    </td>
                    <td>{p.styleName}</td>
                    <td style={{ fontSize: 11, color: "var(--ink-secondary)" }}>
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                    <td className="num">{p.totalTokens > 0 ? formatTokens(p.totalTokens) : "—"}</td>
                    <td className="num">
                      {formatCost(p.costUsd, costRates, { zeroLabel: "FREE", compact: true })}
                    </td>
                    <td className="num">{formatNumber(p.views)}</td>
                    <td className="num" style={{ color: p.followersGained > 0 ? "var(--accent-lime)" : "var(--ink-muted)" }}>
                      {p.followersGained > 0 ? `+${formatNumber(p.followersGained)}` : "0"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* All Months Historical Ledger */}
      <div className="section-card">
        <div className="section-heading">
          <span>Monthly Usage History ({reversedMonths.length} months)</span>
          <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>
            Click any month row to inspect videos created in that month
          </span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Month</th>
                <th className="num">Videos</th>
                <th className="num">Cap Usage</th>
                <th className="num">Published</th>
                <th className="num">Total Spend</th>
                <th className="num">API Spend</th>
                <th className="num">Avg / Video</th>
                <th className="num">Tokens</th>
                <th className="num">Views</th>
                <th className="num">Followers +</th>
              </tr>
            </thead>
            <tbody>
              {reversedMonths.map((m) => {
                const isSelected = selectedBucket.monthKey === m.monthKey
                return (
                  <tr
                    key={m.monthKey}
                    style={{
                      cursor: "pointer",
                      background: isSelected ? "rgba(184, 255, 59, 0.06)" : undefined,
                    }}
                    onClick={() => setSelectedMonthKey(m.monthKey)}
                  >
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <strong>{m.label}</strong>
                        {m.isCurrentMonth && <span className="pill lime">CURRENT</span>}
                      </div>
                    </td>
                    <td className="num">
                      <strong>{m.videosCreated}</strong>
                      {m.videoCap !== null ? ` / ${m.videoCap}` : ""}
                    </td>
                    <td className="num">
                      {m.videoCapUsedPct !== null ? (
                        <span
                          className={`pill ${
                            m.videoCapUsedPct >= 100
                              ? "signal"
                              : m.videoCapUsedPct >= alertThresholdPct
                                ? "amber"
                                : "lime"
                          }`}
                        >
                          {m.videoCapUsedPct}%
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="num">{m.publishedCount}</td>
                    <td className="num">{formatCost(m.totalSpendUsd, costRates)}</td>
                    <td className="num">{formatCost(m.apiSpendUsd, costRates)}</td>
                    <td className="num">
                      {m.videosCreated > 0 ? formatCost(m.avgCostPerVideoUsd, costRates) : "—"}
                    </td>
                    <td className="num">{m.totalTokens > 0 ? formatTokens(m.totalTokens) : "—"}</td>
                    <td className="num">{formatNumber(m.totalViews)}</td>
                    <td className="num">
                      {m.totalFollowersGained > 0
                        ? `+${formatNumber(m.totalFollowersGained)}`
                        : "0"}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
