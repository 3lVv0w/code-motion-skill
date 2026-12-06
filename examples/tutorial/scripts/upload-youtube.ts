import { createServer } from "node:http"
import { chmodSync, existsSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { execFile } from "node:child_process"
import { randomBytes } from "node:crypto"
import { detectContentLanguage, loadSocialConfig, loadSocialEnv, parseArgs } from "./social-utils"
import {
  buildYouTubeCaptionMultipart,
  buildYouTubeUploadUrl,
  injectSectionsIntoDescription,
  parseCliCaptionSpecs,
  resolveYouTubeCaptionTracks,
  resolveYouTubeChannelProfile,
  resolveYouTubeSections,
  resolveYouTubeThumbnailPath,
  resolveYouTubeTokenPath,
} from "./youtube-meta"

const root = join(import.meta.dir, "..")
loadSocialEnv(root)

const { flags, positional } = parseArgs(process.argv.slice(2))
const id = positional[0]
const isAuthOnly = Boolean(flags["auth-only"])

if ((!id && !isAuthOnly) || flags.help || flags.h) {
  console.log(`
Usage: bun run upload:yt <projectId> [options]

Options:
  --channel <profile>  YouTube channel profile & token (e.g. kmvsd-motion aligned with TikTok @kmvsd.motion, or kmvsd)
  --no-notify          Disable subscriber feed notifications (notifySubscribers=false; great for off-niche tests)
  --thumbnail <file>   Override custom thumbnail path (otherwise prefers out/<id>-thumb.png over raw frame stills)
  --vertical           Upload vertical 9:16 video (default: true for Shorts)
  --landscape          Upload 16:9 landscape video
  --square             Upload 1:1 square video
  --schedule <time>    Schedule release time (ISO 8601, e.g. 2026-10-26T15:30:00Z)
  --title "<title>"    Override title
  --desc "<text>"      Override description
  --comment "<text>"   Post an automatic first engagement comment after upload
  --lang <en|th>       Override YouTube defaultLanguage (auto-detected if omitted)
  --sections <file>    Load YouTube Sections/Chapters from a JSON file (auto-detected from social.json / narration.json)
  --no-sections        Skip injecting YouTube Sections/Chapters timestamps into description
  --cc <lang:file>     Upload Closed Captions (repeatable or comma-separated, e.g. --cc th:out/a.th.srt,en:out/a.en.srt)
  --cc-langs <list>    Filter auto-discovered CC languages (e.g. --cc-langs th,en,ja)
  --no-cc / --no-srt   Skip uploading native Closed Captions (.srt / .vtt)
  --no-comment         Skip posting the automatic first comment
  --privacy <status>   private | public | unlisted (must be private if scheduled)
  --publish            Publish as public immediately (default safe mode is private or scheduled)
  --dry-run            Validate credentials, files, and payload without uploading
  --auth-only          Run OAuth authorization flow and save token only (combine with --channel kmvsd-motion)

Examples:
  bun run upload:yt --auth-only --channel kmvsd-motion
  bun run upload:yt isan-ghost-ep01 --channel kmvsd-motion --dry-run
  bun run upload:yt time-zones --no-notify --dry-run
  bun run upload:yt saphan-nam --landscape --cc th:out/saphan-nam.th.srt,en:out/saphan-nam.en.srt --dry-run
  bun run upload:yt time-zones --schedule "2026-10-26T15:30:00Z"
`)
  process.exit(0)
}

function writeYouTubeTokenFile(tokenPath: string, tokens: Record<string, unknown>) {
  writeFileSync(tokenPath, JSON.stringify(tokens, null, 2), { mode: 0o600 })
  try {
    chmodSync(tokenPath, 0o600)
  } catch {
    // Ignore on filesystems without POSIX chmod
  }
}

// Load OAuth Client Credentials
let clientId = process.env.YOUTUBE_CLIENT_ID
let clientSecret = process.env.YOUTUBE_CLIENT_SECRET
const redirectUri = process.env.YOUTUBE_REDIRECT_URI || "http://localhost:8085/oauth2callback"

// Check for client_secrets.json fallback
const clientSecretsPath = join(root, "client_secrets.json")
if ((!clientId || !clientSecret) && existsSync(clientSecretsPath)) {
  try {
    const raw = JSON.parse(readFileSync(clientSecretsPath, "utf8"))
    const creds = raw.installed || raw.web || raw
    clientId = creds.client_id
    clientSecret = creds.client_secret
  } catch (err) {
    console.warn(`[WARN] Failed to read ${clientSecretsPath}:`, err)
  }
}

async function getValidAccessToken(channelArg?: string): Promise<string> {
  const channelProfile = resolveYouTubeChannelProfile(channelArg, process.env)
  const tokenPath = resolveYouTubeTokenPath(root, channelProfile.id, process.env)
  if (!clientId || !clientSecret) {
    throw new Error(
      `YouTube OAuth credentials missing!\n` +
      `Please set YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET in examples/tutorial/.env\n` +
      `or place client_secrets.json in examples/tutorial/\n\n` +
      `To generate credentials: Go to https://console.cloud.google.com/apis/credentials\n` +
      `Create OAuth 2.0 Client ID (Application type: Desktop App or Web App with redirect URI ${redirectUri}).`
    )
  }

  // 1. Check existing token file
  if (existsSync(tokenPath)) {
    try {
      const tokenData = JSON.parse(readFileSync(tokenPath, "utf8"))
      const now = Date.now()
      // If valid for at least 60 seconds
      if (tokenData.access_token && tokenData.expiry_date && tokenData.expiry_date > now + 60000) {
        return tokenData.access_token
      }

      // If refresh token exists, refresh
      if (tokenData.refresh_token) {
        console.log(`[YouTube:${channelProfile.id}] Refreshing expired access token...`)
        const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            refresh_token: tokenData.refresh_token,
            grant_type: "refresh_token",
          }).toString(),
        })

        if (refreshRes.ok) {
          const fresh = await refreshRes.json()
          tokenData.access_token = fresh.access_token
          tokenData.expiry_date = Date.now() + fresh.expires_in * 1000
          writeYouTubeTokenFile(tokenPath, tokenData)
          console.log(`[YouTube:${channelProfile.id}] Token refreshed successfully.`)
          return tokenData.access_token
        } else {
          const errText = await refreshRes.text()
          console.warn(`[YouTube:${channelProfile.id}] Token refresh failed (${errText}), re-authenticating...`)
        }
      }
    } catch (err) {
      console.warn(`[YouTube:${channelProfile.id}] Existing token invalid, re-authenticating...`)
    }
  }

  // 2. Interactive OAuth Flow
  console.log(`\n======================================================`)
  console.log(`🔑 YouTube Studio OAuth 2.0 Authorization Required`)
  console.log(`   Channel Profile: ${channelProfile.id} (${channelProfile.handle})`)
  console.log(`   Token File:      ${channelProfile.tokenFileName}`)
  console.log(`   👉 Select your "${channelProfile.handle}" Brand Channel in Google's account picker!`)
  console.log(`======================================================`)

  const scopes = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube",
    "https://www.googleapis.com/auth/youtube.force-ssl",
  ]
  const state = randomBytes(16).toString("hex")
  const authUrl =
    `https://accounts.google.com/o/oauth2/v2/auth?` +
    new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: scopes.join(" "),
      access_type: "offline",
      prompt: "consent",
      state,
    }).toString()

  let parsedRedirect: URL
  try {
    parsedRedirect = new URL(redirectUri)
  } catch {
    throw new Error(`Invalid YOUTUBE_REDIRECT_URI: "${redirectUri}"`)
  }
  if (parsedRedirect.protocol !== "http:") {
    throw new Error(`YouTube CLI loopback listener requires an http:// redirect URI (got "${redirectUri}").`)
  }
  const listenHost = parsedRedirect.hostname === "localhost" ? "127.0.0.1" : parsedRedirect.hostname
  const listenPort = Number(parsedRedirect.port) || 8085
  const callbackPath = parsedRedirect.pathname.replace(/\/+$/, "") || "/oauth2callback"

  return new Promise<string>((resolve, reject) => {
    const timeoutMs = 180_000
    let settled = false

    function finish(err: Error | null, accessToken?: string) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      server.close()
      if (err) reject(err)
      else resolve(accessToken!)
    }

    const server = createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url || "/", `http://${listenHost}:${listenPort}`)
        const reqPath = reqUrl.pathname.replace(/\/+$/, "") || "/"
        if (reqPath !== callbackPath) {
          res.writeHead(404, { "Content-Type": "text/plain" })
          res.end("Not Found")
          return
        }

        const oauthError = reqUrl.searchParams.get("error")
        if (oauthError) {
          res.writeHead(400, { "Content-Type": "text/plain" })
          res.end(`YouTube authorization cancelled: ${oauthError}`)
          finish(new Error(`YouTube OAuth error: ${oauthError}`))
          return
        }

        const code = reqUrl.searchParams.get("code")
        const returnedState = reqUrl.searchParams.get("state")
        if (!code || returnedState !== state) {
          res.writeHead(400, { "Content-Type": "text/plain" })
          res.end("Missing auth code or invalid OAuth state.")
          return
        }

        console.log(`[YouTube] Exchanging authorization code for tokens...`)
        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: clientId!,
            client_secret: clientSecret!,
            redirect_uri: redirectUri,
            grant_type: "authorization_code",
          }).toString(),
        })

        if (!tokenRes.ok) {
          const err = await tokenRes.text()
          res.writeHead(500, { "Content-Type": "text/plain" })
          res.end(`Failed to exchange token: ${err}`)
          finish(new Error(err))
          return
        }

        const tokens = (await tokenRes.json()) as Record<string, unknown> & {
          access_token: string
          expires_in: number
        }
        tokens.expiry_date = Date.now() + tokens.expires_in * 1000
        writeYouTubeTokenFile(tokenPath, tokens)

        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
        res.end(`
          <html>
            <body style="font-family: system-ui, sans-serif; text-align: center; padding: 60px; background: #0f0f0f; color: #fff;">
              <h1 style="color: #4ade80;">🎉 Authorization Successful!</h1>
              <p style="font-size: 18px; color: #aaa;">YouTube channel profile <strong>${channelProfile.handle}</strong> saved to <code>${channelProfile.tokenFileName}</code>.</p>
              <p>You can close this tab and return to your terminal.</p>
            </body>
          </html>
        `)
        console.log(`[YouTube:${channelProfile.id}] ✅ Authorization complete. Tokens saved to ${channelProfile.tokenFileName}\n`)
        finish(null, tokens.access_token)
      } catch (e) {
        finish(e instanceof Error ? e : new Error(String(e)))
      }
    })

    const timer = setTimeout(() => {
      finish(new Error(`YouTube OAuth timed out after ${Math.round(timeoutMs / 1000)}s.`))
    }, timeoutMs)

    server.on("error", (err) => {
      finish(new Error(`Failed to start local YouTube callback server on ${listenHost}:${listenPort}: ${err.message}`))
    })

    server.listen(listenPort, listenHost, () => {
      console.log(`\n👉 Authorize here:\n${authUrl}\n`)
      console.log(`Attempting to open your default browser automatically...`)
      if (process.platform === "darwin") {
        execFile("open", [authUrl], () => {})
      } else if (process.platform === "win32") {
        execFile("cmd", ["/c", "start", "", authUrl], () => {})
      } else {
        execFile("xdg-open", [authUrl], () => {})
      }
    })
  })
}

