import {
  ArrowBendUpLeft,
  CalendarBlank,
  ChartLineUp,
  Clock,
  Lightning,
  Timer,
  Trash,
  TrendDown,
  TrendUp,
} from '@phosphor-icons/react';
import {
  formatCompactDuration,
  formatTimeDisplay,
  type InteractionAnalytics,
  type InteractionRecord,
  type TimeFormatMode,
} from '../engine/smartTrackerEngine';

interface HistoryAnalyticsPanelProps {
  records: InteractionRecord[];
  analytics: InteractionAnalytics;
  timeMode: TimeFormatMode;
  onLoadRecord: (record: InteractionRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
}

function InteractionActionButtons({
  item,
  onLoadRecord,
  onDeleteRecord,
}: {
  item: InteractionRecord;
  onLoadRecord: (record: InteractionRecord) => void;
  onDeleteRecord: (id: string) => void;
}) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onLoadRecord(item)}
        title="Load into tracker"
        aria-label={`Load interaction from ${item.dateKey}`}
        className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-[#9CA3AF] transition hover:border-[#8B5CF6]/50 hover:text-white"
      >
        <ArrowBendUpLeft size={13} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onDeleteRecord(item.id)}
        title="Delete interaction"
        aria-label={`Delete interaction from ${item.dateKey}`}
        className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-[#9CA3AF] transition hover:border-rose-500/40 hover:text-rose-300"
      >
        <Trash size={13} aria-hidden="true" />
      </button>
    </div>
  );
}

