import { randomBytes } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import {
  DEFAULT_COST_RATES,
  sanitizeCostRates,
  sanitizeProjectCostOverride,
} from "./cost"
import type {
  CostRates,
  IdeaSuggestion,
  MetricSnapshot,
  PlatformCode,
  PlatformPerformance,
  ProjectCostOverride,
  ProjectOverride,
  StudioDataFile,
} from "./types"

export const DEFAULT_STUDIO_DATA: StudioDataFile = {
  version: 1,
  updatedAt: new Date().toISOString(),
  channelGoals: {
    targetFollowers: 10000,
    weeklyUploadsTarget: 4,
    primaryNiche: "Code-Motion Explainers, Tech Disasters, Hidden History & Thai Folklore",
    targetAudience: "both",
  },
  costRates: { ...DEFAULT_COST_RATES },
  overrides: {},
  savedIdeas: [],
  aiAdviceHistory: [],
}

export function getStudioDataPath(repoRoot: string): string {
  return join(repoRoot, "projects", ".studio-data.json")
}

export function loadStudioData(dataPath: string): StudioDataFile {
  if (!existsSync(dataPath)) {
    return structuredClone(DEFAULT_STUDIO_DATA)
  }
  try {
    const raw = JSON.parse(readFileSync(dataPath, "utf8")) as Partial<StudioDataFile>
    return {
      version: 1,
      updatedAt: raw.updatedAt ?? new Date().toISOString(),
      channelGoals: {
        ...DEFAULT_STUDIO_DATA.channelGoals,
        ...(raw.channelGoals ?? {}),
      },
      costRates: sanitizeCostRates(raw.costRates),
      overrides: raw.overrides && typeof raw.overrides === "object" ? raw.overrides : {},
      savedIdeas: Array.isArray(raw.savedIdeas) ? raw.savedIdeas : [],
      youtubeSync: raw.youtubeSync,
      channelSyncs: raw.channelSyncs && typeof raw.channelSyncs === "object" ? raw.channelSyncs : {},
      aiAdviceHistory: Array.isArray(raw.aiAdviceHistory) ? raw.aiAdviceHistory : [],
    }
  } catch {
    return structuredClone(DEFAULT_STUDIO_DATA)
  }
}

const dataPathLocks = new Map<string, Promise<unknown>>()

/**
 * Serializes read-modify-write operations on a given Studio data file path
 * so concurrent requests cannot race on temp files or overwrite each other's updates.
 */
export async function withStudioDataLock<T>(
  dataPath: string,
  fn: () => Promise<T> | T
): Promise<T> {
  const key = resolve(dataPath)
  const prev = dataPathLocks.get(key) ?? Promise.resolve()
  let release!: () => void
  const next = new Promise<void>((res) => {
    release = res
  })
  const tail = prev.then(() => next)
  dataPathLocks.set(key, tail)

  await prev
  try {
    return await fn()
  } finally {
    release()
    if (dataPathLocks.get(key) === tail) {
      dataPathLocks.delete(key)
    }
  }
}

export function saveStudioData(dataPath: string, data: StudioDataFile): void {
  mkdirSync(dirname(dataPath), { recursive: true })
  const next: StudioDataFile = {
    ...data,
    version: 1,
    updatedAt: new Date().toISOString(),
  }
  const tmpPath = `${dataPath}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`
  writeFileSync(tmpPath, JSON.stringify(next, null, 2) + "\n", "utf8")
  renameSync(tmpPath, dataPath)
}

export function upsertProjectOverride(
  data: StudioDataFile,
  id: string,
  patch: Partial<ProjectOverride>
): ProjectOverride {
  const existing = data.overrides[id] ?? { id }
  const now = new Date().toISOString()
  const merged: ProjectOverride = {
    ...existing,
    ...patch,
    id,
    checklist: patch.checklist
      ? { ...(existing.checklist ?? {}), ...patch.checklist }
      : existing.checklist,
    performance: patch.performance
      ? { ...(existing.performance ?? {}), ...patch.performance }
      : existing.performance,
    cost: patch.cost
      ? sanitizeProjectCostOverride({ ...(existing.cost ?? {}), ...patch.cost })
      : existing.cost,
    createdAt: existing.createdAt ?? now,
    updatedAt: now,
  }
  data.overrides[id] = merged
  return merged
}