async function run() {
  const cliChannel = typeof flags.channel === "string" ? flags.channel : undefined
  if (isAuthOnly) {
    const profile = resolveYouTubeChannelProfile(cliChannel, process.env)
    console.log(`[YouTube] Running authorization-only flow for channel "${profile.id}" (${profile.handle})...`)
    await getValidAccessToken(profile.id)
    console.log(`[YouTube] Authorization verified and token ready (${profile.tokenFileName}).`)
    process.exit(0)
  }

  const { config, projectDir } = loadSocialConfig(root, id!)
  const channelProfile = resolveYouTubeChannelProfile(cliChannel ?? config.youtube?.channel, process.env)
  const tokenPath = resolveYouTubeTokenPath(root, channelProfile.id, process.env)
  const notifySubscribers = flags["no-notify"] ? false : config.youtube?.notifySubscribers !== false
  const uploadEndpoint = buildYouTubeUploadUrl({ notifySubscribers })
  const resolvedThumb = resolveYouTubeThumbnailPath({
    projectDir,
    id: id!,
    cliThumbnail: typeof flags.thumbnail === "string" ? flags.thumbnail : undefined,
    configThumbnail: config.files?.thumbnail,
  })

  // 1. Resolve Video File Path
  const isSquare = Boolean(flags.square)
  const isLandscape = Boolean(flags.landscape)
  const isVertical = Boolean(flags.vertical) || (!isLandscape && !isSquare)
  const relativeVideo = isSquare
    ? config.files?.squareVideo || `out/${id}-square.mp4`
    : isVertical
      ? config.files?.verticalVideo || `out/${id}-vertical.mp4`
      : config.files?.landscapeVideo || `out/${id}.mp4`

  const videoPath = join(projectDir, relativeVideo)
  if (!existsSync(videoPath)) {
    throw new Error(
      `Video file not found at: ${videoPath}\n` +
      `Please render the video first using: bun run render ${id}${isSquare ? "-square" : isVertical ? "-vertical" : ""}`
    )
  }

  const fileSize = statSync(videoPath).size

  // 2. Resolve Metadata, YouTube Sections (Chapters) & Multi-Language CC Captions
  const title = (flags.title as string) || config.youtube?.title || `${id} #shorts`
  let description = (flags.desc as string) || (flags.description as string) || config.youtube?.description || ""
  const tags = flags.tags ? (flags.tags as string).split(",").map((s) => s.trim()) : config.youtube?.tags || []
  const categoryId = config.youtube?.categoryId || "27"
  const scheduleTime = (flags.schedule as string) || config.youtube?.publishAt
  const defaultLanguage = detectContentLanguage(
    `${title} ${description}`,
    (typeof flags.lang === "string" ? flags.lang : undefined) ?? config.youtube?.defaultLanguage
  )
  const firstComment =
    flags["no-comment"]
      ? undefined
      : (typeof flags.comment === "string" && flags.comment.trim()) || config.youtube?.pinnedComment?.trim()

  // Resolve YouTube Video Sections / Chapters and inject cleanly into description
  const sectionsResult = flags["no-sections"]
    ? { sections: [], formattedBlock: "", warnings: [], validForYouTube: false, source: undefined }
    : resolveYouTubeSections({
        id: id!,
        root,
        projectDir,
        sectionsFileFlag: typeof flags.sections === "string" ? flags.sections : undefined,
        configSections: config.youtube?.sections,
        configChapters: config.youtube?.chapters,
      })

  let sectionsInjected = false
  if (sectionsResult.sections.length > 0) {
    const merged = injectSectionsIntoDescription(description, sectionsResult.formattedBlock, {
      heading: config.youtube?.sectionsHeading,
    })
    description = merged.description
    sectionsInjected = merged.injected
    if (merged.warning) sectionsResult.warnings.push(merged.warning)
  }

  // Resolve Multi-Language Closed Captions (CC) tracks
  const skipCaptions = Boolean(flags["no-srt"] || flags["no-cc"])
  const cliCaptionSpecs = skipCaptions ? [] : parseCliCaptionSpecs(process.argv.slice(2))
  const filterLangs =
    typeof flags["cc-langs"] === "string"
      ? flags["cc-langs"].split(",").map((s) => s.trim()).filter(Boolean)
      : undefined
  const captionTracks = skipCaptions
    ? []
    : resolveYouTubeCaptionTracks({
        id: id!,
        root,
        projectDir,
        defaultLanguage,
        cliSpecs: cliCaptionSpecs,
        configCaptions: config.youtube?.captions,
        configFilesCaptions: config.files?.captions,
        configDefaultSrt: config.files?.srt,
        filterLangs,
      })

  let privacyStatus =
    (flags.privacy as "public" | "private" | "unlisted") ||
    (flags.publish ? "public" : config.youtube?.privacyStatus || "private")
  if (scheduleTime) {
    // YouTube API requirement: scheduled videos must be private
    privacyStatus = "private"
  }

  const snippet = {
    title,
    description,
    tags,
    categoryId,
    defaultLanguage,
    defaultAudioLanguage: defaultLanguage,
  }

  const status: Record<string, any> = {
    privacyStatus,
    selfDeclaredMadeForKids: Boolean(config.youtube?.selfDeclaredMadeForKids),
  }

  if (scheduleTime) {
    status.publishAt = new Date(scheduleTime).toISOString()
  }

  const payload = { snippet, status }

  console.log(`\n======================================================`)
  console.log(`🎬 YouTube Studio Submission & Scheduling: ${id}`)
  console.log(`======================================================`)
  console.log(
    `📺 Channel: ${channelProfile.handle} (profile: ${channelProfile.id}${channelProfile.alignedTikTok ? `, aligned with TikTok ${channelProfile.alignedTikTok}` : ""})`
  )
  console.log(`📹 Video: ${videoPath} (${(fileSize / (1024 * 1024)).toFixed(2)} MB)`)
  console.log(`📐 Aspect: ${isSquare ? "1:1 Square" : isVertical ? "9:16 Vertical (Shorts)" : "16:9 Landscape"}`)
  console.log(`🏷️ Title: "${title}"`)
  console.log(`🔔 Notify Subscribers: ${notifySubscribers ? "yes" : "no (--no-notify / notifySubscribers=false)"}`)
  console.log(
    `🖼️ Thumbnail: ${resolvedThumb.path ? `${resolvedThumb.path} [${resolvedThumb.source}]` : "— (none; run `bun run thumbnail " + id + "`)"}`
  )
  if (resolvedThumb.warning) {
    console.warn(`   ⚠️ ${resolvedThumb.warning}`)
  }
  console.log(`🔒 Privacy: ${privacyStatus}`)
  if (status.publishAt) {
    console.log(`⏰ Scheduled Publish Time: ${status.publishAt}`)
    const localDate = new Date(status.publishAt).toLocaleString()
    console.log(`   (Local Time: ${localDate})`)
  }

  if (flags["dry-run"]) {
    console.log(`\n🔍 [DRY RUN] Request Payload:`)
    console.log(JSON.stringify(payload, null, 2))
    console.log(`- Detected Language: ${defaultLanguage}`)
    if (sectionsResult.sections.length > 0) {
      const statusTag = sectionsResult.validForYouTube ? "✅ Valid for YouTube Chapters" : "⚠️ Warning (check YouTube rules)"
      console.log(
        `- Video Sections (${sectionsResult.sections.length}): ${statusTag} [${sectionsInjected ? "injected" : "already in description"}] (source: ${sectionsResult.source})`
      )
      for (const sec of sectionsResult.sections) {
        console.log(`    ${sec.timestamp}  ${sec.title}`)
      }
      for (const w of sectionsResult.warnings) {
        console.warn(`    ⚠️ ${w}`)
      }
    } else {
      console.log(`- Video Sections: — (none configured)`)
    }
    if (captionTracks.length > 0) {
      console.log(`- Closed Captions / CC (${captionTracks.length} language${captionTracks.length > 1 ? "s" : ""}):`)
      for (const track of captionTracks) {
        console.log(`    ✅ [${track.lang}] ${track.name} (${track.format.toUpperCase()}) <- ${track.sourceLabel}`)
      }
    } else {
      console.log(`- Closed Captions / CC: ⚠️ None found`)
    }
    console.log(`- Upload Endpoint: ${uploadEndpoint}`)
    console.log(`- Auto First Comment: ${firstComment ? `✅ "${firstComment}"` : "— (none configured)"}`)
    console.log(`\nOAuth Credentials check:`)
    console.log(`- Channel Profile: ${channelProfile.id} (${channelProfile.handle})`)
    console.log(`- Client ID: ${clientId ? "✅ Present (" + clientId.slice(0, 12) + "...)" : "❌ Missing"}`)
    console.log(`- Client Secret: ${clientSecret ? "✅ Present" : "❌ Missing"}`)
    console.log(
      `- Stored Token: ${existsSync(tokenPath) ? `✅ Present (${channelProfile.tokenFileName})` : `⚠️ Not yet generated (run \`bun run upload:yt --auth-only --channel ${channelProfile.id}\`)`}`
    )
    console.log(`\n✅ Dry-run complete. Everything is configured and ready for live upload.`)
    return
  }

  // 3. Authenticate
  const accessToken = await getValidAccessToken(channelProfile.id)

  // 4. Initiate Resumable Upload
  console.log(`\n[YouTube:${channelProfile.id}] 1/3 Initializing resumable upload session...`)
  const initRes = await fetch(uploadEndpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Length": String(fileSize),
      "X-Upload-Content-Type": "video/mp4",
    },
    body: JSON.stringify(payload),
  })

  if (!initRes.ok) {
    const errorBody = await initRes.text()
    throw new Error(`Failed to initiate YouTube upload session: ${initRes.status} ${initRes.statusText}\n${errorBody}`)
  }

  const uploadUrl = initRes.headers.get("location")
  if (!uploadUrl) {
    throw new Error(`YouTube did not return a resumable upload location header.`)
  }

  // 5. Stream Video File
  console.log(`[YouTube] 2/3 Uploading video binary (${(fileSize / (1024 * 1024)).toFixed(2)} MB)...`)
  const uploadRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Length": String(fileSize),
      "Content-Type": "video/mp4",
    },
    body: Bun.file(videoPath),
  })

  if (!uploadRes.ok) {
    const errorBody = await uploadRes.text()
    throw new Error(`Failed to upload video binary: ${uploadRes.status} ${uploadRes.statusText}\n${errorBody}`)
  }

  const videoData = await uploadRes.json()
  const videoId = videoData.id
  console.log(`[YouTube] ✅ Video uploaded successfully! Video ID: ${videoId}`)

  // 6. Upload Custom Thumbnail (prefers dedicated `bun run thumbnail` cover over raw frame stills)
  const thumbPath = resolvedThumb.path
  if (thumbPath) {
    console.log(`[YouTube:${channelProfile.id}] 3/5 Uploading custom thumbnail from ${thumbPath} [${resolvedThumb.source}]...`)
    if (resolvedThumb.warning) {
      console.warn(`[YouTube:${channelProfile.id}] ⚠️ ${resolvedThumb.warning}`)
    }
    try {
      const thumbBuffer = readFileSync(thumbPath)
      const thumbRes = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${videoId}&uploadType=media`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "image/png",
        },
        body: thumbBuffer,
      })
      if (thumbRes.ok) {
        console.log(`[YouTube] ✅ Thumbnail uploaded successfully.`)
      } else {
        const thumbErr = await thumbRes.text()
        console.warn(`[YouTube] ⚠️ Thumbnail upload returned ${thumbRes.status}: ${thumbErr}`)
      }
    } catch (tErr) {
      console.warn(`[YouTube] ⚠️ Thumbnail upload error:`, tErr)
    }
  } else {
    console.log(`[YouTube] 3/5 No custom thumbnail found (run \`bun run thumbnail ${id}\` to create one).`)
  }

  // 7. Upload Multi-Language Native Closed Captions (SRT / VTT) for YouTube SEO & Accessibility
  if (captionTracks.length > 0) {
    console.log(`[YouTube] 4/5 Uploading ${captionTracks.length} Closed Caption (CC) track${captionTracks.length > 1 ? "s" : ""}...`)
    for (const [idx, track] of captionTracks.entries()) {
      try {
        const { contentType, body } = buildYouTubeCaptionMultipart(videoId, track)
        const capRes = await fetch("https://www.googleapis.com/upload/youtube/v3/captions?uploadType=multipart&part=snippet", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": contentType,
          },
          body,
        })
        if (capRes.ok) {
          console.log(`[YouTube]   ✅ (${idx + 1}/${captionTracks.length}) [${track.lang}] ${track.name} (${track.format.toUpperCase()}) uploaded.`)
        } else {
          const capErr = await capRes.text()
          console.warn(`[YouTube]   ⚠️ (${idx + 1}/${captionTracks.length}) [${track.lang}] returned ${capRes.status}: ${capErr}`)
        }
      } catch (cErr) {
        console.warn(`[YouTube]   ⚠️ (${idx + 1}/${captionTracks.length}) [${track.lang}] upload error:`, cErr)
      }
    }
  } else {
    console.log(`[YouTube] 4/5 No CC caption tracks found, skipping native captions.`)
  }

  // 8. Post Automatic First Engagement Comment (if configured)
  if (firstComment) {
    console.log(`[YouTube] 5/5 Posting first engagement comment...`)
    try {
      const commentRes = await fetch("https://www.googleapis.com/youtube/v3/commentThreads?part=snippet", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({
          snippet: {
            videoId,
            topLevelComment: {
              snippet: { textOriginal: firstComment },
            },
          },
        }),
      })
      if (commentRes.ok) {
        console.log(`[YouTube] ✅ First engagement comment posted (pin it in YouTube Studio).`)
      } else {
        const commentErr = await commentRes.text()
        console.warn(`[YouTube] ⚠️ First comment returned ${commentRes.status}: ${commentErr}`)
      }
    } catch (cmErr) {
      console.warn(`[YouTube] ⚠️ First comment error:`, cmErr)
    }
  } else {
    console.log(`[YouTube] 5/5 No pinnedComment configured, skipping auto first comment.`)
  }

  // 7. Output Final Summary
  console.log(`\n======================================================`)
  console.log(`🎉 YOUTUBE SUBMISSION COMPLETE`)
  console.log(`======================================================`)
  console.log(`🔗 Watch URL:   https://youtu.be/${videoId}`)
  if (isVertical) {
    console.log(`📱 Shorts URL:  https://youtube.com/shorts/${videoId}`)
  }
  console.log(`⚙️ Studio Edit: https://studio.youtube.com/video/${videoId}/edit`)
  if (status.publishAt) {
    console.log(`📅 Scheduled for: ${status.publishAt}`)
    console.log(`🔒 Current Privacy: private (will switch to public automatically)`)
  }
  console.log(`======================================================\n`)
}

run().catch((err) => {
  console.error(`\n❌ [ERROR] ${err.message}`)
  process.exit(1)
})
