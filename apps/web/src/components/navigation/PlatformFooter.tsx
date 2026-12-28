import { CodeMotionLogo } from '@/components/common/CodeMotionLogo';
import { GITHUB_ISSUES_URL, GITHUB_REPO_URL } from '@/components/site/siteMetrics';

export function PlatformFooter() {
  return (
    <footer className="relative z-10 border-t border-[#252d3a] bg-[#11151b] text-[#a8b3c2]">
      <div className="mx-auto max-w-6xl px-4 md:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-1 space-y-3">
          <a
            href="/"
            className="inline-flex items-center gap-2.5 text-[#f2efe9] hover:opacity-90 transition-opacity"
          >
            <CodeMotionLogo className="w-6 h-6" />
            <span className="font-display font-bold text-[18px] tracking-[0.09em] uppercase text-[#f2efe9]">
              CODE-MOTION
            </span>
          </a>
          <p className="text-[13px] leading-relaxed text-[#a8b3c2]">
            Deterministic product videos, explainers, and paid social ad matrices authored as plain JavaScript and Web Audio in Git.
          </p>
        </div>

        <div className="space-y-2.5 text-[13px]">
          <h3 className="font-display font-bold text-[14px] uppercase tracking-[0.08em] text-[#f2efe9]">
            Open Source (MIT)
          </h3>
          <ul className="space-y-2">
            <li>
              <a href="/ide/" className="hover:text-[#38bdf8] transition-colors">
                IDE &amp; CLI Install
              </a>
            </li>
            <li>
              <a href="/styles/" className="hover:text-[#38bdf8] transition-colors">
                32 Style Engines
              </a>
            </li>
            <li>
              <a href="/resources/" className="hover:text-[#38bdf8] transition-colors">
                Interaction Library (47)
              </a>
            </li>
            <li>
              <a href="/gallery/index.html" className="hover:text-[#38bdf8] transition-colors">
                Live Style Playground
              </a>
            </li>
            <li>
              <a href="/#examples" className="hover:text-[#38bdf8] transition-colors">
                Canonical Examples
              </a>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5 text-[13px]">
          <h3 className="font-display font-bold text-[14px] uppercase tracking-[0.08em] text-[#f2efe9]">
            Pro &amp; Agencies
          </h3>
          <ul className="space-y-2">
            <li>
              <a href="/pricing/" className="hover:text-[#38bdf8] transition-colors">
                Solo Pro ($39/mo) &amp; Agency ($99/mo)
              </a>
            </li>
            <li>
              <a href="/pricing/#sprint-th" className="hover:text-[#38bdf8] transition-colors">
                48h Thai / SEA Sprint (฿15,000)
              </a>
            </li>
            <li>
              <a href="/pricing/#remotion-license" className="hover:text-[#38bdf8] transition-colors">
                Remotion Licensing Rules
              </a>
            </li>
            <li>
              <a href="/feedback/" className="hover:text-[#38bdf8] transition-colors">
                Issues &amp; Style Requests
              </a>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5 text-[13px]">
          <h3 className="font-display font-bold text-[14px] uppercase tracking-[0.08em] text-[#f2efe9]">
            Project &amp; Legal
          </h3>
          <ul className="space-y-2">
            <li>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#38bdf8] transition-colors"
              >
                GitHub Repository
              </a>
            </li>
            <li>
              <a
                href={GITHUB_ISSUES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#38bdf8] transition-colors"
              >
                Report a Bug
              </a>
            </li>
            <li>
              <a href="/privacy/" className="hover:text-[#38bdf8] transition-colors">
                Privacy Policy
              </a>
            </li>
            <li>
              <a href="/terms/" className="hover:text-[#38bdf8] transition-colors">
                Terms &amp; MIT / Pro Boundary
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#252d3a] bg-[#0b0d10]">
        <div className="mx-auto max-w-6xl px-4 md:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 font-mono text-[11.5px] text-[#8592a4]">
          <span>Code Motion Skill (MIT v0.7.13 baseline) &middot; @code-motion/pro (Commercial)</span>
          <span>Static export &middot; Zero tracking cookies</span>
        </div>
      </div>
    </footer>
  );
}
