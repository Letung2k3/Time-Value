import { useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  buildHeatmapColumns,
  formatDurationCompact,
  type HeatmapCell,
} from '../lib/sound';
import type { PracticeSession } from '../types/cadence';

interface ActivityHeatmapProps {
  sessions: PracticeSession[];
  onSelectDate?: (dateKey: string) => void;
}

const LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-[#F3EFE7] border-[#E6DFD3]',
  1: 'bg-[#F2CFC4] border-[#E8B8A9]',
  2: 'bg-[#DF957E] border-[#D48066]',
  3: 'bg-[#C2593E] border-[#B04B31]',
  4: 'bg-[#8F3A24] border-[#7B2E1A]',
};

export function ActivityHeatmap({ sessions, onSelectDate }: ActivityHeatmapProps) {
  const { language, t } = useLanguage();
  const [hovered, setHovered] = useState<HeatmapCell | null>(null);

  const { columns, monthLabels } = useMemo(
    () => buildHeatmapColumns(sessions, 16, language),
    [sessions, language],
  );

  const activeDaysCount = useMemo(() => {
    let count = 0;
    for (const col of columns) {
      for (const cell of col) {
        if (!cell.isFuture && cell.minutes > 0) count++;
      }
    }
    return count;
  }, [columns]);

  return (
    <section className="bg-white border border-[#E6DFD3] rounded-xl p-6 flex flex-col justify-between">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[#1C1917]">
            {t.heatmap.title}
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            {t.heatmap.activeDays(activeDaysCount)}
          </p>
        </div>
        <div className="text-xs text-[#57534E] tabular-nums min-h-[18px]">
          {hovered ? (
            <span>
              <strong className="font-semibold text-[#1C1917]">
                {hovered.date.toLocaleDateString(t.locale, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })}
              </strong>
              <span aria-hidden="true"> · </span>
              {hovered.minutes > 0
                ? `${formatDurationCompact(hovered.minutes, language)} (${t.heatmap.sessionsCount(
                    hovered.sessionCount,
                  )})`
                : t.heatmap.restDay}
            </span>
          ) : (
            <span className="text-[#8A8277]">{t.heatmap.hoverHint}</span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex flex-col gap-1.5 min-w-max">
          {/* Month labels row */}
          <div className="flex items-center pl-8 text-[11px] text-[#8A8277] h-4 relative">
            {columns.map((_, colIdx) => {
              const found = monthLabels.find((m) => m.colIndex === colIdx);
              return (
                <div key={colIdx} className="w-[18px] mr-[4px] shrink-0 text-left">
                  {found ? found.label : ''}
                </div>
              );
            })}
          </div>

          {/* Grid body */}
          <div className="flex items-start gap-1">
            {/* Weekday labels */}
            <div className="flex flex-col gap-[4px] pr-1.5 text-[10px] text-[#8A8277] select-none">
              {t.heatmap.weekdays.map((day, idx) => (
                <div key={day} className="h-[18px] flex items-center justify-end w-6">
                  {idx % 2 === 1 ? day : ''}
                </div>
              ))}
            </div>

            {/* Week columns */}
            <div className="flex gap-[4px]" role="grid" aria-label={t.heatmap.ariaGrid}>
              {columns.map((col, colIdx) => (
                <div key={colIdx} className="flex flex-col gap-[4px]" role="row">
                  {col.map((cell) => {
                    if (cell.isFuture) {
                      return (
                        <div
                          key={cell.dateKey}
                          className="w-[18px] h-[18px] rounded-[4px] bg-transparent"
                          aria-hidden="true"
                        />
                      );
                    }
                    const ariaLabel = `${cell.date.toLocaleDateString(t.locale, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}: ${
                      cell.minutes > 0
                        ? formatDurationCompact(cell.minutes, language)
                        : t.heatmap.restDay
                    }`;

                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        aria-label={ariaLabel}
                        onMouseEnter={() => setHovered(cell)}
                        onFocus={() => setHovered(cell)}
                        onMouseLeave={() => setHovered(null)}
                        onClick={() => onSelectDate?.(cell.dateKey)}
                        className={`w-[18px] h-[18px] rounded-[4px] border transition-transform duration-150 hover:scale-110 focus-visible:scale-110 ${LEVEL_CLASSES[cell.level]}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#F0EAE0] text-xs text-[#8A8277]">
        <span>{t.heatmap.footerNote}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span>{t.heatmap.legendRest}</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className={`w-3.5 h-3.5 rounded-[3px] border inline-block ${LEVEL_CLASSES[lvl]}`}
              aria-hidden="true"
            />
          ))}
          <span>{t.heatmap.legendHigh}</span>
        </div>
      </div>
    </section>
  );
}
