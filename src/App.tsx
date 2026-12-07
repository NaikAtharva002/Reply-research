import { useState } from 'react';
import { OptimalResultCard } from './components/OptimalResultCard';
import { ReplyDurationForm } from './components/ReplyDurationForm';
import { SmartTrackerView } from './components/SmartTrackerView';
import {
  calculateReplyTime,
  type ReplyTimeResultSuccess,
} from './engine/replyTimeEngine';

type AppMode = 'quick' | 'tracker';

export function App() {
  const [mode, setMode] = useState<AppMode>('quick');

  // Existing Quick Wait state
  const [hours, setHours] = useState<string>('');
  const [minutes, setMinutes] = useState<string>('');
  const [seconds, setSeconds] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<ReplyTimeResultSuccess | null>(null);

  const handleClearError = () => {
    if (errorMessage !== null) {
      setErrorMessage(null);
    }
  };

  const handleCalculate = () => {
    const computed = calculateReplyTime({
      hours,
      minutes,
      seconds,
      now: new Date(),
    });

    if (!computed.ok) {
      setErrorMessage(computed.message);
      return;
    }

    setErrorMessage(null);
    setActiveResult(computed);
  };

  const handleCalculateAgain = () => {
    setActiveResult(null);
    setErrorMessage(null);
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-between overflow-x-hidden bg-[#08090D] px-4 py-10 text-[#F4F5F8] sm:px-6 sm:py-12">
      {/* Subtle Apple-style ambient purple & cyan depth glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute left-1/2 top-[-12rem] h-[28rem] w-[36rem] -translate-x-1/2 rounded-full bg-[#7C3AED]/[0.14] blur-[120px]" />
        <div className="absolute bottom-[-14rem] left-1/2 h-[24rem] w-[32rem] -translate-x-1/2 rounded-full bg-[#06B6D4]/[0.10] blur-[130px]" />
      </div>

      {/* Top minimal brand lockup + mode switcher */}
      <header className="relative z-10 flex w-full max-w-3xl flex-col items-center text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          ReplyTime<span className="text-[#8B5CF6]">.</span>
        </h1>
        <p className="mt-1.5 text-sm font-normal tracking-wide text-[#9CA3AF]">
          The Science of When to Reply.
        </p>

        <div
          role="tablist"
          aria-label="ReplyTime mode"
          className="mt-6 inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1 backdrop-blur-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'quick'}
            onClick={() => setMode('quick')}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
              mode === 'quick'
                ? 'bg-[#7C3AED] text-white shadow-[0_4px_14px_rgba(124,58,237,0.35)]'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            Quick Wait
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'tracker'}
            onClick={() => setMode('tracker')}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
              mode === 'tracker'
                ? 'bg-[#7C3AED] text-white shadow-[0_4px_14px_rgba(124,58,237,0.35)]'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            Smart Tracker
          </button>
        </div>
      </header>

      {/* Main focal interaction */}
      <main
        className={`relative z-10 my-8 flex w-full flex-1 flex-col items-center ${
          mode === 'quick' ? 'max-w-md justify-center' : 'max-w-3xl justify-start'
        }`}
      >
        {mode === 'quick' ? (
          activeResult ? (
            <OptimalResultCard
              result={activeResult}
              onCalculateAgain={handleCalculateAgain}
            />
          ) : (
            <ReplyDurationForm
              hours={hours}
              minutes={minutes}
              seconds={seconds}
              errorMessage={errorMessage}
              onChangeHours={(val) => {
                handleClearError();
                setHours(val);
              }}
              onChangeMinutes={(val) => {
                handleClearError();
                setMinutes(val);
              }}
              onChangeSeconds={(val) => {
                handleClearError();
                setSeconds(val);
              }}
              onSubmit={handleCalculate}
            />
          )
        ) : (
          <SmartTrackerView />
        )}
      </main>

      {/* Quiet disclaimer */}
      <footer className="relative z-10 w-full max-w-3xl text-center">
        <p className="text-[11px] leading-relaxed text-[#6B7280]">
          {mode === 'quick'
            ? 'An entertainment adaptation of response-timing math — not a scientifically validated prediction.'
            : 'Personal messaging timing analytics stored locally in your browser. Messages are never sent automatically.'}
        </p>
      </footer>
    </div>
  );
}

export default App;