export function updateCostRates(
  data: StudioDataFile,
  patch: Partial<CostRates>,
  reset = false
): CostRates {
  const base = reset ? DEFAULT_COST_RATES : sanitizeCostRates(data.costRates)
  const next = sanitizeCostRates({ ...base, ...patch })
  data.costRates = next
  return next
}

export function upsertProjectCost(
  data: StudioDataFile,
  projectId: string,
  patch: Partial<ProjectCostOverride>,
  reset = false
): ProjectOverride {
  const existing = data.overrides[projectId] ?? { id: projectId }
  const now = new Date().toISOString()
  const nextCost = reset
    ? undefined
    : sanitizeProjectCostOverride({ ...(existing.cost ?? {}), ...patch })
  if (nextCost) {
    if (patch.aiIterations === null) delete nextCost.aiIterations
    if (patch.aiCostOverrideUsd === null) delete nextCost.aiCostOverrideUsd
    if (patch.renderCostOverrideUsd === null) delete nextCost.renderCostOverrideUsd
  }
  const merged: ProjectOverride = {
    ...existing,
    id: projectId,
    cost: nextCost && Object.keys(nextCost).length > 0 ? nextCost : undefined,
    createdAt: existing.createdAt ?? now,
    updatedAt: now,
  }
  data.overrides[projectId] = merged
  return merged
}

export function upsertPlatformPerformance(
  data: StudioDataFile,
  projectId: string,
  platform: PlatformCode,
  metrics: Omit<PlatformPerformance, "platform">
): ProjectOverride {
  const existing = data.overrides[projectId] ?? { id: projectId }
  const now = new Date().toISOString()
  const prevPlatform = existing.performance?.[platform]

  const entry: PlatformPerformance = {
    ...(prevPlatform ?? {}),
    ...metrics,
    platform,
    views: Math.max(0, Math.round(Number(metrics.views) || 0)),
    likes: Math.max(0, Math.round(Number(metrics.likes) || 0)),
    comments: Math.max(0, Math.round(Number(metrics.comments) || 0)),
    shares: Math.max(0, Math.round(Number(metrics.shares) || 0)),
    saves: Math.max(0, Math.round(Number(metrics.saves) || 0)),
    followersGained: Math.max(0, Math.round(Number(metrics.followersGained) || 0)),
    avgWatchPercent:
      metrics.avgWatchPercent !== undefined && Number.isFinite(Number(metrics.avgWatchPercent))
        ? Math.max(0, Math.min(200, Number(metrics.avgWatchPercent)))
        : prevPlatform?.avgWatchPercent,
    ctrPercent:
      metrics.ctrPercent !== undefined && Number.isFinite(Number(metrics.ctrPercent))
        ? Math.max(0, Math.min(100, Number(metrics.ctrPercent)))
        : prevPlatform?.ctrPercent,
    syncedAt: metrics.syncedAt ?? now,
  }

  const snapshot: MetricSnapshot = {
    at: now,
    platform,
    views: entry.views,
    likes: entry.likes,
    comments: entry.comments,
    shares: entry.shares,
    saves: entry.saves,
    followersGained: entry.followersGained,
    avgWatchPercent: entry.avgWatchPercent,
    ctrPercent: entry.ctrPercent,
  }

  const snapshots = [...(existing.snapshots ?? []), snapshot].slice(-60)

  const shouldPromoteToPublished =
    !existing.status && (entry.views > 0 || Boolean(entry.url?.trim()))

  const merged: ProjectOverride = {
    ...existing,
    id: projectId,
    status: shouldPromoteToPublished ? "published" : existing.status,
    performance: {
      ...(existing.performance ?? {}),
      [platform]: entry,
    },
    snapshots,
    createdAt: existing.createdAt ?? now,
    updatedAt: now,
  }
  data.overrides[projectId] = merged
  return merged
}

export function deleteDraftProject(data: StudioDataFile, id: string): boolean {
  const existing = data.overrides[id]
  if (!existing || !existing.isDraftOnly) return false
  delete data.overrides[id]
  return true
}

export function saveOrUpdateIdea(data: StudioDataFile, idea: IdeaSuggestion): IdeaSuggestion {
  const idx = data.savedIdeas.findIndex((x) => x.id === idea.id)
  if (idx >= 0) {
    data.savedIdeas[idx] = { ...data.savedIdeas[idx], ...idea, saved: true }
    return data.savedIdeas[idx]
  }
  const saved = { ...idea, saved: true }
  data.savedIdeas.unshift(saved)
  return saved
}
