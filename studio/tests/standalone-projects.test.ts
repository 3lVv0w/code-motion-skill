import { describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  resolveProjectsRoot,
  resolveWorkspaceRelPath,
} from "../../examples/tutorial/scripts/project-paths"
import { writeTikTokTokenFile } from "../../examples/tutorial/scripts/tiktok-auth"
import { buildStudioClientBundle } from "../lib/bundler"
import { writeMetaTokenFile } from "../lib/meta-auth"
import {
  listYouTubeProfileTokenIds,
  resolveYouTubeTokenPath,
  youTubeTokenPathForSync,
} from "../lib/metrics"
import { scanAllProjects } from "../lib/scanner"
import { isAllowedMediaPath } from "../lib/server-helpers"
import { DEFAULT_STUDIO_DATA, getStudioDataPath } from "../lib/store"

const REPO_ROOT = resolve(import.meta.dir, "..", "..")

describe("standalone CODE_MOTION_PROJECTS_DIR Studio integration", () => {
  test("scans external projects with logical projects/ paths and validates /media/ security", () => {
    const tmpBase = mkdtempSync(join(tmpdir(), "cm-studio-standalone-"))
    try {
      const repo = join(tmpBase, "repo")
      const tutorial = join(repo, "examples", "tutorial")
      const external = join(tmpBase, "standalone-projects")
      const projDir = join(external, "ext-clip")
      const outDir = join(projDir, "out")
      mkdirSync(tutorial, { recursive: true })
      mkdirSync(outDir, { recursive: true })
      writeFileSync(join(tutorial, ".env"), `CODE_MOTION_PROJECTS_DIR=${external}\n`)

      writeFileSync(
        join(projDir, "timing.js"),
        'window.TIMING = window.TIMING || {}; window.TIMING["ext-clip"] = { duration: 12, fps: 60 };\n'
      )
      writeFileSync(
        join(projDir, "visuals.js"),
        'window.VIDEOS = window.VIDEOS || {}; window.VIDEOS["ext-clip"] = { duration: 12, draw: () => {} };\n'
      )
      writeFileSync(join(outDir, "ext-clip.mp4"), "fake-mp4-bytes")
      writeFileSync(join(external, ".youtube-token.json"), JSON.stringify({ access_token: "secret" }))
      writeFileSync(join(external, ".youtube-token.kmvsd.json"), JSON.stringify({ access_token: "secret2" }))
      writeFileSync(join(external, "client_secrets.json"), JSON.stringify({ installed: { client_id: "x" } }))

      // Store and projects root point to external directory
      expect(resolveProjectsRoot(repo)).toBe(external)
      expect(getStudioDataPath(repo)).toBe(join(external, ".studio-data.json"))

      // Scanner emits logical projects/<id> paths (never ../)
      const projects = scanAllProjects(repo, structuredClone(DEFAULT_STUDIO_DATA))
      const found = projects.find((p) => p.id === "ext-clip")
      expect(found).toBeDefined()
      expect(found!.source).toBe("local")
      expect(found!.dirPath).toBe("projects/ext-clip")
      expect(found!.media.mp4s[0]?.relPath).toBe("projects/ext-clip/out/ext-clip.mp4")

      // /media/ resolution and containment allow valid MP4 and block secrets/traversal/symlinks
      const resolvedMp4 = resolveWorkspaceRelPath(repo, found!.media.mp4s[0]!.relPath)
      expect(resolvedMp4).toBe(join(outDir, "ext-clip.mp4"))
      expect(isAllowedMediaPath(repo, resolvedMp4)).toBe(true)

      expect(
        isAllowedMediaPath(repo, resolveWorkspaceRelPath(repo, "projects/.youtube-token.json"))
      ).toBe(false)
      expect(
        isAllowedMediaPath(repo, resolveWorkspaceRelPath(repo, "projects/client_secrets.json"))
      ).toBe(false)
      expect(
        isAllowedMediaPath(repo, resolveWorkspaceRelPath(repo, "projects/../repo/examples/tutorial/.env"))
      ).toBe(false)

      const outsideFile = join(tmpBase, "outside.mp4")
      writeFileSync(outsideFile, "outside")
      const escapingLink = join(outDir, "escape.mp4")
      symlinkSync(outsideFile, escapingLink)
      expect(
        isAllowedMediaPath(repo, resolveWorkspaceRelPath(repo, "projects/ext-clip/out/escape.mp4"))
      ).toBe(false)

      // YouTube tokens in standalone dir are discovered
      expect(listYouTubeProfileTokenIds(repo)).toEqual(["kmvsd"])
      expect(resolveYouTubeTokenPath(repo, { REMOTION_YOUTUBE_CHANNEL: "kmvsd" })).toBe(
        join(external, ".youtube-token.kmvsd.json")
      )
    } finally {
      rmSync(tmpBase, { recursive: true, force: true })
    }
  })

  test("forwards custom env for YouTube token resolution and creates missing dirs on token writes", () => {
    const tmpBase = mkdtempSync(join(tmpdir(), "cm-cred-env-write-"))
    const prevEnv = process.env.CODE_MOTION_PROJECTS_DIR
    try {
      delete process.env.CODE_MOTION_PROJECTS_DIR
      const repoNoDotenv = join(tmpBase, "repo-no-dotenv")
      const tutorialNoDotenv = join(repoNoDotenv, "examples", "tutorial")
      const external = join(tmpBase, "external-creds")
      mkdirSync(tutorialNoDotenv, { recursive: true })
      mkdirSync(external, { recursive: true })
      writeFileSync(join(external, ".youtube-token.kmvsd.json"), JSON.stringify({ access_token: "ext" }))

      const customEnv = {
        CODE_MOTION_PROJECTS_DIR: external,
        REMOTION_YOUTUBE_CHANNEL: "kmvsd",
      }
      expect(resolveYouTubeTokenPath(repoNoDotenv, customEnv)).toBe(
        join(external, ".youtube-token.kmvsd.json")
      )
      expect(
        youTubeTokenPathForSync(repoNoDotenv, "kmvsd", { CODE_MOTION_PROJECTS_DIR: external })
      ).toBe(join(external, ".youtube-token.kmvsd.json"))

      const repoWithMissingTarget = join(tmpBase, "repo-missing-target")
      const tutorialMissingTarget = join(repoWithMissingTarget, "examples", "tutorial")
      const missingExternal = join(tmpBase, "not-created-yet", "creds")
      mkdirSync(tutorialMissingTarget, { recursive: true })
      writeFileSync(
        join(tutorialMissingTarget, ".env"),
        `CODE_MOTION_PROJECTS_DIR=${missingExternal}\n`
      )

      writeMetaTokenFile(tutorialMissingTarget, {
        pageId: "123",
        pageName: "Test Page",
        pageAccessToken: "meta-token",
        obtainedAt: "2026-12-28T00:00:00.000Z",
      })
      expect(existsSync(join(missingExternal, ".meta-token.json"))).toBe(true)

      writeTikTokTokenFile(tutorialMissingTarget, {
        access_token: "tt-token",
      })
      expect(existsSync(join(missingExternal, ".tiktok-token.json"))).toBe(true)
    } finally {
      if (prevEnv === undefined) delete process.env.CODE_MOTION_PROJECTS_DIR
      else process.env.CODE_MOTION_PROJECTS_DIR = prevEnv
      rmSync(tmpBase, { recursive: true, force: true })
    }
  })

  test("buildStudioClientBundle loads external CODE_MOTION_PROJECTS_DIR/index.ts with ts loader for .js files", async () => {
    const tmpBase = mkdtempSync(join(tmpdir(), "cm-bundle-standalone-"))
    const prevEnv = process.env.CODE_MOTION_PROJECTS_DIR
    try {
      const external = join(tmpBase, "standalone-projects")
      const projDir = join(external, "bundle-probe")
      mkdirSync(projDir, { recursive: true })
      // Include a TypeScript non-null assertion inside .js to verify projectsPrefix .js->ts loader
      writeFileSync(
        join(projDir, "visuals.js"),
        [
          "window.VIDEOS = window.VIDEOS || {};",
          'const marker = "STANDALONE_BUNDLE_MARKER_98765" as string;',
          'window.VIDEOS["bundle-probe"] = { duration: 5, draw: (ctx) => { void ctx!; void marker; } };',
        ].join("\n")
      )
      writeFileSync(join(external, "index.ts"), 'import "./bundle-probe/visuals.js"\n')

      process.env.CODE_MOTION_PROJECTS_DIR = external
      const js = await buildStudioClientBundle(join(REPO_ROOT, "studio"), REPO_ROOT)
      expect(js).toContain("STANDALONE_BUNDLE_MARKER_98765")
    } finally {
      if (prevEnv === undefined) {
        delete process.env.CODE_MOTION_PROJECTS_DIR
      } else {
        process.env.CODE_MOTION_PROJECTS_DIR = prevEnv
      }
      rmSync(tmpBase, { recursive: true, force: true })
    }
  })
})
