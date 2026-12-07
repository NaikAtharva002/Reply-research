import type { FormEvent } from 'react';
import { ArrowRight, WarningCircle } from '@phosphor-icons/react';

interface ReplyDurationFormProps {
  hours: string;
  minutes: string;
  seconds: string;
  errorMessage: string | null;
  onChangeHours: (value: string) => void;
  onChangeMinutes: (value: string) => void;
  onChangeSeconds: (value: string) => void;
  onSubmit: () => void;
}

export function ReplyDurationForm({
  hours,
  minutes,
  seconds,
  errorMessage,
  onChangeHours,
  onChangeMinutes,
  onChangeSeconds,
  onSubmit,
}: ReplyDurationFormProps) {
  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <section
      aria-labelledby="question-heading"
      className="animate-panel-enter glass-surface w-full rounded-3xl border border-white/10 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-8"
    >
      <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
        <div className="text-center">
          <h2
            id="question-heading"
            className="text-xl font-medium tracking-tight text-white sm:text-2xl"
          >
            How long did she take to reply?
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label
            htmlFor="duration-hours"
            className="group flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-4 transition duration-200 focus-within:border-[#8B5CF6]/70 focus-within:bg-white/[0.06] focus-within:ring-2 focus-within:ring-[#8B5CF6]/25 hover:border-white/20"
          >
            <input
              id="duration-hours"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="00"
              value={hours}
              onChange={(e) => onChangeHours(e.target.value)}
              aria-label="Hours"
              className="font-mono-tabular w-full bg-transparent text-center text-3xl font-semibold tracking-tight text-white placeholder:text-white/20 focus:outline-none sm:text-4xl"
            />
            <span className="mt-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#9CA3AF] group-focus-within:text-[#A78BFA]">
              Hours
            </span>
          </label>

          <label
            htmlFor="duration-minutes"
            className="group flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-4 transition duration-200 focus-within:border-[#8B5CF6]/70 focus-within:bg-white/[0.06] focus-within:ring-2 focus-within:ring-[#8B5CF6]/25 hover:border-white/20"
          >
            <input
              id="duration-minutes"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="00"
              value={minutes}
              onChange={(e) => onChangeMinutes(e.target.value)}
              aria-label="Minutes"
              className="font-mono-tabular w-full bg-transparent text-center text-3xl font-semibold tracking-tight text-white placeholder:text-white/20 focus:outline-none sm:text-4xl"
            />
            <span className="mt-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#9CA3AF] group-focus-within:text-[#22D3EE]">
              Minutes
            </span>
          </label>

          <label
            htmlFor="duration-seconds"
            className="group flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-4 transition duration-200 focus-within:border-[#8B5CF6]/70 focus-within:bg-white/[0.06] focus-within:ring-2 focus-within:ring-[#8B5CF6]/25 hover:border-white/20"
          >
            <input
              id="duration-seconds"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="00"
              value={seconds}
              onChange={(e) => onChangeSeconds(e.target.value)}
              aria-label="Seconds"
              className="font-mono-tabular w-full bg-transparent text-center text-3xl font-semibold tracking-tight text-white placeholder:text-white/20 focus:outline-none sm:text-4xl"
            />
            <span className="mt-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#9CA3AF] group-focus-within:text-[#A78BFA]">
              Seconds
            </span>
          </label>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
          >
            <WarningCircle size={16} weight="fill" className="mt-0.5 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <button
          type="submit"
          className="group relative flex w-full items-center justify-center gap-2 rounded-2xl bg-[#7C3AED] px-6 py-4 text-sm font-semibold tracking-wide text-white shadow-[0_12px_32px_rgba(124,58,237,0.35)] transition duration-200 hover:bg-[#8B5CF6] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] sm:text-base"
        >
          <span>Calculate My Reply Time</span>
          <ArrowRight
            size={18}
            weight="bold"
            className="transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </button>
      </form>
    </section>
  );
}
