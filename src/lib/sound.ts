import type { Language } from './i18n';
import type { PracticeSession } from '../types/cadence';

/**
 * Plays a gentle warm acoustic singing-bowl chime using Web Audio API.
 */
export function playCompletionChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const partials = [
      { freq: 523.25, gain: 0.16, duration: 2.2 }, // C5 fundamental
      { freq: 1046.5, gain: 0.06, duration: 1.5 }, // C6 soft harmonic
      { freq: 1567.98, gain: 0.03, duration: 1.0 }, // G6 shimmer
    ];

    partials.forEach(({ freq, gain, duration }) => {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.exponentialRampToValueAtTime(gain, now + 0.03);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(amp);
      amp.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.05);
    });

    window.setTimeout(() => {
      void ctx.close();
    }, 2600);
  } catch {
    // Ignore Web Audio autoplay restrictions gracefully
  }
}

/**
 * Formats a local Date into YYYY-MM-DD for accurate calendar day bucketing.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatReadableDate(dateKey: string, language: Language = 'en'): string {
  const todayKey = getLocalDateKey();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateKey === todayKey) return language === 'vi' ? 'Hôm nay' : 'Today';
  if (dateKey === getLocalDateKey(yesterday)) {
    return language === 'vi' ? 'Hôm qua' : 'Yesterday';
  }

  const date = parseDateKey(dateKey);
  const locale = language === 'vi' ? 'vi-VN' : 'en-US';
  return date.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatHoursDecimal(minutes: number, language: Language = 'en'): string {
  const hUnit = language === 'vi' ? 'g' : 'h';
  const hours = minutes / 60;
  if (hours === 0) return `0${hUnit}`;
  if (hours < 10) return `${hours.toFixed(1)}${hUnit}`;
  return `${Math.round(hours * 10) / 10}${hUnit}`;
}

export function formatDurationCompact(minutes: number, language: Language = 'en'): string {
  const hUnit = language === 'vi' ? 'g' : 'h';
  const mUnit = language === 'vi' ? 'p' : 'm';
  const rounded = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hrs === 0) return `${mins}${mUnit}`;
  if (mins === 0) return `${hrs}${hUnit}`;
  return `${hrs}${hUnit} ${mins}${mUnit}`;
}

export function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export interface HeatmapCell {
  dateKey: string;
  date: Date;
  minutes: number;
  sessionCount: number;
  level: 0 | 1 | 2 | 3 | 4;
  isFuture: boolean;
}

/**
 * Builds a 16-week (Sunday-to-Saturday) grid ending on the current week for the activity heatmap.
 */
export function buildHeatmapColumns(
  sessions: PracticeSession[],
  weeks = 16,
  language: Language = 'en',
): { columns: HeatmapCell[][]; monthLabels: Array<{ colIndex: number; label: string }> } {
  const locale = language === 'vi' ? 'vi-VN' : 'en-US';
  const minutesByDay = new Map<string, { minutes: number; count: number }>();
  for (const session of sessions) {
    const prev = minutesByDay.get(session.dateKey) ?? { minutes: 0, count: 0 };
    minutesByDay.set(session.dateKey, {
      minutes: prev.minutes + session.durationMinutes,
      count: prev.count + 1,
    });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayTime = today.getTime();

  // Align end of grid to Saturday of the current week
  const endOfGrid = new Date(today);
  const daysUntilSaturday = 6 - endOfGrid.getDay();
  endOfGrid.setDate(endOfGrid.getDate() + daysUntilSaturday);

  const startOfGrid = new Date(endOfGrid);
  startOfGrid.setDate(startOfGrid.getDate() - (weeks * 7 - 1));

  const columns: HeatmapCell[][] = [];
  const monthLabels: Array<{ colIndex: number; label: string }> = [];
  let lastMonth = -1;

  for (let w = 0; w < weeks; w++) {
    const col: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const cellDate = new Date(startOfGrid);
      cellDate.setDate(startOfGrid.getDate() + w * 7 + d);
      const dateKey = getLocalDateKey(cellDate);
      const isFuture = cellDate.getTime() > todayTime;
      const entry = minutesByDay.get(dateKey);
      const minutes = entry?.minutes ?? 0;
      const sessionCount = entry?.count ?? 0;

      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (minutes >= 120) level = 4;
      else if (minutes >= 60) level = 3;
      else if (minutes >= 30) level = 2;
      else if (minutes > 0) level = 1;

      if (d === 0 && cellDate.getMonth() !== lastMonth) {
        lastMonth = cellDate.getMonth();
        monthLabels.push({
          colIndex: w,
          label:
            language === 'vi'
              ? `Th${cellDate.getMonth() + 1}`
              : cellDate.toLocaleDateString(locale, { month: 'short' }),
        });
      }

      col.push({ dateKey, date: cellDate, minutes, sessionCount, level, isFuture });
    }
    columns.push(col);
  }

  return { columns, monthLabels };
}