export function HistoryAnalyticsPanel({
  records,
  analytics,
  timeMode,
  onLoadRecord,
  onDeleteRecord,
  onClearAll,
}: HistoryAnalyticsPanelProps) {
  const trendPoints = analytics.trend.points;
  const maxTrendMs = Math.max(
    60000,
    ...trendPoints.map((pt) => pt.responseMs)
  );
  const maxDayAvgMs = Math.max(
    60000,
    ...analytics.byDay.map((day) => day.averageMs)
  );

  // Build SVG polyline points for trend chart
  const svgW = 420;
  const svgH = 112;
  const padX = 16;
  const padY = 16;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const coords = trendPoints.map((pt, index) => {
    const x =
      trendPoints.length === 1
        ? padX + plotW / 2
        : padX + (index / (trendPoints.length - 1)) * plotW;
    const y = padY + plotH - (pt.responseMs / maxTrendMs) * plotH;
    return { x, y, pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : '';

  const sortedHistory = [...records].sort((a, b) => b.createdAtMs - a.createdAtMs);

  return (
    <section
      aria-labelledby="analytics-heading"
      className="glass-surface w-full rounded-3xl border border-white/10 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.55)] sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
        <div>
          <h3 id="analytics-heading" className="text-base font-semibold text-white">
            Response Analytics &amp; History
          </h3>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Persisted locally in your browser across sessions.
          </p>
        </div>

        {records.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-[#9CA3AF] transition hover:border-rose-500/40 hover:text-rose-300"
          >
            <Trash size={12} aria-hidden="true" />
            Clear History
          </button>
        )}
      </div>

      {records.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-sm font-medium text-[#D1D5DB]">No interactions logged yet</p>
          <p className="mt-1 text-xs text-[#6B7280]">
            Click &ldquo;Save Interaction&rdquo; above to track response averages, fastest/slowest replies, and daily trends.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {/* Core Metrics Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#9CA3AF]">
                <Clock size={13} className="text-[#A78BFA]" aria-hidden="true" />
                Average Reply
              </div>
              <p
                data-testid="stat-average-reply"
                className="font-mono-tabular mt-1.5 text-xl font-semibold text-white"
              >
                {analytics.averageResponseMs !== null
                  ? formatCompactDuration(analytics.averageResponseMs)
                  : '—'}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#9CA3AF]">
                <Lightning size={13} className="text-[#22D3EE]" aria-hidden="true" />
                Fastest Reply
              </div>
              <p
                data-testid="stat-fastest-reply"
                className="font-mono-tabular mt-1.5 text-xl font-semibold text-[#67E8F9]"
              >
                {analytics.fastest
                  ? formatCompactDuration(analytics.fastest.responseDurationMs)
                  : '—'}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#9CA3AF]">
                <Timer size={13} className="text-[#C4B5FD]" aria-hidden="true" />
                Slowest Reply
              </div>
              <p
                data-testid="stat-slowest-reply"
                className="font-mono-tabular mt-1.5 text-xl font-semibold text-[#C4B5FD]"
              >
                {analytics.slowest
                  ? formatCompactDuration(analytics.slowest.responseDurationMs)
                  : '—'}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#9CA3AF]">
                <CalendarBlank size={13} className="text-[#9CA3AF]" aria-hidden="true" />
                Interactions
              </div>
              <p
                data-testid="stat-total-count"
                className="font-mono-tabular mt-1.5 text-xl font-semibold text-white"
              >
                {analytics.count}
              </p>
            </div>
          </div>

          {/* Trends & Average By Day */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Response-Time Trends */}
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#D1D5DB]">
                  <ChartLineUp size={14} className="text-[#22D3EE]" aria-hidden="true" />
                  Response-Time Trends
                </span>

                {analytics.trend.direction === 'faster' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#22D3EE]/15 px-2 py-0.5 text-[11px] font-medium text-[#67E8F9]">
                    <TrendDown size={12} aria-hidden="true" />
                    Faster
                  </span>
                )}
                {analytics.trend.direction === 'slower' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#8B5CF6]/20 px-2 py-0.5 text-[11px] font-medium text-[#C4B5FD]">
                    <TrendUp size={12} aria-hidden="true" />
                    Slower
                  </span>
                )}
              </div>

              <p className="mt-1.5 text-xs text-[#9CA3AF]" data-testid="trend-summary">
                {analytics.trend.summary}
              </p>

              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="mt-3 h-28 w-full"
                role="img"
                aria-label="Chronological response duration trend"
              >
                <defs>
                  <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <line
                  x1={padX}
                  y1={padY + plotH}
                  x2={padX + plotW}
                  y2={padY + plotH}
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="1"
                />
                {areaPath && <path d={areaPath} fill="url(#trend-fill)" />}
                {coords.length > 1 && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#22D3EE"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {coords.map((c) => (
                  <circle
                    key={c.pt.id}
                    cx={c.x}
                    cy={c.y}
                    r="3.5"
                    fill="#8B5CF6"
                    stroke="#FFFFFF"
                    strokeWidth="1.25"
                  />
                ))}
              </svg>
            </div>

            {/* Average Response Time By Day */}
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#D1D5DB]">
                  Average Response Time by Day
                </span>
                <span className="text-[11px] text-[#6B7280]">
                  {analytics.byDay.length} {analytics.byDay.length === 1 ? 'day' : 'days'}
                </span>
              </div>

              <div className="space-y-2.5" data-testid="average-by-day">
                {analytics.byDay.map((day) => {
                  const pct = Math.max(8, Math.round((day.averageMs / maxDayAvgMs) * 100));
                  return (
                    <div key={day.dateKey} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#D1D5DB]">
                          {day.label}{' '}
                          <span className="text-[#6B7280]">({day.count})</span>
                        </span>
                        <span className="font-mono-tabular font-semibold text-white">
                          {formatCompactDuration(day.averageMs)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interaction History Log: Mobile Stacked Cards */}
          <div className="space-y-2.5 sm:hidden" data-testid="history-mobile-cards">
            {sortedHistory.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-black/25 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
                  <span className="font-mono-tabular font-medium text-[#D1D5DB]">
                    {item.dateKey}
                  </span>
                  <InteractionActionButtons
                    item={item}
                    onLoadRecord={onLoadRecord}
                    onDeleteRecord={onDeleteRecord}
                  />
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-y-2 text-[11px]">
                  <div>
                    <span className="block text-[#6B7280]">My Message</span>
                    <span className="font-mono-tabular font-medium text-white">
                      {formatTimeDisplay(new Date(item.sentTimestampMs), timeMode)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#6B7280]">Her Reply</span>
                    <span className="font-mono-tabular font-medium text-white">
                      {formatTimeDisplay(new Date(item.replyTimestampMs), timeMode)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#6B7280]">Response Time</span>
                    <span className="font-mono-tabular font-semibold text-[#C4B5FD]">
                      {formatCompactDuration(item.responseDurationMs)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#6B7280]">Next Message</span>
                    <span className="font-mono-tabular font-semibold text-[#67E8F9]">
                      {formatTimeDisplay(new Date(item.targetNextTimestampMs), timeMode)}
                      {item.isOverridden && (
                        <span className="ml-1 rounded bg-[#8B5CF6]/20 px-1 py-0.5 text-[9px] font-medium text-[#C4B5FD]">
                          Override
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Interaction History Log: Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-white/10 bg-black/25 sm:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-white/[0.03] text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">My Message</th>
                    <th className="px-4 py-3 font-medium">Her Reply</th>
                    <th className="px-4 py-3 font-medium">Response Time</th>
                    <th className="px-4 py-3 font-medium">Next Message</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]" data-testid="history-rows">
                  {sortedHistory.map((item) => (
                    <tr key={item.id} className="transition hover:bg-white/[0.03]">
                      <td className="font-mono-tabular whitespace-nowrap px-4 py-3 text-[#D1D5DB]">
                        {item.dateKey}
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-4 py-3 text-white">
                        {formatTimeDisplay(new Date(item.sentTimestampMs), timeMode)}
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-4 py-3 text-white">
                        {formatTimeDisplay(new Date(item.replyTimestampMs), timeMode)}
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-4 py-3 font-semibold text-[#C4B5FD]">
                        {formatCompactDuration(item.responseDurationMs)}
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-4 py-3 font-semibold text-[#67E8F9]">
                        {formatTimeDisplay(new Date(item.targetNextTimestampMs), timeMode)}
                        {item.isOverridden && (
                          <span className="ml-1.5 rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#C4B5FD]">
                            Override
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <InteractionActionButtons
                          item={item}
                          onLoadRecord={onLoadRecord}
                          onDeleteRecord={onDeleteRecord}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
