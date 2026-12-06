import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { type AiPlatformOverride, detectAiPlatform, ensureBuildWithHashtag } from "../src/lib/aiPlatform"
import { resolveProjectDir, stripAspectSuffix } from "./project-paths"
import {
  resolveYouTubeChannelProfile,
  type YouTubeCaptionInput,
  type YouTubeSectionInput,
} from "./youtube-meta"

export interface SocialConfig {
  youtube?: {
    /** Optional YouTube channel profile (e.g. "kmvsd-motion" aligned with TikTok @kmvsd.motion, or "kmvsd") */
    channel?: string
    /** Set false to suppress subscriber feed notifications on off-niche tests (YouTube API notifySubscribers=false) */
    notifySubscribers?: boolean
    /** Override AI platform badge/hashtag ("none" / false hides #buildwith<platform> on non-tech entertainment) */
    aiPlatform?: AiPlatformOverride
    title: string
    /** Dedicated 2-4 word high-CTR cover headline for `bun run thumbnail` (separate from full video title) */
    thumbnailTitle?: string
    /** Optional thumbnail sub-kicker */
    thumbnailSubtitle?: string
    /** Optional thumbnail episode/topic pill (e.g. "เงาอีสาน EP.01") */
    thumbnailBadge?: string
    /** Optional thumbnail theme ("neon-cyan" | "bold-yellow" | "horror-red" | "editorial-gold" | "clean-light") */
    thumbnailTheme?: string
    /** Optional timestamp in seconds for the thumbnail background frame */
    thumbnailAt?: number
    description: string
    tags?: string[]
    categoryId?: string
    defaultLanguage?: string
    privacyStatus?: "public" | "private" | "unlisted"
    publishAt?: string // ISO 8601 string
    selfDeclaredMadeForKids?: boolean
    /** Optional automatic first/pinned engagement comment posted right after YouTube upload */
    pinnedComment?: string
    /** Optional YouTube video sections / chapters (auto-formatted and injected into description) */
    sections?: YouTubeSectionInput[]
    /** Alias for `sections` */
    chapters?: YouTubeSectionInput[]
    /** Optional heading placed above the sections timestamp block (e.g. "Chapters:") */
    sectionsHeading?: string
    /** Multi-language Closed Captions (CC) tracks to upload (.srt, .vtt, or -captions.json) */
    captions?: YouTubeCaptionInput[]
  }
  instagram?: {
    caption: string
    scheduledPublishTime?: string // ISO 8601 string
    thumbOffsetMs?: number
  }
  facebook?: {
    description: string
    scheduledPublishTime?: string // ISO 8601 string
  }
  tiktok?: {
    caption: string
    privacyLevel?: "PUBLIC_TO_EVERYONE" | "MUTUAL_FOLLOW_FRIENDS" | "FOLLOWER_OF_CREATOR" | "SELF_ONLY"
    disableComment?: boolean
    disableDuet?: boolean
    disableStitch?: boolean
  }
  x?: {
    text: string
    replyText?: string
  }
  linkedin?: {
    commentary: string
    title?: string
    visibility?: "PUBLIC" | "CONNECTIONS"
  }
  files?: {
    verticalVideo?: string
    landscapeVideo?: string
    squareVideo?: string
    thumbnail?: string
    thumbnailAlt?: string
    coverVertical?: string
    srt?: string
    /** Map of BCP-47 language code -> subtitle file path (.srt / .vtt / -captions.json) */
    captions?: Record<string, string>
  }
}

export function loadSocialEnv(tutorialRoot: string) {
  const envCandidates = [
    join(tutorialRoot, ".env"),
    join(tutorialRoot, "../../.env"),
  ]

  for (const envPath of envCandidates) {
    if (existsSync(envPath)) {
      const content = readFileSync(envPath, "utf8")
      for (const line of content.split("\n")) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith("#")) continue
        const eqIdx = trimmed.indexOf("=")
        if (eqIdx !== -1) {
          const key = trimmed.slice(0, eqIdx).trim()
          let val = trimmed.slice(eqIdx + 1).trim()
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1)
          }
          if (!process.env[key]) {
            process.env[key] = val
          }
        }
      }
    }
  }
}

