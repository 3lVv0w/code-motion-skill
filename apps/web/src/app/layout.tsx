import type { Metadata } from 'next';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: 'Code Motion — Deterministic Product Videos & Ad Matrices as Code',
  description:
    'Make, version, and re-render product explainers, Shorts, and multi-aspect ad matrices as deterministic JavaScript and Web Audio with Remotion across 32 built-in style engines.',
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
