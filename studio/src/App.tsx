import React, { useCallback, useEffect, useMemo, useState } from "react"
import type {
  CloudSyncConfig,
  CostRates,
  EngineActionId,
  IdeaSuggestion,
  PlatformCode,
  ProjectCostOverride,
  ProjectRecord,
  ServiceBudgetConfig,
  ServiceBudgetSettings,
  SocialChannelPlatform,
  StudioDataFile,
  StudioSettings,
  TokenUsageEvent,
  WorkflowStatus,
} from "../lib/types"
import { getProjectCalendarSlot } from "../lib/calendar"
import { PLATFORM_META, SOCIAL_CHANNEL_PLATFORMS } from "../lib/types"
import { api, formatCost, formatNumber, type StudioStateResponse } from "./api"
import { CalendarView } from "./components/CalendarView"
import { CostRatesModal } from "./components/CostRatesModal"
import { GrowthLabView } from "./components/GrowthLabView"
import { MetricModal } from "./components/MetricModal"
import { NewProjectModal } from "./components/NewProjectModal"
import { PerformanceView } from "./components/PerformanceView"
import { PipelineBoard } from "./components/PipelineBoard"
import { ProjectDrawer } from "./components/ProjectDrawer"
import { ScheduleModal } from "./components/ScheduleModal"
import { ServicesBudgetView } from "./components/ServicesBudgetView"
import { SettingsModal, type SettingsTabId } from "./components/SettingsModal"

type ActiveView = "pipeline" | "calendar" | "performance" | "growth" | "budget"

