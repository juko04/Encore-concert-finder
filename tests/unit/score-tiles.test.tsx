// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  ScoreTiles,
  factorTitle,
  scoreTintColor,
  scoreVerdict,
} from '@/components/index/ScoreTiles';

describe('score helpers', () => {
  it('maps scores to verdict words at the documented cutoffs', () => {
    expect(scoreVerdict(100)).toBe('Strong');
    expect(scoreVerdict(75)).toBe('Strong');
    expect(scoreVerdict(74.9)).toBe('Good');
    expect(scoreVerdict(55)).toBe('Good');
    expect(scoreVerdict(50)).toBe('Fair');
    expect(scoreVerdict(35)).toBe('Fair');
    expect(scoreVerdict(34.9)).toBe('Low');
    expect(scoreVerdict(0)).toBe('Low');
  });

  it('titles factors as "<Name> Fit"', () => {
    expect(factorTitle('artist')).toBe('Artist Fit');
    expect(factorTitle('distance')).toBe('Distance Fit');
  });

  it('runs red -> orange -> green and clamps out-of-range scores', () => {
    const red = scoreTintColor(0, 0);
    const orange = scoreTintColor(50, 0);
    const green = scoreTintColor(100, 0);
    expect(red).toBe('#d93a2b');
    expect(orange).toBe('#f29a1f');
    expect(green).toBe('#1f9d55');
    expect(scoreTintColor(-20, 0)).toBe(red);
    expect(scoreTintColor(140, 0)).toBe(green);
  });
});

describe('ScoreTiles', () => {
  const factors = {
    artist: {
      score: 69,
      explanation: 'Spotify: trending up in your listening',
    },
    distance: { score: 65.6, explanation: 'Close to home' },
    price: { score: 50, explanation: 'No ticket budget configured' },
  };

  it('renders one tile per factor with its score, verdict and explanation', () => {
    render(<ScoreTiles factors={factors} overallScore={64.4} />);
    const artist = screen.getByTestId('score-tile-artist');
    expect(artist).toHaveTextContent('Artist Fit');
    expect(artist).toHaveTextContent('69');
    expect(artist).toHaveTextContent('Good');
    expect(artist).toHaveTextContent('Spotify: trending up in your listening');
    expect(screen.getByTestId('score-tile-distance')).toHaveTextContent('65.6');
    expect(screen.getByTestId('score-tile-price')).toHaveTextContent('Fair');
  });

  it('places the overall-score dot on the 0-100 bar, clamped', () => {
    const { rerender } = render(
      <ScoreTiles factors={factors} overallScore={64.4} />,
    );
    expect(screen.getByTestId('overall-score-dot').style.left).toBe('64.4%');
    rerender(<ScoreTiles factors={factors} overallScore={250} />);
    expect(screen.getByTestId('overall-score-dot').style.left).toBe('100%');
  });

  it('omits the dot without an overall score and renders nothing without factors', () => {
    const { rerender, container } = render(
      <ScoreTiles factors={factors} overallScore={null} />,
    );
    expect(screen.queryByTestId('overall-score-dot')).not.toBeInTheDocument();
    rerender(<ScoreTiles factors={{}} overallScore={50} />);
    expect(container.innerHTML).toBe('');
  });

  it('shows each weight, its points and the sum when weights are known', () => {
    const weighted = {
      artist: { score: 40, weight: 70, explanation: 'Unfamiliar' },
      distance: { score: 100, weight: 17, explanation: 'Close' },
      price: { score: 50, weight: 13, explanation: 'Neutral' },
    };
    const { rerender } = render(
      <ScoreTiles factors={weighted} overallScore={51.5} />,
    );
    expect(screen.getByTestId('score-weight-artist')).toHaveTextContent(
      '× 70% weight = 28 pts',
    );
    expect(screen.getByTestId('score-weight-price')).toHaveTextContent(
      '× 13% weight = 6.5 pts',
    );
    expect(screen.getByTestId('score-sum')).toHaveTextContent(
      '28 + 17 + 6.5 = 51.5% match',
    );
    rerender(<ScoreTiles factors={weighted} overallScore={0} isSuppressed />);
    expect(screen.getByTestId('score-sum')).toHaveTextContent(
      '= 0 (suppressed: disliked artist)',
    );
  });

  it('hides the weight lines and sum when weights are missing', () => {
    render(<ScoreTiles factors={factors} overallScore={64.4} />);
    expect(screen.queryByTestId('score-weight-artist')).not.toBeInTheDocument();
    expect(screen.queryByTestId('score-sum')).not.toBeInTheDocument();
  });

  it('leaves a left-out factor out of the sum and uses the engine points', () => {
    render(
      <ScoreTiles
        factors={{
          artist: { score: 40, weight: 84.6, points: 33.8, explanation: 'A' },
          distance: {
            score: 50,
            weight: 0,
            points: 0,
            explanation: 'Set your city to score distance',
            missing: {
              kind: 'left_out',
              message: 'Set your city to score distance',
              action: 'location',
            },
          },
          price: { score: 50, weight: 15.4, points: 7.7, explanation: 'P' },
        }}
        overallScore={41.6}
      />,
    );
    expect(
      screen.queryByTestId('score-weight-distance'),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('score-weight-artist')).toHaveTextContent(
      '× 84.6% weight = 33.8 pts',
    );
    expect(screen.getByTestId('score-sum')).toHaveTextContent(
      '33.8 + 7.7 ≈ 41.6% match',
    );
  });
});
