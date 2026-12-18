import type { Metadata } from 'next';
import { Inter, JetBrains_Mono, Newsreader } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Protocol Clarifier — Clinical Trial Search & Eligibility Auditor',
  description:
    'Plain-English clinical trial search over ClinicalTrials.gov v2 using PostgreSQL tsvector + pgvector hybrid retrieval, cross-encoder reranking, and deterministic eligibility auditing.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#FAF9F6] font-sans text-[#1A1917] antialiased selection:bg-[#0F4C5C]/15 selection:text-[#0B3B48]">
        {children}
      </body>
    </html>
  );
}
