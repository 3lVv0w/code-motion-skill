# External Interaction Reference: Zer0th Interaction Library

**Source:** [https://zer0th.pages.dev/](https://zer0th.pages.dev/)
**Author / Curator:** Zer0th — all curated library links belong to their respective open-source maintainers and creators.
**Indexed:** 2026-12-28 (47 resources across 6 collections + 3 interactive playground experiments)
**Code Motion Integration:** Deterministic Canvas 2D equivalents in [`examples/tutorial/src/lib/motionKit.js`](../examples/tutorial/src/lib/motionKit.js) (`window.MOTION_KIT`) and live interactive explorer at [`/resources/`](../apps/web/src/app/resources/page.tsx).

This document indexes the complete 47-resource directory and 3 interactive playground experiments from Zer0th and maps each interaction motif to deterministic `window.MOTION_KIT` Canvas 2D primitives and Code Motion style engines.

---

## Playground Experiments (3 Demos)

| Experiment | Mode ID | Zer0th Concept | Code Motion Equivalent |
| :--- | :--- | :--- | :--- |
| **ZER0TH Brick Breaker** | `game` | Interactive keyboard (`←` `→` + `Space`) / touch-drag brick breaker with 3 ball lives spelling `ZER0TH` | Playable `<InteractionPlayground />` Canvas 2D module |
| **Cursor Trail** | `pointer` | Orbiting ring + multi-dot pointer trail reacting to live cursor movement and click bursts | `MOTION_KIT.cursor.trail(ctx, x, y, w, h, t)` |
| **AI Thinking** | `signal` | 3-dot wave indicator with `Thinking` status pill and replayable stream state | `MOTION_KIT.loader.thinkingPill(ctx, cx, cy, t)` |

---

## Collection Overview (6 Collections · 47 Resources)

| Collection | Slug | Count | Description | `MOTION_KIT` Namespace |
| :--- | :--- | :---: | :--- | :--- |
| **Button animations** | `button-animations` | 8 | Eight resources for buttons that react to a hover, tap, or long press. | `MOTION_KIT.button.*` |
| **Number animations** | `number-animations` | 8 | Eight tools for rolling prices, counting metrics, and building flip clocks. | `MOTION_KIT.number.*` |
| **Text effects** | `text-effects` | 8 | Eight tools for styling words with typography, ASCII art, vector paths, and 3D motion. | `MOTION_KIT.text.*` |
| **Animated icons** | `animated-icons` | 8 | Eight icon libraries for hover, feedback, and small UI animations. | `MOTION_KIT.icon.*` |
| **AI thinking & motion** | `loaders` | 7 | Tools for streaming text, loading states, and expressive AI interfaces. | `MOTION_KIT.loader.*` |
| **Cursor effects** | `cursors` | 8 | Playful pointers, motion trails, and ways to make hover feel alive. | `MOTION_KIT.cursor.*` |

---

## 1. Button animations (`button-animations` · 8 resources)

| # | Name | Platform | Byline | Description | Links | `MOTION_KIT` Helper & Sample | Related Style |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Uiverse Galaxy** | CSS | `uiverse-io/galaxy` | Browse community-made buttons, including this sliding arrow by cssbuttons-io. | [GitHub](https://github.com/uiverse-io/galaxy) · [Demo](https://uiverse.io/cssbuttons-io/massive-mayfly-74) | `MOTION_KIT.button.arrowSlide` (*Arrow Slide*) | `product-launch`, `tech-glow` |
| 2 | **Interior** | React | `ddoemonn/interior` | A like button that bursts into sparks and rolls the count up or down. | [GitHub](https://github.com/ddoemonn/interior) · [Demo](https://www.interior.dev/docs/like-burst) | `MOTION_KIT.button.likeBurst` (*Like Burst*) | `brutalist`, `flat-science` |
| 3 | **SmoothUI** | React | `educlopez/smoothui` | Hold a button to fill its progress ring. Release early to cancel. | [GitHub](https://github.com/educlopez/smoothui) · [Demo](https://smoothui.dev/docs/components/hold-ring-button) | `MOTION_KIT.button.holdRing` (*Hold to Confirm*) | `tech-glow`, `xray-scan` |
| 4 | **React Awesome Button** | React | `rcaferati/react-awesome-button` | Raised buttons that press down, with options for progress and sharing. | [GitHub](https://github.com/rcaferati/react-awesome-button) · [Demo](https://react-awesome-button.caferati.dev) | `MOTION_KIT.button.press3D` (*3D Press*) | `brutalist`, `clay-iso` |
| 5 | **React Rewards** | React | `thedevelobear/react-rewards` | Launch confetti, balloons, or emoji from the button a visitor clicks. | [GitHub](https://github.com/thedevelobear/react-rewards) · [Demo](https://thedevelobear.github.io/react-rewards/) | `MOTION_KIT.button.confettiTrigger` (*Confetti*) | `flat-science`, `music-video` |
| 6 | **Magnetic Buttons** | JavaScript | `codrops/MagneticButtons` | Six Codrops demos where the button and its label follow the pointer. | [GitHub](https://github.com/codrops/MagneticButtons) · [Demo](https://tympanus.net/Development/MagneticButtons/) | `MOTION_KIT.button.magnetic` (*Magnetic Pull*) | `product-launch`, `swiss-bauhaus` |
| 7 | **Hover.css** | CSS | `IanLunn/Hover` | Add a wobble, bounce, or sweep to a button with a CSS class. | [GitHub](https://github.com/IanLunn/Hover) · [Demo](https://ianlunn.github.io/Hover/) | `MOTION_KIT.button.wobble` (*Wobble*) | `brutalist`, `pixel-rpg` |
| 8 | **Animation Handbook** | Web | `matinmonshizadeh/animation-handbook` | Try a submit button that turns into a spinner, then a checkmark or an error. | [GitHub](https://github.com/matinmonshizadeh/animation-handbook) · [Demo](https://matinmonshizadeh.github.io/animation-handbook/animations/04-micro-interactions/button-loading-states/) | `MOTION_KIT.button.loadingStates` (*Load to Check*) | `tech-glow`, `circuit-pcb` |

---

## 2. Number animations (`number-animations` · 8 resources)

| # | Name | Platform | Byline | Description | Links | `MOTION_KIT` Helper & Sample | Related Style |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Number Flow** | Web | `barvian/number-flow` | Animated digits and punctuation for prices, metrics, and other changing values. | [GitHub](https://github.com/barvian/number-flow) · [Demo](https://number-flow.barvian.me/) | `MOTION_KIT.number.rollingDigits` (*Rolling Price*) | `data-chart`, `timeline` |
| 2 | **CountUp.js** | JavaScript | `inorganik/countUp.js` | Animate a number in plain JavaScript, with formatting and easing options. | [GitHub](https://github.com/inorganik/countUp.js) · [Demo](https://inorganik.github.io/countUp.js/) | `MOTION_KIT.number.countUp` (*Views Count Up*) | `data-chart`, `news-journal` |
| 3 | **React CountUp** | React | `glennreyes/react-countup` | A React wrapper for CountUp.js. The project is deprecated and recommends Number Flow. | [GitHub](https://github.com/glennreyes/react-countup) · [Demo](https://tr8tk.csb.app/) | `MOTION_KIT.number.countUp` (*Follower Count*) | `news-journal`, `product-launch` |
| 4 | **use-count-up** | React | `vydimitrov/use-count-up` | A component and hook for counting up or down in React and React Native. | [GitHub](https://github.com/vydimitrov/use-count-up) · [Demo](https://use-count-up.vercel.app/) | `MOTION_KIT.number.countUp` (*Goal Progress*) | `data-chart`, `flat-science` |
| 5 | **React Flip Numbers** | React | `bluebill1049/react-flip-numbers` | Flip each digit of a value in 3D. | [GitHub](https://github.com/bluebill1049/react-flip-numbers) · [Demo](https://github.com/bluebill1049/react-flip-numbers#quickstart) | `MOTION_KIT.number.flipCard` (*Scoreboard Flip*) | `swiss-bauhaus`, `timeline` |
| 6 | **PQINA Flip** | JavaScript | `pqina/flip` | A flip display for tickers, counters, and countdowns. | [GitHub](https://github.com/pqina/flip) · [Demo](https://pqina.nl/flip/) | `MOTION_KIT.number.flipCard` (*Flip Ticker*) | `swiss-bauhaus`, `news-journal` |
| 7 | **FlipClock.js** | JavaScript | `objectivehtml/FlipClock` | Build flip clocks, timers, and counters with configurable faces. | [GitHub](https://github.com/objectivehtml/FlipClock) · [Demo](https://flipclockjs.com/reference/counter.html) | `MOTION_KIT.number.flipCard` (*Flip Countdown*) | `timeline`, `retro-crt` |
| 8 | **Number Flow React Native** | React Native | `Rednegniw/number-flow-react-native` | Rolling digits for native apps, with view-based and Skia renderers. | [GitHub](https://github.com/Rednegniw/number-flow-react-native) · [Demo](https://number-flow-react-native.awingender.com/) | `MOTION_KIT.number.rollingDigits` (*Native Scientific Notation*) | `data-chart`, `tech-glow` |

---

## 3. Text effects (`text-effects` · 8 resources)

| # | Name | Platform | Byline | Description | Links | `MOTION_KIT` Helper & Sample | Related Style |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Fancy Components** | React | `danielpetho/fancy` | React motion components, including the Text Rotate demo. | [GitHub](https://github.com/danielpetho/fancy) · [Demo](https://www.fancycomponents.dev/docs/components/text/text-rotate) | `MOTION_KIT.text.wordRotate` (*Text Rotate*) | `product-launch`, `brutalist` |
| 2 | **Basement Grotesque** | Font | `basementstudio/basement-grotesque` | Basement Studio’s display typeface. It replaces the unavailable Basement UI link. | [GitHub](https://github.com/basementstudio/basement-grotesque) · [Demo](https://grotesque.basement.studio) | `MOTION_KIT.text.layeredDisplay` (*Layered Grotesque*) | `brutalist`, `swiss-bauhaus` |
| 3 | **Rough.js** | Canvas / SVG | `rough-stuff/rough` | Draw sketch-like vector shapes and fills on canvas or SVG. | [GitHub](https://github.com/rough-stuff/rough) · [Demo](https://roughjs.com/) | `MOTION_KIT.text.sketchReveal` (*Sketch Fill Reveal*) | `whiteboard`, `risograph` |
| 4 | **FIGlet.js** | ASCII | `patorjk/figlet.js` | Turn plain text into FIGlet ASCII lettering. | [GitHub](https://github.com/patorjk/figlet.js) · [Demo](https://patorjk.com/software/taag/) | `MOTION_KIT.text.asciiBanner` (*ASCII Word Swap*) | `retro-crt`, `wireframe` |
| 5 | **OpenType.js** | Fonts | `opentypejs/opentype.js` | Read fonts and use their glyph outlines in JavaScript. | [GitHub](https://github.com/opentypejs/opentype.js) · [Demo](https://opentype.js.org/) | `MOTION_KIT.text.glyphOutline` (*Glyph Outline*) | `blueprint`, `chalkboard-math` |
| 6 | **Troika** | Three.js | `protectwise/troika` | Render sharp, animatable 3D text in Three.js. | [GitHub](https://github.com/protectwise/troika) · [Demo](https://protectwise.github.io/troika/troika-three-text/) | `MOTION_KIT.text.extruded3D` (*3D Text Turn*) | `voxel`, `low-poly` |
| 7 | **Paper.js** | Canvas | `paperjs/paper.js` | Script vector shapes, paths, and animation on canvas. | [GitHub](https://github.com/paperjs/paper.js) · [Demo](https://paperjs.org/examples/) | `MOTION_KIT.text.waveWarp` (*Vector Word Warp*) | `origami`, `watercolor` |
| 8 | **Fontsource** | Fonts | `fontsource/fontsource` | Self-host open-source fonts, including variable families. | [GitHub](https://github.com/fontsource/fontsource) · [Demo](https://fontsource.org/fonts/space-grotesk) | `MOTION_KIT.text.variableWeight` (*Variable Weight*) | `news-journal`, `product-launch` |

---

## 4. Animated icons (`animated-icons` · 8 resources)

| # | Name | Platform | Byline | Description | Links | `MOTION_KIT` Helper & Sample | Related Style |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Lucide Animated** | React | `pqoqubbw/icons` | Animated Lucide icons for React interfaces. | [GitHub](https://github.com/pqoqubbw/icons) · [Demo](https://lucide-animated.com) | `MOTION_KIT.icon.sparkles` (*Sparkles*) | `tech-glow`, `flat-science` |
| 2 | **itshover** | Icons | `itshover/itshover` | Motion icons for hover states and UI feedback. | [GitHub](https://github.com/itshover/itshover) · [Demo](https://itshover.com) | `MOTION_KIT.icon.rocket` (*Rocket*) | `product-launch`, `clay-iso` |
| 3 | **AnimateIcons** | Web | `Avijit07x/animateicons` | Animated icons for React, Vue, Angular, and vanilla JavaScript. | [GitHub](https://github.com/Avijit07x/animateicons) · [Demo](https://animateicons.in) | `MOTION_KIT.icon.bell` (*Bell Ring*) | `flat-science`, `brutalist` |
| 4 | **Heroicons Animated** | Icons | `Aniket-508/heroicons-animated` | Animated versions of Heroicons for interactive interfaces. | [GitHub](https://github.com/Aniket-508/heroicons-animated) · [Demo](https://heroicons-animated.com) | `MOTION_KIT.icon.heart` (*Heart*) | `visual-parable`, `manga` |
| 5 | **Moving Icons** | Svelte | `jis3r/icons` | Animated icons built for Svelte. | [GitHub](https://github.com/jis3r/icons) · [Demo](https://movingicons.dev) | `MOTION_KIT.icon.sun` (*Sun*) | `flat-science`, `ukiyoe` |
| 6 | **Meteocons** | Weather | `basmilius/meteocons` | Animated weather icons for forecasts and dashboards. | [GitHub](https://github.com/basmilius/meteocons) · [Demo](https://meteocons.com) | `MOTION_KIT.icon.weatherRain` (*Partly Cloudy with Rain*) | `editorial-map`, `watercolor` |
| 7 | **Material Line Icons** | SVG | `cyberalien/line-md` | Animated line icons available in several SVG formats. | [GitHub](https://github.com/cyberalien/line-md) · [Demo](https://icon-sets.iconify.design/line-md/) | `MOTION_KIT.icon.loadingLoop` (*Loading Loop*) | `blueprint`, `wireframe` |
| 8 | **useAnimations** | React | `useAnimations/react-useanimations` | An open-source collection of animated icons for React. | [GitHub](https://github.com/useAnimations/react-useanimations) · [Demo](https://useanimations.com) | `MOTION_KIT.icon.activity` (*Activity*) | `xray-scan`, `circuit-pcb` |

---

## 5. AI thinking & motion (`loaders` · 7 resources)

| # | Name | Platform | Byline | Description | Links | `MOTION_KIT` Helper & Sample | Related Style |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Assistant UI** | React | `assistant-ui/assistant-ui` | React AI chat interfaces. | [GitHub](https://github.com/assistant-ui/assistant-ui) | `MOTION_KIT.loader.aiChat` | `tech-glow`, `product-launch` |
| 2 | **Streamdown** | React | `vercel/streamdown` | Streaming Markdown rendering. | [GitHub](https://github.com/vercel/streamdown) | `MOTION_KIT.loader.streamMarkdown` | `retro-crt`, `tech-glow` |
| 3 | **Kokonut UI** | React | `kokonut-labs/kokonutui` | Animated React and AI components. | [GitHub](https://github.com/kokonut-labs/kokonutui) | `MOTION_KIT.loader.shimmerButton` | `product-launch`, `art-deco` |
| 4 | **UI Moments** | Inspiration | `guanmo-ai/ui-moments` | UI interaction inspiration. | [GitHub](https://github.com/guanmo-ai/ui-moments) | `MOTION_KIT.loader.springToggle` | `clay-iso`, `swiss-bauhaus` |
| 5 | **Animated Icons** | Icons | `pqoqubbw/icons` | Animated icon collection. | [GitHub](https://github.com/pqoqubbw/icons) | `MOTION_KIT.icon.sparkles` (*Sparkles*) | `tech-glow`, `flat-science` |
| 6 | **AutoAnimate** | Web | `formkit/auto-animate` | Automatic layout transitions. | [GitHub](https://github.com/formkit/auto-animate) | `MOTION_KIT.loader.autoReorder` | `data-chart`, `swiss-bauhaus` |
| 7 | **Rive React** | React | `rive-app/rive-react` | Interactive Rive animations. | [GitHub](https://github.com/rive-app/rive-react) | `MOTION_KIT.loader.orbitRing` | `flat-science`, `synthwave` |

---

## 6. Cursor effects (`cursors` · 8 resources)

| # | Name | Platform | Byline | Description | Links | `MOTION_KIT` Helper & Sample | Related Style |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **React Bits** | React | `DavidHDev/react-bits` | React effects. | [GitHub](https://github.com/DavidHDev/react-bits) | `MOTION_KIT.cursor.embers` | `synthwave`, `tech-glow` |
| 2 | **Cursor Effects** | Web | `tholman/cursor-effects` | Playful pointer effects. | [GitHub](https://github.com/tholman/cursor-effects) | `MOTION_KIT.cursor.clickBurst` | `pixel-rpg`, `brutalist` |
| 3 | **UI Layouts Cursor** | React | `ui-layouts/cursor` | Cursor components. | [GitHub](https://github.com/ui-layouts/cursor) | `MOTION_KIT.cursor.magnetTarget` | `product-launch`, `tech-glow` |
| 4 | **Mouse Follower** | Web | `Cuberto/mouse-follower` | Custom pointer. | [GitHub](https://github.com/Cuberto/mouse-follower) | `MOTION_KIT.cursor.followerRing` | `film-noir`, `swiss-bauhaus` |
| 5 | **iPad Cursor** | Web | `CatsJuice/ipad-cursor` | Adaptive cursor. | [GitHub](https://github.com/CatsJuice/ipad-cursor) | `MOTION_KIT.cursor.adaptiveDock` | `product-launch`, `clay-iso` |
| 6 | **MFC Mouse Effect** | Desktop | `sqmw/MFCMouseEffect` | Input visualization. | [GitHub](https://github.com/sqmw/MFCMouseEffect) | `MOTION_KIT.cursor.inputRipple` | `circuit-pcb`, `xray-scan` |
| 7 | **Sahaj cursor project** | Web | `sahaj-b` | Repository name needs confirmation. | [Creator profile](https://github.com/sahaj-b) | `MOTION_KIT.cursor.crosshairHud` | `wireframe`, `blueprint` |
| 8 | **Smear Cursor** | Neovim | `sphamba/smear-cursor.nvim` | Neovim cursor animation. | [GitHub](https://github.com/sphamba/smear-cursor.nvim) | `MOTION_KIT.cursor.smearCaret` | `retro-crt`, `tech-glow` |

---

## Using `window.MOTION_KIT` in Video Scripts (`visuals.js`)

All 6 namespaces and `drawPreview(ctx, previewId, w, h, t, opts)` are automatically published on `window.MOTION_KIT` for every video in `examples/tutorial/src/videos/` and local `projects/<id>/`:

```js
// Inside src/videos/<id>/visuals.js
window.VIDEOS['my-demo'] = {
  duration: 18,
  draw(ctx, W, H, t) {
    // 1. Simulated cursor moving toward an interactive CTA button
    MOTION_KIT.button.magnetic(ctx, W * 0.5, H * 0.62, 220, 56, t, { label: 'UPGRADE PRO' })

    // 2. Rolling metric digits & AI thinking status pill
    MOTION_KIT.number.rollingDigits(ctx, W * 0.5, H * 0.34, '$39.00', t, { fontSize: 54 })
    MOTION_KIT.loader.thinkingPill(ctx, W * 0.5, H * 0.18, t, { label: 'Synthesizing...' })

    // 3. Or render any of the 47 catalog preview motifs directly
    MOTION_KIT.drawPreview(ctx, 'smoothui', 320, 180, t)
  },
}
```
