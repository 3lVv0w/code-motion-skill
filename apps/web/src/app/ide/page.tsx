import type { Metadata } from 'next';
import { PlatformNavbar } from '@/components/navigation/PlatformNavbar';
import { PlatformFooter } from '@/components/navigation/PlatformFooter';
import { IdeInstallHub } from '@/components/site/IdeInstallHub';

export const metadata: Metadata = {
  title: 'IDE & CLI Install — Code Motion',
  description:
    'Install the MIT code-motion skill into Antigravity, Claude Code, Codex, Cursor, OpenCode, or run standalone with Bun + Remotion.',
};

export default function IdePage() {
  return (
    <div className="relative z-10 min-h-screen bg-transparent text-[#f2efe9] flex flex-col">
      <PlatformNavbar />
      <main className="flex-1">
        <IdeInstallHub />
      </main>
      <PlatformFooter />
    </div>
  );
}
