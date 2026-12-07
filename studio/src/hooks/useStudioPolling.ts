import { useEffect, useMemo, useRef, type Dispatch, type SetStateAction } from "react"
import { api, type StudioStateResponse } from "../api"

interface UseStudioPollingParams {
  state: StudioStateResponse | null
  setState: Dispatch<SetStateAction<StudioStateResponse | null>>
  refresh: () => Promise<void>
  notify: (text: string, isError?: boolean) => void
}

export function useStudioPolling({
  state,
  setState,
  refresh,
  notify,
}: UseStudioPollingParams) {
  const hasRunningJobs = useMemo(
    () => Boolean(state?.jobs.some((j) => j.status === "running")),
    [state?.jobs]
  )

  // Poll jobs while any engine action is running, with overlap & unmount guards
  useEffect(() => {
    if (!hasRunningJobs) return
    let cancelled = false
    let inFlight = false
    const timer = window.setInterval(async () => {
      if (inFlight || cancelled) return
      inFlight = true
      try {
        const { jobs } = await api.getJobs()
        if (cancelled) return
        const stillRunning = jobs.some((j) => j.status === "running")
        if (!stillRunning) {
          await refresh()
          if (!cancelled) notify("Engine job finished — workspace rescanned.")
        } else {
          setState((prev) => (prev ? { ...prev, jobs } : prev))
        }
      } catch {
        // Ignore transient poll error
      } finally {
        inFlight = false
      }
    }, 900)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [hasRunningJobs, refresh, setState, notify])

  // Poll Remotion Studio status while starting
  const remotionStudioStatus = state?.remotionStudio?.status
  useEffect(() => {
    if (remotionStudioStatus !== "starting") return
    let cancelled = false
    let inFlight = false
    const timer = window.setInterval(async () => {
      if (inFlight || cancelled) return
      inFlight = true
      try {
        const { remotionStudio } = await api.getRemotionStudio()
        if (cancelled) return
        setState((prev) => (prev ? { ...prev, remotionStudio } : prev))
        if (remotionStudio.status === "running") {
          notify(`Remotion Studio ready at ${remotionStudio.url}`)
        }
      } catch {
        // Ignore transient poll error
      } finally {
        inFlight = false
      }
    }, 1000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [remotionStudioStatus, setState, notify])

  // Catch Local TTS startup auto-start completion shortly after initial mount
  const hasLoadedState = state !== null
  const autoStartLocalTtsCheckedRef = useRef(false)
  const autoStartLocalTtsEnabled = Boolean(state?.settings?.localTts?.autoStartWithStudio)
  const localTtsStatus = state?.localTts?.status

  useEffect(() => {
    if (!hasLoadedState || autoStartLocalTtsCheckedRef.current) return
    autoStartLocalTtsCheckedRef.current = true
    if (!autoStartLocalTtsEnabled || localTtsStatus !== "stopped") return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      try {
        const { localTts } = await api.getLocalTts()
        if (cancelled) return
        setState((prev) => (prev ? { ...prev, localTts } : prev))
      } catch {
        // Ignore transient startup check errors
      }
    }, 1200)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [hasLoadedState, autoStartLocalTtsEnabled, localTtsStatus, setState])

  // Poll Local TTS while starting
  useEffect(() => {
    if (localTtsStatus !== "starting") return
    let cancelled = false
    let inFlight = false
    const timer = window.setInterval(async () => {
      if (inFlight || cancelled) return
      inFlight = true
      try {
        const { localTts } = await api.getLocalTts()
        if (cancelled) return
        setState((prev) => (prev ? { ...prev, localTts } : prev))
        if (localTts.status === "running") {
          notify(`Local TTS ready at ${localTts.url}`)
        } else if (localTts.status === "error") {
          notify(localTts.error || "Failed to start Local TTS", true)
        }
      } catch {
        // Ignore transient polling failures
      } finally {
        inFlight = false
      }
    }, 1500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [localTtsStatus, setState, notify])
}
