import type { Metadata } from 'next';
import { PlatformNavbar } from '@/components/navigation/PlatformNavbar';
import { PlatformFooter } from '@/components/navigation/PlatformFooter';
import { InteractionLibrary } from '@/components/site/InteractionLibrary';

export const metadata: Metadata = {
  title: 'Interaction Library (47 Resources) — Code Motion',
  description:
    'Browse 47 curated open-source UI interaction resources across 6 collections from Zer0th alongside deterministic window.MOTION_KIT Canvas 2D primitives and live playground experiments.',
};

export default function ResourcesPage() {
  return (
    <div className="relative z-10 min-h-screen bg-transparent text-[#f2efe9] flex flex-col">
      <PlatformNavbar />
      <main className="flex-1">
        <InteractionLibrary />
      </main>
      <PlatformFooter />
    </div>
  );
}
