// bun run upload:tt <projectId> [--caption "<text>"] [--inbox] [--export-kit] [--dry-run]
// Uploads a 9:16 video to TikTok via Content Posting API v2 (direct post or creator inbox draft),
// OR packages a ready-to-post Creator Kit (`--export-kit`) with normalized MP4, 9:16 cover, SRT & caption.
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { loadSocialConfig, loadSocialEnv, parseArgs } from "./social-utils"
import {
  getTikTokTokenPath,
  getValidTikTokAccessToken,
  loadTikTokClientConfig,
  parseTikTokScopes,
  runInteractiveTikTokDesktopAuth,
} from "./tiktok-auth"

const TIKTOK_MAX_SINGLE_CHUNK_BYTES = 64 * 1024 * 1024 // 64 MB
const TIKTOK_DEFAULT_MULTI_CHUNK_BYTES = 10 * 1024 * 1024 // 10 MB (TikTok requires 5..64 MB)

export interface TikTokChunkPlan {
  chunkSize: number
  totalChunkCount: number
  chunks: Array<{ index: number; start: number; end: number; size: number }>
}

/**
 * Plans byte chunks for TikTok Content Posting API v2 `FILE_UPLOAD`:
 * - <= 64 MB: single chunk (`chunk_size = fileSize`, `total_chunk_count = 1`)
 * - > 64 MB: 10 MB chunks with trailing remainder folded into the final chunk
 *   (`total_chunk_count = Math.floor(fileSize / chunk_size)` per TikTok spec).
 */
export function planTikTokUploadChunks(
  fileSize: number,
  maxSingleChunkBytes = TIKTOK_MAX_SINGLE_CHUNK_BYTES,
  multiChunkBytes = TIKTOK_DEFAULT_MULTI_CHUNK_BYTES
): TikTokChunkPlan {
  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    throw new Error(`Invalid TikTok video file size: ${fileSize}`)
  }
  if (fileSize <= maxSingleChunkBytes) {
    return {
      chunkSize: fileSize,
      totalChunkCount: 1,
      chunks: [{ index: 0, start: 0, end: fileSize - 1, size: fileSize }],
    }
  }
  const chunkSize = Math.max(5 * 1024 * 1024, Math.min(maxSingleChunkBytes, multiChunkBytes))
  const totalChunkCount = Math.max(1, Math.floor(fileSize / chunkSize))
  const chunks: TikTokChunkPlan["chunks"] = []
  for (let i = 0; i < totalChunkCount; i++) {
    const start = i * chunkSize
    const end = i === totalChunkCount - 1 ? fileSize - 1 : start + chunkSize - 1
    chunks.push({ index: i, start, end, size: end - start + 1 })
  }
  return { chunkSize, totalChunkCount, chunks }
}

export function parseTikTokInitResponse(
  status: number,
  ok: boolean,
  bodyText: string
): { publish_id: string; upload_url: string } {
  let parsed: {
    data?: { publish_id?: string; upload_url?: string }
    error?: { code?: string; message?: string }
  }
  try {
    parsed = JSON.parse(bodyText)
  } catch {
    throw new Error(`TikTok init failed (${status}): non-JSON response: ${bodyText.slice(0, 240)}`)
  }
  if (!ok || !parsed.data?.upload_url || !parsed.data?.publish_id) {
    const errDetail = parsed.error?.message || parsed.error?.code || bodyText.slice(0, 240)
    throw new Error(`TikTok init failed (${status}): ${errDetail}`)
  }
  return { publish_id: parsed.data.publish_id, upload_url: parsed.data.upload_url }
}

