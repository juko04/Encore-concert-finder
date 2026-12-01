import { describe, expect, it } from 'vitest';
import { calculatePriceFactor } from '@/lib/recommendation/factors/price';

describe('price factor explanations format dollar amounts', () => {
  it('shows cents with two decimals, never a single trailing digit', () => {
    const res = calculatePriceFactor({
      minPrice: 55.3,
      currency: 'USD',
      eventKind: 'concert',
      maxNormalTicketPrice: 100,
    });
    expect(res.factorScore.explanation).toContain('$55.30');
    expect(res.factorScore.explanation).not.toMatch(/\$55\.3(?!0)/);
    expect(res.factorScore.explanation).toContain('$100 threshold');
  });

  it('keeps whole-dollar prices whole when no budget is set', () => {
    const res = calculatePriceFactor({
      minPrice: 25,
      currency: 'USD',
      eventKind: 'concert',
    });
    expect(res.factorScore.explanation).toContain('Tickets from $25 USD');
  });
});
