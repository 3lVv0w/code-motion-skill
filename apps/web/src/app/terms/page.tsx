import type { Metadata } from 'next';
import { PlatformNavbar } from '@/components/navigation/PlatformNavbar';
import { PlatformFooter } from '@/components/navigation/PlatformFooter';

export const metadata: Metadata = {
  title: 'Terms & Licensing Boundary — Code Motion',
  description: 'Open-source MIT baseline vs. commercial @code-motion/pro licensing and Remotion rules.',
};

export default function TermsPage() {
  return (
    <div className="relative z-10 min-h-screen bg-transparent text-[#f2efe9] flex flex-col">
      <PlatformNavbar />
      <main className="flex-1 mx-auto max-w-3xl w-full px-4 md:px-6 py-12 md:py-16 space-y-6">
        <h1 className="font-display font-bold uppercase tracking-[0.02em] text-3xl text-[#f2efe9]">
          Terms &amp; Open-Core Boundary
        </h1>
        <section className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 space-y-2">
          <h2 className="font-display font-bold uppercase tracking-[0.03em] text-lg text-[#b8ff3b]">
            MIT Open-Source Core (code-motion-skill)
          </h2>
          <p className="text-[14px] text-[#a8b3c2] leading-relaxed">
            The{' '}
            <code className="font-mono text-[12.5px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
              code-motion-skill
            </code>{' '}
            repository (
            <code className="font-mono text-[12.5px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#f2efe9]">
              v0.7.13
            </code>{' '}
            baseline) including{' '}
            <code className="font-mono text-[12.5px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#38bdf8]">
              SKILL.md
            </code>
            , all 32 built-in Canvas 2D style engines, local Studio UI, and CLI scripts is licensed under the MIT License.
          </p>
        </section>
        <section className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 space-y-2">
          <h2 className="font-display font-bold uppercase tracking-[0.03em] text-lg text-[#ff7158]">
            Commercial Proprietary Add-On (@code-motion/pro)
          </h2>
          <p className="text-[14px] text-[#a8b3c2] leading-relaxed">
            The private{' '}
            <code className="font-mono text-[12.5px] bg-[#0d1015] border border-[#252d3a] px-1.5 py-0.5 rounded-[2px] text-[#ff7158]">
              code-motion-pro
            </code>{' '}
            repository, Multi-Brand Kits, 3 Pro ad engines, 5 commercial ad blueprints, and Ad-Manager delivery bundle tools are proprietary commercial software licensed per active seat ($39/mo Solo Pro 1 seat, $99/mo Agency up to 3 seats).
          </p>
        </section>
        <section className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-5 space-y-2">
          <h2 className="font-display font-bold uppercase tracking-[0.03em] text-lg text-[#38bdf8]">
            Remotion Dependency Notice
          </h2>
          <p className="text-[14px] text-[#a8b3c2] leading-relaxed">
            Local MP4 rendering uses Remotion. Individuals and teams with up to 3 members qualify under Remotion&apos;s free threshold; organizations with 4+ employees running Remotion locally require a separate Remotion Company License from remotion.dev.
          </p>
        </section>
      </main>
      <PlatformFooter />
    </div>
  );
}
