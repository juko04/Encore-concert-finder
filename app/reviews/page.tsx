import React from 'react';
import { ReviewsHub } from '@/components/reviews/ReviewsHub';

interface ReviewsPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function ReviewsPage({ searchParams }: ReviewsPageProps) {
  const { tab } = await searchParams;
  return <ReviewsHub tab={tab === 'artists' ? 'artists' : 'venues'} />;
}