export function App() {
  const [state, setState] = useState<StudioStateResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<ActiveView>("pipeline")
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [showNewModal, setShowNewModal] = useState(false)
  const [newModalInitialDate, setNewModalInitialDate] = useState<string | undefined>(undefined)
  const [scheduleModal, setScheduleModal] = useState<{
    project?: ProjectRecord
    dateKey?: string
    timeHHmm?: string
  } | null>(null)
  const [showCostRatesModal, setShowCostRatesModal] = useState(false)
  const [settingsModal, setSettingsModal] = useState<{
    tab: SettingsTabId
    channelPlatform?: SocialChannelPlatform
  } | null>(null)
  const [syncingChannels, setSyncingChannels] = useState(false)
  const [remotionStudioBusy, setRemotionStudioBusy] = useState(false)
  const [metricTarget, setMetricTarget] = useState<{
    project: ProjectRecord
    platform?: PlatformCode
  } | null>(null)
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null)

  const notify = useCallback((text: string, isError = false) => {
    setToast({ text, isError })
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev))
    }, 3600)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const next = await api.getState()
      setState(next)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Poll jobs while any engine action is running, and refresh full state when a job finishes
  const hasRunningJobs = useMemo(
    () => Boolean(state?.jobs.some((j) => j.status === "running")),
    [state?.jobs]
  )

  useEffect(() => {
    if (!hasRunningJobs) return
    const timer = window.setInterval(async () => {
      try {
        const { jobs } = await api.getJobs()
        const stillRunning = jobs.some((j) => j.status === "running")
        if (!stillRunning) {
          await refresh()
          notify("Engine job finished — workspace rescanned.")
        } else {
          setState((prev) => (prev ? { ...prev, jobs } : prev))
        }
      } catch {
        // Ignore transient poll error
      }
    }, 900)
    return () => window.clearInterval(timer)
  }, [hasRunningJobs, refresh, notify])

  // Poll Remotion Studio status while starting so the UI flips to ready automatically
  const remotionStudioStatus = state?.remotionStudio?.status
  useEffect(() => {
    if (remotionStudioStatus !== "starting") return
    const timer = window.setInterval(async () => {
      try {
        const { remotionStudio } = await api.getRemotionStudio()
        setState((prev) => (prev ? { ...prev, remotionStudio } : prev))
        if (remotionStudio.status === "running") {
          notify(`Remotion Studio ready at ${remotionStudio.url}`)
        }
      } catch {
        // Ignore transient poll error
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [remotionStudioStatus, notify])

  const handleStartRemotionStudio = useCallback(async () => {
    setRemotionStudioBusy(true)
    try {
      const { remotionStudio } = await api.startRemotionStudio()
      setState((prev) => (prev ? { ...prev, remotionStudio } : prev))
      notify(
        remotionStudio.status === "running"
          ? `Remotion Studio ready at ${remotionStudio.url}`
          : `Starting Remotion Studio on port ${remotionStudio.port}...`
      )
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    } finally {
      setRemotionStudioBusy(false)
    }
  }, [notify])

  const handleStopRemotionStudio = useCallback(async () => {
    setRemotionStudioBusy(true)
    try {
      const { remotionStudio } = await api.stopRemotionStudio()
      setState((prev) => (prev ? { ...prev, remotionStudio } : prev))
      notify("Stopped Remotion Studio server")
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    } finally {
      setRemotionStudioBusy(false)
    }
  }, [notify])

  const selectedProject = useMemo(
    () => state?.projects.find((p) => p.id === selectedProjectId) ?? null,
    [state?.projects, selectedProjectId]
  )

  const handleMoveStatus = async (id: string, nextStatus: WorkflowStatus) => {
    try {
      const { state: next } = await api.updateProject(id, { status: nextStatus })
      setState(next)
      notify(`Moved "${id}" → ${nextStatus}`)
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    }
  }

  const handleUpdateProject = async (id: string, patch: Record<string, unknown>) => {
    try {
      const { state: next } = await api.updateProject(id, patch)
      setState(next)
      notify(`Saved changes to "${id}"`)
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    }
  }

  const handleSaveSchedule = async (
    id: string,
    patch: {
      status?: WorkflowStatus
      scheduledAt: string | null
      targetDate: string | null
      scheduledPlatforms?: PlatformCode[] | null
      scheduleNotes?: string | null
    }
  ) => {
    const { state: next } = await api.updateProject(id, patch)
    setState(next)
    notify(
      patch.scheduledAt
        ? `Scheduled "${id}" for ${patch.targetDate ?? patch.scheduledAt.slice(0, 10)}`
        : `Cleared schedule for "${id}"`
    )
  }

  const handleDeleteDraft = async (id: string) => {
    try {
      const { state: next } = await api.deleteDraft(id)
      setState(next)
      setSelectedProjectId(null)
      notify(`Deleted draft "${id}"`)
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    }
  }

  const handleRunAction = async (
    id: string,
    action: EngineActionId,
    extra?: { topic?: string; style?: string; lang?: string; series?: string; episode?: number }
  ) => {
    try {
      const { jobs } = await api.runAction(id, action, extra)
      setState((prev) => (prev ? { ...prev, jobs } : prev))
      notify(`Started ${action} for "${id}"`)
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    }
  }

  const handleSaveMetrics = async (
    projectId: string,
    payload: {
      platform: PlatformCode
      url?: string
      publishedAt?: string
      views: number
      likes: number
      comments: number
      shares: number
      saves: number
      followersGained: number
      avgWatchPercent?: string
      ctrPercent?: string
      notes?: string
      markPublished: boolean
    }
  ) => {
    const { state: next } = await api.savePerformance(projectId, payload)
    setState(next)
    notify(`Logged ${payload.platform.toUpperCase()} metrics for "${projectId}"`)
  }

  const handleSyncYouTube = async (projectId: string, urlOrId?: string) => {
    try {
      const { state: next } = await api.syncYouTube(projectId, urlOrId)
      setState(next)
      notify(`Synced live YouTube stats for "${projectId}"`)
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
      throw err
    }
  }

  const handleImportMetrics = async (content: string) => {
    const { imported, state: next } = await api.importMetrics(content)
    setState(next)
    notify(`Imported ${imported} performance row${imported === 1 ? "" : "s"}`)
  }

  const handlePromoteIdea = async (idea: IdeaSuggestion, scaffold: boolean) => {
    try {
      const { id, state: next } = await api.promoteIdea(idea, scaffold)
      setState(next)
      notify(
        scaffold
          ? `Promoted "${id}" and started bun run generate`
          : `Added "${id}" to Draft column`
      )
      setSelectedProjectId(id)
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    }
  }

  const handleRunAiAdvisor = async (focus: string) => {
    const { result, state: next } = await api.runAiAdvisor(focus)
    setState(next)
    notify(`AI Growth Coach (${result.provider.toUpperCase()}) generated ${result.ideas.length} ideas`)
  }

  const handleSyncChannel = async (platform: SocialChannelPlatform, handleOrUrl?: string) => {
    setSyncingChannels(true)
    try {
      const { channel, matchedCount, state: next } = await api.syncChannel(platform, handleOrUrl)
      setState(next)
      notify(
        `${PLATFORM_META[platform].name} (${channel.handle}): ${channel.posts.length} posts detected, ${matchedCount} matched`
      )
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
      throw err
    } finally {
      setSyncingChannels(false)
    }
  }

  const handleSyncAllChannels = async () => {
    setSyncingChannels(true)
    try {
      const { results, state: next } = await api.syncAllChannels()
      setState(next)
      const ok = results.filter((r) => r.ok)
      notify(
        ok.length > 0
          ? `Synced ${ok.map((r) => `${r.platform.toUpperCase()} (${r.detail})`).join(" · ")}`
          : "No channels synced — open a platform tab to configure API tokens or add posts."
      )
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    } finally {
      setSyncingChannels(false)
    }
  }

  const handleUpdateChannelProfile = async (
    platform: SocialChannelPlatform,
    patch: { handleOrUrl?: string; followerCount?: number }
  ) => {
    const { state: next } = await api.updateChannelProfile(platform, patch)
    setState(next)
    notify(`Updated ${PLATFORM_META[platform].name} profile`)
  }

  const handleAddChannelPost = async (
    platform: SocialChannelPlatform,
    payload: {
      url: string
      title?: string
      views?: number
      likes?: number
      comments?: number
      shares?: number
      saves?: number
      followersGained?: number
      projectId?: string
    }
  ) => {
    const { state: next } = await api.addChannelPost(platform, payload)
    setState(next)
    notify(`Added & matched ${PLATFORM_META[platform].name} post`)
  }

  const handleLinkChannelPost = async (
    platform: SocialChannelPlatform,
    externalId: string,
    projectId: string | null
  ) => {
    const { state: next } = await api.linkChannelPost(platform, externalId, projectId)
    setState(next)
    notify(
      projectId
        ? `Linked ${PLATFORM_META[platform].short} post to "${projectId}"`
        : `Unlinked ${PLATFORM_META[platform].short} post`
    )
  }

  const handleImportChannelPost = async (
    platform: SocialChannelPlatform,
    externalId: string
  ) => {
    const { id, state: next } = await api.importChannelPost(platform, externalId)
    setState(next)
    notify(`Imported ${PLATFORM_META[platform].name} post as Published ("${id}")`)
  }

  const handleSaveCostRates = async (patch: Partial<CostRates> & { reset?: boolean }) => {
    const { state: next } = await api.updateCostRates(patch)
    setState(next)
    notify(patch.reset ? "Reset cost rates to defaults" : "Updated video cost rate card")
  }

  const handleUpdateServiceBudget = async (
    patch: Partial<ServiceBudgetSettings> & { reset?: boolean }
  ) => {
    const { state: next } = await api.updateServiceBudget(patch)
    setState(next)
    notify(patch.reset ? "Reset service budgets to defaults" : "Updated master production budget")
  }

  const handleSaveServiceBudgetItem = async (
    payload: Partial<ServiceBudgetConfig> & {
      topUpCredits?: number
      topUpBudgetUsd?: number
      clearLiveSnapshot?: boolean
    }
  ) => {
    const { service, state: next } = await api.upsertServiceBudgetItem(payload)
    setState(next)
    notify(
      payload.topUpCredits || payload.topUpBudgetUsd
        ? `Applied top-up to ${service.name}`
        : `Saved ${service.name} budget & credit limits`
    )
  }

  const handleDeleteCustomService = async (id: string) => {
    const { state: next } = await api.deleteCustomService(id)
    setState(next)
    notify(`Removed custom service "${id}"`)
  }

  const handleSyncLiveServiceCredits = async () => {
    try {
      const { results, state: next } = await api.syncLiveServiceCredits()
      setState(next)
      const ok = results.filter((r) => r.ok)
      notify(
        ok.length > 0
          ? `Synced live credits: ${ok.map((r) => `${r.serviceId.toUpperCase()} (${r.detail})`).join(" · ")}`
          : results.map((r) => `${r.serviceId}: ${r.detail}`).join(" · "),
        ok.length === 0
      )
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    }
  }

  const handleSaveSettings = async (payload: {
    general?: Partial<StudioSettings["general"]>
    remotion?: Partial<StudioSettings["remotion"]>
    cloudSync?: Partial<CloudSyncConfig>
    goals?: Partial<StudioDataFile["channelGoals"]>
    cloudCredentials?: { accessKeyId?: string; secretAccessKey?: string; clear?: boolean }
    googleDriveCredentials?: { clientId?: string; clientSecret?: string; clear?: boolean }
    reset?: boolean
  }) => {
    const { state: next } = await api.updateSettings(payload)
    setState(next)
    notify(payload.reset ? "Reset Studio settings to defaults" : "Saved Studio settings")
  }

  const handlePushCloudSync = async (opts?: { projectId?: string; dryRun?: boolean }) => {
    const { result, state: next } = await api.pushCloudSync(opts)
    setState(next)
    const label = opts?.projectId ? `"${opts.projectId}"` : "workspace"
    notify(
      result.dryRun
        ? `Cloud dry-run (${label}): ${result.entry.uploaded} to upload, ${result.entry.skipped} unchanged`
        : `Cloud push (${label}): ${result.entry.uploaded} uploaded, ${result.entry.skipped} skipped`,
      !result.entry.ok
    )
    return {
      uploaded: result.entry.uploaded,
      skipped: result.entry.skipped,
      failed: result.entry.failed,
      bytesTransferred: result.entry.bytesTransferred,
      dryRun: result.dryRun,
    }
  }

  const handlePullCloudSync = async (opts?: { projectId?: string; dryRun?: boolean }) => {
    const { result, state: next } = await api.pullCloudSync(opts)
    setState(next)
    const label = opts?.projectId ? `"${opts.projectId}"` : "workspace"
    notify(
      `Cloud pull (${label}): ${result.entry.downloaded} downloaded, ${result.entry.skipped} skipped`,
      !result.entry.ok
    )
    return {
      downloaded: result.entry.downloaded,
      skipped: result.entry.skipped,
      failed: result.entry.failed,
      bytesTransferred: result.entry.bytesTransferred,
      dryRun: result.dryRun,
    }
  }

  const handleBackfillCosts = async () => {
    const { written, state: next } = await api.backfillCosts()
    setState(next)
    notify(`Backfilled cost.json for ${written.length} videos`)
  }

  const handleLogProjectTokens = async (id: string, payload: Partial<TokenUsageEvent>) => {
    try {
      const { state: next } = await api.logProjectTokens(id, payload)
      setState(next)
      notify(`Logged token usage for "${id}"`)
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    }
  }

  const handleDeleteProjectTokenEvent = async (id: string, eventId: string) => {
    try {
      const { state: next } = await api.deleteProjectTokenEvent(id, eventId)
      setState(next)
      notify(`Removed token log from "${id}"`)
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    }
  }

  const handleImportLocalTokens = async () => {
    try {
      const res = await api.importLocalTokenSessions()
      setState(res.state)
      notify(
        res.importedEvents > 0
          ? `Imported ${res.importedEvents} token events across ${res.affectedProjects.length} video(s)`
          : `Scanned ${res.scannedFiles} local session file(s) — no new per-video token events found`
      )
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    }
  }

  const handleUpdateProjectCost = async (
    id: string,
    patch: Partial<ProjectCostOverride> & { reset?: boolean }
  ) => {
    try {
      const { state: next } = await api.updateProjectCost(id, patch)
      setState(next)
      notify(patch.reset ? `Reset cost overrides for "${id}"` : `Updated cost settings for "${id}"`)
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    }
  }

  if (loading && !state) {
    return (
      <div style={{ padding: 48, textAlign: "center", color: "var(--ink-secondary)" }}>
        Scanning `projects/` and `examples/tutorial/src/videos/`...
      </div>
    )
  }

  if (error && !state) {
    return (
      <div style={{ padding: 48, textAlign: "center", color: "var(--accent-signal)" }}>
        Failed to load Studio state: {error}
      </div>
    )
  }

  if (!state) return null
  const s = state.growth.summary
  const runningJobs = state.jobs.filter((j) => j.status === "running")
  const runningCount = runningJobs.length
  const primaryRunningJob = runningJobs.find((j) => j.progress) ?? runningJobs[0]
  const remotionStudio = state.remotionStudio
  const totalCrossPlatformAudience = SOCIAL_CHANNEL_PLATFORMS.reduce(
    (sum, p) => sum + (state.channels[p]?.followerCount ?? 0),
    0
  )
  const audienceBreakdown = SOCIAL_CHANNEL_PLATFORMS.map((p) => {
    const c = state.channels[p]?.followerCount
    return `${p.toUpperCase()} ${c !== undefined ? formatNumber(c) : "—"}`
  }).join(" · ")
  const overdueScheduledCount = state.projects.filter((p) => {
    if (p.status !== "scheduled") return false
    return Boolean(getProjectCalendarSlot(p)?.isOverdue)
  }).length
  const sb = state.serviceBudget

  return (
    <>
      {/* Top Broadcast Control Rail */}
      <header className="control-rail">
        <div className="brand-lockup">
          <span className="rec-dot" />
          <span className="brand-title">CODE-MOTION STUDIO</span>
          <span className="brand-sub">CORE ENGINE CONTROL DECK</span>
        </div>

        <nav className="nav-tabs" aria-label="Studio views">
          <button
            type="button"
            className={`nav-tab ${view === "pipeline" ? "active" : ""}`}
            onClick={() => setView("pipeline")}
          >
            <span className="tab-num">01</span>
            <span>Pipeline Board</span>
            <span className="tab-badge">{s.totalProjects}</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${view === "calendar" ? "active" : ""}`}
            onClick={() => setView("calendar")}
          >
            <span className="tab-num">02</span>
            <span>Calendar</span>
            <span
              className={`tab-badge ${
                overdueScheduledCount > 0
                  ? "alert"
                  : s.countsByStatus.scheduled > 0
                    ? "violet"
                    : ""
              }`}
            >
              {s.countsByStatus.scheduled}
            </span>
          </button>

          <button
            type="button"
            className={`nav-tab ${view === "performance" ? "active" : ""}`}
            onClick={() => setView("performance")}
          >
            <span className="tab-num">03</span>
            <span>Performance</span>
            <span className="tab-badge">{formatNumber(s.totalViews)}</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${view === "growth" ? "active" : ""}`}
            onClick={() => setView("growth")}
          >
            <span className="tab-num">04</span>
            <span>Growth &amp; Ideas</span>
            <span className={`tab-badge ${s.readyToShipCount > 0 ? "alert" : ""}`}>
              {state.growth.ideas.length}
            </span>
          </button>

          <button
            type="button"
            className={`nav-tab ${view === "budget" ? "active" : ""}`}
            onClick={() => setView("budget")}
          >
            <span className="tab-num">05</span>
            <span>Budget &amp; Credits</span>
            <span
              className={`tab-badge ${
                sb.overBudget || sb.criticalServicesCount > 0
                  ? "alert"
                  : sb.warningServicesCount > 0
                    ? "alert"
                    : "live"
              }`}
              title={`Spent ${formatCost(sb.totalSpentUsd, state.costRates)} of ${formatCost(sb.totalBudgetUsd, state.costRates)} budget`}
            >
              {sb.remainingBudgetUsd < 0
                ? `-${formatCost(Math.abs(sb.remainingBudgetUsd), state.costRates, { compact: true })}`
                : `${formatCost(sb.remainingBudgetUsd, state.costRates, { compact: true })} left`}
            </span>
          </button>
        </nav>

        <div className="rail-actions">
          {runningCount > 0 && (
            <span
              className="tab-badge live"
              title={primaryRunningJob?.progress?.label ?? primaryRunningJob?.command}
            >
              ●{" "}
              {primaryRunningJob?.progress
                ? `${primaryRunningJob.progress.stage.toUpperCase()} ${primaryRunningJob.progress.pct}%`
                : `${runningCount} ENGINE JOB${runningCount > 1 ? "S" : ""} RUNNING`}
            </span>
          )}
          {remotionStudio.status === "running" ? (
            <div style={{ display: "inline-flex", gap: 4 }}>
              <a
                className="btn btn-ghost btn-sm"
                href={remotionStudio.url}
                target="_blank"
                rel="noreferrer"
                title={`Open Remotion Studio (${remotionStudio.url})`}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: "var(--accent-lime)",
                    display: "inline-block",
                  }}
                />
                <span>Remotion :{remotionStudio.port} ↗</span>
              </a>
              {!remotionStudio.external && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={remotionStudioBusy}
                  onClick={() => void handleStopRemotionStudio()}
                  title="Stop managed Remotion Studio server"
                >
                  ■
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={remotionStudioBusy || remotionStudio.status === "starting"}
              onClick={() => void handleStartRemotionStudio()}
              title={`Launch Remotion Studio on port ${remotionStudio.port}`}
            >
              {remotionStudio.status === "starting" || remotionStudioBusy
                ? "Remotion..."
                : "Remotion Studio"}
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowCostRatesModal(true)}
            title="Configure TTS, music, AI token & render cost rates"
          >
            {formatCost(state.growth.costSummary.totalCostUsd, state.costRates)} · {state.costRates.currency}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={syncingChannels}
            onClick={() => void handleSyncAllChannels()}
          >
            {syncingChannels ? "Syncing..." : "Sync All"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void refresh()}>
            Rescan
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setSettingsModal({ tab: "general" })}
            title={
              state.cloudSync.configured
                ? `Studio Settings · Channels (YT·TT·IG·FB) & Cloud Sync (${state.cloudSync.provider.toUpperCase()})`
                : "Studio Settings · Channels (YT·TT·IG·FB), Remotion & Cloud Sync"
            }
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: state.cloudSync.configured ? "var(--accent-lime)" : "var(--ink-muted)",
                display: "inline-block",
              }}
            />
            <span>Settings</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setNewModalInitialDate(undefined)
              setShowNewModal(true)
            }}
          >
            + New Idea
          </button>
        </div>
      </header>

      {/* Broadcast Telemetry Ribbon */}
      <section className="telemetry-ribbon" aria-label="Channel telemetry summary">
        <div className="telemetry-cell">
          <span className="telemetry-label">Draft / In Progress</span>
          <span className="telemetry-value cyan">
            {s.countsByStatus.draft} / {s.countsByStatus["in-progress"]}
          </span>
          <span className="telemetry-sub">Queued ideas &amp; active builds</span>
        </div>

        <div className="telemetry-cell">
          <span className="telemetry-label">Ready to Review</span>
          <span className="telemetry-value amber">{s.countsByStatus["ready-to-review"]}</span>
          <span className="telemetry-sub">Rendered MP4s awaiting QA</span>
        </div>

        <div
          className="telemetry-cell"
          style={{ cursor: "pointer" }}
          onClick={() => setView("calendar")}
          title="Click to open Content Calendar & Release Schedule"
        >
          <span className="telemetry-label">Scheduled</span>
          <span className={`telemetry-value ${overdueScheduledCount > 0 ? "signal" : "violet"}`}>
            {s.countsByStatus.scheduled}
          </span>
          <span className="telemetry-sub">
            {overdueScheduledCount > 0
              ? `${overdueScheduledCount} overdue · open calendar`
              : "Locked slots · open calendar"}
          </span>
        </div>

        <div className="telemetry-cell">
          <span className="telemetry-label">Published Videos</span>
          <span className="telemetry-value lime">{s.countsByStatus.published}</span>
          <span className="telemetry-sub">{s.trackedPerformanceVideos} with logged stats</span>
        </div>

        <div className="telemetry-cell">
          <span className="telemetry-label">Total Views</span>
          <span className="telemetry-value">{formatNumber(s.totalViews)}</span>
          <span className="telemetry-sub">
            {s.avgWatchPercent !== null ? `${s.avgWatchPercent}% avg watch` : "Log watch % to calibrate"}
          </span>
        </div>

        <div
          className="telemetry-cell"
          style={{ cursor: "pointer" }}
          onClick={() => setSettingsModal({ tab: "channels", channelPlatform: "yt" })}
          title="Click to open Settings → Channels (YT · TT · IG · FB)"
        >
          <span className="telemetry-label">Total Audience (YT·TT·IG·FB)</span>
          <span className="telemetry-value lime">
            {totalCrossPlatformAudience > 0
              ? formatNumber(totalCrossPlatformAudience)
              : `+${formatNumber(s.totalFollowersGained)}`}
          </span>
          <span className="telemetry-sub">{audienceBreakdown}</span>
        </div>

        <div
          className="telemetry-cell"
          style={{ cursor: "pointer" }}
          onClick={() => setView("budget")}
          title="Click to open Services Usage, Total Budget & Remaining Credits"
        >
          <span className="telemetry-label">
            Budget Left ({sb.budgetUsedPct}% used)
          </span>
          <span
            className={`telemetry-value ${
              sb.overBudget
                ? "signal"
                : sb.budgetUsedPct >= sb.config.alertThresholdPct
                  ? "amber"
                  : "lime"
            }`}
          >
            {sb.remainingBudgetUsd < 0
              ? `-${formatCost(Math.abs(sb.remainingBudgetUsd), state.costRates, { compact: true })}`
              : formatCost(sb.remainingBudgetUsd, state.costRates, { compact: true })}
          </span>
          <span className="telemetry-sub">
            {formatCost(sb.totalSpentUsd, state.costRates, { compact: true })} /{" "}
            {formatCost(sb.totalBudgetUsd, state.costRates, { compact: true })} ·{" "}
            {sb.services.filter((svc) => svc.enabled).length} services
          </span>
        </div>

        <div className="telemetry-cell">
          <span className="telemetry-label">Remake Opportunities</span>
          <span className="telemetry-value signal">{s.remakeOpportunityCount}</span>
          <span className="telemetry-sub">Pre-Wave E cuts ready for v2</span>
        </div>
      </section>

      {/* Active View */}
      {view === "pipeline" && (
        <PipelineBoard
          projects={state.projects}
          styles={state.styles}
          costRates={state.costRates}
          selectedId={selectedProjectId}
          onSelect={setSelectedProjectId}
          onMoveStatus={handleMoveStatus}
          onOpenScheduleModal={(project) => setScheduleModal({ project })}
          onOpenMetricModal={(project) => setMetricTarget({ project })}
          onOpenNewModal={() => {
            setNewModalInitialDate(undefined)
            setShowNewModal(true)
          }}
        />
      )}

      {view === "calendar" && (
        <CalendarView
          projects={state.projects}
          styles={state.styles}
          optimalWindows={state.growth.optimalWindows}
          goals={state.goals}
          costRates={state.costRates}
          selectedId={selectedProjectId}
          onSelectProject={setSelectedProjectId}
          onRescheduleProject={handleUpdateProject}
          onOpenScheduleModal={(opts) => setScheduleModal(opts)}
          onOpenNewModalForDate={(dateKey) => {
            setNewModalInitialDate(dateKey)
            setShowNewModal(true)
          }}
          onMoveStatus={handleMoveStatus}
        />
      )}

      {view === "performance" && (
        <PerformanceView
          projects={state.projects}
          growth={state.growth}
          costRates={state.costRates}
          serviceBudget={state.serviceBudget}
          onSelectProject={setSelectedProjectId}
          onOpenMetricModal={(project, platform) => setMetricTarget({ project, platform })}
          onOpenCostRates={() => setShowCostRatesModal(true)}
          onJumpToBudget={() => setView("budget")}
          onImportLocalTokens={handleImportLocalTokens}
          onImportMetrics={handleImportMetrics}
        />
      )}

      {view === "growth" && (
        <GrowthLabView
          growth={state.growth}
          aiAdviceHistory={state.aiAdviceHistory}
          goals={state.goals}
          totalAudience={totalCrossPlatformAudience}
          onSelectProject={setSelectedProjectId}
          onPromoteIdea={handlePromoteIdea}
          onRunAiAdvisor={handleRunAiAdvisor}
          onJumpToPerformance={() => setView("performance")}
        />
      )}

      {view === "budget" && (
        <ServicesBudgetView
          serviceBudget={state.serviceBudget}
          costRates={state.costRates}
          costSummary={state.growth.costSummary}
          onUpdateBudget={handleUpdateServiceBudget}
          onSaveService={handleSaveServiceBudgetItem}
          onDeleteService={handleDeleteCustomService}
          onSyncLiveCredits={handleSyncLiveServiceCredits}
          onOpenCostRates={() => setShowCostRatesModal(true)}
          onImportLocalTokens={handleImportLocalTokens}
        />
      )}

      {/* Inspector Drawer */}
      {selectedProject && (
        <ProjectDrawer
          project={selectedProject}
          jobs={state.jobs}
          costRates={state.costRates}
          settings={state.settings}
          cloudSync={state.cloudSync}
          remotionStudio={state.remotionStudio}
          remotionStudioBusy={remotionStudioBusy}
          onStartRemotionStudio={handleStartRemotionStudio}
          onStopRemotionStudio={handleStopRemotionStudio}
          onOpenSettings={(tabId) => setSettingsModal({ tab: tabId ?? "cloud" })}
          onPushCloudSync={(projectId) => handlePushCloudSync({ projectId })}
          onClose={() => setSelectedProjectId(null)}
          onUpdate={handleUpdateProject}
          onUpdateCost={handleUpdateProjectCost}
          onLogTokens={handleLogProjectTokens}
          onDeleteTokenEvent={handleDeleteProjectTokenEvent}
          onOpenCostRates={() => setShowCostRatesModal(true)}
          onDeleteDraft={handleDeleteDraft}
          onRunAction={handleRunAction}
          onOpenMetricModal={(project, platform) => setMetricTarget({ project, platform })}
          onOpenScheduleModal={(project) => setScheduleModal({ project })}
          onSyncYouTube={handleSyncYouTube}
        />
      )}

      {/* New Project Modal */}
      {showNewModal && (
        <NewProjectModal
          styles={state.styles}
          initialDate={newModalInitialDate}
          onClose={() => {
            setShowNewModal(false)
            setNewModalInitialDate(undefined)
          }}
          onSubmit={async (payload) => {
            const { id, state: next } = await api.createProject(payload)
            setState(next)
            setSelectedProjectId(id)
            notify(
              payload.scaffold
                ? `Created "${id}" and started bun run generate`
                : payload.status === "scheduled"
                  ? `Scheduled "${id}" for ${payload.targetDate ?? "calendar"}`
                  : `Created draft "${id}"`
            )
          }}
        />
      )}

      {/* Schedule Content Slot Modal */}
      {scheduleModal && (
        <ScheduleModal
          projects={state.projects}
          initialProject={scheduleModal.project}
          initialDate={scheduleModal.dateKey}
          initialTime={scheduleModal.timeHHmm}
          optimalWindows={state.growth.optimalWindows}
          onClose={() => setScheduleModal(null)}
          onSave={handleSaveSchedule}
          onCreateNewForDate={(dateKey) => {
            setNewModalInitialDate(dateKey)
            setShowNewModal(true)
          }}
        />
      )}

      {/* Metric Logger Modal */}
      {metricTarget && (
        <MetricModal
          project={metricTarget.project}
          initialPlatform={metricTarget.platform}
          onClose={() => setMetricTarget(null)}
          onSave={(payload) => handleSaveMetrics(metricTarget.project.id, payload)}
          onSyncYouTube={(urlOrId) => handleSyncYouTube(metricTarget.project.id, urlOrId)}
        />
      )}

      {/* Cost Rate Card Modal */}
      {showCostRatesModal && (
        <CostRatesModal
          rates={state.costRates}
          costSummary={state.growth.costSummary}
          onClose={() => setShowCostRatesModal(false)}
          onSave={handleSaveCostRates}
          onBackfill={handleBackfillCosts}
        />
      )}

      {/* Unified Studio Settings (General, Channels YT·TT·IG·FB, Remotion, Cloud Sync, Integrations) */}
      {settingsModal && (
        <SettingsModal
          initialTab={settingsModal.tab}
          initialChannelPlatform={settingsModal.channelPlatform}
          settings={state.settings}
          goals={state.goals}
          styles={state.styles}
          projects={state.projects}
          channels={state.channels}
          syncingChannels={syncingChannels}
          cloudSync={state.cloudSync}
          integrations={state.integrations}
          remotionStudio={state.remotionStudio}
          remotionStudioBusy={remotionStudioBusy}
          onClose={() => setSettingsModal(null)}
          onSaveSettings={handleSaveSettings}
          onPushCloudSync={handlePushCloudSync}
          onPullCloudSync={handlePullCloudSync}
          onStartRemotionStudio={handleStartRemotionStudio}
          onStopRemotionStudio={handleStopRemotionStudio}
          onOpenCostRates={() => setShowCostRatesModal(true)}
          onSyncChannel={handleSyncChannel}
          onSyncAllChannels={handleSyncAllChannels}
          onUpdateChannelProfile={handleUpdateChannelProfile}
          onAddChannelPost={handleAddChannelPost}
          onLinkChannelPost={handleLinkChannelPost}
          onImportChannelPost={handleImportChannelPost}
          onSelectProject={setSelectedProjectId}
          onRefreshState={refresh}
        />
      )}

      {toast && (
        <div className={`toast-bar ${toast.isError ? "error" : ""}`}>{toast.text}</div>
      )}
    </>
  )
}
