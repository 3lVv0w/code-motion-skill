import { existsSync, realpathSync } from "node:fs"
import { relative, resolve, sep } from "node:path"
import type { PlatformCode, ProjectOverride, ReviewChecklist, WorkflowStatus } from "./types"
import { ALL_PLATFORMS } from "./types"

export const VALID_WORKFLOW_STATUSES: WorkflowStatus[] = [
  "draft",
  "in-progress",
  "ready-to-review",
  "published",
]

const VALID_PRIORITIES = new Set(["high", "medium", "low"])
const VALID_LANGS = new Set(["en", "th", "bilingual"])
const VALID_CHECKLIST_KEYS: Array<keyof ReviewChecklist> = [
  "hook3s",
  "lintClean",
  "audioNormalized",
  "captionsSynced",
  "thumbnailReady",
  "ctaAndSeries",
]

function hasHiddenSegment(relPath: string): boolean {
  return relPath
    .split(/[\\/]/)
    .some((seg) => seg.length > 0 && seg.startsWith("."))
}

function isWithinRoot(candidatePath: string, rootPath: string): boolean {
  const rel = relative(rootPath, candidatePath)
  return rel.length > 0 && !rel.startsWith("..") && !rel.startsWith(sep) && !rel.includes(":")
}

function containsBlockedSecretName(resolvedPath: string): boolean {
  const lower = resolvedPath.toLowerCase()
  return (
    lower.includes("/.env") ||
    lower.endsWith(".env") ||
    lower.includes("token.json") ||
    lower.includes("client_secrets")
  )
}

/**
 * Validates that a media file requested via `/media/...` resides strictly inside
 * `projects/` or `examples/tutorial/`, has no hidden (dotfile/dotdir) segments,
 * does not reference secrets, and does not escape via symlinks.
 */
export function isAllowedMediaPath(repoRoot: string, fullPath: string): boolean {
  const projectsRoot = resolve(repoRoot, "projects")
  const tutorialRoot = resolve(repoRoot, "examples", "tutorial")
  const resolved = resolve(fullPath)

  const inProjects = isWithinRoot(resolved, projectsRoot)
  const inTutorial = isWithinRoot(resolved, tutorialRoot)
  if (!inProjects && !inTutorial) return false

  const relFromBase = inProjects ? relative(projectsRoot, resolved) : relative(tutorialRoot, resolved)
  if (hasHiddenSegment(relFromBase) || containsBlockedSecretName(resolved)) {
    return false
  }

  // If the target exists on disk, also verify its realpath cannot escape via symlinks
  if (existsSync(resolved)) {
    try {
      const realTarget = realpathSync(resolved)
      const realProjects = existsSync(projectsRoot) ? realpathSync(projectsRoot) : projectsRoot
      const realTutorial = existsSync(tutorialRoot) ? realpathSync(tutorialRoot) : tutorialRoot
      const realInProjects = isWithinRoot(realTarget, realProjects)
      const realInTutorial = isWithinRoot(realTarget, realTutorial)
      if (!realInProjects && !realInTutorial) return false

      const realRel = realInProjects
        ? relative(realProjects, realTarget)
        : relative(realTutorial, realTarget)
      if (hasHiddenSegment(realRel) || containsBlockedSecretName(realTarget)) {
        return false
      }
    } catch {
      return false
    }
  }

  return true
}

/**
 * Validates that a font file requested via `/fonts/...` stays strictly inside `fontsDir`
 * (including after symlink resolution) and has no hidden segments.
 */
export function isAllowedFontPath(fontsDir: string, fullPath: string): boolean {
  const base = resolve(fontsDir)
  const resolved = resolve(fullPath)
  if (!isWithinRoot(resolved, base)) return false
  if (hasHiddenSegment(relative(base, resolved))) return false
  if (existsSync(resolved)) {
    try {
      const realBase = existsSync(base) ? realpathSync(base) : base
      const realTarget = realpathSync(resolved)
      if (!isWithinRoot(realTarget, realBase)) return false
      if (hasHiddenSegment(relative(realBase, realTarget))) return false
    } catch {
      return false
    }
  }
  return true
}

/**
 * Parses an HTTP `Range: bytes=start-end` header against a known file size.
 * Returns `{ ok: true, start, end }`, `{ ok: false }` for unsatisfiable 416, or `null` if header is not a byte range.
 */
