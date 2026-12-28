import { PlatformNavbar } from '@/components/navigation/PlatformNavbar';
import { PlatformFooter } from '@/components/navigation/PlatformFooter';
import { HeroWorkbench } from '@/components/site/HeroWorkbench';
import { HomeSections } from '@/components/site/HomeSections';

export default function HomePage() {
  return (
    <div className="relative z-10 min-h-screen bg-transparent text-[#f2efe9] flex flex-col">
      <PlatformNavbar />
      <main className="flex-1">
        <HeroWorkbench />
        <HomeSections />
      </main>
      <PlatformFooter />
    </div>
  );
}
