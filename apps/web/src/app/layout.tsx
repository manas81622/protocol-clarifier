import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Protocol Clarifier — Constraint-Aware Clinical Trial Engine',
  description:
    'Plain-English clinical trial search with PostgreSQL tsvector + pgvector hybrid retrieval, cross-encoder reranking, and deterministic three-state eligibility auditing (PASS / FAIL / UNKNOWN).',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
