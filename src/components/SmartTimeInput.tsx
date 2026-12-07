import { ClockCounterClockwise } from '@phosphor-icons/react';
import {
  formatLocalDateKey,
  parseClockTime,
  toInputTimeValue,
  type TimeFormatMode,
} from '../engine/smartTrackerEngine';

interface SmartTimeInputProps {
  idPrefix: string;
  label: string;
  accentColor: 'purple' | 'cyan';
  dateValue: string;
  timeValue: string;
  timeMode: TimeFormatMode;
  errorMessage?: string | null;
  onChangeDate: (date: string) => void;
  onChangeTime: (time: string) => void;
  onSetNow: () => void;
}

export function SmartTimeInput({
  idPrefix,
  label,
  accentColor,
  dateValue,
  timeValue,
  timeMode,
  errorMessage,
  onChangeDate,
  onChangeTime,
  onSetNow,
}: SmartTimeInputProps) {
  const parsed = parseClockTime(timeValue);
  const currentMeridiem = parsed ? (parsed.hour24 >= 12 ? 'PM' : 'AM') : null;

  const handleToggleMeridiem = (nextMeridiem: 'AM' | 'PM') => {
    if (!parsed) return;
    let nextHour24 = parsed.hour24 % 12;
    if (nextMeridiem === 'PM') nextHour24 += 12;
    onChangeTime(toInputTimeValue({ hour24: nextHour24, minute: parsed.minute }, timeMode));
  };

  const ringClass =
    accentColor === 'purple'
      ? 'focus-within:border-[#8B5CF6]/70 focus-within:ring-[#8B5CF6]/25'
      : 'focus-within:border-[#22D3EE]/70 focus-within:ring-[#22D3EE]/25';

  const labelDotClass = accentColor === 'purple' ? 'bg-[#8B5CF6]' : 'bg-[#22D3EE]';

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <label
          htmlFor={`${idPrefix}-time`}
          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#D1D5DB]"
        >
          <span className={`inline-block h-2 w-2 rounded-full ${labelDotClass}`} aria-hidden="true" />
          {label}
        </label>

        <button
          type="button"
          onClick={onSetNow}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-[#9CA3AF] transition hover:border-white/20 hover:text-white active:scale-[0.97]"
        >
          <ClockCounterClockwise size={12} weight="bold" aria-hidden="true" />
          Now
        </button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div
          className={`flex flex-1 items-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-3 py-2 transition focus-within:ring-2 ${ringClass}`}
        >
          <input
            id={`${idPrefix}-time`}
            type="text"
            value={timeValue}
            onChange={(e) => onChangeTime(e.target.value)}
            placeholder={timeMode === '12h' ? '10:54 AM' : '10:54'}
            aria-label={`${label} time`}
            aria-invalid={Boolean(errorMessage)}
            className="font-mono-tabular w-full bg-transparent text-lg font-semibold tracking-tight text-white placeholder:text-white/25 focus:outline-none"
          />

          {timeMode === '12h' && (
            <div className="flex shrink-0 rounded-lg border border-white/10 bg-white/[0.04] p-0.5">
              {(['AM', 'PM'] as const).map((meridiem) => {
                const isActive = currentMeridiem === meridiem;
                return (
                  <button
                    key={meridiem}
                    type="button"
                    onClick={() => handleToggleMeridiem(meridiem)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                      isActive
                        ? accentColor === 'purple'
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-[#0891B2] text-white'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {meridiem}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <input
          id={`${idPrefix}-date`}
          type="date"
          value={dateValue}
          onChange={(e) => onChangeDate(e.target.value || formatLocalDateKey(new Date()))}
          aria-label={`${label} date`}
          className="font-mono-tabular rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs font-medium text-[#D1D5DB] transition focus:border-[#8B5CF6]/70 focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/25"
        />
      </div>

      {errorMessage && (
        <p role="alert" className="mt-2 text-xs text-rose-300">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
