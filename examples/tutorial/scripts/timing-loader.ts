import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { resolveProjectsRootFromTutorial, stripAspectSuffix } from "./project-paths"

export interface BeatEntry {
  id: string
  len: number
  label?: string
  start: number
  end: number
}

export interface LoadedTimingTable {
  beats: BeatEntry[]
  B: Record<string, BeatEntry>
  duration: number
  sourcePath: string
}

export function resolveTimingPath(
  tutorialRoot: string,
  id: string,
  projectDir: string | null
): string | null {
  const baseId = stripAspectSuffix(id)
  const candidates: string[] = [join(tutorialRoot, `src/videos/${id}/timing.js`)]
  if (projectDir) {
    candidates.push(join(projectDir, "timing.js"))
  } else {
    const projectsRoot = resolveProjectsRootFromTutorial(tutorialRoot)
    candidates.push(join(projectsRoot, baseId, "timing.js"))
  }
  if (baseId !== id) {
    candidates.push(join(tutorialRoot, `src/videos/${baseId}/timing.js`))
  }

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

export function loadTimingTableFromSource(
  beatsCode: string,
  timingCode: string,
  id: string,
  sourcePath: string
): LoadedTimingTable | null {
  const windowObj: Record<string, unknown> = {}
  const ctx = {
    window: windowObj,
    Math,
    Object,
    Array,
    Number,
    String,
    Boolean,
  }
  runInNewContext(beatsCode, ctx, { timeout: 1000, filename: "beats.js" })
  runInNewContext(timingCode, ctx, { timeout: 1000, filename: sourcePath })

  const timingMap = windowObj.TIMING as Record<string, unknown> | undefined
  if (!timingMap || typeof timingMap !== "object") return null

  const baseId = stripAspectSuffix(id)
  const rawTable = (timingMap[id] ?? timingMap[baseId] ?? Object.values(timingMap)[0]) as
    | { beats?: BeatEntry[]; B?: Record<string, BeatEntry>; duration?: number }
    | undefined

  if (!rawTable || !Array.isArray(rawTable.beats)) return null

  const beats = rawTable.beats.map((b) => ({
    id: String(b.id),
    len: Number(b.len),
    ...(b.label !== undefined ? { label: String(b.label) } : {}),
    start: Number(b.start),
    end: Number(b.end),
  }))
  const B = Object.fromEntries(beats.map((b) => [b.id, b])) as Record<string, BeatEntry>
  const duration =
    typeof rawTable.duration === "number"
      ? rawTable.duration
      : beats.reduce((acc, b) => Math.max(acc, b.end), 0)

  return { beats, B, duration, sourcePath }
}

export function loadVideoTimingTable(
  tutorialRoot: string,
  id: string,
  projectDir: string | null
): LoadedTimingTable | null {
  const timingPath = resolveTimingPath(tutorialRoot, id, projectDir)
  if (!timingPath) return null
  const beatsPath = join(tutorialRoot, "src/lib/beats.js")
  if (!existsSync(beatsPath)) {
    throw new Error(`Missing beats helper at ${beatsPath}`)
  }
  const beatsCode = readFileSync(beatsPath, "utf8")
  const timingCode = readFileSync(timingPath, "utf8")
  return loadTimingTableFromSource(beatsCode, timingCode, id, timingPath)
}
