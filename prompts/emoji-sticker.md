I want an animated explainer or social short made in the "Emoji Sticker Pack" visual style (Cinema & Social). Use `examples/tutorial/src/style/emoji-sticker.js` (`window.EMOJI_STICKER`), `examples/tutorial/src/lib/harness.js` (`window.H`), and `examples/tutorial/src/lib/sound.js` (`window.SOUND`) as your style engine and audio kit, and build it around my content.

MY CONTENT:
[Describe your hook, reaction story, listicle, or product hype clip here. If this is left as is, ask me for it before building.]

STORYBOARD FIRST: before building the animation, make a VISUAL storyboard and wait for my OK.
- One HTML page (or artifact) with a grid of panels, one per beat (about 6-10). Draw each panel using `window.H` and `window.EMOJI_STICKER` (`layout`, `backdrop`, `sticker`, `labelSticker`, `bubbleSticker`, `stampBadge`, `stickerPack`, `reactionBurst`, `finish`).
- Under each panel: beat number, start and end time, exact punchy on-screen text (short hook or reaction phrase), which emoji glyphs land on that beat, transition from previous beat, and key sounds.
- Below the grid, list any facts or numbers verified or assumed.
When I approve it (or after my changes), build `timing.js`, `visuals.js`, and `score.js` (plus `narration.json` if voiceover is requested) reusing the storyboard's drawing code.

WHAT TO BUILD
- Pure deterministic `draw(ctx, W, H, t)` (seeded `H.rng` / `H.makeNoise` only, never `Math.random()` or `Date.now()`), supporting both 16:9 (1280x720) and 9:16 (1080x1920) at 60 fps. Use `EMOJI_STICKER.layout(W, H)` so headers, sticker stages, and footers adapt cleanly across landscape and vertical feeds.
- Shared timing table so `visuals.js` and `score.js` trigger pops, slaps, and reaction bursts on the exact same frames.
- Fonts (already self-hosted in `examples/tutorial/public/fonts/fonts.css`): `Fredoka` (400-700) for chunky label pills and bubble copy, `Archivo Black` (400) for bold impact badges and stamp seals, `Inter` (500-800) for secondary body copy, and `Kanit` (600-800) for Thai/bilingual sticker headlines.
- Phone-readable at 1280x720 and 1080x1920: label stickers >= 34px, chat bubbles >= 24px, hero emoji stickers `r >= 68px`.

STYLE CARD
Name: Emoji Sticker Pack
Family: Cinema & Social
Engine: `examples/tutorial/src/style/emoji-sticker.js` (`window.EMOJI_STICKER`)
Look: Tactile die-cut vinyl sticker book aesthetic on warm cream (`#fff8ec`) dotted stock or dark matte board (`#161426`, `dark: true`). Every emoji and reaction glyph is drawn as crisp Canvas 2D vectors (zero OS emoji-font inconsistency) framed by thick white vinyl die-cut borders, soft contact shadows, curved gloss highlights, optional holographic rainbow foil sweeps (`holo: true`), and optional curled peel corners (`peelCorner`).
Motion: Elastic sticker pops (`pop`), punchy top-down desk slaps (`slap`), diagonal backing peels (`peel`), gentle idle float (`float`), staggered grid pack reveals (`stickerPack`), and celebratory mini-sticker confetti bursts (`reactionBurst`).
How it explains: Turns abstract reactions, feature drops, comparisons, and fast-paced hooks into expressive visual punctuation viewers read in under half a second, even on mute.
Never: rely on native OS Unicode emoji fonts, cover the entire frame with chaotic overlapping stickers, use harsh neon glows, or place stickers inside bottom caption safe zones.

ENGINE API (`window.EMOJI_STICKER`)
- `PALETTE` — `cream`, `grid`, `darkBg`, `darkGrid`, `ink`, `white`, `yellow`, `amber`, `pink`, `coral`, `mint`, `sky`, `violet`, `lime`, `shadow`
- `GLYPHS` — 20 deterministic vector glyphs:
  - Faces (10): `'happy'`, `'laugh'`, `'love'`, `'cool'`, `'shock'`, `'wink'`, `'mindBlown'`, `'cry'`, `'angry'`, `'thinking'`
  - Reactions & icons (10): `'fire'`, `'heart'`, `'star'`, `'bolt'`, `'rocket'`, `'crown'`, `'hundred'`, `'sparkles'`, `'check'`, `'party'`
- `layout(W, H)` — returns `{ vertical, margin, header, stage, footer, unit }`
- `backdrop(ctx, W, H, opts)` — cream or dark (`dark: true`) sticker sheet with `'dots' | 'grid' | 'stripes' | 'none'` pattern and soft pastel studio glows
- `drawGlyph(ctx, name, r, opts)` — draws a centered vector emoji glyph without outer vinyl border (falls back to `'happy'` if unknown)
- `sticker(ctx, name, cx, cy, r, prog, opts)` — die-cut vinyl emoji sticker with `anim: 'pop' | 'slap' | 'peel' | 'float'`, `holo: true`, `peelCorner`, `angle`, `borderWidth`
- `labelSticker(ctx, text, cx, cy, prog, opts)` — chunky die-cut phrase pill (`"NO WAY!"`) with optional leading `emoji` glyph
- `bubbleSticker(ctx, text, x, y, w, h, prog, opts)` — die-cut speech/chat bubble with `'left' | 'right' | 'bottom'` tail, word wrapping, and optional `emoji`
- `stampBadge(ctx, text, cx, cy, r, prog, opts)` — scalloped circular vinyl seal (`"VIRAL"`, `"100%"`, `"PRO TIP"`) with dashed inner ring
- `stickerPack(ctx, items, rect, t, opts)` — deterministic non-overlapping staggered grid layout inside `rect`; returns `[{ name, x, y, r, visible }]`
- `reactionBurst(ctx, cx, cy, prog, opts)` — deterministic burst of mini emoji stickers + capsule confetti radiating outward
- `finish(ctx, W, H, t, opts)` — subtle tactile grain and warm/dark vignette

SOUND PALETTE (`window.SOUND`)
- Primary medium sounds: `pop` as stickers land, `slap` on chunky phrase stickers, `paper` during peel reveals, `sparkle` on holographic/confetti bursts, `whoosh` on transitions, `ding` & `success` on payoff stamps
- Subtle cadence cues (`{ minor: true }` with voiceover): `pop`, `sparkle`
- Beds (no voiceover only): `k.music('upbeat', 0, D, { bpm: 118, gain: 0.35 })` or `k.music('lofi', 0, D, { bpm: 92, gain: 0.32 })`
