import { existsSync } from "node:fs"
import { join, resolve } from "node:path"
import type { WebpackOverrideFn } from "@remotion/bundler"
import { resolveProjectsRootFromTutorial } from "./project-paths"

/**
 * Resolves the local projects entry (`<projectsRoot>/index.ts` or `index.js`) if present,
 * falling back to an empty stub so clean clones bundle cleanly.
 */
export function resolveLocalProjectsEntry(
  tutorialRoot: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const projectsRoot = resolveProjectsRootFromTutorial(tutorialRoot, env)
  for (const candidate of [join(projectsRoot, "index.ts"), join(projectsRoot, "index.js")]) {
    if (existsSync(candidate)) {
      return candidate
    }
  }
  return resolve(tutorialRoot, "src", "videos", "local-projects.empty.ts")
}

/**
 * Webpack override that aliases `@local-projects` to the active projects directory entry.
 */
export function createLocalProjectsWebpackOverride(
  tutorialRoot: string,
  env: NodeJS.ProcessEnv = process.env
): WebpackOverrideFn {
  return (config) => {
    const entry = resolveLocalProjectsEntry(tutorialRoot, env)
    return {
      ...config,
      resolve: {
        ...config.resolve,
        alias: {
          ...(config.resolve?.alias ?? {}),
          "@local-projects": entry,
        },
      },
    }
  }
}
