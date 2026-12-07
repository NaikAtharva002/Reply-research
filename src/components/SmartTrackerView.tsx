import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  BookmarkSimple,
  Check,
  ClockCountdown,
  PencilSimple,
  Sparkle,
} from '@phosphor-icons/react';
import { getCountdownSnapshot } from '../engine/replyTimeEngine';
import {
  calculateSmartReply,
  computeInteractionAnalytics,
  createInteractionFromResult,
  formatCompactDuration,
  formatLocalDateKey,
  formatProseDuration,
  formatTimeDisplay,
  loadInteractions,
  parseClockTime,
  saveInteractions,
  toInputTimeValue,
  type InteractionRecord,
  type TimeFormatMode,
} from '../engine/smartTrackerEngine';
import { HistoryAnalyticsPanel } from './HistoryAnalyticsPanel';
import { SmartTimeInput } from './SmartTimeInput';

export function SmartTrackerView() {
  const initialDate = useMemo(() => formatLocalDateKey(new Date()), []);

  const [timeMode, setTimeMode] = useState<TimeFormatMode>('12h');
  const [sentDate, setSentDate] = useState<string>(initialDate);
  const [sentTime, setSentTime] = useState<string>('10:54 AM');
  const [replyDate, setReplyDate] = useState<string>(initialDate);
  const [replyTime, setReplyTime] = useState<string>('1:19 PM');

  const [overrideEnabled, setOverrideEnabled] = useState<boolean>(false);
  const [overrideDate, setOverrideDate] = useState<string>(initialDate);
  const [overrideTime, setOverrideTime] = useState<string>('3:44 PM');

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [interactions, setInteractions] = useState<InteractionRecord[]>(() => loadInteractions());
  const [saveFeedback, setSaveFeedback] = useState<'idle' | 'saved'>('idle');
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);

    return () => {
      window.clearInterval(intervalId);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const calculation = useMemo(
    () =>
      calculateSmartReply(
        {
          sentDate,
          sentTime,
          replyDate,
          replyTime,
          overrideEnabled,
          overrideDate,
          overrideTime,
        },
        new Date(nowMs)
      ),
    [sentDate, sentTime, replyDate, replyTime, overrideEnabled, overrideDate, overrideTime, nowMs]
  );

  const analytics = useMemo(
    () => computeInteractionAnalytics(interactions, timeMode),
    [interactions, timeMode]
  );

  const handleSwitchTimeMode = (nextMode: TimeFormatMode) => {
    if (nextMode === timeMode) return;
    const convertField = (raw: string) => {
      const parsed = parseClockTime(raw);
      return parsed ? toInputTimeValue(parsed, nextMode) : raw;
    };
    setSentTime(convertField);
    setReplyTime(convertField);
    setOverrideTime(convertField);
    setTimeMode(nextMode);
  };

  const handleLoadExample = () => {
    const today = formatLocalDateKey(new Date());
    setSentDate(today);
    setReplyDate(today);
    setSentTime(timeMode === '12h' ? '10:54 AM' : '10:54');
    setReplyTime(timeMode === '12h' ? '1:19 PM' : '13:19');
    setOverrideEnabled(false);
  };

  const handleEnableOverride = () => {
    if (calculation.ok) {
      setOverrideDate(formatLocalDateKey(calculation.activeTargetAt));
      setOverrideTime(
        toInputTimeValue(
          {
            hour24: calculation.activeTargetAt.getHours(),
            minute: calculation.activeTargetAt.getMinutes(),
          },
          timeMode
        )
      );
    }
    setOverrideEnabled(true);
  };

  const handleResetOverride = () => {
    setOverrideEnabled(false);
  };

  const handleSaveInteraction = () => {
    if (!calculation.ok) return;
    const record = createInteractionFromResult(calculation);
    const updated = [...interactions, record];
    setInteractions(updated);
    saveInteractions(updated);
    setSaveFeedback('saved');
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => setSaveFeedback('idle'), 2000);
  };

  const handleLoadRecord = (record: InteractionRecord) => {
    const sent = new Date(record.sentTimestampMs);
    const reply = new Date(record.replyTimestampMs);
    const target = new Date(record.targetNextTimestampMs);

    setSentDate(formatLocalDateKey(sent));
    setSentTime(
      toInputTimeValue({ hour24: sent.getHours(), minute: sent.getMinutes() }, timeMode)
    );
    setReplyDate(formatLocalDateKey(reply));
    setReplyTime(
      toInputTimeValue({ hour24: reply.getHours(), minute: reply.getMinutes() }, timeMode)
    );

    if (record.isOverridden) {
      setOverrideDate(formatLocalDateKey(target));
      setOverrideTime(
        toInputTimeValue({ hour24: target.getHours(), minute: target.getMinutes() }, timeMode)
      );
      setOverrideEnabled(true);
    } else {
      setOverrideEnabled(false);
    }
  };

  const handleDeleteRecord = (id: string) => {
    const updated = interactions.filter((item) => item.id !== id);
    setInteractions(updated);
    saveInteractions(updated);
  };

  const handleClearAll = () => {
    setInteractions([]);
    saveInteractions([]);
  };

  const countdown = calculation.ok
    ? getCountdownSnapshot(calculation.activeTargetAt.getTime(), nowMs)
    : null;

  const totalWaitMs = calculation.ok
    ? Math.max(60000, calculation.activeTargetAt.getTime() - calculation.replyAt.getTime())
    : 60000;
  const progressPercent =
    countdown === null
      ? 0
      : countdown.isReady
        ? 100
        : Math.min(100, Math.max(0, ((totalWaitMs - countdown.remainingMs) / totalWaitMs) * 100));

  const nextDayBadge =
    calculation.ok && calculation.nextDayDeltaFromReply > 0
      ? calculation.nextDayDeltaFromReply === 1
        ? '+1 day'
        : `+${calculation.nextDayDeltaFromReply} days`
      : null;

  return (
    <div className="animate-panel-enter w-full space-y-6">
      {/* Main Tracker Card */}
      <section
        aria-labelledby="smart-tracker-heading"
        className="glass-surface w-full rounded-3xl border border-white/10 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 id="smart-tracker-heading" className="text-lg font-semibold text-white">
              Smart Reply Time Calculator
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Enter message timestamps to mirror response cadence and track your next move.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadExample}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-[#D1D5DB] transition hover:border-[#8B5CF6]/50 hover:text-white"
            >
              <Sparkle size={12} weight="fill" className="text-[#A78BFA]" aria-hidden="true" />
              Example (10:54 → 1:19)
            </button>

            <div
              role="group"
              aria-label="Time format"
              className="inline-flex rounded-xl border border-white/10 bg-black/30 p-0.5"
            >
              {(['12h', '24h'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleSwitchTimeMode(mode)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    timeMode === mode
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {mode === '12h' ? 'AM/PM' : '24h'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Timestamp Inputs */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <SmartTimeInput
            idPrefix="sent"
            label="My Message Sent Time"
            accentColor="purple"
            dateValue={sentDate}
            timeValue={sentTime}
            timeMode={timeMode}
            errorMessage={!calculation.ok && calculation.field === 'sent' ? calculation.message : null}
            onChangeDate={setSentDate}
            onChangeTime={setSentTime}
            onSetNow={() => {
              const now = new Date();
              setSentDate(formatLocalDateKey(now));
              setSentTime(
                toInputTimeValue({ hour24: now.getHours(), minute: now.getMinutes() }, timeMode)
              );
            }}
          />

          <SmartTimeInput
            idPrefix="reply"
            label="Her Reply Received Time"
            accentColor="cyan"
            dateValue={replyDate}
            timeValue={replyTime}
            timeMode={timeMode}
            errorMessage={!calculation.ok && calculation.field === 'reply' ? calculation.message : null}
            onChangeDate={setReplyDate}
            onChangeTime={setReplyTime}
            onSetNow={() => {
              const now = new Date();
              setReplyDate(formatLocalDateKey(now));
              setReplyTime(
                toInputTimeValue({ hour24: now.getHours(), minute: now.getMinutes() }, timeMode)
              );
            }}
          />
        </div>

        {!calculation.ok ? (
          <div
            role="alert"
            className="mt-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-center text-sm text-rose-200"
          >
            {calculation.message}
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {/* Two Prominent Result Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* CARD 1: HER RESPONSE TIME */}
              <div
                data-testid="card-her-response-time"
                className="flex flex-col justify-between rounded-2xl border border-[#8B5CF6]/25 bg-[#8B5CF6]/[0.07] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C4B5FD]">
                    HER RESPONSE TIME
                  </span>
                  {calculation.crossedMidnightOnReply && (
                    <span className="rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/20 px-2 py-0.5 text-[10px] font-medium text-[#DDD6FE]">
                      Crossed midnight
                    </span>
                  )}
                </div>

                <p
                  data-testid="her-response-compact"
                  className="font-mono-tabular mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl"
                >
                  {formatCompactDuration(calculation.responseDurationMs)}
                </p>

                <p className="mt-2 text-xs text-[#D1D5DB]">
                  {formatProseDuration(calculation.responseDurationMs)}
                </p>
              </div>

              {/* CARD 2: YOUR NEXT MESSAGE TIME */}
              <div
                data-testid="card-next-message-time"
                className="flex flex-col justify-between rounded-2xl border border-[#22D3EE]/25 bg-[#22D3EE]/[0.06] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#67E8F9]">
                    YOUR NEXT MESSAGE TIME
                  </span>

                  <div className="flex items-center gap-1.5">
                    {nextDayBadge && (
                      <span className="rounded-full border border-[#22D3EE]/35 bg-[#22D3EE]/15 px-2 py-0.5 text-[10px] font-medium text-[#A5F3FC]">
                        {nextDayBadge}
                      </span>
                    )}
                    {!overrideEnabled ? (
                      <button
                        type="button"
                        onClick={handleEnableOverride}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-[#E5E7EB] transition hover:border-[#22D3EE]/50 hover:text-white"
                      >
                        <PencilSimple size={11} aria-hidden="true" />
                        Override
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResetOverride}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#8B5CF6]/40 bg-[#8B5CF6]/20 px-2 py-0.5 text-[10px] font-medium text-[#DDD6FE] transition hover:bg-[#8B5CF6]/30"
                      >
                        <ArrowCounterClockwise size={11} aria-hidden="true" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <p
                  data-testid="next-message-clock"
                  className="font-mono-tabular mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl"
                >
                  {formatTimeDisplay(calculation.activeTargetAt, timeMode)}
                </p>

                <p className="mt-2 text-xs text-[#D1D5DB]">
                  {calculation.isOverridden ? (
                    <>
                      Custom override · Suggested was{' '}
                      <span className="font-mono-tabular font-medium text-[#A5F3FC]">
                        {formatTimeDisplay(calculation.suggestedNextAt, timeMode)}
                      </span>
                    </>
                  ) : (
                    <>
                      {formatTimeDisplay(calculation.replyAt, timeMode)} +{' '}
                      {formatCompactDuration(calculation.responseDurationMs)}
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Optional Manual Override Controls */}
            {overrideEnabled && (
              <div className="rounded-2xl border border-[#8B5CF6]/30 bg-black/35 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#DDD6FE]">
                    Manual Override Target Time
                  </span>
                  <span className="text-[11px] text-[#9CA3AF]">
                    Countdown updates automatically to your custom time.
                  </span>
                </div>
                <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={overrideTime}
                    onChange={(e) => setOverrideTime(e.target.value)}
                    aria-label="Override next message time"
                    placeholder={timeMode === '12h' ? '4:15 PM' : '16:15'}
                    className="font-mono-tabular flex-1 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white focus:border-[#8B5CF6] focus:outline-none"
                  />
                  <input
                    type="date"
                    value={overrideDate}
                    onChange={(e) => setOverrideDate(e.target.value)}
                    aria-label="Override next message date"
                    className="font-mono-tabular rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-[#D1D5DB] focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
                {calculation.overrideError && (
                  <p role="alert" className="mt-2 text-xs text-rose-300">
                    {calculation.overrideError}
                  </p>
                )}
              </div>
            )}

            {/* Live Countdown Below Cards */}
            {countdown && (
              <div className="rounded-2xl border border-white/10 bg-black/35 p-5 text-center">
                <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                  <span className="inline-flex items-center gap-1.5 font-medium uppercase tracking-[0.14em]">
                    <ClockCountdown
                      size={15}
                      weight="duotone"
                      className={countdown.isReady ? 'text-[#22D3EE]' : 'text-[#A78BFA]'}
                      aria-hidden="true"
                    />
                    {countdown.isReady ? 'Window Reached — Ready When You Are' : 'Remaining Until Next Message'}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#6B7280]">
                    Local time · Manual send
                  </span>
                </div>

                <p
                  data-testid="smart-live-countdown"
                  className="font-mono-tabular mt-2 text-3xl font-semibold tracking-tight text-[#67E8F9] sm:text-4xl"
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
            )}

            {/* Save Interaction Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-[#6B7280]">
                Messages are never sent automatically.
              </p>

              <button
                type="button"
                onClick={handleSaveInteraction}
                className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(124,58,237,0.3)] transition hover:bg-[#8B5CF6] active:scale-[0.98]"
              >
                {saveFeedback === 'saved' ? (
                  <>
                    <Check size={14} weight="bold" className="text-[#22D3EE]" aria-hidden="true" />
                    <span>Saved to History</span>
                  </>
                ) : (
                  <>
                    <BookmarkSimple size={14} weight="bold" aria-hidden="true" />
                    <span>Save Interaction</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* History & Analytics */}
      <HistoryAnalyticsPanel
        records={interactions}
        analytics={analytics}
        timeMode={timeMode}
        onLoadRecord={handleLoadRecord}
        onDeleteRecord={handleDeleteRecord}
        onClearAll={handleClearAll}
      />
    </div>
  );
}
