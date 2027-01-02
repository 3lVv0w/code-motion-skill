// bun run lint:static <id> [--json]
// Zero-browser static code linter enforcing core code-motion rules in visuals.js & score.js:
//   1. valid-video-id          Base video ID must match [a-zA-Z0-9-]+
//   2. no-nondeterministic-rng Ban Math.random() and Date.now() in visuals.js & score.js
//   3. no-thai-char-slice      Ban character .slice()/.substring()/.substr() in Thai/clustered-script visuals.js
//   4. explicit-lang           Require `lang:` in window.VIDEOS[<id>] registration
// Inline opt-out: `// code-motion-ignore <rule-id>` or `// code-motion-ignore all` (on the line or preceding line).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { resolveProjectDir, stripAspectSuffix } from "./project-paths"
import { parseArgs } from "./social-utils"

export type StaticLintRuleId =
  | "valid-video-id"
  | "no-nondeterministic-rng"
  | "no-thai-char-slice"
  | "explicit-lang"

export interface StaticLintFinding {
  rule: StaticLintRuleId
  severity: "error"
  file: string
  line?: number
  message: string
  remediation: string
}

export interface StaticLintResult {
  projectId: string
  projectDir: string
  ok: boolean
  errors: StaticLintFinding[]
  checkedFiles: string[]
}

const VALID_VIDEO_ID_RE = /^[a-zA-Z0-9-]+$/
const CLUSTERED_SCRIPT_RE = /[\u0E00-\u0E7F\u0900-\u097F\u1780-\u17FF]/
const CLUSTERED_LANG_RE = /\blang\s*:\s*['"](?:th|hi|km|lo|my|ta|te|kn|ml|bn)(?:[-_][^'"]*)?['"]/i
const EXPLICIT_LANG_RE = /\blang\s*:\s*['"][a-zA-Z]{2,3}(?:[-_][a-zA-Z0-9]+)*['"]/
const IGNORE_COMMENT_RE = /code-motion-ignore\s+([a-z0-9_,-]+(?:\s*,\s*[a-z0-9_,-]+)*)/gi

function extractIgnoredRules(line: string): Set<string> {
  const ignored = new Set<string>()
  IGNORE_COMMENT_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = IGNORE_COMMENT_RE.exec(line)) !== null) {
    for (const part of m[1]!.split(/[,\s]+/)) {
      const clean = part.trim().toLowerCase()
      if (clean) ignored.add(clean)
    }
  }
  return ignored
}

function isRuleIgnoredOnLine(lines: string[], idx: number, rule: StaticLintRuleId): boolean {
  const here = extractIgnoredRules(lines[idx] ?? "")
  if (here.has("all") || here.has(rule)) return true
  if (idx > 0) {
    const prevLine = (lines[idx - 1] ?? "").trim()
    if (prevLine.startsWith("//") || prevLine.startsWith("/*")) {
      const prev = extractIgnoredRules(prevLine)
      if (prev.has("all") || prev.has(rule)) return true
    }
  }
  return false
}

function hasFileLevelIgnore(source: string, rule: StaticLintRuleId): boolean {
  const lines = source.split(/\r?\n/)
  for (const raw of lines) {
    const trimmed = raw.trim()
    if (!trimmed.startsWith("//") && !trimmed.startsWith("/*")) continue
    const rules = extractIgnoredRules(trimmed)
    if (rules.has("all") || rules.has(rule)) return true
  }
  return false
}

/**
 * Replaces JS `//` and `/* ... *\/` comments with spaces while preserving newlines and string/template literals
 * so line numbers remain 1:1 with the original source.
 */
export function stripJsCommentsPreserveLines(code: string): string {
  const out: string[] = []
  let i = 0
  let quote: "'" | '"' | "`" | null = null
  let inLineComment = false
  let inBlockComment = false

  while (i < code.length) {
    const ch = code[i]!
    const next = code[i + 1] ?? ""

    if (inLineComment) {
      if (ch === "\n") {
        inLineComment = false
        out.push("\n")
      } else {
        out.push(" ")
      }
      i++
      continue
    }

    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false
        out.push("  ")
        i += 2
      } else {
        out.push(ch === "\n" ? "\n" : " ")
        i++
      }
      continue
    }

    if (quote) {
      out.push(ch)
      if (ch === "\\" && i + 1 < code.length) {
        out.push(next)
        i += 2
        continue
      }
      if (ch === quote) quote = null
      i++
      continue
    }

    if (ch === "/" && next === "/") {
      inLineComment = true
      out.push("  ")
      i += 2
      continue
    }
    if (ch === "/" && next === "*") {
      inBlockComment = true
      out.push("  ")
      i += 2
      continue
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch
    }
    out.push(ch)
    i++
  }

  return out.join("")
}

