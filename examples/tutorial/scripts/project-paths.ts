import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, unlinkSync } from "node:fs"
import { homedir } from "node:os"
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"

export const ASPECT_SUFFIX_RE = /-(?:vertical|square)$/i
const SAFE_PROJECT_ID_RE = /^[a-z0-9][a-z0-9_-]{0,120}$/i
const TRACKED_ENV_PROJECTS_DIR_KEY = Symbol.for("code-motion.loadedEnvProjectsDir")

interface TrackedEnvProjectsDir {
  repoRoot: string
  value: string
}

function getTrackedEnvProjectsDir(): TrackedEnvProjectsDir | undefined {
  return (globalThis as Record<symbol, TrackedEnvProjectsDir | undefined>)[TRACKED_ENV_PROJECTS_DIR_KEY]
}

/**
 * Record when `loadSocialEnv` / `loadWorkspaceEnv` populates `process.env.CODE_MOTION_PROJECTS_DIR`
 * from a workspace's `.env`, so temp-dir unit tests targeting another `repoRoot` stay isolated.
 */
export function trackLoadedEnvProjectsDir(repoRoot: string, value: string): void {
  const trimmed = value.trim()
  if (!trimmed) return
  ;(globalThis as Record<symbol, TrackedEnvProjectsDir | undefined>)[TRACKED_ENV_PROJECTS_DIR_KEY] = {
    repoRoot: resolve(repoRoot),
    value: trimmed,
  }
}

export function expandHomePath(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed === "~") return homedir()
  if (trimmed.startsWith("~/") || trimmed.startsWith("~\\")) {
    return join(homedir(), trimmed.slice(2))
  }
  return trimmed
}

export function readEnvKeyFromFile(envPath: string, keyName: string): string | undefined {
  if (!existsSync(envPath)) return undefined
  try {
    const content = readFileSync(envPath, "utf8")
    for (const rawLine of content.split("\n")) {
      const line = rawLine.trim()
      if (!line || line.startsWith("#")) continue
      const eq = line.indexOf("=")
      if (eq === -1) continue
      const key = line.slice(0, eq).trim()
      if (key !== keyName) continue
      let val = line.slice(eq + 1).trim()
      if (
        val.length >= 2 &&
        ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))
      ) {
        val = val.slice(1, -1).trim()
      }
      return val || undefined
    }
  } catch {
    // Ignore unreadable .env file
  }
  return undefined
}

function resolveConfiguredPath(repoRoot: string, rawPath: string): string {
  const expanded = expandHomePath(rawPath)
  return isAbsolute(expanded) ? resolve(expanded) : resolve(repoRoot, expanded)
}

function isTutorialLayout(tutorialRoot: string): boolean {
  const abs = resolve(tutorialRoot)
  return basename(abs) === "tutorial" && basename(dirname(abs)) === "examples"
}

function detectAutoLoadedDotenvRepoRoot(rawEnv: string): string | undefined {
  const cwd = resolve(process.cwd())
  const cwdEnvVal = readEnvKeyFromFile(join(cwd, ".env"), "CODE_MOTION_PROJECTS_DIR")
  if (cwdEnvVal && cwdEnvVal === rawEnv) {
    return isTutorialLayout(cwd) ? resolve(cwd, "..", "..") : cwd
  }
  const tutorialEnvVal = readEnvKeyFromFile(
    join(cwd, "examples", "tutorial", ".env"),
    "CODE_MOTION_PROJECTS_DIR"
  )
  if (tutorialEnvVal && tutorialEnvVal === rawEnv) {
    return cwd
  }
  return undefined
}

