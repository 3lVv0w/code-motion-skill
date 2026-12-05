// bun run thumbnail <id> [--title "<text>"] [--subtitle "<text>"] [--badge "<EP.01>"] [--at <sec>]
//   [--aspect 16:9|9:16|1:1|all] [--theme neon-cyan|bold-yellow|horror-red|editorial-gold|clean-light]
//   [--variants] [--handle "@kmvsd.motion"] [--logo "images/logos/kmvsd-motion-logo.png"] [--safe-grid]
// Renders dedicated high-CTR thumbnails (16:9 YouTube) and 9:16 profile-grid-safe covers (TikTok/Reels).
import { existsSync, mkdirSync } from "node:fs"
import { join } from "node:path"
import { bundle } from "@remotion/bundler"
import { ensureBrowser, openBrowser, renderStill, selectComposition } from "@remotion/renderer"
import { ASPECT_PRESETS, type AspectRatio } from "../src/config"
import { detectAiPlatform } from "../src/lib/aiPlatform"
import { inferThumbnailTheme, THUMBNAIL_THEMES, type ThumbnailThemeName } from "../src/lib/thumbnailOverlay"
import { resolveProjectDir, stripAspectSuffix, syncProjectAssetsToPublic } from "./project-paths"
import { loadSocialConfig, loadSocialEnv, parseArgs } from "./social-utils"

const BOOLEAN_FLAGS = new Set(["variants", "safe-grid", "help", "h"])

