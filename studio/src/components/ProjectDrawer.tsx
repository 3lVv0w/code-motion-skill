import React, { useEffect, useState } from "react"
import {
  combineLocalDateAndTime,
  formatShortSlotLabel,
  getProjectCalendarSlot,
  splitIsoToLocalDateTime,
} from "../../lib/calendar"
import type {
  AiCostProvider,
  CloudSyncStatusPayload,
  CostRates,
  CustomCostCategory,
  CustomCostItem,
  EngineActionId,
  EngineJob,
  MusicCostProvider,
  PlatformCode,
  ProjectCostOverride,
  ProjectRecord,
  RemotionStudioStatus,
  ReviewChecklist,
  StudioSettings,
  TokenUsageEvent,
  TokenUsageProvider,
  TokenUsageStage,
  VoiceCostEngine,
  WorkflowStatus,
} from "../../lib/types"
import { ALL_PLATFORMS, PLATFORM_META, WORKFLOW_COLUMNS } from "../../lib/types"
import { formatCost, formatNumber, formatTokens, mediaUrl } from "../api"
import { RemotionPreview } from "./RemotionPreview"
import type { SettingsTabId } from "./SettingsModal"
import { SnapshotSparkline } from "./SparkCharts"

interface Props {
  project: ProjectRecord
  jobs: EngineJob[]
  costRates: CostRates
  settings: StudioSettings
  cloudSync: CloudSyncStatusPayload
  remotionStudio: RemotionStudioStatus
  remotionStudioBusy: boolean
  onStartRemotionStudio: () => Promise<void>
  onStopRemotionStudio: () => Promise<void>
  onOpenSettings: (tab?: SettingsTabId) => void
  onPushCloudSync: (projectId: string) => Promise<{
    uploaded: number
    skipped: number
    failed: number
    bytesTransferred: number
    dryRun: boolean
  }>
  onClose: () => void
  onUpdate: (id: string, patch: Record<string, unknown>) => Promise<void>
  onUpdateCost: (
    id: string,
    patch: Partial<ProjectCostOverride> & { reset?: boolean }
  ) => Promise<void>
  onLogTokens: (id: string, payload: Partial<TokenUsageEvent>) => Promise<void>
  onDeleteTokenEvent: (id: string, eventId: string) => Promise<void>
  onOpenCostRates: () => void
  onDeleteDraft: (id: string) => Promise<void>
  onRunAction: (
    id: string,
    action: EngineActionId,
    extra?: { topic?: string; style?: string; lang?: string; series?: string; episode?: number }
  ) => Promise<void>
  onOpenMetricModal: (project: ProjectRecord, platform?: PlatformCode) => void
  onOpenScheduleModal: (project: ProjectRecord) => void
  onSyncYouTube: (id: string, urlOrId?: string) => Promise<void>
}

const CHECKLIST_LABELS: Array<{ key: keyof ReviewChecklist; label: string }> = [
  { key: "hook3s", label: "0–3s Visual & Spoken Hook" },
  { key: "lintClean", label: "Still Lint / Safe Zones Clean" },
  { key: "audioNormalized", label: "Audio & Voice Mix (-14 LUFS)" },
  { key: "captionsSynced", label: "Kinetic Captions / SRT Verified" },
  { key: "thumbnailReady", label: "Thumbnail & Vertical Cover Ready" },
  { key: "ctaAndSeries", label: "CTA, Poll & Series Cliffhanger" },
  { key: "syntheticDisclosureReviewed", label: "YT Synthetic Media Disclosure Checked" },
  { key: "originalVoiceAndScript", label: "Human Script & Non-Generic Voiceover" },
  { key: "channelUnique", label: "Unique to Target Channel (no cross-channel duplicate upload)" },
]

