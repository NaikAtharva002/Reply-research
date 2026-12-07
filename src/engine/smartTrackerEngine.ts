import {
  computeCalendarDayDelta,
  decomposeDurationToHms,
  type HmsBreakdown,
} from './replyTimeEngine';

export type TimeFormatMode = '12h' | '24h';

export interface ParsedClockTime {
  hour24: number;
  minute: number;
}

export interface SmartTrackerInput {
  sentDate: string;
  sentTime: string;
  replyDate: string;
  replyTime: string;
  overrideEnabled?: boolean;
  overrideDate?: string;
  overrideTime?: string;
}

export interface SmartTrackerSuccess {
  ok: true;
  sentAt: Date;
  replyAt: Date;
  crossedMidnightOnReply: boolean;
  responseDurationMs: number;
  responseBreakdown: HmsBreakdown;
  suggestedNextAt: Date;
  activeTargetAt: Date;
  isOverridden: boolean;
  overrideError: string | null;
  nextDayDeltaFromReply: number;
  nextDayDeltaFromToday: number;
}

export interface SmartTrackerFailure {
  ok: false;
  message: string;
  field: 'sent' | 'reply' | 'general';
}

export type SmartTrackerResult = SmartTrackerSuccess | SmartTrackerFailure;

export interface InteractionRecord {
  id: string;
  dateKey: string;
  sentTimestampMs: number;
  replyTimestampMs: number;
  responseDurationMs: number;
  suggestedNextTimestampMs: number;
  targetNextTimestampMs: number;
  isOverridden: boolean;
  createdAtMs: number;
}

export interface DayAverageStat {
  dateKey: string;
  label: string;
  count: number;
  averageMs: number;
}

export interface TrendPoint {
  id: string;
  dateKey: string;
  timeLabel: string;
  responseMs: number;
  responseMinutes: number;
}

export interface InteractionAnalytics {
  count: number;
  averageResponseMs: number | null;
  fastest: InteractionRecord | null;
  slowest: InteractionRecord | null;
  byDay: DayAverageStat[];
  trend: {
    direction: 'faster' | 'slower' | 'steady' | 'insufficient';
    deltaMs: number;
    summary: string;
    points: TrendPoint[];
  };
}

export const INTERACTIONS_STORAGE_KEY = 'replytime.smart_interactions.v1';

export function formatLocalDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatTimeDisplay(
  date: Date,
  mode: TimeFormatMode,
  includeSeconds = false
): string {
  return date.toLocaleTimeString('en-US', {
    hour: mode === '12h' ? 'numeric' : '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    hour12: mode === '12h',
  });
}