export function getProjectPaths(tutorialRoot: string, id: string) {
  const cleanId = stripAspectSuffix(id)
  const resolvedLocal = resolveProjectDir(tutorialRoot, id)
  const candidateBuiltin = join(tutorialRoot, "src/videos", cleanId)

  const projectDir = resolvedLocal ?? (existsSync(candidateBuiltin) ? candidateBuiltin : null)

  if (!projectDir) {
    throw new Error(`Project directory not found for id: "${id}". Checked projects/${cleanId} and src/videos/${cleanId}`)
  }

  const socialJsonPath = join(projectDir, "social.json")
  return {
    projectDir,
    socialJsonPath,
    cleanId,
  }
}

export interface SocialAccountInfo {
  short: string
  platform: string
  handle: string
  url: string
}

export interface SocialBrandOptions {
  copyrightOwner?: string
  copyrightYear?: string
  socialHandle?: string
  platforms?: string[]
  socialAccounts?: SocialAccountInfo[]
  lang?: "en" | "th" | "auto"
  aiPlatform?: AiPlatformOverride
  youtubeChannel?: string
}

const THAI_SCRIPT_RE = /[\u0E00-\u0E7F]/
const HAS_COPYRIGHT_RE = /(?:©|copyright|สงวนลิขสิทธิ์)/i
const HAS_CTA_RE = /(?:subscribe|follow\s+(?:us|me|for|on)|กดติดตาม|ติดตามช่อง)/i

export function resolveSocialBrandFromEnv(opts?: {
  youtubeChannel?: string
}): Required<Omit<SocialBrandOptions, "aiPlatform" | "youtubeChannel">> & {
  aiPlatform?: AiPlatformOverride
} {
  const ytProfile = resolveYouTubeChannelProfile(opts?.youtubeChannel, process.env)
  const owner = process.env.REMOTION_COPYRIGHT_OWNER?.trim() || "KMVSD"
  const year = process.env.REMOTION_COPYRIGHT_YEAR?.trim() || "2026"
  const handle =
    process.env.REMOTION_SOCIAL_HANDLE?.trim() ||
    (ytProfile.id !== "kmvsd" ? ytProfile.handle : "@KMVSD")
  const rawPlatforms = process.env.REMOTION_SOCIAL_PLATFORMS?.trim() || "YouTube,TikTok,Instagram,Facebook"
  const platforms = rawPlatforms
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  const socialAccounts: SocialAccountInfo[] = [
    {
      short: "YT",
      platform: "YouTube",
      handle: ytProfile.handle,
      url: ytProfile.url,
    },
    {
      short: "TT",
      platform: "TikTok",
      handle: process.env.REMOTION_TIKTOK_HANDLE?.trim() || "@kmvsd.motion",
      url: process.env.REMOTION_TIKTOK_URL?.trim() || "https://www.tiktok.com/@kmvsd.motion",
    },
    {
      short: "IG",
      platform: "Instagram",
      handle: process.env.REMOTION_INSTAGRAM_HANDLE?.trim() || "@krseisenh",
      url: process.env.REMOTION_INSTAGRAM_URL?.trim() || "https://www.instagram.com/krseisenh/",
    },
    {
      short: "FB",
      platform: "Facebook",
      handle: process.env.REMOTION_FACEBOOK_HANDLE?.trim() || "krseisenh.m.vivek",
      url: process.env.REMOTION_FACEBOOK_URL?.trim() || "https://www.facebook.com/krseisenh.m.vivek/",
    },
    ...(process.env.REMOTION_X_HANDLE?.trim() || process.env.REMOTION_X_URL?.trim()
      ? [
          {
            short: "X",
            platform: "X",
            handle: process.env.REMOTION_X_HANDLE?.trim() || "",
            url: process.env.REMOTION_X_URL?.trim() || "",
          },
        ]
      : []),
    ...(process.env.REMOTION_LINKEDIN_HANDLE?.trim() || process.env.REMOTION_LINKEDIN_URL?.trim()
      ? [
          {
            short: "LI",
            platform: "LinkedIn",
            handle: process.env.REMOTION_LINKEDIN_HANDLE?.trim() || "",
            url: process.env.REMOTION_LINKEDIN_URL?.trim() || "",
          },
        ]
      : []),
  ].filter((a) => a.handle.length > 0 || a.url.length > 0)
  const rawLang = process.env.REMOTION_BRAND_LANG?.trim().toLowerCase()
  const lang: "en" | "th" | "auto" = rawLang === "th" || rawLang === "en" ? rawLang : "auto"
  const aiPlatform = process.env.REMOTION_AI_PLATFORM?.trim() || "auto"
  return { copyrightOwner: owner, copyrightYear: year, socialHandle: handle, platforms, socialAccounts, lang, aiPlatform }
}

