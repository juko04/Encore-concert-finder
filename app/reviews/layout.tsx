import React from 'react';
import { notFound } from 'next/navigation';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { isReviewsDemoEnabled } from '@/lib/reviews-demo/guard';
import { Header } from '@/components/index/Header';
import { DemoBanner } from '@/components/reviews/DemoBanner';
import { ReviewsSubNav } from '@/components/reviews/ReviewsSubNav';

export const dynamic = 'force-dynamic';

export default async function ReviewsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isReviewsDemoEnabled()) {
    notFound();
  }
  const user = await getAuthenticatedUser();

  return (
    <div className="min-h-screen bg-[#fafaf9] text-zinc-900">
      <Header isAuthenticated={Boolean(user)} userEmail={user?.email} />
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <DemoBanner />
        <ReviewsSubNav />
        {children}
      </main>
    </div>
  );
}
