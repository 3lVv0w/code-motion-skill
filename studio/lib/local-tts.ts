import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import type { LocalTtsServerStatus } from "./types"

const FALLBACK_PORT = 8880
const MAX_LOG_LINES = 120
const MAX_CARRY_CHARS = 16 * 1024
const SIGKILL_FALLBACK_MS = 3000

const ALLOWED_CHILD_ENV_KEYS = [
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "SHELL",
  "LANG",
  "LC_ALL",
  "TMPDIR",
  "SSL_CERT_FILE",
  "REQUESTS_CA_BUNDLE",
  "HF_HOME",
  "HUGGINGFACE_HUB_CACHE",
  "TORCH_HOME",
  "XDG_CACHE_HOME",
] as const

export function isValidLocalTtsPort(port: unknown): port is number {
  return typeof port === "number" && Number.isInteger(port) && port >= 1024 && port <= 65535
}

export function resolveDefaultLocalTtsPort(): number {
  const raw = process.env.LOCAL_TTS_PORT?.trim()
  if (!raw) return FALLBACK_PORT
  const parsed = Number(raw)
  return isValidLocalTtsPort(parsed) ? parsed : FALLBACK_PORT
}

export interface LocalTtsPaths {
  installDir: string
  venvPython: string
  voicesDir: string
  serverScript: string
}

export function resolveLocalTtsPaths(repoRoot: string): LocalTtsPaths {
  const installDir =
    process.env.LOCAL_TTS_DIR?.trim() || join(homedir(), ".local", "share", "code-motion-local-tts")
  const voicesDir = process.env.LOCAL_TTS_VOICES_DIR?.trim() || join(installDir, "voices")
  const repoScript = join(repoRoot, "examples", "tutorial", "scripts", "local-tts-server.py")
  const fallbackScript = join(installDir, "local-tts-server.py")
  return {
    installDir,
    venvPython: join(installDir, ".venv", "bin", "python"),
    voicesDir,
    serverScript: existsSync(repoScript) ? repoScript : fallbackScript,
  }
}

export function isLocalTtsInstalled(repoRoot?: string): boolean {
  const paths = resolveLocalTtsPaths(repoRoot ?? process.cwd())
  return existsSync(paths.venvPython) && existsSync(paths.serverScript)
}

export function buildLocalTtsBaseUrl(port: number): string {
  return `http://127.0.0.1:${port}/v1`
}

export function buildLocalTtsChildEnv(port: number, voicesDir: string): Record<string, string> {
  const env: Record<string, string> = {}
  for (const key of ALLOWED_CHILD_ENV_KEYS) {
    const val = process.env[key]
    if (val !== undefined) env[key] = val
  }
  for (const [key, val] of Object.entries(process.env)) {
    if (key.startsWith("LOCAL_TTS_") && val !== undefined) {
      env[key] = val
    }
  }
  env.PYTORCH_ENABLE_MPS_FALLBACK = "1"
  env.LOCAL_TTS_HOST = "127.0.0.1"
  env.LOCAL_TTS_PORT = String(port)
  env.LOCAL_TTS_VOICES_DIR = voicesDir
  return env
}

export interface LocalTtsHealthResponse {
  ok: true
  backends: { f5_thai?: boolean; mlx_audio?: boolean }
  voices: string[]
}

type SpawnedProc = ReturnType<typeof Bun.spawn>

let activeProc: SpawnedProc | null = null
let startInFlight: Promise<LocalTtsServerStatus> | null = null
const liveProcs = new Set<SpawnedProc>()
const killTimers = new WeakMap<SpawnedProc, ReturnType<typeof setTimeout>>()

let managedEnvActive = false
let originalLocalTtsUrl: string | undefined

const initialPort = resolveDefaultLocalTtsPort()
let activeState: LocalTtsServerStatus = {
  status: "stopped",
  port: initialPort,
  url: buildLocalTtsBaseUrl(initialPort),
  installed: false,
  logs: [],
}

function setManagedLocalTtsUrl(url: string) {
  if (!managedEnvActive) {
    originalLocalTtsUrl = process.env.LOCAL_TTS_URL
    managedEnvActive = true
  }
  process.env.LOCAL_TTS_URL = url
}

function restoreLocalTtsUrl() {
  if (!managedEnvActive) return
  managedEnvActive = false
  if (originalLocalTtsUrl === undefined) {
    delete process.env.LOCAL_TTS_URL
  } else {
    process.env.LOCAL_TTS_URL = originalLocalTtsUrl
  }
  originalLocalTtsUrl = undefined
}