export function parseByteRange(
  rangeHeader: string,
  size: number
): { ok: true; start: number; end: number } | { ok: false } | null {
  const match = rangeHeader.match(/bytes=(\d*)-(\d*)/)
  if (!match) return null
  if (!match[1] && !match[2]) return { ok: false }
  if (size <= 0) return { ok: false }

  let start: number
  let end: number
  if (!match[1] && match[2]) {
    // Suffix byte range: bytes=-500
    const suffix = Number(match[2])
    if (!Number.isFinite(suffix) || suffix <= 0) return { ok: false }
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= size || start > end) {
    return { ok: false }
  }
  return { ok: true, start, end }
}

/**
 * Whitelists and validates fields accepted by `PATCH /api/projects/:id`.
 * Prevents arbitrary keys or protected internal properties from being written into `.studio-data.json`.
 */
export function sanitizeProjectPatch(
  raw: Record<string, unknown>
): { ok: true; patch: Partial<ProjectOverride> } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Request body must be a JSON object." }
  }

  const patch: Partial<ProjectOverride> = {}

  if ("status" in raw && raw.status !== undefined) {
    if (
      typeof raw.status !== "string" ||
      !VALID_WORKFLOW_STATUSES.includes(raw.status as WorkflowStatus)
    ) {
      return { ok: false, error: "Invalid workflow status" }
    }
    patch.status = raw.status as WorkflowStatus
  }

  if ("title" in raw && typeof raw.title === "string") {
    const t = raw.title.trim()
    if (t) patch.title = t
  }
  if ("topic" in raw && typeof raw.topic === "string") {
    const t = raw.topic.trim()
    if (t) patch.topic = t
  }
  if ("style" in raw && typeof raw.style === "string") {
    const s = raw.style.trim()
    if (s) patch.style = s
  }
  if ("lang" in raw && raw.lang !== undefined) {
    if (typeof raw.lang !== "string" || !VALID_LANGS.has(raw.lang)) {
      return { ok: false, error: "Invalid language (expected en, th, or bilingual)." }
    }
    patch.lang = raw.lang as "en" | "th" | "bilingual"
  }
  if ("series" in raw) {
    if (raw.series === undefined || raw.series === null || raw.series === "") {
      patch.series = undefined
    } else if (typeof raw.series === "string") {
      patch.series = raw.series.trim() || undefined
    }
  }
  if ("episode" in raw) {
    if (raw.episode === undefined || raw.episode === null || raw.episode === "") {
      patch.episode = undefined
    } else {
      const ep = Number(raw.episode)
      if (!Number.isFinite(ep) || ep < 0) {
        return { ok: false, error: "Invalid episode number." }
      }
      patch.episode = Math.round(ep)
    }
  }
  if ("hookText" in raw) {
    if (raw.hookText === undefined || raw.hookText === null || raw.hookText === "") {
      patch.hookText = undefined
    } else if (typeof raw.hookText === "string") {
      patch.hookText = raw.hookText.trim() || undefined
    }
  }
  if ("notes" in raw && typeof raw.notes === "string") {
    patch.notes = raw.notes
  }
  if ("priority" in raw && raw.priority !== undefined) {
    if (typeof raw.priority !== "string" || !VALID_PRIORITIES.has(raw.priority)) {
      return { ok: false, error: "Invalid priority (expected high, medium, or low)." }
    }
    patch.priority = raw.priority as "high" | "medium" | "low"
  }
  if ("targetDate" in raw) {
    if (raw.targetDate === undefined || raw.targetDate === null || raw.targetDate === "") {
      patch.targetDate = undefined
    } else if (typeof raw.targetDate === "string") {
      patch.targetDate = raw.targetDate.trim() || undefined
    }
  }
  if ("tags" in raw && Array.isArray(raw.tags)) {
    patch.tags = raw.tags
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim())
      .filter(Boolean)
  }
  if ("targetPlatforms" in raw && Array.isArray(raw.targetPlatforms)) {
    patch.targetPlatforms = raw.targetPlatforms.filter(
      (p): p is PlatformCode => typeof p === "string" && ALL_PLATFORMS.includes(p as PlatformCode)
    )
  }
  if ("checklist" in raw && raw.checklist && typeof raw.checklist === "object" && !Array.isArray(raw.checklist)) {
    const cleanChecklist: Partial<ReviewChecklist> = {}
    const src = raw.checklist as Record<string, unknown>
    for (const key of VALID_CHECKLIST_KEYS) {
      if (key in src && typeof src[key] === "boolean") {
        cleanChecklist[key] = src[key] as boolean
      }
    }
    patch.checklist = cleanChecklist
  }

  return { ok: true, patch }
}
