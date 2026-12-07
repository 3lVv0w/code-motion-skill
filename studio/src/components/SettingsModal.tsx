import React, { useEffect, useRef, useState } from "react"
import type { StyleMeta } from "../../lib/scanner"
import type {
  CloudStorageProvider,
  CloudSyncConfig,
  CloudSyncStatusPayload,
  IntegrationCheckItem,
  LocalTtsServerStatus,
  ProjectRecord,
  RemotionStudioStatus,
  SocialChannelPlatform,
  SocialChannelSyncState,
  StudioDataFile,
  StudioSettings,
} from "../../lib/types"
import { api } from "../api"
import { ChannelHubModal } from "./ChannelHubModal"
import { VoiceCloneLab } from "./VoiceCloneLab"

export type SettingsTabId = "general" | "channels" | "remotion" | "voices" | "cloud" | "integrations"

interface Props {
  initialTab?: SettingsTabId
  initialChannelPlatform?: SocialChannelPlatform
  settings: StudioSettings
  goals: StudioDataFile["channelGoals"]
  styles: StyleMeta[]
  projects: ProjectRecord[]
  channels: Record<SocialChannelPlatform, SocialChannelSyncState>
  syncingChannels: boolean
  cloudSync: CloudSyncStatusPayload
  integrations: IntegrationCheckItem[]
  remotionStudio: RemotionStudioStatus
  remotionStudioBusy: boolean
  localTts: LocalTtsServerStatus
  localTtsBusy: boolean
  onClose: () => void
  onSaveSettings: (payload: {
    general?: Partial<StudioSettings["general"]>
    remotion?: Partial<StudioSettings["remotion"]>
    localTts?: Partial<StudioSettings["localTts"]>
    cloudSync?: Partial<CloudSyncConfig>
    goals?: Partial<StudioDataFile["channelGoals"]>
    cloudCredentials?: { accessKeyId?: string; secretAccessKey?: string; clear?: boolean }
    googleDriveCredentials?: { clientId?: string; clientSecret?: string; clear?: boolean }
    reset?: boolean
  }) => Promise<void>
  onPushCloudSync: (opts?: { projectId?: string; dryRun?: boolean }) => Promise<{
    uploaded: number
    skipped: number
    failed: number
    bytesTransferred: number
    dryRun: boolean
  }>
  onPullCloudSync: (opts?: { projectId?: string; dryRun?: boolean }) => Promise<{
    downloaded: number
    skipped: number
    failed: number
    bytesTransferred: number
    dryRun: boolean
  }>
  onStartRemotionStudio: () => Promise<void>
  onStopRemotionStudio: () => Promise<void>
  onStartLocalTts: (port?: number) => Promise<void>
  onStopLocalTts: () => Promise<void>
  onOpenCostRates: () => void
  onSyncChannel: (platform: SocialChannelPlatform, handleOrUrl?: string) => Promise<void>
  onSyncAllChannels: () => Promise<void>
  onUpdateChannelProfile: (
    platform: SocialChannelPlatform,
    patch: { handleOrUrl?: string; followerCount?: number }
  ) => Promise<void>
  onAddChannelPost: (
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
  ) => Promise<void>
  onLinkChannelPost: (
    platform: SocialChannelPlatform,
    externalId: string,
    projectId: string | null
  ) => Promise<void>
  onImportChannelPost: (platform: SocialChannelPlatform, externalId: string) => Promise<void>
  onSelectProject: (projectId: string) => void
  onRefreshState: () => Promise<void>
}

const PROVIDER_META: Record<
  CloudStorageProvider,
  {
    label: string
    endpointPlaceholder: string
    regionPlaceholder: string
    hint: string
  }
