import React from 'react';
import { splitBackToBack } from '@/lib/events/back-to-back';

/** An act's name as shown in titles; the "b2b" between two performers is small and muted. */
export function BillingName({ name }: { name: string }) {
  const performers = splitBackToBack(name);
  if (performers.length < 2) return <>{name}</>;
  return (
    <>
      {performers.map((performer, index) => (
        <React.Fragment key={`${performer}-${index}`}>
          {index > 0 && (
            <>
              {' '}
              <span className="text-[0.7em] font-medium text-zinc-500">
                b2b
              </span>{' '}
            </>
          )}
          {performer}
        </React.Fragment>
      ))}
    </>
  );
}
