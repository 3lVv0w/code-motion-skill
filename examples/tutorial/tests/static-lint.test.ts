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

  test("all 6 canonical built-in videos pass lintProjectStatic with 0 errors", () => {
    const canonicalIds = ["tutorial", "launch", "asia-gdp-map", "megacity-race", "orbit-firsts", "suez-story"]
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