async function run() {
  const root = join(import.meta.dir, "..")
  loadSocialEnv(root)

  const { flags, positional } = parseArgs(process.argv.slice(2))
  const id = positional[0]
  const isAuthOnly = Boolean(flags["auth-only"])

  if ((!id && !isAuthOnly) || flags.help || flags.h) {
    console.log(`
Usage: bun run upload:tt <projectId> [options]

Options:
  --caption "<text>"      Override TikTok caption & hashtags
  --inbox                 Send to TikTok Creator Inbox as a draft (default in safe mode when token is set)
  --publish               Publish directly to TikTok feed (instead of Creator Inbox draft / kit)
  --export-kit            Package MP4 + 9:16 cover + .srt + caption.txt into out/<id>-tiktok-kit/
                          (automatic fallback in safe mode when TikTok OAuth token is unset)
  --auth-only             Run TikTok Login Kit for Desktop (PKCE) OAuth flow and save .tiktok-token.json
  --non-interactive       Fail fast instead of opening a browser OAuth flow when token is missing/expired
  --scopes "<s1,s2>"      Override TikTok OAuth scopes for --auth-only (default: user.info.basic,video.upload)
  --dry-run               Validate credentials, files, and payload without uploading

Environment variables (.env or examples/tutorial/.env):
  TIKTOK_CLIENT_KEY       (TikTok Desktop app Client Key for OAuth PKCE + auto-refresh)
  TIKTOK_CLIENT_SECRET    (TikTok Desktop app Client Secret)
  TIKTOK_REDIRECT_URI     (Optional; defaults to http://127.0.0.1:8086/callback/)
  TIKTOK_SCOPES           (Optional; defaults to user.info.basic,video.upload)
  TIKTOK_ACCESS_TOKEN     (Optional static token override; otherwise uses .tiktok-token.json)

Examples:
  bun run upload:tt --auth-only
  bun run upload:tt --auth-only --scopes "user.info.basic,user.info.profile,user.info.stats,video.list,video.upload"
  bun run upload:tt time-zones --export-kit
  bun run upload:tt time-zones --dry-run
  bun run upload:tt time-zones --inbox
`)
    process.exit(0)
  }

  if (isAuthOnly) {
    const customScopes = typeof flags.scopes === "string" ? parseTikTokScopes(flags.scopes) : undefined
    const token = await runInteractiveTikTokDesktopAuth(root, { scopes: customScopes })
    console.log(`\n✅ TikTok OAuth token saved to: ${getTikTokTokenPath(root)}`)
    if (token.open_id) console.log(`🆔 Open ID: ${token.open_id}`)
    if (token.scope) console.log(`🔐 Granted Scopes: ${token.scope}`)
    return
  }

  const { config, projectDir } = loadSocialConfig(root, id)
  let tiktokToken = await getValidTikTokAccessToken(root)
  const clientCfg = loadTikTokClientConfig()
  const hasDesktopCreds = Boolean(clientCfg.clientKey && clientCfg.clientSecret)

  const relativeVideo = config.files?.verticalVideo || `out/${id}-vertical.mp4`
  const videoPath = join(projectDir, relativeVideo)

  if (!existsSync(videoPath)) {
    throw new Error(
      `Vertical video file not found at: ${videoPath}\n` +
        `TikTok requires a 9:16 vertical MP4.\n` +
        `Render it first using: bun run render ${id}-vertical`
    )
  }

  const fileSize = statSync(videoPath).size
  const caption = (typeof flags.caption === "string" && flags.caption) || config.tiktok?.caption || ""
  const privacyLevel = config.tiktok?.privacyLevel || "PUBLIC_TO_EVERYONE"
  const isPublish = Boolean(flags.publish)
  const explicitInbox = Boolean(flags.inbox)
  const isInbox = explicitInbox || (!isPublish && !flags["export-kit"])
  const autoExportKit =
    Boolean(flags["export-kit"]) ||
    (!flags["dry-run"] && !isPublish && !explicitInbox && !tiktokToken)
  const recommendedScheduleAt = typeof flags.schedule === "string" ? flags.schedule : undefined

  // Locate optional 9:16 cover & .srt for export kit
  const coverCandidates = [
    config.files?.coverVertical ? join(projectDir, config.files.coverVertical) : "",
    join(projectDir, "out", `${id}-cover-vertical.png`),
  ].filter(Boolean)
  const coverPath = coverCandidates.find((p) => existsSync(p))

  const srtCandidates = [
    config.files?.srt ? join(projectDir, config.files.srt) : "",
    join(projectDir, "out", `${id}.srt`),
    join(root, "out", `${id}.srt`),
  ].filter(Boolean)
  const srtPath = srtCandidates.find((p) => existsSync(p))

  console.log(`\n======================================================`)
  console.log(`🎵 TikTok Creator Publishing (@kmvsd.motion): ${id}`)
  console.log(`======================================================`)
  console.log(`📹 Video: ${videoPath} (${(fileSize / (1024 * 1024)).toFixed(2)} MB)`)
  console.log(`📝 Caption Length: ${caption.length} chars`)
  if (recommendedScheduleAt) console.log(`⏰ Optimal Post Slot: ${recommendedScheduleAt}`)
  if (coverPath) console.log(`🖼️ 9:16 Cover: ${coverPath}`)
  if (srtPath) console.log(`💬 Subtitles: ${srtPath}`)

  if (autoExportKit) {
    const kitDir = join(projectDir, "out", `${id}-tiktok-kit`)
    mkdirSync(kitDir, { recursive: true })
    copyFileSync(videoPath, join(kitDir, `${id}-vertical.mp4`))
    if (coverPath) copyFileSync(coverPath, join(kitDir, `${id}-cover-vertical.png`))
    if (srtPath) copyFileSync(srtPath, join(kitDir, `${id}.srt`))
    writeFileSync(join(kitDir, "caption.txt"), caption)
    writeFileSync(
      join(kitDir, "manifest.json"),
      JSON.stringify(
        {
          id,
          handle: process.env.REMOTION_TIKTOK_HANDLE?.trim() || "@kmvsd.motion",
          video: `${id}-vertical.mp4`,
          cover: coverPath ? `${id}-cover-vertical.png` : null,
          srt: srtPath ? `${id}.srt` : null,
          privacyLevel,
          caption,
          ...(recommendedScheduleAt ? { recommendedScheduleAt } : {}),
        },
        null,
        2
      )
    )
    console.log(`\n📦 TikTok Creator Kit ready at: ${kitDir}`)
    console.log(`   Upload ${id}-vertical.mp4 + paste caption.txt on TikTok Studio or mobile app!`)
    return
  }

  const chunkPlan = planTikTokUploadChunks(fileSize)

  const endpoint = isInbox
    ? "https://open.tiktokapis.com/v2/post/publish/inbox/video/init/"
    : "https://open.tiktokapis.com/v2/post/publish/video/init/"

  const initPayload = isInbox
    ? {
        source_info: {
          source: "FILE_UPLOAD",
          video_size: fileSize,
          chunk_size: chunkPlan.chunkSize,
          total_chunk_count: chunkPlan.totalChunkCount,
        },
      }
    : {
        post_info: {
          title: caption.slice(0, 2200),
          privacy_level: privacyLevel,
          disable_comment: Boolean(config.tiktok?.disableComment),
          disable_duet: Boolean(config.tiktok?.disableDuet),
          disable_stitch: Boolean(config.tiktok?.disableStitch),
        },
        source_info: {
          source: "FILE_UPLOAD",
          video_size: fileSize,
          chunk_size: chunkPlan.chunkSize,
          total_chunk_count: chunkPlan.totalChunkCount,
        },
      }

  if (flags["dry-run"]) {
    console.log(`\n🔍 [DRY RUN] TikTok Content Posting API Payload:`)
    console.log({ endpoint, mode: isInbox ? "INBOX_DRAFT" : "DIRECT_POST", payload: initPayload })
    console.log(`\nCredentials check:`)
    console.log(
      `- TikTok Access Token (.tiktok-token.json / TIKTOK_ACCESS_TOKEN): ${tiktokToken ? "✅ Present (" + tiktokToken.slice(0, 10) + "...)" : "❌ Missing"}`
    )
    console.log(
      `- TikTok Desktop OAuth (TIKTOK_CLIENT_KEY + TIKTOK_CLIENT_SECRET): ${hasDesktopCreds ? "✅ Configured" : "⚠️ Not set (needed for --auth-only / auto-refresh)"}`
    )
    console.log(`\n✅ Dry-run complete.`)
    return
  }

  const nonInteractive =
    Boolean(flags["non-interactive"]) || (!process.stdin.isTTY && !process.stdout.isTTY)

  if (!tiktokToken && hasDesktopCreds && !nonInteractive) {
    console.log(`\n🔑 No valid TikTok access token found — starting Desktop OAuth PKCE login...`)
    const tokenFile = await runInteractiveTikTokDesktopAuth(root, {
      scopes: typeof flags.scopes === "string" ? parseTikTokScopes(flags.scopes) : undefined,
    })
    tiktokToken = tokenFile.access_token
  }

  if (!tiktokToken) {
    throw new Error(
      `TikTok OAuth token missing or expired!\n` +
        `Connect TikTok in Code Motion Studio (Channel Hub → TT) or run \`bun run upload:tt --auth-only\`,\n` +
        `or run \`bun run upload:tt ${id} --export-kit\` to bundle MP4 + cover + caption without API keys.`
    )
  }

  // 1. Initialize upload
  console.log(`\n[TikTok] 1/2 Initializing ${isInbox ? "Inbox Draft" : "Direct Post"} upload...`)
  const initRes = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${tiktokToken}`,
      "Content-Type": "application/json; charset=UTF-8",
    },
    body: JSON.stringify(initPayload),
  })
  const initText = await initRes.text()
  const { publish_id, upload_url } = parseTikTokInitResponse(initRes.status, initRes.ok, initText)
  console.log(`[TikTok] Publish ID: ${publish_id}`)

  // 2. Upload video binary in planned chunks
  const videoFile = Bun.file(videoPath)
  console.log(
    `[TikTok] 2/2 Uploading MP4 binary (${(fileSize / (1024 * 1024)).toFixed(2)} MB across ${chunkPlan.totalChunkCount} chunk${chunkPlan.totalChunkCount > 1 ? "s" : ""})...`
  )
  for (const chunk of chunkPlan.chunks) {
    const putRes = await fetch(upload_url, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(chunk.size),
        "Content-Range": `bytes ${chunk.start}-${chunk.end}/${fileSize}`,
      },
      body: videoFile.slice(chunk.start, chunk.end + 1),
    })
    if (!putRes.ok) {
      const errText = await putRes.text()
      throw new Error(
        `TikTok binary upload failed on chunk ${chunk.index + 1}/${chunkPlan.totalChunkCount} (${putRes.status}): ${errText}`
      )
    }
  }

  console.log(`\n======================================================`)
  console.log(`🎉 TIKTOK SUBMISSION COMPLETE`)
  console.log(`======================================================`)
  console.log(`🆔 Publish ID: ${publish_id}`)
  console.log(`📱 Mode: ${isInbox ? "Sent to TikTok Inbox Drafts (finish in app)" : "Direct Publish queued"}`)
  console.log(`======================================================\n`)
}

if (import.meta.main) {
  run().catch((err) => {
    console.error(`\n❌ [ERROR] ${err.message}`)
    process.exit(1)
  })
}
