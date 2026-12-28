import type { Metadata } from 'next';
import '@/styles/globals.css';

const SITE_URL = 'https://code-motion-skill.web.app';
const SITE_TITLE = 'Code Motion — Deterministic Product Videos & Ad Matrices as Code';
const SITE_DESC =
  'Make, version, and re-render product explainers, Shorts, and multi-aspect ad matrices as deterministic JavaScript and Web Audio with Remotion across 32 built-in style engines.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESC,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'Code Motion',
    title: SITE_TITLE,
    description: SITE_DESC,
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Code Motion — Deterministic Product Videos & Ad Matrices as Code across 32 Style Engines',
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESC,
    images: ['/og-image.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0b0d10] text-[#f2efe9] font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
