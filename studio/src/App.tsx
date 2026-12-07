import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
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
import {
  IconBarChart,
  IconCalendar,
  IconClapper,
  IconKanban,
  IconMic,
  IconPlus,
  IconRescan,
  IconSettings,
  IconSliders,
  IconSparkles,
  IconStop,
  IconSync,
  IconWallet,
} from "./components/NavIcons"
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
  const [localTtsBusy, setLocalTtsBusy] = useState(false)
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

  const hasLoadedState = state !== null
  const autoStartLocalTtsCheckedRef = useRef(false)
  const autoStartLocalTtsEnabled = Boolean(state?.settings?.localTts?.autoStartWithStudio)
  const localTtsStatus = state?.localTts?.status

  // Catch startup auto-start completion shortly after initial mount
  useEffect(() => {
    if (!hasLoadedState || autoStartLocalTtsCheckedRef.current) return
    autoStartLocalTtsCheckedRef.current = true
    if (!autoStartLocalTtsEnabled || localTtsStatus !== "stopped") return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      try {
        const { localTts } = await api.getLocalTts()
        if (cancelled) return
        setState((prev) => (prev ? { ...prev, localTts } : prev))
      } catch {
        // Ignore transient startup check errors
      }
    }, 1200)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [hasLoadedState, autoStartLocalTtsEnabled, localTtsStatus])

  useEffect(() => {
    if (localTtsStatus !== "starting") return
    let cancelled = false
    let inFlight = false
    const timer = window.setInterval(async () => {
      if (inFlight || cancelled) return
      inFlight = true
      try {
        const { localTts } = await api.getLocalTts()
        if (cancelled) return
        setState((prev) => (prev ? { ...prev, localTts } : prev))
        if (localTts.status === "running") {
          notify(`Local TTS ready at ${localTts.url}`)
        } else if (localTts.status === "error") {
          notify(localTts.error || "Failed to start Local TTS", true)
        }
      } catch {
        // Ignore transient polling failures
      } finally {
        inFlight = false
      }
    }, 1500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [localTtsStatus, notify])

  const handleStartLocalTts = useCallback(async (port?: number) => {
    setLocalTtsBusy(true)
    try {
      const { localTts } = await api.startLocalTts(port)
      setState((prev) => (prev ? { ...prev, localTts } : prev))
      notify(
        localTts.status === "running"
          ? `Local TTS ready at ${localTts.url}`
          : localTts.status === "error"
            ? localTts.error || "Failed to start Local TTS"
            : `Starting Local TTS on port ${localTts.port}...`,
        localTts.status === "error"
      )
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    } finally {
      setLocalTtsBusy(false)
    }
  }, [notify])

  const handleStopLocalTts = useCallback(async () => {
    setLocalTtsBusy(true)
    try {
      const { localTts } = await api.stopLocalTts()
      setState((prev) => (prev ? { ...prev, localTts } : prev))
      notify("Stopped Local TTS server")
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    } finally {
      setLocalTtsBusy(false)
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
    localTts?: Partial<StudioSettings["localTts"]>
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
  const localTts = state.localTts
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
        <div
          className="brand-lockup has-tip"
          data-tooltip="Code-Motion Studio · Broadcast Pipeline & Growth Deck"
          data-tip-align="left"
        >
          <span className="rec-dot" />
          <span className="brand-title">CODE-MOTION</span>
        </div>

        <nav className="nav-tabs" aria-label="Studio views">
          <button
            type="button"
            className={`nav-tab has-tip ${view === "pipeline" ? "active" : ""}`}
            aria-label={`Pipeline Board (${s.totalProjects} projects)`}
            aria-current={view === "pipeline" ? "page" : undefined}
            data-tooltip={`Pipeline Board · ${s.totalProjects} videos`}
            onClick={() => setView("pipeline")}
          >
            <IconKanban size={16} />
            <span className="nav-tab-label">Pipeline</span>
            <span className="nav-micro-count">{s.totalProjects}</span>
          </button>

          <button
            type="button"
            className={`nav-tab has-tip ${view === "calendar" ? "active" : ""}`}
            aria-label={`Content Calendar (${s.countsByStatus.scheduled} scheduled)`}
            aria-current={view === "calendar" ? "page" : undefined}
            data-tooltip={
              overdueScheduledCount > 0
                ? `Content Calendar · ${s.countsByStatus.scheduled} scheduled (${overdueScheduledCount} overdue)`
                : `Content Calendar · ${s.countsByStatus.scheduled} scheduled`
            }
            onClick={() => setView("calendar")}
          >
            <IconCalendar size={16} />
            <span className="nav-tab-label">Calendar</span>
            {(s.countsByStatus.scheduled > 0 || overdueScheduledCount > 0) && (
              <span
                className={`nav-micro-count ${
                  overdueScheduledCount > 0 ? "alert" : "violet"
                }`}
              >
                {s.countsByStatus.scheduled}
              </span>
            )}
          </button>

          <button
            type="button"
            className={`nav-tab has-tip ${view === "performance" ? "active" : ""}`}
            aria-label={`Performance (${formatNumber(s.totalViews)} views)`}
            aria-current={view === "performance" ? "page" : undefined}
            data-tooltip={`Performance · ${formatNumber(s.totalViews)} total views`}
            onClick={() => setView("performance")}
          >
            <IconBarChart size={16} />
            <span className="nav-tab-label">Performance</span>
          </button>

          <button
            type="button"
            className={`nav-tab has-tip ${view === "growth" ? "active" : ""}`}
            aria-label={`Growth & Ideas (${state.growth.ideas.length} ideas)`}
            aria-current={view === "growth" ? "page" : undefined}
            data-tooltip={`Growth & Ideas · ${state.growth.ideas.length} ideas · ${s.readyToShipCount} ready`}
            onClick={() => setView("growth")}
          >
            <IconSparkles size={16} />
            <span className="nav-tab-label">Growth</span>
            {s.readyToShipCount > 0 && <span className="nav-status-dot amber" />}
          </button>

          <button
            type="button"
            className={`nav-tab has-tip ${view === "budget" ? "active" : ""}`}
            aria-label={`Budget & Credits (${formatCost(sb.remainingBudgetUsd, state.costRates)} remaining)`}
            aria-current={view === "budget" ? "page" : undefined}
            data-tooltip={`Budget & Credits · ${
              sb.remainingBudgetUsd < 0
                ? `-${formatCost(Math.abs(sb.remainingBudgetUsd), state.costRates)} over`
                : `${formatCost(sb.remainingBudgetUsd, state.costRates)} left`
            } (${sb.budgetUsedPct}% used)`}
            onClick={() => setView("budget")}
          >
            <IconWallet size={16} />
            <span className="nav-tab-label">Budget</span>
            {(sb.overBudget || sb.criticalServicesCount > 0 || sb.warningServicesCount > 0) && (
              <span
                className={`nav-status-dot ${
                  sb.overBudget || sb.criticalServicesCount > 0 ? "signal" : "amber"
                }`}
              />
            )}
          </button>
        </nav>

        <div className="rail-actions">
          {runningCount > 0 && (
            <span
              className="tab-badge live has-tip"
              data-tooltip={primaryRunningJob?.progress?.label ?? primaryRunningJob?.command ?? "Engine job running"}
              data-tip-align="right"
            >
              ●{" "}
              {primaryRunningJob?.progress
                ? `${primaryRunningJob.progress.pct}%`
                : runningCount}
            </span>
          )}

          <div className="rail-icon-group">
            {remotionStudio.status === "running" ? (
              <>
                <a
                  className="icon-btn has-tip active-lime"
                  href={remotionStudio.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open Remotion Studio (${remotionStudio.url})`}
                  data-tooltip={`Open Remotion Studio (:${remotionStudio.port}) ↗`}
                  data-tip-align="right"
                >
                  <IconClapper size={16} />
                  <span className="icon-btn-dot lime" />
                </a>
                {!remotionStudio.external && (
                  <button
                    type="button"
                    className="icon-btn has-tip"
                    disabled={remotionStudioBusy}
                    onClick={() => void handleStopRemotionStudio()}
                    aria-label="Stop managed Remotion Studio server"
                    data-tooltip="Stop Remotion Studio"
                    data-tip-align="right"
                  >
                    <IconStop size={14} />
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                className="icon-btn has-tip"
                disabled={remotionStudioBusy || remotionStudio.status === "starting"}
                onClick={() => void handleStartRemotionStudio()}
                aria-label={`Launch Remotion Studio on port ${remotionStudio.port}`}
                data-tooltip={
                  remotionStudio.status === "starting" || remotionStudioBusy
                    ? `Starting Remotion Studio (:${remotionStudio.port})...`
                    : `Launch Remotion Studio (:${remotionStudio.port})`
                }
                data-tip-align="right"
              >
                <IconClapper
                  size={16}
                  className={
                    remotionStudio.status === "starting" || remotionStudioBusy ? "icon-pulse" : undefined
                  }
                />
              </button>
            )}

            {localTts.status === "running" ? (
              <button
                type="button"
                className="icon-btn has-tip active-lime"
                disabled={localTtsBusy}
                onClick={() => {
                  if (localTts.external) {
                    setSettingsModal({ tab: "remotion" })
                  } else {
                    void handleStopLocalTts()
                  }
                }}
                aria-label={
                  localTts.external
                    ? `Local TTS running externally on port ${localTts.port} — open settings`
                    : `Stop Local TTS server on port ${localTts.port}`
                }
                data-tooltip={
                  localTts.external
                    ? `Local TTS Running (:${localTts.port} external · $0) — Open Settings`
                    : `Local TTS Running (:${localTts.port} · $0) — Click to Stop`
                }
                data-tip-align="right"
              >
                <IconMic size={16} />
                <span className="icon-btn-dot lime" />
              </button>
            ) : (
              <button
                type="button"
                className={`icon-btn has-tip ${localTts.status === "error" ? "active-signal" : ""}`}
                disabled={localTtsBusy || localTts.status === "starting"}
                onClick={() => void handleStartLocalTts()}
                aria-label={
                  localTts.status === "error"
                    ? `Local TTS error on port ${localTts.port}: ${localTts.error || "Failed to start"}`
                    : `Start Local TTS server on port ${localTts.port}`
                }
                data-tooltip={
                  localTts.status === "starting" || localTtsBusy
                    ? `Starting Local TTS (:${localTts.port})...`
                    : localTts.status === "error"
                      ? `Local TTS Error (:${localTts.port}): ${localTts.error || "Failed to start"} — Click to Retry`
                      : localTts.installed
                        ? `Start Self-Hosted Local TTS (:${localTts.port} · $0)`
                        : "Local TTS not installed · Run bash scripts/setup-local-tts.sh"
                }
                data-tip-align="right"
              >
                <IconMic
                  size={16}
                  className={localTts.status === "starting" || localTtsBusy ? "icon-pulse" : undefined}
                />
                {localTts.status === "error" && <span className="icon-btn-dot signal" />}
              </button>
            )}

            <button
              type="button"
              className="icon-btn has-tip"
              onClick={() => setShowCostRatesModal(true)}
              aria-label="Configure cost rate card"
              data-tooltip={`Cost Rate Card · ${formatCost(state.growth.costSummary.totalCostUsd, state.costRates)} (${state.costRates.currency})`}
              data-tip-align="right"
            >
              <IconSliders size={16} />
            </button>

            <button
              type="button"
              className="icon-btn has-tip"
              disabled={syncingChannels}
              onClick={() => void handleSyncAllChannels()}
              aria-label="Sync all social channels"
              data-tooltip={syncingChannels ? "Syncing social channels..." : "Sync All Channels (YT · TT · IG · FB)"}
              data-tip-align="right"
            >
              <IconSync size={16} className={syncingChannels ? "icon-pulse" : undefined} />
            </button>

            <button
              type="button"
              className="icon-btn has-tip"
              onClick={() => void refresh()}
              aria-label="Rescan workspace files"
              data-tooltip="Rescan Workspace"
              data-tip-align="right"
            >
              <IconRescan size={15} />
            </button>

            <button
              type="button"
              className="icon-btn has-tip"
              onClick={() => setSettingsModal({ tab: "general" })}
              aria-label="Studio Settings"
              data-tooltip={
                state.cloudSync.configured
                  ? `Studio Settings · Cloud Sync: ${state.cloudSync.provider.toUpperCase()}`
                  : "Studio Settings · Channels, Remotion & Cloud Sync"
              }
              data-tip-align="right"
            >
              <IconSettings size={16} />
              {state.cloudSync.configured && <span className="icon-btn-dot lime" />}
            </button>
          </div>

          <span className="rail-divider" aria-hidden="true" />

          <button
            type="button"
            className="btn btn-primary btn-sm rail-cta has-tip"
            aria-label="Create new video idea"
            data-tooltip="New Video Idea / Draft"
            data-tip-align="right"
            onClick={() => {
              setNewModalInitialDate(undefined)
              setShowNewModal(true)
            }}
          >
            <IconPlus size={14} />
            <span className="rail-cta-label">New</span>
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
          localTts={state.localTts}
          localTtsBusy={localTtsBusy}
          onClose={() => setSettingsModal(null)}
          onSaveSettings={handleSaveSettings}
          onPushCloudSync={handlePushCloudSync}
          onPullCloudSync={handlePullCloudSync}
          onStartRemotionStudio={handleStartRemotionStudio}
          onStopRemotionStudio={handleStopRemotionStudio}
          onStartLocalTts={handleStartLocalTts}
          onStopLocalTts={handleStopLocalTts}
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