function clearKillTimer(proc: SpawnedProc) {
  const timer = killTimers.get(proc)
  if (timer) {
    clearTimeout(timer)
    killTimers.delete(proc)
  }
}

function scheduleForceKill(proc: SpawnedProc, delayMs = SIGKILL_FALLBACK_MS) {
  clearKillTimer(proc)
  const timer = setTimeout(() => {
    killTimers.delete(proc)
    if (!liveProcs.has(proc)) return
    try {
      proc.kill("SIGKILL")
    } catch {
      // Ignore already exited process
    }
  }, delayMs)
  if (typeof (timer as { unref?: () => void }).unref === "function") {
    ;(timer as { unref: () => void }).unref()
  }
  killTimers.set(proc, timer)
}

function pushLog(line: string) {
  const clean = line.trimEnd()
  if (!clean) return
  activeState.logs.push(clean)
  if (activeState.logs.length > MAX_LOG_LINES) {
    activeState.logs.shift()
  }
}

export async function probeLocalTtsHealth(port: number): Promise<LocalTtsHealthResponse | null> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 500)
  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`, {
      method: "GET",
      signal: controller.signal,
    })
    if (!res.ok) return null
    const data = (await res.json()) as Record<string, unknown> | null
    if (
      data &&
      typeof data === "object" &&
      data.ok === true &&
      typeof data.backends === "object" &&
      data.backends !== null &&
      !Array.isArray(data.backends) &&
      Array.isArray(data.voices)
    ) {
      return data as unknown as LocalTtsHealthResponse
    }
    return null
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

function applyHealth(health: LocalTtsHealthResponse) {
  activeState.backends = {
    f5_thai: Boolean(health.backends.f5_thai),
    mlx_audio: Boolean(health.backends.mlx_audio),
  }
  activeState.voices = health.voices.map((v) => String(v))
}

export function getLocalTtsStatusSync(
  repoRoot?: string,
  preferredPort?: number
): LocalTtsServerStatus {
  const resolvedPort =
    !activeProc && !activeState.external && isValidLocalTtsPort(preferredPort)
      ? preferredPort
      : activeState.port || resolveDefaultLocalTtsPort()
  const resolvedUrl = buildLocalTtsBaseUrl(resolvedPort)
  return {
    ...activeState,
    port: resolvedPort,
    url: resolvedUrl,
    installed: repoRoot ? isLocalTtsInstalled(repoRoot) : activeState.installed,
    logs: [...activeState.logs],
    ...(activeState.voices ? { voices: [...activeState.voices] } : {}),
    ...(activeState.backends ? { backends: { ...activeState.backends } } : {}),
  }
}

export async function getLocalTtsStatus(
  repoRoot?: string,
  port?: number
): Promise<LocalTtsServerStatus> {
  const targetPort = isValidLocalTtsPort(port)
    ? port
    : activeProc || activeState.external
      ? activeState.port || resolveDefaultLocalTtsPort()
      : resolveDefaultLocalTtsPort()
  const installed = repoRoot ? isLocalTtsInstalled(repoRoot) : activeState.installed
  activeState.installed = installed
  if (!activeProc && targetPort !== activeState.port) {
    activeState.port = targetPort
    activeState.url = buildLocalTtsBaseUrl(targetPort)
  }

  const probePort = activeState.port
  const procBeforeProbe = activeProc
  const health = await probeLocalTtsHealth(probePort)

  // Guard against state transitions that occurred while health check was in flight
  if (procBeforeProbe && activeProc !== procBeforeProbe) {
    return getLocalTtsStatusSync(repoRoot)
  }

  if (activeProc) {
    if (health) {
      applyHealth(health)
      if (activeState.status === "starting") {
        activeState.status = "running"
      }
      setManagedLocalTtsUrl(activeState.url)
    }
  } else if (health) {
    activeState = {
      status: "running",
      port: probePort,
      url: buildLocalTtsBaseUrl(probePort),
      installed,
      external: true,
      logs: activeState.logs,
    }
    applyHealth(health)
    setManagedLocalTtsUrl(activeState.url)
  } else if (activeState.external && activeState.status === "running") {
    activeState = {
      status: "stopped",
      port: probePort,
      url: buildLocalTtsBaseUrl(probePort),
      installed,
      logs: activeState.logs,
    }
    restoreLocalTtsUrl()
  }
  return getLocalTtsStatusSync(repoRoot)
}

async function startLocalTtsServerImpl(
  repoRoot: string,
  opts?: { port?: number }
): Promise<LocalTtsServerStatus> {
  const requestedPort = isValidLocalTtsPort(opts?.port)
    ? opts.port
    : resolveDefaultLocalTtsPort()

  const paths = resolveLocalTtsPaths(repoRoot)
  const installed = existsSync(paths.venvPython) && existsSync(paths.serverScript)
  activeState.installed = installed

  if (activeProc && (activeState.status === "starting" || activeState.status === "running")) {
    if (activeState.port === requestedPort) {
      return await getLocalTtsStatus(repoRoot, requestedPort)
    }
    // Requested a different port while managed server is running -> cleanly restart on new port
    await stopLocalTtsServerAsync(2000)
  }

  // Detect already-running external Local TTS on the target port
  const existing = await probeLocalTtsHealth(requestedPort)
  if (existing) {
    activeState = {
      status: "running",
      port: requestedPort,
      url: buildLocalTtsBaseUrl(requestedPort),
      installed,
      external: true,
      startedAt: new Date().toISOString(),
      logs: [`Detected running Local TTS server on http://127.0.0.1:${requestedPort}`],
    }
    applyHealth(existing)
    setManagedLocalTtsUrl(activeState.url)
    return getLocalTtsStatusSync(repoRoot)
  }

  if (!installed) {
    activeState = {
      status: "error",
      port: requestedPort,
      url: buildLocalTtsBaseUrl(requestedPort),
      installed: false,
      error:
        "Local TTS environment is not installed yet. Run `cd examples/tutorial && bash scripts/setup-local-tts.sh` once.",
      logs: [
        `Missing Python venv at ${paths.venvPython}`,
        "Run: cd examples/tutorial && bash scripts/setup-local-tts.sh",
      ],
    }
    return getLocalTtsStatusSync(repoRoot)
  }

  const args = [paths.venvPython, paths.serverScript]
  activeState = {
    status: "starting",
    port: requestedPort,
    url: buildLocalTtsBaseUrl(requestedPort),
    installed: true,
    startedAt: new Date().toISOString(),
    external: false,
    logs: [`$ ${args.join(" ")}`],
  }

  try {
    const proc = Bun.spawn(args, {
      cwd: paths.installDir,
      stdout: "pipe",
      stderr: "pipe",
      env: buildLocalTtsChildEnv(requestedPort, paths.voicesDir),
    })
    activeProc = proc
    liveProcs.add(proc)
    activeState.pid = proc.pid

    void proc.exited.finally(() => {
      liveProcs.delete(proc)
      clearKillTimer(proc)
    })

    const pump = async (stream: ReadableStream<Uint8Array> | null) => {
      if (!stream) return
      const reader = stream.getReader()
      const decoder = new TextDecoder()
      let carry = ""
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          if (activeProc !== proc) break
          carry += decoder.decode(value, { stream: true }).replace(/\r/g, "\n")
          if (carry.length > MAX_CARRY_CHARS && !carry.includes("\n")) {
            pushLog(carry.slice(0, MAX_CARRY_CHARS))
            carry = ""
            continue
          }
          const parts = carry.split("\n")
          carry = parts.pop() ?? ""
          if (carry.length > MAX_CARRY_CHARS) {
            carry = carry.slice(-MAX_CARRY_CHARS)
          }
          for (const line of parts) {
            if (activeProc !== proc) break
            pushLog(line)
            if (
              activeState.status === "starting" &&
              (/Uvicorn running on/i.test(line) || /Application startup complete/i.test(line))
            ) {
              activeState.status = "running"
              setManagedLocalTtsUrl(activeState.url)
            }
          }
        }
        if (activeProc === proc) {
          carry += decoder.decode().replace(/\r/g, "\n")
          if (carry.length > MAX_CARRY_CHARS) {
            carry = carry.slice(0, MAX_CARRY_CHARS)
          }
          for (const line of carry.split("\n")) {
            if (activeProc !== proc) break
            pushLog(line)
          }
        }
      } catch {
        // Ignore stream read errors when child terminates or closes pipes
      } finally {
        try {
          reader.releaseLock()
        } catch {
          // Ignore release failures
        }
      }
    }

    void Promise.all([pump(proc.stdout), pump(proc.stderr), proc.exited])
      .then(([, , code]) => {
        clearKillTimer(proc)
        if (activeProc !== proc) return
        activeProc = null
        const wasStopped = activeState.status === "stopped"
        if (!wasStopped) {
          activeState.status = code === 0 ? "stopped" : "error"
          if (code !== 0) {
            activeState.error = `Local TTS exited with code ${code}`
          }
          pushLog(`[Local TTS exited with code ${code}]`)
        }
        activeState.pid = undefined
        restoreLocalTtsUrl()
      })
      .catch((err) => {
        clearKillTimer(proc)
        if (activeProc !== proc) return
        activeProc = null
        activeState.pid = undefined
        if (activeState.status !== "stopped") {
          activeState.status = "error"
          activeState.error = err instanceof Error ? err.message : String(err)
          pushLog(`[ERR] Local TTS monitor failed: ${activeState.error}`)
        }
        restoreLocalTtsUrl()
      })

    // Brief startup probe (Uvicorn typically boots in <1.5s)
    const getStatus = (): LocalTtsServerStatus["status"] => activeState.status
    for (let i = 0; i < 12; i++) {
      if (activeProc !== proc || getStatus() !== "starting") break
      const health = await probeLocalTtsHealth(requestedPort)
      if (activeProc !== proc || getStatus() !== "starting") {
        if (health && activeProc === proc && getStatus() === "running") {
          applyHealth(health)
        }
        break
      }
      if (health) {
        activeState.status = "running"
        applyHealth(health)
        setManagedLocalTtsUrl(activeState.url)
        break
      }
      await Bun.sleep(250)
    }
    if (activeProc === proc && getStatus() === "running" && !activeState.backends) {
      const health = await probeLocalTtsHealth(requestedPort)
      if (health && activeProc === proc && getStatus() === "running") {
        applyHealth(health)
      }
    }
  } catch (err) {
    activeProc = null
    activeState.status = "error"
    activeState.pid = undefined
    activeState.error = err instanceof Error ? err.message : String(err)
    pushLog(`[ERR] Failed to spawn Local TTS: ${activeState.error}`)
    restoreLocalTtsUrl()
  }

  return getLocalTtsStatusSync(repoRoot)
}

