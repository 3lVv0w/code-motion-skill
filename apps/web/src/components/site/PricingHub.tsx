'use client';

import { useState } from 'react';
import { Check, ExternalLink, Info } from 'lucide-react';
import {
  CHECKOUT_AGENCY_URL,
  CHECKOUT_SOLO_URL,
  ENTITLEMENT_MATRIX,
  PRICING_TIERS,
  type PricingTier,
  SPRINT_BOOKING_URL,
} from './pricingCatalog';
import { CONTACT_INQUIRY_URL, GITHUB_REPO_URL } from './siteMetrics';

const BADGE_TONE_CLASSES: Record<PricingTier['badgeTone'], string> = {
  signal: 'bg-[rgba(255,77,46,0.14)] border-[rgba(255,77,46,0.45)] text-[#ff7158]',
  amber: 'bg-[rgba(255,176,32,0.14)] border-[rgba(255,176,32,0.45)] text-[#ffb020]',
  lime: 'bg-[rgba(184,255,59,0.12)] border-[rgba(184,255,59,0.45)] text-[#b8ff3b]',
};

const FEATURE_CHECK_CLASSES: Record<PricingTier['id'], string> = {
  mit: 'text-[#b8ff3b]',
  sprint: 'text-[#ffb020]',
  solo: 'text-[#ff4d2e]',
  agency: 'text-[#ff4d2e]',
};

const CTA_BUTTON_CLASSES: Record<PricingTier['id'], string> = {
  mit: 'bg-[#11151b] hover:bg-[#1c232d] border-[#364152] hover:border-[#a8b3c2] text-[#f2efe9]',
  sprint: 'bg-[#ffb020] hover:bg-[#ffc04d] border-[#ffb020] text-[#0b0d10]',
  solo: 'bg-[#ff4d2e] hover:bg-[#ff6448] border-[#ff4d2e] text-[#0b0d10]',
  agency: 'bg-[#ff4d2e] hover:bg-[#ff6448] border-[#ff4d2e] text-[#0b0d10]',
};

