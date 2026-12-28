import { existsSync, readFileSync, realpathSync } from "node:fs"
import { join, sep } from "node:path"
import type { BunPlugin } from "bun"
import { resolveProjectsRoot } from "../../examples/tutorial/scripts/project-paths"

/**
 * Builds the browser ESM bundle for Studio UI, wiring three plugins:
 * 1. `virtual:local-projects`: conditionally loads `<projectsRoot>/index.ts` when present
 *    (replacing Webpack's `@local-projects` alias in `examples/tutorial/src/videos/index.ts`).
 * 2. Deduplicates `react`, `react-dom`, and `remotion` imports so code imported from
 *    `examples/tutorial/src/*` shares the exact same React/Remotion Context instances as
 *    `@remotion/player` inside `studio/`.
 * 3. Loads `<projectsRoot>/**\/*.js` with the `ts` loader (matching Remotion's Webpack/SWC behavior
 *    for `.js` project files that occasionally use TypeScript non-null `!` assertions).
 */
function withTrailingSep(dir: string): string {
  return dir.endsWith(sep) ? dir : dir + sep
}

export async function buildStudioClientBundle(
  studioDir: string,
  repoRoot: string
): Promise<string> {
  const projectsRoot = resolveProjectsRoot(repoRoot)
  const projectsPrefixes = new Set<string>([withTrailingSep(projectsRoot)])
  if (existsSync(projectsRoot)) {
    try {
      projectsPrefixes.add(withTrailingSep(realpathSync(projectsRoot)))
    } catch {
      // Ignore realpath error
    }
  }

  const localProjectsPlugin: BunPlugin = {
    name: "studio-local-projects",
    setup(build) {
      build.onResolve({ filter: /^virtual:local-projects$/ }, () => ({
        path: "virtual:local-projects",
        namespace: "studio-virtual",
      }))
      build.onResolve({ filter: /^@local-projects$/ }, () => ({
        path: "@local-projects",
        namespace: "studio-virtual-empty",
      }))
      build.onLoad({ filter: /.*/, namespace: "studio-virtual-empty" }, () => ({
        contents: "export {}",
        loader: "ts",
      }))
      build.onLoad({ filter: /.*/, namespace: "studio-virtual" }, () => {
        const localIdx = [join(projectsRoot, "index.ts"), join(projectsRoot, "index.js")].find((p) =>
          existsSync(p)
        )
        if (!localIdx) {
          return { contents: "export {}", loader: "ts" }
        }
        return {
          contents: `import ${JSON.stringify(localIdx)}\nexport {}`,
          loader: "ts",
        }
      })
      build.onLoad({ filter: /\.js$/ }, (args) => {
        let matchesPrefix = false
        for (const prefix of projectsPrefixes) {
          if (args.path.startsWith(prefix)) {
            matchesPrefix = true
            break
          }
        }
        if (!matchesPrefix) return undefined
        return {
          contents: readFileSync(args.path, "utf8"),
          loader: "ts",
        }
      })
    },
  }

  const dedupeSharedPackagesPlugin: BunPlugin = {
    name: "studio-dedupe-react-remotion",
    setup(build) {
      build.onResolve({ filter: /^(react|react-dom|remotion)(\/.*)?$/ }, (args) => {
        try {
          const resolved = Bun.resolveSync(args.path, studioDir)
          return { path: resolved }
        } catch {
          return undefined
        }
      })
    },
  }

  const result = await Bun.build({
    entrypoints: [join(studioDir, "src", "main.tsx")],
    target: "browser",
    format: "esm",
    minify: false,
    sourcemap: "inline",
    plugins: [localProjectsPlugin, dedupeSharedPackagesPlugin],
  })

  if (!result.success) {
    const msgs = result.logs.map((l) => l.message).join("\n")
    throw new Error(`Failed to bundle Studio UI:\n${msgs}`)
  }

  return await result.outputs[0].text()
}
