'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu, Play, X } from 'lucide-react';

const NAV_LINKS = [
  { label: 'Install', href: '/ide/' },
  { label: '32 Styles', href: '/styles/' },
  { label: 'Interactions', href: '/resources/' },
  { label: 'Examples', href: '/#examples' },
  { label: 'Pricing', href: '/pricing/' },
];

export function PlatformNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname() || '/';
  const normalizedPath = pathname === '/' ? '/' : `${pathname.replace(/\/+$/, '')}/`;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-50 w-full bg-[#0b0d10]/95 backdrop-blur-md border-b border-[#252d3a]">
      <div className="mx-auto max-w-7xl h-[52px] px-4 md:px-6 flex items-center justify-between gap-4">
        <a
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          className="inline-flex items-center gap-2.5 text-[#f2efe9] hover:opacity-90 transition-opacity shrink-0"
          aria-label="Code Motion Home"
        >
          <span
            className="w-2 h-2 rounded-full bg-[#ff4d2e] border border-[#f2efe9]/35 shrink-0"
            aria-hidden="true"
          />
          <span className="font-display font-bold text-[18px] leading-none tracking-[0.09em] uppercase text-[#f2efe9] whitespace-nowrap">
            CODE-MOTION
          </span>
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-1 bg-[#11151b] border border-[#252d3a] rounded-[4px] p-[3px]"
        >
          {NAV_LINKS.map((item) => {
            const isActive =
              item.href !== '/#examples' && normalizedPath === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`h-[30px] px-3 rounded-[2px] border font-mono text-[11px] font-semibold uppercase tracking-[0.08em] inline-flex items-center justify-center transition-colors whitespace-nowrap ${
                  isActive
                    ? 'text-[#f2efe9] bg-[rgba(255,77,46,0.14)] border-[rgba(255,77,46,0.45)]'
                    : 'text-[#8592a4] border-transparent hover:text-[#f2efe9] hover:bg-white/[0.05]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/gallery/index.html"
            className="inline-flex items-center justify-center gap-1.5 h-[34px] px-3.5 rounded-[4px] bg-[#ff4d2e] hover:bg-[#ff6448] text-[#0b0d10] font-mono text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>Style Playground</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden w-[34px] h-[34px] inline-flex items-center justify-center rounded-[4px] border border-[#252d3a] bg-[#161b23] text-[#a8b3c2] hover:text-[#f2efe9] hover:border-[#364152] transition-colors"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden bg-[#11151b] border-t border-[#252d3a] px-4 py-3 space-y-1">
          {NAV_LINKS.map((item) => {
            const isActive =
              item.href !== '/#examples' && normalizedPath === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-[4px] font-mono text-[12px] font-semibold uppercase tracking-[0.06em] border ${
                  isActive
                    ? 'bg-[rgba(255,77,46,0.14)] border-[rgba(255,77,46,0.45)] text-[#f2efe9]'
                    : 'border-transparent text-[#a8b3c2] hover:bg-[#161b23] hover:text-[#f2efe9]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
          <a
            href="/feedback/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-[4px] font-mono text-[12px] font-semibold uppercase tracking-[0.06em] text-[#8592a4] hover:bg-[#161b23] hover:text-[#f2efe9]"
          >
            Feedback &amp; Issues
          </a>
        </div>
      )}
    </header>
  );
}