export function PricingHub() {
  const [sprintLang, setSprintLang] = useState<'en' | 'th'>('en');

  const isWaitlistMode =
    CHECKOUT_SOLO_URL === CONTACT_INQUIRY_URL ||
    CHECKOUT_AGENCY_URL === CONTACT_INQUIRY_URL ||
    SPRINT_BOOKING_URL === CONTACT_INQUIRY_URL;

  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 md:px-6 py-12 md:py-16 space-y-14 text-[#f2efe9]">
      <div className="max-w-3xl">
        <h1 className="font-display font-bold uppercase tracking-[0.02em] text-3xl md:text-4xl text-[#f2efe9]">
          Free MIT Skill Core. Paid Pro &amp; Agency Matrix Automation.
        </h1>
        <p className="mt-3 text-[15px] md:text-base text-[#a8b3c2] leading-relaxed">
          All 32 built-in style engines and the core skill stay MIT open source forever. Upgrade to{' '}
          <code className="font-mono text-[13px] bg-[#161b23] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8] whitespace-nowrap">
            @code-motion/pro
          </code>{' '}
          for Multi-Brand Kits, CSV batch generation, and Ad-Manager delivery bundles—or book a 48-hour done-for-you sprint.
        </p>
      </div>

      {/* 4 Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
        {PRICING_TIERS.map((tier) => {
          const isExternal = tier.ctaHref.startsWith('http');
          const highlight = tier.id === 'agency';
          return (
            <div
              key={tier.id}
              className={`rounded-[6px] p-6 flex flex-col justify-between bg-[#161b23] border ${
                highlight
                  ? 'border-[rgba(255,77,46,0.75)] shadow-deck'
                  : 'border-[#252d3a]'
              }`}
            >
              <div>
                <h2 className="font-display font-bold uppercase tracking-[0.03em] text-[18px] leading-snug text-[#f2efe9]">
                  {tier.name}
                </h2>
                <div className="mt-2">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-[2px] font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] border ${BADGE_TONE_CLASSES[tier.badgeTone]}`}
                  >
                    {tier.badge}
                  </span>
                </div>
                <div className="mt-3.5 flex items-baseline gap-2">
                  <span className="font-display font-bold text-3xl text-[#f2efe9] tabular-nums tracking-[0.02em]">
                    {tier.priceDisplay}
                  </span>
                  <span className="font-mono text-[11.5px] text-[#8592a4]">{tier.periodLabel}</span>
                </div>
                <p className="mt-1 font-mono text-[11.5px] font-semibold text-[#38bdf8]">
                  {tier.seats}
                </p>
                <p className="mt-3 text-[13.5px] leading-relaxed text-[#a8b3c2]">
                  {tier.summary}
                </p>

                <ul className="mt-5 space-y-2.5 text-[13px] text-[#f2efe9]">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check
                        className={`w-4 h-4 shrink-0 mt-0.5 ${FEATURE_CHECK_CLASSES[tier.id]}`}
                      />
                      <span className="text-[#a8b3c2]">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-[#252d3a]">
                <a
                  href={tier.ctaHref}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[4px] font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] border transition-colors ${CTA_BUTTON_CLASSES[tier.id]}`}
                >
                  {tier.ctaLabel}
                  {isExternal && <ExternalLink className="w-3.5 h-3.5" />}
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bilingual EN / TH Thai & SEA 48-Hour Agency Pilot Sprint Section */}
      <section
        id="sprint-th"
        className="rounded-[6px] border border-[#364152] bg-[#11151b] p-6 md:p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#252d3a] pb-4">
          <div>
            <h2 className="font-display font-bold uppercase tracking-[0.02em] text-xl md:text-2xl text-[#f2efe9]">
              {sprintLang === 'en'
                ? 'Thai & SEA 48-Hour Agency Pilot Sprint (฿15,000)'
                : 'แพ็กเกจทดลองผลิต Ad Creative Matrix ภายใน 48 ชั่วโมง (฿15,000)'}
            </h2>
            <p className="mt-1 text-[14px] text-[#a8b3c2]">
              {sprintLang === 'en'
                ? 'Paid via PromptPay or Thai bank transfer. 100% credited toward Month 1 of a ฿35,000–฿50,000/mo creative retainer if our batch beats your control ad.'
                : 'ชำระผ่าน PromptPay หรือโอนบัญชีธนาคารไทย — หากผลลัพธ์ชนะ Ad เดิม สามารถนำค่า Sprint ฿15,000 หักเป็นเครดิตเดือนแรกของ Retainer (฿35,000–฿50,000/เดือน) ได้ 100%'}
            </p>
          </div>

          <fieldset className="inline-flex rounded-[4px] border border-[#252d3a] bg-[#0d1015] p-1 shrink-0 self-start min-w-0 m-0">
            <legend className="sr-only">Sprint detail language</legend>
            <button
              type="button"
              aria-pressed={sprintLang === 'en'}
              onClick={() => setSprintLang('en')}
              className={`px-3 py-1 rounded-[2px] font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] transition-colors ${
                sprintLang === 'en' ? 'bg-[#ffb020] text-[#0b0d10]' : 'text-[#8592a4] hover:text-[#f2efe9]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              aria-pressed={sprintLang === 'th'}
              onClick={() => setSprintLang('th')}
              className={`px-3 py-1 rounded-[2px] font-mono text-[11.5px] font-semibold transition-colors ${
                sprintLang === 'th' ? 'bg-[#ffb020] text-[#0b0d10]' : 'text-[#8592a4] hover:text-[#f2efe9]'
              }`}
            >
              ภาษาไทย
            </button>
          </fieldset>
        </div>

        {sprintLang === 'en' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-[13.5px]">
            <div className="rounded-[4px] border border-[#252d3a] bg-[#161b23] p-4">
              <h3 className="font-display font-bold uppercase tracking-[0.03em] text-[#ffb020]">
                12–18 MP4 Variants
              </h3>
              <p className="mt-1.5 text-[#a8b3c2] leading-relaxed">
                1080p 60 fps, -14 LUFS audio polish across 3 hooks × 2–3 aspect ratios (9:16, 1:1, 16:9) with word-timed captions.
              </p>
            </div>
            <div className="rounded-[4px] border border-[#252d3a] bg-[#161b23] p-4">
              <h3 className="font-display font-bold uppercase tracking-[0.03em] text-[#ffb020]">
                Offline review.html Portal
              </h3>
              <p className="mt-1.5 text-[#a8b3c2] leading-relaxed">
                Single-file client approval matrix filterable by hook, language, and aspect ratio with JSON/CSV sign-off export.
              </p>
            </div>
            <div className="rounded-[4px] border border-[#252d3a] bg-[#161b23] p-4">
              <h3 className="font-display font-bold uppercase tracking-[0.03em] text-[#ffb020]">
                Meta &amp; TikTok ad-copy.csv
              </h3>
              <p className="mt-1.5 text-[#a8b3c2] leading-relaxed">
                UTF-8 BOM bulk sheet matching media-buyer filenames, primary text, headlines, CTAs, and UTM tracking tags.
              </p>
            </div>
            <div className="rounded-[4px] border border-[#252d3a] bg-[#161b23] p-4">
              <h3 className="font-display font-bold uppercase tracking-[0.03em] text-[#ffb020]">
                AD_ZONES Safe-Zone Audit
              </h3>
              <p className="mt-1.5 text-[#a8b3c2] leading-relaxed">
                Verified against TikTok and Meta Shop Now button overlays inside policy-safezone-report.html before shipping.
              </p>
            </div>
          </div>
        ) : (
          <div
            lang="th"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-[13.5px]"
          >
            <div className="rounded-[4px] border border-[#252d3a] bg-[#161b23] p-4">
              <h3 className="font-bold text-[#ffb020]">วิดีโอโฆษณา 12–18 ชิ้น</h3>
              <p className="mt-1.5 text-[#a8b3c2] leading-relaxed">
                MP4 1080p 60fps Mastered -14 LUFS ครบ 3 Hooks × หลายสัดส่วน (9:16, 1:1, 16:9) พร้อมเสียงพากย์ไทยและซับไตเติล Kinetic Captions
              </p>
            </div>
            <div className="rounded-[4px] border border-[#252d3a] bg-[#161b23] p-4">
              <h3 className="font-bold text-[#ffb020]">พอร์ทัลตรวจงาน review.html</h3>
              <p className="mt-1.5 text-[#a8b3c2] leading-relaxed">
                ไฟล์เดียวเปิดออฟไลน์ได้ทันที กรองดูตาม Hook / Aspect กด Approve หรือคอมเมนต์ และ Export Sign-Off JSON/CSV ส่งกลับทีมได้
              </p>
            </div>
            <div className="rounded-[4px] border border-[#252d3a] bg-[#161b23] p-4">
              <h3 className="font-bold text-[#ffb020]">ตาราง Copy (ad-copy.csv)</h3>
              <p className="mt-1.5 text-[#a8b3c2] leading-relaxed">
                UTF-8 BOM เปิดใน Excel ภาษาไทยไม่เพี้ยน ครบ Primary Text, Headline, CTA และ UTM Parameters แยกตาม Hook และ Aspect
              </p>
            </div>
            <div className="rounded-[4px] border border-[#252d3a] bg-[#161b23] p-4">
              <h3 className="font-bold text-[#ffb020]">ตรวจ Safe Zone &amp; Policy</h3>
              <p className="mt-1.5 text-[#a8b3c2] leading-relaxed">
                ยืนยันการจัดวางไม่ชนปุ่ม Shop Now ของ TikTok / Meta Reels (AD_ZONES) พร้อมเอกสาร policy-safezone-report.html
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Entitlement Comparison Table */}
      <section className="space-y-4">
        <h2 className="font-display font-bold uppercase tracking-[0.02em] text-2xl text-[#f2efe9]">
          Plan comparison &amp; entitlements
        </h2>
        <div className="overflow-x-auto rounded-[6px] border border-[#252d3a] bg-[#161b23]">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[#252d3a] bg-[#11151b] font-mono text-[11.5px] uppercase tracking-[0.06em] text-[#f2efe9]">
                <th className="py-3.5 px-4 font-semibold">Capability</th>
                <th className="py-3.5 px-4 font-semibold text-[#b8ff3b]">MIT Core ($0)</th>
                <th className="py-3.5 px-4 font-semibold text-[#ff7158]">Solo Pro ($39/mo)</th>
                <th className="py-3.5 px-4 font-semibold text-[#ff7158]">Agency ($99/mo)</th>
                <th className="py-3.5 px-4 font-semibold text-[#ffb020]">48h Sprint (฿15,000)</th>
              </tr>
            </thead>
            <tbody>
              {ENTITLEMENT_MATRIX.map((row) => (
                <tr key={row.capability} className="border-b border-[#252d3a] last:border-b-0">
                  <td className="py-3 px-4 font-medium text-[#f2efe9]">{row.capability}</td>
                  <td className="py-3 px-4 text-[#a8b3c2]">{row.mit}</td>
                  <td className="py-3 px-4 text-[#f2efe9]">{row.solo}</td>
                  <td className="py-3 px-4 text-[#f2efe9]">{row.agency}</td>
                  <td className="py-3 px-4 text-[#a8b3c2]">{row.sprint}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Remotion Licensing Transparency */}
      <section
        id="remotion-license"
        className="rounded-[6px] border border-[rgba(56,189,248,0.4)] bg-[rgba(56,189,248,0.08)] p-6 flex flex-col md:flex-row gap-4 items-start"
      >
        <Info className="w-5 h-5 text-[#38bdf8] shrink-0 mt-0.5" />
        <div className="space-y-2 text-[14px] text-[#f2efe9]">
          <h2 className="font-display font-bold uppercase tracking-[0.03em] text-[17px]">
            Remotion Licensing Transparency (1–3 Seat vs. 4+ Employee Teams)
          </h2>
          <p className="text-[#a8b3c2] leading-relaxed">
            Code Motion uses Remotion for local rendering. Remotion permits free commercial usage for individuals and boutique teams with{' '}
            <strong className="text-[#f2efe9]">up to 3 team members</strong>. Organizations with{' '}
            <strong className="text-[#f2efe9]">4+ employees</strong> running Remotion locally must hold a{' '}
            <strong className="text-[#f2efe9]">BYO Remotion Company License</strong> during Phase 1 until our own Phase 2 Playwright +{' '}
            <code className="font-mono text-[12.5px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
              ffmpeg
            </code>{' '}
            deterministic Canvas renderer ships.
          </p>
        </div>
      </section>

      {/* Honest Fallback / Pro Access Anchor */}
      <section
        id="get-pro"
        className="rounded-[6px] border border-[#364152] bg-[#161b23] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
      >
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display font-bold uppercase tracking-[0.02em] text-xl text-[#f2efe9]">
            {isWaitlistMode
              ? 'Request Code Motion Pro access or book a 48h sprint'
              : 'Direct Stripe checkout & GitHub repository onboarding'}
          </h2>
          <p className="text-[14px] text-[#a8b3c2] leading-relaxed">
            {isWaitlistMode
              ? 'Direct Stripe checkout links are not yet bound to this static build. Reach out via the contact section on krseisenh.web.app/#contact to request Pro access or book a 48h sprint, or install the free MIT baseline immediately.'
              : 'Your CMPRO-... license key validates against Cloudflare KV with a 7-day offline cache and optional GitHub collaborator invite.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <a
            href={CONTACT_INQUIRY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[4px] bg-[#ff4d2e] hover:bg-[#ff6448] border border-[#ff4d2e] font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#0b0d10] transition-colors"
          >
            Contact for Pro / 48h Sprint
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[4px] border border-[#364152] bg-[#11151b] hover:bg-[#1c232d] hover:border-[#a8b3c2] font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#f2efe9] transition-colors"
          >
            View MIT Repo
          </a>
        </div>
      </section>
    </div>
  );
}
