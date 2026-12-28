import type { Metadata } from 'next';
import { ExternalLink, GitBranch, MessageSquare, Sparkles } from 'lucide-react';
import { PlatformNavbar } from '@/components/navigation/PlatformNavbar';
import { PlatformFooter } from '@/components/navigation/PlatformFooter';
import {
  CONTACT_INQUIRY_URL,
  GITHUB_ISSUES_URL,
  GITHUB_REPO_URL,
} from '@/components/site/siteMetrics';

export const metadata: Metadata = {
  title: 'Feedback & Style Requests — Code Motion',
  description: 'Report issues, request new Canvas 2D style engines, or inquire about Code Motion Pro.',
};

export default function FeedbackPage() {
  return (
    <div className="relative z-10 min-h-screen bg-transparent text-[#f2efe9] flex flex-col">
      <PlatformNavbar />
      <main className="flex-1 mx-auto max-w-4xl w-full px-4 md:px-6 py-12 md:py-16 space-y-8">
        <div>
          <h1 className="font-display font-bold uppercase tracking-[0.02em] text-3xl md:text-4xl text-[#f2efe9]">
            Feedback, Issues &amp; Style Requests
          </h1>
          <p className="mt-3 text-[15px] text-[#a8b3c2] leading-relaxed">
            This static site runs zero backend forms or telemetry trackers. All bug reports, prompt template improvements, and new style requests live publicly on GitHub.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-6 flex flex-col justify-between">
            <div>
              <MessageSquare className="w-5 h-5 text-[#ff4d2e]" />
              <h2 className="mt-3 font-display font-bold uppercase tracking-[0.03em] text-[17px] text-[#f2efe9]">
                Report a Rendering Bug
              </h2>
              <p className="mt-2 text-[13.5px] text-[#a8b3c2] leading-relaxed">
                Share failing example IDs, lint-stills output, or Bun/Remotion environment logs on GitHub Issues.
              </p>
            </div>
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold text-[#38bdf8] hover:underline"
            >
              <span>Open GitHub Issue</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-6 flex flex-col justify-between">
            <div>
              <Sparkles className="w-5 h-5 text-[#b8ff3b]" />
              <h2 className="mt-3 font-display font-bold uppercase tracking-[0.03em] text-[17px] text-[#f2efe9]">
                Contribute a Style Engine
              </h2>
              <p className="mt-2 text-[13.5px] text-[#a8b3c2] leading-relaxed">
                Scaffold with bun run new-style, add a deterministic Canvas 2D renderer + SOUND.kit mapping, and open a PR.
              </p>
            </div>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold text-[#38bdf8] hover:underline"
            >
              <span>View Repository</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="rounded-[6px] border border-[#252d3a] bg-[#161b23] p-6 flex flex-col justify-between">
            <div>
              <GitBranch className="w-5 h-5 text-[#ffb020]" />
              <h2 className="mt-3 font-display font-bold uppercase tracking-[0.03em] text-[17px] text-[#f2efe9]">
                Pro &amp; 48h Sprint Inquiries
              </h2>
              <p className="mt-2 text-[13.5px] text-[#a8b3c2] leading-relaxed">
                Review Solo Pro ($39/mo), Agency ($99/mo), and Thai/SEA ฿15,000 pilot deliverables before subscribing.
              </p>
            </div>
            <a
              href={CONTACT_INQUIRY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold text-[#38bdf8] hover:underline"
            >
              <span>Send Inquiry on krseisenh.web.app</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </main>
      <PlatformFooter />
    </div>
  );
}
