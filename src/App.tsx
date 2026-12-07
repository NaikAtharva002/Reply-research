import { useState } from 'react';
import { OptimalResultCard } from './components/OptimalResultCard';
import { ReplyDurationForm } from './components/ReplyDurationForm';
import {
  calculateReplyTime,
  type ReplyTimeResultSuccess,
} from './engine/replyTimeEngine';

export function App() {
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
    <div className="relative flex min-h-screen flex-col items-center justify-between overflow-x-hidden bg-[#08090D] px-4 py-10 text-[#F4F5F8] sm:px-6 sm:py-14">
      {/* Subtle Apple-style ambient purple & cyan depth glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute left-1/2 top-[-12rem] h-[28rem] w-[36rem] -translate-x-1/2 rounded-full bg-[#7C3AED]/[0.14] blur-[120px]" />
        <div className="absolute bottom-[-14rem] left-1/2 h-[24rem] w-[32rem] -translate-x-1/2 rounded-full bg-[#06B6D4]/[0.10] blur-[130px]" />
      </div>

      {/* Top minimal brand lockup */}
      <header className="relative z-10 w-full max-w-md text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          ReplyTime<span className="text-[#8B5CF6]">.</span>
        </h1>
        <p className="mt-1.5 text-sm font-normal tracking-wide text-[#9CA3AF]">
          The Science of When to Reply.
        </p>
      </header>

      {/* Main focal interaction */}
      <main className="relative z-10 my-8 flex w-full max-w-md flex-1 items-center justify-center">
        {activeResult ? (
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
        )}
      </main>

      {/* Quiet entertainment disclaimer */}
      <footer className="relative z-10 w-full max-w-md text-center">
        <p className="text-[11px] leading-relaxed text-[#6B7280]">
          An entertainment adaptation of response-timing math — not a scientifically validated prediction.
        </p>
      </footer>
    </div>
  );
}

export default App;
