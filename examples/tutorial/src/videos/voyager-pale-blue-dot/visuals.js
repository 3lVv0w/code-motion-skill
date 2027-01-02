// "Voyager 1: The Last Photo Home" (voyager-pale-blue-dot) — Story-driven Hybrid 3D documentary.
// Pairs Blender 5.3.1 procedural 3D clips (background spacecraft/planetary shots + foreground
// transparent VP9 alpha sunbeam) with deterministic Canvas 2D editorial typography and HUD.
//
// Facts (NASA / JPL Voyager Mission):
//   Launched Sep 5, 1977 · Pale Blue Dot taken Feb 14, 1990 (~6B km / ~3.7B mi, ~0.12 px Earth)
//   Heliopause crossing Aug 2012 · ~23-watt transmitter · 15+ billion miles / 22+ hr light time
;(function () {
  'use strict'

  const { B, duration } = window.TIMING['voyager-pale-blue-dot']

  function beatVis(t, beat, fadeIn = 0.35, fadeOut = 0.25) {
    const fi = beat.start === 0 && t < 0.05 ? 1 : H.clamp((t - beat.start) / fadeIn, 0, 1)
    const fo = fadeOut <= 0 ? 1 : H.clamp((beat.end - t) / fadeOut, 0, 1)
    return Math.min(fi, fo)
  }

  function drawEditorialHeader(ctx, x, y, maxW, kicker, line1, line2, accent, vis, scale = 1, withScrim = false) {
    if (vis <= 0.01) return
    const ease = H.ease.out(vis)
    if (withScrim) {
      ctx.save()
      ctx.globalAlpha = ease
      const scrimH = Math.round(440 * scale)
      const grad = ctx.createLinearGradient(0, 0, 0, scrimH)
      grad.addColorStop(0, 'rgba(3, 5, 11, 0.72)')
      grad.addColorStop(0.62, 'rgba(3, 5, 11, 0.42)')
      grad.addColorStop(1, 'rgba(3, 5, 11, 0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, ctx.canvas.width, scrimH)
      ctx.restore()
    }
    ctx.save()
    ctx.globalAlpha = ease
    ctx.translate(0, (1 - ease) * 12 * scale)
    ctx.shadowColor = 'rgba(2, 4, 10, 0.85)'
    ctx.shadowBlur = Math.round(14 * scale)
    ctx.shadowOffsetY = Math.round(2 * scale)

    const kSize = Math.round(21 * scale)
    const tSize = Math.round(64 * scale)
    const lh = Math.round(68 * scale)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = `600 ${kSize}px "IBM Plex Mono", monospace`
    ctx.fillStyle = accent
    ctx.fillText(kicker, x, y, maxW)

    ctx.font = `800 ${tSize}px "Inter", sans-serif`
    ctx.fillStyle = '#ffffff'
    ctx.fillText(line1, x, y + Math.round(32 * scale), maxW)
    ctx.fillStyle = accent
    ctx.fillText(line2, x, y + Math.round(32 * scale) + lh, maxW)
    ctx.restore()
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2)
    ctx.beginPath()
    ctx.moveTo(x + rad, y)
    ctx.lineTo(x + w - rad, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
    ctx.lineTo(x + w, y + h - rad)
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
    ctx.lineTo(x + rad, y + h)
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
    ctx.lineTo(x, y + rad)
    ctx.quadraticCurveTo(x, y, x + rad, y)
    ctx.closePath()
  }

  function drawTelemetryBox(ctx, x, y, w, kicker, value, accent, vis, scale = 1) {
    if (vis <= 0.01) return
    const ease = H.ease.out(vis)
    const padX = Math.round(24 * scale)
    const padY = Math.round(18 * scale)
    const h = Math.round(92 * scale)

    ctx.save()
    ctx.globalAlpha = ease
    ctx.translate(0, (1 - ease) * 14 * scale)

    ctx.fillStyle = 'rgba(7, 11, 20, 0.84)'
    roundRectPath(ctx, x, y, w, h, Math.round(14 * scale))
    ctx.fill()
    ctx.strokeStyle = accent
    ctx.lineWidth = Math.max(1.5, 2 * scale)
    ctx.stroke()

    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = `600 ${Math.round(18 * scale)}px "IBM Plex Mono", monospace`
    ctx.fillStyle = accent
    ctx.fillText(kicker, x + padX, y + padY, w - padX * 2)

    ctx.font = `700 ${Math.round(26 * scale)}px "Inter", sans-serif`
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(value, x + padX, y + padY + Math.round(28 * scale), w - padX * 2)
    ctx.restore()
  }

  function drawDeepStarfield(ctx, W, Hh, t, seed) {
    ctx.fillStyle = '#03050b'
    ctx.fillRect(0, 0, W, Hh)
    const rand = H.rng(seed)
    for (let i = 0; i < 85; i++) {
      const sx = rand() * W
      const sy = rand() * Hh
      const r = 0.7 + rand() * 1.6
      const phase = rand() * Math.PI * 2
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6 + phase))
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(3)})`
      ctx.beginPath()
      ctx.arc(sx, sy, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  const FALLBACK_POSTER_SRC = '3d/voyager-pale-blue-dot-vertical/voyager-poster.png'

  function makeDraw(posterSrc) {
    return function draw(ctx, W, Hh, t) {
      const vp = window.LAYOUT.viewport(W, Hh)
      const s = vp.scale
      const x = vp.safe.left
      const maxW = vp.safe.w
      const topY = vp.vertical ? vp.safe.top + 8 : vp.safe.top
      const bottomBoxY = vp.vertical ? Hh - vp.captionBottom - Math.round(256 * s) : vp.safe.bottom - Math.round(165 * s)
      const boxW = Math.min(maxW, Math.round(620 * s))

      // When ThumbnailCanvas blurs video.draw() without <OffthreadVideo>, paint the real Blender poster still
      const inThumbBlur = typeof ctx.filter === 'string' && ctx.filter.includes('blur(')
      if (inThumbBlur) {
        ctx.fillStyle = '#03050b'
        ctx.fillRect(0, 0, W, Hh)
        const imgs = typeof window !== 'undefined' ? window.LOADED_IMAGES : null
        const poster = imgs ? (imgs[posterSrc] || imgs[FALLBACK_POSTER_SRC]) : null
        if (poster && poster.naturalWidth > 0) {
          const coverScale = Math.max(W / poster.naturalWidth, Hh / poster.naturalHeight)
          const dw = poster.naturalWidth * coverScale
          const dh = poster.naturalHeight * coverScale
          ctx.drawImage(poster, (W - dw) / 2, (Hh - dh) / 2, dw, dh)
        }
      }

      // Beat 1 (0 - 3.5s): Voyager 1 high-gain dish sweep
      if (t >= B.hook.start && t < B.hook.end) {
        const vis = beatVis(t, B.hook, 0.3, 0.25)
        drawEditorialHeader(ctx, x, topY, maxW, 'FEBRUARY 14, 1990', 'THE LAST', 'PHOTO HOME', '#fbbf24', vis, s)

        // Subtle optical viewfinder reticle
        const rCx = vp.safe.cx
        const rCy = Hh * 0.53
        const rRad = Math.round((vp.vertical ? 195 : 130) * s)
        ctx.save()
        ctx.globalAlpha = vis * 0.45
        ctx.strokeStyle = '#fbbf24'
        ctx.lineWidth = 2 * s
        ctx.setLineDash([10 * s, 10 * s])
        ctx.beginPath()
        ctx.arc(rCx, rCy, rRad, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()

        drawTelemetryBox(ctx, x, bottomBoxY, boxW, 'VOYAGER 1 · DEEP SPACE', '3.7M HIGH-GAIN DISH', '#fbbf24', vis, s)
      }

      // Beat 2 (3.5 - 7.5s): Saturn slingshot flyby
      if (t >= B.saturn.start && t < B.saturn.end) {
        const vis = beatVis(t, B.saturn, 0.3, 0.25)
        drawEditorialHeader(ctx, x, topY, maxW, 'LAUNCHED SEP 5, 1977', 'PAST JUPITER', '& SATURN', '#fcd34d', vis, s, true)
        drawTelemetryBox(ctx, x, bottomBoxY, boxW, 'SLINGSHOT VELOCITY', '~38,000 MPH OUTWARD', '#f59e0b', vis, s)
      }

      // Beat 3 (7.5 - 11.5s): Turn the cameras back toward the distant Sun
      if (t >= B.turnback.start && t < B.turnback.end) {
        const vis = beatVis(t, B.turnback, 0.3, 0.25)
        drawEditorialHeader(ctx, x, topY, maxW, '6 BILLION KM FROM EARTH', 'TURN THE', 'CAMERAS BACK', '#fde68a', vis, s)
        drawTelemetryBox(ctx, x, bottomBoxY, boxW, 'SCAN PLATFORM SLEW', '40.5 AU · FACING THE SUN', '#fbbf24', vis, s)
      }

      // Beat 4 (11.5 - 15.5s): Canvas starfield behind foreground transparent alpha WebM sunbeam + Earth mote
      if (t >= B.dot.start && t < B.dot.end) {
        const vis = beatVis(t, B.dot, 0.25, 0.25)
        drawDeepStarfield(ctx, W, Hh, t, 1990)
        drawEditorialHeader(ctx, x, topY, maxW, '3.7 BILLION MILES OUT', 'A MOTE IN', 'A SUNBEAM', '#93c5fd', vis, s)

        // Delicate editorial callout ring pointing toward the 3D Earth mote inside the foreground beam
        const dotX = W * 0.5
        const dotY = Hh * 0.5
        const ringProg = H.ease.out(H.clamp((t - (B.dot.start + 0.45)) / 0.55, 0, 1)) * vis
        if (ringProg > 0.01) {
          ctx.save()
          ctx.globalAlpha = ringProg
          ctx.strokeStyle = '#fbbf24'
          ctx.lineWidth = 2.4 * s
          ctx.beginPath()
          ctx.arc(dotX, dotY, Math.round(52 * s), 0, Math.PI * 2)
          ctx.stroke()

          const elbowX = dotX - Math.round(135 * s)
          const elbowY = dotY - Math.round(85 * s)
          ctx.beginPath()
          ctx.moveTo(dotX - Math.round(38 * s), dotY - Math.round(34 * s))
          ctx.lineTo(elbowX, elbowY)
          ctx.stroke()

          ctx.textAlign = 'right'
          ctx.textBaseline = 'bottom'
          ctx.font = `700 ${Math.round(22 * s)}px "IBM Plex Mono", monospace`
          ctx.fillStyle = '#fde68a'
          ctx.fillText('EARTH · 0.12 PX', elbowX - Math.round(10 * s), elbowY - Math.round(6 * s))
          ctx.restore()
        }
      }

      // Beat 5 (15.5 - 19.5s): Heliopause crossing into interstellar space
      if (t >= B.heliopause.start && t < B.heliopause.end) {
        const vis = beatVis(t, B.heliopause, 0.3, 0.25)
        drawEditorialHeader(ctx, x, topY, maxW, 'AUGUST 2012', 'INTERSTELLAR', 'SPACE', '#38bdf8', vis, s)
        drawTelemetryBox(ctx, x, bottomBoxY, boxW, '23-WATT TRANSMITTER', '22+ HOURS LIGHT TIME', '#38bdf8', vis, s)
      }

      // Beat 6 (19.5 - 23.0s): Golden Record closing macro orbit (offset down clear of top-center CTA)
      if (t >= B.golden.start && t <= B.golden.end + 0.05) {
        const vis = beatVis(t, B.golden, 0.3, 0)
        const ctaSafeTopY = vp.vertical ? vp.safe.top + Math.round(42 * s) : topY
        drawEditorialHeader(ctx, x, ctaSafeTopY, maxW, 'THE GOLDEN RECORD', '15+ BILLION', 'MILES OUT', '#fbbf24', vis, s)
      }
    }
  }

  function buildClips(assetFolder) {
    return [
      { src: `3d/${assetFolder}/voyager-hook.mp4`, from: B.hook.start, duration: B.hook.len, fadeOut: 0.25 },
      { src: `3d/${assetFolder}/saturn-flyby.mp4`, from: B.saturn.start, duration: B.saturn.len, fadeIn: 0.25, fadeOut: 0.25 },
      { src: `3d/${assetFolder}/voyager-turnback.mp4`, from: B.turnback.start, duration: B.turnback.len, fadeIn: 0.25, fadeOut: 0.25 },
      {
        src: `3d/${assetFolder}/pale-blue-dot-beam.webm`,
        from: B.dot.start,
        duration: B.dot.len,
        layer: 'foreground',
        blendMode: 'screen',
        fadeIn: 0.2,
        fadeOut: 0.25,
      },
      { src: `3d/${assetFolder}/heliopause-cross.mp4`, from: B.heliopause.start, duration: B.heliopause.len, fadeIn: 0.25, fadeOut: 0.25 },
      { src: `3d/${assetFolder}/golden-record.mp4`, from: B.golden.start, duration: B.golden.len, fadeIn: 0.25 },
    ]
  }

  const baseConfig = {
    duration,
    fps: 60,
    lang: 'en',
    voice: 'voyager-pale-blue-dot-voice.mp3',
    captionTheme: 'gold-editorial',
    brand: { aiPlatform: 'none' },
    progressBar: { enabled: true, position: 'top', color: '#f59e0b' },
  }

  window.VIDEOS = window.VIDEOS || {}
  window.VIDEOS['voyager-pale-blue-dot'] = {
    ...baseConfig,
    draw: makeDraw('3d/voyager-pale-blue-dot/voyager-poster.png'),
    width: 1280,
    height: 720,
    images: ['3d/voyager-pale-blue-dot/voyager-poster.png'],
    clips: buildClips('voyager-pale-blue-dot'),
  }
  window.VIDEOS['voyager-pale-blue-dot-vertical'] = {
    ...baseConfig,
    draw: makeDraw('3d/voyager-pale-blue-dot-vertical/voyager-poster.png'),
    width: 1080,
    height: 1920,
    images: ['3d/voyager-pale-blue-dot-vertical/voyager-poster.png'],
    clips: buildClips('voyager-pale-blue-dot-vertical'),
  }
  window.VIDEOS['voyager-pale-blue-dot-square'] = {
    ...baseConfig,
    draw: makeDraw('3d/voyager-pale-blue-dot-square/voyager-poster.png'),
    width: 1080,
    height: 1080,
    images: ['3d/voyager-pale-blue-dot-square/voyager-poster.png'],
    clips: buildClips('voyager-pale-blue-dot-square'),
  }
})()
