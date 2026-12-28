// Deterministic UI Interaction & Micro-Motion Canvas Library (window.MOTION_KIT).
// Inspired by the 47 curated open-source resources across 6 collections indexed from zer0th.pages.dev.
// Pure deterministic Canvas 2D primitives driven solely by time `t` and FNV-1a seeded hashes.
;(function () {
  "use strict"

  const PALETTE = {
    bg: "#0d1015",
    deck: "#11151b",
    panel: "#161b23",
    border: "#252d3a",
    borderStrong: "#364152",
    ink: "#f2efe9",
    inkSecondary: "#a8b3c2",
    inkMuted: "#8592a4",
    signal: "#ff4d2e",
    lime: "#b8ff3b",
    amber: "#ffb020",
    cyan: "#38bdf8",
    violet: "#a78bfa",
  }

  const COLLECTIONS = [
    {
      id: "button-animations",
      name: "Button animations",
      count: 8,
      description: "Eight resources for buttons that react to a hover, tap, or long press.",
    },
    {
      id: "number-animations",
      name: "Number animations",
      count: 8,
      description: "Eight tools for rolling prices, counting metrics, and building flip clocks.",
    },
    {
      id: "text-effects",
      name: "Text effects",
      count: 8,
      description: "Eight tools for styling words with typography, ASCII art, vector paths, and 3D motion.",
    },
    {
      id: "animated-icons",
      name: "Animated icons",
      count: 8,
      description: "Eight icon libraries for hover, feedback, and small UI animations.",
    },
    {
      id: "loaders",
      name: "AI thinking & motion",
      count: 7,
      description: "Tools for streaming text, loading states, and expressive AI interfaces.",
    },
    {
      id: "cursors",
      name: "Cursor effects",
      count: 8,
      description: "Playful pointers, motion trails, and ways to make hover feel alive.",
    },
  ]

  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
  const lerp = (a, b, t) => a + (b - a) * t
  const easeOutCubic = (x) => {
    const c = clamp(x)
    return 1 - Math.pow(1 - c, 3)
  }
  const easeInOutCubic = (x) => {
    const c = clamp(x)
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2
  }
  const easeOutBack = (x) => {
    const c = clamp(x)
    const s = 1.70158
    return 1 + (s + 1) * Math.pow(c - 1, 3) + s * Math.pow(c - 1, 2)
  }

  function hashSeed(str) {
    let h = 2166136261 >>> 0
    const s = String(str || "motionKit")
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 16777619) >>> 0
    }
    return h
  }

  function seededUnit(seed, index) {
    let h = (hashSeed(seed) ^ Math.imul((index | 0) + 1, 2654435761)) >>> 0
    h ^= h >>> 15
    h = Math.imul(h, 2246822519) >>> 0
    h ^= h >>> 13
    h = Math.imul(h, 3266489917) >>> 0
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }

  function rrect(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2))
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

  function fontSpec(weight, size, family = "mono") {
    if (family === "display") return `${weight} ${size}px "Oswald", "Kanit", sans-serif`
    if (family === "sans") return `${weight} ${size}px "IBM Plex Sans Thai", "Inter", sans-serif`
    return `${weight} ${size}px "IBM Plex Mono", "Space Mono", monospace`
  }

  function drawPointer(ctx, x, y, scale = 1, color = PALETTE.ink) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, 14)
    ctx.lineTo(3.8, 10.6)
    ctx.lineTo(6.8, 16)
    ctx.lineTo(9, 14.8)
    ctx.lineTo(6, 9.5)
    ctx.lineTo(10.5, 9.5)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.lineWidth = 1.2
    ctx.strokeStyle = PALETTE.bg
    ctx.stroke()
    ctx.restore()
  }

  function drawSparkleStar(ctx, cx, cy, r, rot = 0, color = PALETTE.amber) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(rot)
    ctx.beginPath()
    const inner = r * 0.28
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4
      const rad = i % 2 === 0 ? r : inner
      const px = Math.cos(ang) * rad
      const py = Math.sin(ang) * rad
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.restore()
  }

  // =========================================================================
  // 1. BUTTON ANIMATIONS
  // =========================================================================

  function arrowSlide(ctx, cx, cy, w, h, t = 0, o = {}) {
    const label = o.label || "SHIP BUILD"
    const cycle = (t * 0.75) % 1
    const active = easeInOutCubic(Math.sin(cycle * Math.PI))
    const bg = o.bg || PALETTE.panel
    const accent = o.accent || PALETTE.signal

    ctx.save()
    rrect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = active > 0.35 ? accent : PALETTE.borderStrong
    ctx.stroke()

    ctx.save()
    ctx.clip()
    const circleR = lerp(14, w * 0.65, active)
    ctx.beginPath()
    ctx.arc(cx - w / 2 + 22, cy, circleR, 0, Math.PI * 2)
    ctx.fillStyle = accent
    ctx.fill()
    ctx.restore()

    ctx.font = fontSpec(700, Math.round(h * 0.32), "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = active > 0.5 ? PALETTE.bg : PALETTE.ink
    ctx.fillText(label, cx + lerp(10, -8, active), cy + 1)

    const ax = cx - w / 2 + lerp(22, w - 22, active)
    ctx.beginPath()
    ctx.moveTo(ax - 5, cy)
    ctx.lineTo(ax + 5, cy)
    ctx.moveTo(ax + 1, cy - 4)
    ctx.lineTo(ax + 5, cy)
    ctx.lineTo(ax + 1, cy + 4)
    ctx.strokeStyle = PALETTE.bg
    ctx.lineWidth = 2
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.stroke()
    ctx.restore()
  }

  function likeBurst(ctx, cx, cy, t = 0, o = {}) {
    const cycle = (t * 0.6) % 1
    const hit = cycle > 0.32
    const pop = hit ? easeOutBack(clamp((cycle - 0.32) / 0.28)) : 0
    const count = hit ? (o.count ?? 128) + 1 : o.count ?? 128
    const accent = o.accent || PALETTE.signal

    ctx.save()
    const w = o.w || 136
    const h = o.h || 42
    rrect(ctx, cx - w / 2, cy - h / 2, w, h, 8)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = hit ? accent : PALETTE.borderStrong
    ctx.stroke()

    if (hit) {
      const burstT = clamp((cycle - 0.32) / 0.48)
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.2
        const dist = lerp(6, 32, easeOutCubic(burstT))
        const px = cx - 28 + Math.cos(ang) * dist
        const py = cy + Math.sin(ang) * dist
        ctx.globalAlpha = 1 - burstT
        ctx.fillStyle = i % 2 === 0 ? accent : PALETTE.amber
        ctx.beginPath()
        ctx.arc(px, py, lerp(3.2, 0.8, burstT), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    const hs = 1 + 0.28 * Math.sin(pop * Math.PI)
    ctx.save()
    ctx.translate(cx - 28, cy + 1)
    ctx.scale(hs, hs)
    ctx.beginPath()
    ctx.moveTo(0, 6)
    ctx.bezierCurveTo(-10, -2, -10, -10, -4, -10)
    ctx.bezierCurveTo(-1, -10, 0, -7, 0, -5)
    ctx.bezierCurveTo(0, -7, 1, -10, 4, -10)
    ctx.bezierCurveTo(10, -10, 10, -2, 0, 6)
    ctx.closePath()
    ctx.fillStyle = hit ? accent : "transparent"
    ctx.fill()
    ctx.lineWidth = 1.8
    ctx.strokeStyle = hit ? accent : PALETTE.inkSecondary
    ctx.stroke()
    ctx.restore()

    ctx.font = fontSpec(700, 15, "mono")
    ctx.textAlign = "left"
    ctx.textBaseline = "middle"
    ctx.fillStyle = hit ? PALETTE.ink : PALETTE.inkSecondary
    ctx.fillText(String(count), cx - 4, cy + 1)
    ctx.restore()
  }

  function holdRing(ctx, cx, cy, r = 30, t = 0, o = {}) {
    const cycle = (t * 0.52) % 1
    const prog = cycle < 0.72 ? easeInOutCubic(cycle / 0.72) : 1
    const done = cycle >= 0.72
    const accent = done ? PALETTE.lime : o.accent || PALETTE.cyan

    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = PALETTE.border
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2)
    ctx.lineWidth = 4
    ctx.lineCap = "round"
    ctx.strokeStyle = accent
    ctx.stroke()

    ctx.font = fontSpec(700, 11, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = done ? PALETTE.lime : PALETTE.ink
    ctx.fillText(done ? "CONFIRMED" : `${Math.round(prog * 100)}%`, cx, cy + 1)
    ctx.restore()
  }

  function press3D(ctx, cx, cy, w = 136, h = 40, t = 0, o = {}) {
    const cycle = (t * 0.85) % 1
    const down = cycle > 0.35 && cycle < 0.7 ? Math.sin(((cycle - 0.35) / 0.35) * Math.PI) : 0
    const depth = 6
    const yOff = down * depth
    const accent = o.accent || PALETTE.signal

    ctx.save()
    rrect(ctx, cx - w / 2, cy - h / 2 + depth, w, h, 6)
    ctx.fillStyle = "#8a2110"
    ctx.fill()

    rrect(ctx, cx - w / 2, cy - h / 2 + yOff, w, h, 6)
    ctx.fillStyle = accent
    ctx.fill()

    ctx.font = fontSpec(700, 13, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.bg
    ctx.fillText(o.label || "DEPLOY PR", cx, cy + yOff + 1)
    ctx.restore()
  }

  function confettiTrigger(ctx, cx, cy, w = 128, h = 38, t = 0, o = {}) {
    const cycle = (t * 0.65) % 1
    const burst = cycle > 0.25 ? clamp((cycle - 0.25) / 0.75) : 0
    const colors = [PALETTE.signal, PALETTE.lime, PALETTE.cyan, PALETTE.amber, PALETTE.violet]

    ctx.save()
    if (burst > 0) {
      for (let i = 0; i < 14; i++) {
        const ang = lerp(-Math.PI * 0.9, -Math.PI * 0.1, seededUnit("conf", i))
        const spd = lerp(42, 92, seededUnit("conf-s", i))
        const px = cx + Math.cos(ang) * spd * burst
        const py = cy + Math.sin(ang) * spd * burst + 38 * burst * burst
        ctx.save()
        ctx.translate(px, py)
        ctx.rotate(burst * 5 + i)
        ctx.globalAlpha = 1 - burst * 0.9
        ctx.fillStyle = colors[i % colors.length]
        ctx.fillRect(-3, -2, 6, 4)
        ctx.restore()
      }
    }

    const squeeze = cycle > 0.22 && cycle < 0.36 ? 0.94 : 1
    ctx.translate(cx, cy)
    ctx.scale(squeeze, squeeze)
    rrect(ctx, -w / 2, -h / 2, w, h, 6)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = PALETTE.amber
    ctx.stroke()

    ctx.font = fontSpec(700, 12, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(o.label || "CELEBRATE", 0, 1)
    ctx.restore()
  }

  function magnetic(ctx, cx, cy, w = 132, h = 40, t = 0, o = {}) {
    const px = Math.cos(t * 2.1) * 44
    const py = Math.sin(t * 3.0) * 18
    const bx = px * 0.26
    const by = py * 0.32
    const accent = o.accent || PALETTE.cyan

    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = PALETTE.borderStrong
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + px, cy + py)
    ctx.stroke()
    ctx.setLineDash([])

    rrect(ctx, cx + bx - w / 2, cy + by - h / 2, w, h, h / 2)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = accent
    ctx.stroke()

    ctx.font = fontSpec(700, 12, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(o.label || "MAGNETIC", cx + bx * 1.25, cy + by * 1.25 + 1)

    drawPointer(ctx, cx + px, cy + py, 0.9, accent)
    ctx.restore()
  }

  function wobble(ctx, cx, cy, w = 128, h = 38, t = 0, o = {}) {
    const cycle = (t * 0.9) % 1
    const env = Math.exp(-cycle * 4.5) * Math.sin(cycle * Math.PI * 6)
    const angle = env * 0.14

    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(angle)
    rrect(ctx, -w / 2, -h / 2, w, h, 4)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = PALETTE.lime
    ctx.stroke()

    ctx.font = fontSpec(700, 12, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.lime
    ctx.fillText(o.label || "HOVER.CSS", 0, 1)
    ctx.restore()
  }

  function loadingStates(ctx, cx, cy, w = 148, h = 40, t = 0, o = {}) {
    const cycle = (t * 0.45) % 1
    let state = "idle"
    if (cycle > 0.2 && cycle < 0.65) state = "loading"
    else if (cycle >= 0.65) state = "done"

    const accent = state === "done" ? PALETTE.lime : state === "loading" ? PALETTE.cyan : PALETTE.borderStrong

    ctx.save()
    rrect(ctx, cx - w / 2, cy - h / 2, w, h, 6)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = accent
    ctx.stroke()

    if (state === "loading") {
      const a0 = t * 7
      ctx.beginPath()
      ctx.arc(cx - 34, cy, 7, a0, a0 + Math.PI * 1.4)
      ctx.lineWidth = 2.2
      ctx.lineCap = "round"
      ctx.strokeStyle = PALETTE.cyan
      ctx.stroke()
    } else if (state === "done") {
      ctx.beginPath()
      ctx.moveTo(cx - 40, cy)
      ctx.lineTo(cx - 35, cy + 5)
      ctx.lineTo(cx - 27, cy - 5)
      ctx.lineWidth = 2.4
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.strokeStyle = PALETTE.lime
      ctx.stroke()
    }

    ctx.font = fontSpec(700, 12, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = state === "done" ? PALETTE.lime : PALETTE.ink
    const text = state === "idle" ? o.idleLabel || "SUBMIT" : state === "loading" ? "RENDERING" : "VERIFIED"
    ctx.fillText(text, state === "idle" ? cx : cx + 10, cy + 1)
    ctx.restore()
  }

  // =========================================================================
  // 2. NUMBER ANIMATIONS
  // =========================================================================

  function rollingDigits(ctx, cx, cy, valueStr = "$39.00", t = 0, o = {}) {
    const str = String(valueStr)
    const size = o.fontSize || 34
    const step = size * 0.64
    const totalW = str.length * step
    const startX = cx - totalW / 2 + step / 2
    const cycle = (t * 0.55) % 1
    const roll = easeOutCubic(clamp(cycle / 0.55))

    ctx.save()
    ctx.font = fontSpec(700, size, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"

    for (let i = 0; i < str.length; i++) {
      const ch = str[i]
      const x = startX + i * step
      if (/\d/.test(ch)) {
        const target = parseInt(ch, 10)
        const prev = (target + 7) % 10
        const dy = lerp(-size * 0.72, 0, roll)
        ctx.save()
        ctx.beginPath()
        ctx.rect(x - step * 0.52, cy - size * 0.58, step * 1.04, size * 1.16)
        ctx.clip()

        ctx.fillStyle = o.color || PALETTE.ink
        ctx.fillText(String(target), x, cy + dy)
        if (roll < 0.99) {
          ctx.globalAlpha = 1 - roll
          ctx.fillText(String(prev), x, cy + dy + size * 0.72)
        }
        ctx.restore()
      } else {
        ctx.fillStyle = o.accent || PALETTE.cyan
        ctx.fillText(ch, x, cy)
      }
    }
    ctx.restore()
  }

  function countUp(ctx, cx, cy, fromVal = 0, toVal = 14800, t = 0, o = {}) {
    const cycle = (t * 0.48) % 1
    const p = easeOutCubic(clamp(cycle / 0.78))
    const val = Math.round(lerp(fromVal, toVal, p))
    const formatted = (o.prefix || "") + val.toLocaleString("en-US") + (o.suffix || "")

    ctx.save()
    ctx.font = fontSpec(700, o.fontSize || 32, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = o.color || PALETTE.lime
    ctx.fillText(formatted, cx, cy)
    ctx.restore()
  }

  function flipCard(ctx, cx, cy, label = "04", t = 0, o = {}) {
    const w = o.w || 62
    const h = o.h || 70
    const cycle = (t * 0.75) % 1
    const flip = easeInOutCubic(clamp(cycle / 0.45))
    const fold = Math.cos(flip * Math.PI)

    ctx.save()
    rrect(ctx, cx - w / 2, cy - h / 2, w, h, 6)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = PALETTE.borderStrong
    ctx.stroke()

    ctx.fillStyle = PALETTE.ink
    ctx.font = fontSpec(700, Math.round(h * 0.52), "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText(String(label), cx, cy + 1)

    // Animated hinge flap
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(1, Math.max(0.08, Math.abs(fold)))
    rrect(ctx, -w / 2 + 2, fold >= 0 ? -h / 2 + 2 : 0, w - 4, h / 2 - 2, 4)
    ctx.fillStyle = fold >= 0 ? "rgba(22, 27, 35, 0.78)" : "rgba(56, 189, 248, 0.14)"
    ctx.fill()
    ctx.restore()

    // Center split line
    ctx.beginPath()
    ctx.moveTo(cx - w / 2, cy)
    ctx.lineTo(cx + w / 2, cy)
    ctx.strokeStyle = PALETTE.bg
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()
  }

  // =========================================================================
  // 3. TEXT EFFECTS
  // =========================================================================

  function wordRotate(ctx, cx, cy, words = ["CODE", "RENDER", "SHIP"], t = 0, o = {}) {
    const list = words.length ? words : ["CODE"]
    const step = 1.5
    const idx = Math.floor(t / step) % list.length
    const nextIdx = (idx + 1) % list.length
    const local = (t % step) / step
    const slide = local > 0.7 ? easeInOutCubic((local - 0.7) / 0.3) : 0
    const size = o.fontSize || 24

    ctx.save()
    ctx.beginPath()
    ctx.rect(cx - 120, cy - size * 0.85, 240, size * 1.7)
    ctx.clip()

    ctx.font = fontSpec(700, size, "display")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"

    ctx.fillStyle = o.color || PALETTE.signal
    ctx.globalAlpha = 1 - slide
    ctx.fillText(list[idx], cx, cy - slide * size * 1.1)

    if (slide > 0.01) {
      ctx.globalAlpha = slide
      ctx.fillStyle = PALETTE.cyan
      ctx.fillText(list[nextIdx], cx, cy + (1 - slide) * size * 1.1)
    }
    ctx.restore()
  }

  function layeredDisplay(ctx, cx, cy, text = "ZER0TH", t = 0, o = {}) {
    const layers = 4
    const size = o.fontSize || 34
    const colors = [PALETTE.signal, PALETTE.amber, PALETTE.cyan, PALETTE.ink]

    ctx.save()
    ctx.font = fontSpec(700, size, "display")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    for (let i = 0; i < layers; i++) {
      const wave = Math.sin(t * 3 - i * 0.5) * 2.5
      const off = (layers - 1 - i) * 3
      ctx.fillStyle = colors[i % colors.length]
      ctx.fillText(text, cx + off, cy + off + wave)
    }
    ctx.restore()
  }

  function sketchReveal(ctx, cx, cy, text = "ROUGH.JS", t = 0, o = {}) {
    const p = easeOutCubic(((t * 0.55) % 1) / 0.7)
    const w = o.w || 168
    const h = o.h || 54

    ctx.save()
    ctx.strokeStyle = PALETTE.amber
    ctx.lineWidth = 1.6
    const n = 12
    ctx.beginPath()
    for (let i = 0; i <= n; i++) {
      const ratio = i / n
      if (ratio > p) break
      const lx = cx - w / 2 + ratio * w
      const ly = cy - h / 2 + Math.sin(i * 4.7) * 2.5
      if (i === 0) ctx.moveTo(lx, ly)
      else ctx.lineTo(lx, ly)
    }
    ctx.stroke()

    // Hatch fill inside box
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      if (i / 10 > p) break
      const x0 = cx - w / 2 + i * (w / 10)
      ctx.moveTo(x0, cy + h / 2)
      ctx.lineTo(x0 + 18, cy - h / 2)
    }
    ctx.strokeStyle = "rgba(255, 176, 32, 0.28)"
    ctx.stroke()

    ctx.font = fontSpec(700, 22, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(text, cx, cy + 1)
    ctx.restore()
  }

  function asciiBanner(ctx, cx, cy, words = ["CODE", "60FPS", "MP4"], t = 0, o = {}) {
    const list = words.length ? words : ["CODE"]
    const word = list[Math.floor(t * 0.8) % list.length]
    const pulse = (Math.sin(t * 4) + 1) * 0.5

    ctx.save()
    ctx.font = fontSpec(700, 12, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.lime
    ctx.fillText(`+${"-".repeat(word.length + 6)}+`, cx, cy - 18)
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(`|  ${word}  |`, cx, cy)
    ctx.fillStyle = pulse > 0.5 ? PALETTE.cyan : PALETTE.lime
    ctx.fillText(`+${"-".repeat(word.length + 6)}+`, cx, cy + 18)
    ctx.restore()
  }

  function glyphOutline(ctx, cx, cy, glyph = "A", t = 0, o = {}) {
    const p = ((t * 0.55) % 1)
    const drawLen = easeInOutCubic(Math.min(1, p * 1.4))
    const s = o.size || 30

    ctx.save()
    ctx.translate(cx, cy)
    ctx.beginPath()
    ctx.moveTo(-s * 0.55, s * 0.65)
    ctx.lineTo(0, -s * 0.72)
    ctx.lineTo(s * 0.55, s * 0.65)
    ctx.moveTo(-s * 0.34, s * 0.12)
    ctx.lineTo(s * 0.34, s * 0.12)

    ctx.setLineDash([180 * drawLen, 200])
    ctx.strokeStyle = PALETTE.cyan
    ctx.lineWidth = 2.4
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.stroke()
    ctx.setLineDash([])

    // Control points
    const pts = [
      [-s * 0.55, s * 0.65],
      [0, -s * 0.72],
      [s * 0.55, s * 0.65],
      [-s * 0.34, s * 0.12],
      [s * 0.34, s * 0.12],
    ]
    for (let i = 0; i < pts.length; i++) {
      ctx.fillStyle = PALETTE.signal
      ctx.fillRect(pts[i][0] - 2.5, pts[i][1] - 2.5, 5, 5)
    }
    ctx.restore()
  }

  function extruded3D(ctx, cx, cy, text = "3D TEXT", t = 0, o = {}) {
    const tilt = Math.sin(t * 1.8) * 10
    const depth = 6

    ctx.save()
    ctx.font = fontSpec(700, o.fontSize || 30, "display")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    for (let d = depth; d >= 1; d--) {
      ctx.fillStyle = `rgba(56, 189, 248, ${0.15 + (depth - d) * 0.08})`
      ctx.fillText(text, cx + tilt * (d / depth) * 0.8, cy + d * 1.6)
    }
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(text, cx, cy)
    ctx.restore()
  }

  function waveWarp(ctx, cx, cy, text = "PAPER.JS", t = 0, o = {}) {
    const chars = String(text).split("")
    const step = 16
    const startX = cx - ((chars.length - 1) * step) / 2

    ctx.save()
    ctx.font = fontSpec(700, o.fontSize || 24, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    for (let i = 0; i < chars.length; i++) {
      const yOff = Math.sin(t * 4.5 + i * 0.65) * 9
      ctx.fillStyle = i % 2 === 0 ? PALETTE.ink : PALETTE.violet
      ctx.fillText(chars[i], startX + i * step, cy + yOff)
    }
    ctx.restore()
  }

  function variableWeight(ctx, cx, cy, text = "Variable", t = 0, o = {}) {
    const wNorm = (Math.sin(t * 2.4) + 1) * 0.5
    const size = lerp(22, 30, wNorm)
    const weight = wNorm > 0.5 ? 700 : 400

    ctx.save()
    ctx.font = fontSpec(weight, Math.round(size), "sans")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(text, cx, cy)

    ctx.font = fontSpec(600, 10, "mono")
    ctx.fillStyle = PALETTE.cyan
    ctx.fillText(`wght ${Math.round(lerp(300, 800, wNorm))}`, cx, cy + 24)
    ctx.restore()
  }

  // =========================================================================
  // 4. ANIMATED ICONS
  // =========================================================================

  function sparkles(ctx, cx, cy, size = 28, t = 0, o = {}) {
    const s1 = size * (0.55 + 0.16 * Math.sin(t * 4))
    const s2 = size * (0.28 + 0.12 * Math.cos(t * 4.5))
    drawSparkleStar(ctx, cx - 6, cy + 2, s1, t * 0.4, o.color || PALETTE.amber)
    drawSparkleStar(ctx, cx + size * 0.55, cy - size * 0.42, s2, -t * 0.9, PALETTE.cyan)
  }

  function rocket(ctx, cx, cy, size = 28, t = 0, o = {}) {
    const lift = Math.sin(t * 4) * 4
    ctx.save()
    ctx.translate(cx, cy + lift)
    ctx.rotate(-Math.PI / 4)

    // Thruster flame
    const flame = 8 + Math.sin(t * 24) * 4
    ctx.beginPath()
    ctx.moveTo(-size * 0.42, -4)
    ctx.lineTo(-size * 0.42 - flame, 0)
    ctx.lineTo(-size * 0.42, 4)
    ctx.closePath()
    ctx.fillStyle = PALETTE.signal
    ctx.fill()

    // Fuselage
    ctx.beginPath()
    ctx.moveTo(size * 0.55, 0)
    ctx.quadraticCurveTo(size * 0.1, -size * 0.34, -size * 0.42, -size * 0.2)
    ctx.lineTo(-size * 0.42, size * 0.2)
    ctx.quadraticCurveTo(size * 0.1, size * 0.34, size * 0.55, 0)
    ctx.closePath()
    ctx.fillStyle = PALETTE.ink
    ctx.fill()

    ctx.beginPath()
    ctx.arc(size * 0.05, 0, size * 0.12, 0, Math.PI * 2)
    ctx.fillStyle = PALETTE.cyan
    ctx.fill()
    ctx.restore()
  }

  function bell(ctx, cx, cy, size = 28, t = 0, o = {}) {
    const ring = Math.sin(t * 9) * 0.26 * Math.max(0, Math.sin(t * 2.2))
    ctx.save()
    ctx.translate(cx, cy - size * 0.2)
    ctx.rotate(ring)
    ctx.beginPath()
    ctx.moveTo(-size * 0.45, size * 0.4)
    ctx.quadraticCurveTo(-size * 0.35, -size * 0.38, 0, -size * 0.38)
    ctx.quadraticCurveTo(size * 0.35, -size * 0.38, size * 0.45, size * 0.4)
    ctx.closePath()
    ctx.strokeStyle = o.color || PALETTE.amber
    ctx.lineWidth = 2.4
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(0, size * 0.52, size * 0.11, 0, Math.PI * 2)
    ctx.fillStyle = PALETTE.signal
    ctx.fill()
    ctx.restore()
  }

  function heart(ctx, cx, cy, size = 28, t = 0, o = {}) {
    const beat = 1 + 0.16 * Math.pow(Math.max(0, Math.sin(t * 4.5)), 4)
    ctx.save()
    ctx.translate(cx, cy + 4)
    ctx.scale((size / 18) * beat, (size / 18) * beat)
    ctx.beginPath()
    ctx.moveTo(0, 8)
    ctx.bezierCurveTo(-14, -3, -14, -13, -6, -13)
    ctx.bezierCurveTo(-2, -13, 0, -9, 0, -6)
    ctx.bezierCurveTo(0, -9, 2, -13, 6, -13)
    ctx.bezierCurveTo(14, -13, 14, -3, 0, 8)
    ctx.closePath()
    ctx.fillStyle = o.color || PALETTE.signal
    ctx.fill()
    ctx.restore()
  }

  function sun(ctx, cx, cy, size = 28, t = 0, o = {}) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(t * 0.7)
    ctx.beginPath()
    ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2)
    ctx.fillStyle = o.color || PALETTE.amber
    ctx.fill()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * size * 0.48, Math.sin(a) * size * 0.48)
      ctx.lineTo(Math.cos(a) * size * 0.68, Math.sin(a) * size * 0.68)
      ctx.strokeStyle = o.color || PALETTE.amber
      ctx.lineWidth = 2.4
      ctx.lineCap = "round"
      ctx.stroke()
    }
    ctx.restore()
  }

  function weatherRain(ctx, cx, cy, size = 28, t = 0, o = {}) {
    ctx.save()
    ctx.translate(cx, cy - 4)
    ctx.beginPath()
    ctx.arc(-size * 0.28, 0, size * 0.26, 0, Math.PI * 2)
    ctx.arc(0, -size * 0.14, size * 0.34, 0, Math.PI * 2)
    ctx.arc(size * 0.3, 0, size * 0.24, 0, Math.PI * 2)
    ctx.fillStyle = PALETTE.inkSecondary
    ctx.fill()

    for (let i = 0; i < 3; i++) {
      const fall = ((t * 1.4 + i * 0.33) % 1) * 16
      const rx = -size * 0.24 + i * size * 0.24
      const ry = size * 0.3 + fall
      ctx.beginPath()
      ctx.moveTo(rx, ry)
      ctx.lineTo(rx - 3, ry + 7)
      ctx.strokeStyle = PALETTE.cyan
      ctx.lineWidth = 2.2
      ctx.lineCap = "round"
      ctx.stroke()
    }
    ctx.restore()
  }

  function loadingLoop(ctx, cx, cy, size = 28, t = 0, o = {}) {
    const start = t * 3.6
    const sweep = Math.PI * (0.45 + 0.45 * (Math.sin(t * 2.5) + 1))
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, size * 0.52, 0, Math.PI * 2)
    ctx.strokeStyle = PALETTE.border
    ctx.lineWidth = 3
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(cx, cy, size * 0.52, start, start + sweep)
    ctx.strokeStyle = o.color || PALETTE.cyan
    ctx.lineWidth = 3.2
    ctx.lineCap = "round"
    ctx.stroke()
    ctx.restore()
  }

  function activity(ctx, cx, cy, size = 28, t = 0, o = {}) {
    const w = size * 2.2
    const phase = (t * 1.1) % 1
    ctx.save()
    ctx.beginPath()
    const pts = [
      [-w * 0.5, 0],
      [-w * 0.25, 0],
      [-w * 0.12, -size * 0.55],
      [w * 0.05, size * 0.5],
      [w * 0.2, -size * 0.22],
      [w * 0.32, 0],
      [w * 0.5, 0],
    ]
    for (let i = 0; i < pts.length; i++) {
      const px = cx + pts[i][0]
      const py = cy + pts[i][1]
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.strokeStyle = PALETTE.borderStrong
    ctx.lineWidth = 2.2
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.stroke()

    // Traveling pulse dot
    const segIdx = Math.min(pts.length - 2, Math.floor(phase * (pts.length - 1)))
    const segFrac = phase * (pts.length - 1) - segIdx
    const dx = lerp(pts[segIdx][0], pts[segIdx + 1][0], segFrac)
    const dy = lerp(pts[segIdx][1], pts[segIdx + 1][1], segFrac)
    ctx.beginPath()
    ctx.arc(cx + dx, cy + dy, 3.8, 0, Math.PI * 2)
    ctx.fillStyle = o.color || PALETTE.lime
    ctx.fill()
    ctx.restore()
  }

  // =========================================================================
  // 5. AI THINKING & MOTION LOADERS
  // =========================================================================

  function thinkingPill(ctx, cx, cy, t = 0, o = {}) {
    const w = o.w || 160
    const h = o.h || 38
    ctx.save()
    rrect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.lineWidth = 1.4
    ctx.strokeStyle = PALETTE.borderStrong
    ctx.stroke()

    for (let i = 0; i < 3; i++) {
      const bounce = Math.sin(t * 6 - i * 0.9) * 3.5
      const alpha = 0.45 + 0.55 * ((Math.sin(t * 6 - i * 0.9) + 1) * 0.5)
      ctx.beginPath()
      ctx.arc(cx - 46 + i * 11, cy + bounce * 0.6, 3.2, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.cyan
      ctx.globalAlpha = alpha
      ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.font = fontSpec(600, 12, "mono")
    ctx.textAlign = "left"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(o.label || "Thinking...", cx - 12, cy + 1)
    ctx.restore()
  }

  function aiChat(ctx, x, y, w = 220, h = 110, t = 0, o = {}) {
    const p = (t * 0.45) % 1
    const showReply = p > 0.25
    ctx.save()
    // User prompt bubble
    rrect(ctx, x + w * 0.34, y + 8, w * 0.6, 28, 8)
    ctx.fillStyle = PALETTE.signal
    ctx.fill()
    ctx.font = fontSpec(600, 10.5, "mono")
    ctx.textAlign = "left"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.bg
    ctx.fillText("Render 9:16 hook", x + w * 0.38, y + 22)

    if (showReply) {
      rrect(ctx, x + 8, y + 46, w * 0.72, 46, 8)
      ctx.fillStyle = PALETTE.panel
      ctx.fill()
      ctx.strokeStyle = PALETTE.borderStrong
      ctx.lineWidth = 1.2
      ctx.stroke()

      const reveal = clamp((p - 0.25) / 0.5)
      ctx.fillStyle = PALETTE.cyan
      ctx.fillRect(x + 18, y + 58, lerp(8, w * 0.56, reveal), 5)
      ctx.fillStyle = PALETTE.inkSecondary
      ctx.fillRect(x + 18, y + 70, lerp(4, w * 0.42, clamp(reveal * 1.4 - 0.3)), 5)
    }
    ctx.restore()
  }

  function streamMarkdown(ctx, x, y, w = 210, h = 100, t = 0, o = {}) {
    const p = (t * 0.5) % 1
    const chars = Math.floor(lerp(4, 34, clamp(p / 0.8)))
    const sample = "# Code Motion\n`draw(ctx, W, H, t)`"
    const sliced = sample.slice(0, chars).split("\n")

    ctx.save()
    rrect(ctx, x, y, w, h, 6)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.strokeStyle = PALETTE.border
    ctx.lineWidth = 1.2
    ctx.stroke()

    ctx.font = fontSpec(700, 13, "mono")
    ctx.textAlign = "left"
    ctx.textBaseline = "top"
    ctx.fillStyle = PALETTE.cyan
    ctx.fillText(sliced[0] || "", x + 12, y + 14)

    if (sliced[1] !== undefined) {
      ctx.font = fontSpec(600, 11, "mono")
      ctx.fillStyle = PALETTE.lime
      ctx.fillText(sliced[1], x + 12, y + 40)
    }

    // Blinking caret
    if (Math.sin(t * 9) > 0) {
      const activeLine = sliced[sliced.length - 1] || ""
      const caretX = x + 12 + Math.min(w - 28, activeLine.length * 7)
      const caretY = sliced.length > 1 ? y + 39 : y + 13
      ctx.fillStyle = PALETTE.signal
      ctx.fillRect(caretX, caretY, 6, 14)
    }
    ctx.restore()
  }

  function shimmerButton(ctx, cx, cy, w = 152, h = 40, t = 0, o = {}) {
    const sweep = ((t * 0.7) % 1) * (w + 80) - 40
    ctx.save()
    rrect(ctx, cx - w / 2, cy - h / 2, w, h, 6)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.lineWidth = 1.4
    ctx.strokeStyle = PALETTE.violet
    ctx.stroke()

    ctx.save()
    ctx.clip()
    const grad = ctx.createLinearGradient(cx - w / 2 + sweep - 26, cy, cx - w / 2 + sweep + 26, cy)
    grad.addColorStop(0, "rgba(167, 139, 250, 0)")
    grad.addColorStop(0.5, "rgba(167, 139, 250, 0.45)")
    grad.addColorStop(1, "rgba(167, 139, 250, 0)")
    ctx.fillStyle = grad
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h)
    ctx.restore()

    ctx.font = fontSpec(700, 12, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(o.label || "AI GENERATE", cx, cy + 1)
    ctx.restore()
  }

  function springToggle(ctx, cx, cy, t = 0, o = {}) {
    const on = Math.floor(t * 0.75) % 2 === 1
    const prog = easeOutBack(clamp(((t * 0.75) % 1) / 0.35))
    const pos = on ? prog : 1 - prog
    const w = 68
    const h = 34

    ctx.save()
    rrect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
    ctx.fillStyle = pos > 0.5 ? PALETTE.lime : PALETTE.borderStrong
    ctx.fill()

    const kx = lerp(cx - w / 2 + h / 2, cx + w / 2 - h / 2, pos)
    ctx.beginPath()
    ctx.arc(kx, cy, h * 0.36, 0, Math.PI * 2)
    ctx.fillStyle = PALETTE.bg
    ctx.fill()
    ctx.restore()
  }

  function autoReorder(ctx, x, y, w = 200, h = 104, t = 0, o = {}) {
    const cycle = (t * 0.55) % 1
    const flip = cycle > 0.45 ? easeInOutCubic(clamp((cycle - 0.45) / 0.35)) : 0
    const rowH = 22
    const rows = [
      { label: "01. HOOK", color: PALETTE.signal, from: 0, to: 1 },
      { label: "02. DEMO", color: PALETTE.cyan, from: 1, to: 0 },
      { label: "03. OFFER", color: PALETTE.lime, from: 2, to: 2 },
    ]

    ctx.save()
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]
      const slot = lerp(r.from, r.to, flip)
      const ry = y + 10 + slot * (rowH + 8)
      rrect(ctx, x + 10, ry, w - 20, rowH, 4)
      ctx.fillStyle = PALETTE.panel
      ctx.fill()
      ctx.strokeStyle = r.color
      ctx.lineWidth = 1.2
      ctx.stroke()

      ctx.font = fontSpec(600, 10.5, "mono")
      ctx.textAlign = "left"
      ctx.textBaseline = "middle"
      ctx.fillStyle = PALETTE.ink
      ctx.fillText(r.label, x + 20, ry + rowH / 2 + 1)
    }
    ctx.restore()
  }

  function orbitRing(ctx, cx, cy, r = 32, t = 0, o = {}) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.strokeStyle = PALETTE.borderStrong
    ctx.lineWidth = 1.5
    ctx.stroke()

    for (let i = 0; i < 4; i++) {
      const a = t * 2.6 + (i * Math.PI) / 2
      const ox = cx + Math.cos(a) * r
      const oy = cy + Math.sin(a) * r
      ctx.beginPath()
      ctx.arc(ox, oy, i === 0 ? 5 : 3.2, 0, Math.PI * 2)
      ctx.fillStyle = i === 0 ? PALETTE.signal : PALETTE.cyan
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(cx, cy, 8, 0, Math.PI * 2)
    ctx.fillStyle = PALETTE.amber
    ctx.fill()
    ctx.restore()
  }

  // =========================================================================
  // 6. CURSOR EFFECTS
  // =========================================================================

  function trail(ctx, x, y, w = 220, h = 110, t = 0, o = {}) {
    const cx = x + w / 2
    const cy = y + h / 2
    const count = 8

    ctx.save()
    for (let i = count - 1; i >= 0; i--) {
      const tt = t - i * 0.045
      const px = cx + Math.cos(tt * 2.2) * (w * 0.3)
      const py = cy + Math.sin(tt * 3.4) * (h * 0.25)
      ctx.globalAlpha = 1 - i / count
      ctx.beginPath()
      ctx.arc(px, py, lerp(5.5, 1.5, i / count), 0, Math.PI * 2)
      ctx.fillStyle = i % 2 === 0 ? PALETTE.cyan : PALETTE.signal
      ctx.fill()
    }
    ctx.globalAlpha = 1
    const hx = cx + Math.cos(t * 2.2) * (w * 0.3)
    const hy = cy + Math.sin(t * 3.4) * (h * 0.25)
    drawPointer(ctx, hx, hy, 1, PALETTE.ink)
    ctx.restore()
  }

  function embers(ctx, x, y, w = 220, h = 110, t = 0, o = {}) {
    const cx = x + w / 2 + Math.cos(t * 1.9) * (w * 0.24)
    const cy = y + h / 2 + Math.sin(t * 2.7) * (h * 0.2)
    ctx.save()
    for (let i = 0; i < 12; i++) {
      const life = ((t * 1.4 + i / 12) % 1)
      const ox = (seededUnit("ember-x", i) - 0.5) * 28
      const oy = life * 32
      ctx.globalAlpha = 1 - life
      ctx.beginPath()
      ctx.arc(cx + ox, cy + oy, lerp(3.4, 0.8, life), 0, Math.PI * 2)
      ctx.fillStyle = i % 2 === 0 ? PALETTE.signal : PALETTE.amber
      ctx.fill()
    }
    ctx.globalAlpha = 1
    drawPointer(ctx, cx, cy, 0.95, PALETTE.ink)
    ctx.restore()
  }

  function clickBurst(ctx, x, y, w = 220, h = 110, t = 0, o = {}) {
    const cx = x + w / 2
    const cy = y + h / 2
    const p = (t * 0.9) % 1
    const rad = easeOutCubic(p) * 34

    ctx.save()
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      ctx.globalAlpha = 1 - p
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * rad * 0.45, cy + Math.sin(a) * rad * 0.45)
      ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad)
      ctx.strokeStyle = i % 2 === 0 ? PALETTE.cyan : PALETTE.lime
      ctx.lineWidth = 2
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    drawPointer(ctx, cx, cy, 0.95, PALETTE.ink)
    ctx.restore()
  }

  function magnetTarget(ctx, x, y, w = 220, h = 110, t = 0, o = {}) {
    const cx = x + w / 2
    const cy = y + h / 2
    const px = cx + Math.cos(t * 2.1) * (w * 0.25)
    const py = cy + Math.sin(t * 2.1) * (h * 0.22)

    ctx.save()
    rrect(ctx, lerp(cx, px, 0.22) - 42, lerp(cy, py, 0.22) - 16, 84, 32, 6)
    ctx.strokeStyle = PALETTE.cyan
    ctx.lineWidth = 1.6
    ctx.stroke()
    drawPointer(ctx, px, py, 0.95, PALETTE.ink)
    ctx.restore()
  }

  function followerRing(ctx, x, y, w = 220, h = 110, t = 0, o = {}) {
    const cx = x + w / 2
    const cy = y + h / 2
    const tx = cx + Math.cos(t * 2.0) * (w * 0.26)
    const ty = cy + Math.sin(t * 2.6) * (h * 0.22)
    const rx = cx + Math.cos((t - 0.14) * 2.0) * (w * 0.26)
    const ry = cy + Math.sin((t - 0.14) * 2.6) * (h * 0.22)

    ctx.save()
    ctx.beginPath()
    ctx.arc(rx, ry, 16, 0, Math.PI * 2)
    ctx.strokeStyle = PALETTE.signal
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(tx, ty, 3.5, 0, Math.PI * 2)
    ctx.fillStyle = PALETTE.ink
    ctx.fill()
    ctx.restore()
  }

  function adaptiveDock(ctx, x, y, w = 220, h = 110, t = 0, o = {}) {
    const cx = x + w / 2
    const cy = y + h / 2
    const cycle = (t * 0.65) % 1
    const snap = easeInOutCubic(Math.sin(cycle * Math.PI))
    const px = lerp(cx - 48, cx, snap)
    const py = lerp(cy + 22, cy, snap)

    ctx.save()
    rrect(ctx, cx - 54, cy - 16, 108, 32, 6)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.strokeStyle = snap > 0.7 ? PALETTE.cyan : PALETTE.borderStrong
    ctx.lineWidth = 1.4
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(px, py, lerp(8, 17, snap), 0, Math.PI * 2)
    ctx.fillStyle = "rgba(56, 189, 248, 0.28)"
    ctx.fill()
    ctx.restore()
  }

  function inputRipple(ctx, x, y, w = 220, h = 110, t = 0, o = {}) {
    const cx = x + w / 2
    const cy = y + h / 2
    const p = (t * 1.1) % 1

    ctx.save()
    for (let i = 0; i < 2; i++) {
      const rp = (p + i * 0.5) % 1
      ctx.globalAlpha = 1 - rp
      ctx.beginPath()
      ctx.arc(cx, cy, lerp(6, 36, rp), 0, Math.PI * 2)
      ctx.strokeStyle = i === 0 ? PALETTE.lime : PALETTE.cyan
      ctx.lineWidth = 2
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    rrect(ctx, cx - 18, cy + 16, 36, 16, 3)
    ctx.fillStyle = PALETTE.panel
    ctx.fill()
    ctx.font = fontSpec(700, 9, "mono")
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = PALETTE.lime
    ctx.fillText("LMB", cx, cy + 24)
    ctx.restore()
  }

  function crosshairHud(ctx, x, y, w = 220, h = 110, t = 0, o = {}) {
    const px = x + w / 2 + Math.cos(t * 1.8) * (w * 0.22)
    const py = y + h / 2 + Math.sin(t * 2.5) * (h * 0.18)

    ctx.save()
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + 8, py)
    ctx.lineTo(x + w - 8, py)
    ctx.moveTo(px, y + 8)
    ctx.lineTo(px, y + h - 8)
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(px, py, 10, 0, Math.PI * 2)
    ctx.strokeStyle = PALETTE.signal
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()
  }

  function smearCaret(ctx, x, y, w = 220, h = 110, t = 0, o = {}) {
    const cycle = (t * 0.9) % 1
    const jump = easeOutCubic(Math.min(1, cycle * 2.2))
    const tail = easeOutCubic(clamp((cycle - 0.08) * 2.4))
    const x0 = x + 44
    const x1 = x + w - 52
    const headX = lerp(x0, x1, jump)
    const tailX = lerp(x0, x1, tail)
    const cy = y + h / 2 - 9

    ctx.save()
    ctx.fillStyle = "rgba(184, 255, 59, 0.35)"
    ctx.beginPath()
    ctx.moveTo(Math.min(headX, tailX), cy)
    ctx.lineTo(Math.max(headX, tailX) + 9, cy)
    ctx.lineTo(Math.max(headX, tailX) + 9, cy + 18)
    ctx.lineTo(Math.min(headX, tailX), cy + 18)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = PALETTE.lime
    ctx.fillRect(headX, cy, 9, 18)
    ctx.restore()
  }

  // =========================================================================
  // PREVIEW DISPATCHER (47 RESOURCES)
  // =========================================================================

  function drawPreview(ctx, previewId, w = 320, h = 180, t = 0, o = {}) {
    const cx = w / 2
    const cy = h / 2

    ctx.save()
    ctx.fillStyle = o.bg || PALETTE.bg
    ctx.fillRect(0, 0, w, h)

    switch (previewId) {
      case "galaxy":
        arrowSlide(ctx, cx, cy, 152, 42, t, o)
        break
      case "interior":
        likeBurst(ctx, cx, cy, t, o)
        break
      case "smoothui":
        holdRing(ctx, cx, cy, 30, t, o)
        break
      case "awesome":
        press3D(ctx, cx, cy, 138, 40, t, o)
        break
      case "rewards":
        confettiTrigger(ctx, cx, cy + 8, 128, 36, t, o)
        break
      case "magnetic":
        magnetic(ctx, cx, cy, 126, 38, t, o)
        break
      case "hover":
        wobble(ctx, cx, cy, 128, 38, t, o)
        break
      case "handbook":
        loadingStates(ctx, cx, cy, 148, 40, t, o)
        break
      case "number-flow":
        rollingDigits(ctx, cx, cy, "$39.00", t, o)
        break
      case "countup":
        countUp(ctx, cx, cy, 0, 14800, t, { suffix: " views" })
        break
      case "react-countup":
        countUp(ctx, cx, cy, 1200, 9640, t, { suffix: "" })
        break
      case "use-count-up":
        countUp(ctx, cx, cy, 0, 100, t, { suffix: "%" })
        break
      case "react-flip-numbers":
        flipCard(ctx, cx - 34, cy, "0", t, { w: 54, h: 64 })
        flipCard(ctx, cx + 34, cy, "7", t + 0.25, { w: 54, h: 64 })
        break
      case "pqina":
        flipCard(ctx, cx - 36, cy, "1", t, { w: 56, h: 66 })
        flipCard(ctx, cx + 36, cy, "8", t + 0.15, { w: 56, h: 66 })
        break
      case "flipclock":
        flipCard(ctx, cx - 34, cy, "2", t, { w: 52, h: 62 })
        flipCard(ctx, cx + 34, cy, "4", t + 0.35, { w: 52, h: 62 })
        break
      case "native":
        rollingDigits(ctx, cx, cy, "1.42e4", t, { fontSize: 28, color: PALETTE.cyan })
        break
      case "fancy":
        wordRotate(ctx, cx, cy, ["DETERMINISTIC", "MOTION", "60 FPS"], t, o)
        break
      case "basement":
        layeredDisplay(ctx, cx, cy, "ZER0TH", t, o)
        break
      case "rough":
        sketchReveal(ctx, cx, cy, "ROUGH.JS", t, o)
        break
      case "figlet":
        asciiBanner(ctx, cx, cy, ["CODE", "60FPS", "MP4"], t, o)
        break
      case "opentype":
        glyphOutline(ctx, cx, cy, "A", t, o)
        break
      case "troika":
        extruded3D(ctx, cx, cy, "3D TEXT", t, o)
        break
      case "paper":
        waveWarp(ctx, cx, cy, "PAPER.JS", t, o)
        break
      case "fontsource":
        variableWeight(ctx, cx, cy, "Variable", t, o)
        break
      case "lucide":
      case "lucide-loader":
        sparkles(ctx, cx, cy, 28, t, o)
        break
      case "itshover":
        rocket(ctx, cx, cy, 28, t, o)
        break
      case "animateicons":
        bell(ctx, cx, cy, 28, t, o)
        break
      case "heroicons":
        heart(ctx, cx, cy, 28, t, o)
        break
      case "moving":
        sun(ctx, cx, cy, 28, t, o)
        break
      case "meteocons":
        weatherRain(ctx, cx, cy, 28, t, o)
        break
      case "line-md":
        loadingLoop(ctx, cx, cy, 28, t, o)
        break
      case "useanimations":
        activity(ctx, cx, cy, 28, t, o)
        break
      case "chat":
        aiChat(ctx, cx - 105, cy - 52, 210, 104, t, o)
        break
      case "markdown":
        streamMarkdown(ctx, cx - 105, cy - 48, 210, 96, t, o)
        break
      case "button":
        shimmerButton(ctx, cx, cy, 152, 40, t, o)
        break
      case "toggle":
        springToggle(ctx, cx, cy, t, o)
        break
      case "reorder":
        autoReorder(ctx, cx - 100, cy - 52, 200, 104, t, o)
        break
      case "orbit":
        orbitRing(ctx, cx, cy, 30, t, o)
        break
      case "embers":
        embers(ctx, 16, 12, w - 32, h - 24, t, o)
        break
      case "burst":
        clickBurst(ctx, 16, 12, w - 32, h - 24, t, o)
        break
      case "magnet":
        magnetTarget(ctx, 16, 12, w - 32, h - 24, t, o)
        break
      case "follower":
        followerRing(ctx, 16, 12, w - 32, h - 24, t, o)
        break
      case "dock":
        adaptiveDock(ctx, 16, 12, w - 32, h - 24, t, o)
        break
      case "selection":
        inputRipple(ctx, 16, 12, w - 32, h - 24, t, o)
        break
      case "crosshair":
        crosshairHud(ctx, 16, 12, w - 32, h - 24, t, o)
        break
      case "smear":
        smearCaret(ctx, 16, 12, w - 32, h - 24, t, o)
        break
      default:
        thinkingPill(ctx, cx, cy, t, o)
        break
    }

    ctx.restore()
  }

  window.MOTION_KIT = {
    collections: COLLECTIONS,
    palette: PALETTE,
    button: {
      arrowSlide,
      likeBurst,
      holdRing,
      press3D,
      confettiTrigger,
      magnetic,
      wobble,
      loadingStates,
    },
    number: {
      rollingDigits,
      countUp,
      flipCard,
    },
    text: {
      wordRotate,
      layeredDisplay,
      sketchReveal,
      asciiBanner,
      glyphOutline,
      extruded3D,
      waveWarp,
      variableWeight,
    },
    icon: {
      sparkles,
      rocket,
      bell,
      heart,
      sun,
      weatherRain,
      loadingLoop,
      activity,
    },
    loader: {
      thinkingPill,
      aiChat,
      streamMarkdown,
      shimmerButton,
      springToggle,
      autoReorder,
      orbitRing,
    },
    cursor: {
      trail,
      embers,
      clickBurst,
      magnetTarget,
      followerRing,
      adaptiveDock,
      inputRipple,
      crosshairHud,
      smearCaret,
    },
    drawPreview,
  }
})()
