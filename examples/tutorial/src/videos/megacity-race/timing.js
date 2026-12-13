// Shared beat timing table for "The World's Biggest City Is About to Change" (megacity-race).
// Read by visuals.js and score.js so bar-race rank swaps, count-ups and sounds land on the same frames.
;(function () {
  'use strict'

  const beats = [
    { id: 'hook', len: 4.0, label: 'TOKYO TODAY' },
    { id: 'race', len: 12.5, label: '2018 → 2030' },
    { id: 'cross', len: 5.0, label: 'DELHI PASSES TOKYO' },
    { id: 'board', len: 6.0, label: '2030 RANKING' },
    { id: 'outro', len: 4.5, label: 'FASTEST GROWTH' },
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
  const timing = {
    beats,
    B,
    duration: layout(),
    // The race runs 2018 → 2030 at one year per second, starting this long into its beat.
    raceLead: 0.3,
    yearsPerSecond: 1,
  }
  timing.shift = (id, dt) => {
    B[id].len = r6(B[id].len + dt)
    timing.duration = layout()
  }
  // Clock time (s) at which the bar race shows a given (fractional) year.
  timing.timeOfYear = (year) => B.race.start + timing.raceLead + (year - 2018) / timing.yearsPerSecond

  window.TIMING = window.TIMING || {}
  window.TIMING['megacity-race'] = timing
})()
