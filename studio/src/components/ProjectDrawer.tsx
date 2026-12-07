import React, { useState } from "react"
import { formatShortSlotLabel, getProjectCalendarSlot } from "../../lib/calendar"
import type {
  CloudSyncStatusPayload,
  CostRates,
  EngineActionId,
  EngineJob,
  PlatformCode,
  ProjectCostOverride,
  ProjectRecord,
  RemotionStudioStatus,
  StudioSettings,
  TokenUsageEvent,
} from "../../lib/types"
import { WORKFLOW_COLUMNS } from "../../lib/types"
import { formatCost, formatNumber } from "../api"
import type { SettingsTabId } from "./SettingsModal"
import { CostTab } from "./drawer/CostTab"
import { PerformanceTab } from "./drawer/PerformanceTab"
import { ReviewTab } from "./drawer/ReviewTab"
import { CHECKLIST_LABELS, WorkflowTab } from "./drawer/WorkflowTab"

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
  const [tab, setTab] = useState<"review" | "workflow" | "performance" | "cost">("review")

  const projectJobs = jobs.filter((j) => j.projectId === project.id)
  const runningProjectJobs = projectJobs.filter((j) => j.status === "running")
  const bakingAudio = runningProjectJobs.some((j) => j.action === "render-audio")
  const calSlot = getProjectCalendarSlot(project)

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
                  {calSlot.isOverdue
                    ? "OVERDUE · "
                    : project.status === "scheduled"
                      ? "SCHED · "
                      : ""}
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
            02 Engine &amp; QA ({Object.values(project.checklist).filter(Boolean).length}/
            {CHECKLIST_LABELS.length})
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
            04 Cost &amp; Tokens (
            {formatCost(project.cost.totalUsd, costRates, { zeroLabel: "FREE", compact: true })})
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
            <ReviewTab
              project={project}
              settings={settings}
              remotionStudio={remotionStudio}
              remotionStudioBusy={remotionStudioBusy}
              bakingAudio={bakingAudio}
              onStartRemotionStudio={onStartRemotionStudio}
              onStopRemotionStudio={onStopRemotionStudio}
              onRunAction={onRunAction}
            />
          )}

          {tab === "workflow" && (
            <WorkflowTab
              project={project}
              projectJobs={projectJobs}
              cloudSync={cloudSync}
              onOpenSettings={onOpenSettings}
              onPushCloudSync={onPushCloudSync}
              onUpdate={onUpdate}
              onDeleteDraft={onDeleteDraft}
              onRunAction={onRunAction}
              onOpenScheduleModal={onOpenScheduleModal}
            />
          )}

          {tab === "performance" && (
            <PerformanceTab
              project={project}
              onOpenMetricModal={onOpenMetricModal}
              onSyncYouTube={onSyncYouTube}
            />
          )}

          {tab === "cost" && (
            <CostTab
              project={project}
              costRates={costRates}
              onUpdateCost={onUpdateCost}
              onLogTokens={onLogTokens}
              onDeleteTokenEvent={onDeleteTokenEvent}
              onOpenCostRates={onOpenCostRates}
            />
          )}
        </div>
      </aside>
    </div>
  )
}
