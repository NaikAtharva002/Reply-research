import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('ReplyTime simplified UI & live countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 10, 0, 0));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders only the single-question input screen without complicated formula dashboards', () => {
    render(<App />);

    expect(screen.getByText(/ReplyTime/i)).toBeInTheDocument();
    expect(screen.getByText(/The Science of When to Reply\./i)).toBeInTheDocument();
    expect(screen.getByText(/How long did she take to reply\?/i)).toBeInTheDocument();

    expect(screen.getByLabelText('Hours')).toBeInTheDocument();
    expect(screen.getByLabelText('Minutes')).toBeInTheDocument();
    expect(screen.getByLabelText('Seconds')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Calculate My Reply Time/i })).toBeInTheDocument();

    // Ensure removed textbook/dashboard clutter does not appear
    expect(screen.queryByText(/expected conversation duration/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Mathematical Derivation Panel/i)).not.toBeInTheDocument();
  });

  it('validates zero or negative input safely on submit', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Calculate My Reply Time/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 1 second/i);

    fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: '-10' } });
    fireEvent.click(screen.getByRole('button', { name: /Calculate My Reply Time/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/non-negative/i);
  });

  it('calculates optimal reply time, ticks live countdown accurately, and resets on Calculate Again', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText('Hours'), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: /Calculate My Reply Time/i }));

    expect(screen.getByText(/YOUR OPTIMAL REPLY TIME/i)).toBeInTheDocument();
    expect(screen.getByTestId('exact-clock-time')).toHaveTextContent('10:57:38 AM');
    expect(screen.getByTestId('recommended-wait-duration')).toHaveTextContent('57 minutes 38 seconds');
    expect(screen.getByTestId('live-countdown')).toHaveTextContent('00:57:38');
    expect(screen.getByTestId('humorous-verdict')).toHaveTextContent(/Strategic patience engaged/i);

    // Advance 5 seconds and confirm countdown ticks accurately
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('live-countdown')).toHaveTextContent('00:57:33');

    // Advance to completion (total 3458s from start -> 3453s remaining)
    act(() => {
      vi.advanceTimersByTime(3453 * 1000);
    });
    expect(screen.getByTestId('live-countdown')).toHaveTextContent('00:00:00');
    expect(screen.getByText(/Ready to Reply/i)).toBeInTheDocument();
    expect(screen.getByTestId('humorous-verdict')).toHaveTextContent(/timer has spoken/i);

    // Return to input screen
    fireEvent.click(screen.getByRole('button', { name: /Calculate Again/i }));
    expect(screen.getByText(/How long did she take to reply\?/i)).toBeInTheDocument();
  });

  it('supports Copy Result and Share Result actions safely', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    render(<App />);
    fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: '60' } });
    fireEvent.click(screen.getByRole('button', { name: /Calculate My Reply Time/i }));
    expect(screen.getByTestId('humorous-verdict')).toHaveTextContent(/Mathematics is watching/i);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Copy Result/i }));
    });
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock.mock.calls[0][0]).toContain('41 minutes 35 seconds');
    expect(screen.getByRole('button', { name: /Copied/i })).toBeInTheDocument();

    const shareMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      value: shareMock,
      configurable: true,
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Share Result/i }));
    });
    expect(shareMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Shared/i })).toBeInTheDocument();
  });
});
