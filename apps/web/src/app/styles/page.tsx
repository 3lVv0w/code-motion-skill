import type { Metadata } from 'next';
import { PlatformNavbar } from '@/components/navigation/PlatformNavbar';
import { PlatformFooter } from '@/components/navigation/PlatformFooter';
import { StyleExplorer } from '@/components/site/StyleExplorer';

export const metadata: Metadata = {
  title: '32 Visual Style Engines — Code Motion',
  description:
    'Browse all 32 MIT Canvas 2D style engines and 3 Code Motion Pro commercial ad styles, complete with sound macros and live browser playground previews.',
};

export default function StylesPage() {
  return (
    <div className="relative z-10 min-h-screen bg-transparent text-[#f2efe9] flex flex-col">
      <PlatformNavbar />
      <main className="flex-1">
        <StyleExplorer />
      </main>
      <PlatformFooter />
    </div>
  );
}
