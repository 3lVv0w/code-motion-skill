// Shared beat timing table for "Asia's $28.8T Engine" (mapcast + code-motion demo).
// Read by visuals.js and score.js so mapcast clips, Canvas HUD, narration, and SFX stay locked.
;(function () {
  'use strict'

  const beats = [
    { id: 'globe', len: 7.0, label: 'GLOBE DIVE' },
    { id: 'tour', len: 7.0, label: 'FLAG FLIGHT' },
    { id: 'paper', len: 5.0, label: 'INDIA $3.8T' },
    { id: 'data', len: 5.0, label: '2024 GDP MAP' },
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
  window.TIMING['asia-gdp-map'] = timing
})()
