import { SCORING, STARS } from './config';

export interface RoundResult {
  clean: number;
  calm: number;
  secondsLeft: number;
  failed: boolean;
}

export function starsFor(r: RoundResult): number {
  if (r.failed) return 1;
  return STARS.find((s) => r.clean >= s.clean && r.calm >= s.calm && r.secondsLeft >= s.left)?.stars ?? 1;
}

export function pointsFor(r: RoundResult): number {
  const clean = r.clean * SCORING.perCleanPercent;
  if (r.failed) return Math.round(clean * SCORING.failFactor);
  const time = Math.min(SCORING.maxTimeBonus, r.secondsLeft * SCORING.perSecondLeft);
  return Math.round(clean + starsFor(r) * SCORING.perStar + time);
}
