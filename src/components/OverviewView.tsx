import { useMemo } from 'react';
import { ArrowUpRight, Play, Plus } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { useLanguage } from '../context/LanguageContext';
import { useTimer } from '../context/TimerContext';
import {
  computePracticeStats,
  formatDurationCompact,
  formatHoursDecimal,
  formatReadableDate,
} from '../lib/sound';
import type { Skill, SkillColorToken, ViewRoute } from '../types/cadence';
import { ActivityHeatmap } from './ActivityHeatmap';
import { SkillProgressRing } from './SkillProgressRing';
import { WeeklyTrendChart } from './WeeklyTrendChart';

interface OverviewViewProps {
  onNavigate: (view: ViewRoute) => void;
  onOpenNewSkill: () => void;
  onOpenManualLog: (skillId?: string) => void;
  onInspectDate: (dateKey: string) => void;
}

export function OverviewView({
  onNavigate,
  onOpenNewSkill,
  onOpenManualLog,
  onInspectDate,
}: OverviewViewProps) {
  const { skills, sessions, dataLoading, createSkill } = useCadence();
  const { language, t } = useLanguage();
  const { startFocusForSkill } = useTimer();

  const activeSkills = useMemo(() => skills.filter((s) => !s.archived), [skills]);
  const stats = useMemo(() => computePracticeStats(sessions), [sessions]);

  const lastPracticedBySkill = useMemo(() => {
    const map = new Map<string, string>();
    for (const sess of sessions) {
      const existing = map.get(sess.skillId);
      if (!existing || sess.dateKey > existing) {
        map.set(sess.skillId, sess.dateKey);
      }
    }
    return map;
  }, [sessions]);

  const handleFocusSkill = (skill: Skill) => {
    startFocusForSkill(skill.id);
    onNavigate('focus');
  };

  const handleQuickStartTemplate = async (tpl: {
    name: string;
    category: string;
    targetHours: number;
    colorToken: SkillColorToken;
  }) => {
    const newId = await createSkill(tpl);
    if (newId) {
      startFocusForSkill(newId);
    }
  };

  if (dataLoading) {
    return (
      <div className="space-y-8" aria-busy="true" aria-label={t.overview.loadingLabel}>
        <div className="h-9 w-64 bg-[#EFEAE1] rounded-lg animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-white border border-[#E6DFD3] rounded-xl animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 bg-white border border-[#E6DFD3] rounded-xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight">
            {t.overview.title}
          </h1>
          <p className="text-sm text-[#57534E] mt-1">{t.overview.subtitle}</p>
        </div>
        {activeSkills.length > 0 && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenManualLog()}
              className="px-3.5 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-white hover:bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {t.overview.logOffline}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('focus')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#C2593E] hover:text-[#A6472F] bg-[#F6E6E0]/70 hover:bg-[#F6E6E0] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {t.overview.openFocus}
            </button>
          </div>
        )}
      </div>

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6DFD3] rounded-xl p-5">
          <p className="text-xs text-[#8A8277]">{t.overview.kpiTotalInvested}</p>
          <p className="font-mono text-2xl font-semibold text-[#1C1917] tabular-nums mt-1.5">
            {formatHoursDecimal(stats.totalMinutes, language)}
          </p>
          <p className="text-xs text-[#57534E] mt-1 tabular-nums">
            {t.overview.sessionsLogged(stats.totalSessions)}
          </p>
        </div>

        <div className="bg-white border border-[#E6DFD3] rounded-xl p-5">
          <p className="text-xs text-[#8A8277]">{t.overview.kpiThisWeek}</p>
          <p className="font-mono text-2xl font-semibold text-[#1C1917] tabular-nums mt-1.5">
            {formatDurationCompact(stats.thisWeekMinutes, language)}
          </p>
          <p className="text-xs text-[#57534E] mt-1 tabular-nums">
            {t.overview.todayLabel(formatDurationCompact(stats.todayMinutes, language))}
          </p>
        </div>

        <div className="bg-white border border-[#E6DFD3] rounded-xl p-5">
          <p className="text-xs text-[#8A8277]">{t.overview.kpiActiveDays}</p>
          <p className="font-mono text-2xl font-semibold text-[#1C1917] tabular-nums mt-1.5">
            {stats.activeDaysLast30}
            <span className="text-sm font-normal text-[#8A8277]"> / 30</span>
          </p>
          <p className="text-xs text-[#57534E] mt-1 tabular-nums">
            {t.overview.totalDaysPracticed(stats.totalActiveDays)}
          </p>
        </div>

        <div className="bg-white border border-[#E6DFD3] rounded-xl p-5">
          <p className="text-xs text-[#8A8277]">{t.overview.kpiActiveSkills}</p>
          <p className="font-mono text-2xl font-semibold text-[#1C1917] tabular-nums mt-1.5">
            {activeSkills.length}
          </p>
          <p className="text-xs text-[#57534E] mt-1">
            {t.overview.targetsReached(
              activeSkills.filter((s) => s.loggedMinutes >= s.targetMinutes).length,
            )}
          </p>
        </div>
      </div>

      {/* Skill Progress Rings Section */}
      <section>
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
            {t.overview.ringsHeading}
          </h2>
          {activeSkills.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('skills')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              {t.overview.manageSkills}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {activeSkills.length === 0 ? (
          <div className="bg-white border border-[#E6DFD3] rounded-xl p-8 sm:p-10">
            <div className="max-w-xl">
              <h3 className="font-serif text-2xl font-semibold text-[#1C1917] mb-2">
                {t.overview.emptyTitle}
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed mb-6">
                {t.overview.emptyDesc}
              </p>
              <div className="flex flex-wrap items-center gap-3 mb-7">
                <button
                  type="button"
                  onClick={onOpenNewSkill}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  {t.overview.createCustomSkill}
                </button>
              </div>
              <div className="pt-6 border-t border-[#F0EAE0]">
                <p className="text-xs text-[#8A8277] mb-3">{t.overview.orStartTemplate}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {t.modals.templates.map((tpl) => (
                    <button
                      key={tpl.name}
                      type="button"
                      onClick={() => void handleQuickStartTemplate(tpl)}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-left bg-[#FAF8F4] hover:bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1C1917] truncate">
                          {tpl.name}
                        </p>
                        <p className="text-xs text-[#8A8277]">
                          {tpl.category} · {t.overview.targetUnit(tpl.targetHours)}
                        </p>
                      </div>
                      <Plus className="w-4 h-4 text-[#C2593E] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {activeSkills.map((skill) => {
              const pct =
                skill.targetMinutes > 0
                  ? Math.min(100, (skill.loggedMinutes / skill.targetMinutes) * 100)
                  : 0;
              const remainingMinutes = Math.max(0, skill.targetMinutes - skill.loggedMinutes);
              const lastDate = lastPracticedBySkill.get(skill.id);

              return (
                <article
                  key={skill.id}
                  className="bg-white border border-[#E6DFD3] rounded-xl p-5 flex flex-col justify-between gap-5"
                >
                  <div className="flex items-center gap-4">
                    <SkillProgressRing
                      percentage={pct}
                      colorToken={skill.colorToken}
                      size={88}
                      strokeWidth={7}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#8A8277] truncate">
                        {skill.category}
                        <span aria-hidden="true"> · </span>
                        {lastDate
                          ? formatReadableDate(lastDate, language)
                          : t.overview.notStarted}
                      </p>
                      <h3 className="font-serif text-lg font-semibold text-[#1C1917] truncate mt-0.5">
                        {skill.name}
                      </h3>
                      <p className="font-mono text-xs text-[#57534E] tabular-nums mt-2">
                        <strong className="font-semibold text-[#1C1917]">
                          {formatHoursDecimal(skill.loggedMinutes, language)}
                        </strong>
                        {' / '}
                        {t.overview.targetUnit(Math.round(skill.targetMinutes / 60))}
                      </p>
                      <p className="text-xs text-[#8A8277] mt-0.5 tabular-nums">
                        {remainingMinutes === 0
                          ? t.overview.targetAchieved
                          : t.overview.remainingUnit(
                              formatHoursDecimal(remainingMinutes, language),
                            )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3.5 border-t border-[#F0EAE0]">
                    <button
                      type="button"
                      onClick={() => onOpenManualLog(skill.id)}
                      className="text-xs font-medium text-[#57534E] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
                    >
                      {t.overview.addLogTime}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFocusSkill(skill)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      {t.overview.focusNow}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Activity Heatmap & Weekly Trends */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 flex flex-col">
          <div className="flex-1 flex flex-col [&>section]:flex-1">
            <ActivityHeatmap sessions={sessions} onSelectDate={onInspectDate} />
          </div>
        </div>
        <div className="xl:col-span-5 flex flex-col">
          <div className="flex-1 flex flex-col [&>section]:flex-1">
            <WeeklyTrendChart sessions={sessions} />
          </div>
        </div>
      </div>
    </div>
  );
}
