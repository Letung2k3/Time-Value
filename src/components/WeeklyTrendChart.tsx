import { useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  buildDailyTrend,
  buildWeeklyTrend,
  formatDurationCompact,
  formatHoursDecimal,
  type TrendBucket,
} from '../lib/sound';
import type { PracticeSession } from '../types/cadence';

interface WeeklyTrendChartProps {
  sessions: PracticeSession[];
}

export function WeeklyTrendChart({ sessions }: WeeklyTrendChartProps) {
  const { language, t } = useLanguage();
  const [range, setRange] = useState<'7d' | '8w'>('7d');
  const [hovered, setHovered] = useState<TrendBucket | null>(null);

  const buckets = useMemo(
    () =>
      range === '7d'
        ? buildDailyTrend(sessions, 7, language)
        : buildWeeklyTrend(sessions, 8, language),
    [sessions, range, language],
  );

  const totalRangeMinutes = useMemo(
    () => buckets.reduce((acc, b) => acc + b.minutes, 0),
    [buckets],
  );

  const maxMinutes = useMemo(() => {
    const peak = Math.max(...buckets.map((b) => b.minutes), 0);
    if (peak <= 60) return 60;
    if (peak <= 120) return 120;
    if (peak <= 240) return 240;
    return Math.ceil(peak / 60) * 60;
  }, [buckets]);

  const yTicks = [maxMinutes, Math.round(maxMinutes / 2), 0];
  const peakMinutes = Math.max(...buckets.map((b) => b.minutes), 0);

  return (
    <section className="bg-white border border-[#E6DFD3] rounded-xl p-6 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[#1C1917]">
            {t.trends.title}
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5 tabular-nums">
            {range === '7d'
              ? t.trends.loggedIn7d(formatDurationCompact(totalRangeMinutes, language))
              : t.trends.loggedIn8w(formatDurationCompact(totalRangeMinutes, language))}
          </p>
        </div>

        <div
          className="inline-flex items-center p-0.5 bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg"
          role="tablist"
          aria-label="Trend timeframe"
        >
          <button
            type="button"
            role="tab"
            aria-selected={range === '7d'}
            onClick={() => setRange('7d')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              range === '7d'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {t.trends.tab7d}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={range === '8w'}
            onClick={() => setRange('8w')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              range === '8w'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {t.trends.tab8w}
          </button>
        </div>
      </div>

      {/* Hover readout */}
      <div className="min-h-[20px] mb-3 text-xs text-[#57534E] tabular-nums">
        {hovered ? (
          <span>
            <strong className="font-semibold text-[#1C1917]">{hovered.fullLabel}</strong>
            <span aria-hidden="true"> · </span>
            {hovered.minutes > 0
              ? t.trends.acrossSessions(
                  formatDurationCompact(hovered.minutes, language),
                  hovered.sessionCount,
                )
              : t.trends.noPractice}
          </span>
        ) : (
          <span className="text-[#8A8277]">
            {range === '7d'
              ? t.trends.peakDay(formatDurationCompact(peakMinutes, language))
              : t.trends.peakWeek(formatDurationCompact(peakMinutes, language))}
          </span>
        )}
      </div>

      {/* Chart canvas */}
      <div className="relative flex items-end gap-3 h-[176px] pt-2">
        {/* Y-axis labels */}
        <div className="flex flex-col justify-between h-[144px] pb-1 text-[11px] font-mono text-[#8A8277] tabular-nums text-right w-9 shrink-0 select-none">
          {yTicks.map((tick) => (
            <span key={tick}>{formatHoursDecimal(tick, language)}</span>
          ))}
        </div>

        {/* Bars & gridlines */}
        <div className="relative flex-1 h-[168px] flex flex-col justify-end">
          {/* Horizontal gridlines */}
          <div
            className="absolute inset-x-0 top-0 h-[140px] flex flex-col justify-between pointer-events-none"
            aria-hidden="true"
          >
            <div className="border-t border-dashed border-[#EBE5DA] w-full" />
            <div className="border-t border-dashed border-[#EBE5DA] w-full" />
            <div className="border-t border-[#E6DFD3] w-full" />
          </div>

          <div
            className="relative z-10 grid gap-2 h-[140px] items-end"
            style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
          >
            {buckets.map((bucket) => {
              const heightPct =
                bucket.minutes > 0
                  ? Math.max(5, Math.min(100, (bucket.minutes / maxMinutes) * 100))
                  : 0;
              const isSelected = hovered?.key === bucket.key;

              return (
                <button
                  key={bucket.key}
                  type="button"
                  onMouseEnter={() => setHovered(bucket)}
                  onFocus={() => setHovered(bucket)}
                  onMouseLeave={() => setHovered(null)}
                  aria-label={`${bucket.fullLabel}: ${formatDurationCompact(bucket.minutes, language)}`}
                  className="h-full flex flex-col justify-end items-center group focus:outline-none"
                >
                  <div className="w-full max-w-[34px] h-full flex items-end justify-center">
                    {bucket.minutes > 0 ? (
                      <div
                        className={`w-full rounded-t-[5px] transition-all duration-200 ${
                          bucket.isCurrent
                            ? 'bg-[#C2593E]'
                            : isSelected
                              ? 'bg-[#A6472F]'
                              : 'bg-[#D8A494] group-hover:bg-[#C2593E]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    ) : (
                      <div className="w-full h-[3px] rounded-full bg-[#EFEAE1] group-hover:bg-[#D6CCBC] transition-colors" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* X-axis labels */}
          <div
            className="grid gap-2 pt-2 text-[11px] text-[#8A8277] text-center"
            style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
          >
            {buckets.map((bucket) => (
              <span
                key={bucket.key}
                className={`truncate ${
                  bucket.isCurrent ? 'font-semibold text-[#1C1917]' : ''
                }`}
              >
                {bucket.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
