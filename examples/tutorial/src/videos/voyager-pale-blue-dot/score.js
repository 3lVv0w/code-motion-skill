// Web Audio score for "Voyager 1: The Last Photo Home" (voyager-pale-blue-dot).
// Synced to window.TIMING['voyager-pale-blue-dot'] with voiceover-safe ducking.
;(function () {
  'use strict'

  const score = (k0) => {
    const sn = (t) => (Math.round(t * 48000) + 0.25) / 48000
    const k = {
      ...k0,
      play: (n, t, o) => k0.play(n, sn(t), o),
      tone: (t, o) => k0.tone(sn(t), o),
      noise: (t, o) => k0.noise(sn(t), o),
    }
    const { B, duration: D } = window.TIMING['voyager-pale-blue-dot']

    // Subtle cinematic bed that ducks under narration & avoids >=1s silence gaps
    k.music('cinematic', 0, D, { underVoice: true, voGain: 0.22 })

    if (k.sfx) {
      k.sfx.subDrop(B.hook.start + 0.04, { dur: 0.45, gain: 0.26 })
      k.sfx.whoosh(B.saturn.start, { dur: 0.45, dir: 'up', gain: 0.18 })
      k.sfx.click(B.turnback.start + 0.35, { f: 1100, gain: 0.16, pan: -0.15 })
      k.sfx.click(B.turnback.start + 1.05, { f: 1320, gain: 0.16, pan: 0.15 })
      k.sfx.riser(B.turnback.start + 1.6, { dur: 1.8, gain: 0.14, f0: 220, f1: 580 })
      k.sfx.whoosh(B.heliopause.start, { dur: 0.5, dir: 'up', gain: 0.18 })
    }

    // Beat 1: Deep-space radio pulse
    k.play('whoosh', B.hook.start + 0.08, { dur: 0.5, gain: 0.28, minor: true })
    k.play('ding', B.hook.start + 0.55, { gain: 0.22, pan: 0.15, minor: true })

    // Beat 2: Saturn flyby swell
    k.play('pop', B.saturn.start + 0.45, { f: 340, gain: 0.24, pan: -0.15, minor: true })

    // Beat 4: Quiet reverent Pale Blue Dot chime
    k.play('ding', B.dot.start + 0.25, { gain: 0.36, pan: 0.05 })

    // Beat 5: 23-watt telemetry pings
    k.play('tick', B.heliopause.start + 0.5, { f: 2100, gain: 0.22, minor: true })
    k.play('tick', B.heliopause.start + 1.4, { f: 2100, gain: 0.2, minor: true })
    k.play('tick', B.heliopause.start + 2.3, { f: 2100, gain: 0.18, minor: true })

    // Beat 6: Warm Golden Record closing chime
    k.play('ding', B.golden.start + 0.35, { gain: 0.34 })
  }

  for (const id of [
    'voyager-pale-blue-dot',
    'voyager-pale-blue-dot-vertical',
    'voyager-pale-blue-dot-square',
  ]) {
    if (window.VIDEOS[id]) {
      window.VIDEOS[id].score = score
    }
  }
})()
