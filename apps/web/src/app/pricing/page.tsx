import type { Metadata } from 'next';
import { PlatformNavbar } from '@/components/navigation/PlatformNavbar';
import { PlatformFooter } from '@/components/navigation/PlatformFooter';
import { PricingHub } from '@/components/site/PricingHub';

export const metadata: Metadata = {
  title: 'Pricing & 48h Agency Sprint — Code Motion',
  description:
    'Free MIT open-source core vs. Code Motion Pro ($39/mo Solo, $99/mo Agency) and ฿15,000 Thai/SEA 48-Hour Agency Pilot Sprint.',
};

export default function PricingPage() {
  return (
    <div className="relative z-10 min-h-screen bg-transparent text-[#f2efe9] flex flex-col">
      <PlatformNavbar />
      <main className="flex-1">
        <PricingHub />
      </main>
      <PlatformFooter />
    </div>
  );
}
