// Shared beat timing table for "Voyager 1: The Last Photo Home" (voyager-pale-blue-dot).
// Read by visuals.js, score.js, scenes-vertical.json, and scenes.json so Blender 3D clips,
// Canvas 2D editorial HUD, narration, and Web Audio SFX remain frame-locked.
;(function () {
  'use strict'

  const beats = [
    { id: 'hook', len: 3.5, label: 'FEB 14 1990' },
    { id: 'saturn', len: 4.0, label: 'PAST SATURN' },
    { id: 'turnback', len: 4.0, label: 'CAMERAS BACK' },
    { id: 'dot', len: 4.0, label: 'PALE BLUE DOT' },
    { id: 'heliopause', len: 4.0, label: 'INTERSTELLAR' },
    { id: 'golden', len: 3.5, label: 'GOLDEN RECORD' },
  ]

  const timing = window.BEATS.table(beats)

  window.TIMING = window.TIMING || {}
  window.TIMING['voyager-pale-blue-dot'] = timing
})()
