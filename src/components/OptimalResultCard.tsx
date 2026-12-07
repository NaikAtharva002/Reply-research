import { useEffect, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  Check,
  ClockCountdown,
  Copy,
  ShareNetwork,
  Sparkle,
} from '@phosphor-icons/react';
import {
  formatExactClockTime,
  formatShareSummary,
  getCountdownSnapshot,
  getHumorousVerdict,
  type ReplyTimeResultSuccess,
} from '../engine/replyTimeEngine';

interface OptimalResultCardProps {
  result: ReplyTimeResultSuccess;
  onCalculateAgain: () => void;
}

async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function OptimalResultCard({ result, onCalculateAgain }: OptimalResultCardProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [copyState, setCopyState] = useState<'idle' | 'copied'>('idle');
  const [shareState, setShareState] = useState<'idle' | 'shared' | 'copied'>('idle');
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);

    return () => {
      window.clearInterval(intervalId);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, [result.targetTimestampMs]);

  const scheduleFeedbackReset = (resetFn: () => void) => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(resetFn, 2000);
  };

  const countdown = getCountdownSnapshot(result.targetTimestampMs, nowMs);
  const totalWaitMs = Math.max(1000, result.breakdown.totalSecondsRounded * 1000);
  const progressPercent = countdown.isReady
    ? 100
    : Math.min(100, Math.max(0, ((totalWaitMs - countdown.remainingMs) / totalWaitMs) * 100));

  const exactClockTime = formatExactClockTime(result.targetReplyTime);
  const activeVerdict = countdown.isReady
    ? getHumorousVerdict(result.mSeconds, true)
    : result.verdict;

  const dayLabel =
    result.dayDelta === 0
      ? null
      : result.dayDelta === 1
        ? 'Tomorrow'
        : `+${result.dayDelta} days`;

  const handleCopy = async () => {
    const ok = await copyTextSafely(formatShareSummary(result));
    if (ok) {
      setCopyState('copied');
      scheduleFeedbackReset(() => setCopyState('idle'));
    }
  };

  const handleShare = async () => {
    const summary = formatShareSummary(result);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'ReplyTime.',
          text: summary,
        });
        setShareState('shared');
        scheduleFeedbackReset(() => setShareState('idle'));
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    const ok = await copyTextSafely(summary);
    if (ok) {
      setShareState('copied');
      scheduleFeedbackReset(() => setShareState('idle'));
    }
  };

  return (
    <section
      aria-labelledby="result-heading"
      className="animate-panel-enter glass-surface w-full rounded-3xl border border-white/10 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.68)] sm:p-8"
    >
      <div className="text-center">
        <p
          id="result-heading"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C4B5FD]"
        >
          <Sparkle size={12} weight="fill" className="text-[#22D3EE]" aria-hidden="true" />
          YOUR OPTIMAL REPLY TIME
        </p>

        {/* Exact Clock Time Hero */}
        <div className="mt-5">
          <div className="flex flex-wrap items-baseline justify-center gap-2.5">
            <p
              data-testid="exact-clock-time"
              className="font-mono-tabular text-5xl font-semibold tracking-tight text-white sm:text-6xl"
            >
              {exactClockTime}
            </p>
            {dayLabel && (
              <span className="rounded-full border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-2.5 py-0.5 text-xs font-medium text-[#67E8F9]">
                {dayLabel}
              </span>
            )}
          </div>
          <p className="mt-2 text-sm text-[#9CA3AF]">
            Wait{' '}
            <span data-testid="recommended-wait-duration" className="font-medium text-white">
              {result.breakdown.proseLabel}
            </span>
          </p>
        </div>

        {/* Live Countdown Card */}
        <div className="mt-6 rounded-2xl border border-white/10 bg-black/35 p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1.5 font-medium uppercase tracking-[0.14em]">
              <ClockCountdown
                size={15}
                weight="duotone"
                className={countdown.isReady ? 'text-[#22D3EE]' : 'text-[#A78BFA]'}
                aria-hidden="true"
              />
              {countdown.isReady ? 'Ready to Reply' : 'Live Countdown'}
            </span>
            <span className="font-mono-tabular text-[11px] text-[#6B7280]">
              {result.breakdown.compactLabel}
            </span>
          </div>

          <p
            data-testid="live-countdown"
            className={`font-mono-tabular mt-2 text-3xl font-semibold tracking-tight sm:text-4xl ${
              countdown.isReady ? 'text-[#22D3EE]' : 'text-[#67E8F9]'
            }`}
          >
            {countdown.formattedClock}
          </p>

          <div className="mt-3.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE] transition-[width] duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Humorous Verdict */}
        <p
          data-testid="humorous-verdict"
          className="mt-5 text-sm italic text-[#D1D5DB] sm:text-base"
        >
          &ldquo;{activeVerdict}&rdquo;
        </p>

        {/* Action Buttons */}
        <div className="mt-7 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3 text-xs font-medium text-white transition hover:border-white/20 hover:bg-white/[0.09] active:scale-[0.98]"
          >
            {copyState === 'copied' ? (
              <>
                <Check size={15} weight="bold" className="text-[#22D3EE]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy size={15} weight="duotone" className="text-[#A78BFA]" aria-hidden="true" />
                <span>Copy Result</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3 text-xs font-medium text-white transition hover:border-white/20 hover:bg-white/[0.09] active:scale-[0.98]"
          >
            {shareState !== 'idle' ? (
              <>
                <Check size={15} weight="bold" className="text-[#22D3EE]" aria-hidden="true" />
                <span>{shareState === 'shared' ? 'Shared' : 'Copied'}</span>
              </>
            ) : (
              <>
                <ShareNetwork size={15} weight="duotone" className="text-[#22D3EE]" aria-hidden="true" />
                <span>Share Result</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCalculateAgain}
            className="col-span-2 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#7C3AED] px-4 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(124,58,237,0.3)] transition hover:bg-[#8B5CF6] active:scale-[0.98]"
          >
            <ArrowCounterClockwise size={15} weight="bold" aria-hidden="true" />
            <span>Calculate Again</span>
          </button>
        </div>
      </div>
    </section>
  );
}