export interface TrendBucket {
  key: string;
  label: string;
  fullLabel: string;
  minutes: number;
  sessionCount: number;
  isCurrent: boolean;
}

export function buildDailyTrend(
  sessions: PracticeSession[],
  days = 7,
  language: Language = 'en',
): TrendBucket[] {
  const locale = language === 'vi' ? 'vi-VN' : 'en-US';
  const byDay = new Map<string, { minutes: number; count: number }>();
  for (const s of sessions) {
    const prev = byDay.get(s.dateKey) ?? { minutes: 0, count: 0 };
    byDay.set(s.dateKey, { minutes: prev.minutes + s.durationMinutes, count: prev.count + 1 });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const buckets: TrendBucket[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = getLocalDateKey(d);
    const entry = byDay.get(key);
    const viDayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    buckets.push({
      key,
      label:
        language === 'vi'
          ? viDayNames[d.getDay()]
          : d.toLocaleDateString(locale, { weekday: 'short' }),
      fullLabel: d.toLocaleDateString(locale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      minutes: entry?.minutes ?? 0,
      sessionCount: entry?.count ?? 0,
      isCurrent: i === 0,
    });
  }

  return buckets;
}

export function buildWeeklyTrend(
  sessions: PracticeSession[],
  weeks = 8,
  language: Language = 'en',
): TrendBucket[] {
  const locale = language === 'vi' ? 'vi-VN' : 'en-US';
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Monday as start of week
  const dayOfWeek = today.getDay();
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const currentMonday = new Date(today);
  currentMonday.setDate(today.getDate() - diffToMonday);

  const buckets: TrendBucket[] = [];

  for (let w = weeks - 1; w >= 0; w--) {
    const weekStart = new Date(currentMonday);
    weekStart.setDate(currentMonday.getDate() - w * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);

    const startKey = getLocalDateKey(weekStart);
    const endKey = getLocalDateKey(weekEnd);

    let minutes = 0;
    let sessionCount = 0;
    for (const s of sessions) {
      if (s.dateKey >= startKey && s.dateKey <= endKey) {
        minutes += s.durationMinutes;
        sessionCount += 1;
      }
    }

    buckets.push({
      key: startKey,
      label:
        language === 'vi'
          ? `${weekStart.getDate()}/${weekStart.getMonth() + 1}`
          : weekStart.toLocaleDateString(locale, { month: 'short', day: 'numeric' }),
      fullLabel: `${weekStart.toLocaleDateString(locale, {
        month: 'short',
        day: 'numeric',
      })} – ${weekEnd.toLocaleDateString(locale, { month: 'short', day: 'numeric' })}`,
      minutes,
      sessionCount,
      isCurrent: w === 0,
    });
  }

  return buckets;
}

export function computePracticeStats(sessions: PracticeSession[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = getLocalDateKey(today);

  // Start of current week (Monday)
  const dayOfWeek = today.getDay();
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - diffToMonday);
  const weekStartKey = getLocalDateKey(weekStart);

  // 30 days ago
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(today.getDate() - 29);
  const thirtyDaysKey = getLocalDateKey(thirtyDaysAgo);

  let totalMinutes = 0;
  let thisWeekMinutes = 0;
  let todayMinutes = 0;
  const activeDaysLast30 = new Set<string>();
  const allActiveDays = new Set<string>();

  for (const s of sessions) {
    totalMinutes += s.durationMinutes;
    allActiveDays.add(s.dateKey);
    if (s.dateKey >= weekStartKey) {
      thisWeekMinutes += s.durationMinutes;
    }
    if (s.dateKey === todayKey) {
      todayMinutes += s.durationMinutes;
    }
    if (s.dateKey >= thirtyDaysKey) {
      activeDaysLast30.add(s.dateKey);
    }
  }

  return {
    totalMinutes,
    thisWeekMinutes,
    todayMinutes,
    activeDaysLast30: activeDaysLast30.size,
    totalActiveDays: allActiveDays.size,
    totalSessions: sessions.length,
  };
}
