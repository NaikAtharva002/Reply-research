import { beforeEach, describe, expect, it } from 'vitest';
import {
  INTERACTIONS_STORAGE_KEY,
  calculateSmartReply,
  computeInteractionAnalytics,
  createInteractionFromResult,
  formatCompactDuration,
  formatTimeDisplay,
  loadInteractions,
  parseClockTime,
  saveInteractions,
  toInputTimeValue,
  type InteractionRecord,
} from './smartTrackerEngine';

describe('Smart Reply Time Calculator Engine', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('calculates the exact specification example (10:54 AM -> 1:19 PM = 2h 25m -> 3:44 PM)', () => {
    const result = calculateSmartReply({
      sentDate: '2026-12-07',
      sentTime: '10:54 AM',
      replyDate: '2026-12-07',
      replyTime: '1:19 PM',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.crossedMidnightOnReply).toBe(false);
    expect(formatCompactDuration(result.responseDurationMs)).toBe('2h 25m');
    expect(result.responseBreakdown.proseLabel).toBe('2 hours 25 minutes');
    expect(formatTimeDisplay(result.suggestedNextAt, '12h')).toBe('3:44 PM');
    expect(formatTimeDisplay(result.suggestedNextAt, '24h')).toBe('15:44');
    expect(result.nextDayDeltaFromReply).toBe(0);
  });

  it('supports 24-hour inputs and conversions seamlessly', () => {
    const parsed = parseClockTime('13:19');
    expect(parsed).toEqual({ hour24: 13, minute: 19 });
    expect(toInputTimeValue({ hour24: 13, minute: 19 }, '12h')).toBe('1:19 PM');
    expect(toInputTimeValue({ hour24: 0, minute: 5 }, '12h')).toBe('12:05 AM');
    expect(toInputTimeValue({ hour24: 0, minute: 5 }, '24h')).toBe('00:05');

    const result = calculateSmartReply({
      sentDate: '2026-12-07',
      sentTime: '10:54',
      replyDate: '2026-12-07',
      replyTime: '13:19',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(formatCompactDuration(result.responseDurationMs)).toBe('2h 25m');
    expect(formatTimeDisplay(result.activeTargetAt, '24h')).toBe('15:44');
  });

  it('handles messages crossing midnight on reply and on next message time', () => {
    // Sent 11:30 PM, Reply 1:15 AM (same date entered -> auto rolls reply to Dec 8 1:15 AM)
    const replyCrossed = calculateSmartReply({
      sentDate: '2026-12-07',
      sentTime: '11:30 PM',
      replyDate: '2026-12-07',
      replyTime: '1:15 AM',
    });

    expect(replyCrossed.ok).toBe(true);
    if (!replyCrossed.ok) return;

    expect(replyCrossed.crossedMidnightOnReply).toBe(true);
    expect(formatCompactDuration(replyCrossed.responseDurationMs)).toBe('1h 45m');
    expect(replyCrossed.replyAt.getDate()).toBe(8);
    expect(formatTimeDisplay(replyCrossed.suggestedNextAt, '12h')).toBe('3:00 AM');
    expect(replyCrossed.suggestedNextAt.getDate()).toBe(8);

    // Sent 9:00 PM, Reply 11:00 PM -> Next message crosses midnight to 1:00 AM Dec 8
    const nextCrossed = calculateSmartReply({
      sentDate: '2026-12-07',
      sentTime: '9:00 PM',
      replyDate: '2026-12-07',
      replyTime: '11:00 PM',
    });

    expect(nextCrossed.ok).toBe(true);
    if (!nextCrossed.ok) return;

    expect(nextCrossed.crossedMidnightOnReply).toBe(false);
    expect(formatCompactDuration(nextCrossed.responseDurationMs)).toBe('2h');
    expect(formatTimeDisplay(nextCrossed.suggestedNextAt, '12h')).toBe('1:00 AM');
    expect(nextCrossed.nextDayDeltaFromReply).toBe(1);
    expect(nextCrossed.suggestedNextAt.getDate()).toBe(8);
  });

  it('supports manual override of suggested next message time and validates errors', () => {
    const overridden = calculateSmartReply({
      sentDate: '2026-12-07',
      sentTime: '10:54 AM',
      replyDate: '2026-12-07',
      replyTime: '1:19 PM',
      overrideEnabled: true,
      overrideDate: '2026-12-07',
      overrideTime: '4:30 PM',
    });

    expect(overridden.ok).toBe(true);
    if (!overridden.ok) return;

    expect(overridden.isOverridden).toBe(true);
    expect(overridden.overrideError).toBeNull();
    expect(formatTimeDisplay(overridden.suggestedNextAt, '12h')).toBe('3:44 PM');
    expect(formatTimeDisplay(overridden.activeTargetAt, '12h')).toBe('4:30 PM');

    const badOverride = calculateSmartReply({
      sentDate: '2026-12-07',
      sentTime: '10:54 AM',
      replyDate: '2026-12-07',
      replyTime: '1:19 PM',
      overrideEnabled: true,
      overrideDate: '2026-12-07',
      overrideTime: '99:99 PM',
    });

    expect(badOverride.ok).toBe(true);
    if (!badOverride.ok) return;
    expect(badOverride.isOverridden).toBe(false);
    expect(badOverride.overrideError).not.toBeNull();
  });

  it('rejects explicit invalid timestamps and earlier reply dates safely', () => {
    const badTime = calculateSmartReply({
      sentDate: '2026-12-07',
      sentTime: '13:00 PM',
      replyDate: '2026-12-07',
      replyTime: '2:00 PM',
    });
    expect(badTime.ok).toBe(false);
    if (!badTime.ok) expect(badTime.field).toBe('sent');

    const earlierDate = calculateSmartReply({
      sentDate: '2026-12-07',
      sentTime: '10:00 AM',
      replyDate: '2026-12-06',
      replyTime: '11:00 AM',
    });
    expect(earlierDate.ok).toBe(false);
    if (!earlierDate.ok) expect(earlierDate.field).toBe('reply');
  });

  it('persists interaction records safely in localStorage and computes analytics', () => {
    const r1 = calculateSmartReply({
      sentDate: '2026-12-06',
      sentTime: '10:00 AM',
      replyDate: '2026-12-06',
      replyTime: '12:00 PM',
    });
    const r2 = calculateSmartReply({
      sentDate: '2026-12-06',
      sentTime: '4:00 PM',
      replyDate: '2026-12-06',
      replyTime: '5:00 PM',
    });
    const r3 = calculateSmartReply({
      sentDate: '2026-12-07',
      sentTime: '10:54 AM',
      replyDate: '2026-12-07',
      replyTime: '1:19 PM',
    });
    const r4 = calculateSmartReply({
      sentDate: '2026-12-07',
      sentTime: '2:00 PM',
      replyDate: '2026-12-07',
      replyTime: '2:30 PM',
    });

    expect(r1.ok && r2.ok && r3.ok && r4.ok).toBe(true);
    if (!r1.ok || !r2.ok || !r3.ok || !r4.ok) return;

    const records: InteractionRecord[] = [
      createInteractionFromResult(r1),
      createInteractionFromResult(r2),
      createInteractionFromResult(r3),
      createInteractionFromResult(r4),
    ];

    saveInteractions(records);
    const loaded = loadInteractions();
    expect(loaded).toHaveLength(4);

    // Resilience against corrupted storage JSON
    window.localStorage.setItem(INTERACTIONS_STORAGE_KEY, '{broken json');
    expect(loadInteractions()).toEqual([]);

    const analytics = computeInteractionAnalytics(loaded, '12h');
    expect(analytics.count).toBe(4);
    // Durations: 120m, 60m, 145m, 30m -> sum = 355m -> avg = 88.75m -> 1h 29m
    expect(formatCompactDuration(analytics.averageResponseMs!)).toBe('1h 29m');
    expect(formatCompactDuration(analytics.fastest!.responseDurationMs)).toBe('30m');
    expect(formatCompactDuration(analytics.slowest!.responseDurationMs)).toBe('2h 25m');
    expect(analytics.byDay).toHaveLength(2);
    expect(analytics.byDay[0].count).toBe(2);
    expect(analytics.byDay[1].count).toBe(2);
    expect(analytics.trend.points).toHaveLength(4);
  });
});
