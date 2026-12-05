import React, { useCallback, useEffect, useMemo, useState } from "react"
import type {
  CostRates,
  EngineActionId,
  IdeaSuggestion,
  PlatformCode,
  ProjectCostOverride,
  ProjectRecord,
  SocialChannelPlatform,
  TokenUsageEvent,
  WorkflowStatus,
} from "../lib/types"
import { PLATFORM_META, SOCIAL_CHANNEL_PLATFORMS } from "../lib/types"
import { api, formatCost, formatNumber, type StudioStateResponse } from "./api"
import { ChannelHubModal } from "./components/ChannelHubModal"
import { CostRatesModal } from "./components/CostRatesModal"
import { GrowthLabView } from "./components/GrowthLabView"
import { MetricModal } from "./components/MetricModal"
import { NewProjectModal } from "./components/NewProjectModal"
import { PerformanceView } from "./components/PerformanceView"
import { PipelineBoard } from "./components/PipelineBoard"
import { ProjectDrawer } from "./components/ProjectDrawer"

type ActiveView = "pipeline" | "performance" | "growth"

export function App() {
  const [state, setState] = useState<StudioStateResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<ActiveView>("pipeline")
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [showNewModal, setShowNewModal] = useState(false)
  const [showCostRatesModal, setShowCostRatesModal] = useState(false)
  const [channelHubPlatform, setChannelHubPlatform] = useState<SocialChannelPlatform | null>(null)
  const [syncingChannels, setSyncingChannels] = useState(false)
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
    }, 1500)
    return () => window.clearInterval(timer)
  }, [hasRunningJobs, refresh, notify])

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
  const runningCount = state.jobs.filter((j) => j.status === "running").length
  const totalCrossPlatformAudience = SOCIAL_CHANNEL_PLATFORMS.reduce(
    (sum, p) => sum + (state.channels[p]?.followerCount ?? 0),
    0
  )
  const audienceBreakdown = SOCIAL_CHANNEL_PLATFORMS.map((p) => {
    const c = state.channels[p]?.followerCount
    return `${p.toUpperCase()} ${c !== undefined ? formatNumber(c) : "—"}`
  }).join(" · ")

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
            className={`nav-tab ${view === "performance" ? "active" : ""}`}
            onClick={() => setView("performance")}
          >
            <span className="tab-num">02</span>
            <span>Performance</span>
            <span className="tab-badge">{formatNumber(s.totalViews)}</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${view === "growth" ? "active" : ""}`}
            onClick={() => setView("growth")}
          >
            <span className="tab-num">03</span>
            <span>Growth &amp; Ideas</span>
            <span className={`tab-badge ${s.readyToShipCount > 0 ? "alert" : ""}`}>
              {state.growth.ideas.length}
            </span>
          </button>
        </nav>

        <div className="rail-actions">
          {runningCount > 0 && (
            <span className="tab-badge live">
              ● {runningCount} ENGINE JOB{runningCount > 1 ? "S" : ""} RUNNING
            </span>
          )}
          <div style={{ display: "inline-flex", gap: 4 }}>
            {SOCIAL_CHANNEL_PLATFORMS.map((code) => {
              const ch = state.channels[code]
              const pm = PLATFORM_META[code]
              return (
                <button
                  key={code}
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setChannelHubPlatform(code)}
                  title={`${pm.name} (${ch.handle}) · ${ch.apiConfigured ? "API Connected" : "Manual / oEmbed"}`}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: ch.apiConfigured
                        ? "var(--accent-lime)"
                        : ch.followerCount !== undefined || ch.posts.length > 0
                          ? pm.color
                          : "var(--ink-muted)",
                      display: "inline-block",
                    }}
                  />
                  <span>
                    {pm.short}
                    {ch.followerCount !== undefined ? ` ${formatNumber(ch.followerCount)}` : ""}
                  </span>
                </button>
              )
            })}
          </div>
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
            className="btn btn-primary btn-sm"
            onClick={() => setShowNewModal(true)}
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
          <span className="telemetry-sub">Rendered MP4s awaiting publish</span>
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
          onClick={() => setChannelHubPlatform("yt")}
          title="Click to open YT · TT · IG · FB Channel Hub"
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
          onClick={() => setShowCostRatesModal(true)}
          title="Click to configure video cost calculation rates & currency"
        >
          <span className="telemetry-label">
            Total Cost ({state.costRates.mode === "api-only" ? "API" : "Full"})
          </span>
          <span className="telemetry-value amber">
            {formatCost(state.growth.costSummary.totalCostUsd, state.costRates)}
          </span>
          <span className="telemetry-sub">
            {formatCost(state.growth.costSummary.avgCostPerVideoUsd, state.costRates)}/vid · API{" "}
            {formatCost(state.growth.costSummary.totalApiOnlyUsd, state.costRates)}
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
          onOpenMetricModal={(project) => setMetricTarget({ project })}
          onOpenNewModal={() => setShowNewModal(true)}
        />
      )}

      {view === "performance" && (
        <PerformanceView
          projects={state.projects}
          growth={state.growth}
          costRates={state.costRates}
          onSelectProject={setSelectedProjectId}
          onOpenMetricModal={(project, platform) => setMetricTarget({ project, platform })}
          onOpenCostRates={() => setShowCostRatesModal(true)}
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

      {/* Inspector Drawer */}
      {selectedProject && (
        <ProjectDrawer
          project={selectedProject}
          jobs={state.jobs}
          costRates={state.costRates}
          onClose={() => setSelectedProjectId(null)}
          onUpdate={handleUpdateProject}
          onUpdateCost={handleUpdateProjectCost}
          onLogTokens={handleLogProjectTokens}
          onDeleteTokenEvent={handleDeleteProjectTokenEvent}
          onOpenCostRates={() => setShowCostRatesModal(true)}
          onDeleteDraft={handleDeleteDraft}
          onRunAction={handleRunAction}
          onOpenMetricModal={(project, platform) => setMetricTarget({ project, platform })}
          onSyncYouTube={handleSyncYouTube}
        />
      )}

      {/* New Project Modal */}
      {showNewModal && (
        <NewProjectModal
          styles={state.styles}
          onClose={() => setShowNewModal(false)}
          onSubmit={async (payload) => {
            const { id, state: next } = await api.createProject(payload)
            setState(next)
            setSelectedProjectId(id)
            notify(
              payload.scaffold
                ? `Created "${id}" and started bun run generate`
                : `Created draft "${id}"`
            )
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

      {/* Multi-Channel Social Hub Modal (YT, TT, IG, FB) */}
      {channelHubPlatform && (
        <ChannelHubModal
          channels={state.channels}
          initialPlatform={channelHubPlatform}
          projects={state.projects}
          syncing={syncingChannels}
          onClose={() => setChannelHubPlatform(null)}
          onSyncChannel={handleSyncChannel}
          onSyncAll={handleSyncAllChannels}
          onUpdateProfile={handleUpdateChannelProfile}
          onAddPost={handleAddChannelPost}
          onLinkPost={handleLinkChannelPost}
          onImportPost={handleImportChannelPost}
          onSelectProject={setSelectedProjectId}
          onRefreshState={refresh}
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

      {toast && (
        <div className={`toast-bar ${toast.isError ? "error" : ""}`}>{toast.text}</div>
      )}
    </>
  )
}