export function formatCompactDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  if (totalSeconds >= 600) {
    const roundedMinutes = Math.round(totalSeconds / 60);
    const hours = Math.floor(roundedMinutes / 60);
    const minutes = roundedMinutes % 60;
    if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h`;
    return `${minutes}m`;
  }

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes > 0 && seconds > 0) return `${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m`;
  return `${seconds}s`;
}

export function formatProseDuration(durationMs: number): string {
  return decomposeDurationToHms(Math.max(0, durationMs / 1000)).proseLabel;
}

export function parseClockTime(raw: string): ParsedClockTime | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const amPmMatch = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i.exec(trimmed);
  if (amPmMatch) {
    const rawHour = Number(amPmMatch[1]);
    const minute = Number(amPmMatch[2]);
    const meridiem = amPmMatch[3].toUpperCase();

    if (!Number.isInteger(rawHour) || rawHour < 1 || rawHour > 12) return null;
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;

    let hour24 = rawHour % 12;
    if (meridiem === 'PM') hour24 += 12;
    return { hour24, minute };
  }

  const h24Match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(trimmed);
  if (h24Match) {
    const hour24 = Number(h24Match[1]);
    const minute = Number(h24Match[2]);

    if (!Number.isInteger(hour24) || hour24 < 0 || hour24 > 23) return null;
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;

    return { hour24, minute };
  }

  return null;
}

export function toInputTimeValue(parsed: ParsedClockTime, mode: TimeFormatMode): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  if (mode === '24h') {
    return `${pad(parsed.hour24)}:${pad(parsed.minute)}`;
  }
  const meridiem = parsed.hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = parsed.hour24 % 12 === 0 ? 12 : parsed.hour24 % 12;
  return `${hour12}:${pad(parsed.minute)} ${meridiem}`;
}

export function buildLocalDateTime(dateKey: string, timeRaw: string): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  const parsedTime = parseClockTime(timeRaw);
  if (!dateMatch || !parsedTime) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const constructed = new Date(
    year,
    month - 1,
    day,
    parsedTime.hour24,
    parsedTime.minute,
    0,
    0
  );

  if (
    constructed.getFullYear() !== year ||
    constructed.getMonth() !== month - 1 ||
    constructed.getDate() !== day ||
    constructed.getHours() !== parsedTime.hour24 ||
    constructed.getMinutes() !== parsedTime.minute
  ) {
    return null;
  }

  return constructed;
}

export function calculateSmartReply(
  input: SmartTrackerInput,
  nowReference: Date = new Date()
): SmartTrackerResult {
  const sentAt = buildLocalDateTime(input.sentDate, input.sentTime);
  if (!sentAt) {
    return {
      ok: false,
      field: 'sent',
      message: 'Enter a valid message sent time (e.g., 10:54 AM or 10:54).',
    };
  }

  const rawReplyAt = buildLocalDateTime(input.replyDate, input.replyTime);
  if (!rawReplyAt) {
    return {
      ok: false,
      field: 'reply',
      message: 'Enter a valid reply received time (e.g., 1:19 PM or 13:19).',
    };
  }

  let replyAt = rawReplyAt;
  let crossedMidnightOnReply = false;

  if (rawReplyAt.getTime() < sentAt.getTime()) {
    if (input.sentDate === input.replyDate) {
      // Same date entered with an earlier clock time implies reply crossed midnight (+1 day).
      const rolledReply = new Date(
        rawReplyAt.getFullYear(),
        rawReplyAt.getMonth(),
        rawReplyAt.getDate() + 1,
        rawReplyAt.getHours(),
        rawReplyAt.getMinutes(),
        0,
        0
      );
      replyAt = rolledReply;
      crossedMidnightOnReply = true;
    } else {
      return {
        ok: false,
        field: 'reply',
        message: 'Reply received date and time cannot be earlier than your message sent time.',
      };
    }
  }

  const responseDurationMs = replyAt.getTime() - sentAt.getTime();
  const responseBreakdown = decomposeDurationToHms(responseDurationMs / 1000);
  const suggestedNextAt = new Date(replyAt.getTime() + responseDurationMs);

  let activeTargetAt = suggestedNextAt;
  let isOverridden = false;
  let overrideError: string | null = null;

  if (input.overrideEnabled && input.overrideTime !== undefined) {
    const baseOverrideDate = input.overrideDate || formatLocalDateKey(suggestedNextAt);
    const parsedOverride = buildLocalDateTime(baseOverrideDate, input.overrideTime);

    if (!parsedOverride) {
      overrideError = 'Enter a valid override time (e.g., 4:15 PM or 16:15).';
    } else {
      let resolvedOverride = parsedOverride;
      if (
        resolvedOverride.getTime() < replyAt.getTime() &&
        baseOverrideDate === formatLocalDateKey(replyAt)
      ) {
        resolvedOverride = new Date(
          parsedOverride.getFullYear(),
          parsedOverride.getMonth(),
          parsedOverride.getDate() + 1,
          parsedOverride.getHours(),
          parsedOverride.getMinutes(),
          0,
          0
        );
      }

      if (resolvedOverride.getTime() < replyAt.getTime()) {
        overrideError = 'Override time cannot be earlier than her reply time.';
      } else {
        activeTargetAt = resolvedOverride;
        isOverridden = true;
      }
    }
  }

  return {
    ok: true,
    sentAt,
    replyAt,
    crossedMidnightOnReply,
    responseDurationMs,
    responseBreakdown,
    suggestedNextAt,
    activeTargetAt,
    isOverridden,
    overrideError,
    nextDayDeltaFromReply: computeCalendarDayDelta(replyAt, activeTargetAt),
    nextDayDeltaFromToday: computeCalendarDayDelta(nowReference, activeTargetAt),
  };
}

function isValidInteractionRecord(value: unknown): value is InteractionRecord {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.dateKey === 'string' &&
    typeof candidate.sentTimestampMs === 'number' &&
    Number.isFinite(candidate.sentTimestampMs) &&
    typeof candidate.replyTimestampMs === 'number' &&
    Number.isFinite(candidate.replyTimestampMs) &&
    typeof candidate.responseDurationMs === 'number' &&
    Number.isFinite(candidate.responseDurationMs) &&
    candidate.responseDurationMs >= 0 &&
    typeof candidate.suggestedNextTimestampMs === 'number' &&
    Number.isFinite(candidate.suggestedNextTimestampMs) &&
    typeof candidate.targetNextTimestampMs === 'number' &&
    Number.isFinite(candidate.targetNextTimestampMs) &&
    typeof candidate.isOverridden === 'boolean' &&
    typeof candidate.createdAtMs === 'number' &&
    Number.isFinite(candidate.createdAtMs)
  );
}

export function loadInteractions(): InteractionRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(INTERACTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidInteractionRecord);
  } catch {
    return [];
  }
}

export function saveInteractions(records: InteractionRecord[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(INTERACTIONS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota / privacy mode failures safely
  }
}

export function createInteractionFromResult(result: SmartTrackerSuccess): InteractionRecord {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    dateKey: formatLocalDateKey(result.sentAt),
    sentTimestampMs: result.sentAt.getTime(),
    replyTimestampMs: result.replyAt.getTime(),
    responseDurationMs: result.responseDurationMs,
    suggestedNextTimestampMs: result.suggestedNextAt.getTime(),
    targetNextTimestampMs: result.activeTargetAt.getTime(),
    isOverridden: result.isOverridden,
    createdAtMs: Date.now(),
  };
}

export function computeInteractionAnalytics(
  records: InteractionRecord[],
  timeMode: TimeFormatMode = '12h'
): InteractionAnalytics {
  if (records.length === 0) {
    return {
      count: 0,
      averageResponseMs: null,
      fastest: null,
      slowest: null,
      byDay: [],
      trend: {
        direction: 'insufficient',
        deltaMs: 0,
        summary: 'Log at least 2 interactions to unlock response-time trends.',
        points: [],
      },
    };
  }

  const chronological = [...records].sort((a, b) => a.sentTimestampMs - b.sentTimestampMs);

  let totalMs = 0;
  let fastest = chronological[0];
  let slowest = chronological[0];
  const dayBuckets = new Map<string, { sumMs: number; count: number }>();

  for (const record of chronological) {
    totalMs += record.responseDurationMs;
    if (record.responseDurationMs < fastest.responseDurationMs) {
      fastest = record;
    }
    if (record.responseDurationMs > slowest.responseDurationMs) {
      slowest = record;
    }

    const bucket = dayBuckets.get(record.dateKey) ?? { sumMs: 0, count: 0 };
    bucket.sumMs += record.responseDurationMs;
    bucket.count += 1;
    dayBuckets.set(record.dateKey, bucket);
  }

  const averageResponseMs = totalMs / chronological.length;

  const byDay: DayAverageStat[] = Array.from(dayBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, bucket]) => {
      const [y, m, d] = dateKey.split('-').map(Number);
      const localDate = new Date(y, m - 1, d);
      const label = localDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      return {
        dateKey,
        label,
        count: bucket.count,
        averageMs: bucket.sumMs / bucket.count,
      };
    });

  const points: TrendPoint[] = chronological.map((record) => ({
    id: record.id,
    dateKey: record.dateKey,
    timeLabel: formatTimeDisplay(new Date(record.sentTimestampMs), timeMode),
    responseMs: record.responseDurationMs,
    responseMinutes: Math.round((record.responseDurationMs / 60000) * 10) / 10,
  }));

  if (chronological.length < 2) {
    return {
      count: chronological.length,
      averageResponseMs,
      fastest,
      slowest,
      byDay,
      trend: {
        direction: 'insufficient',
        deltaMs: 0,
        summary: 'Log 1 more interaction to reveal whether replies are speeding up or slowing down.',
        points,
      },
    };
  }

  const midpoint = Math.floor(chronological.length / 2);
  const earlierSlice = chronological.slice(0, midpoint);
  const recentSlice = chronological.slice(midpoint);

  const earlierAvg =
    earlierSlice.reduce((sum, item) => sum + item.responseDurationMs, 0) / earlierSlice.length;
  const recentAvg =
    recentSlice.reduce((sum, item) => sum + item.responseDurationMs, 0) / recentSlice.length;
  const deltaMs = recentAvg - earlierAvg;

  let direction: 'faster' | 'slower' | 'steady' = 'steady';
  let summary = 'Reply cadence is steady across recent interactions.';

  if (deltaMs <= -60000) {
    direction = 'faster';
    summary = `Faster by ${formatCompactDuration(Math.abs(deltaMs))} compared to earlier replies.`;
  } else if (deltaMs >= 60000) {
    direction = 'slower';
    summary = `Slower by ${formatCompactDuration(Math.abs(deltaMs))} compared to earlier replies.`;
  }

  return {
    count: chronological.length,
    averageResponseMs,
    fastest,
    slowest,
    byDay,
    trend: {
      direction,
      deltaMs,
      summary,
      points,
    },
  };
}