const SAFE_ARRAY_SLICE_RE =
  /(?:\b(?:bez|Array\.from|Object\.(?:keys|values|entries)|(?:window\.)?LAYOUT\.wrap|pts|points|items|beats|arr|keys|verts|coords|lines|cards|rows|cols|segments|segs|graphemes|clusters|frames|data|list|nodes|edges|chunks|stops|samples|palette|colors|entries)\b(?:\((?:[^()]|\([^()]*\))*\))?|\.\s*(?:filter|map|flat|flatMap|concat|reverse|sort)\s*\((?:[^()]|\([^()]*\))*\)|\.\s*split\s*\(\s*(?!(['"`])\1\s*\))(?:[^()]|\([^()]*\))*\)|\]|(?:\|\||\?\?)\s*\[\s*\]\s*\))\s*\.\s*slice\s*\(/i

const CLUSTERED_LITERAL_SLICE_RE =
  /['"`][^'"`\n]*[\u0E00-\u0E7F\u0900-\u097F\u1780-\u17FF][^'"`\n]*['"`]\s*\.\s*(?:slice|substring|substr)\s*\(/

const COMPILATION_MOVIE_ID_RE = /(?:-movie|-full(?:-emoji)?)$/i
const SHARED_WINDOW_EXPORT_RE = /\bwindow\.([A-Za-z0-9_$]+)\s*=/g
const IGNORED_SHARED_GLOBALS = new Set(["VIDEOS", "TIMING", "H", "LAYOUT"])

const sharedEngineFileCache = new Map<
  string,
  { mtimeMs: number; size: number; stripped: string; symbols: Array<{ sym: string; re: RegExp }> }
>()

function getCachedSharedEngineFile(fullPath: string) {
  try {
    const st = statSync(fullPath)
    const cached = sharedEngineFileCache.get(fullPath)
    if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
      return cached
    }
    const stripped = stripJsCommentsPreserveLines(readFileSync(fullPath, "utf8"))
    SHARED_WINDOW_EXPORT_RE.lastIndex = 0
    const seen = new Set<string>()
    const symbols: Array<{ sym: string; re: RegExp }> = []
    let m: RegExpExecArray | null
    while ((m = SHARED_WINDOW_EXPORT_RE.exec(stripped)) !== null) {
      const sym = m[1]!
      if (IGNORED_SHARED_GLOBALS.has(sym) || seen.has(sym)) continue
      seen.add(sym)
      symbols.push({ sym, re: new RegExp(`(?<![A-Za-z0-9_$])${sym.replace(/\$/g, "\\$")}(?![A-Za-z0-9_$])`) })
    }
    const next = { mtimeMs: st.mtimeMs, size: st.size, stripped, symbols }
    sharedEngineFileCache.set(fullPath, next)
    return next
  } catch {
    return null
  }
}

function isCompilationMovieDir(projectDir: string, baseId: string): boolean {
  if (!COMPILATION_MOVIE_ID_RE.test(baseId)) return false
  const outDir = join(projectDir, "out")
  if (!existsSync(outDir)) return false
  try {
    return readdirSync(outDir).some((f) => /\.mp4$/i.test(f))
  } catch {
    return false
  }
}

/**
 * Returns comment-stripped sources of sibling `*-shared/*.js` files that define a `window.<SYM>`
 * symbol referenced in `visualsCode`.
 */
export function readReferencedSharedEngineSources(
  projectDir: string,
  visualsCode: string,
  alreadyStripped = false
): string[] {
  if (!visualsCode) return []
  const visualsStripped = alreadyStripped ? visualsCode : stripJsCommentsPreserveLines(visualsCode)
  const parentDir = dirname(projectDir)
  if (!existsSync(parentDir)) return []
  let entries
  try {
    entries = readdirSync(parentDir, { withFileTypes: true })
  } catch {
    return []
  }
  const matched: string[] = []
  for (const entry of entries) {
    if (!entry.isDirectory() || !/-shared$/i.test(entry.name)) continue
    const sharedDir = join(parentDir, entry.name)
    let files: string[]
    try {
      files = readdirSync(sharedDir).filter((f) => /\.js$/i.test(f))
    } catch {
      continue
    }
    for (const file of files) {
      const cached = getCachedSharedEngineFile(join(sharedDir, file))
      if (!cached || cached.symbols.length === 0) continue
      if (cached.symbols.some(({ re }) => re.test(visualsStripped))) {
        matched.push(cached.stripped)
      }
    }
  }
  return matched
}

function hasDelegatedSharedEngineLang(projectDir: string, visualsStripped: string): boolean {
  return readReferencedSharedEngineSources(projectDir, visualsStripped, true).some(
    (stripped) => /\bVIDEOS\b/.test(stripped) && EXPLICIT_LANG_RE.test(stripped)
  )
}

export function lintProjectStatic(projectDir: string, projectId: string): StaticLintResult {
  const errors: StaticLintFinding[] = []
  const checkedFiles: string[] = []
  const baseId = stripAspectSuffix(projectId.trim())

  const visualsPath = join(projectDir, "visuals.js")
  const scorePath = join(projectDir, "score.js")

  let visualsRaw = ""
  if (existsSync(visualsPath)) {
    try {
      visualsRaw = readFileSync(visualsPath, "utf8")
      checkedFiles.push(visualsPath)
    } catch {
      visualsRaw = ""
    }
  }

  let scoreRaw = ""
  if (existsSync(scorePath)) {
    try {
      scoreRaw = readFileSync(scorePath, "utf8")
      checkedFiles.push(scorePath)
    } catch {
      scoreRaw = ""
    }
  }

  // 1. valid-video-id
  if (!VALID_VIDEO_ID_RE.test(baseId) && !hasFileLevelIgnore(visualsRaw, "valid-video-id")) {
    errors.push({
      rule: "valid-video-id",
      severity: "error",
      file: visualsRaw ? "visuals.js" : projectDir,
      message: `Video ID "${baseId}" does not match [a-zA-Z0-9-]+.`,
      remediation: "Rename the project directory / registration ID using only ASCII letters, digits, and hyphens.",
    })
  }

  if (!visualsRaw) {
    if (isCompilationMovieDir(projectDir, baseId)) {
      return {
        projectId,
        projectDir,
        ok: errors.length === 0,
        errors,
        checkedFiles,
      }
    }
    errors.push({
      rule: "explicit-lang",
      severity: "error",
      file: "visuals.js",
      message: `Missing visuals.js in ${projectDir}; cannot verify deterministic rendering or language registration.`,
      remediation: "Create visuals.js registering window.VIDEOS[<id>] with draw, duration, and lang.",
    })
    return {
      projectId,
      projectDir,
      ok: false,
      errors,
      checkedFiles,
    }
  }

  // 2. no-nondeterministic-rng across visuals.js & score.js
  for (const [relName, raw] of [
    ["visuals.js", visualsRaw],
    ["score.js", scoreRaw],
  ] as const) {
    if (!raw) continue
    const origLines = raw.split(/\r?\n/)
    const codeLines = stripJsCommentsPreserveLines(raw).split(/\r?\n/)
    for (let idx = 0; idx < codeLines.length; idx++) {
      const line = codeLines[idx] ?? ""
      if (!/\b(?:Math\.random|Date\.now)\s*\(/.test(line)) continue
      if (isRuleIgnoredOnLine(origLines, idx, "no-nondeterministic-rng")) continue
      const match = line.match(/\b(Math\.random|Date\.now)\s*\(/)
      errors.push({
        rule: "no-nondeterministic-rng",
        severity: "error",
        file: relName,
        line: idx + 1,
        message: `Non-deterministic ${match?.[1] ?? "call"}() found in ${relName}:${idx + 1}.`,
        remediation:
          "Use deterministic seeded RNG (e.g. H.rng(seed) or fixed time step Math.floor(t * 24)) so frames reproduce identically.",
      })
    }
  }

  // 3. no-thai-char-slice in visuals.js when Thai/clustered script is declared or present
  const visualsStripped = stripJsCommentsPreserveLines(visualsRaw)
  const isClusteredScriptProject =
    CLUSTERED_LANG_RE.test(visualsStripped) || CLUSTERED_SCRIPT_RE.test(visualsStripped)

  if (isClusteredScriptProject) {
    const origLines = visualsRaw.split(/\r?\n/)
    const codeLines = visualsStripped.split(/\r?\n/)
    for (let idx = 0; idx < codeLines.length; idx++) {
      const line = codeLines[idx] ?? ""
      if (!/\.\s*(?:slice|substring|substr)\s*\(/.test(line)) continue
      if (isRuleIgnoredOnLine(origLines, idx, "no-thai-char-slice")) continue

      const slicesClusteredLiteral = CLUSTERED_LITERAL_SLICE_RE.test(line)
      const callsStringOnlySlice = /\.\s*(?:substring|substr)\s*\(/.test(line)
      const callsTextSlice0 = /\.\s*slice\s*\(\s*0\s*,/.test(line) && !SAFE_ARRAY_SLICE_RE.test(line)

      if (slicesClusteredLiteral || callsStringOnlySlice || callsTextSlice0) {
        errors.push({
          rule: "no-thai-char-slice",
          severity: "error",
          file: "visuals.js",
          line: idx + 1,
          message: `Unsafe character-level .slice()/.substring()/.substr() on Thai/clustered-script text at visuals.js:${idx + 1}.`,
          remediation:
            "Draw the whole string and reveal via ctx.clip() rect, or split grapheme clusters via Intl.Segmenter before slicing.",
        })
      }
    }
  }

  // 4. explicit-lang in window.VIDEOS[...] registration (or delegated *-shared engine)
  if (!hasFileLevelIgnore(visualsRaw, "explicit-lang")) {
    const hasRegistration = /\bVIDEOS\b/.test(visualsStripped)
    const hasLang = EXPLICIT_LANG_RE.test(visualsStripped)
    const hasDelegatedLang =
      (!hasRegistration || !hasLang) && hasDelegatedSharedEngineLang(projectDir, visualsStripped)
    if ((!hasRegistration || !hasLang) && !hasDelegatedLang) {
      errors.push({
        rule: "explicit-lang",
        severity: "error",
        file: "visuals.js",
        message: !hasRegistration
          ? "visuals.js does not register on window.VIDEOS with an explicit `lang` property."
          : "window.VIDEOS registration in visuals.js is missing an explicit `lang` property (e.g. `lang: 'en'` or `lang: 'th'`).",
        remediation:
          "Set `lang: 'en'` or `lang: 'th'` on `window.VIDEOS[<id>]` so captions, copyright watermark, and CTA overlays match the video language.",
      })
    }
  }

  return {
    projectId,
    projectDir,
    ok: errors.length === 0,
    errors,
    checkedFiles,
  }
}

export function formatStaticLintReport(result: StaticLintResult): string {
  const lines: string[] = []
  if (result.ok) {
    lines.push(`✅ [lint:static] ${result.projectId}: 0 errors (${result.checkedFiles.length} file(s) checked)`)
    return lines.join("\n")
  }
  lines.push(`❌ [lint:static] ${result.projectId}: ${result.errors.length} error(s)`)
  for (const err of result.errors) {
    const loc = err.line ? `${err.file}:${err.line}` : err.file
    lines.push(`  • [${err.rule}] ${loc}: ${err.message}`)
    lines.push(`    ↳ Fix: ${err.remediation}`)
  }
  return lines.join("\n")
}

export function resolveStaticLintDir(tutorialRoot: string, id: string): string {
  const cleanId = stripAspectSuffix(id)
  const localDir = resolveProjectDir(tutorialRoot, id)
  if (localDir) return localDir
  const builtInDir = join(tutorialRoot, "src", "videos", cleanId)
  if (existsSync(builtInDir)) return builtInDir
  return builtInDir
}

if (import.meta.main) {
  const tutorialRoot = resolve(import.meta.dir, "..")
  const { flags, positional } = parseArgs(process.argv.slice(2), new Set(["json", "help", "h"]))
  const id = positional[0]
  if (!id || flags.help || flags.h) {
    console.log("Usage: bun run lint:static <id> [--json]")
    process.exit(id ? 0 : 1)
  }
  const projectDir = resolveStaticLintDir(tutorialRoot, id)
  const res = lintProjectStatic(projectDir, id)
  if (flags.json) {
    console.log(JSON.stringify(res, null, 2))
  } else {
    console.log(formatStaticLintReport(res))
  }
  process.exit(res.ok ? 0 : 1)
}