export type SocialPlatformTarget = "youtube" | "instagram" | "facebook" | "tiktok" | "x" | "linkedin"

export function detectContentLanguage(text: string, explicit?: string): "en" | "th" {
  const norm = explicit?.trim().toLowerCase()
  if (norm?.startsWith("th")) return "th"
  if (norm?.startsWith("en")) return "en"
  return THAI_SCRIPT_RE.test(text) ? "th" : "en"
}

export function formatSocialFooter(
  lang: "en" | "th",
  opts: Omit<Required<Omit<SocialBrandOptions, "aiPlatform" | "youtubeChannel">>, "lang">,
  platform: SocialPlatformTarget
): { ctaLine: string; copyrightLine: string } {
  const useStructured = opts.socialAccounts.length > 0
  let ctaLine: string

  if (platform === "x") {
    const xAcc = opts.socialAccounts.find((a) => a.short === "X")
    const primaryHandle = xAcc?.handle || opts.socialHandle || "@KMVSD"
    ctaLine = lang === "th" ? `ติดตาม ${primaryHandle}` : `Follow ${primaryHandle}`
  } else if (useStructured && (platform === "youtube" || platform === "linkedin")) {
    const header =
      lang === "th"
        ? "🔔 กดติดตาม (Subscribe) และติดตามเราบนโซเชียลมีเดีย:"
        : "🔔 Subscribe & follow on social media for more videos:"
    const links = opts.socialAccounts.map((a) => `• ${a.platform}: ${a.url || a.handle}`)
    ctaLine = [header, ...links].join("\n")
  } else if (useStructured) {
    const header =
      lang === "th"
        ? "🔔 กดติดตาม (Follow & Subscribe) เพื่อไม่พลาดคลิปใหม่ทุกตอน:"
        : "🔔 Follow & subscribe for more videos:"
    const summary = opts.socialAccounts.map((a) => `${a.short}: ${a.handle}`).join(" | ")
    ctaLine = `${header}\n${summary}`
  } else {
    const channels = opts.platforms.join(" · ")
    const handleAndChannels = [opts.socialHandle, channels].filter(Boolean).join(" | ")
    ctaLine =
      lang === "th"
        ? platform === "youtube"
          ? `🔔 กดติดตาม (Subscribe) และติดตามเราบนโซเชียลมีเดียเพื่อไม่พลาดวิดีโอใหม่: ${handleAndChannels}`
          : `🔔 กดติดตาม (Follow) เพื่อไม่พลาดคลิปใหม่ทุกตอน: ${handleAndChannels}`
        : platform === "youtube"
          ? `🔔 Subscribe & follow on social media for more videos: ${handleAndChannels}`
          : `🔔 Follow for more videos on social media: ${handleAndChannels}`
  }

  const copyrightLine =
    lang === "th"
      ? `© ${opts.copyrightYear} ${opts.copyrightOwner}. สงวนลิขสิทธิ์`
      : `© ${opts.copyrightYear} ${opts.copyrightOwner}. All Rights Reserved.`

  return { ctaLine, copyrightLine }
}

export function appendBrandFooter(
  text: string,
  platform: SocialPlatformTarget,
  opts?: SocialBrandOptions
): string {
  const envBrand = resolveSocialBrandFromEnv({ youtubeChannel: opts?.youtubeChannel })
  const useCustomHandleOnly = Boolean(opts?.socialHandle && !opts?.socialAccounts)
  const merged = {
    copyrightOwner: opts?.copyrightOwner?.trim() || envBrand.copyrightOwner,
    copyrightYear: opts?.copyrightYear?.trim() || envBrand.copyrightYear,
    socialHandle: opts?.socialHandle?.trim() || envBrand.socialHandle,
    platforms: opts?.platforms ?? envBrand.platforms,
    socialAccounts: useCustomHandleOnly ? [] : (opts?.socialAccounts ?? envBrand.socialAccounts),
    lang: opts?.lang ?? envBrand.lang,
  }

  const effectiveLang: "en" | "th" =
    merged.lang === "th" || merged.lang === "en"
      ? merged.lang
      : THAI_SCRIPT_RE.test(text)
        ? "th"
        : "en"

  const { ctaLine, copyrightLine } = formatSocialFooter(effectiveLang, merged, platform)
  const linesToAdd: string[] = []
  if (!HAS_CTA_RE.test(text)) {
    linesToAdd.push(ctaLine)
  }
  if (!HAS_COPYRIGHT_RE.test(text)) {
    linesToAdd.push(copyrightLine)
  }

  const ai = detectAiPlatform({
    override: opts?.aiPlatform !== undefined ? opts.aiPlatform : envBrand.aiPlatform,
    cwd: process.cwd(),
  })

  const base = text.trimEnd()
  let combined =
    linesToAdd.length === 0 ? text : base ? `${base}\n\n${linesToAdd.join("\n")}` : linesToAdd.join("\n")

  if (platform === "x") {
    if (combined.length > 280) {
      combined = truncateForX(base || combined, 280)
    }
    return ensureBuildWithHashtag(combined, ai, { maxLength: 280 })
  }

  return ensureBuildWithHashtag(combined, ai)
}

