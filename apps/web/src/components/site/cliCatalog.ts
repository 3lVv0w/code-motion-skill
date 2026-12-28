export type CliCategory =
  | 'All'
  | 'Render & Preview'
  | 'Voice, Captions & Music'
  | 'Lint & Publish'
  | 'Pro Matrix CLI';

export interface CliCommandEntry {
  command: string;
  category: Exclude<CliCategory, 'All'>;
  summary: string;
  example: string;
  license: 'MIT' | 'PRO';
}

export const CLI_CATEGORIES: CliCategory[] = [
  'All',
  'Render & Preview',
  'Voice, Captions & Music',
  'Lint & Publish',
  'Pro Matrix CLI',
];

export const CLI_COMMANDS: CliCommandEntry[] = [
  {
    command: 'bun run render <id>',
    category: 'Render & Preview',
    summary: 'Renders Web Audio WAV + Remotion Canvas MP4 with automatic -14 LUFS audio polish (supports --aspect, --hook, --lang, --loop).',
    example: 'bun run render tutorial --aspect 9:16 --loop',
    license: 'MIT',
  },
  {
    command: 'bun run variants <id>',
    category: 'Render & Preview',
    summary: 'Batch renders hook × language × aspect ratio (16:9, 9:16, 1:1) variations from one video definition.',
    example: 'bun run variants tutorial --aspects all',
    license: 'MIT',
  },
  {
    command: 'bun run ui',
    category: 'Render & Preview',
    summary: 'Launches the local Code Motion Studio dashboard (http://127.0.0.1:4310) with Kanban board, QA drawer, and YouTube sync.',
    example: 'bun run ui',
    license: 'MIT',
  },
  {
    command: 'bun run studio',
    category: 'Render & Preview',
    summary: 'Opens Remotion Studio (http://localhost:3000) to scrub every frame and audio beat interactively.',
    example: 'bun run render tutorial --audio && bun run studio',
    license: 'MIT',
  },
  {
    command: 'bun run mapcast <id>',
    category: 'Render & Preview',
    summary: 'Pre-renders hybrid 3D satellite, globe, and choropleth map clips via mapcast for documentary videos.',
    example: 'bun run mapcast asia-gdp-map',
    license: 'MIT',
  },
  {
    command: 'bun run voiceover-beats <id>',
    category: 'Voice, Captions & Music',
    summary: 'Generates TTS narration (Edge TTS, ElevenLabs, or Paxa Labs) plus word-level KineticCaptions JSON and .srt files.',
    example: 'bun run voiceover-beats launch',
    license: 'MIT',
  },
  {
    command: 'bun run music <id>',
    category: 'Voice, Captions & Music',
    summary: 'Creates background music via offline procedural 9-preset synth, local/ZeroGPU ACE-Step 1.5, Gemini Lyria, or ElevenLabs Music.',
    example: 'bun run music launch',
    license: 'MIT',
  },
  {
    command: 'bun run lint-stills <id>',
    category: 'Lint & Publish',
    summary: 'Checks rendered stills for text overflow, platform safe-zone violations (ZONES / AD_ZONES), and caption overlap before MP4 export.',
    example: 'bun run lint-stills tutorial',
    license: 'MIT',
  },
  {
    command: 'bun run thumbnail <id>',
    category: 'Lint & Publish',
    summary: 'Renders dedicated 16:9 YouTube thumbnails and 9:16 profile-grid-safe covers instead of shipping raw frame 0.',
    example: 'bun run thumbnail tutorial --title "CODE VIDEO" --variants',
    license: 'MIT',
  },
  {
    command: 'bun run schedule <id>',
    category: 'Lint & Publish',
    summary: 'Schedules Safe-Mode uploads across YouTube, Instagram, Facebook, TikTok, X, and LinkedIn at regional peak UTC slots.',
    example: 'bun run schedule tutorial --platform yt,ig,tt,x,li --schedule auto --dry-run',
    license: 'MIT',
  },
  {
    command: 'bun run reboost:yt',
    category: 'Lint & Publish',
    summary: 'Audits older evergreen YouTube tutorials and pushes metadata updates, custom thumbnails, and chapters via YouTube Data API v3.',
    example: 'bun run reboost:yt --audit --channel default',
    license: 'MIT',
  },
  {
    command: 'cm-pro matrix run <brief.csv>',
    category: 'Pro Matrix CLI',
    summary: 'Expands a UTF-8 CSV brief across hooks × languages × aspects with a client Brand Kit, lints AD_ZONES, and batch renders MP4s.',
    example: 'bun run cm-pro matrix run pilot-kit/sample-brief.csv --brand siambrew-th',
    license: 'PRO',
  },
  {
    command: 'cm-pro export-ads <manifest.json>',
    category: 'Pro Matrix CLI',
    summary: 'Packages standardized MP4s, offline review.html Client Approval Portal, UTF-8 BOM ad-copy.csv, and policy-safezone-report.html.',
    example: 'bun run cm-pro export-ads ./projects/matrix-manifest.json --target meta,tiktok --zip',
    license: 'PRO',
  },
];