export function startLocalTtsServer(
  repoRoot: string,
  opts?: { port?: number }
): Promise<LocalTtsServerStatus> {
  if (startInFlight) {
    return startInFlight
  }
  const p = startLocalTtsServerImpl(repoRoot, opts).finally(() => {
    if (startInFlight === p) {
      startInFlight = null
    }
  })
  startInFlight = p
  return p
}

export function stopLocalTtsServer(forceKill = false): LocalTtsServerStatus {
  const proc = activeProc
  activeProc = null
  activeState = {
    ...activeState,
    status: "stopped",
    pid: undefined,
    external: false,
    error: undefined,
  }
  restoreLocalTtsUrl()

  if (forceKill) {
    const toKill = new Set<SpawnedProc>(liveProcs)
    if (proc) toKill.add(proc)
    for (const p of toKill) {
      clearKillTimer(p)
      try {
        p.kill("SIGKILL")
      } catch {
        // Ignore already exited process
      }
      liveProcs.delete(p)
    }
    if (proc) pushLog("[Local TTS force-stopped]")
  } else if (proc) {
    try {
      proc.kill("SIGTERM")
      scheduleForceKill(proc, SIGKILL_FALLBACK_MS)
    } catch {
      clearKillTimer(proc)
      liveProcs.delete(proc)
    }
    pushLog("[Local TTS stopped]")
  }
  return getLocalTtsStatusSync()
}

export async function stopLocalTtsServerAsync(timeoutMs = 2000): Promise<LocalTtsServerStatus> {
  const pending = new Set<SpawnedProc>(liveProcs)
  if (activeProc) pending.add(activeProc)

  stopLocalTtsServer(false)

  if (pending.size > 0) {
    const exits = Array.from(pending).map((p) => p.exited.catch(() => undefined))
    await Promise.race([Promise.all(exits), Bun.sleep(Math.max(0, timeoutMs))])

    for (const p of pending) {
      clearKillTimer(p)
      if (liveProcs.has(p)) {
        try {
          p.kill("SIGKILL")
        } catch {
          // Ignore already exited process
        }
        liveProcs.delete(p)
      }
    }
  }

  return getLocalTtsStatusSync()
}
