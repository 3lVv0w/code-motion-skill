// Shared beat timing table for the Suez Canal Editorial Documentary Map demo video.
// Read by visuals.js and score.js so camera keyframes, overlays, narration, and SFX stay locked.
;(function () {
  'use strict'

  const beats = [
    { id: 'cover', len: 3.5, label: 'INTRO' },
    { id: 'detour', len: 5.3, label: 'PRE-1869' },
    { id: 'shortcut', len: 5.4, label: '1869' },
    { id: 'chokepoint', len: 5.0, label: '193 KM' },
    { id: 'ripple', len: 4.4, label: 'TRADE' },
    { id: 'outro', len: 3.4, label: 'TODAY' },
  ]

  const r6 = (x) => Math.round(x * 1e6) / 1e6
  const layout = () => {
    let cur = 0
    for (const b of beats) {
      b.start = r6(cur)
      b.end = cur = r6(cur + b.len)
    }
    return cur
  }

  const B = Object.fromEntries(beats.map((b) => [b.id, b]))
  const timing = { beats, B, duration: layout() }
  timing.shift = (id, dt) => {
    B[id].len = r6(B[id].len + dt)
    timing.duration = layout()
  }

  window.TIMING = window.TIMING || {}
  window.TIMING['suez-story'] = timing
})()
