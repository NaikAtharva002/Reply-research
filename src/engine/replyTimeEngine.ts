/**
 * ReplyTime Mathematical Core Engine (Single-Input Adaptation)
 *
 * Implements the exact formula:
 *
 *   d* = m × ln(1 + τ / m)
 *
 * where:
 *   d* = optimal waiting duration
 *   m  = duration she took to reply (proxy for average response time, m > 0)
 *   τ  = expected conversation duration (fixed configurable default: 60 minutes)
 *   ln = natural logarithm
 */

export type TimeUnit = 'seconds' | 'minutes' | 'hours' | 'days';

export const UNIT_TO_SECONDS: Record<TimeUnit, number> = {
  seconds: 1,
  minutes: 60,
  hours: 3600,
  days: 86400,
};

/**
 * Configurable internal default for expected conversation duration (τ).
 * Not exposed in the UI to keep the user experience focused on a single input.
 */
export const DEFAULT_CONVERSATION_TAU = {
  value: 60,
  unit: 'minutes' as TimeUnit,
} as const;

export interface DurationPartsInput {
  hours: string | number;
  minutes: string | number;
  seconds: string | number;
  /** Optional anchor timestamp; defaults to current moment when omitted. */
  now?: Date;
  /** Optional override for τ in minutes (defaults to DEFAULT_CONVERSATION_TAU). */
  tauMinutes?: number;
}

export interface HmsBreakdown {
  totalSecondsRounded: number;
  hours: number;
  minutes: number;
  seconds: number;
  proseLabel: string;
  compactLabel: string;
}

export interface ReplyTimeResultSuccess {
  ok: true;
  /** Total reply delay entered by the user normalized to seconds (m). */
  mSeconds: number;
  /** Internal expected conversation duration normalized to seconds (τ). */
  tauSeconds: number;
  /** Exact calculated optimal waiting duration in seconds (d*). */
  dStarSeconds: number;
  /** Exact calculated optimal waiting duration in hours. */
  dStarHours: number;
  breakdown: HmsBreakdown;
  calculatedAt: Date;
  targetReplyTime: Date;
  targetTimestampMs: number;
  dayDelta: number;
  verdict: string;
}

export interface ReplyTimeResultError {
  ok: false;
  code: 'INVALID_COMPONENT' | 'ZERO_DURATION' | 'NEGATIVE_DURATION' | 'NUMERIC_OVERFLOW';
  message: string;
}

export type ReplyTimeResult = ReplyTimeResultSuccess | ReplyTimeResultError;

export interface CountdownSnapshot {
  remainingMs: number;
  remainingSeconds: number;
  hours: number;
  minutes: number;
  seconds: number;
  formattedClock: string;
  isReady: boolean;
}

const MAX_JS_DATE_MS = 8.64e15;

export function toSeconds(value: number, unit: TimeUnit): number {
  return value * UNIT_TO_SECONDS[unit];
}

function parseDurationPart(raw: string | number): { ok: true; value: number } | { ok: false; negative: boolean } {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return { ok: false, negative: false };
    if (raw < 0) return { ok: false, negative: true };
    return { ok: true, value: raw };
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: true, value: 0 };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return { ok: false, negative: false };
  }
  if (parsed < 0) {
    return { ok: false, negative: true };
  }
  return { ok: true, value: parsed };
}

export function decomposeDurationToHms(durationSeconds: number): HmsBreakdown {
  const totalSecondsRounded = Math.max(0, Math.round(durationSeconds));
  const hours = Math.floor(totalSecondsRounded / 3600);
  const minutes = Math.floor((totalSecondsRounded % 3600) / 60);
  const seconds = totalSecondsRounded % 60;

  const unitWord = (n: number, singular: string, plural: string) =>
    `${n.toLocaleString('en-US')} ${n === 1 ? singular : plural}`;

  const parts: string[] = [];
  if (hours > 0) parts.push(unitWord(hours, 'hour', 'hours'));
  if (minutes > 0 || (hours > 0 && seconds > 0)) parts.push(unitWord(minutes, 'minute', 'minutes'));
  if (seconds > 0 || parts.length === 0) parts.push(unitWord(seconds, 'second', 'seconds'));

  return {
    totalSecondsRounded,
    hours,
    minutes,
    seconds,
    proseLabel: parts.join(' '),
    compactLabel: `${hours}h ${minutes}m ${seconds}s`,
  };
}

export function computeCalendarDayDelta(base: Date, target: Date): number {
  const baseUtcDay = Date.UTC(base.getFullYear(), base.getMonth(), base.getDate());
  const targetUtcDay = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((targetUtcDay - baseUtcDay) / 86400000);
}

export function getHumorousVerdict(mSeconds: number, isReady = false): string {
  if (isReady) {
    return 'The timer has spoken. Proceed with effortless composure.';
  }
  if (mSeconds <= 300) {
    return 'Quick draw detected. Breathe twice, type once.';
  }
  if (mSeconds <= 10800) {
    return "Don't rush. Mathematics is watching.";
  }
  if (mSeconds <= 43200) {
    return 'Strategic patience engaged. Put the phone face down.';
  }
  return 'Maximum composure achieved. Even the asymptote respects your restraint.';
}

