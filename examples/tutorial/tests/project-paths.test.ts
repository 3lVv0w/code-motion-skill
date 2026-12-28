import { describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { homedir, tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  expandHomePath,
  resolveCredentialFileForRead,
  resolveProjectDir,
  resolveProjectsRoot,
  resolveWorkspaceRelPath,
} from "../scripts/project-paths"
import { resolveLocalProjectsEntry } from "../scripts/remotion-webpack"
import { loadSocialEnv } from "../scripts/social-utils"

describe("standalone CODE_MOTION_PROJECTS_DIR path & credential resolution", () => {
  test("expandHomePath expands ~ and ~/ while preserving other paths", () => {
    expect(expandHomePath("~")).toBe(homedir())
    expect(expandHomePath("~/Documents/code-motion-projects")).toBe(
      join(homedir(), "Documents/code-motion-projects")
    )
    expect(expandHomePath("/tmp/custom-projects")).toBe("/tmp/custom-projects")
  })

  test("resolveProjectsRoot respects default, workspace .env, explicit env, and repo isolation", () => {
    const tmpBase = mkdtempSync(join(tmpdir(), "cm-proj-paths-"))
    const prevEnv = process.env.CODE_MOTION_PROJECTS_DIR
    try {
      const repoA = join(tmpBase, "repo-a")
      const tutorialA = join(repoA, "examples", "tutorial")
      const externalA = join(tmpBase, "standalone-a")
      const repoB = join(tmpBase, "repo-b")
      mkdirSync(tutorialA, { recursive: true })
      mkdirSync(externalA, { recursive: true })
      mkdirSync(join(repoB, "examples", "tutorial"), { recursive: true })

      // Without env or .env, defaults to <repo>/projects
      delete process.env.CODE_MOTION_PROJECTS_DIR
      expect(resolveProjectsRoot(repoA, {})).toBe(join(repoA, "projects"))

      // Workspace .env overrides default (including relative path resolution against repoRoot)
      writeFileSync(join(tutorialA, ".env"), `CODE_MOTION_PROJECTS_DIR=${externalA}\n`)
      expect(resolveProjectsRoot(repoA)).toBe(externalA)

      // Relative path in .env resolves from repoRoot
      writeFileSync(join(repoB, "examples", "tutorial", ".env"), "CODE_MOTION_PROJECTS_DIR=../custom-rel\n")
      expect(resolveProjectsRoot(repoB)).toBe(resolve(repoB, "../custom-rel"))

      // Explicit env object overrides workspace .env
      const explicitDir = join(tmpBase, "explicit-override")
      expect(resolveProjectsRoot(repoA, { CODE_MOTION_PROJECTS_DIR: explicitDir })).toBe(explicitDir)

      // Loading repoA's .env into process.env must NOT leak to an unrelated repoC without .env
      const repoC = join(tmpBase, "repo-c")
      mkdirSync(join(repoC, "examples", "tutorial"), { recursive: true })
      loadSocialEnv(tutorialA)
      const envAfter = process.env as Record<string, string | undefined>
      expect(envAfter.CODE_MOTION_PROJECTS_DIR).toBe(externalA)
      expect(resolveProjectsRoot(repoA)).toBe(externalA)
      expect(resolveProjectsRoot(repoC)).toBe(join(repoC, "projects"))
    } finally {
      if (prevEnv === undefined) {
        delete process.env.CODE_MOTION_PROJECTS_DIR
      } else {
        process.env.CODE_MOTION_PROJECTS_DIR = prevEnv
      }
      rmSync(tmpBase, { recursive: true, force: true })
    }
  })

  test("resolveProjectDir & resolveLocalProjectsEntry resolve external projects cleanly", () => {
    const tmpBase = mkdtempSync(join(tmpdir(), "cm-proj-entry-"))
    try {
      const repo = join(tmpBase, "repo")
      const tutorial = join(repo, "examples", "tutorial")
      const external = join(tmpBase, "external-projects")
      mkdirSync(join(tutorial, "src", "videos"), { recursive: true })
      mkdirSync(join(external, "alpha-demo"), { recursive: true })
      writeFileSync(join(tutorial, ".env"), `CODE_MOTION_PROJECTS_DIR=${external}\n`)

      // Falls back to empty stub when index.ts/index.js is missing
      expect(resolveLocalProjectsEntry(tutorial, {})).toBe(
        resolve(tutorial, "src", "videos", "local-projects.empty.ts")
      )

      // Resolves external index.ts when present
      const idxPath = join(external, "index.ts")
      writeFileSync(idxPath, 'import "./alpha-demo/visuals.js"\n')
      expect(resolveLocalProjectsEntry(tutorial, {})).toBe(idxPath)

      // Resolves exact and -vertical/-square base project dirs, and blocks traversal
      expect(resolveProjectDir(tutorial, "alpha-demo")).toBe(join(external, "alpha-demo"))
      expect(resolveProjectDir(tutorial, "alpha-demo-vertical")).toBe(join(external, "alpha-demo"))
      expect(resolveProjectDir(tutorial, "../repo")).toBeNull()
      expect(resolveProjectDir(tutorial, "a/b")).toBeNull()

      // Logical projects/ relPath maps into external projects root
      expect(resolveWorkspaceRelPath(repo, "projects/alpha-demo/out/alpha.mp4", {})).toBe(
        join(external, "alpha-demo", "out", "alpha.mp4")
      )
      expect(resolveWorkspaceRelPath(repo, "examples/tutorial/out/tutorial.mp4", {})).toBe(
        join(repo, "examples", "tutorial", "out", "tutorial.mp4")
      )
    } finally {
      rmSync(tmpBase, { recursive: true, force: true })
    }
  })

  test("resolveCredentialFileForRead prefers standalone folder with fallback to examples/tutorial", () => {
    const tmpBase = mkdtempSync(join(tmpdir(), "cm-cred-paths-"))
    try {
      const repo = join(tmpBase, "repo")
      const tutorial = join(repo, "examples", "tutorial")
      const external = join(tmpBase, "external-projects")
      mkdirSync(tutorial, { recursive: true })
      mkdirSync(external, { recursive: true })
      writeFileSync(join(tutorial, ".env"), `CODE_MOTION_PROJECTS_DIR=${external}\n`)

      // Missing everywhere -> returns primary (external) path so writes land there
      expect(resolveCredentialFileForRead(tutorial, ".tiktok-token.json", { env: {} })).toBe(
        join(external, ".tiktok-token.json")
      )

      // Exists only in examples/tutorial -> falls back to tutorial file
      writeFileSync(join(tutorial, ".youtube-token.json"), "{}")
      expect(resolveCredentialFileForRead(tutorial, ".youtube-token.json", { env: {} })).toBe(
        join(tutorial, ".youtube-token.json")
      )

      // Exists in external -> primary wins over legacy tutorial copy
      writeFileSync(join(external, ".youtube-token.json"), "{}")
      expect(resolveCredentialFileForRead(tutorial, ".youtube-token.json", { env: {} })).toBe(
        join(external, ".youtube-token.json")
      )

      // includeRepoRoot fallback for client_secrets.json
      writeFileSync(join(repo, "client_secrets.json"), "{}")
      expect(
        resolveCredentialFileForRead(tutorial, "client_secrets.json", { env: {}, includeRepoRoot: true })
      ).toBe(join(repo, "client_secrets.json"))

      // Flat temp dir (non-tutorial layout) stays local to that dir
      const flatTmp = join(tmpBase, "flat")
      mkdirSync(flatTmp, { recursive: true })
      expect(resolveCredentialFileForRead(flatTmp, ".tiktok-token.json", { env: {} })).toBe(
        join(flatTmp, ".tiktok-token.json")
      )
    } finally {
      rmSync(tmpBase, { recursive: true, force: true })
    }
  })
})
