import React from 'react';
import { notFound } from 'next/navigation';
import { findDemoSubject } from '@/lib/reviews-demo/data';
import { SubjectProfile } from '@/components/reviews/SubjectProfile';

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function ArtistReviewsPage({ params }: Props) {
  const { slug } = await params;
  const subject = findDemoSubject('artist', slug);
  if (!subject) notFound();
  return <SubjectProfile subject={subject} />;
}
