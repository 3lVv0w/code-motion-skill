import { describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { buildPreflightPlan } from "../scripts/preflight"
import { formatStaticLintReport, lintProjectStatic } from "../scripts/static-lint"

const TUTORIAL_ROOT = resolve(import.meta.dir, "..")

describe("static-lint.ts & preflight plan", () => {
  test("passes cleanly for valid deterministic visuals.js + score.js with explicit lang", () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-static-ok-"))
    try {
      const dir = join(tmp, "good-demo")
      mkdirSync(dir, { recursive: true })
      writeFileSync(
        join(dir, "visuals.js"),
        `// Determinism comment mentioning Math.random() safely ignored
window.VIDEOS = window.VIDEOS || {};
const GRAPHEME = new Intl.Segmenter('th', { granularity: 'grapheme' });
const segs = [...GRAPHEME.segment('สวัสดีครับ')].map((g) => g.segment);
const shown = segs.slice(0, 3).join('');
window.VIDEOS['good-demo'] = {
  draw(ctx, W, H, t) {},
  duration: 20,
  lang: 'th',
};`
      )
      writeFileSync(
        join(dir, "score.js"),
        `window.VIDEOS['good-demo'].score = (k) => { k.sfx.pop(0.2); };`
      )

      const res = lintProjectStatic(dir, "good-demo")
      expect(res.ok).toBe(true)
      expect(res.errors).toHaveLength(0)
      expect(formatStaticLintReport(res)).toContain("0 errors")
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("flags invalid video ID, Math.random()/Date.now(), Thai character slicing, and missing lang", () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-static-bad-"))
    try {
      const dir = join(tmp, "bad_id")
      mkdirSync(dir, { recursive: true })
      writeFileSync(
        join(dir, "visuals.js"),
        `const n = Math.random();
const thai = 'วิดีโอแนะนำแอป';
const broken = thai.slice(0, 4);
const sub = someText.substring(0, 2);
window.VIDEOS['bad_id'] = { draw() {}, duration: 10, lang: 'th' };`
      )
      writeFileSync(
        join(dir, "score.js"),
        `const ts = Date.now();`
      )

      const res = lintProjectStatic(dir, "bad_id")
      expect(res.ok).toBe(false)
      const rules = res.errors.map((e) => e.rule)
      expect(rules).toContain("valid-video-id")
      expect(rules).toContain("no-nondeterministic-rng")
      expect(rules).toContain("no-thai-char-slice")
      expect(res.errors.filter((e) => e.rule === "no-nondeterministic-rng")).toHaveLength(2)
      expect(res.errors.filter((e) => e.rule === "no-thai-char-slice")).toHaveLength(2)

      // Missing lang check
      const noLangDir = join(tmp, "no-lang")
      mkdirSync(noLangDir, { recursive: true })
      writeFileSync(
        join(noLangDir, "visuals.js"),
        `window.VIDEOS = window.VIDEOS || {};
window.VIDEOS['no-lang'] = { draw() {}, duration: 10 };`
      )
      const noLangRes = lintProjectStatic(noLangDir, "no-lang")
      expect(noLangRes.ok).toBe(false)
      expect(noLangRes.errors.map((e) => e.rule)).toEqual(["explicit-lang"])
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("supports inline and preceding-line code-motion-ignore escape hatches", () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-static-ignore-"))
    try {
      const dir = join(tmp, "bad_ignored")
      mkdirSync(dir, { recursive: true })
      writeFileSync(
        join(dir, "visuals.js"),
        `// code-motion-ignore valid-video-id
const a = Math.random(); // code-motion-ignore no-nondeterministic-rng
// code-motion-ignore no-thai-char-slice
const b = 'สวัสดี'.slice(0, 2);
// code-motion-ignore explicit-lang
window.VIDEOS['bad_ignored'] = { draw() {}, duration: 10 };`
      )
      const res = lintProjectStatic(dir, "bad_ignored")
      expect(res.ok).toBe(true)
      expect(res.errors).toHaveLength(0)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("does not false-positive on English text slices or Bezier/array slices", () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-static-en-"))
    try {
      const dir = join(tmp, "en-demo")
      mkdirSync(dir, { recursive: true })
      writeFileSync(
        join(dir, "visuals.js"),
        `const typed = line.slice(0, n);
const curve = bez([0, 0], [10, 10], [20, 20], [30, 30], 60).slice(10, 57);
window.VIDEOS['en-demo'] = { draw() {}, duration: 15, lang: 'en' };`
      )
      const res = lintProjectStatic(dir, "en-demo")
      expect(res.ok).toBe(true)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("allows LAYOUT.wrap(...).slice and fallback array slices in Thai visuals while catching raw string slice", () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-static-th-arrays-"))
    try {
      const goodDir = join(tmp, "th-arrays-ok")
      mkdirSync(goodDir, { recursive: true })
      writeFileSync(
        join(goodDir, "visuals.js"),
        `const wrapped = window.LAYOUT.wrap(ctx, raw, maxW).slice(0, maxLines);
;(scene.bullets || []).slice(0, 2).forEach((b) => b);
const mapped = rows.map((r) => r.label).slice(0, 3);
window.VIDEOS['th-arrays-ok'] = { draw() {}, duration: 20, lang: 'th' };`
      )
      const okRes = lintProjectStatic(goodDir, "th-arrays-ok")
      expect(okRes.errors).toEqual([])
      expect(okRes.ok).toBe(true)

      const badDir = join(tmp, "th-str-bad")
      mkdirSync(badDir, { recursive: true })
      writeFileSync(
        join(badDir, "visuals.js"),
        `const raw = 'ภาษาไทย';
const broken = raw.slice(0, 4);
const brokenSplit = raw.split(\`\`).slice(0, 4);
window.VIDEOS['th-str-bad'] = { draw() {}, duration: 20, lang: 'th' };`
      )
      const badRes = lintProjectStatic(badDir, "th-str-bad")
      expect(badRes.ok).toBe(false)
      expect(badRes.errors.map((e) => e.rule)).toEqual(["no-thai-char-slice", "no-thai-char-slice"])
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("resolves delegated lang from sibling *-shared factory and accepts rendered compilation movies", () => {
    const tmp = mkdtempSync(join(tmpdir(), "cm-static-shared-"))
    try {
      const sharedDir = join(tmp, "demo-shared")
      const epOkDir = join(tmp, "demo-ep01")
      const epNoLangDir = join(tmp, "demo-ep02")
      const movieDir = join(tmp, "demo-movie")
      const draftNoVisualsDir = join(tmp, "demo-draft")
      mkdirSync(sharedDir, { recursive: true })
      mkdirSync(epOkDir, { recursive: true })
      mkdirSync(epNoLangDir, { recursive: true })
      mkdirSync(join(movieDir, "out"), { recursive: true })
      mkdirSync(join(draftNoVisualsDir, "out"), { recursive: true })

      writeFileSync(
        join(sharedDir, "engine.js"),
        `window.DEMO_ENGINE = { register(id) { window.VIDEOS[id] = { draw() {}, duration: 20, lang: 'th' }; } };`
      )
      writeFileSync(
        join(sharedDir, "nolang-engine.js"),
        `window.NOLANG_ENGINE = { register(id) { window.VIDEOS[id] = { draw() {}, duration: 20 }; } };`
      )
      writeFileSync(join(epOkDir, "visuals.js"), `window.DEMO_ENGINE.register('demo-ep01');`)
      writeFileSync(join(epNoLangDir, "visuals.js"), `window.NOLANG_ENGINE.register('demo-ep02');`)
      writeFileSync(join(movieDir, "out", "demo-movie.mp4"), "FAKE_MP4")
      writeFileSync(join(draftNoVisualsDir, "out", "demo-draft.mp4"), "FAKE_MP4")

      expect(lintProjectStatic(epOkDir, "demo-ep01").ok).toBe(true)
      const noLangRes = lintProjectStatic(epNoLangDir, "demo-ep02")
      expect(noLangRes.ok).toBe(false)
      expect(noLangRes.errors.map((e) => e.rule)).toEqual(["explicit-lang"])

      const epDollarDir = join(tmp, "demo-ep03")
      mkdirSync(epDollarDir, { recursive: true })
      writeFileSync(
        join(sharedDir, "dollar-engine.js"),
        `window.$ENGINE = { register(id) { window.VIDEOS[id] = { draw() {}, duration: 20, lang: 'en' }; } };`
      )
      writeFileSync(join(epDollarDir, "visuals.js"), `window.$ENGINE.register('demo-ep03');`)
      expect(lintProjectStatic(epDollarDir, "demo-ep03").ok).toBe(true)

      expect(lintProjectStatic(movieDir, "demo-movie").ok).toBe(true)
      expect(lintProjectStatic(draftNoVisualsDir, "demo-draft").ok).toBe(false)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("all 7 canonical built-in videos pass lintProjectStatic with 0 errors", () => {
    const canonicalIds = [
      "tutorial",
      "launch",
      "asia-gdp-map",
      "megacity-race",
      "orbit-firsts",
      "suez-story",
      "voyager-pale-blue-dot",
    ]
    for (const id of canonicalIds) {
      const dir = join(TUTORIAL_ROOT, "src", "videos", id)
      const res = lintProjectStatic(dir, id)
      expect(res.errors).toEqual([])
      expect(res.ok).toBe(true)
    }
  })

  test("buildPreflightPlan infers aspect flags and strips suffixes cleanly", () => {
    const sq = buildPreflightPlan({ id: "tutorial-square", platforms: "yt,ig" })
    expect(sq.baseId).toBe("tutorial")
    expect(sq.inferredAspect).toBe("1:1")
    expect(sq.verifyArgs).toEqual(["tutorial", "--skip-static"])
    expect(sq.lintStillsArgs).toEqual(["tutorial", "--aspect", "1:1"])
    expect(sq.lintPolicyArgs).toEqual(["tutorial", "--square", "--platforms", "yt,ig"])

    const wide = buildPreflightPlan({ id: "launch", aspect: "16:9", strict: true })
    expect(wide.lintPolicyArgs).toEqual(["launch", "--landscape", "--strict"])
  })
})
