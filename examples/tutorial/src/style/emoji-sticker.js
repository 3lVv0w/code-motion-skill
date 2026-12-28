// Emoji Sticker Pack style engine (Cinema & Social).
// Pure deterministic Canvas 2D helpers (seeded H.rng / H.makeNoise only, purely time-driven).
// Zero OS emoji-font dependency: all 20 emoji faces and reaction stickers are crisp die-cut Canvas 2D vectors.
;(function () {
  'use strict'
  const TAU = Math.PI * 2
  const THAI_RE = /[\u0E00-\u0E7F]/

  const PALETTE = {
    cream: '#fff8ec',
    grid: 'rgba(26, 22, 37, 0.08)',
    darkBg: '#161426',
    darkGrid: 'rgba(255, 255, 255, 0.08)',
    ink: '#1a1625',
    white: '#ffffff',
    yellow: '#ffd23f',
    amber: '#ff9f1c',
    pink: '#ff4d8d',
    coral: '#ff5e5b',
    mint: '#2ee6a6',
    sky: '#38bdf8',
    violet: '#9b6bff',
    lime: '#c8ff2e',
    shadow: 'rgba(26, 22, 37, 0.22)',
  }

  const GLYPHS = [
    // 10 expressive faces
    'happy',
    'laugh',
    'love',
    'cool',
    'shock',
    'wink',
    'mindBlown',
    'cry',
    'angry',
    'thinking',
    // 10 shaped reaction & icon stickers
    'fire',
    'heart',
    'star',
    'bolt',
    'rocket',
    'crown',
    'hundred',
    'sparkles',
    'check',
    'party',
  ]

  const GLYPH_SET = new Set(GLYPHS)

  function stickerFont(text, size, opts = {}) {
    const isThai = THAI_RE.test(String(text || ''))
    const weight = opts.weight ?? (isThai ? 800 : 700)
    if (isThai) return `${weight} ${size}px "Kanit", "IBM Plex Sans Thai", "Inter", sans-serif`
    const family = opts.display ? '"Archivo Black", "Fredoka", "Inter"' : '"Fredoka", "Inter", "Kanit"'
    return `${weight} ${size}px ${family}, sans-serif`
  }

  function resolveGlyph(name) {
    return GLYPH_SET.has(name) ? name : 'happy'
  }

  // ---------- layout ----------

  function layout(W, Hh) {
    const vertical = Hh > W
    const margin = Math.round(Math.min(W, Hh) * (vertical ? 0.06 : 0.055))
    const unit = Math.round(Math.min(W, Hh) * (vertical ? 0.055 : 0.075))
    const headerH = Math.round(Hh * (vertical ? 0.12 : 0.17))
    const footerH = Math.round(Hh * (vertical ? 0.055 : 0.075))
    const stageY = margin + headerH
    const stageH = Math.max(40, Hh - margin * 2 - headerH - footerH)
    return {
      vertical,
      margin,
      unit,
      header: { x: margin, y: margin, w: W - margin * 2, h: headerH },
      stage: { x: margin, y: stageY, w: W - margin * 2, h: stageH },
      footer: { x: margin, y: Hh - margin - footerH, w: W - margin * 2, h: footerH },
    }
  }

  // ---------- backdrop ----------

  function backdrop(ctx, W, Hh, opts = {}) {
    const dark = !!opts.dark
    const bg = opts.bg || (dark ? PALETTE.darkBg : PALETTE.cream)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, Hh)

    // Soft pastel corner studio glows
    const g1 = ctx.createRadialGradient(W * 0.14, Hh * 0.18, 10, W * 0.14, Hh * 0.18, Math.max(W, Hh) * 0.45)
    g1.addColorStop(0, dark ? 'rgba(155, 107, 255, 0.16)' : 'rgba(255, 210, 63, 0.22)')
    g1.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = g1
    ctx.fillRect(0, 0, W, Hh)

    const g2 = ctx.createRadialGradient(W * 0.86, Hh * 0.82, 10, W * 0.86, Hh * 0.82, Math.max(W, Hh) * 0.48)
    g2.addColorStop(0, dark ? 'rgba(255, 77, 141, 0.16)' : 'rgba(56, 189, 248, 0.16)')
    g2.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = g2
    ctx.fillRect(0, 0, W, Hh)

    const pattern = opts.pattern === undefined ? 'dots' : opts.pattern
    if (pattern === 'none' || pattern === false) return

    const step = opts.step || Math.max(22, Math.round(Math.min(W, Hh) * 0.045))
    const patColor = opts.patternColor || (dark ? PALETTE.darkGrid : PALETTE.grid)
    ctx.save()
    if (pattern === 'dots') {
      ctx.fillStyle = patColor
      for (let y = step * 0.5; y < Hh; y += step) {
        for (let x = step * 0.5; x < W; x += step) {
          ctx.beginPath()
          ctx.arc(x, y, 2, 0, TAU)
          ctx.fill()
        }
      }
    } else if (pattern === 'grid') {
      ctx.strokeStyle = patColor
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let x = step; x < W; x += step) {
        ctx.moveTo(x + 0.5, 0)
        ctx.lineTo(x + 0.5, Hh)
      }
      for (let y = step; y < Hh; y += step) {
        ctx.moveTo(0, y + 0.5)
        ctx.lineTo(W, y + 0.5)
      }
      ctx.stroke()
    } else if (pattern === 'stripes') {
      ctx.strokeStyle = patColor
      ctx.lineWidth = Math.max(2, step * 0.28)
      const diag = step * 1.6
      ctx.beginPath()
      for (let x = -Hh; x < W + Hh; x += diag) {
        ctx.moveTo(x, 0)
        ctx.lineTo(x + Hh * 0.55, Hh)
      }
      ctx.stroke()
    }
    ctx.restore()
  }

  // ---------- vector die-cut contours ----------

  function traceHeartPath(ctx, r, ox = 0, oy = 0) {
    const s = r * 0.96
    ctx.beginPath()
    ctx.moveTo(ox, oy + s * 0.88)
    ctx.bezierCurveTo(ox - s * 1.18, oy + s * 0.22, ox - s * 1.08, oy - s * 0.78, ox - s * 0.44, oy - s * 0.84)
    ctx.bezierCurveTo(ox - s * 0.14, oy - s * 0.87, ox, oy - s * 0.58, ox, oy - s * 0.46)
    ctx.bezierCurveTo(ox, oy - s * 0.58, ox + s * 0.14, oy - s * 0.87, ox + s * 0.44, oy - s * 0.84)
    ctx.bezierCurveTo(ox + s * 1.08, oy - s * 0.78, ox + s * 1.18, oy + s * 0.22, ox, oy + s * 0.88)
    ctx.closePath()
  }

  function traceStarPath(ctx, outerR, innerR, points = 5, roundTip = false) {
    ctx.beginPath()
    const total = points * 2
    const pts = []
    for (let i = 0; i < total; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / points
      const rad = i % 2 === 0 ? outerR : innerR
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad])
    }
    if (!roundTip) {
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])))
      ctx.closePath()
      return
    }
    // Smooth rounded die-cut outer hull around star tips
    for (let i = 0; i < total; i++) {
      const prev = pts[(i - 1 + total) % total]
      const curr = pts[i]
      const next = pts[(i + 1) % total]
      const mx1 = (prev[0] + curr[0]) * 0.5
      const my1 = (prev[1] + curr[1]) * 0.5
      const mx2 = (curr[0] + next[0]) * 0.5
      const my2 = (curr[1] + next[1]) * 0.5
      if (i === 0) ctx.moveTo(mx1, my1)
      ctx.quadraticCurveTo(curr[0], curr[1], mx2, my2)
    }
    ctx.closePath()
  }

  function traceScallopPath(ctx, r, lobes = 12, depth = 0.08) {
    ctx.beginPath()
    const steps = lobes * 2
    for (let i = 0; i < steps; i++) {
      const a0 = (i * TAU) / steps
      const a1 = ((i + 1) * TAU) / steps
      const am = (a0 + a1) * 0.5
      const rEdge = r * (1 - depth)
      const rCtrl = i % 2 === 0 ? r * (1 + depth * 1.15) : r * (1 - depth * 0.35)
      if (i === 0) ctx.moveTo(Math.cos(a0) * rEdge, Math.sin(a0) * rEdge)
      ctx.quadraticCurveTo(Math.cos(am) * rCtrl, Math.sin(am) * rCtrl, Math.cos(a1) * rEdge, Math.sin(a1) * rEdge)
    }
    ctx.closePath()
  }

  function traceDieCutContour(ctx, rawName, r, pad = 0) {
    const name = resolveGlyph(rawName)
    const R = r + pad
    if (name === 'heart') {
      traceHeartPath(ctx, R * 1.04, 0, R * 0.04)
      return
    }
    if (name === 'star') {
      traceStarPath(ctx, R * 1.12, R * 0.62, 5, true)
      return
    }
    if (name === 'bolt') {
      ctx.beginPath()
      ctx.moveTo(R * 0.16, -R * 1.04)
      ctx.quadraticCurveTo(R * 0.56, -R * 1.02, R * 0.44, -R * 0.52)
      ctx.lineTo(R * 0.32, -R * 0.18)
      ctx.quadraticCurveTo(R * 0.88, -R * 0.14, R * 0.66, R * 0.24)
      ctx.lineTo(-R * 0.04, R * 1.02)
      ctx.quadraticCurveTo(-R * 0.48, R * 1.04, -R * 0.36, R * 0.55)
      ctx.lineTo(-R * 0.26, R * 0.22)
      ctx.quadraticCurveTo(-R * 0.86, R * 0.14, -R * 0.62, -R * 0.26)
      ctx.closePath()
      return
    }
    if (name === 'fire') {
      ctx.beginPath()
      ctx.moveTo(0, -R * 1.06)
      ctx.bezierCurveTo(R * 0.48, -R * 0.72, R * 0.94, -R * 0.24, R * 0.92, R * 0.26)
      ctx.bezierCurveTo(R * 0.9, R * 0.78, R * 0.46, R * 1.02, 0, R * 1.02)
      ctx.bezierCurveTo(-R * 0.46, R * 1.02, -R * 0.9, R * 0.78, -R * 0.92, R * 0.26)
      ctx.bezierCurveTo(-R * 0.94, -R * 0.28, -R * 0.48, -R * 0.72, 0, -R * 1.06)
      ctx.closePath()
      return
    }
    if (name === 'crown') {
      ctx.beginPath()
      ctx.moveTo(-R * 0.98, -R * 0.42)
      ctx.quadraticCurveTo(-R * 0.96, -R * 0.78, -R * 0.64, -R * 0.64)
      ctx.lineTo(-R * 0.38, -R * 0.46)
      ctx.quadraticCurveTo(0, -R * 1.02, R * 0.38, -R * 0.46)
      ctx.lineTo(R * 0.64, -R * 0.64)
      ctx.quadraticCurveTo(R * 0.96, -R * 0.78, R * 0.98, -R * 0.42)
      ctx.lineTo(R * 0.88, R * 0.56)
      ctx.quadraticCurveTo(R * 0.84, R * 0.82, 0, R * 0.82)
      ctx.quadraticCurveTo(-R * 0.84, R * 0.82, -R * 0.88, R * 0.56)
      ctx.closePath()
      return
    }
    if (name === 'rocket') {
      ctx.save()
      ctx.rotate(-Math.PI / 4)
      ctx.beginPath()
      ctx.moveTo(0, -R * 1.06)
      ctx.bezierCurveTo(R * 0.58, -R * 0.68, R * 0.72, 0, R * 0.78, R * 0.56)
      ctx.quadraticCurveTo(R * 0.42, R * 0.96, 0, R * 1.04)
      ctx.quadraticCurveTo(-R * 0.42, R * 0.96, -R * 0.78, R * 0.56)
      ctx.bezierCurveTo(-R * 0.72, 0, -R * 0.58, -R * 0.68, 0, -R * 1.06)
      ctx.closePath()
      ctx.restore()
      return
    }
    if (name === 'hundred') {
      ctx.beginPath()
      ctx.roundRect(-R * 1.08, -R * 0.82, R * 2.16, R * 1.64, R * 0.46)
      return
    }
    if (name === 'sparkles') {
      traceScallopPath(ctx, R * 1.02, 8, 0.12)
      return
    }
    if (name === 'party') {
      traceScallopPath(ctx, R * 1.02, 10, 0.08)
      return
    }
    if (name === 'mindBlown') {
      ctx.beginPath()
      ctx.moveTo(-R * 0.94, -R * 0.12)
      ctx.bezierCurveTo(-R * 1.06, -R * 0.84, -R * 0.48, -R * 1.18, 0, -R * 1.12)
      ctx.bezierCurveTo(R * 0.48, -R * 1.18, R * 1.06, -R * 0.84, R * 0.94, -R * 0.12)
      ctx.bezierCurveTo(R * 1.02, R * 0.54, R * 0.58, R * 1.0, 0, R * 1.0)
      ctx.bezierCurveTo(-R * 0.58, R * 1.0, -R * 1.02, R * 0.54, -R * 0.94, -R * 0.12)
      ctx.closePath()
      return
    }
    ctx.beginPath()
    ctx.arc(0, 0, R, 0, TAU)
  }

  // ---------- 20 deterministic vector glyphs ----------

  function drawFaceBase(ctx, r, opts = {}) {
    const faceTop = opts.faceTop || '#ffe66d'
    const faceMid = opts.faceColor || PALETTE.yellow
    const faceBot = opts.faceBottom || '#f5a623'
    const g = ctx.createRadialGradient(-r * 0.28, -r * 0.34, r * 0.08, 0, 0, r * 1.02)
    g.addColorStop(0, faceTop)
    g.addColorStop(0.6, faceMid)
    g.addColorStop(1, faceBot)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = PALETTE.ink
    ctx.lineWidth = Math.max(2, r * 0.075)
    ctx.stroke()
  }

  function drawCheeks(ctx, r, color = 'rgba(255, 77, 141, 0.42)') {
    ctx.save()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(-r * 0.48, r * 0.14, r * 0.17, r * 0.1, 0, 0, TAU)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(r * 0.48, r * 0.14, r * 0.17, r * 0.1, 0, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  function drawEyeDot(ctx, ex, ey, rx, ry, lookX = 0, lookY = 0) {
    ctx.fillStyle = PALETTE.ink
    ctx.beginPath()
    ctx.ellipse(ex, ey, rx, ry, 0, 0, TAU)
    ctx.fill()
    ctx.fillStyle = PALETTE.white
    ctx.beginPath()
    ctx.arc(ex - rx * 0.25 + lookX, ey - ry * 0.3 + lookY, Math.max(1.2, rx * 0.36), 0, TAU)
    ctx.fill()
  }

  function drawOpenSmile(ctx, r, cy, w, h, withTeeth = true) {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(-w, cy)
    ctx.lineTo(w, cy)
    ctx.quadraticCurveTo(w * 0.92, cy + h * 1.15, 0, cy + h * 1.15)
    ctx.quadraticCurveTo(-w * 0.92, cy + h * 1.15, -w, cy)
    ctx.closePath()
    ctx.fillStyle = '#471323'
    ctx.fill()

    ctx.save()
    ctx.clip()
    if (withTeeth) {
      ctx.fillStyle = PALETTE.white
      ctx.fillRect(-w, cy, w * 2, h * 0.34)
    }
    // Pink tongue
    ctx.fillStyle = PALETTE.pink
    ctx.beginPath()
    ctx.ellipse(0, cy + h * 0.96, w * 0.56, h * 0.45, 0, 0, TAU)
    ctx.fill()
    ctx.restore()

    ctx.strokeStyle = PALETTE.ink
    ctx.lineWidth = Math.max(1.8, r * 0.06)
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-w, cy)
    ctx.lineTo(w, cy)
    ctx.quadraticCurveTo(w * 0.92, cy + h * 1.15, 0, cy + h * 1.15)
    ctx.quadraticCurveTo(-w * 0.92, cy + h * 1.15, -w, cy)
    ctx.closePath()
    ctx.stroke()
    ctx.restore()
  }

  function drawTearDrop(ctx, cx, cy, s, rot = 0) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.moveTo(0, -s)
    ctx.bezierCurveTo(s * 0.72, -s * 0.12, s * 0.78, s * 0.55, 0, s * 0.85)
    ctx.bezierCurveTo(-s * 0.78, s * 0.55, -s * 0.72, -s * 0.12, 0, -s)
    ctx.closePath()
    ctx.fillStyle = PALETTE.sky
    ctx.fill()
    ctx.strokeStyle = PALETTE.ink
    ctx.lineWidth = Math.max(1.4, s * 0.14)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.beginPath()
    ctx.arc(-s * 0.18, s * 0.16, s * 0.18, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  function drawGlyph(ctx, rawName, r, opts = {}) {
    const name = resolveGlyph(rawName)
    const lw = Math.max(1.8, r * 0.07)
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    if (name === 'happy') {
      drawFaceBase(ctx, r, opts)
      drawCheeks(ctx, r)
      drawEyeDot(ctx, -r * 0.31, -r * 0.18, r * 0.1, r * 0.15)
      drawEyeDot(ctx, r * 0.31, -r * 0.18, r * 0.1, r * 0.15)
      drawOpenSmile(ctx, r, r * 0.12, r * 0.48, r * 0.42, true)
    } else if (name === 'laugh') {
      ctx.rotate(-0.08)
      drawFaceBase(ctx, r, opts)
      // Happy squint ^ ^ eyes
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(2, r * 0.085)
      for (const sx of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(sx * r * 0.16, -r * 0.18)
        ctx.quadraticCurveTo(sx * r * 0.32, -r * 0.36, sx * r * 0.48, -r * 0.16)
        ctx.stroke()
      }
      drawOpenSmile(ctx, r, r * 0.06, r * 0.54, r * 0.48, true)
      drawTearDrop(ctx, -r * 0.72, r * 0.12, r * 0.25, 0.55)
      drawTearDrop(ctx, r * 0.72, r * 0.12, r * 0.25, -0.55)
    } else if (name === 'love') {
      drawFaceBase(ctx, r, opts)
      drawCheeks(ctx, r, 'rgba(255, 77, 141, 0.55)')
      for (const sx of [-1, 1]) {
        ctx.save()
        ctx.translate(sx * r * 0.34, -r * 0.2)
        ctx.rotate(sx * 0.12)
        traceHeartPath(ctx, r * 0.24, 0, 0)
        ctx.fillStyle = PALETTE.pink
        ctx.fill()
        ctx.strokeStyle = PALETTE.ink
        ctx.lineWidth = Math.max(1.5, r * 0.05)
        ctx.stroke()
        ctx.fillStyle = 'rgba(255,255,255,0.75)'
        ctx.beginPath()
        ctx.arc(-r * 0.08, -r * 0.07, r * 0.045, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
      drawOpenSmile(ctx, r, r * 0.2, r * 0.42, r * 0.34, false)
    } else if (name === 'cool') {
      drawFaceBase(ctx, r, opts)
      // Glossy dark shades
      ctx.fillStyle = PALETTE.ink
      ctx.beginPath()
      ctx.roundRect(-r * 0.74, -r * 0.35, r * 0.64, r * 0.38, r * 0.11)
      ctx.roundRect(r * 0.1, -r * 0.35, r * 0.64, r * 0.38, r * 0.11)
      ctx.fill()
      ctx.fillRect(-r * 0.16, -r * 0.28, r * 0.32, r * 0.09)
      ctx.fillRect(-r * 0.92, -r * 0.28, r * 0.2, r * 0.08)
      ctx.fillRect(r * 0.72, -r * 0.28, r * 0.2, r * 0.08)
      // Lens diagonal shines
      ctx.strokeStyle = PALETTE.sky
      ctx.lineWidth = Math.max(1.5, r * 0.055)
      for (const lx of [-r * 0.56, r * 0.28]) {
        ctx.beginPath()
        ctx.moveTo(lx, -r * 0.05)
        ctx.lineTo(lx + r * 0.18, -r * 0.27)
        ctx.stroke()
      }
      // Confident smirk
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(2, r * 0.075)
      ctx.beginPath()
      ctx.moveTo(-r * 0.28, r * 0.32)
      ctx.quadraticCurveTo(r * 0.12, r * 0.46, r * 0.4, r * 0.2)
      ctx.stroke()
    } else if (name === 'shock') {
      drawFaceBase(ctx, r, opts)
      // Raised brows
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(1.8, r * 0.065)
      for (const sx of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(sx * r * 0.18, -r * 0.48)
        ctx.quadraticCurveTo(sx * r * 0.35, -r * 0.62, sx * r * 0.52, -r * 0.46)
        ctx.stroke()
      }
      // Wide white-sclera eyes
      for (const sx of [-1, 1]) {
        ctx.fillStyle = PALETTE.white
        ctx.beginPath()
        ctx.ellipse(sx * r * 0.33, -r * 0.18, r * 0.18, r * 0.22, 0, 0, TAU)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = PALETTE.ink
        ctx.beginPath()
        ctx.arc(sx * r * 0.33, -r * 0.16, r * 0.08, 0, TAU)
        ctx.fill()
      }
      // Tall O mouth
      ctx.fillStyle = '#471323'
      ctx.beginPath()
      ctx.ellipse(0, r * 0.38, r * 0.22, r * 0.28, 0, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.stroke()
      ctx.fillStyle = PALETTE.coral
      ctx.beginPath()
      ctx.ellipse(0, r * 0.52, r * 0.12, r * 0.08, 0, 0, TAU)
      ctx.fill()
    } else if (name === 'wink') {
      drawFaceBase(ctx, r, opts)
      drawCheeks(ctx, r)
      drawEyeDot(ctx, -r * 0.32, -r * 0.18, r * 0.11, r * 0.16)
      // Wink chevron >
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(2, r * 0.08)
      ctx.beginPath()
      ctx.moveTo(r * 0.46, -r * 0.28)
      ctx.lineTo(r * 0.2, -r * 0.16)
      ctx.lineTo(r * 0.46, -r * 0.04)
      ctx.stroke()
      // Smile + cheeky tongue
      ctx.beginPath()
      ctx.arc(0, r * 0.12, r * 0.44, 0.15, Math.PI - 0.15)
      ctx.stroke()
      ctx.fillStyle = PALETTE.pink
      ctx.beginPath()
      ctx.ellipse(r * 0.18, r * 0.5, r * 0.18, r * 0.22, -0.2, 0, TAU)
      ctx.fill()
      ctx.lineWidth = Math.max(1.6, r * 0.055)
      ctx.stroke()
    } else if (name === 'mindBlown') {
      // Face lower sphere + exploding brain cloud puff on top
      ctx.save()
      ctx.translate(0, r * 0.12)
      const faceR = r * 0.86
      drawFaceBase(ctx, faceR, opts)
      for (const sx of [-1, 1]) {
        ctx.fillStyle = PALETTE.white
        ctx.beginPath()
        ctx.arc(sx * faceR * 0.34, -faceR * 0.12, faceR * 0.16, 0, TAU)
        ctx.fill()
        ctx.strokeStyle = PALETTE.ink
        ctx.lineWidth = Math.max(1.5, r * 0.05)
        ctx.stroke()
        ctx.fillStyle = PALETTE.ink
        ctx.beginPath()
        ctx.arc(sx * faceR * 0.34, -faceR * 0.12, faceR * 0.075, 0, TAU)
        ctx.fill()
      }
      ctx.fillStyle = '#471323'
      ctx.beginPath()
      ctx.ellipse(0, faceR * 0.38, faceR * 0.18, faceR * 0.24, 0, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.stroke()
      ctx.restore()

      // Cloud burst cap
      const puffs = [
        [-r * 0.48, -r * 0.54, r * 0.3],
        [r * 0.48, -r * 0.54, r * 0.3],
        [-r * 0.24, -r * 0.76, r * 0.34],
        [r * 0.24, -r * 0.76, r * 0.34],
        [0, -r * 0.82, r * 0.36],
      ]
      ctx.fillStyle = PALETTE.coral
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(1.8, r * 0.06)
      for (const [px, py, pr] of puffs) {
        ctx.beginPath()
        ctx.arc(px, py, pr, 0, TAU)
        ctx.fill()
        ctx.stroke()
      }
      ctx.fillStyle = PALETTE.amber
      ctx.beginPath()
      ctx.ellipse(0, -r * 0.66, r * 0.58, r * 0.28, 0, 0, TAU)
      ctx.fill()
      ctx.fillStyle = PALETTE.yellow
      ctx.beginPath()
      ctx.ellipse(0, -r * 0.64, r * 0.32, r * 0.16, 0, 0, TAU)
      ctx.fill()
    } else if (name === 'cry') {
      drawFaceBase(ctx, r, opts)
      // Waterfall tear streams
      ctx.fillStyle = PALETTE.sky
      ctx.fillRect(-r * 0.45, -r * 0.1, r * 0.24, r * 0.82)
      ctx.fillRect(r * 0.21, -r * 0.1, r * 0.24, r * 0.82)
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(1.8, r * 0.065)
      // Sad brows + shut eyes
      for (const sx of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(sx * r * 0.16, -r * 0.44)
        ctx.lineTo(sx * r * 0.52, -r * 0.32)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(sx * r * 0.16, -r * 0.12)
        ctx.quadraticCurveTo(sx * r * 0.33, -r * 0.02, sx * r * 0.5, -r * 0.12)
        ctx.stroke()
      }
      // Trembling frown
      ctx.beginPath()
      ctx.moveTo(-r * 0.32, r * 0.48)
      ctx.quadraticCurveTo(0, r * 0.22, r * 0.32, r * 0.48)
      ctx.stroke()
    } else if (name === 'angry') {
      drawFaceBase(ctx, r, { faceTop: '#ff9a76', faceColor: '#ff5e5b', faceBottom: '#d92638' })
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(2.2, r * 0.085)
      // Fierce V brows
      for (const sx of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(sx * r * 0.56, -r * 0.36)
        ctx.lineTo(sx * r * 0.12, -r * 0.16)
        ctx.stroke()
      }
      drawEyeDot(ctx, -r * 0.32, -r * 0.06, r * 0.095, r * 0.11)
      drawEyeDot(ctx, r * 0.32, -r * 0.06, r * 0.095, r * 0.11)
      // Frown
      ctx.beginPath()
      ctx.moveTo(-r * 0.36, r * 0.46)
      ctx.quadraticCurveTo(0, r * 0.18, r * 0.36, r * 0.46)
      ctx.stroke()
    } else if (name === 'thinking') {
      drawFaceBase(ctx, r, opts)
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(1.8, r * 0.065)
      // Asymmetric eyebrows
      ctx.beginPath()
      ctx.moveTo(-r * 0.5, -r * 0.42)
      ctx.quadraticCurveTo(-r * 0.32, -r * 0.58, -r * 0.14, -r * 0.44)
      ctx.moveTo(r * 0.14, -r * 0.34)
      ctx.lineTo(r * 0.52, -r * 0.34)
      ctx.stroke()
      drawEyeDot(ctx, -r * 0.32, -r * 0.16, r * 0.1, r * 0.13, r * 0.04, -r * 0.03)
      drawEyeDot(ctx, r * 0.32, -r * 0.16, r * 0.1, r * 0.13, r * 0.04, -r * 0.03)
      // Small offset mouth
      ctx.beginPath()
      ctx.moveTo(-r * 0.18, r * 0.24)
      ctx.quadraticCurveTo(r * 0.04, r * 0.18, r * 0.26, r * 0.24)
      ctx.stroke()
      // Chin-rest hand
      ctx.fillStyle = PALETTE.amber
      ctx.beginPath()
      ctx.roundRect(-r * 0.54, r * 0.36, r * 0.46, r * 0.52, r * 0.16)
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-r * 0.16, r * 0.38)
      ctx.lineTo(-r * 0.04, r * 0.18)
      ctx.stroke()
    } else if (name === 'fire') {
      const fg = ctx.createLinearGradient(0, -r, 0, r)
      fg.addColorStop(0, PALETTE.coral)
      fg.addColorStop(0.55, PALETTE.amber)
      fg.addColorStop(1, PALETTE.yellow)
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.98)
      ctx.bezierCurveTo(r * 0.34, -r * 0.56, r * 0.18, -r * 0.18, r * 0.48, -r * 0.36)
      ctx.bezierCurveTo(r * 0.88, -r * 0.08, r * 0.92, r * 0.58, r * 0.42, r * 0.86)
      ctx.bezierCurveTo(r * 0.14, r * 0.98, -r * 0.18, r * 0.98, -r * 0.44, r * 0.86)
      ctx.bezierCurveTo(-r * 0.92, r * 0.58, -r * 0.88, -r * 0.16, -r * 0.4, -r * 0.44)
      ctx.bezierCurveTo(-r * 0.24, -r * 0.2, -r * 0.26, -r * 0.62, 0, -r * 0.98)
      ctx.closePath()
      ctx.fillStyle = fg
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = lw
      ctx.stroke()
      // Inner yellow tongue
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.22)
      ctx.bezierCurveTo(r * 0.44, r * 0.18, r * 0.44, r * 0.78, 0, r * 0.84)
      ctx.bezierCurveTo(-r * 0.44, r * 0.78, -r * 0.44, r * 0.18, 0, -r * 0.22)
      ctx.closePath()
      ctx.fillStyle = PALETTE.yellow
      ctx.fill()
    } else if (name === 'heart') {
      const hg = ctx.createRadialGradient(-r * 0.26, -r * 0.3, r * 0.1, 0, 0, r * 1.1)
      hg.addColorStop(0, '#ff85b3')
      hg.addColorStop(0.55, PALETTE.pink)
      hg.addColorStop(1, '#d91b60')
      traceHeartPath(ctx, r, 0, r * 0.04)
      ctx.fillStyle = hg
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = lw
      ctx.stroke()
    } else if (name === 'star') {
      const sg = ctx.createLinearGradient(0, -r, 0, r)
      sg.addColorStop(0, '#fff08a')
      sg.addColorStop(0.5, PALETTE.yellow)
      sg.addColorStop(1, PALETTE.amber)
      traceStarPath(ctx, r * 0.98, r * 0.46, 5, false)
      ctx.fillStyle = sg
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = lw
      ctx.stroke()
    } else if (name === 'bolt') {
      const bg = ctx.createLinearGradient(-r * 0.4, -r, r * 0.4, r)
      bg.addColorStop(0, '#fff08a')
      bg.addColorStop(0.5, PALETTE.yellow)
      bg.addColorStop(1, PALETTE.amber)
      ctx.beginPath()
      ctx.moveTo(r * 0.16, -r * 0.94)
      ctx.lineTo(-r * 0.48, r * 0.06)
      ctx.lineTo(-r * 0.02, r * 0.06)
      ctx.lineTo(-r * 0.22, r * 0.94)
      ctx.lineTo(r * 0.52, -r * 0.1)
      ctx.lineTo(r * 0.04, -r * 0.1)
      ctx.closePath()
      ctx.fillStyle = bg
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = lw
      ctx.stroke()
    } else if (name === 'rocket') {
      ctx.save()
      ctx.rotate(-Math.PI / 4)
      // Exhaust flame
      ctx.beginPath()
      ctx.moveTo(-r * 0.2, r * 0.42)
      ctx.lineTo(0, r * 0.96)
      ctx.lineTo(r * 0.2, r * 0.42)
      ctx.closePath()
      ctx.fillStyle = PALETTE.amber
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(1.5, r * 0.06)
      ctx.stroke()
      // Side fins
      for (const sx of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(sx * r * 0.28, r * 0.04)
        ctx.lineTo(sx * r * 0.58, r * 0.46)
        ctx.lineTo(sx * r * 0.24, r * 0.42)
        ctx.closePath()
        ctx.fillStyle = PALETTE.pink
        ctx.fill()
        ctx.stroke()
      }
      // Body hull
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.94)
      ctx.bezierCurveTo(r * 0.44, -r * 0.44, r * 0.38, r * 0.2, r * 0.26, r * 0.44)
      ctx.lineTo(-r * 0.26, r * 0.44)
      ctx.bezierCurveTo(-r * 0.38, r * 0.2, -r * 0.44, -r * 0.44, 0, -r * 0.94)
      ctx.closePath()
      ctx.fillStyle = PALETTE.white
      ctx.fill()
      ctx.stroke()
      // Porthole window
      ctx.fillStyle = PALETTE.sky
      ctx.beginPath()
      ctx.arc(0, -r * 0.16, r * 0.17, 0, TAU)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    } else if (name === 'crown') {
      const cg = ctx.createLinearGradient(0, -r * 0.7, 0, r * 0.7)
      cg.addColorStop(0, '#fff08a')
      cg.addColorStop(0.55, PALETTE.yellow)
      cg.addColorStop(1, PALETTE.amber)
      ctx.beginPath()
      ctx.moveTo(-r * 0.84, -r * 0.36)
      ctx.lineTo(-r * 0.38, r * 0.02)
      ctx.lineTo(0, -r * 0.68)
      ctx.lineTo(r * 0.38, r * 0.02)
      ctx.lineTo(r * 0.84, -r * 0.36)
      ctx.lineTo(r * 0.72, r * 0.56)
      ctx.lineTo(-r * 0.72, r * 0.56)
      ctx.closePath()
      ctx.fillStyle = cg
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = lw
      ctx.stroke()
      const gems = [
        [-r * 0.84, -r * 0.42, PALETTE.sky],
        [0, -r * 0.72, PALETTE.pink],
        [r * 0.84, -r * 0.42, PALETTE.mint],
      ]
      for (const [gx, gy, col] of gems) {
        ctx.fillStyle = col
        ctx.beginPath()
        ctx.arc(gx, gy, r * 0.13, 0, TAU)
        ctx.fill()
        ctx.stroke()
      }
    } else if (name === 'hundred') {
      ctx.save()
      ctx.rotate(-0.08)
      ctx.fillStyle = PALETTE.pink
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(2, r * 0.08)
      ctx.font = stickerFont('100', Math.round(r * 0.84), { display: true })
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.strokeText('100', 0, -r * 0.12)
      ctx.fillText('100', 0, -r * 0.12)
      // Double underline bars
      for (const uy of [r * 0.38, r * 0.58]) {
        ctx.beginPath()
        ctx.roundRect(-r * 0.68, uy, r * 1.36, r * 0.12, r * 0.06)
        ctx.fill()
        ctx.lineWidth = Math.max(1.5, r * 0.045)
        ctx.stroke()
      }
      ctx.restore()
    } else if (name === 'sparkles') {
      const stars = [
        [-r * 0.14, 0.04 * r, r * 0.64, PALETTE.yellow],
        [r * 0.48, -r * 0.44, r * 0.3, PALETTE.sky],
        [r * 0.44, r * 0.46, r * 0.28, PALETTE.pink],
      ]
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(1.6, r * 0.055)
      for (const [sx, sy, sr, col] of stars) {
        ctx.save()
        ctx.translate(sx, sy)
        ctx.beginPath()
        ctx.moveTo(0, -sr)
        ctx.quadraticCurveTo(sr * 0.12, -sr * 0.12, sr, 0)
        ctx.quadraticCurveTo(sr * 0.12, sr * 0.12, 0, sr)
        ctx.quadraticCurveTo(-sr * 0.12, sr * 0.12, -sr, 0)
        ctx.quadraticCurveTo(-sr * 0.12, -sr * 0.12, 0, -sr)
        ctx.closePath()
        ctx.fillStyle = col
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
    } else if (name === 'check') {
      const cg = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.1, 0, 0, r * 1.05)
      cg.addColorStop(0, '#6ff7c6')
      cg.addColorStop(0.65, PALETTE.mint)
      cg.addColorStop(1, '#0ca678')
      ctx.fillStyle = cg
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = lw
      ctx.stroke()

      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(3, r * 0.28)
      ctx.beginPath()
      ctx.moveTo(-r * 0.42, r * 0.04)
      ctx.lineTo(-r * 0.1, r * 0.36)
      ctx.lineTo(r * 0.46, -r * 0.3)
      ctx.stroke()

      ctx.strokeStyle = PALETTE.white
      ctx.lineWidth = Math.max(2, r * 0.17)
      ctx.beginPath()
      ctx.moveTo(-r * 0.42, r * 0.04)
      ctx.lineTo(-r * 0.1, r * 0.36)
      ctx.lineTo(r * 0.46, -r * 0.3)
      ctx.stroke()
    } else if (name === 'party') {
      ctx.save()
      // Cone pointing lower-left, opening upper-right
      ctx.beginPath()
      ctx.moveTo(-r * 0.72, r * 0.74)
      ctx.lineTo(-r * 0.26, -r * 0.32)
      ctx.lineTo(r * 0.36, r * 0.3)
      ctx.closePath()
      ctx.fillStyle = PALETTE.amber
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(1.8, r * 0.06)
      ctx.stroke()
      // Cone stripe
      ctx.beginPath()
      ctx.moveTo(-r * 0.48, r * 0.2)
      ctx.lineTo(-r * 0.18, r * 0.5)
      ctx.strokeStyle = PALETTE.pink
      ctx.lineWidth = Math.max(2, r * 0.1)
      ctx.stroke()
      // Confetti dots & streamer
      const bits = [
        [r * 0.22, -r * 0.54, r * 0.12, PALETTE.pink],
        [r * 0.68, -r * 0.36, r * 0.13, PALETTE.sky],
        [r * 0.54, r * 0.02, r * 0.11, PALETTE.mint],
        [r * 0.06, -r * 0.22, r * 0.1, PALETTE.yellow],
      ]
      for (const [bx, by, br, col] of bits) {
        ctx.fillStyle = col
        ctx.beginPath()
        ctx.arc(bx, by, br, 0, TAU)
        ctx.fill()
        ctx.strokeStyle = PALETTE.ink
        ctx.lineWidth = Math.max(1.2, r * 0.035)
        ctx.stroke()
      }
      ctx.strokeStyle = PALETTE.violet
      ctx.lineWidth = Math.max(1.8, r * 0.07)
      ctx.beginPath()
      ctx.moveTo(r * 0.08, -r * 0.04)
      ctx.quadraticCurveTo(r * 0.36, -r * 0.32, r * 0.52, -r * 0.68)
      ctx.stroke()
      ctx.restore()
    }

    ctx.restore()
  }

  // ---------- holographic foil sheen & peel corner ----------

  function drawHoloSweep(ctx, r, t = 0) {
    const shift = ((t * 0.65) % 2) - 1
    const span = r * 2.6
    const offset = shift * span
    ctx.save()
    ctx.rotate(-0.55)
    const g = ctx.createLinearGradient(offset - r * 0.85, 0, offset + r * 0.85, 0)
    g.addColorStop(0, 'rgba(255, 255, 255, 0)')
    g.addColorStop(0.28, 'rgba(255, 77, 141, 0.24)')
    g.addColorStop(0.5, 'rgba(56, 189, 248, 0.32)')
    g.addColorStop(0.72, 'rgba(200, 255, 46, 0.24)')
    g.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = g
    ctx.fillRect(-span, -span, span * 2, span * 2)
    ctx.restore()
  }

  function drawVinylGloss(ctx, r) {
    ctx.save()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)'
    ctx.beginPath()
    ctx.ellipse(-r * 0.34, -r * 0.42, r * 0.34, r * 0.14, -0.58, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  function drawPeelCornerFlap(ctx, r, pad, peelAmt) {
    const p = H.clamp(peelAmt)
    if (p <= 0.01) return
    const R = r + pad
    const flap = R * (0.28 + 0.34 * p)
    const x0 = R * 0.92 - flap
    const y0 = R * 0.92
    const x1 = R * 0.92
    const y1 = R * 0.92 - flap
    ctx.save()
    // Shadow cast under folded peel flap
    ctx.fillStyle = 'rgba(26, 22, 37, 0.2)'
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.lineTo(x0 - flap * 0.24, y1 - flap * 0.24)
    ctx.closePath()
    ctx.fill()
    // Curled vinyl underside
    const fg = ctx.createLinearGradient(x0, y0, x0 - flap * 0.35, y1 - flap * 0.35)
    fg.addColorStop(0, '#ffffff')
    fg.addColorStop(1, '#e8e2d8')
    ctx.fillStyle = fg
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.quadraticCurveTo(x0 + flap * 0.08, y1 + flap * 0.08, x0 - flap * 0.18, y1 - flap * 0.18)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(26, 22, 37, 0.24)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.restore()
  }

  // ---------- main die-cut vinyl emoji sticker ----------

  function sticker(ctx, name, cx, cy, r, prog = 1, opts = {}) {
    const p = H.clamp(prog)
    if (p <= 0.005 || r <= 0) return

    const glyph = resolveGlyph(name)
    const anim = opts.anim || 'pop'
    const t = opts.t || 0
    const pad = opts.borderWidth ?? Math.max(4, r * 0.17)
    const baseAngle = opts.angle ?? 0
    let scale = 1
    let alpha = 1
    let dy = 0
    let angle = baseAngle
    let shadowScale = 1

    if (anim === 'pop') {
      scale = H.ease.back(p)
      alpha = H.clamp(p * 3)
      shadowScale = 1.4 - 0.4 * H.ease.out(p)
    } else if (anim === 'slap') {
      const ep = H.ease.out(p)
      scale = H.lerp(1.55, 1.0, ep)
      angle = baseAngle + H.lerp(0.28, 0, ep)
      alpha = H.clamp(p * 4)
      shadowScale = H.lerp(2.2, 1.0, ep)
    } else if (anim === 'peel') {
      scale = H.lerp(0.92, 1.0, H.ease.out(p))
      alpha = H.clamp(p * 3.5)
    } else if (anim === 'float') {
      scale = H.ease.back(p)
      dy = Math.sin(t * 2.6 + (opts.phase || 0)) * (r * 0.09)
      alpha = H.clamp(p * 3)
    }

    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(cx, cy + dy)
    ctx.rotate(angle)
    ctx.scale(scale, scale)

    const shOff = Math.max(3, r * 0.085) * shadowScale

    if (anim === 'peel' && p < 0.999) {
      const reveal = H.ease.out(p)
      const R = r + pad
      const cutPos = H.lerp(-R * 1.45, R * 1.45, reveal)
      ctx.save()
      ctx.beginPath()
      ctx.rect(-R * 1.6, -R * 1.6, R * 3.2, cutPos + R * 1.6)
      ctx.clip()

      // Drop shadow
      ctx.save()
      ctx.translate(shOff, shOff)
      traceDieCutContour(ctx, glyph, r, pad)
      ctx.fillStyle = PALETTE.shadow
      ctx.fill()
      ctx.restore()

      // White vinyl backing + hairline edge
      traceDieCutContour(ctx, glyph, r, pad)
      ctx.fillStyle = opts.borderColor || PALETTE.white
      ctx.fill()
      ctx.strokeStyle = 'rgba(26, 22, 37, 0.16)'
      ctx.lineWidth = 1.6
      ctx.stroke()

      drawGlyph(ctx, glyph, r, opts)
      if (opts.gloss !== false) drawVinylGloss(ctx, r)
      if (opts.holo) {
        ctx.save()
        traceDieCutContour(ctx, glyph, r, pad * 0.9)
        ctx.clip()
        drawHoloSweep(ctx, r, t)
        ctx.restore()
      }
      ctx.restore()

      // Peel fold crease bar at the moving reveal edge
      const creaseW = R * 1.8 * Math.sin(reveal * Math.PI)
      if (creaseW > 4) {
        ctx.fillStyle = '#f3ede2'
        ctx.strokeStyle = 'rgba(26, 22, 37, 0.22)'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.roundRect(-creaseW * 0.5, cutPos - R * 0.1, creaseW, R * 0.2, R * 0.08)
        ctx.fill()
        ctx.stroke()
      }
      ctx.restore()
      return
    }

    // 1. Offset sticker drop shadow
    ctx.save()
    ctx.translate(shOff, shOff * 1.15)
    traceDieCutContour(ctx, glyph, r, pad)
    ctx.fillStyle = PALETTE.shadow
    ctx.fill()
    ctx.restore()

    // 2. White die-cut vinyl backing + subtle outer contour
    traceDieCutContour(ctx, glyph, r, pad)
    ctx.fillStyle = opts.borderColor || PALETTE.white
    ctx.fill()
    ctx.strokeStyle = 'rgba(26, 22, 37, 0.16)'
    ctx.lineWidth = 1.6
    ctx.stroke()

    // 3. Vector emoji artwork
    drawGlyph(ctx, glyph, r, opts)

    // 4. Glossy vinyl highlight
    if (opts.gloss !== false) drawVinylGloss(ctx, r)

    // 5. Optional holographic foil sheen clipped to contour
    if (opts.holo) {
      ctx.save()
      traceDieCutContour(ctx, glyph, r, pad * 0.92)
      ctx.clip()
      drawHoloSweep(ctx, r, t)
      ctx.restore()
    }

    // 6. Optional lifted corner peel fold
    if (opts.peelCorner) {
      drawPeelCornerFlap(ctx, r, pad, opts.peelCorner)
    }

    ctx.restore()
  }

  // ---------- word / phrase pill sticker ----------

  function labelSticker(ctx, text, cx, cy, prog = 1, opts = {}) {
    const p = H.clamp(prog)
    if (p <= 0.005) return
    const scale = H.ease.back(p)
    const size = opts.size || 30
    const padX = opts.padX ?? Math.round(size * 0.68)
    const padY = opts.padY ?? Math.round(size * 0.38)
    const rim = opts.borderWidth ?? Math.max(5, Math.round(size * 0.18))
    const emojiR = opts.emoji ? Math.round(size * 0.56) : 0
    const emojiGap = opts.emoji ? Math.round(size * 0.36) : 0

    ctx.save()
    ctx.globalAlpha = H.clamp(p * 3)
    ctx.translate(cx, cy)
    ctx.rotate(opts.angle ?? -0.04)
    ctx.scale(scale, scale)

    ctx.font = stickerFont(text, size, { display: opts.display !== false })
    const tw = ctx.measureText(String(text || '')).width
    const w = tw + padX * 2 + (opts.emoji ? emojiR * 2 + emojiGap : 0)
    const h = size + padY * 2
    const rad = h * 0.5

    // Shadow
    ctx.fillStyle = PALETTE.shadow
    ctx.beginPath()
    ctx.roundRect(-w / 2 - rim + 5, -h / 2 - rim + 6, w + rim * 2, h + rim * 2, rad + rim)
    ctx.fill()

    // White die-cut outer vinyl rim
    ctx.fillStyle = opts.borderColor || PALETTE.white
    ctx.strokeStyle = 'rgba(26, 22, 37, 0.18)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.roundRect(-w / 2 - rim, -h / 2 - rim, w + rim * 2, h + rim * 2, rad + rim)
    ctx.fill()
    ctx.stroke()

    // Inner pill background
    ctx.fillStyle = opts.bg || PALETTE.yellow
    ctx.strokeStyle = PALETTE.ink
    ctx.lineWidth = Math.max(2.5, size * 0.09)
    ctx.beginPath()
    ctx.roundRect(-w / 2, -h / 2, w, h, rad)
    ctx.fill()
    ctx.stroke()

    if (opts.emoji) {
      const ex = -w / 2 + padX + emojiR
      ctx.save()
      ctx.translate(ex, 0)
      drawGlyph(ctx, opts.emoji, emojiR, opts)
      ctx.restore()
    }

    ctx.fillStyle = opts.color || PALETTE.ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const textX = opts.emoji ? (emojiR + emojiGap * 0.5) : 0
    ctx.fillText(String(text || ''), textX, 1)

    ctx.restore()
  }

  // ---------- speech / chat bubble sticker ----------

  function wrapLines(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/).filter(Boolean)
    if (!words.length) return ['']
    const lines = []
    let line = words[0]
    for (let i = 1; i < words.length; i++) {
      const next = `${line} ${words[i]}`
      if (ctx.measureText(next).width <= maxW) line = next
      else {
        lines.push(line)
        line = words[i]
      }
    }
    lines.push(line)
    return lines
  }

  function traceBubbleWithTail(ctx, x, y, w, h, rad, tail) {
    const r = Math.min(rad, w * 0.45, h * 0.45)
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + r)
    if (tail === 'right') {
      ctx.lineTo(x + w, y + h * 0.46)
      ctx.lineTo(x + w + r * 0.85, y + h * 0.62)
      ctx.lineTo(x + w, y + h * 0.72)
    }
    ctx.lineTo(x + w, y + h - r)
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    if (tail === 'bottom') {
      ctx.lineTo(x + w * 0.58, y + h)
      ctx.lineTo(x + w * 0.46, y + h + r * 0.9)
      ctx.lineTo(x + w * 0.4, y + h)
    }
    ctx.lineTo(x + r, y + h)
    ctx.quadraticCurveTo(x, y + h, x, y + h - r)
    if (tail === 'left') {
      ctx.lineTo(x, y + h * 0.72)
      ctx.lineTo(x - r * 0.85, y + h * 0.62)
      ctx.lineTo(x, y + h * 0.46)
    }
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
  }

  function bubbleSticker(ctx, text, x, y, w, h, prog = 1, opts = {}) {
    const p = H.clamp(prog)
    if (p <= 0.005) return
    const tail = opts.tail || 'left'
    const rad = opts.radius ?? Math.min(26, Math.min(w, h) * 0.28)
    const rim = opts.borderWidth ?? 7
    const scale = H.ease.back(p)
    const cx = x + w / 2
    const cy = y + h / 2

    ctx.save()
    ctx.globalAlpha = H.clamp(p * 3)
    ctx.translate(cx, cy)
    ctx.rotate(opts.angle ?? 0)
    ctx.scale(scale, scale)

    const bx = -w / 2
    const by = -h / 2

    // Drop shadow
    ctx.save()
    ctx.translate(5, 6)
    traceBubbleWithTail(ctx, bx - rim, by - rim, w + rim * 2, h + rim * 2, rad + rim * 0.6, tail)
    ctx.fillStyle = PALETTE.shadow
    ctx.fill()
    ctx.restore()

    // White die-cut vinyl outer border
    traceBubbleWithTail(ctx, bx - rim, by - rim, w + rim * 2, h + rim * 2, rad + rim * 0.6, tail)
    ctx.fillStyle = opts.borderColor || PALETTE.white
    ctx.fill()
    ctx.strokeStyle = 'rgba(26, 22, 37, 0.16)'
    ctx.lineWidth = 1.6
    ctx.stroke()

    // Main bubble fill + ink contour
    traceBubbleWithTail(ctx, bx, by, w, h, rad, tail)
    ctx.fillStyle = opts.bg || PALETTE.white
    ctx.fill()
    ctx.strokeStyle = PALETTE.ink
    ctx.lineWidth = opts.lineWidth ?? 3
    ctx.stroke()

    const size = opts.size || Math.max(16, Math.round(h * 0.27))
    const emojiR = opts.emoji ? Math.round(size * 0.72) : 0
    const pad = Math.round(size * 0.75)
    const textLeft = bx + pad + (opts.emoji ? emojiR * 2 + pad * 0.55 : 0)
    const maxW = Math.max(40, bx + w - pad - textLeft)

    if (opts.emoji) {
      ctx.save()
      ctx.translate(bx + pad + emojiR, 0)
      drawGlyph(ctx, opts.emoji, emojiR, opts)
      ctx.restore()
    }

    ctx.font = stickerFont(text, size, { display: false, weight: 700 })
    ctx.fillStyle = opts.color || PALETTE.ink
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    const lines = wrapLines(ctx, text, maxW)
    const lh = size * 1.25
    const startY = -((lines.length - 1) * lh) * 0.5
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, textLeft, startY + idx * lh)
    })

    ctx.restore()
  }

  // ---------- scalloped vinyl stamp seal ----------

  function stampBadge(ctx, text, cx, cy, r, prog = 1, opts = {}) {
    const p = H.clamp(prog)
    if (p <= 0.005 || r <= 0) return
    const scale = H.ease.back(p)
    const rim = opts.borderWidth ?? Math.max(4, r * 0.14)
    const lobes = opts.lobes ?? 14

    ctx.save()
    ctx.globalAlpha = H.clamp(p * 3)
    ctx.translate(cx, cy)
    ctx.rotate(opts.angle ?? -0.1)
    ctx.scale(scale, scale)

    // Shadow
    ctx.save()
    ctx.translate(4, 5)
    traceScallopPath(ctx, r + rim, lobes, 0.08)
    ctx.fillStyle = PALETTE.shadow
    ctx.fill()
    ctx.restore()

    // White vinyl rim
    traceScallopPath(ctx, r + rim, lobes, 0.08)
    ctx.fillStyle = PALETTE.white
    ctx.fill()
    ctx.strokeStyle = 'rgba(26, 22, 37, 0.16)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // Colored scalloped seal body
    traceScallopPath(ctx, r, lobes, 0.08)
    ctx.fillStyle = opts.bg || PALETTE.pink
    ctx.fill()
    ctx.strokeStyle = PALETTE.ink
    ctx.lineWidth = Math.max(2, r * 0.065)
    ctx.stroke()

    // Inner dashed ring
    ctx.save()
    ctx.setLineDash([Math.max(3, r * 0.09), Math.max(3, r * 0.08)])
    ctx.strokeStyle = opts.ringColor || 'rgba(255, 255, 255, 0.85)'
    ctx.lineWidth = Math.max(1.5, r * 0.045)
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.78, 0, TAU)
    ctx.stroke()
    ctx.restore()

    if (opts.holo) {
      ctx.save()
      traceScallopPath(ctx, r, lobes, 0.08)
      ctx.clip()
      drawHoloSweep(ctx, r, opts.t || 0)
      ctx.restore()
    }

    const fontSize = opts.size || Math.round(r * (String(text || '').length > 5 ? 0.34 : 0.44))
    ctx.font = stickerFont(text, fontSize, { display: true })
    ctx.fillStyle = opts.color || PALETTE.white
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(text || ''), 0, 1)

    ctx.restore()
  }

  // ---------- deterministic sticker pack layout ----------

  function stickerPack(ctx, items, rect, t = 0, opts = {}) {
    const list = Array.isArray(items) ? items : []
    if (!list.length || !rect || rect.w <= 0 || rect.h <= 0) return []

    const n = list.length
    const rng = H.rng(opts.seed ?? 42)
    const aspect = rect.w / rect.h
    let cols = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * aspect))))
    let rows = Math.ceil(n / cols)
    while (cols > 1 && (cols - 1) * rows >= n && Math.abs((cols - 1) / rows - aspect) < Math.abs(cols / rows - aspect)) {
      cols--
    }
    rows = Math.ceil(n / cols)

    const cellW = rect.w / cols
    const cellH = rect.h / rows
    const stagger = opts.stagger ?? 0.14
    const animDur = opts.animDur ?? 0.42
    const scaleFactor = H.clamp(opts.scale ?? 1, 0.35, 1.15)
    const hasLabels = list.some((it) => it && it.label)
    const baseR = Math.max(8, Math.min(cellW, cellH) * (hasLabels ? 0.3 : 0.35) * scaleFactor)
    const placed = []

    for (let i = 0; i < n; i++) {
      const item = typeof list[i] === 'string' ? { name: list[i] } : list[i] || {}
      const col = i % cols
      const row = Math.floor(i / cols)
      const cellLeft = rect.x + col * cellW
      const cellTop = rect.y + row * cellH
      const baseItemR = Math.min(baseR, cellW * 0.42, cellH * 0.42)
      const labelSpace = item.label ? Math.min(cellH * 0.2, baseItemR * 0.52) : 0
      const r = Math.max(6, Math.min(baseItemR, (cellH - labelSpace) * 0.44))
      const maxJx = Math.max(0, cellW * 0.5 - r - 2)
      const maxJy = Math.max(0, cellH * 0.5 - r - labelSpace * 0.5 - 2)
      const cx = cellLeft + cellW * 0.5 + (rng() * 2 - 1) * Math.min(maxJx, r * 0.22)
      const cy = cellTop + (cellH - labelSpace) * 0.5 + (rng() * 2 - 1) * Math.min(maxJy, r * 0.18)

      const delay = item.delay ?? i * stagger
      const prog = H.clamp((t - delay) / animDur)
      const visible = prog > 0.005
      const angle = item.angle ?? (rng() * 2 - 1) * 0.16

      if (visible) {
        sticker(ctx, item.name, cx, cy, r, prog, {
          angle,
          holo: !!item.holo,
          anim: item.anim || opts.anim || 'pop',
          t,
          borderWidth: Math.max(3, r * 0.15),
          faceColor: item.color,
          peelCorner: item.peelCorner,
        })
        if (item.label) {
          labelSticker(ctx, item.label, cx, cy + r * 0.96, prog, {
            size: Math.max(12, Math.round(r * 0.34)),
            angle: angle * 0.5,
            bg: item.labelBg || PALETTE.white,
            borderWidth: Math.max(3, Math.round(r * 0.09)),
          })
        }
      }

      placed.push({
        name: resolveGlyph(item.name),
        x: cx,
        y: cy,
        r,
        visible,
      })
    }

    return placed
  }

  // ---------- deterministic mini-sticker reaction burst ----------

  function reactionBurst(ctx, cx, cy, prog, opts = {}) {
    const p = H.clamp(prog)
    if (p <= 0.005 || p >= 0.999) return
    const rng = H.rng(opts.seed ?? 7)
    const names = opts.names && opts.names.length ? opts.names : ['heart', 'fire', 'star', 'sparkles']
    const count = opts.count ?? 10
    const radius = opts.radius ?? 190
    const ep = H.ease.out(p)
    const alpha = p < 0.72 ? 1 : H.clamp((1 - p) / 0.28)
    const confettiColors = [PALETTE.yellow, PALETTE.pink, PALETTE.sky, PALETTE.mint, PALETTE.violet, PALETTE.coral]

    ctx.save()
    ctx.globalAlpha = alpha

    // Colorful confetti capsules
    const confettiCount = Math.round(count * 1.4)
    for (let i = 0; i < confettiCount; i++) {
      const a = (i / confettiCount) * TAU + rng() * 0.45
      const dist = radius * (0.38 + rng() * 0.75) * ep
      const x = cx + Math.cos(a) * dist
      const y = cy + Math.sin(a) * dist + p * p * 26
      const cw = 8 + rng() * 8
      const ch = 4 + rng() * 3
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(a + p * (rng() > 0.5 ? 4.2 : -4.2))
      ctx.fillStyle = confettiColors[i % confettiColors.length]
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.roundRect(-cw / 2, -ch / 2, cw, ch, ch / 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }

    // Mini die-cut emoji stickers radiating out
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + (rng() - 0.5) * 0.35
      const dist = radius * (0.45 + rng() * 0.55) * ep
      const x = cx + Math.cos(a) * dist
      const y = cy + Math.sin(a) * dist + p * p * 18
      const mr = (opts.miniRadius ?? 15) * (0.8 + rng() * 0.4) * (1 - p * 0.25)
      sticker(ctx, names[i % names.length], x, y, mr, H.clamp(p * 3), {
        angle: (rng() - 0.5) * 0.7,
        borderWidth: Math.max(2.5, mr * 0.22),
        gloss: false,
      })
    }

    ctx.restore()
  }

  // ---------- finishing pass ----------

  function finish(ctx, W, Hh, t = 0, opts = {}) {
    const dark = !!opts.dark
    H.grain(ctx, W, Hh, opts.grain ?? 0.02, 4096 + (Math.floor(t * 10) % 4))
    H.vignette(ctx, W, Hh, opts.vignette ?? (dark ? 0.34 : 0.14), dark ? '8,6,18' : '42,32,20')
  }

  window.EMOJI_STICKER = {
    PALETTE,
    GLYPHS,
    layout,
    backdrop,
    drawGlyph,
    sticker,
    labelSticker,
    bubbleSticker,
    stampBadge,
    stickerPack,
    reactionBurst,
    finish,
  }
})()