export function ProjectDrawer({
  project,
  jobs,
  costRates,
  settings,
  cloudSync,
  remotionStudio,
  remotionStudioBusy,
  onStartRemotionStudio,
  onStopRemotionStudio,
  onOpenSettings,
  onPushCloudSync,
  onClose,
  onUpdate,
  onUpdateCost,
  onLogTokens,
  onDeleteTokenEvent,
  onOpenCostRates,
  onDeleteDraft,
  onRunAction,
  onOpenMetricModal,
  onOpenScheduleModal,
  onSyncYouTube,
}: Props) {
  const resolveInitialMonitorMode = (): "live" | "mp4" | "studio" => {
    const pref = settings.remotion.defaultMonitorMode
    if (pref === "mp4" && project.media.mp4s.length === 0) return "live"
    return pref
  }
  const [tab, setTab] = useState<"review" | "workflow" | "performance" | "cost">("review")
  const [monitorMode, setMonitorMode] = useState<"live" | "mp4" | "studio">(resolveInitialMonitorMode)
  const [studioEmbedComp, setStudioEmbedComp] = useState<"base" | "vertical">("vertical")
  const [activeMp4Index, setActiveMp4Index] = useState(0)
  const [pushingCloud, setPushingCloud] = useState(false)
  const [notes, setNotes] = useState(project.notes)
  const [hookText, setHookText] = useState(project.hookText ?? "")
  const [series, setSeries] = useState(project.series ?? "")
  const [priority, setPriority] = useState(project.priority)
  const [savingNotes, setSavingNotes] = useState(false)
  const initialSlotSplit = splitIsoToLocalDateTime(project.scheduledAt ?? project.targetDate)
  const [schedDate, setSchedDate] = useState(initialSlotSplit?.dateKey ?? "")
  const [schedTime, setSchedTime] = useState(initialSlotSplit?.timeHHmm ?? "19:00")
  const [schedPlatforms, setSchedPlatforms] = useState<PlatformCode[]>(
    project.scheduledPlatforms?.length ? project.scheduledPlatforms : project.targetPlatforms
  )
  const [schedNotes, setSchedNotes] = useState(project.scheduleNotes ?? "")
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [ytSyncUrl, setYtSyncUrl] = useState(project.performance.yt?.url ?? "")
  const [syncingYt, setSyncingYt] = useState(false)

  // Per-video cost override form state
  const [voiceEngineOv, setVoiceEngineOv] = useState<VoiceCostEngine>(
    project.cost.override?.voiceEngine ?? "auto"
  )
  const [voiceRunsOv, setVoiceRunsOv] = useState(String(project.cost.override?.voiceRuns ?? 1))
  const [musicProviderOv, setMusicProviderOv] = useState<MusicCostProvider>(
    project.cost.override?.musicProvider ?? "auto"
  )
  const [musicRunsOv, setMusicRunsOv] = useState(String(project.cost.override?.musicRuns ?? 1))
  const [aiProviderOv, setAiProviderOv] = useState<AiCostProvider>(
    project.cost.override?.aiProvider ?? "auto"
  )
  const [aiIterationsOv, setAiIterationsOv] = useState(
    project.cost.override?.aiIterations != null
      ? String(project.cost.override.aiIterations)
      : ""
  )
  const [aiCostOv, setAiCostOv] = useState(
    project.cost.override?.aiCostOverrideUsd !== undefined &&
      project.cost.override?.aiCostOverrideUsd !== null
      ? String(project.cost.override.aiCostOverrideUsd)
      : ""
  )
  const [renderCostOv, setRenderCostOv] = useState(
    project.cost.override?.renderCostOverrideUsd !== undefined &&
      project.cost.override?.renderCostOverrideUsd !== null
      ? String(project.cost.override.renderCostOverrideUsd)
      : ""
  )
  const [savingCost, setSavingCost] = useState(false)
  const [customLabel, setCustomLabel] = useState("")
  const [customCategory, setCustomCategory] = useState<CustomCostCategory>("ads")
  const [customAmount, setCustomAmount] = useState("")
  const [customNotes, setCustomNotes] = useState("")
  // Token log form state
  const [tokStage, setTokStage] = useState<TokenUsageStage>("visuals")
  const [tokProvider, setTokProvider] = useState<TokenUsageProvider>("anthropic")
  const [tokModel, setTokModel] = useState("claude-sonnet-4-20250514")
  const [tokIn, setTokIn] = useState("")
  const [tokOut, setTokOut] = useState("")
  const [tokCached, setTokCached] = useState("")
  const [tokNotes, setTokNotes] = useState("")
  const [savingTokens, setSavingTokens] = useState(false)

  useEffect(() => {
    setActiveMp4Index(0)
    setMonitorMode(resolveInitialMonitorMode())
    setNotes(project.notes)
    setHookText(project.hookText ?? "")
    setSeries(project.series ?? "")
    setPriority(project.priority)
    const nextSlot = splitIsoToLocalDateTime(project.scheduledAt ?? project.targetDate)
    setSchedDate(nextSlot?.dateKey ?? "")
    setSchedTime(nextSlot?.timeHHmm ?? "19:00")
    setSchedPlatforms(
      project.scheduledPlatforms?.length ? project.scheduledPlatforms : project.targetPlatforms
    )
    setSchedNotes(project.scheduleNotes ?? "")
    setYtSyncUrl(project.performance.yt?.url ?? "")
    setVoiceEngineOv(project.cost.override?.voiceEngine ?? "auto")
    setVoiceRunsOv(String(project.cost.override?.voiceRuns ?? 1))
    setMusicProviderOv(project.cost.override?.musicProvider ?? "auto")
    setMusicRunsOv(String(project.cost.override?.musicRuns ?? 1))
    setAiProviderOv(project.cost.override?.aiProvider ?? "auto")
    setAiIterationsOv(
      project.cost.override?.aiIterations != null
        ? String(project.cost.override.aiIterations)
        : ""
    )
    setAiCostOv(
      project.cost.override?.aiCostOverrideUsd !== undefined &&
        project.cost.override?.aiCostOverrideUsd !== null
        ? String(project.cost.override.aiCostOverrideUsd)
        : ""
    )
    setRenderCostOv(
      project.cost.override?.renderCostOverrideUsd !== undefined &&
        project.cost.override?.renderCostOverrideUsd !== null
        ? String(project.cost.override.renderCostOverrideUsd)
        : ""
    )
  }, [project.id, project.cost.override, project.scheduledAt, project.targetDate, project.scheduleNotes])

  const handleSaveCostOverrides = async () => {
    setSavingCost(true)
    try {
      await onUpdateCost(project.id, {
        voiceEngine: voiceEngineOv,
        voiceRuns: Math.max(0, Number(voiceRunsOv) || 0),
        musicProvider: musicProviderOv,
        musicRuns: Math.max(0, Number(musicRunsOv) || 0),
        aiProvider: aiProviderOv,
        aiIterations: aiIterationsOv.trim() !== "" ? Number(aiIterationsOv) : null,
        aiCostOverrideUsd: aiCostOv.trim() !== "" ? Number(aiCostOv) : null,
        renderCostOverrideUsd: renderCostOv.trim() !== "" ? Number(renderCostOv) : null,
      })
    } finally {
      setSavingCost(false)
    }
  }

  const handleAddCustomExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    const label = customLabel.trim()
    const amountUsd = Number(customAmount)
    if (!label || !Number.isFinite(amountUsd) || amountUsd < 0) return
    setSavingCost(true)
    try {
      const nextItems: CustomCostItem[] = [
        ...project.cost.customItems,
        {
          id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          label,
          category: customCategory,
          amountUsd,
          notes: customNotes.trim() || undefined,
        },
      ]
      await onUpdateCost(project.id, { customItems: nextItems })
      setCustomLabel("")
      setCustomAmount("")
      setCustomNotes("")
    } finally {
      setSavingCost(false)
    }
  }

  const handleRemoveCustomExpense = async (itemId: string) => {
    setSavingCost(true)
    try {
      const nextItems = project.cost.customItems.filter((item) => item.id !== itemId)
      await onUpdateCost(project.id, { customItems: nextItems })
    } finally {
      setSavingCost(false)
    }
  }

  const handleLogTokenSession = async (e: React.FormEvent) => {
    e.preventDefault()
    const inputTokens = Math.max(0, Math.round(Number(tokIn) || 0))
    const outputTokens = Math.max(0, Math.round(Number(tokOut) || 0))
    const cachedInputTokens = Math.max(0, Math.round(Number(tokCached) || 0))
    if (inputTokens === 0 && outputTokens === 0 && cachedInputTokens === 0) return
    setSavingTokens(true)
    try {
      await onLogTokens(project.id, {
        source: "manual",
        stage: tokStage,
        provider: tokProvider,
        model: tokModel.trim() || "unknown",
        inputTokens,
        outputTokens,
        cachedInputTokens,
        notes: tokNotes.trim() || undefined,
      })
      setTokIn("")
      setTokOut("")
      setTokCached("")
      setTokNotes("")
    } finally {
      setSavingTokens(false)
    }
  }

  const projectJobs = jobs.filter((j) => j.projectId === project.id)
  const runningProjectJobs = projectJobs.filter((j) => j.status === "running")
  const bakingAudio = runningProjectJobs.some((j) => j.action === "render-audio")
  const activeMp4 = project.media.mp4s[activeMp4Index] ?? project.media.mp4s[0]
  const remotionCompId =
    studioEmbedComp === "vertical" && window.VIDEOS?.[`${project.id}-vertical`]
      ? `${project.id}-vertical`
      : project.id
  const remotionStudioDeepLink = `${remotionStudio.url}/${encodeURIComponent(remotionCompId)}`
  const projectCloudMeta = cloudSync.syncedProjects[project.id]

  const handleProjectCloudPush = async () => {
    if (!cloudSync.configured) {
      onOpenSettings("cloud")
      return
    }
    setPushingCloud(true)
    try {
      await onPushCloudSync(project.id)
    } finally {
      setPushingCloud(false)
    }
  }

  const toggleCheck = async (key: keyof ReviewChecklist) => {
    await onUpdate(project.id, {
      checklist: { [key]: !project.checklist[key] },
    })
  }

  const saveBrief = async () => {
    setSavingNotes(true)
    try {
      await onUpdate(project.id, {
        notes,
        hookText: hookText.trim() || null,
        series: series.trim() || null,
        priority,
      })
    } finally {
      setSavingNotes(false)
    }
  }

  const toggleSchedPlatform = (code: PlatformCode) => {
    setSchedPlatforms((prev) =>
      prev.includes(code) ? prev.filter((p) => p !== code) : [...prev, code]
    )
  }

  const saveScheduleSlot = async (promoteToScheduled = true) => {
    setSavingSchedule(true)
    try {
      if (!schedDate.trim()) {
        await onUpdate(project.id, {
          scheduledAt: null,
          targetDate: null,
          scheduledPlatforms: null,
          scheduleNotes: null,
        })
      } else {
        const iso = combineLocalDateAndTime(schedDate.trim(), schedTime || "19:00")
        await onUpdate(project.id, {
          ...(promoteToScheduled && project.status !== "published" ? { status: "scheduled" } : {}),
          scheduledAt: iso,
          targetDate: schedDate.trim(),
          scheduledPlatforms: schedPlatforms.length > 0 ? schedPlatforms : project.targetPlatforms,
          scheduleNotes: schedNotes.trim() || null,
        })
      }
    } finally {
      setSavingSchedule(false)
    }
  }

  const calSlot = getProjectCalendarSlot(project)

  const handleYtSync = async () => {
    setSyncingYt(true)
    try {
      await onSyncYouTube(project.id, ytSyncUrl.trim() || undefined)
    } finally {
      setSyncingYt(false)
    }
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 11, color: "var(--accent-signal)", fontWeight: 600 }}>
                {project.id}
              </span>
              <span className={`pill ${project.wave === "Wave E" ? "wave-e" : ""}`}>
                {project.wave}
              </span>
              <span className="pill">{project.styleName}</span>
              <span className="pill">{project.lang.toUpperCase()}</span>
              {project.durationSec && <span className="pill">{project.durationSec}s</span>}
              <span className={`pill ${project.cost.totalUsd > 0 ? "amber" : "lime"}`}>
                {formatCost(project.cost.totalUsd, costRates, { zeroLabel: "FREE", compact: true })}
              </span>
              {calSlot && (
                <span
                  className={`pill ${
                    calSlot.isOverdue
                      ? "signal"
                      : project.status === "scheduled"
                        ? "violet"
                        : project.status === "published"
                          ? "lime"
                          : ""
                  }`}
                >
                  {calSlot.isOverdue ? "OVERDUE · " : project.status === "scheduled" ? "SCHED · " : ""}
                  {formatShortSlotLabel(calSlot.iso)}
                </span>
              )}
            </div>
            <h2 className="drawer-title">{project.title}</h2>
          </div>

          <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-violet btn-sm"
              onClick={() => onOpenScheduleModal(project)}
            >
              {project.scheduledAt ? "Reschedule" : "Schedule"}
            </button>
            <button
              type="button"
              className="btn btn-lime btn-sm"
              onClick={() => onOpenMetricModal(project)}
            >
              + Log Metrics
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              CLOSE
            </button>
          </div>
        </div>

        {/* Status switcher strip */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${WORKFLOW_COLUMNS.length}, 1fr)`,
            borderBottom: "1px solid var(--border-hairline)",
            background: "var(--bg-inset)",
          }}
        >
          {WORKFLOW_COLUMNS.map((col) => {
            const active = project.status === col.id
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => void onUpdate(project.id, { status: col.id })}
                style={{
                  border: "none",
                  borderRight: "1px solid var(--border-hairline)",
                  borderBottom: active ? `2px solid ${col.accent}` : "2px solid transparent",
                  background: active ? "rgba(255,255,255,0.05)" : "transparent",
                  padding: "9px 8px",
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: active ? col.accent : "var(--ink-muted)",
                }}
              >
                {col.label}
              </button>
            )
          })}
        </div>

        <div className="drawer-tabs">
          <button
            type="button"
            className={`drawer-tab ${tab === "review" ? "active" : ""}`}
            onClick={() => setTab("review")}
          >
            01 Review &amp; Media ({project.media.mp4s.length})
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === "workflow" ? "active" : ""}`}
            onClick={() => setTab("workflow")}
          >
            02 Engine &amp; QA ({Object.values(project.checklist).filter(Boolean).length}/{CHECKLIST_LABELS.length})
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === "performance" ? "active" : ""}`}
            onClick={() => setTab("performance")}
          >
            03 Performance ({formatNumber(project.totals.views)} views)
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === "cost" ? "active" : ""}`}
            onClick={() => setTab("cost")}
          >
            04 Cost &amp; Tokens ({formatCost(project.cost.totalUsd, costRates, { zeroLabel: "FREE", compact: true })})
          </button>
        </div>

        <div className="drawer-content">
          {runningProjectJobs.length > 0 && (
            <div className="job-progress-banner">
              {runningProjectJobs.map((job) => {
                const pct = job.progress?.pct ?? 0
                return (
                  <div key={job.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 11,
                      }}
                    >
                      <span style={{ color: "var(--accent-cyan)", fontWeight: 600 }}>
                        ● {job.progress?.label ?? `Running ${job.action}...`}
                      </span>
                      <span
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontVariantNumeric: "tabular-nums",
                          color: "var(--ink-primary)",
                          fontWeight: 600,
                        }}
                      >
                        {job.progress ? `${pct}%` : "WORKING"}
                      </span>
                    </div>
                    <div className="job-progress-track">
                      <div
                        className={`job-progress-fill ${job.progress ? "" : "indeterminate"}`}
                        style={{ width: job.progress ? `${pct}%` : "35%" }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {tab === "review" && (
            <>
              {/* Broadcast Video Monitor */}
              <div className="monitor-stage">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                    paddingBottom: 8,
                    borderBottom: "1px solid var(--border-hairline)",
                  }}
                >
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${monitorMode === "live" ? "btn-lime" : "btn-ghost"}`}
                      onClick={() => setMonitorMode("live")}
                      title="Live @remotion/player canvas preview without rendering MP4"
                    >
                      Live Player
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${monitorMode === "mp4" ? "btn-primary" : "btn-ghost"}`}
                      onClick={() => setMonitorMode("mp4")}
                    >
                      Rendered MP4 ({project.media.mp4s.length})
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${monitorMode === "studio" ? "btn-primary" : "btn-ghost"}`}
                      onClick={() => setMonitorMode("studio")}
                      title="Full Remotion Studio timeline & props inspector"
                    >
                      Remotion Studio
                      {remotionStudio.status === "running" ? ` :${remotionStudio.port}` : ""}
                    </button>
                  </div>

                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {project.media.storyboard && (
                      <a
                        className="btn btn-ghost btn-sm"
                        href={mediaUrl(project.media.storyboard)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Storyboard ↗
                      </a>
                    )}
                    {project.media.explainer && (
                      <a
                        className="btn btn-ghost btn-sm"
                        href={mediaUrl(project.media.explainer)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Explainer ↗
                      </a>
                    )}
                    {remotionStudio.status === "running" && (
                      <a
                        className="btn btn-ghost btn-sm"
                        href={remotionStudioDeepLink}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Studio Tab ↗
                      </a>
                    )}
                  </div>
                </div>

                {monitorMode === "live" && (
                  <RemotionPreview
                    projectId={project.id}
                    defaultLoop={settings.remotion.loopLivePreview}
                    bakingAudio={bakingAudio}
                    onBakeAudio={() => void onRunAction(project.id, "render-audio")}
                  />
                )}

                {monitorMode === "mp4" && (
                  <>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      {project.media.mp4s.length > 0 ? (
                        project.media.mp4s.map((m, idx) => (
                          <button
                            key={m.relPath}
                            type="button"
                            className={`btn btn-sm ${idx === activeMp4Index ? "btn-primary" : "btn-ghost"}`}
                            onClick={() => setActiveMp4Index(idx)}
                          >
                            {m.aspect} · {m.sizeMB} MB
                          </button>
                        ))
                      ) : (
                        <span style={{ fontSize: 11, color: "var(--ink-muted)" }}>
                          No rendered MP4 yet — switch to Live Player or run Render in Engine tab
                        </span>
                      )}
                    </div>

                    {activeMp4 ? (
                      <div className="monitor-video-wrap">
                        <video
                          key={activeMp4.relPath}
                          src={mediaUrl(activeMp4.relPath)}
                          controls
                          preload="metadata"
                        />
                      </div>
                    ) : (
                      <div
                        style={{
                          padding: "36px 20px",
                          textAlign: "center",
                          color: "var(--ink-muted)",
                          border: "1px dashed var(--border-hairline)",
                        }}
                      >
                        No local `.mp4` found in `{project.dirPath ?? `projects/${project.id}`}/out/`.
                      </div>
                    )}
                  </>
                )}

                {monitorMode === "studio" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span
                          className={`pill ${
                            remotionStudio.status === "running"
                              ? "lime"
                              : remotionStudio.status === "starting"
                                ? "wave-d"
                                : remotionStudio.status === "error"
                                  ? "signal"
                                  : ""
                          }`}
                        >
                          {remotionStudio.status.toUpperCase()}
                          {remotionStudio.external ? " (EXTERNAL)" : ""}
                        </span>
                        <button
                          type="button"
                          className={`btn btn-sm ${studioEmbedComp === "vertical" ? "btn-primary" : "btn-ghost"}`}
                          onClick={() => setStudioEmbedComp("vertical")}
                        >
                          9:16 Comp
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${studioEmbedComp === "base" ? "btn-primary" : "btn-ghost"}`}
                          onClick={() => setStudioEmbedComp("base")}
                        >
                          Base Comp
                        </button>
                      </div>

                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {remotionStudio.status === "running" ? (
                          <>
                            <a
                              className="btn btn-lime btn-sm"
                              href={remotionStudioDeepLink}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Open Full Studio ↗
                            </a>
                            {!remotionStudio.external && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                disabled={remotionStudioBusy}
                                onClick={() => void onStopRemotionStudio()}
                              >
                                Stop Server
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-lime btn-sm"
                            disabled={remotionStudioBusy || remotionStudio.status === "starting"}
                            onClick={() => void onStartRemotionStudio()}
                          >
                            {remotionStudio.status === "starting" || remotionStudioBusy
                              ? "Starting Remotion Studio..."
                              : `Launch Remotion Studio (:${remotionStudio.port})`}
                          </button>
                        )}
                      </div>
                    </div>

                    {remotionStudio.status === "running" ? (
                      <div className="remotion-embed-wrap">
                        <iframe
                          key={remotionStudioDeepLink}
                          src={remotionStudioDeepLink}
                          title={`Remotion Studio — ${remotionCompId}`}
                          className="remotion-embed-frame"
                        />
                      </div>
                    ) : (
                      <div
                        style={{
                          padding: "26px 18px",
                          textAlign: "center",
                          color: "var(--ink-muted)",
                          border: "1px dashed var(--border-hairline)",
                          borderRadius: 4,
                          fontSize: 12,
                        }}
                      >
                        <div style={{ color: "var(--ink-secondary)", fontWeight: 600, marginBottom: 6 }}>
                          {remotionStudio.status === "starting"
                            ? `Booting Remotion Studio on port ${remotionStudio.port}...`
                            : "Remotion Studio is not running"}
                        </div>
                        <div>
                          Click <strong>Launch Remotion Studio</strong> to start{" "}
                          <code>remotion studio src/index.ts --port {remotionStudio.port}</code> with full
                          timeline scrubbing, live props editing, and hot reload.
                        </div>
                        {remotionStudio.error && (
                          <div style={{ color: "var(--accent-signal)", marginTop: 8 }}>
                            {remotionStudio.error}
                          </div>
                        )}
                      </div>
                    )}

                    {remotionStudio.logs.length > 0 && remotionStudio.status !== "running" && (
                      <div className="terminal-box">{remotionStudio.logs.slice(-15).join("\n")}</div>
                    )}
                  </div>
                )}
              </div>

              {/* Thumbnails & Proof Stills */}
              {(project.media.thumbnail || project.media.coverVertical || project.media.stills.length > 0) && (
                <div className="section-card">
                  <div className="section-heading">
                    <span>Thumbnails &amp; Proof Stills</span>
                    {project.media.lintSheet && (
                      <a
                        href={mediaUrl(project.media.lintSheet)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-ghost btn-sm"
                      >
                        Lint Contact Sheet ↗
                      </a>
                    )}
                  </div>
                  <div className="stills-strip">
                    {project.media.thumbnail && (
                      <a
                        className="still-thumb"
                        href={mediaUrl(project.media.thumbnail)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img src={mediaUrl(project.media.thumbnail)} alt="16:9 thumbnail" />
                        <span>16:9 Thumbnail</span>
                      </a>
                    )}
                    {project.media.coverVertical && (
                      <a
                        className="still-thumb"
                        href={mediaUrl(project.media.coverVertical)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img src={mediaUrl(project.media.coverVertical)} alt="9:16 cover" />
                        <span>9:16 Vertical Cover</span>
                      </a>
                    )}
                    {project.media.stills.slice(0, 10).map((s) => (
                      <a
                        key={s.relPath}
                        className="still-thumb"
                        href={mediaUrl(s.relPath)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img src={mediaUrl(s.relPath)} alt={s.name} loading="lazy" />
                        <span>{s.name}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Narration & Hook Beats */}
              <div className="section-card">
                <div className="section-heading">
                  <span>Hook &amp; Narration Script ({project.beats.length} beats)</span>
                  <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>
                    {project.dirPath ?? "draft-only"}
                  </span>
                </div>
                {project.hookText && (
                  <div className="idea-hook">
                    <strong style={{ fontStyle: "normal", color: "var(--accent-cyan)" }}>
                      0–3s HOOK:{" "}
                    </strong>
                    {project.hookText}
                  </div>
                )}
                {project.beats.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {project.beats.map((b, i) => (
                      <div
                        key={i}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "62px 1fr",
                          gap: 10,
                          padding: "7px 10px",
                          background: "var(--bg-inset)",
                          border: "1px solid var(--border-hairline)",
                          borderRadius: 2,
                        }}
                      >
                        <span style={{ color: "var(--accent-amber)", fontSize: 11 }}>
                          {typeof b.start === "number" ? `${b.start.toFixed(1)}s` : `B${i + 1}`}
                        </span>
                        <div>
                          {b.chapter && (
                            <div style={{ fontSize: 10, color: "var(--ink-muted)", textTransform: "uppercase" }}>
                              {b.chapter}
                            </div>
                          )}
                          <div style={{ fontSize: 12, color: "var(--ink-primary)" }}>{b.text}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    No narration.json beats detected yet. Add a hook &amp; notes in the Workflow tab or scaffold with <code>bun run generate</code>.
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "workflow" && (
            <>
              {/* 9-Point Pre-Publish & YouTube Policy QA Checklist */}
              <div className="section-card">
                <div className="section-heading">
                  <span>Pre-Publish Quality Gate</span>
                  <span className="pill lime">
                    {Object.values(project.checklist).filter(Boolean).length} / {CHECKLIST_LABELS.length} PASSED
                  </span>
                </div>
                <div className="checklist-grid">
                  {CHECKLIST_LABELS.map((item) => {
                    const checked = project.checklist[item.key]
                    return (
                      <label
                        key={item.key}
                        className={`check-row ${checked ? "checked" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => void toggleCheck(item.key)}
                        />
                        <span>{item.label}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              {/* Core Engine Actions */}
              <div className="section-card">
                <div className="section-heading">
                  <span>code-motion-skill Engine Commands</span>
                  <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>
                    Runs in examples/tutorial
                  </span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {project.source === "draft-only" && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        void onRunAction(project.id, "generate", {
                          topic: project.topic,
                          style: project.style,
                          lang: project.lang,
                          series: project.series,
                          episode: project.episode,
                        })
                      }
                    >
                      Scaffold Project (generate)
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onRunAction(project.id, "render-vertical")}
                  >
                    Render 9:16 MP4
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onRunAction(project.id, "render-landscape")}
                  >
                    Render 16:9 MP4
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onRunAction(project.id, "render-audio")}
                    title="Synthesize procedural score WAV for live preview"
                  >
                    Bake Score WAV
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onRunAction(project.id, "lint-stills")}
                  >
                    Lint Stills
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onRunAction(project.id, "thumbnail")}
                  >
                    Thumbnails (--variants)
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onRunAction(project.id, "voiceover")}
                  >
                    Voiceover Beats
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onRunAction(project.id, "captions")}
                  >
                    Captions (.srt)
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onRunAction(project.id, "tiktok-kit")}
                  >
                    Export TikTok Kit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    title="Upload rendered 9:16 MP4 draft to TikTok Creator Inbox via Content Posting API"
                    onClick={() => void onRunAction(project.id, "tiktok-inbox")}
                  >
                    Send to TikTok Inbox
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onRunAction(project.id, "schedule-dry-run")}
                  >
                    Schedule Dry-Run
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${cloudSync.configured ? "btn-lime" : "btn-ghost"}`}
                    disabled={pushingCloud || project.source === "draft-only"}
                    onClick={() => void handleProjectCloudPush()}
                    title={
                      cloudSync.configured
                        ? `Upload this project's source & media to ${cloudSync.provider.toUpperCase()}`
                        : "Configure Cloud Storage Sync in Settings"
                    }
                  >
                    {pushingCloud
                      ? "Syncing..."
                      : cloudSync.configured
                        ? `Cloud Push (${cloudSync.provider.toUpperCase()}) ↑`
                        : "Setup Cloud Sync"}
                  </button>
                </div>

                {projectCloudMeta && (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                      padding: "8px 10px",
                      background: "var(--bg-inset)",
                      border: "1px solid var(--border-hairline)",
                      borderRadius: 4,
                      fontSize: 11,
                    }}
                  >
                    <span>
                      <span className="pill lime" style={{ marginRight: 6 }}>
                        CLOUD SYNCED
                      </span>
                      {projectCloudMeta.fileCount} files ·{" "}
                      {(projectCloudMeta.bytes / (1024 * 1024)).toFixed(1)} MB ·{" "}
                      {new Date(projectCloudMeta.lastSyncedAt).toLocaleString()}
                    </span>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {projectCloudMeta.publicUrls.slice(0, 3).map((u) => (
                        <a key={u} href={u} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                          {u.split("/").pop()} ↗
                        </a>
                      ))}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onOpenSettings("cloud")}
                      >
                        Cloud Settings
                      </button>
                    </div>
                  </div>
                )}

                {projectJobs.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {projectJobs.slice(0, 3).map((job) => (
                      <div key={job.id} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, gap: 8 }}>
                          <code>{job.command}</code>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            {job.progress && (
                              <span
                                style={{
                                  fontFamily: "var(--font-mono)",
                                  fontSize: 10,
                                  color: "var(--accent-cyan)",
                                  fontVariantNumeric: "tabular-nums",
                                }}
                              >
                                {job.progress.pct}%
                                {job.progress.renderedFrames !== undefined && job.progress.totalFrames
                                  ? ` · ${job.progress.renderedFrames}/${job.progress.totalFrames}f`
                                  : ""}
                              </span>
                            )}
                            <span
                              className={`pill ${
                                job.status === "done"
                                  ? "lime"
                                  : job.status === "failed"
                                    ? "signal"
                                    : "wave-d"
                              }`}
                            >
                              {job.status}
                            </span>
                          </div>
                        </div>
                        {(job.status === "running" || job.progress) && (
                          <div className="job-progress-row">
                            <div className="job-progress-track">
                              <div
                                className={`job-progress-fill ${
                                  job.status === "done"
                                    ? "done"
                                    : job.status === "failed"
                                      ? "failed"
                                      : job.progress
                                        ? ""
                                        : "indeterminate"
                                }`}
                                style={{
                                  width:
                                    job.status === "done"
                                      ? "100%"
                                      : job.progress
                                        ? `${job.progress.pct}%`
                                        : "35%",
                                }}
                              />
                            </div>
                            {job.progress?.label && (
                              <div className="job-progress-label">{job.progress.label}</div>
                            )}
                          </div>
                        )}
                        <div className="terminal-box">{job.logs.slice(-40).join("\n")}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Content Schedule & Release Slot */}
              <div className="section-card" style={{ borderColor: "rgba(167,139,250,0.35)" }}>
                <div className="section-heading">
                  <span style={{ color: "var(--accent-violet)" }}>
                    Content Schedule &amp; Release Slot
                  </span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onOpenScheduleModal(project)}
                    >
                      Optimal Windows
                    </button>
                    <button
                      type="button"
                      className="btn btn-violet btn-sm"
                      disabled={savingSchedule}
                      onClick={() => void saveScheduleSlot(true)}
                    >
                      {savingSchedule ? "Saving..." : schedDate ? "Lock Schedule" : "Clear Slot"}
                    </button>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label>Release Date</label>
                    <input
                      type="date"
                      className="input"
                      value={schedDate}
                      onChange={(e) => setSchedDate(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Publish Time (Local)</label>
                    <input
                      type="time"
                      className="input"
                      value={schedTime}
                      onChange={(e) => setSchedTime(e.target.value)}
                    />
                  </div>
                  <div className="field full">
                    <label>Scheduled Channels</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {ALL_PLATFORMS.map((code) => {
                        const on = schedPlatforms.includes(code)
                        return (
                          <button
                            key={code}
                            type="button"
                            className={`btn btn-sm ${on ? "btn-lime" : "btn-ghost"}`}
                            onClick={() => toggleSchedPlatform(code)}
                          >
                            {PLATFORM_META[code].short}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <div className="field full">
                    <label>Distribution / Release Notes</label>
                    <input
                      className="input"
                      value={schedNotes}
                      onChange={(e) => setSchedNotes(e.target.value)}
                      placeholder="e.g. Pin A/B poll comment · Stagger TikTok +2h after YouTube Shorts"
                    />
                  </div>
                </div>
              </div>

              {/* Brief & Metadata Notes */}
              <div className="section-card">
                <div className="section-heading">
                  <span>Production Brief &amp; Notes</span>
                  <button
                    type="button"
                    className="btn btn-lime btn-sm"
                    disabled={savingNotes}
                    onClick={() => void saveBrief()}
                  >
                    {savingNotes ? "Saving..." : "Save Brief"}
                  </button>
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label>Series</label>
                    <input
                      className="input"
                      value={series}
                      onChange={(e) => setSeries(e.target.value)}
                      placeholder="My Series / Season 1"
                    />
                  </div>
                  <div className="field">
                    <label>Priority</label>
                    <select
                      className="select"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as "high" | "medium" | "low")}
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                  <div className="field full">
                    <label>0–3s Hook</label>
                    <input
                      className="input"
                      value={hookText}
                      onChange={(e) => setHookText(e.target.value)}
                      placeholder="Opening line that stops the scroll"
                    />
                  </div>
                  <div className="field full">
                    <label>Notes / Retention / CTA Plan</label>
                    <textarea
                      className="textarea"
                      rows={4}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Changes needed before publish, poll votes, follow-up episode ideas..."
                    />
                  </div>
                </div>

                {project.source === "draft-only" && (
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: "var(--accent-signal)", borderColor: "rgba(255,77,46,0.4)" }}
                      onClick={() => void onDeleteDraft(project.id)}
                    >
                      Delete Draft Idea
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "performance" && (
            <>
              <div className="section-card">
                <div className="section-heading">
                  <span>Aggregated Performance</span>
                  <SnapshotSparkline snapshots={project.snapshots} />
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: 10,
                  }}
                >
                  <div className="proof-metric-item">
                    <span>Total Views</span>
                    <span style={{ fontSize: 18 }}>{formatNumber(project.totals.views)}</span>
                  </div>
                  <div className="proof-metric-item lime">
                    <span>Followers Gained</span>
                    <span style={{ fontSize: 18 }}>
                      +{formatNumber(project.totals.followersGained)}
                    </span>
                  </div>
                  <div className="proof-metric-item">
                    <span>Followers / 1K</span>
                    <span style={{ fontSize: 18 }}>{project.totals.followersPer1k}</span>
                  </div>
                  <div className="proof-metric-item">
                    <span>Avg Watch %</span>
                    <span style={{ fontSize: 18 }}>
                      {project.totals.avgWatchPercent !== null
                        ? `${project.totals.avgWatchPercent}%`
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick YouTube Live Sync */}
              <div className="section-card">
                <div className="section-heading">
                  <span>YouTube Data API v3 Live Sync</span>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    className="input"
                    style={{ flex: 1 }}
                    placeholder="Paste YouTube Shorts/Video URL or 11-char ID..."
                    value={ytSyncUrl}
                    onChange={(e) => setYtSyncUrl(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-lime btn-sm"
                    disabled={syncingYt}
                    onClick={() => void handleYtSync()}
                  >
                    {syncingYt ? "Syncing..." : "Pull YT Stats"}
                  </button>
                </div>
              </div>

              {/* Per-Platform Ledger */}
              <div className="section-card">
                <div className="section-heading">
                  <span>Platform Breakdown</span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onOpenMetricModal(project)}
                  >
                    + Log / Edit Platform
                  </button>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {ALL_PLATFORMS.map((code) => {
                    const m = project.performance[code]
                    const meta = PLATFORM_META[code]
                    return (
                      <div
                        key={code}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          padding: "10px 12px",
                          background: "var(--bg-inset)",
                          border: "1px solid var(--border-hairline)",
                          borderRadius: 2,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 12, display: "flex", alignItems: "center", gap: 7 }}>
                            <span style={{ width: 7, height: 7, borderRadius: 1, background: meta.color, display: "inline-block" }} />
                            <span>{meta.name}</span>
                            {m?.source && (
                              <span className="pill">
                                {m.source}
                              </span>
                            )}
                          </div>
                          {m ? (
                            <div style={{ fontSize: 11, color: "var(--ink-secondary)", marginTop: 2 }}>
                              <strong>{formatNumber(m.views)}</strong> views ·{" "}
                              {formatNumber(m.likes)} likes · {formatNumber(m.comments)} cmts ·{" "}
                              <span style={{ color: "var(--accent-lime)" }}>
                                +{formatNumber(m.followersGained)} flw
                              </span>
                              {m.avgWatchPercent !== undefined && ` · ${m.avgWatchPercent}% watch`}
                              {m.ctrPercent !== undefined && ` · ${m.ctrPercent}% CTR`}
                            </div>
                          ) : (
                            <div style={{ fontSize: 11, color: "var(--ink-muted)" }}>
                              Not logged yet
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onOpenMetricModal(project, code)}
                        >
                          {m ? "Edit" : "Log"}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            </>
          )}

          {tab === "cost" && (
            <>
              {/* Cost KPI Summary */}
              <div className="section-card">
                <div className="section-heading">
                  <span>
                    Video Production Cost ({costRates.mode === "api-only" ? "Direct API Only" : "Full Production"})
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={onOpenCostRates}
                  >
                    Global Rate Card ({costRates.currency})
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                    gap: 10,
                  }}
                >
                  <div className="proof-metric-item">
                    <span>Total Cost</span>
                    <span style={{ fontSize: 18, color: "var(--accent-amber)" }}>
                      {formatCost(project.cost.totalUsd, costRates)}
                    </span>
                  </div>
                  <div className="proof-metric-item lime">
                    <span>Direct API Spend</span>
                    <span style={{ fontSize: 18 }}>
                      {formatCost(project.cost.apiOnlyUsd, costRates)}
                    </span>
                  </div>
                  <div className="proof-metric-item">
                    <span>Cost / Min</span>
                    <span style={{ fontSize: 18 }}>
                      {formatCost(project.cost.costPerMinuteUsd, costRates)}
                    </span>
                  </div>
                  <div className="proof-metric-item">
                    <span>Cost / 1K Views</span>
                    <span style={{ fontSize: 18 }}>
                      {formatCost(project.cost.costPer1kViewsUsd, costRates)}
                    </span>
                  </div>
                </div>

                {project.cost.costPerFollowerUsd !== null && (
                  <div style={{ fontSize: 11, color: "var(--ink-secondary)" }}>
                    Follower acquisition cost:{" "}
                    <strong style={{ color: "var(--accent-lime)" }}>
                      {formatCost(project.cost.costPerFollowerUsd, costRates)} / follower
                    </strong>{" "}
                    across {formatNumber(project.totals.followersGained)} followers gained.
                  </div>
                )}
              </div>

              {/* Itemized Cost Breakdown */}
              <div className="section-card">
                <div className="section-heading">
                  <span>Itemized Breakdown</span>
                  <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>
                    Full est: {formatCost(project.cost.fullTotalUsd, costRates)} · API-only:{" "}
                    {formatCost(project.cost.apiOnlyUsd, costRates)}
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {project.cost.items.map((item) => {
                    const share =
                      project.cost.totalUsd > 0
                        ? Math.round((item.amountUsd / project.cost.totalUsd) * 100)
                        : 0
                    return (
                      <div
                        key={item.key}
                        style={{
                          padding: "10px 12px",
                          background: "var(--bg-inset)",
                          border: "1px solid var(--border-hairline)",
                          borderRadius: 2,
                          display: "flex",
                          flexDirection: "column",
                          gap: 5,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                            <strong style={{ fontSize: 12 }}>{item.label}</strong>
                            <span className="pill">{item.provider}</span>
                            {item.isApiSpend && <span className="pill amber">API</span>}
                            {!item.isEstimated && <span className="pill lime">EXACT</span>}
                          </div>
                          <div style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            <strong
                              style={{
                                fontSize: 13,
                                color: item.amountUsd > 0 ? "var(--ink-primary)" : "var(--ink-muted)",
                              }}
                            >
                              {formatCost(item.amountUsd, costRates)}
                            </strong>
                            {share > 0 && (
                              <span style={{ fontSize: 10, color: "var(--ink-muted)", marginLeft: 6 }}>
                                {share}%
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ fontSize: 11, color: "var(--ink-secondary)" }}>
                          {item.detail}
                        </div>
                        {share > 0 && (
                          <div className="score-track">
                            <div
                              className="score-fill"
                              style={{
                                width: `${Math.max(2, share)}%`,
                                background: item.isApiSpend
                                  ? "var(--accent-amber)"
                                  : "var(--accent-cyan)",
                              }}
                            />
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Token Usage Tracker (Exact usage.json + Estimated fallback) */}
              <div className="section-card">
                <div className="section-heading">
                  <span>AI Token Usage Tracker</span>
                  <span
                    className={`pill ${
                      project.cost.tokenSource === "tracked"
                        ? "lime"
                        : project.cost.tokenSource === "estimated"
                          ? "amber"
                          : ""
                    }`}
                  >
                    {project.cost.tokenSource === "tracked"
                      ? `EXACT (${project.cost.tokenEvents.length} log${project.cost.tokenEvents.length === 1 ? "" : "s"})`
                      : project.cost.tokenSource === "estimated"
                        ? "ESTIMATED FROM FILES"
                        : "NO TOKENS"}
                  </span>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                    gap: 10,
                  }}
                >
                  <div className="proof-metric-item">
                    <span>Total Tokens</span>
                    <span style={{ fontSize: 16, color: "var(--accent-cyan)" }}>
                      {formatTokens(project.cost.totalTokens)}
                    </span>
                  </div>
                  <div className="proof-metric-item">
                    <span>Input</span>
                    <span style={{ fontSize: 16 }}>{formatTokens(project.cost.inputTokens)}</span>
                  </div>
                  <div className="proof-metric-item">
                    <span>Output</span>
                    <span style={{ fontSize: 16 }}>{formatTokens(project.cost.outputTokens)}</span>
                  </div>
                  <div className="proof-metric-item">
                    <span>Cached In</span>
                    <span style={{ fontSize: 16, color: "var(--accent-lime)" }}>
                      {formatTokens(project.cost.cachedInputTokens)}
                    </span>
                  </div>
                </div>

                {project.cost.tokenEvents.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {project.cost.tokenEvents.map((ev) => (
                      <div
                        key={ev.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                          padding: "8px 10px",
                          background: "var(--bg-inset)",
                          border: "1px solid var(--border-hairline)",
                          borderRadius: 2,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span className="pill wave-d">{ev.stage}</span>
                            <span className="pill">{ev.source}</span>
                            <strong style={{ fontSize: 11 }}>{ev.model}</strong>
                          </div>
                          <div style={{ fontSize: 11, color: "var(--ink-secondary)", marginTop: 2 }}>
                            {formatTokens(ev.inputTokens)} in · {formatTokens(ev.outputTokens)} out
                            {ev.cachedInputTokens > 0
                              ? ` · ${formatTokens(ev.cachedInputTokens)} cached`
                              : ""}
                            {ev.notes ? ` — ${ev.notes}` : ""}
                          </div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                          <strong style={{ fontSize: 12, color: "var(--accent-amber)" }}>
                            {formatCost(ev.costUsd ?? 0, costRates)}
                          </strong>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={savingTokens}
                            onClick={() => void onDeleteTokenEvent(project.id, ev.id)}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: "var(--ink-muted)" }}>
                    No exact session logs in <code>usage.json</code> yet — using artifact-size estimate
                    ({formatTokens(project.cost.estimatedInputTokens)} in /{" "}
                    {formatTokens(project.cost.estimatedOutputTokens)} out). Log a session below or run{" "}
                    <code>bun run tokens log {project.id} --in ... --out ...</code> to switch to exact tracking.
                  </div>
                )}

                <form onSubmit={handleLogTokenSession} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "110px 110px 1fr", gap: 8 }}>
                    <select
                      className="select"
                      value={tokStage}
                      onChange={(e) => setTokStage(e.target.value as TokenUsageStage)}
                    >
                      <option value="visuals">visuals</option>
                      <option value="generate">generate</option>
                      <option value="script">script</option>
                      <option value="audio">audio</option>
                      <option value="fix">fix</option>
                      <option value="review">review</option>
                      <option value="other">other</option>
                    </select>
                    <select
                      className="select"
                      value={tokProvider}
                      onChange={(e) => {
                        const next = e.target.value as TokenUsageProvider
                        setTokProvider(next)
                        if (next === "aipass") setTokModel("deepseek-flash")
                        else if (next === "gemini") setTokModel("gemini-2.5-pro")
                        else if (next === "anthropic") setTokModel("claude-sonnet-4-20250514")
                        else if (next === "openai") setTokModel("gpt-5")
                      }}
                    >
                      <option value="aipass">TH-AI Passport (AiPASS)</option>
                      <option value="anthropic">Anthropic</option>
                      <option value="gemini">Gemini</option>
                      <option value="openai">OpenAI</option>
                      <option value="other">Other</option>
                    </select>
                    <input
                      className="input"
                      placeholder="Model (e.g. claude-sonnet-4-20250514)"
                      value={tokModel}
                      onChange={(e) => setTokModel(e.target.value)}
                    />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr auto", gap: 8 }}>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      placeholder="Input tokens"
                      value={tokIn}
                      onChange={(e) => setTokIn(e.target.value)}
                    />
                    <input
                      className="input"
                      type="number"
                      min="0"
                      placeholder="Output tokens"
                      value={tokOut}
                      onChange={(e) => setTokOut(e.target.value)}
                    />
                    <input
                      className="input"
                      type="number"
                      min="0"
                      placeholder="Cached in (opt)"
                      value={tokCached}
                      onChange={(e) => setTokCached(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="btn btn-lime btn-sm"
                      disabled={savingTokens || (!tokIn && !tokOut && !tokCached)}
                    >
                      + Log Tokens
                    </button>
                  </div>
                  <input
                    className="input"
                    placeholder="Optional note (e.g. Initial visuals.js + lint fix pass)"
                    value={tokNotes}
                    onChange={(e) => setTokNotes(e.target.value)}
                  />
                </form>
              </div>

              {/* Per-Video Overrides */}
              <div className="section-card">
                <div className="section-heading">
                  <span>Per-Video Cost Assumptions &amp; Overrides</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    {project.cost.hasOverrides && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={savingCost}
                        onClick={() => void onUpdateCost(project.id, { reset: true })}
                      >
                        Reset
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-lime btn-sm"
                      disabled={savingCost}
                      onClick={() => void handleSaveCostOverrides()}
                    >
                      {savingCost ? "Saving..." : "Save Cost Settings"}
                    </button>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label>Voiceover Engine</label>
                    <select
                      className="select"
                      value={voiceEngineOv}
                      onChange={(e) => setVoiceEngineOv(e.target.value as VoiceCostEngine)}
                    >
                      <option value="auto">Auto-detect ({project.cost.voiceEngine})</option>
                      <option value="edge">Edge TTS (Free)</option>
                      <option value="elevenlabs">ElevenLabs</option>
                      <option value="paxa">Paxa Labs</option>
                      <option value="gemini">Gemini TTS</option>
                      <option value="gcp">Google Cloud Chirp 3 HD</option>
                      <option value="openai">OpenAI TTS (gpt-4o-mini-tts)</option>
                      <option value="local">Local Self-Hosted TTS (Free · $0)</option>
                      <option value="say">macOS Say (Free)</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Voiceover Runs / Retries</label>
                    <input
                      className="input"
                      type="number"
                      step="0.5"
                      min="0"
                      value={voiceRunsOv}
                      onChange={(e) => setVoiceRunsOv(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Music Provider</label>
                    <select
                      className="select"
                      value={musicProviderOv}
                      onChange={(e) => setMusicProviderOv(e.target.value as MusicCostProvider)}
                    >
                      <option value="auto">Auto-detect ({project.cost.musicProvider})</option>
                      <option value="procedural">Procedural Web Audio (Free)</option>
                      <option value="acestep">ACE-Step 1.5 Local (Free)</option>
                      <option value="acestep-hf">ACE-Step HF ZeroGPU (Free)</option>
                      <option value="suno">Suno AI</option>
                      <option value="lyria">Gemini Lyria</option>
                      <option value="elevenlabs">ElevenLabs Music</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Music Generations</label>
                    <input
                      className="input"
                      type="number"
                      step="1"
                      min="0"
                      value={musicRunsOv}
                      onChange={(e) => setMusicRunsOv(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>AI Coding Provider</label>
                    <select
                      className="select"
                      value={aiProviderOv}
                      onChange={(e) => setAiProviderOv(e.target.value as AiCostProvider)}
                    >
                      <option value="auto">Auto-detect ({project.cost.aiProvider})</option>
                      <option value="aipass">TH-AI Passport (AiPASS · $0)</option>
                      <option value="gemini">Google Gemini</option>
                      <option value="anthropic">Anthropic Claude</option>
                      <option value="openai">OpenAI</option>
                      <option value="local-free">Subscription / Local Free ($0)</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>AI Iterations (blank = default {costRates.aiIterationsPerVideo}×)</label>
                    <input
                      className="input"
                      type="number"
                      step="0.5"
                      min="0"
                      placeholder={String(costRates.aiIterationsPerVideo)}
                      value={aiIterationsOv}
                      onChange={(e) => setAiIterationsOv(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Exact AI Cost Override (USD)</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Auto from token estimate"
                      value={aiCostOv}
                      onChange={(e) => setAiCostOv(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Exact Render Cost Override (USD)</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Auto from rendered frames"
                      value={renderCostOv}
                      onChange={(e) => setRenderCostOv(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Custom Expenses (Ads, Stock Media, Freelance, Tools) */}
              <div className="section-card">
                <div className="section-heading">
                  <span>Custom Expenses &amp; Ad Boosts ({project.cost.customItems.length})</span>
                  <span style={{ fontSize: 11, color: "var(--accent-lime)" }}>
                    {formatCost(project.cost.customUsd, costRates)}
                  </span>
                </div>

                {project.cost.customItems.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {project.cost.customItems.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                          padding: "8px 10px",
                          background: "var(--bg-inset)",
                          border: "1px solid var(--border-hairline)",
                          borderRadius: 2,
                        }}
                      >
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span className="pill">{item.category}</span>
                            <strong style={{ fontSize: 12 }}>{item.label}</strong>
                          </div>
                          {item.notes && (
                            <div style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 2 }}>
                              {item.notes}
                            </div>
                          )}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <strong style={{ fontSize: 12, color: "var(--accent-amber)" }}>
                            {formatCost(item.amountUsd, costRates)}
                          </strong>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={savingCost}
                            onClick={() => void handleRemoveCustomExpense(item.id)}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleAddCustomExpense}
                  style={{ display: "grid", gridTemplateColumns: "110px 1fr 100px auto", gap: 8 }}
                >
                  <select
                    className="select"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as CustomCostCategory)}
                  >
                    <option value="ads">Ad Boost</option>
                    <option value="assets">Assets</option>
                    <option value="labor">Labor</option>
                    <option value="tools">Tools</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    className="input"
                    placeholder="e.g. TikTok Promote / Stock SFX"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                  />
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="USD $"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={savingCost || !customLabel.trim() || customAmount === ""}
                  >
                    + Add
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
