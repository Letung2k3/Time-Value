import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { useLanguage } from '../context/LanguageContext';
import { formatDurationCompact, formatReadableDate } from '../lib/sound';
import { SKILL_COLORS, type PracticeSession } from '../types/cadence';
import { ConfirmDeleteModal } from './Modals';

interface PracticeLogViewProps {
  selectedDateFilter: string | null;
  onClearDateFilter: () => void;
  onOpenManualLog: () => void;
}

export function PracticeLogView({
  selectedDateFilter,
  onClearDateFilter,
  onOpenManualLog,
}: PracticeLogViewProps) {
  const { skills, sessions, deleteSession } = useCadence();
  const { language, t } = useLanguage();
  const [skillFilter, setSkillFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<'all' | PracticeSession['mode']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingSession, setDeletingSession] = useState<PracticeSession | null>(null);

  const modeLabels: Record<PracticeSession['mode'], string> = {
    pomodoro: t.log.modePomodoro,
    countdown: t.log.modeCountdown,
    manual: t.log.modeManual,
  };

  const skillMap = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((sess) => {
      if (selectedDateFilter && sess.dateKey !== selectedDateFilter) return false;
      if (skillFilter !== 'all' && sess.skillId !== skillFilter) return false;
      if (modeFilter !== 'all' && sess.mode !== modeFilter) return false;
      if (q) {
        const skillName = skillMap.get(sess.skillId)?.name.toLowerCase() ?? '';
        const noteText = sess.note.toLowerCase();
        if (!skillName.includes(q) && !noteText.includes(q) && !sess.dateKey.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [sessions, selectedDateFilter, skillFilter, modeFilter, searchQuery, skillMap]);

  const filteredTotalMinutes = useMemo(
    () => filteredSessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    [filteredSessions],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight">
            {t.log.title}
          </h1>
          <p className="text-sm text-[#57534E] mt-1 tabular-nums">
            {t.log.summary(
              filteredSessions.length,
              formatDurationCompact(filteredTotalMinutes, language),
            )}
          </p>
        </div>

        {selectedDateFilter && (
          <button
            type="button"
            onClick={onClearDateFilter}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#9E3E26] bg-[#F6E6E0] hover:bg-[#EED5CC] rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            <span>
              {t.log.dateFilterBadge(
                formatReadableDate(selectedDateFilter, language),
                selectedDateFilter,
              )}
            </span>
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filter toolbar */}
      <div className="bg-white border border-[#E6DFD3] rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8A8277] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.log.searchPlaceholder}
            aria-label={t.log.searchPlaceholder}
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] focus:bg-white rounded-lg outline-none transition-colors"
          />
        </div>

        <select
          aria-label={t.log.allSkills}
          value={skillFilter}
          onChange={(e) => setSkillFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] rounded-lg outline-none"
        >
          <option value="all">{t.log.allSkills}</option>
          {skills.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <div
          className="inline-flex items-center p-0.5 bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg shrink-0"
          role="tablist"
          aria-label="Filter by session mode"
        >
          {(
            [
              { id: 'all', label: t.log.modeAll },
              { id: 'pomodoro', label: t.log.modePomodoro },
              { id: 'countdown', label: t.log.modeCountdown },
              { id: 'manual', label: t.log.modeManual },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={modeFilter === item.id}
              onClick={() => setModeFilter(item.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                modeFilter === item.id
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger Table */}
      {filteredSessions.length === 0 ? (
        <div className="bg-white border border-[#E6DFD3] rounded-xl p-10 text-center">
          <h2 className="font-serif text-xl font-semibold text-[#1C1917] mb-2">
            {sessions.length === 0 ? t.log.emptyTitle : t.log.noMatchTitle}
          </h2>
          <p className="text-sm text-[#57534E] mb-6 max-w-md mx-auto">
            {sessions.length === 0 ? t.log.emptyDesc : t.log.noMatchDesc}
          </p>
          {sessions.length === 0 && skills.some((s) => !s.archived) && (
            <button
              type="button"
              onClick={onOpenManualLog}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {t.log.logFirstEntry}
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E6DFD3] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6DFD3] bg-[#FAF8F4] text-xs font-medium text-[#8A8277]">
                  <th className="py-3 pl-5 pr-4 whitespace-nowrap">{t.log.colDate}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t.log.colSkill}</th>
                  <th className="py-3 px-4">{t.log.colNotes}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t.log.colMethod}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">{t.log.colDuration}</th>
                  <th className="py-3 pl-2 pr-5 text-right w-12">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE0] text-sm">
                {filteredSessions.map((sess) => {
                  const skill = skillMap.get(sess.skillId);
                  const color = skill
                    ? SKILL_COLORS[skill.colorToken]
                    : SKILL_COLORS.terracotta;
                  return (
                    <tr
                      key={sess.id}
                      className="hover:bg-[#FAF8F4]/70 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-4 whitespace-nowrap">
                        <span className="font-medium text-[#1C1917]">
                          {formatReadableDate(sess.dateKey, language)}
                        </span>
                        <span className="block font-mono text-[11px] text-[#8A8277] tabular-nums">
                          {sess.dateKey}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: color.stroke }}
                            aria-hidden="true"
                          />
                          <span className="font-medium text-[#1C1917]">
                            {skill?.name ?? t.log.removedSkill}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#57534E] max-w-xs">
                        {sess.note ? (
                          <span className="line-clamp-2">{sess.note}</span>
                        ) : (
                          <span className="text-[#B5AEA4]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-[#57534E]">
                        {modeLabels[sess.mode]}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-[#1C1917] tabular-nums whitespace-nowrap">
                        {formatDurationCompact(sess.durationMinutes, language)}
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => setDeletingSession(sess)}
                          aria-label={t.log.deleteConfirm}
                          title={t.log.deleteConfirm}
                          className="p-1.5 text-[#8A8277] hover:text-[#B93829] hover:bg-[#F6E6E0]/60 rounded-md transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deletingSession)}
        title={t.log.deleteTitle}
        description={
          deletingSession
            ? t.log.deleteDesc(
                formatDurationCompact(deletingSession.durationMinutes, language),
                deletingSession.dateKey,
              )
            : ''
        }
        confirmLabel={t.log.deleteConfirm}
        onCancel={() => setDeletingSession(null)}
        onConfirm={async () => {
          if (deletingSession) {
            await deleteSession(deletingSession);
          }
        }}
      />
    </div>
  );
}
