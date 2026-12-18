import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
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
    <html lang="en" className={`dark ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#05070A] font-sans text-[#F4F6F9] antialiased selection:bg-teal-400/20 selection:text-teal-200">
        {children}
      </body>
    </html>
  );
}
