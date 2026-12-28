import type { Metadata } from 'next';
import { PlatformNavbar } from '@/components/navigation/PlatformNavbar';
import { PlatformFooter } from '@/components/navigation/PlatformFooter';

export const metadata: Metadata = {
  title: 'Privacy Policy — Code Motion',
  description: 'Static-site privacy commitments for Code Motion and the local 32-Style Playground.',
};

export default function PrivacyPage() {
  return (
    <div className="relative z-10 min-h-screen bg-transparent text-[#f2efe9] flex flex-col">
      <PlatformNavbar />
      <main className="flex-1 mx-auto max-w-3xl w-full px-4 md:px-6 py-12 md:py-16 space-y-6">
        <h1 className="font-display font-bold uppercase tracking-[0.02em] text-3xl text-[#f2efe9]">
          Privacy Policy
        </h1>
        <p className="text-[15px] text-[#a8b3c2] leading-relaxed">
          This Code Motion website is a pure static Next.js export with zero user authentication, zero analytics cookies, and zero third-party tracking scripts. All web fonts and the 32-Style Canvas Playground are self-hosted directly alongside the site.
        </p>
        <section className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 space-y-2">
          <h2 className="font-display font-bold uppercase tracking-[0.03em] text-lg text-[#f2efe9]">
            Local Execution &amp; Playground
          </h2>
          <p className="text-[14px] text-[#a8b3c2] leading-relaxed">
            Running the MIT{' '}
            <code className="font-mono text-[12.5px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
              code-motion-skill
            </code>{' '}
            repository executes locally via Bun, Chrome/Remotion, and optional bring-your-own API keys stored in your own{' '}
            <code className="font-mono text-[12.5px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
              .env
            </code>{' '}
            file. The live{' '}
            <code className="font-mono text-[12.5px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
              /gallery/index.html
            </code>{' '}
            playground renders Canvas 2D previews purely inside your browser tab.
          </p>
        </section>
        <section className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 space-y-2">
          <h2 className="font-display font-bold uppercase tracking-[0.03em] text-lg text-[#f2efe9]">
            Commercial Licensing &amp; Billing
          </h2>
          <p className="text-[14px] text-[#a8b3c2] leading-relaxed">
            If you later subscribe to{' '}
            <code className="font-mono text-[12.5px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#ff7158]">
              @code-motion/pro
            </code>{' '}
            via Direct Stripe, Stripe handles payment processing and the Cloudflare Worker license gate stores only license key entitlement metadata, seat counts, and optional GitHub collaborator handles.
          </p>
        </section>
      </main>
      <PlatformFooter />
    </div>
  );
}