export function resolveProjectsRoot(repoRoot: string, env: NodeJS.ProcessEnv = process.env): string {
  const absRepo = resolve(repoRoot)
  const rawEnv = env.CODE_MOTION_PROJECTS_DIR?.trim()
  const tracked = getTrackedEnvProjectsDir()
  const fromDifferentTrackedRepo =
    env === process.env &&
    tracked !== undefined &&
    tracked.value === rawEnv &&
    absRepo !== tracked.repoRoot
  const autoDotenvOrigin =
    env === process.env && rawEnv ? detectAutoLoadedDotenvRepoRoot(rawEnv) : undefined
  const fromDifferentAutoDotenv =
    autoDotenvOrigin !== undefined && absRepo !== autoDotenvOrigin

  if (rawEnv && !fromDifferentTrackedRepo && !fromDifferentAutoDotenv) {
    return resolveConfiguredPath(absRepo, rawEnv)
  }

  for (const envPath of [join(absRepo, "examples", "tutorial", ".env"), join(absRepo, ".env")]) {
    const fileVal = readEnvKeyFromFile(envPath, "CODE_MOTION_PROJECTS_DIR")
    if (fileVal) {
      return resolveConfiguredPath(absRepo, fileVal)
    }
  }

  return join(absRepo, "projects")
}

export function resolveProjectsRootFromTutorial(
  tutorialRoot: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  return resolveProjectsRoot(resolve(tutorialRoot, "..", ".."), env)
}

export function isCustomProjectsRoot(repoRoot: string, env: NodeJS.ProcessEnv = process.env): boolean {
  return resolve(resolveProjectsRoot(repoRoot, env)) !== resolve(repoRoot, "projects")
}

/**
 * Resolve a workspace-relative path, mapping logical `projects/...` paths to `resolveProjectsRoot(repoRoot)`.
 */
export function resolveWorkspaceRelPath(
  repoRoot: string,
  relPath: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const normalized = relPath.replace(/\\/g, "/").replace(/^\/+/, "")
  if (normalized === "projects") {
    return resolveProjectsRoot(repoRoot, env)
  }
  if (normalized.startsWith("projects/")) {
    return resolve(resolveProjectsRoot(repoRoot, env), normalized.slice("projects/".length))
  }
  return resolve(repoRoot, relPath)
}

export function resolveCredentialsDir(repoRoot: string, env: NodeJS.ProcessEnv = process.env): string {
  const absRepo = resolve(repoRoot)
  const projectsRoot = resolveProjectsRoot(absRepo, env)
  if (resolve(projectsRoot) !== resolve(absRepo, "projects")) {
    return projectsRoot
  }
  return join(absRepo, "examples", "tutorial")
}

export function resolveCredentialsDirFromTutorial(
  tutorialRoot: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const absTutorial = resolve(tutorialRoot)
  if (!isTutorialLayout(absTutorial)) {
    return absTutorial
  }
  return resolveCredentialsDir(resolve(absTutorial, "..", ".."), env)
}

export function resolveCredentialFileForRead(
  tutorialRoot: string,
  fileName: string,
  opts?: { env?: NodeJS.ProcessEnv; includeRepoRoot?: boolean }
): string {
  const env = opts?.env ?? process.env
  const absTutorial = resolve(tutorialRoot)
  if (!isTutorialLayout(absTutorial)) {
    return join(absTutorial, fileName)
  }
  const repoRoot = resolve(absTutorial, "..", "..")
  const primaryDir = resolveCredentialsDir(repoRoot, env)
  const primaryPath = join(primaryDir, fileName)
  if (existsSync(primaryPath)) return primaryPath

  const projectsRoot = resolveProjectsRoot(repoRoot, env)
  const secondaryDir = primaryDir === absTutorial ? projectsRoot : absTutorial
  const secondaryPath = join(secondaryDir, fileName)
  if (existsSync(secondaryPath)) return secondaryPath

  if (opts?.includeRepoRoot) {
    const repoPath = join(repoRoot, fileName)
    if (existsSync(repoPath)) return repoPath
  }

  return primaryPath
}

export function listCredentialDirsForScan(
  repoRoot: string,
  env: NodeJS.ProcessEnv = process.env
): string[] {
  const absRepo = resolve(repoRoot)
  const candidates = [
    resolveCredentialsDir(absRepo, env),
    join(absRepo, "examples", "tutorial"),
  ]
  const seen = new Set<string>()
  const dirs: string[] = []
  for (const dir of candidates) {
    const norm = resolve(dir)
    if (seen.has(norm) || !existsSync(norm)) continue
    seen.add(norm)
    dirs.push(norm)
  }
  return dirs
}