> = {
  gdrive: {
    label: "Google Drive (OAuth 2.0 · Direct Folder Sync)",
    endpointPlaceholder: "",
    regionPlaceholder: "",
    hint: "Syncs Studio state, source code, and rendered MP4s straight to a browsable folder in your Google Drive using OAuth 2.0 (drive.file scope).",
  },
  r2: {
    label: "Cloudflare R2 (S3 API · Zero Egress)",
    endpointPlaceholder: "https://<account-id>.r2.cloudflarestorage.com",
    regionPlaceholder: "auto",
    hint: "Recommended for video & media backups. Create an R2 API Token with Object Read & Write permissions.",
  },
  s3: {
    label: "Amazon S3",
    endpointPlaceholder: "https://s3.us-east-1.amazonaws.com (optional)",
    regionPlaceholder: "us-east-1",
    hint: "Standard AWS S3 bucket. Endpoint is optional when using standard AWS regions.",
  },
  gcs: {
    label: "Google Cloud Storage (S3 Interop)",
    endpointPlaceholder: "https://storage.googleapis.com",
    regionPlaceholder: "auto",
    hint: "Create an HMAC key under Cloud Storage → Settings → Interoperability.",
  },
  "s3-custom": {
    label: "S3-Compatible (Backblaze B2 / MinIO / Spaces)",
    endpointPlaceholder: "https://s3.us-west-004.backblazeb2.com",
    regionPlaceholder: "us-west-004",
    hint: "Works with any S3-compatible provider including MinIO, Backblaze B2, DigitalOcean Spaces, and Wasabi.",
  },
  "local-mirror": {
    label: "Local Folder / Drive Mirror (iCloud / Dropbox / NAS)",
    endpointPlaceholder: "",
    regionPlaceholder: "",
    hint: "Mirrors workspace state & videos to a local synced folder (e.g. ~/Dropbox/code-motion-backup or iCloud Drive).",
  },
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B"
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${Math.round(bytes)} B`
}

export function SettingsModal({
  initialTab = "general",
  initialChannelPlatform = "yt",
  settings,
  goals,
  styles,
  projects,
  channels,
  syncingChannels,
  cloudSync,
  integrations,
  remotionStudio,
  remotionStudioBusy,
  localTts,
  localTtsBusy,
  onClose,
  onSaveSettings,
  onPushCloudSync,
  onPullCloudSync,
  onStartRemotionStudio,
  onStopRemotionStudio,
  onStartLocalTts,
  onStopLocalTts,
  onOpenCostRates,
  onSyncChannel,
  onSyncAllChannels,
  onUpdateChannelProfile,
  onAddChannelPost,
  onLinkChannelPost,
  onImportChannelPost,
  onSelectProject,
  onRefreshState,
}: Props) {
  const [tab, setTab] = useState<SettingsTabId>(initialTab)
  const [general, setGeneral] = useState({ ...settings.general })
  const [remotion, setRemotion] = useState({ ...settings.remotion })
  const [localTtsCfg, setLocalTtsCfg] = useState({ ...settings.localTts })
  const [localTtsPortInput, setLocalTtsPortInput] = useState(String(settings.localTts.port))
  const [cloud, setCloud] = useState<CloudSyncConfig>({ ...settings.cloudSync })
  const [goalForm, setGoalForm] = useState({ ...goals })
  const pendingResetSyncRef = useRef(false)
  const [accessKeyInput, setAccessKeyInput] = useState("")
  const [secretKeyInput, setSecretKeyInput] = useState("")
  const [gdriveClientIdInput, setGdriveClientIdInput] = useState("")
  const [gdriveClientSecretInput, setGdriveClientSecretInput] = useState("")
  const [gdriveBusy, setGdriveBusy] = useState(false)
  const [copiedRedirect, setCopiedRedirect] = useState(false)

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return
      if (ev.data && typeof ev.data === "object" && (ev.data as { type?: string }).type === "gdrive-oauth-connected") {
        void onRefreshState()
        setSyncFeedback({ ok: true, text: "Google Drive connected — ready to test or push workspace." })
      }
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [onRefreshState])

  const [saving, setSaving] = useState(false)
  const [testingCloud, setTestingCloud] = useState(false)
  const [syncingAction, setSyncingAction] = useState<"push" | "pull" | "dry-run" | null>(null)
  const [testResult, setTestResult] = useState<{
    ok: boolean
    message: string
    latencyMs?: number
  } | null>(null)
  const [syncFeedback, setSyncFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const providerMeta = PROVIDER_META[cloud.provider]

  useEffect(() => {
    if (!pendingResetSyncRef.current) return
    pendingResetSyncRef.current = false
    setGeneral({ ...settings.general })
    setRemotion({ ...settings.remotion })
    setLocalTtsCfg({ ...settings.localTts })
    setLocalTtsPortInput(String(settings.localTts.port))
    setCloud({ ...settings.cloudSync })
    setGoalForm({ ...goals })
  }, [settings, goals])

  const resolveValidLocalTtsPort = (raw: string, fallback: number): number => {
    const trimmed = raw.trim()
    if (!trimmed) return fallback
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed)) return fallback
    return Math.max(1024, Math.min(65535, Math.round(parsed)))
  }

  const persistCurrentSettings = async (extra?: {
    clearCredentials?: boolean
    clearGoogleDriveCredentials?: boolean
    reset?: boolean
  }) => {
    setSaving(true)
    setErr(null)
    try {
      if (extra?.reset) {
        pendingResetSyncRef.current = true
        await onSaveSettings({ reset: true })
        setAccessKeyInput("")
        setSecretKeyInput("")
        setGdriveClientIdInput("")
        setGdriveClientSecretInput("")
        return true
      }

      const validLocalTtsPort = resolveValidLocalTtsPort(
        localTtsPortInput,
        settings.localTts.port || 8880
      )
      const nextLocalTtsCfg = { ...localTtsCfg, port: validLocalTtsPort }
      setLocalTtsCfg(nextLocalTtsCfg)
      setLocalTtsPortInput(String(validLocalTtsPort))

      const hasNewCreds = Boolean(accessKeyInput.trim() || secretKeyInput.trim())
      const hasNewGdriveCreds = Boolean(
        gdriveClientIdInput.trim() || gdriveClientSecretInput.trim()
      )
      await onSaveSettings({
        general,
        remotion,
        localTts: nextLocalTtsCfg,
        cloudSync: cloud,
        goals: goalForm,
        ...(extra?.clearCredentials
          ? { cloudCredentials: { clear: true } }
          : hasNewCreds
            ? {
                cloudCredentials: {
                  accessKeyId: accessKeyInput.trim() || undefined,
                  secretAccessKey: secretKeyInput.trim() || undefined,
                },
              }
            : {}),
        ...(extra?.clearGoogleDriveCredentials
          ? { googleDriveCredentials: { clear: true } }
          : hasNewGdriveCreds
            ? {
                googleDriveCredentials: {
                  clientId: gdriveClientIdInput.trim() || undefined,
                  clientSecret: gdriveClientSecretInput.trim() || undefined,
                },
              }
            : {}),
      })
      setAccessKeyInput("")
      setSecretKeyInput("")
      setGdriveClientIdInput("")
      setGdriveClientSecretInput("")
      return true
    } catch (e) {
      pendingResetSyncRef.current = false
      setErr(e instanceof Error ? e.message : String(e))
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleConnectGoogleDrive = async () => {
    setErr(null)
    if (gdriveClientIdInput.trim() || gdriveClientSecretInput.trim()) {
      const ok = await persistCurrentSettings()
      if (!ok) return
    }
    const popup = window.open(
      "/api/gdrive/auth/start",
      "studio-gdrive-oauth",
      "width=560,height=720,menubar=no,toolbar=no"
    )
    if (!popup) {
      window.location.href = "/api/gdrive/auth/start"
    }
  }

  const handleDisconnectGoogleDrive = async () => {
    setGdriveBusy(true)
    setErr(null)
    try {
      await api.disconnectGoogleDrive()
      await onRefreshState()
      setSyncFeedback({ ok: true, text: "Disconnected Google Drive OAuth token." })
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setGdriveBusy(false)
    }
  }

  const handleCopyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(cloudSync.googleDrive.redirectUri)
      setCopiedRedirect(true)
      window.setTimeout(() => setCopiedRedirect(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleSave = async () => {
    await persistCurrentSettings()
  }

  const handleTestConnection = async () => {
    setTestingCloud(true)
    setTestResult(null)
    setErr(null)
    try {
      // Save any newly typed credentials first so the server can authenticate with them
      if (accessKeyInput.trim() || secretKeyInput.trim()) {
        const ok = await persistCurrentSettings()
        if (!ok) return
      }
      const { result } = await api.testCloudSync(cloud)
      setTestResult({
        ok: result.ok,
        message: result.message,
        latencyMs: result.latencyMs,
      })
    } catch (e) {
      setTestResult({
        ok: false,
        message: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setTestingCloud(false)
    }
  }

  const handleCloudPush = async (dryRun = false) => {
    setSyncingAction(dryRun ? "dry-run" : "push")
    setSyncFeedback(null)
    setErr(null)
    try {
      const saved = await persistCurrentSettings()
      if (!saved) return
      const res = await onPushCloudSync({ dryRun })
      setSyncFeedback({
        ok: res.failed === 0,
        text: dryRun
          ? `Dry run: ${res.uploaded} file(s) would upload (${formatBytes(res.bytesTransferred)}), ${res.skipped} already up-to-date.`
          : `Pushed ${res.uploaded} file(s) (${formatBytes(res.bytesTransferred)}), skipped ${res.skipped}${res.failed > 0 ? `, ${res.failed} failed` : ""}.`,
      })
    } catch (e) {
      setSyncFeedback({
        ok: false,
        text: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setSyncingAction(null)
    }
  }

  const handleCloudPull = async () => {
    setSyncingAction("pull")
    setSyncFeedback(null)
    setErr(null)
    try {
      const saved = await persistCurrentSettings()
      if (!saved) return
      const res = await onPullCloudSync()
      setSyncFeedback({
        ok: res.failed === 0,
        text: `Pulled ${res.downloaded} file(s) (${formatBytes(res.bytesTransferred)}), skipped ${res.skipped}${res.failed > 0 ? `, ${res.failed} failed` : ""}.`,
      })
    } catch (e) {
      setSyncFeedback({
        ok: false,
        text: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setSyncingAction(null)
    }
  }

  const handleProviderChange = (nextProvider: CloudStorageProvider) => {
    setCloud((prev) => ({
      ...prev,
      provider: nextProvider,
      region:
        nextProvider === "r2" || nextProvider === "gcs"
          ? "auto"
          : prev.region === "auto"
            ? "us-east-1"
            : prev.region,
      endpoint:
        nextProvider === "gcs" && !prev.endpoint
          ? "https://storage.googleapis.com"
          : nextProvider === "local-mirror" || nextProvider === "gdrive"
            ? ""
            : prev.endpoint,
    }))
    setTestResult(null)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card settings-modal-card"
        style={{ width: "min(960px, 100%)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <div style={{ fontSize: 10, letterSpacing: "0.14em", color: "var(--accent-cyan)" }}>
              WORKSPACE CONTROL · CHANNELS, CONFIGURATION &amp; CLOUD BACKUP
            </div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 21, letterSpacing: "0.04em" }}>
              STUDIO SETTINGS
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span className={`pill ${cloudSync.configured ? "lime" : ""}`}>
              CLOUD {cloudSync.configured ? cloudSync.provider.toUpperCase() : "OFF"}
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              CLOSE
            </button>
          </div>
        </div>

        {/* Settings Panel Tabs */}
        <div className="settings-tabs">
          <button
            type="button"
            className={`drawer-tab ${tab === "general" ? "active" : ""}`}
            onClick={() => setTab("general")}
          >
            01 General &amp; Goals
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === "channels" ? "active" : ""}`}
            onClick={() => setTab("channels")}
          >
            02 Channels (YT·TT·IG·FB)
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === "remotion" ? "active" : ""}`}
            onClick={() => setTab("remotion")}
          >
            03 Remotion &amp; Render
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === "voices" ? "active" : ""}`}
            onClick={() => setTab("voices")}
          >
            04 Voice Clone ({localTts.voices?.length ?? 0})
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === "cloud" ? "active" : ""}`}
            onClick={() => setTab("cloud")}
          >
            05 Cloud Storage Sync
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === "integrations" ? "active" : ""}`}
            onClick={() => setTab("integrations")}
          >
            06 Integrations ({integrations.filter((i) => i.configured).length}/{integrations.length})
          </button>
        </div>

        <div className="modal-body" style={{ maxHeight: "76vh", overflowY: "auto" }}>
          {err && (
            <div className="pill signal" style={{ padding: "8px 10px" }}>
              {err}
            </div>
          )}

          {/* PANEL 1: General & Channel Goals */}
          {tab === "general" && (
            <>
              <div className="section-card" style={{ padding: 14 }}>
                <div className="section-heading">
                  <span>Channel Growth Goals</span>
                  <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>
                    Used by Growth Lab &amp; AI Coach
                  </span>
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label>Target Followers</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      step="500"
                      value={goalForm.targetFollowers}
                      onChange={(e) =>
                        setGoalForm((p) => ({
                          ...p,
                          targetFollowers: Math.max(0, Math.round(Number(e.target.value) || 0)),
                        }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Weekly Uploads Target</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="100"
                      value={goalForm.weeklyUploadsTarget}
                      onChange={(e) =>
                        setGoalForm((p) => ({
                          ...p,
                          weeklyUploadsTarget: Math.max(1, Math.round(Number(e.target.value) || 1)),
                        }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Primary Audience</label>
                    <select
                      className="select"
                      value={goalForm.targetAudience}
                      onChange={(e) =>
                        setGoalForm((p) => ({
                          ...p,
                          targetAudience: e.target.value as "global" | "th" | "both",
                        }))
                      }
                    >
                      <option value="both">Global + Thailand (Bilingual)</option>
                      <option value="global">Global (English)</option>
                      <option value="th">Thailand (Thai / Isan)</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Primary Niche / Positioning</label>
                    <input
                      className="input"
                      value={goalForm.primaryNiche}
                      onChange={(e) => setGoalForm((p) => ({ ...p, primaryNiche: e.target.value }))}
                      placeholder="Code-Motion Explainers, Tech Disasters..."
                    />
                  </div>
                </div>
              </div>

              <div className="section-card" style={{ padding: 14 }}>
                <div className="section-heading">
                  <span>Workspace Defaults</span>
                  <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>
                    Defaults for new ideas &amp; startup sync
                  </span>
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label>Default Visual Style</label>
                    <select
                      className="select"
                      value={general.defaultStyle}
                      onChange={(e) => setGeneral((p) => ({ ...p, defaultStyle: e.target.value }))}
                    >
                      {styles.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name} ({st.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Default Language</label>
                    <select
                      className="select"
                      value={general.defaultLang}
                      onChange={(e) =>
                        setGeneral((p) => ({
                          ...p,
                          defaultLang: e.target.value as "en" | "th" | "bilingual",
                        }))
                      }
                    >
                      <option value="en">English (EN)</option>
                      <option value="th">Thai (TH)</option>
                      <option value="bilingual">Bilingual (EN + TH)</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Default Aspect Ratio</label>
                    <select
                      className="select"
                      value={general.defaultAspect}
                      onChange={(e) =>
                        setGeneral((p) => ({
                          ...p,
                          defaultAspect: e.target.value as "9:16" | "16:9" | "1:1",
                        }))
                      }
                    >
                      <option value="9:16">9:16 Vertical (Shorts / Reels / TikTok)</option>
                      <option value="16:9">16:9 Landscape (YouTube)</option>
                      <option value="1:1">1:1 Square (Feed)</option>
                    </select>
                  </div>
                  <div className="field" style={{ justifyContent: "flex-end" }}>
                    <label className="settings-checkbox-row">
                      <input
                        type="checkbox"
                        checked={general.autoSyncSocialOnStartup}
                        onChange={(e) =>
                          setGeneral((p) => ({ ...p, autoSyncSocialOnStartup: e.target.checked }))
                        }
                      />
                      <span>Auto-sync social channels on Studio startup</span>
                    </label>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* PANEL 2: Social Channels (YT · TT · IG · FB) */}
          {tab === "channels" && (
            <ChannelHubModal
              embedded
              channels={channels}
              initialPlatform={initialChannelPlatform}
              projects={projects}
              syncing={syncingChannels}
              onClose={onClose}
              onSyncChannel={onSyncChannel}
              onSyncAll={onSyncAllChannels}
              onUpdateProfile={onUpdateChannelProfile}
              onAddPost={onAddChannelPost}
              onLinkPost={onLinkChannelPost}
              onImportPost={onImportChannelPost}
              onSelectProject={onSelectProject}
              onRefreshState={onRefreshState}
            />
          )}

          {/* PANEL 3: Remotion & Render */}
          {tab === "remotion" && (
            <>
              <div className="section-card" style={{ padding: 14 }}>
                <div className="section-heading">
                  <span>Remotion Live Preview &amp; Studio Server</span>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span
                      className={`pill ${
                        remotionStudio.status === "running"
                          ? "lime"
                          : remotionStudio.status === "starting"
                            ? "wave-d"
                            : ""
                      }`}
                    >
                      {remotionStudio.status.toUpperCase()} :{remotionStudio.port}
                    </span>
                    {remotionStudio.status === "running" ? (
                      !remotionStudio.external && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={remotionStudioBusy}
                          onClick={() => void onStopRemotionStudio()}
                        >
                          Stop
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        className="btn btn-lime btn-sm"
                        disabled={remotionStudioBusy || remotionStudio.status === "starting"}
                        onClick={() => void onStartRemotionStudio()}
                      >
                        Launch
                      </button>
                    )}
                  </div>
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label>Remotion Studio Port</label>
                    <input
                      className="input"
                      type="number"
                      min="1024"
                      max="65535"
                      value={remotion.studioPort}
                      onChange={(e) =>
                        setRemotion((p) => ({
                          ...p,
                          studioPort: Math.max(1024, Math.min(65535, Number(e.target.value) || 3003)),
                        }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Default Broadcast Monitor Mode</label>
                    <select
                      className="select"
                      value={remotion.defaultMonitorMode}
                      onChange={(e) =>
                        setRemotion((p) => ({
                          ...p,
                          defaultMonitorMode: e.target.value as "live" | "mp4" | "studio",
                        }))
                      }
                    >
                      <option value="live">Live Player (@remotion/player)</option>
                      <option value="mp4">Rendered MP4 (falls back to Live Player)</option>
                      <option value="studio">Remotion Studio Embed</option>
                    </select>
                  </div>
                  <div className="field full">
                    <label className="settings-checkbox-row">
                      <input
                        type="checkbox"
                        checked={remotion.loopLivePreview}
                        onChange={(e) =>
                          setRemotion((p) => ({ ...p, loopLivePreview: e.target.checked }))
                        }
                      />
                      <span>Loop live `@remotion/player` preview playback by default</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="section-card" style={{ padding: 14 }}>
                <div className="section-heading">
                  <span>Render Audio Mastering Defaults</span>
                  <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>
                    Passed to `scripts/render.ts`
                  </span>
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label className="settings-checkbox-row">
                      <input
                        type="checkbox"
                        checked={remotion.normalizeAudio}
                        onChange={(e) =>
                          setRemotion((p) => ({ ...p, normalizeAudio: e.target.checked }))
                        }
                      />
                      <span>Enable loudness normalization (+faststart)</span>
                    </label>
                  </div>
                  <div className="field">
                    <label>Target Loudness (LUFS)</label>
                    <input
                      className="input"
                      type="number"
                      step="0.5"
                      min="-30"
                      max="-5"
                      disabled={!remotion.normalizeAudio}
                      value={remotion.targetLufs}
                      onChange={(e) =>
                        setRemotion((p) => ({ ...p, targetLufs: Number(e.target.value) || -14 }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="section-card" style={{ padding: 14 }}>
                <div className="section-heading">
                  <span>Self-Hosted Local TTS Server ($0 Unlimited)</span>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span
                      className={`pill ${
                        localTts.status === "running"
                          ? "lime"
                          : localTts.status === "starting"
                            ? "wave-d"
                            : localTts.status === "error"
                              ? "signal"
                              : ""
                      }`}
                    >
                      {localTts.status.toUpperCase()} :{localTts.port}
                      {localTts.external ? " (EXT)" : ""}
                    </span>
                    {localTts.status === "running" ? (
                      !localTts.external && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={localTtsBusy}
                          onClick={() => void onStopLocalTts()}
                        >
                          Stop
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        className="btn btn-lime btn-sm"
                        disabled={localTtsBusy || localTts.status === "starting"}
                        onClick={() => {
                          const validPort = resolveValidLocalTtsPort(
                            localTtsPortInput,
                            settings.localTts.port || 8880
                          )
                          setLocalTtsCfg((p) => ({ ...p, port: validPort }))
                          setLocalTtsPortInput(String(validPort))
                          void onStartLocalTts(validPort)
                        }}
                      >
                        Launch
                      </button>
                    )}
                  </div>
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label className="settings-checkbox-row">
                      <input
                        type="checkbox"
                        checked={localTtsCfg.autoStartWithStudio}
                        onChange={(e) =>
                          setLocalTtsCfg((p) => ({ ...p, autoStartWithStudio: e.target.checked }))
                        }
                      />
                      <span>Auto-start Local TTS when Studio starts (and stop on Studio exit)</span>
                    </label>
                  </div>
                  <div className="field">
                    <label>Local TTS Port</label>
                    <input
                      className="input"
                      type="text"
                      inputMode="numeric"
                      placeholder="8880"
                      value={localTtsPortInput}
                      onChange={(e) => {
                        const nextRaw = e.target.value
                        setLocalTtsPortInput(nextRaw)
                        const parsed = Number(nextRaw.trim())
                        if (Number.isInteger(parsed) && parsed >= 1024 && parsed <= 65535) {
                          setLocalTtsCfg((p) => ({ ...p, port: parsed }))
                        }
                      }}
                      onBlur={() => {
                        const validPort = resolveValidLocalTtsPort(
                          localTtsPortInput,
                          settings.localTts.port || 8880
                        )
                        setLocalTtsCfg((p) => ({ ...p, port: validPort }))
                        setLocalTtsPortInput(String(validPort))
                      }}
                    />
                  </div>
                </div>
                <div style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 8 }}>
                  {localTts.installed ? (
                    <>
                      Endpoint: <code>{localTts.url}</code>
                      {localTts.backends && (
                        <>
                          {" · "}Backends:{" "}
                          {[
                            localTts.backends.f5_thai ? "F5-TTS-TH" : null,
                            localTts.backends.mlx_audio ? "MLX Kokoro/Qwen3" : null,
                          ]
                            .filter(Boolean)
                            .join(" + ") || "none"}
                        </>
                      )}
                      {localTts.voices && localTts.voices.length > 0 && (
                        <> · Voices: {localTts.voices.join(", ")}</>
                      )}
                    </>
                  ) : (
                    <>
                      Not installed yet — run{" "}
                      <code>cd examples/tutorial &amp;&amp; bash scripts/setup-local-tts.sh</code>
                    </>
                  )}
                </div>
                <div style={{ marginTop: 10, display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-lime btn-sm"
                    onClick={() => setTab("voices")}
                  >
                    ● Record / Clone Your Voice →
                  </button>
                </div>
                {localTts.error && (
                  <div className="pill signal" style={{ marginTop: 8, padding: "6px 10px" }}>
                    {localTts.error}
                  </div>
                )}
                {localTts.logs.length > 0 && localTts.status !== "running" && (
                  <div className="terminal-box" style={{ marginTop: 8 }}>
                    {localTts.logs.slice(-10).join("\n")}
                  </div>
                )}
              </div>
            </>
          )}

          {/* PANEL 4: Voice Clone Studio */}
          {tab === "voices" && (
            <VoiceCloneLab
              localTts={localTts}
              localTtsBusy={localTtsBusy}
              onStartLocalTts={onStartLocalTts}
              onStopLocalTts={onStopLocalTts}
              onRefreshState={onRefreshState}
            />
          )}

          {/* PANEL 5: Cloud Storage Sync */}
          {tab === "cloud" && (
            <>
              <div className="section-card" style={{ padding: 14 }}>
                <div className="section-heading">
                  <span>Cloud Storage Provider &amp; Bucket</span>
                  <label className="settings-checkbox-row" style={{ margin: 0 }}>
                    <input
                      type="checkbox"
                      checked={cloud.enabled}
                      onChange={(e) => setCloud((p) => ({ ...p, enabled: e.target.checked }))}
                    />
                    <span style={{ color: cloud.enabled ? "var(--accent-lime)" : "var(--ink-muted)" }}>
                      {cloud.enabled ? "SYNC ENABLED" : "SYNC DISABLED"}
                    </span>
                  </label>
                </div>

                <div className="form-grid">
                  <div className="field full">
                    <label>Storage Backend</label>
                    <select
                      className="select"
                      value={cloud.provider}
                      onChange={(e) => handleProviderChange(e.target.value as CloudStorageProvider)}
                    >
                      {(Object.keys(PROVIDER_META) as CloudStorageProvider[]).map((id) => (
                        <option key={id} value={id}>
                          {PROVIDER_META[id].label}
                        </option>
                      ))}
                    </select>
                    <div style={{ fontSize: 10, color: "var(--ink-muted)", marginTop: 4 }}>
                      {providerMeta.hint}
                    </div>
                  </div>

                  {cloud.provider === "gdrive" ? (
                    <>
                      <div className="field">
                        <label>Google Drive Folder Name / Prefix</label>
                        <input
                          className="input"
                          value={cloud.prefix}
                          onChange={(e) => setCloud((p) => ({ ...p, prefix: e.target.value }))}
                          placeholder="code-motion-studio"
                        />
                      </div>
                      <div className="field">
                        <label>Max File Size (MB)</label>
                        <input
                          className="input"
                          type="number"
                          min="1"
                          max="4096"
                          value={cloud.maxFileSizeMB}
                          onChange={(e) =>
                            setCloud((p) => ({
                              ...p,
                              maxFileSizeMB: Math.max(1, Number(e.target.value) || 250),
                            }))
                          }
                        />
                      </div>
                      <div className="field full">
                        <label>Target Drive Folder ID or URL (optional)</label>
                        <input
                          className="input"
                          value={cloud.googleDriveFolderId ?? ""}
                          onChange={(e) =>
                            setCloud((p) => ({ ...p, googleDriveFolderId: e.target.value }))
                          }
                          placeholder="Leave blank to auto-create My Drive/<prefix>, or paste a Drive folder URL/ID"
                        />
                      </div>
                    </>
                  ) : cloud.provider === "local-mirror" ? (
                    <>
                      <div className="field full">
                        <label>Local Synced Folder Path</label>
                        <input
                          className="input"
                          value={cloud.localMirrorDir}
                          onChange={(e) =>
                            setCloud((p) => ({ ...p, localMirrorDir: e.target.value }))
                          }
                          placeholder="~/Dropbox/code-motion-backup or ~/Library/Mobile Documents/com~apple~CloudDocs/code-motion"
                        />
                      </div>
                      <div className="field">
                        <label>Folder Prefix</label>
                        <input
                          className="input"
                          value={cloud.prefix}
                          onChange={(e) => setCloud((p) => ({ ...p, prefix: e.target.value }))}
                          placeholder="code-motion-studio"
                        />
                      </div>
                      <div className="field">
                        <label>Max File Size (MB)</label>
                        <input
                          className="input"
                          type="number"
                          min="1"
                          max="4096"
                          value={cloud.maxFileSizeMB}
                          onChange={(e) =>
                            setCloud((p) => ({
                              ...p,
                              maxFileSizeMB: Math.max(1, Number(e.target.value) || 250),
                            }))
                          }
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="field">
                        <label>Bucket Name</label>
                        <input
                          className="input"
                          value={cloud.bucket}
                          onChange={(e) => setCloud((p) => ({ ...p, bucket: e.target.value }))}
                          placeholder="my-code-motion-media"
                        />
                      </div>
                      <div className="field">
                        <label>Region</label>
                        <input
                          className="input"
                          value={cloud.region}
                          onChange={(e) => setCloud((p) => ({ ...p, region: e.target.value }))}
                          placeholder={providerMeta.regionPlaceholder}
                        />
                      </div>
                      <div className="field full">
                        <label>
                          S3 Endpoint URL{" "}
                          {cloud.provider === "s3" ? "(optional for AWS)" : "(required)"}
                        </label>
                        <input
                          className="input"
                          value={cloud.endpoint}
                          onChange={(e) => setCloud((p) => ({ ...p, endpoint: e.target.value }))}
                          placeholder={providerMeta.endpointPlaceholder}
                        />
                      </div>
                      <div className="field">
                        <label>Object Key Prefix</label>
                        <input
                          className="input"
                          value={cloud.prefix}
                          onChange={(e) => setCloud((p) => ({ ...p, prefix: e.target.value }))}
                          placeholder="code-motion-studio"
                        />
                      </div>
                      <div className="field">
                        <label>Public CDN Base URL (optional)</label>
                        <input
                          className="input"
                          value={cloud.publicBaseUrl}
                          onChange={(e) =>
                            setCloud((p) => ({ ...p, publicBaseUrl: e.target.value }))
                          }
                          placeholder="https://cdn.example.com"
                        />
                      </div>
                      <div className="field">
                        <label>Max File Size (MB)</label>
                        <input
                          className="input"
                          type="number"
                          min="1"
                          max="4096"
                          value={cloud.maxFileSizeMB}
                          onChange={(e) =>
                            setCloud((p) => ({
                              ...p,
                              maxFileSizeMB: Math.max(1, Number(e.target.value) || 250),
                            }))
                          }
                        />
                      </div>
                    </>
                  )}
                </div>

                {cloud.provider === "gdrive" && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: "1px solid var(--border-hairline)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 600 }}>
                          Google Drive OAuth 2.0 Connection (<code>projects/.gdrive-token.json</code>)
                        </div>
                        <div style={{ fontSize: 10, color: "var(--ink-muted)", marginTop: 2 }}>
                          OAuth client:{" "}
                          <strong>{cloudSync.googleDrive.clientSource.toUpperCase()}</strong>
                          {cloudSync.googleDrive.clientIdPreview
                            ? ` (${cloudSync.googleDrive.clientIdPreview})`
                            : " — add Client ID & Secret below or in client_secrets.json"}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                        <span
                          className={`pill ${cloudSync.googleDrive.connected ? "lime" : "amber"}`}
                        >
                          {cloudSync.googleDrive.connected
                            ? `CONNECTED${cloudSync.googleDrive.email ? ` · ${cloudSync.googleDrive.email}` : ""}`
                            : "NOT CONNECTED"}
                        </span>
                        <button
                          type="button"
                          className="btn btn-lime btn-sm"
                          disabled={gdriveBusy || saving}
                          onClick={() => void handleConnectGoogleDrive()}
                        >
                          {cloudSync.googleDrive.connected
                            ? "Reconnect Google Drive"
                            : "Connect Google Drive"}
                        </button>
                        {cloudSync.googleDrive.connected && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={gdriveBusy}
                            onClick={() => void handleDisconnectGoogleDrive()}
                          >
                            {gdriveBusy ? "Disconnecting..." : "Disconnect"}
                          </button>
                        )}
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        flexWrap: "wrap",
                        padding: "7px 10px",
                        background: "var(--bg-inset)",
                        border: "1px solid var(--border-hairline)",
                        borderRadius: 4,
                        fontSize: 11,
                      }}
                    >
                      <span style={{ color: "var(--ink-secondary)" }}>
                        Authorized Redirect URI:{" "}
                        <code style={{ color: "var(--accent-cyan)" }}>
                          {cloudSync.googleDrive.redirectUri}
                        </code>
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => void handleCopyRedirectUri()}
                      >
                        {copiedRedirect ? "Copied!" : "Copy URI"}
                      </button>
                    </div>

                    <div className="form-grid">
                      <div className="field">
                        <label>Google OAuth Client ID (optional override)</label>
                        <input
                          className="input"
                          type="text"
                          autoComplete="off"
                          value={gdriveClientIdInput}
                          onChange={(e) => setGdriveClientIdInput(e.target.value)}
                          placeholder={
                            cloudSync.googleDrive.clientIdPreview
                              ? `Using ${cloudSync.googleDrive.clientSource} (${cloudSync.googleDrive.clientIdPreview})`
                              : "xxxx.apps.googleusercontent.com"
                          }
                        />
                      </div>
                      <div className="field">
                        <label>Google OAuth Client Secret (optional override)</label>
                        <div style={{ display: "flex", gap: 6 }}>
                          <input
                            className="input"
                            style={{ flex: 1 }}
                            type="password"
                            autoComplete="new-password"
                            value={gdriveClientSecretInput}
                            onChange={(e) => setGdriveClientSecretInput(e.target.value)}
                            placeholder={
                              cloudSync.googleDrive.hasClientCredentials
                                ? "•••••••••••• — leave blank to keep"
                                : "GOCSPX-..."
                            }
                          />
                          {cloudSync.googleDrive.clientSource === "secrets-file" && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={saving}
                              onClick={() =>
                                void persistCurrentSettings({ clearGoogleDriveCredentials: true })
                              }
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {cloud.provider !== "local-mirror" && cloud.provider !== "gdrive" && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: "1px solid var(--border-hairline)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <span style={{ fontSize: 11, fontWeight: 600 }}>
                        Credentials (stored locally in <code>projects/.studio-secrets.json</code> ·
                        0600, never synced)
                      </span>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <span
                          className={`pill ${
                            cloudSync.credentials.hasAccessKey && cloudSync.credentials.hasSecretKey
                              ? "lime"
                              : "amber"
                          }`}
                        >
                          {cloudSync.credentials.hasAccessKey && cloudSync.credentials.hasSecretKey
                            ? `${cloudSync.credentials.source.toUpperCase()}: ${cloudSync.credentials.accessKeyPreview}`
                            : "NO CREDENTIALS"}
                        </span>
                        {cloudSync.credentials.source === "secrets-file" && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={saving}
                            onClick={() => void persistCurrentSettings({ clearCredentials: true })}
                          >
                            Clear Keys
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="form-grid">
                      <div className="field">
                        <label>Access Key ID</label>
                        <input
                          className="input"
                          type="text"
                          autoComplete="off"
                          value={accessKeyInput}
                          onChange={(e) => setAccessKeyInput(e.target.value)}
                          placeholder={
                            cloudSync.credentials.accessKeyPreview
                              ? `Saved (${cloudSync.credentials.accessKeyPreview}) — leave blank to keep`
                              : "Paste Access Key ID (or set STUDIO_S3_ACCESS_KEY_ID)"
                          }
                        />
                      </div>
                      <div className="field">
                        <label>Secret Access Key</label>
                        <input
                          className="input"
                          type="password"
                          autoComplete="new-password"
                          value={secretKeyInput}
                          onChange={(e) => setSecretKeyInput(e.target.value)}
                          placeholder={
                            cloudSync.credentials.hasSecretKey
                              ? "•••••••••••• — leave blank to keep"
                              : "Paste Secret Access Key (or set STUDIO_S3_SECRET_ACCESS_KEY)"
                          }
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Sync Scope & Automation */}
              <div className="section-card" style={{ padding: 14 }}>
                <div className="section-heading">
                  <span>Sync Scope &amp; Automation</span>
                  <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>
                    Incremental SHA-256 diffing · secrets always excluded
                  </span>
                </div>
                <div className="form-grid">
                  <label className="settings-checkbox-row">
                    <input
                      type="checkbox"
                      checked={cloud.syncStudioState}
                      onChange={(e) =>
                        setCloud((p) => ({ ...p, syncStudioState: e.target.checked }))
                      }
                    />
                    <span>Sync Studio state (`.studio-data.json` pipeline, notes, metrics, costs)</span>
                  </label>
                  <label className="settings-checkbox-row">
                    <input
                      type="checkbox"
                      checked={cloud.syncSourceCode}
                      onChange={(e) =>
                        setCloud((p) => ({ ...p, syncSourceCode: e.target.checked }))
                      }
                    />
                    <span>Sync project source (`visuals.js`, `score.js`, `timing.js`, `narration.json`)</span>
                  </label>
                  <label className="settings-checkbox-row">
                    <input
                      type="checkbox"
                      checked={cloud.syncRenderedMedia}
                      onChange={(e) =>
                        setCloud((p) => ({ ...p, syncRenderedMedia: e.target.checked }))
                      }
                    />
                    <span>Sync rendered media (`out/*.mp4`, thumbnails, stills, audio, captions)</span>
                  </label>
                  <label className="settings-checkbox-row">
                    <input
                      type="checkbox"
                      checked={cloud.autoSyncAfterRender}
                      onChange={(e) =>
                        setCloud((p) => ({ ...p, autoSyncAfterRender: e.target.checked }))
                      }
                    />
                    <span>Auto-push project artifacts after Render finishes</span>
                  </label>
                </div>

                {/* Live Cloud Sync Actions */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    marginTop: 12,
                    paddingTop: 12,
                    borderTop: "1px solid var(--border-hairline)",
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={testingCloud || syncingAction !== null}
                    onClick={() => void handleTestConnection()}
                  >
                    {testingCloud ? "Testing..." : "Test Connection"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={syncingAction !== null}
                    onClick={() => void handleCloudPush(true)}
                  >
                    {syncingAction === "dry-run" ? "Scanning..." : "Dry Run Diff"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-lime btn-sm"
                    disabled={syncingAction !== null}
                    onClick={() => void handleCloudPush(false)}
                  >
                    {syncingAction === "push" ? "Pushing..." : "Push Workspace ↑"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={syncingAction !== null}
                    onClick={() => void handleCloudPull()}
                  >
                    {syncingAction === "pull" ? "Pulling..." : "Pull from Cloud ↓"}
                  </button>
                </div>

                {testResult && (
                  <div
                    className={`settings-status-banner ${testResult.ok ? "ok" : "err"}`}
                    style={{ marginTop: 10 }}
                  >
                    <span>{testResult.ok ? "✓" : "✕"} {testResult.message}</span>
                    {testResult.latencyMs !== undefined && (
                      <span style={{ opacity: 0.75 }}>{testResult.latencyMs}ms</span>
                    )}
                  </div>
                )}

                {syncFeedback && (
                  <div
                    className={`settings-status-banner ${syncFeedback.ok ? "ok" : "err"}`}
                    style={{ marginTop: 8 }}
                  >
                    <span>{syncFeedback.ok ? "✓" : "✕"} {syncFeedback.text}</span>
                  </div>
                )}
              </div>

              {/* Sync History */}
              {cloudSync.history.length > 0 && (
                <div className="section-card" style={{ padding: 14 }}>
                  <div className="section-heading">
                    <span>Recent Cloud Sync Activity</span>
                    <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>
                      {Object.keys(cloudSync.syncedProjects).length} project(s) indexed
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {cloudSync.history.slice(0, 6).map((h) => (
                      <div key={h.id} className="sync-history-row">
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span className={`pill ${h.ok ? "lime" : "signal"}`}>
                            {h.direction.toUpperCase()}
                          </span>
                          <span style={{ fontWeight: 600 }}>{h.scope}</span>
                          <span style={{ color: "var(--ink-muted)" }}>{h.provider.toUpperCase()}</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 11 }}>
                          <span>
                            {h.direction === "push"
                              ? `↑ ${h.uploaded} · skip ${h.skipped}`
                              : `↓ ${h.downloaded} · skip ${h.skipped}`}
                          </span>
                          <span style={{ color: "var(--accent-cyan)" }}>
                            {formatBytes(h.bytesTransferred)}
                          </span>
                          <span style={{ color: "var(--ink-muted)" }}>
                            {new Date(h.at).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* PANEL 4: Integrations & Keys */}
          {tab === "integrations" && (
            <>
              <div className="section-card" style={{ padding: 14 }}>
                <div className="section-heading">
                  <span>Connected Services &amp; Environment Keys</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        onClose()
                        onOpenCostRates()
                      }}
                    >
                      Cost Rate Card ↗
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setTab("channels")}
                    >
                      Manage YT·TT·IG·FB →
                    </button>
                  </div>
                </div>

                <div className="integration-grid">
                  {integrations.map((item) => (
                    <div key={item.id} className="integration-card">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <span style={{ fontWeight: 600, fontSize: 12 }}>{item.label}</span>
                        <span className={`pill ${item.configured ? "lime" : ""}`}>
                          {item.configured ? "READY" : "UNSET"}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: "var(--ink-secondary)" }}>{item.detail}</div>
                      <div style={{ fontSize: 10, color: "var(--ink-muted)" }}>
                        Source: <code>{item.source}</code>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab !== "channels" && tab !== "voices" && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                paddingTop: 10,
                borderTop: "1px solid var(--border-hairline)",
              }}
            >
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={saving}
                onClick={() => void persistCurrentSettings({ reset: true })}
              >
                Reset Defaults
              </button>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={onClose}>
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={saving}
                  onClick={() => void handleSave()}
                >
                  {saving ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