/**
 * Pure calculation for d* = m × ln(1 + τ / m) once m and τ share the same unit (seconds).
 */
export function computeOptimalWaitSeconds(mSeconds: number, tauSeconds: number): number {
  const ratio = tauSeconds / mSeconds;
  // Math.log1p(ratio) computes ln(1 + τ/m) accurately even when τ << m.
  return mSeconds * Math.log1p(ratio);
}

export function calculateReplyTime(input: DurationPartsInput): ReplyTimeResult {
  const hPart = parseDurationPart(input.hours);
  const mPart = parseDurationPart(input.minutes);
  const sPart = parseDurationPart(input.seconds);

  if (!hPart.ok || !mPart.ok || !sPart.ok) {
    const hasNegative =
      (!hPart.ok && hPart.negative) ||
      (!mPart.ok && mPart.negative) ||
      (!sPart.ok && sPart.negative);

    if (hasNegative) {
      return {
        ok: false,
        code: 'NEGATIVE_DURATION',
        message: 'Time travel is unsupported. Enter non-negative hours, minutes, and seconds.',
      };
    }

    return {
      ok: false,
      code: 'INVALID_COMPONENT',
      message: 'Enter valid numbers for hours, minutes, and seconds.',
    };
  }

  // Step 1: Convert all inputs into the same canonical unit (seconds).
  const mSeconds =
    toSeconds(hPart.value, 'hours') +
    toSeconds(mPart.value, 'minutes') +
    toSeconds(sPart.value, 'seconds');

  if (!Number.isFinite(mSeconds)) {
    return {
      ok: false,
      code: 'NUMERIC_OVERFLOW',
      message: 'That duration exceeds finite math limits. Even patience has bounds.',
    };
  }

  if (mSeconds <= 0) {
    return {
      ok: false,
      code: 'ZERO_DURATION',
      message: 'Enter at least 1 second — unless she replied before you hit send.',
    };
  }

  const tauMinutes = input.tauMinutes ?? DEFAULT_CONVERSATION_TAU.value;
  const tauSeconds = toSeconds(tauMinutes, DEFAULT_CONVERSATION_TAU.unit);

  if (!Number.isFinite(tauSeconds) || tauSeconds < 0) {
    return {
      ok: false,
      code: 'NUMERIC_OVERFLOW',
      message: 'Configured conversation window τ is invalid.',
    };
  }

  // Step 2: Calculate d* using the exact formula d* = m × ln(1 + τ/m).
  const dStarSeconds = computeOptimalWaitSeconds(mSeconds, tauSeconds);
  if (!Number.isFinite(dStarSeconds) || dStarSeconds < 0) {
    return {
      ok: false,
      code: 'NUMERIC_OVERFLOW',
      message: 'Calculated wait duration overflowed finite numeric limits.',
    };
  }

  // Step 3: Convert d* back into readable hours, minutes, and seconds.
  const breakdown = decomposeDurationToHms(dStarSeconds);

  // Step 4: Add calculated duration to current time (normalized to whole seconds).
  const rawNow = input.now instanceof Date && Number.isFinite(input.now.getTime()) ? input.now : new Date();
  const calculatedAt = new Date(Math.floor(rawNow.getTime() / 1000) * 1000);
  const targetTimestampMs = calculatedAt.getTime() + breakdown.totalSecondsRounded * 1000;

  if (!Number.isFinite(targetTimestampMs) || Math.abs(targetTimestampMs) > MAX_JS_DATE_MS) {
    return {
      ok: false,
      code: 'NUMERIC_OVERFLOW',
      message: 'Target timestamp exceeds representable calendar limits.',
    };
  }

  const targetReplyTime = new Date(targetTimestampMs);
  const dayDelta = computeCalendarDayDelta(calculatedAt, targetReplyTime);

  return {
    ok: true,
    mSeconds,
    tauSeconds,
    dStarSeconds,
    dStarHours: dStarSeconds / 3600,
    breakdown,
    calculatedAt,
    targetReplyTime,
    targetTimestampMs,
    dayDelta,
    verdict: getHumorousVerdict(mSeconds, breakdown.totalSecondsRounded === 0),
  };
}

export function getCountdownSnapshot(targetTimestampMs: number, nowMs: number): CountdownSnapshot {
  const remainingMs = Math.max(0, targetTimestampMs - nowMs);
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    remainingMs,
    remainingSeconds,
    hours,
    minutes,
    seconds,
    formattedClock: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
    isReady: remainingMs <= 0,
  };
}

export function formatExactClockTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function formatShareSummary(result: ReplyTimeResultSuccess): string {
  const clock = formatExactClockTime(result.targetReplyTime);
  const daySuffix =
    result.dayDelta === 1 ? ' (tomorrow)' : result.dayDelta > 1 ? ` (+${result.dayDelta} days)` : '';
  return `ReplyTime says wait ${result.breakdown.proseLabel} and reply at ${clock}${daySuffix}. "${result.verdict}"`;
}
