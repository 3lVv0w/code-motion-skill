export const GITHUB_REPO_URL = 'https://github.com/3lVv0w/code-motion-skill';
export const GITHUB_ISSUES_URL = 'https://github.com/3lVv0w/code-motion-skill/issues';
export const CONTACT_INQUIRY_URL = 'https://krseisenh.web.app/#contact';
export const FUTUREPEDIA_ATLAS_URL = 'https://www.futurepedia.io/resources/ai-style-atlas/view';

export const MIT_STYLE_COUNT = 32;

export interface CanonicalExample {
  id: string;
  title: string;
  styleName: string;
  styleId: string;
  durationSec: string;
  aspects: string[];
  audioSummary: string;
  renderCmd: string;
  summary: string;
}

export const CANONICAL_EXAMPLES: CanonicalExample[] = [
  {
    id: 'tutorial',
    title: 'Code Motion Skill Tutorial',
    styleName: 'Manga Page',
    styleId: 'manga',
    durationSec: '34.0s',
    aspects: ['16:9 (1280×720)', '9:16 (1080×1920)', '1:1 (1080×1080)'],
    audioSummary: 'Synthesized SFX + Voiceover',
    renderCmd: 'bun run render tutorial',
    summary: 'Ink-pen comic panels, halftone screentones, page-turn timing table, and word-timed captions.',
  },
  {
    id: 'launch',
    title: 'Introducing Code Motion',
    styleName: 'Product Launch Reveal',
    styleId: 'product-launch',
    durationSec: '32.77s',
    aspects: ['16:9 (1920×1080)', '9:16 (1080×1920)', '1:1 (1080×1080)'],
    audioSummary: 'Synthesized SFX + Voiceover',
    renderCmd: 'bun run render launch',
    summary: 'Keynote stage with beveled hardware framing, vector brand marks, and metric transitions.',
  },
  {
    id: 'suez-story',
    title: 'The 193 KM Chokepoint',
    styleName: 'Editorial Documentary Map',
    styleId: 'editorial-map',
    durationSec: '27.0s',
    aspects: ['16:9 (1280×720)', '9:16 (1080×1920)', '1:1 (1080×1080)'],
    audioSummary: 'Synthesized SFX + Voiceover',
    renderCmd: 'bun run render suez-story',
    summary: 'Offline Natural Earth 110m vector cartography with log-zoom cameras and animated route arcs.',
  },
  {
    id: 'asia-gdp-map',
    title: "Asia's $28.8T Engine",
    styleName: 'Hybrid mapcast + Editorial Map',
    styleId: 'editorial-map',
    durationSec: '24.0s',
    aspects: ['16:9 (1280×720)'],
    audioSummary: 'Synthesized SFX + Voiceover + mapcast clips',
    renderCmd: 'bun run mapcast asia-gdp-map && bun run render asia-gdp-map',
    summary: 'Blends 3D satellite globe flyovers and choropleth map clips with Canvas 2D HUD overlays.',
  },
  {
    id: 'megacity-race',
    title: 'Megacity Population Race (2018–2030)',
    styleName: 'Data Chart / Leaderboard',
    styleId: 'data-chart',
    durationSec: '32.0s',
    aspects: ['16:9 (1280×720)', '9:16 (1080×1920)'],
    audioSummary: 'Tick/Count SFX + Beat Table',
    renderCmd: 'bun run render megacity-race',
    summary: 'Bar race with smooth rank swaps, nice-number axes, and synchronized movement cues.',
  },
  {
    id: 'orbit-firsts',
    title: 'Firsts in Orbit (1957–2015)',
    styleName: 'Timeline / Day Counter',
    styleId: 'timeline',
    durationSec: '36.5s',
    aspects: ['16:9 (1280×720)', '9:16 (1080×1920)'],
    audioSummary: 'Almanac SFX + Beat Table',
    renderCmd: 'bun run render orbit-firsts',
    summary: 'Self-drawing dated rule with playhead, event popups, rolling odometer, and versus comparison.',
  },
];