function defaultHeadlineFromId(id: string): string {
  return stripAspectSuffix(id)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function cleanTitleForCover(raw: string): string {
  return raw
    .replace(/#\S+/g, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 46)
}

async function main() {
  const { flags, positional } = parseArgs(process.argv.slice(2), BOOLEAN_FLAGS)
  const id = positional[0]

  if (!id || flags.help || flags.h) {
    console.log(`
Usage: bun run thumbnail <id> [options]

Options:
  --title "<text>"      Main bold headline (2-5 punchy words; defaults to social.json title)
  --subtitle "<text>"   Optional sub-kicker under the title
  --badge "<text>"      Top episode/topic pill (e.g. "EP. 01", "TECH", "PART 1")
  --at <sec>            Background frame timestamp in seconds (default: 4)
  --aspect <mode>       16:9 | 9:16 | 1:1 | all (default: all -> 16:9 thumb + 9:16 cover)
  --theme <name>        ${Object.keys(THUMBNAIL_THEMES).join(" | ")}
  --variants            Render A/B test variants (-a.png and -b.png) with contrasting themes
  --handle "<handle>"   Creator handle badge (default: @kmvsd.motion)
  --logo "<path>"       Logo relative to public/ (default: images/logos/kmvsd-motion-logo.png if present)
  --ai-platform <id>    Override AI platform badge (gemini|claude|codex|cursor|...|auto|none)
  --safe-grid           Draw 1:1 profile-grid safe crop guides on 9:16 covers

Examples:
  bun run thumbnail tutorial --title "CODE YOUR VIDEOS" --badge "60 FPS"
  bun run thumbnail isan-ghost-ep01 --badge "EP. 01" --theme horror-red --variants
`)
    process.exit(id ? 0 : 1)
  }

  const root = join(import.meta.dir, "..")
  loadSocialEnv(root)

  const baseId = stripAspectSuffix(id)
  const projectDir = resolveProjectDir(root, id)
  if (projectDir) {
    syncProjectAssetsToPublic(root, projectDir)
  }
  const outDir = projectDir ? join(projectDir, "out") : join(root, "out")
  mkdirSync(outDir, { recursive: true })

  // Resolve title fallback from social.json if present
  let defaultTitle = defaultHeadlineFromId(baseId)
  try {
    const { config } = loadSocialConfig(root, baseId)
    if (config.youtube?.title) {
      const cleaned = cleanTitleForCover(config.youtube.title)
      if (cleaned) defaultTitle = cleaned
    }
  } catch {
    // Non-fatal: built-in or fresh project without social.json
  }

  const title = (typeof flags.title === "string" && flags.title.trim()) || defaultTitle
  const subtitle = typeof flags.subtitle === "string" ? flags.subtitle.trim() : undefined
  const badge = typeof flags.badge === "string" ? flags.badge.trim() : undefined
  const atSec = flags.at !== undefined ? Number(flags.at) : 4
  if (Number.isNaN(atSec) || atSec < 0) {
    throw new Error(`Invalid --at value "${flags.at}": expected a non-negative number of seconds`)
  }

  const handle =
    (typeof flags.handle === "string" && flags.handle.trim()) ||
    process.env.REMOTION_TIKTOK_HANDLE?.trim() ||
    "@kmvsd.motion"

  const defaultLogoRel = "images/logos/kmvsd-motion-logo.png"
  const logoPath =
    typeof flags.logo === "string"
      ? flags.logo.trim()
      : existsSync(join(root, "public", defaultLogoRel))
        ? defaultLogoRel
        : ""

  const requestedTheme = typeof flags.theme === "string" ? (flags.theme as ThumbnailThemeName) : undefined
  if (requestedTheme && !(requestedTheme in THUMBNAIL_THEMES)) {
    throw new Error(`Unknown --theme "${requestedTheme}". Expected: ${Object.keys(THUMBNAIL_THEMES).join(", ")}`)
  }
  const primaryTheme = requestedTheme ?? inferThumbnailTheme(baseId)
  const secondaryTheme: ThumbnailThemeName = primaryTheme === "neon-cyan" ? "bold-yellow" : "neon-cyan"
  const themes: { suffix: string; theme: ThumbnailThemeName }[] = flags.variants
    ? [
        { suffix: "-a", theme: primaryTheme },
        { suffix: "-b", theme: secondaryTheme },
      ]
    : [{ suffix: "", theme: primaryTheme }]

  const rawAspect = typeof flags.aspect === "string" ? flags.aspect.trim().toLowerCase() : "all"
  const aspects: AspectRatio[] =
    rawAspect === "all"
      ? ["16:9", "9:16"]
      : rawAspect === "16:9" || rawAspect === "landscape"
        ? ["16:9"]
        : rawAspect === "9:16" || rawAspect === "vertical"
          ? ["9:16"]
          : rawAspect === "1:1" || rawAspect === "square"
            ? ["1:1"]
            : (() => {
                throw new Error(`Unsupported --aspect "${rawAspect}". Expected 16:9, 9:16, 1:1, or all.`)
              })()

  const showSafeGrid = Boolean(flags["safe-grid"])
  const rawAiFlag = typeof flags["ai-platform"] === "string" ? flags["ai-platform"] : undefined
  const detectedAi = detectAiPlatform({ override: rawAiFlag, cwd: process.cwd() })
  const aiPlatformProp =
    rawAiFlag && ["none", "false", "off", "0", "disabled"].includes(rawAiFlag.trim().toLowerCase())
      ? "none"
      : detectedAi?.id
  if (detectedAi) {
    console.log(`[brand] Thumbnail AI platform badge: ${detectedAi.name} (${detectedAi.hashtag})`)
  }
  const timeoutInMilliseconds = 10 * 60 * 1000
  const serveUrl = await bundle({ entryPoint: join(root, "src/index.ts"), symlinkPublicDir: true })

  await ensureBrowser()
  const puppeteerInstance = await openBrowser("chrome")
  try {
    for (const aspect of aspects) {
      const dims = ASPECT_PRESETS[aspect]
      const videoId = aspect === "9:16" && existsSync(join(root, "src/videos", baseId, "vertical.js")) ? `${baseId}-vertical` : id
      const aspectLabel = aspect === "16:9" ? "thumb" : aspect === "9:16" ? "cover-vertical" : "cover-square"

      for (const variantItem of themes) {
        const inputProps = {
          videoId,
          atSec,
          title,
          subtitle,
          badge,
          handle,
          theme: variantItem.theme,
          logoPath,
          showSafeGrid,
          ...(aiPlatformProp ? { aiPlatform: aiPlatformProp } : {}),
          width: dims.width,
          height: dims.height,
        }
        const composition = await selectComposition({
          serveUrl,
          id: "thumbnail",
          inputProps,
          puppeteerInstance,
          timeoutInMilliseconds,
        })
        const outPath = join(outDir, `${baseId}-${aspectLabel}${variantItem.suffix}.png`)
        await renderStill({
          serveUrl,
          composition,
          frame: 0,
          output: outPath,
          inputProps,
          puppeteerInstance,
          timeoutInMilliseconds,
        })
        console.log(`Rendered (${aspect}, ${variantItem.theme}): ${outPath}`)
      }
    }
  } finally {
    await puppeteerInstance.close({ silent: false })
  }
}

main().catch((err) => {
  console.error(`\n❌ [ERROR] ${err.message}`)
  process.exit(1)
})
