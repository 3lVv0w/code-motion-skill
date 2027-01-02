import { describe, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  buildBlenderCommand,
  buildBlenderEncodeArgs,
  hashBlenderRequest,
  parseBlenderManifest,
  resolveBlenderBinary,
  resolveBlenderScene,
  resolveSafeSceneFile,
  resolveScenesSpecPath,
  sanitizeClipName,
} from "../scripts/blender"
import {
  buildBeatMarkers,
  buildFfmpegIngestArgs,
  detectImageSequence,
  formatMarkersAsEdl,
  formatTimecode,
  probeVideoMedia,
  resolveTargetDimensions,
} from "../scripts/ingest-3d"
import { syncProjectAssetsToPublic } from "../scripts/project-paths"
import { loadTimingTableFromSource, loadVideoTimingTable } from "../scripts/timing-loader"
import { partitionClipsByLayer, type VideoClip } from "../src/lib/clips"

const TUTORIAL_ROOT = resolve(import.meta.dir, "..")

describe("hybrid 3D animation pipeline (Blender & Unreal ingest)", () => {
  test("partitionClipsByLayer splits background and foreground clips while preserving order", () => {
    const clips: VideoClip[] = [
      { src: "3d/a/bg1.mp4", from: 0, duration: 3 },
      { src: "3d/a/fg1.webm", from: 1, duration: 2, layer: "foreground", blendMode: "screen" },
      { src: "3d/a/bg2.mp4", from: 3, duration: 4, layer: "background" },
      { src: "3d/a/fg2.webm", from: 4, duration: 2, layer: "foreground" },
    ]
    const partitioned = partitionClipsByLayer(clips)
    expect(partitioned.background.map((c) => c.src)).toEqual(["3d/a/bg1.mp4", "3d/a/bg2.mp4"])
    expect(partitioned.foreground.map((c) => c.src)).toEqual(["3d/a/fg1.webm", "3d/a/fg2.webm"])
    expect(partitioned.foreground[0]?.blendMode).toBe("screen")
  })

  test("loadVideoTimingTable loads tracked timing.js and isolated shift() beats", () => {
    const loaded = loadVideoTimingTable(TUTORIAL_ROOT, "asia-gdp-map", null)
    expect(loaded).not.toBeNull()
    expect(loaded!.beats.length).toBe(4)
    expect(loaded!.B.globe?.start).toBe(0)
    expect(loaded!.B.tour?.start).toBe(7)
    expect(loaded!.duration).toBe(24)

    const beatsCode = readFileSync(join(TUTORIAL_ROOT, "src/lib/beats.js"), "utf8")
    const customTiming = `
      ;(function () {
        const timing = window.BEATS.table([
          { id: 'hook', len: 2.5, label: 'HOOK' },
          { id: 'reveal', len: 4.5, label: 'REVEAL' },
        ])
        timing.shift('hook', 0.5)
        window.TIMING = { 'demo-3d': timing }
      })()
    `
    const shifted = loadTimingTableFromSource(beatsCode, customTiming, "demo-3d", "mem://timing.js")
    expect(shifted?.B.hook?.len).toBe(3)
    expect(shifted?.B.reveal?.start).toBe(3)
    expect(shifted?.duration).toBe(7.5)
  })

  test("sanitizeClipName, parseBlenderManifest, and resolveSafeSceneFile enforce safety checks", () => {
    expect(sanitizeClipName("hero-turntable_01")).toBe("hero-turntable_01")
    expect(() => sanitizeClipName("")).toThrow()
    expect(() => sanitizeClipName("../escape")).toThrow()
    expect(() => sanitizeClipName("bad/name")).toThrow()

    const parsed = parseBlenderManifest({
      defaults: { engine: "eevee", samples: 32 },
      clips: [
        { name: "intro", beat: "hook", scene: { preset: "product-turntable" } },
        { name: "overlay", format: "webm", layer: "foreground", blendMode: "screen", scene: { preset: "hero-orbit" } },
      ],
    })
    expect(parsed.clips).toHaveLength(2)
    expect(parsed.clips[0]?.format).toBe("mp4")
    expect(parsed.clips[1]?.layer).toBe("foreground")
    expect(parsed.clips[1]?.blendMode).toBe("screen")

    expect(() =>
      parseBlenderManifest({
        clips: [
          { name: "dup", scene: {} },
          { name: "dup", scene: {} },
        ],
      })
    ).toThrow(/duplicate/i)
    expect(() =>
      parseBlenderManifest({
        clips: [{ name: "bad", format: "avi", scene: {} }],
      })
    ).toThrow(/unsupported format/i)
    expect(() =>
      parseBlenderManifest({
        clips: [{ name: "badlayer", layer: "middle", scene: {} }],
      })
    ).toThrow(/unsupported layer/i)

    const temp = mkdtempSync(join(tmpdir(), "cm-safe-scene-"))
    try {
      mkdirSync(join(temp, "assets"), { recursive: true })
      const asset = join(temp, "assets/device.glb")
      writeFileSync(asset, "glb")
      expect(resolveSafeSceneFile(temp, "assets/device.glb", "asset")).toBe(
        realpathSync(asset)
      )
      expect(() => resolveSafeSceneFile(temp, "../outside.blend", "blendFile")).toThrow(/escapes/i)
      expect(() => resolveSafeSceneFile(temp, "/etc/passwd", "blendFile")).toThrow(/relative/i)
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
  })

  test("resolveBlenderScene binds timing beats, deep-merges camera/params, and adapts aspect dimensions", () => {
    const beatsCode = readFileSync(join(TUTORIAL_ROOT, "src/lib/beats.js"), "utf8")
    const timing = loadTimingTableFromSource(
      beatsCode,
      `window.TIMING = { 'demo-3d': window.BEATS.table([{ id: 'intro', len: 3.5 }, { id: 'explode', len: 5.0 }]) }`,
      "demo-3d",
      "mem://timing.js"
    )

    const defaults = {
      engine: "eevee",
      camera: { fov: 40, radius: 4.0 },
      params: { accentColor: "#38bdf8" },
    }

    const landscape = resolveBlenderScene(
      {
        name: "explode-shot",
        beat: "explode",
        format: "webm",
        scene: {
          preset: "product-turntable",
          camera: { radius: 5.2 },
          params: { metallic: 0.8 },
        },
      },
      defaults,
      "demo-3d",
      { timing, engineOverride: "cycles", samplesOverride: 96 }
    )
    expect(landscape.from).toBe(3.5)
    expect(landscape.duration).toBe(5)
    expect(landscape.scene.width).toBe(1280)
    expect(landscape.scene.height).toBe(720)
    expect(landscape.scene.fps).toBe(60)
    expect(landscape.scene.engine).toBe("cycles")
    expect(landscape.scene.samples).toBe(96)
    expect(landscape.scene.transparent).toBe(true)
    expect(landscape.scene.camera).toEqual({ fov: 40, radius: 5.2 })
    expect(landscape.scene.params).toEqual({ accentColor: "#38bdf8", metallic: 0.8 })

    const vertical = resolveBlenderScene(
      { name: "vert", scene: {} },
      {},
      "demo-3d-vertical"
    )
    expect(vertical.scene.width).toBe(1080)
    expect(vertical.scene.height).toBe(1920)

    const square = resolveBlenderScene(
      { name: "sq", scene: {} },
      { aspect: "16:9" },
      "demo-3d-square"
    )
    expect(square.scene.aspect).toBe("1:1")
    expect(square.scene.width).toBe(1080)
    expect(square.scene.height).toBe(1080)

    expect(() =>
      resolveBlenderScene({ name: "badbeat", beat: "missing", scene: {} }, {}, "demo-3d", { timing })
    ).toThrow(/unknown beat/i)
  })

  test("hashBlenderRequest is key-order invariant and invalidates on asset hash changes", () => {
    const h1 = hashBlenderRequest({ preset: "hero", camera: { radius: 4, fov: 35 } }, "mp4", {
      fileHashes: { asset: "aaa111" },
    })
    const h2 = hashBlenderRequest({ camera: { fov: 35, radius: 4 }, preset: "hero" }, "mp4", {
      fileHashes: { asset: "aaa111" },
    })
    const h3 = hashBlenderRequest({ preset: "hero", camera: { radius: 4, fov: 35 } }, "mp4", {
      fileHashes: { asset: "bbb222" },
    })
    expect(h1).toBe(h2)
    expect(h1).not.toBe(h3)
  })

  test("resolveBlenderBinary, buildBlenderCommand, and buildBlenderEncodeArgs build deterministic invocations", () => {
    const hit = resolveBlenderBinary("/custom/blender", {}, (p) => p === "/custom/blender", () => null)
    expect(hit.bin).toBe("/custom/blender")
    expect(hit.source).toBe("--bin")

    const envHit = resolveBlenderBinary(undefined, { BLENDER_BIN: "/env/blender" }, (p) => p === "/env/blender", () => null)
    expect(envHit.bin).toBe("/env/blender")
    expect(envHit.source).toBe("BLENDER_BIN")

    const missing = resolveBlenderBinary(undefined, {}, () => false, () => null)
    expect(missing.bin).toBeNull()
    expect(missing.searched.length).toBeGreaterThan(0)

    expect(
      buildBlenderCommand({
        bin: "/usr/bin/blender",
        bridgeScript: "/app/blender_bridge.py",
        specPath: "/tmp/spec.json",
        outDir: "/tmp/frames",
      })
    ).toEqual({
      cmd: "/usr/bin/blender",
      args: [
        "--background",
        "--factory-startup",
        "--python-exit-code",
        "1",
        "--python",
        "/app/blender_bridge.py",
        "--",
        "--spec",
        "/tmp/spec.json",
        "--out-dir",
        "/tmp/frames",
      ],
    })

    expect(
      buildBlenderCommand({
        bin: "blender",
        bridgeScript: "/app/blender_bridge.py",
        specPath: "/tmp/spec.json",
        outDir: "/tmp/frames",
        blendFile: "/proj/hero.blend",
        frame: 12,
      })
    ).toEqual({
      cmd: "blender",
      args: [
        "--background",
        "/proj/hero.blend",
        "--python-exit-code",
        "1",
        "--python",
        "/app/blender_bridge.py",
        "--",
        "--spec",
        "/tmp/spec.json",
        "--out-dir",
        "/tmp/frames",
        "--frame",
        "12",
      ],
    })

    const mp4Args = buildBlenderEncodeArgs({ framesDir: "/tmp/f", outPath: "/tmp/out.mp4", fps: 60, format: "mp4" })
    expect(mp4Args).toContain("libx264")
    expect(mp4Args).toContain("bt709")

    const webmArgs = buildBlenderEncodeArgs({
      framesDir: "/tmp/f",
      outPath: "/tmp/out.webm",
      fps: 60,
      format: "webm",
      transparent: true,
    })
    expect(webmArgs).toContain("libvpx-vp9")
    expect(webmArgs).toContain("yuva420p")
    expect(webmArgs).toContain("-auto-alt-ref")
  })

  test("resolveScenesSpecPath prioritizes aspect overrides and syncProjectAssetsToPublic syncs 3d/ excluding dotfiles", () => {
    const temp = mkdtempSync(join(tmpdir(), "cm-3d-sync-"))
    try {
      const tutorialRoot = join(temp, "examples/tutorial")
      const projectDir = join(temp, "projects/demo-3d")
      mkdirSync(join(tutorialRoot, "public"), { recursive: true })
      mkdirSync(join(projectDir, "3d/demo-3d"), { recursive: true })

      writeFileSync(join(projectDir, "scenes.json"), JSON.stringify({ clips: [{ name: "a", scene: {} }] }))
      writeFileSync(join(projectDir, "scenes-vertical.json"), JSON.stringify({ clips: [{ name: "b", scene: {} }] }))
      writeFileSync(join(projectDir, "scenes-square.json"), JSON.stringify({ clips: [{ name: "c", scene: {} }] }))
      writeFileSync(join(projectDir, "3d/demo-3d/hero.mp4"), "fake-3d-mp4")
      writeFileSync(join(projectDir, "3d/demo-3d/.blender-cache.json"), "{}")

      expect(resolveScenesSpecPath(tutorialRoot, "demo-3d", projectDir)).toBe(join(projectDir, "scenes.json"))
      expect(resolveScenesSpecPath(tutorialRoot, "demo-3d-vertical", projectDir)).toBe(
        join(projectDir, "scenes-vertical.json")
      )
      expect(resolveScenesSpecPath(tutorialRoot, "demo-3d-square", projectDir)).toBe(
        join(projectDir, "scenes-square.json")
      )

      syncProjectAssetsToPublic(tutorialRoot, projectDir)
      expect(Bun.file(join(tutorialRoot, "public/3d/demo-3d/hero.mp4")).size).toBeGreaterThan(0)
      expect(Bun.file(join(tutorialRoot, "public/3d/demo-3d/.blender-cache.json")).size).toBe(0)
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
  })

  test("beat-marker export and EDL formatting produce frame-accurate Unreal Sequencer markers", () => {
    expect(formatTimecode(0, 60)).toBe("00:00:00:00")
    expect(formatTimecode(65.5, 60)).toBe("00:01:05:30")

    const loaded = loadVideoTimingTable(TUTORIAL_ROOT, "asia-gdp-map", null)!
    const manifest = buildBeatMarkers("asia-gdp-map", loaded, 60)
    expect(manifest.totalFrames).toBe(1440)
    expect(manifest.markers).toHaveLength(4)
    expect(manifest.markers[0]).toMatchObject({
      index: 1,
      id: "globe",
      startFrame: 0,
      endFrame: 420,
      durationFrames: 420,
      tcIn: "00:00:00:00",
      tcOut: "00:00:07:00",
    })
    expect(manifest.markers[1]).toMatchObject({
      index: 2,
      id: "tour",
      startFrame: 420,
      endFrame: 840,
      tcIn: "00:00:07:00",
      tcOut: "00:00:14:00",
    })

    const edl = formatMarkersAsEdl("ASIA GDP BEATS", manifest.markers)
    expect(edl).toContain("TITLE: ASIA GDP BEATS")
    expect(edl).toContain("FCM: NON-DROP FRAME")
    expect(edl).toContain("* FROM CLIP NAME: globe - GLOBE DIVE")
    expect(edl).toContain("002  AX       V     C        00:00:07:00 00:00:14:00")
  })

  test("detectImageSequence, resolveTargetDimensions, and buildFfmpegIngestArgs support Unreal MRQ sequences and alpha mattes", () => {
    expect(resolveTargetDimensions("demo")).toEqual({ width: 1280, height: 720, aspect: "16:9" })
    expect(resolveTargetDimensions("demo-vertical")).toEqual({ width: 1080, height: 1920, aspect: "9:16" })
    expect(resolveTargetDimensions("demo-square")).toEqual({ width: 1080, height: 1080, aspect: "1:1" })
    expect(resolveTargetDimensions("demo", "9:16")).toEqual({ width: 1080, height: 1920, aspect: "9:16" })

    const temp = mkdtempSync(join(tmpdir(), "cm-seq-detect-"))
    try {
      for (const n of ["0001", "0002", "0003"]) {
        writeFileSync(join(temp, `UE_Shot01.${n}.png`), "png")
      }
      writeFileSync(join(temp, "notes.txt"), "ignore")
      const detected = detectImageSequence(temp)
      expect(detected).toEqual({
        pattern: join(temp, "UE_Shot01.%04d.png"),
        startNumber: 1,
        frameCount: 3,
        ext: "png",
      })

      const unpaddedDir = join(temp, "unpadded")
      mkdirSync(unpaddedDir, { recursive: true })
      for (let i = 1; i <= 12; i++) {
        writeFileSync(join(unpaddedDir, `frame${i}.png`), "png")
      }
      expect(detectImageSequence(unpaddedDir)).toEqual({
        pattern: join(unpaddedDir, "frame%d.png"),
        startNumber: 1,
        frameCount: 12,
        ext: "png",
      })

      const matteArgs = buildFfmpegIngestArgs({
        inputPath: temp,
        outPath: "/tmp/out.webm",
        width: 1080,
        height: 1080,
        fps: 60,
        fit: "contain",
        mattePath: "/tmp/matte.mp4",
        sequence: detected,
      })
      expect(matteArgs).toContain("-start_number")
      expect(matteArgs).toContain("-filter_complex")
      expect(matteArgs.join(" ")).toContain("alphamerge")
      expect(matteArgs).toContain("yuva420p")
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
  })

  test("ffmpeg + ffprobe smoke test normalizes 3D video and image sequence + alpha matte", () => {
    const temp = mkdtempSync(join(tmpdir(), "cm-ffmpeg-smoke-"))
    try {
      const rawMp4 = join(temp, "unreal-raw.mp4")
      const rawMatte = join(temp, "unreal-matte.mp4")
      const seqDir = join(temp, "seq")
      mkdirSync(seqDir, { recursive: true })

      const genVideo = spawnSync(
        "ffmpeg",
        ["-y", "-f", "lavfi", "-i", "testsrc=duration=0.1:size=160x90:rate=30", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", rawMp4],
        { encoding: "utf8" }
      )
      expect(genVideo.status).toBe(0)

      const genMatte = spawnSync(
        "ffmpeg",
        ["-y", "-f", "lavfi", "-i", "color=c=white:duration=0.1:size=160x90:rate=30", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", rawMatte],
        { encoding: "utf8" }
      )
      expect(genMatte.status).toBe(0)

      const genSeq = spawnSync(
        "ffmpeg",
        ["-y", "-f", "lavfi", "-i", "testsrc=duration=0.1:size=160x90:rate=30", join(seqDir, "MRQ.%04d.png")],
        { encoding: "utf8" }
      )
      expect(genSeq.status).toBe(0)
      const seqInfo = detectImageSequence(seqDir)
      expect(seqInfo?.frameCount).toBe(3)

      const outMp4 = join(temp, "normalized.mp4")
      const mp4Args = buildFfmpegIngestArgs({
        inputPath: rawMp4,
        outPath: outMp4,
        width: 320,
        height: 180,
        fps: 60,
        fit: "cover",
      })
      const mp4Res = spawnSync("ffmpeg", mp4Args, { encoding: "utf8" })
      expect(mp4Res.status).toBe(0)

      const probedMp4 = probeVideoMedia(outMp4)
      expect(probedMp4.width).toBe(320)
      expect(probedMp4.height).toBe(180)
      expect(probedMp4.fps).toBe(60)
      expect(probedMp4.codec).toBe("h264")
      expect(probedMp4.pixFmt).toBe("yuv420p")

      const outWebm = join(temp, "seq-alpha.webm")
      const webmArgs = buildFfmpegIngestArgs({
        inputPath: seqDir,
        outPath: outWebm,
        width: 160,
        height: 160,
        fps: 60,
        fit: "contain",
        mattePath: rawMatte,
        sequence: seqInfo,
        inFps: 30,
      })
      const webmRes = spawnSync("ffmpeg", webmArgs, { encoding: "utf8" })
      expect(webmRes.status).toBe(0)

      const probedWebm = probeVideoMedia(outWebm)
      expect(probedWebm.width).toBe(160)
      expect(probedWebm.height).toBe(160)
      expect(probedWebm.codec).toBe("vp9")
      expect(probedWebm.hasAlpha).toBe(true)
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
  }, 30_000)

  test("mocked Blender CLI executes end-to-end with timing.js sync and .blender-cache.json", () => {
    const testId = `test-blender-${process.pid}`
    const temp = mkdtempSync(join(tmpdir(), "cm-blender-e2e-"))
    const publicCleanupDir = join(TUTORIAL_ROOT, "public/3d", testId)
    try {
      const projectsRoot = join(temp, "projects")
      const projectDir = join(projectsRoot, testId)
      mkdirSync(projectDir, { recursive: true })

      writeFileSync(
        join(projectDir, "timing.js"),
        `window.TIMING = { '${testId}': window.BEATS.table([{ id: 'intro', len: 0.1 }]) }\n`
      )
      writeFileSync(
        join(projectDir, "scenes.json"),
        JSON.stringify({
          defaults: { width: 320, height: 180, fps: 30, engine: "eevee", samples: 8 },
          clips: [{ name: "hero", beat: "intro", scene: { preset: "product-turntable" } }],
        })
      )

      // Generate a tiny real PNG frame via ffmpeg so the mock Blender script outputs valid PNGs
      const samplePng = join(temp, "sample.png")
      const pngGen = spawnSync(
        "ffmpeg",
        ["-y", "-f", "lavfi", "-i", "color=c=#0ea5e9:size=320x180", "-frames:v", "1", samplePng],
        { encoding: "utf8" }
      )
      expect(pngGen.status).toBe(0)

      const mockBlender = join(temp, "mock-blender.sh")
      writeFileSync(
        mockBlender,
        [
          "#!/usr/bin/env bash",
          "set -euo pipefail",
          'OUT_DIR=""',
          'while [[ $# -gt 0 ]]; do',
          '  if [[ "$1" == "--out-dir" ]]; then OUT_DIR="$2"; shift 2; else shift; fi',
          "done",
          'mkdir -p "$OUT_DIR"',
          `cp "${samplePng}" "$OUT_DIR/frame_000001.png"`,
          `cp "${samplePng}" "$OUT_DIR/frame_000002.png"`,
          `cp "${samplePng}" "$OUT_DIR/frame_000003.png"`,
        ].join("\n")
      )
      chmodSync(mockBlender, 0o755)

      const env = { ...process.env, CODE_MOTION_PROJECTS_DIR: projectsRoot }

      const dryRun = spawnSync("bun", ["scripts/blender.ts", testId, "--dry-run"], {
        cwd: TUTORIAL_ROOT,
        env,
        encoding: "utf8",
      })
      expect(dryRun.status).toBe(0)
      expect(dryRun.stdout).toContain("beat=intro")
      expect(dryRun.stdout).toContain("duration=0.1s")

      const renderRun = spawnSync("bun", ["scripts/blender.ts", testId, "--bin", mockBlender], {
        cwd: TUTORIAL_ROOT,
        env,
        encoding: "utf8",
      })
      expect(renderRun.status).toBe(0)
      expect(existsSync(join(projectDir, "3d", testId, "hero.mp4"))).toBe(true)
      expect(existsSync(join(publicCleanupDir, "hero.mp4"))).toBe(true)
      expect(existsSync(join(projectDir, "3d", testId, ".blender-cache.json"))).toBe(true)

      // Second run without --force should hit cache cleanly without invoking mockBlender
      const cachedRun = spawnSync("bun", ["scripts/blender.ts", testId], {
        cwd: TUTORIAL_ROOT,
        env,
        encoding: "utf8",
      })
      expect(cachedRun.status).toBe(0)
      expect(cachedRun.stdout).toContain("[cached] hero")
    } finally {
      rmSync(temp, { recursive: true, force: true })
      rmSync(publicCleanupDir, { recursive: true, force: true })
    }
  }, 30_000)

  test("blender_bridge.py & animate_voyager.py compile cleanly with python3 -B -m py_compile", () => {
    const bridgePath = join(TUTORIAL_ROOT, "scripts/blender_bridge.py")
    const voyagerPyPath = join(TUTORIAL_ROOT, "src/videos/voyager-pale-blue-dot/animate_voyager.py")
    expect(readFileSync(bridgePath, "utf8")).toContain("CameraOrbitPivot")
    for (const pyPath of [bridgePath, voyagerPyPath]) {
      const res = spawnSync("python3", ["-B", "-m", "py_compile", pyPath], { encoding: "utf8" })
      expect(res.status).toBe(0)
    }
  })

  test("regression guards: missing timing with beat, transparent mp4, POSIX colon filename, and invalid ingest-3d numeric flags", () => {
    expect(() =>
      resolveBlenderScene({ name: "beat-no-timing", beat: "hook", scene: {} }, {}, "no-timing-demo")
    ).toThrow(/no timing\.js/i)

    expect(() =>
      resolveBlenderScene(
        { name: "alpha-mp4", format: "mp4", scene: { transparent: true } },
        {},
        "alpha-mp4-demo"
      )
    ).toThrow(/transparent=true.*mp4/i)

    expect(() =>
      buildBlenderEncodeArgs({
        framesDir: "/tmp/f",
        outPath: "/tmp/out.mp4",
        fps: 60,
        format: "mp4",
        transparent: true,
      })
    ).toThrow(/transparent.*mp4/i)

    const temp = mkdtempSync(join(tmpdir(), "cm-regress-3d-"))
    try {
      if (process.platform !== "win32") {
        const colonAsset = join(temp, "shot:01.glb")
        writeFileSync(colonAsset, "glb")
        expect(resolveSafeSceneFile(temp, "shot:01.glb", "asset")).toBe(realpathSync(colonAsset))
      }

      const dummyImg = join(temp, "frame.png")
      writeFileSync(dummyImg, "png")

      const badFrom = spawnSync(
        "bun",
        ["scripts/ingest-3d.ts", "demo", "--input", dummyImg, "--name", "clip1", "--from", "nope"],
        { cwd: TUTORIAL_ROOT, encoding: "utf8" }
      )
      expect(badFrom.status).not.toBe(0)
      expect(badFrom.stderr).toContain("--from")

      const badInFps = spawnSync(
        "bun",
        ["scripts/ingest-3d.ts", "demo", "--input", dummyImg, "--name", "clip1", "--in-fps", "0"],
        { cwd: TUTORIAL_ROOT, encoding: "utf8" }
      )
      expect(badInFps.status).not.toBe(0)
      expect(badInFps.stderr).toContain("--in-fps")
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
  })
})
