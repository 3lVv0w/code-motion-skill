import { createHash } from "node:crypto"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, test } from "bun:test"
import {
  buildTikTokAuthorizeUrl,
  deleteTikTokTokenFile,
  generateTikTokCodeChallenge,
  generateTikTokCodeVerifier,
  getValidTikTokAccessToken,
  parseTikTokScopes,
  readTikTokTokenFile,
  writeTikTokTokenFile,
} from "../scripts/tiktok-auth"

const tempDirs: string[] = []

function makeTempDir() {
  const dir = mkdtempSync(join(tmpdir(), "cm-tiktok-auth-"))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    rmSync(dir, { recursive: true, force: true })
  }
})

describe("TikTok Login Kit for Desktop (PKCE)", () => {
  test("generateTikTokCodeVerifier produces 43..128 unreserved PKCE characters", () => {
    const v64 = generateTikTokCodeVerifier(64)
    expect(v64.length).toBe(64)
    expect(v64).toMatch(/^[A-Za-z0-9\-._~]+$/)

    expect(generateTikTokCodeVerifier(10).length).toBe(43)
    expect(generateTikTokCodeVerifier(999).length).toBe(128)
  })

  test("generateTikTokCodeChallenge uses SHA-256 lowercase hex encoding per TikTok Desktop spec", () => {
    const verifier = "test_verifier_1234567890-._~abcdefghijklmnopqrstuvwxyz"
    const expectedHex = createHash("sha256").update(verifier, "utf8").digest("hex")
    const challenge = generateTikTokCodeChallenge(verifier)
    expect(challenge).toBe(expectedHex)
    expect(challenge).toMatch(/^[0-9a-f]{64}$/)
  })

  test("buildTikTokAuthorizeUrl includes required Login Kit Desktop PKCE parameters", () => {
    const urlStr = buildTikTokAuthorizeUrl({
      clientKey: "sbaw_test_key",
      redirectUri: "http://127.0.0.1:4310/api/tiktok/callback/",
      scopes: ["user.info.basic", "video.upload"],
      state: "csrf_state_123",
      codeChallenge: "a".repeat(64),
    })

    const url = new URL(urlStr)
    expect(url.origin + url.pathname).toBe("https://www.tiktok.com/v2/auth/authorize/")
    expect(url.searchParams.get("client_key")).toBe("sbaw_test_key")
    expect(url.searchParams.get("response_type")).toBe("code")
    expect(url.searchParams.get("scope")).toBe("user.info.basic,video.upload")
    expect(url.searchParams.get("redirect_uri")).toBe("http://127.0.0.1:4310/api/tiktok/callback/")
    expect(url.searchParams.get("state")).toBe("csrf_state_123")
    expect(url.searchParams.get("code_challenge")).toBe("a".repeat(64))
    expect(url.searchParams.get("code_challenge_method")).toBe("S256")
  })

  test("parseTikTokScopes normalizes comma/space-separated scopes and deduplicates", () => {
    expect(parseTikTokScopes()).toEqual(["user.info.basic", "video.upload"])
    expect(parseTikTokScopes("user.info.basic, video.upload user.info.stats,user.info.basic")).toEqual([
      "user.info.basic",
      "video.upload",
      "user.info.stats",
    ])
  })

  test("token file persistence and getValidTikTokAccessToken lifecycle", async () => {
    const dir = makeTempDir()
    expect(readTikTokTokenFile(dir)).toBeNull()

    writeTikTokTokenFile(dir, {
      access_token: "act.test_token_123",
      refresh_token: "rft.test_refresh_456",
      open_id: "open_id_789",
      scope: "user.info.basic,video.upload",
      expiry_date: Date.now() + 3_600_000,
    })

    const loaded = readTikTokTokenFile(dir)
    expect(loaded?.access_token).toBe("act.test_token_123")
    expect(loaded?.open_id).toBe("open_id_789")

    const valid = await getValidTikTokAccessToken(dir)
    expect(valid).toBe("act.test_token_123")

    expect(deleteTikTokTokenFile(dir)).toBe(true)
    expect(readTikTokTokenFile(dir)).toBeNull()
  })
})
