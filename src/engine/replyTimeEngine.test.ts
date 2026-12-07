import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONVERSATION_TAU,
  calculateReplyTime,
  computeOptimalWaitSeconds,
  getCountdownSnapshot,
} from './replyTimeEngine';

describe('ReplyTime Single-Input Engine — d* = m × ln(1 + τ / m)', () => {
  it('uses a fixed configurable τ default of 60 minutes', () => {
    expect(DEFAULT_CONVERSATION_TAU.value).toBe(60);
    expect(DEFAULT_CONVERSATION_TAU.unit).toBe('minutes');
  });

  it('computes the exact paper example for 12h 0m 0s with τ = 60 minutes', () => {
    const anchor = new Date(2026, 11, 7, 10, 0, 0);
    const result = calculateReplyTime({
      hours: '12',
      minutes: '',
      seconds: '',
      now: anchor,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.mSeconds).toBe(43200);
    expect(result.tauSeconds).toBe(3600);
    expect(result.dStarHours).toBeCloseTo(0.960512492, 6);
    expect(result.breakdown.hours).toBe(0);
    expect(result.breakdown.minutes).toBe(57);
    expect(result.breakdown.seconds).toBe(38);
    expect(result.breakdown.proseLabel).toBe('57 minutes 38 seconds');
    expect(result.targetReplyTime.getHours()).toBe(10);
    expect(result.targetReplyTime.getMinutes()).toBe(57);
    expect(result.targetReplyTime.getSeconds()).toBe(38);
    expect(result.dayDelta).toBe(0);
  });

  it('normalizes equivalent Hours / Minutes / Seconds inputs identically', () => {
    const anchor = new Date(2026, 11, 7, 15, 0, 0);

    const byHours = calculateReplyTime({ hours: '1.5', minutes: '', seconds: '', now: anchor });
    const byMinutes = calculateReplyTime({ hours: '', minutes: '90', seconds: '', now: anchor });
    const byMixed = calculateReplyTime({ hours: '1', minutes: '29', seconds: '60', now: anchor });
    const bySeconds = calculateReplyTime({ hours: '', minutes: '', seconds: '5400', now: anchor });

    expect(byHours.ok).toBe(true);
    expect(byMinutes.ok).toBe(true);
    expect(byMixed.ok).toBe(true);
    expect(bySeconds.ok).toBe(true);
    if (!byHours.ok || !byMinutes.ok || !byMixed.ok || !bySeconds.ok) return;

    expect(byMinutes.dStarSeconds).toBeCloseTo(byHours.dStarSeconds, 9);
    expect(byMixed.dStarSeconds).toBeCloseTo(byHours.dStarSeconds, 9);
    expect(bySeconds.dStarSeconds).toBeCloseTo(byHours.dStarSeconds, 9);
    expect(bySeconds.breakdown).toEqual(byHours.breakdown);
  });

  it('allows internal configurable τ override without changing the formula', () => {
    const anchor = new Date(2026, 11, 7, 10, 0, 0);
    const result = calculateReplyTime({
      hours: '1',
      minutes: '0',
      seconds: '0',
      tauMinutes: 60,
      now: anchor,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // For m = 60 min and τ = 60 min: d* = 60 * ln(2) min ≈ 41m 35s
    expect(result.dStarHours).toBeCloseTo(Math.LN2, 10);
    expect(result.breakdown.minutes).toBe(41);
    expect(result.breakdown.seconds).toBe(35);

    const customTau = calculateReplyTime({
      hours: '2',
      minutes: '0',
      seconds: '0',
      tauMinutes: 120,
      now: anchor,
    });
    expect(customTau.ok).toBe(true);
    if (!customTau.ok) return;
    expect(customTau.dStarHours).toBeCloseTo(2 * Math.LN2, 10);
  });

  it('handles midnight rollover accurately', () => {
    const lateNight = new Date(2026, 11, 7, 23, 30, 0);
    const result = calculateReplyTime({
      hours: '12',
      minutes: '0',
      seconds: '0',
      now: lateNight,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.dayDelta).toBe(1);
    expect(result.targetReplyTime.getDate()).toBe(8);
    expect(result.targetReplyTime.getHours()).toBe(0);
    expect(result.targetReplyTime.getMinutes()).toBe(27);
    expect(result.targetReplyTime.getSeconds()).toBe(38);
  });

  it('rejects zero, negative, non-numeric, and overflow durations safely', () => {
    const allBlank = calculateReplyTime({ hours: '', minutes: '', seconds: '' });
    expect(allBlank.ok).toBe(false);
    if (!allBlank.ok) expect(allBlank.code).toBe('ZERO_DURATION');

    const allZero = calculateReplyTime({ hours: '0', minutes: '0', seconds: '0' });
    expect(allZero.ok).toBe(false);
    if (!allZero.ok) expect(allZero.code).toBe('ZERO_DURATION');

    const negative = calculateReplyTime({ hours: '1', minutes: '-5', seconds: '0' });
    expect(negative.ok).toBe(false);
    if (!negative.ok) expect(negative.code).toBe('NEGATIVE_DURATION');

    const invalidText = calculateReplyTime({ hours: 'abc', minutes: '10', seconds: '0' });
    expect(invalidText.ok).toBe(false);
    if (!invalidText.ok) expect(invalidText.code).toBe('INVALID_COMPONENT');

    const overflow = calculateReplyTime({ hours: '1e308', minutes: '0', seconds: '0' });
    expect(overflow.ok).toBe(false);
    if (!overflow.ok) expect(overflow.code).toBe('NUMERIC_OVERFLOW');
  });

  it('maintains logarithmic precision when m >> τ', () => {
    const dStar = computeOptimalWaitSeconds(1e15, 3600);
    expect(dStar).toBeCloseTo(3600, 6);
    expect(dStar).toBeLessThanOrEqual(3600);
  });

  it('computes accurate countdown snapshots including ceiling seconds and zero clamp', () => {
    const targetMs = 1_700_000_000_000 + 3458 * 1000;

    const atStart = getCountdownSnapshot(targetMs, 1_700_000_000_000);
    expect(atStart.formattedClock).toBe('00:57:38');
    expect(atStart.isReady).toBe(false);

    const partialSecond = getCountdownSnapshot(1_700_000_001_200, 1_700_000_000_000);
    expect(partialSecond.remainingSeconds).toBe(2);
    expect(partialSecond.formattedClock).toBe('00:00:02');
    expect(partialSecond.isReady).toBe(false);

    const exactTarget = getCountdownSnapshot(targetMs, targetMs);
    expect(exactTarget.formattedClock).toBe('00:00:00');
    expect(exactTarget.isReady).toBe(true);

    const pastTarget = getCountdownSnapshot(targetMs, targetMs + 10_000);
    expect(pastTarget.remainingMs).toBe(0);
    expect(pastTarget.remainingSeconds).toBe(0);
    expect(pastTarget.formattedClock).toBe('00:00:00');
    expect(pastTarget.isReady).toBe(true);
  });
});
