import { CONTACT_INQUIRY_URL } from './siteMetrics';

export interface PricingTier {
  id: 'mit' | 'solo' | 'agency' | 'sprint';
  name: string;
  badge: string;
  badgeTone: 'lime' | 'signal' | 'amber';
  priceDisplay: string;
  periodLabel: string;
  seats: string;
  summary: string;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
  envHint?: string;
}

export interface EntitlementRow {
  capability: string;
  mit: string;
  solo: string;
  agency: string;
  sprint: string;
}

export const CHECKOUT_SOLO_URL =
  String(process.env.NEXT_PUBLIC_CHECKOUT_SOLO_URL || '').trim() || CONTACT_INQUIRY_URL;
export const CHECKOUT_AGENCY_URL =
  String(process.env.NEXT_PUBLIC_CHECKOUT_AGENCY_URL || '').trim() || CONTACT_INQUIRY_URL;
export const SPRINT_BOOKING_URL =
  String(process.env.NEXT_PUBLIC_SPRINT_CONTACT_URL || '').trim() || CONTACT_INQUIRY_URL;

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'mit',
    name: 'Open-Source Core',
    badge: 'MIT · Free Forever',
    badgeTone: 'lime',
    priceDisplay: '$0',
    periodLabel: 'MIT License (v0.7.13)',
    seats: 'Unlimited local use',
    summary:
      'Complete agent skill, 32 deterministic Canvas 2D style engines, Remotion shell, voice/music scripts, local Studio UI, and 6-platform CLI.',
    features: [
      'skills/code-motion/SKILL.md for Claude Code, Codex, Cursor & Antigravity',
      'All 32 MIT Canvas 2D style engines + style-gallery.html playground',
      'Word-timed KineticCaptions, Edge TTS / ElevenLabs / Paxa Labs & -14 LUFS polish',
      'Visual safe-zone linter (lint-stills), mapcast integration & Code Motion Studio UI',
      'Bring your own API keys and local Bun + Remotion rendering',
    ],
    ctaLabel: 'Install Free MIT Skill',
    ctaHref: '/ide/',
  },
  {
    id: 'solo',
    name: 'Solo Pro',
    badge: 'Self-Serve Pro',
    badgeTone: 'signal',
    priceDisplay: '$39',
    periodLabel: 'per month · Direct Stripe',
    seats: '1 seat · 7-day offline license cache',
    summary:
      'Built for solo performance marketers, AI creators, and founders shipping repeatable ad matrices without touching Remotion boilerplate.',
    features: [
      'Private code-motion-pro repo access + multi-harness plugin & cm-pro CLI',
      'Multi-Brand Kits (brand.json) storing client palettes, TH/EN fonts, logos & CTAs',
      '3 Pro ad engines: Flash-Sale Commerce, Before/After Split, Social-Proof Stack',
      '5 conversion blueprints (flash-sale, before-after, social-proof, us-vs-them, saas-launch)',
      'Ad-Manager Delivery Bundle: review.html portal + UTM ad-copy.csv + policy report',
      'Bundles 300 monthly Cloud/MCP credits automatically when Phase 2 launches',
    ],
    ctaLabel:
      CHECKOUT_SOLO_URL === CONTACT_INQUIRY_URL
        ? 'Inquire for Solo Pro ($39/mo)'
        : 'Subscribe Solo Pro ($39/mo)',
    ctaHref: CHECKOUT_SOLO_URL,
  },
  {
    id: 'agency',
    name: 'Agency',
    badge: 'Most Popular for Teams',
    badgeTone: 'signal',
    priceDisplay: '$99',
    periodLabel: 'per month · Direct Stripe',
    seats: 'Up to 3 seats',
    summary:
      'Sized cleanly for 1–3 seat boutique performance studios managing multiple client brand kits and weekly creative fatigue refreshes.',
    features: [
      'Everything in Solo Pro across up to 3 team machines with Cloudflare KV seat check',
      'Multi-client Brand Kit library (unlimited brand.json profiles)',
      'CSV-to-Matrix batch compiler expanding hooks × languages × aspects in one command',
      'Client-ready offline review.html Sign-Off JSON/CSV feedback workflows',
      'Bundles 1,200 monthly Cloud/MCP credits automatically when Phase 2 launches',
    ],
    ctaLabel:
      CHECKOUT_AGENCY_URL === CONTACT_INQUIRY_URL
        ? 'Inquire for Agency ($99/mo)'
        : 'Subscribe Agency ($99/mo)',
    ctaHref: CHECKOUT_AGENCY_URL,
  },
  {
    id: 'sprint',
    name: '48-Hour Agency Pilot Sprint',
    badge: 'TH / SEA Done-For-You',
    badgeTone: 'amber',
    priceDisplay: '฿15,000',
    periodLabel: 'one-time · PromptPay / Bank Transfer',
    seats: 'Done-for-you sprint',
    summary:
      'Zero engineering setup: send your client brief and receive 12–18 rendered, policy-checked ad variants in 48 hours. 100% credited toward a ฿35k–฿50k/mo retainer.',
    features: [
      '12–18 MP4 variants (1080p 60fps, -14 LUFS) across 3 hooks × 2–3 aspects (9:16, 1:1, 16:9)',
      'Thai or English narration (Paxa Labs / ElevenLabs) + word-timed KineticCaptions',
      'Offline single-file review.html client portal + UTF-8 BOM ad-copy.csv with UTM tags',
      'AD_ZONES safe-zone & 4-platform policy report (policy-safezone-report.html)',
      '100% of ฿15,000 sprint fee credited toward Month 1 of a ฿35,000–฿50,000/mo retainer',
    ],
    ctaLabel:
      SPRINT_BOOKING_URL === CONTACT_INQUIRY_URL
        ? 'Book 48h Sprint Inquiry'
        : 'Book 48-Hour Sprint (฿15,000)',
    ctaHref: SPRINT_BOOKING_URL,
  },
];

export const ENTITLEMENT_MATRIX: EntitlementRow[] = [
  {
    capability: 'Agent SKILL.md & Multi-Harness Setup',
    mit: 'Included',
    solo: 'Included + cm-pro',
    agency: 'Included + cm-pro',
    sprint: 'Managed for you',
  },
  {
    capability: '32 MIT Canvas 2D Style Engines',
    mit: 'Included',
    solo: 'Included',
    agency: 'Included',
    sprint: 'Included',
  },
  {
    capability: '3 Pro Ad Engines & 5 Commercial Blueprints',
    mit: '—',
    solo: 'Included',
    agency: 'Included',
    sprint: 'Included in batch',
  },
  {
    capability: 'Multi-Brand Kits (brand.json)',
    mit: 'Single global .env',
    solo: 'Included',
    agency: 'Multi-client',
    sprint: 'Built for your brand',
  },
  {
    capability: 'CSV-to-Matrix Batch & Delivery Bundle (review.html + ad-copy.csv)',
    mit: '—',
    solo: 'Included',
    agency: 'Included',
    sprint: 'Delivered in 48h',
  },
  {
    capability: 'Seats & Offline License Cache',
    mit: 'Open source (MIT)',
    solo: '1 seat (7-day cache)',
    agency: 'Up to 3 seats (7-day cache)',
    sprint: '12–18 MP4 deliverables',
  },
  {
    capability: 'Phase 2 Cloud / MCP Credits (on launch)',
    mit: 'BYO local keys',
    solo: '300 credits / mo',
    agency: '1,200 credits / mo',
    sprint: '100% credit to retainer',
  },
];
