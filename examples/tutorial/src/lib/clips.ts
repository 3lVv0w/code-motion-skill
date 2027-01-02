// Pure, deterministic helpers for layering pre-rendered video clips (e.g. mapcast, Blender, or UE MP4/WebM)
// behind or in front of the Canvas 2D HUD/annotation layer in VideoCanvas.tsx.

export type ClipLayer = "background" | "foreground"
export type ClipBlendMode = "normal" | "screen" | "multiply" | "lighten" | "overlay"

export interface VideoClip {
  /** Path relative to public/ (e.g. "maps/my-video/globe-intro.mp4" or "3d/my-video/hero.mp4") */
  src: string
  /** Start time in the composition timeline (seconds) */
  from: number
  /** Visible duration in the composition timeline (seconds) */
  duration: number
  /** Optional trim offset into the source clip (seconds, default 0) */
  startFrom?: number
  /** Base opacity (0..1, default 1) */
  opacity?: number
  /** CSS object-fit mode (default "cover") */
  fit?: "cover" | "contain" | "fill"
  /** Playback volume (0..1, default 0 / muted) */
  volume?: number
  /** Optional fade-in duration at the start of the clip (seconds, default 0) */
  fadeIn?: number
  /** Optional fade-out duration at the end of the clip (seconds, default 0) */
  fadeOut?: number
  /** Stacking layer relative to the Canvas 2D layer (default "background") */
  layer?: ClipLayer
  /** CSS mix-blend-mode for VFX / additive passes (default "normal") */
  blendMode?: ClipBlendMode
}

export interface PartitionedClips {
  background: VideoClip[]
  foreground: VideoClip[]
}

export interface ResolvedClipFrames {
  fromFrame: number
  durationInFrames: number
  startFromFrame: number
}

function clamp(v: number, lo = 0, hi = 1): number {
  return Math.max(lo, Math.min(hi, v))
}

export function partitionClipsByLayer(clips: VideoClip[]): PartitionedClips {
  const background: VideoClip[] = []
  const foreground: VideoClip[] = []
  for (const clip of clips) {
    if (clip.layer === "foreground") {
      foreground.push(clip)
    } else {
      background.push(clip)
    }
  }
  return { background, foreground }
}

export function computeClipFrames(clip: VideoClip, fps: number): ResolvedClipFrames {
  const safeFps = Math.max(1, fps)
  const fromFrame = Math.max(0, Math.round(clip.from * safeFps))
  const durationInFrames = Math.max(1, Math.round(clip.duration * safeFps))
  const startFromFrame = Math.max(0, Math.round((clip.startFrom ?? 0) * safeFps))
  return { fromFrame, durationInFrames, startFromFrame }
}

export function resolveClipOpacity(clip: VideoClip, t: number): number {
  const base = clamp(clip.opacity ?? 1, 0, 1)
  if (base <= 0 || clip.duration <= 0) return 0
  const localT = t - clip.from
  if (localT < 0 || localT > clip.duration) return 0
  const fadeIn = clip.fadeIn && clip.fadeIn > 0 ? clamp(localT / clip.fadeIn, 0, 1) : 1
  const fadeOut = clip.fadeOut && clip.fadeOut > 0 ? clamp((clip.duration - localT) / clip.fadeOut, 0, 1) : 1
  return base * Math.min(fadeIn, fadeOut)
}