function isWithinDir(candidate: string, base: string): boolean {
  const rel = relative(base, candidate)
  return rel === "" || (!rel.startsWith("..") && !rel.startsWith(sep) && !rel.includes(":"))
}

/**
 * Strip a trailing aspect suffix (`-vertical` or `-square`) from a video id.
 */
export function stripAspectSuffix(id: string): string {
  return id.replace(ASPECT_SUFFIX_RE, "")
}

/**
 * Resolve a local project directory under `resolveProjectsRoot` (`<id>` or `<baseId>` when `-vertical` or `-square`).
 */
export function resolveProjectDir(tutorialRoot: string, id: string): string | null {
  if (!id || !SAFE_PROJECT_ID_RE.test(id)) return null
  const projectsRoot = resolveProjectsRootFromTutorial(tutorialRoot)
  const baseId = stripAspectSuffix(id)
  if (!baseId || !SAFE_PROJECT_ID_RE.test(baseId)) return null

  const exactDir = resolve(projectsRoot, id)
  if (isWithinDir(exactDir, projectsRoot) && existsSync(exactDir)) return exactDir
  const baseDir = resolve(projectsRoot, baseId)
  if (isWithinDir(baseDir, projectsRoot) && existsSync(baseDir)) return baseDir
  return null
}

function copyMediaDir(
  srcDir: string,
  destDir: string,
  realProjectRoot: string,
  filter?: (name: string) => boolean
) {
  if (!existsSync(srcDir)) return
  mkdirSync(destDir, { recursive: true })
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const src = join(srcDir, entry.name)
    const dest = join(destDir, entry.name)
    if (entry.isDirectory()) {
      copyMediaDir(src, dest, realProjectRoot, filter)
      continue
    }
    if (filter && !filter(entry.name)) continue
    try {
      const real = realpathSync(src)
      if (!isWithinDir(real, realProjectRoot)) continue
      try {
        unlinkSync(dest)
      } catch {}
      copyFileSync(real, dest)
    } catch {
      // Ignore broken symlinks or unreadable files
    }
  }
}

/**
 * Remotion's serve-handler returns 404 for symlinks inside `publicDir`.
 * Ensure project audio (.mp3/.wav), captions (*-captions.json), and `images/`/`maps/`/`clips/`/`3d/` exist as concrete files in `examples/tutorial/public/`.
 */
export function syncProjectAssetsToPublic(tutorialRoot: string, projectDir: string) {
  const realProjectRoot = realpathSync(projectDir)
  const publicDir = join(tutorialRoot, "public")
  mkdirSync(publicDir, { recursive: true })
  for (const entry of readdirSync(projectDir, { withFileTypes: true })) {
    if (!entry.isDirectory() && (/\.(mp3|wav)$/i.test(entry.name) || /-captions\.json$/i.test(entry.name))) {
      const src = join(projectDir, entry.name)
      const dest = join(publicDir, entry.name)
      try {
        const real = realpathSync(src)
        if (!isWithinDir(real, realProjectRoot)) continue
        try {
          unlinkSync(dest)
        } catch {}
        copyFileSync(real, dest)
      } catch {}
    }
  }
  const projectImages = join(projectDir, "images")
  if (existsSync(projectImages)) {
    copyMediaDir(projectImages, join(publicDir, "images"), realProjectRoot)
  }
  const projectMaps = join(projectDir, "maps")
  if (existsSync(projectMaps)) {
    copyMediaDir(projectMaps, join(publicDir, "maps"), realProjectRoot, (name) => !name.startsWith("."))
  }
  const projectClips = join(projectDir, "clips")
  if (existsSync(projectClips)) {
    copyMediaDir(projectClips, join(publicDir, "clips"), realProjectRoot, (name) => !name.startsWith("."))
  }
  const project3d = join(projectDir, "3d")
  if (existsSync(project3d)) {
    copyMediaDir(project3d, join(publicDir, "3d"), realProjectRoot, (name) => !name.startsWith("."))
  }
}