export function truncateForX(text: string, maxLen = 280): string {
  const cleaned = text.trim()
  if (cleaned.length <= maxLen) return cleaned
  const sliced = cleaned.slice(0, Math.max(1, maxLen - 1)).trimEnd()
  const lastSpace = sliced.lastIndexOf(" ")
  const cut = lastSpace > maxLen * 0.65 ? sliced.slice(0, lastSpace) : sliced
  return `${cut.trimEnd()}…`
}

export function loadSocialConfig(tutorialRoot: string, id: string): { config: SocialConfig; projectDir: string } {
  const { projectDir, socialJsonPath, cleanId } = getProjectPaths(tutorialRoot, id)

  let config: SocialConfig = {}
  if (existsSync(socialJsonPath)) {
    try {
      config = JSON.parse(readFileSync(socialJsonPath, "utf8"))
    } catch (err) {
      console.warn(`[WARN] Failed to parse ${socialJsonPath}:`, err)
    }
  }

  // Merge optional manifest generated by `bun run social <id>` (with YouTube chapters & hook text)
  const generatedManifestPath = join(projectDir, "out", `${cleanId}.social.json`)
  if (existsSync(generatedManifestPath)) {
    try {
      const gen = JSON.parse(readFileSync(generatedManifestPath, "utf8")) as {
        title?: string
        description?: string
        tags?: string[]
        locale?: string
      }
      if (!config.youtube) {
        config.youtube = {
          title: gen.title || `${cleanId.replace(/-/g, " ")} #shorts`,
          description: gen.description || `Exploring ${cleanId.replace(/-/g, " ")}.\n\n#shorts #code #animation`,
          tags: gen.tags?.length ? gen.tags : [cleanId, "shorts", "educational", "animation"],
          categoryId: "27",
          privacyStatus: "private",
          defaultLanguage: gen.locale ? detectContentLanguage("", gen.locale) : undefined,
        }
      } else {
        if (!config.youtube.title && gen.title) config.youtube.title = gen.title
        if (!config.youtube.description && gen.description) config.youtube.description = gen.description
        if ((!config.youtube.tags || config.youtube.tags.length === 0) && gen.tags?.length) {
          config.youtube.tags = gen.tags
        }
        if (!config.youtube.defaultLanguage && gen.locale) {
          config.youtube.defaultLanguage = detectContentLanguage("", gen.locale)
        }
      }
    } catch (err) {
      console.warn(`[WARN] Failed to parse generated manifest ${generatedManifestPath}:`, err)
    }
  }

  // Provide defaults if missing
  if (!config.youtube) {
    config.youtube = {
      title: `${cleanId.replace(/-/g, " ")} #shorts`,
      description: `Exploring ${cleanId.replace(/-/g, " ")}.\n\n#shorts #code #animation`,
      tags: [cleanId, "shorts", "educational", "animation"],
      categoryId: "27",
      privacyStatus: "private",
    }
  }

  if (!config.instagram) {
    config.instagram = {
      caption: `Discover ${cleanId.replace(/-/g, " ")}! 🎬✨\n\n#reels #animation #creative`,
    }
  }

  if (!config.facebook) {
    config.facebook = {
      description: config.instagram.caption,
      scheduledPublishTime: config.instagram.scheduledPublishTime,
    }
  }

  if (!config.tiktok) {
    config.tiktok = {
      caption: config.instagram.caption,
      privacyLevel: "PUBLIC_TO_EVERYONE",
    }
  }

  if (!config.x) {
    const cleanTitle = (config.youtube.title || cleanId.replace(/-/g, " ")).replace(/#shorts/gi, "").trim()
    const tags = (config.youtube.tags || [])
      .filter((t) => !/^shorts$/i.test(t))
      .slice(0, 3)
      .map((t) => `#${t.replace(/[^\p{L}\p{N}]/gu, "")}`)
      .filter((t) => t.length > 1)
      .join(" ")
    config.x = {
      text: truncateForX([cleanTitle, tags].filter(Boolean).join("\n\n"), 240),
    }
  }

  if (!config.linkedin) {
    const cleanTitle = (config.youtube.title || cleanId.replace(/-/g, " ")).replace(/#shorts/gi, "").trim()
    config.linkedin = {
      title: cleanTitle.slice(0, 200),
      commentary: config.youtube.description || config.instagram.caption,
      visibility: "PUBLIC",
    }
  }

  // Ensure every published description and caption includes a Subscribe/Follow invite, copyright line, and AI platform hashtag
  const brandOpts: SocialBrandOptions = {
    youtubeChannel: config.youtube.channel,
    ...(config.youtube.aiPlatform !== undefined ? { aiPlatform: config.youtube.aiPlatform } : {}),
  }
  const detectedAi = detectAiPlatform({
    override: config.youtube.aiPlatform !== undefined ? config.youtube.aiPlatform : undefined,
    cwd: process.cwd(),
  })
  if (detectedAi && config.youtube) {
    const existingTags = config.youtube.tags ?? []
    if (!existingTags.some((t) => t.toLowerCase() === detectedAi.tag)) {
      config.youtube.tags = [...existingTags, detectedAi.tag]
    }
  }
  config.youtube.description = appendBrandFooter(config.youtube.description || "", "youtube", brandOpts)
  config.instagram.caption = appendBrandFooter(config.instagram.caption || "", "instagram", brandOpts)
  config.facebook.description = appendBrandFooter(config.facebook.description || "", "facebook", brandOpts)
  config.tiktok.caption = appendBrandFooter(config.tiktok.caption || "", "tiktok", brandOpts)
  config.x.text = appendBrandFooter(config.x.text || "", "x", brandOpts)
  config.linkedin.commentary = appendBrandFooter(config.linkedin.commentary || "", "linkedin", brandOpts)

  return { config, projectDir }
}

const DEFAULT_BOOLEAN_FLAGS = new Set([
  "dry-run",
  "publish",
  "draft",
  "auth-only",
  "vertical",
  "landscape",
  "square",
  "force",
  "audio",
  "captions",
  "export-kit",
  "inbox",
  "non-interactive",
  "no-srt",
  "no-cc",
  "no-sections",
  "no-comment",
  "no-notify",
  "skip-generate",
  "skip-voice",
  "skip-lint",
  "skip-render",
  "skip-thumbnail",
  "skip-upload",
  "retry-failed",
  "continue-on-error",
  "status",
  "check-env",
  "json",
  "help",
  "h",
])

export function parseArgs(rawArgs: string[], booleanFlags: Set<string> = DEFAULT_BOOLEAN_FLAGS) {
  const flags: Record<string, string | boolean> = {}
  const positional: string[] = []

  for (let i = 0; i < rawArgs.length; i++) {
    const arg = rawArgs[i]!
    if (arg.startsWith("--")) {
      const rawKey = arg.slice(2)
      const eqIdx = rawKey.indexOf("=")
      if (eqIdx !== -1) {
        flags[rawKey.slice(0, eqIdx)] = rawKey.slice(eqIdx + 1)
      } else if (booleanFlags.has(rawKey)) {
        flags[rawKey] = true
      } else if (i + 1 < rawArgs.length && !rawArgs[i + 1]!.startsWith("-")) {
        flags[rawKey] = rawArgs[i + 1]!
        i++
      } else {
        flags[rawKey] = true
      }
    } else if (arg.startsWith("-") && arg.length > 1) {
      const rawKey = arg.slice(1)
      const eqIdx = rawKey.indexOf("=")
      if (eqIdx !== -1) {
        flags[rawKey.slice(0, eqIdx)] = rawKey.slice(eqIdx + 1)
      } else if (booleanFlags.has(rawKey)) {
        flags[rawKey] = true
      } else if (i + 1 < rawArgs.length && !rawArgs[i + 1]!.startsWith("-")) {
        flags[rawKey] = rawArgs[i + 1]!
        i++
      } else {
        flags[rawKey] = true
      }
    } else {
      positional.push(arg)
    }
  }

  return { flags, positional }
}
