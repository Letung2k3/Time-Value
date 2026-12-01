import { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { useLanguage } from '../context/LanguageContext';
import { useTimer } from '../context/TimerContext';
import { formatHoursDecimal } from '../lib/sound';
import { SKILL_COLORS, type Skill, type ViewRoute } from '../types/cadence';
import { ConfirmDeleteModal } from './Modals';
import { SkillProgressRing } from './SkillProgressRing';

interface SkillsViewProps {
  onNavigate: (view: ViewRoute) => void;
  onOpenNewSkill: () => void;
  onEditSkill: (skill: Skill) => void;
  onOpenManualLog: (skillId: string) => void;
}

const MILESTONES = [25, 50, 75, 100];

export function SkillsView({
  onNavigate,
  onOpenNewSkill,
  onEditSkill,
  onOpenManualLog,
}: SkillsViewProps) {
  const { skills, sessions, toggleArchiveSkill, deleteSkillAndSessions } = useCadence();
  const { language, t } = useLanguage();
  const { startFocusForSkill } = useTimer();
  const [filter, setFilter] = useState<'active' | 'archived'>('active');
  const [deletingSkill, setDeletingSkill] = useState<Skill | null>(null);

  const activeCount = useMemo(() => skills.filter((s) => !s.archived).length, [skills]);
  const archivedCount = useMemo(() => skills.filter((s) => s.archived).length, [skills]);

  const visibleSkills = useMemo(
    () => skills.filter((s) => (filter === 'active' ? !s.archived : s.archived)),
    [skills, filter],
  );

  const sessionCountBySkill = useMemo(() => {
    const map = new Map<string, number>();
    for (const sess of sessions) {
      map.set(sess.skillId, (map.get(sess.skillId) ?? 0) + 1);
    }
    return map;
  }, [sessions]);

  const handleFocus = (skill: Skill) => {
    startFocusForSkill(skill.id);
    onNavigate('focus');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight">
            {t.skills.title}
          </h1>
          <p className="text-sm text-[#57534E] mt-1">{t.skills.subtitle}</p>
        </div>

        <div
          className="inline-flex items-center p-1 bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg self-start sm:self-auto"
          role="tablist"
          aria-label="Filter skills"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'active'}
            onClick={() => setFilter('active')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filter === 'active'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {t.skills.tabActive(activeCount)}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'archived'}
            onClick={() => setFilter('archived')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filter === 'archived'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {t.skills.tabArchived(archivedCount)}
          </button>
        </div>
      </div>

      {visibleSkills.length === 0 ? (
        <div className="bg-white border border-[#E6DFD3] rounded-xl p-10 text-center max-w-lg mx-auto">
          <h2 className="font-serif text-xl font-semibold text-[#1C1917] mb-2">
            {filter === 'active' ? t.skills.emptyActiveTitle : t.skills.emptyArchivedTitle}
          </h2>
          <p className="text-sm text-[#57534E] mb-6">
            {filter === 'active' ? t.skills.emptyActiveDesc : t.skills.emptyArchivedDesc}
          </p>
          {filter === 'active' && (
            <button
              type="button"
              onClick={onOpenNewSkill}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {t.skills.newSkillGoal}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visibleSkills.map((skill) => {
            const pct =
              skill.targetMinutes > 0
                ? Math.min(100, (skill.loggedMinutes / skill.targetMinutes) * 100)
                : 0;
            const targetHrs = Math.round(skill.targetMinutes / 60);
            const count = sessionCountBySkill.get(skill.id) ?? 0;
            const color = SKILL_COLORS[skill.colorToken] ?? SKILL_COLORS.terracotta;

            return (
              <article
                key={skill.id}
                className="bg-white border border-[#E6DFD3] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
              >
                <div className="flex items-center gap-5 min-w-0 flex-1">
                  <SkillProgressRing
                    percentage={pct}
                    colorToken={skill.colorToken}
                    size={82}
                    strokeWidth={6}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#8A8277]">
                      <span>{skill.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{t.skills.sessionsWord(count)}</span>
                    </div>
                    <h2 className="font-serif text-xl font-semibold text-[#1C1917] truncate mt-0.5">
                      {skill.name}
                    </h2>
                    <p className="font-mono text-xs text-[#57534E] tabular-nums mt-1.5">
                      {t.skills.investedOf(
                        formatHoursDecimal(skill.loggedMinutes, language),
                        targetHrs,
                      )}
                    </p>

                    {/* Milestone checkpoints (25%, 50%, 75%, 100%) */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs tabular-nums">
                      {MILESTONES.map((m) => {
                        const reached = pct >= m;
                        const milestoneHrs = Math.round((targetHrs * m) / 100);
                        return (
                          <span
                            key={m}
                            className="inline-flex items-center gap-1.5"
                            style={{ color: reached ? color.text : '#8A8277' }}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{
                                backgroundColor: reached ? color.stroke : '#E6DFD3',
                              }}
                              aria-hidden="true"
                            />
                            <span className={reached ? 'font-medium' : ''}>
                              {m}% ({milestoneHrs}
                              {t.common.hoursUnit})
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Action controls */}
                <div className="flex flex-wrap items-center gap-2 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#F0EAE0] shrink-0">
                  {!skill.archived && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleFocus(skill)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        {t.skills.focusBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenManualLog(skill.id)}
                        className="px-3 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-[#FAF8F4] hover:bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.skills.logTimeBtn}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => onEditSkill(skill)}
                    aria-label={`${t.skills.editSkill} ${skill.name}`}
                    title={t.skills.editSkill}
                    className="p-2 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE7] rounded-lg transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleArchiveSkill(skill.id, !skill.archived)}
                    aria-label={
                      skill.archived
                        ? `${t.skills.restoreSkill} ${skill.name}`
                        : `${t.skills.archiveSkill} ${skill.name}`
                    }
                    title={skill.archived ? t.skills.restoreSkill : t.skills.archiveSkill}
                    className="p-2 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE7] rounded-lg transition-colors"
                  >
                    {skill.archived ? (
                      <ArchiveRestore className="w-4 h-4" />
                    ) : (
                      <Archive className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeletingSkill(skill)}
                    aria-label={`${t.skills.deleteSkill} ${skill.name}`}
                    title={t.skills.deleteSkill}
                    className="p-2 text-[#8A8277] hover:text-[#B93829] hover:bg-[#F6E6E0]/60 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deletingSkill)}
        title={t.skills.deleteTitle(deletingSkill?.name ?? '')}
        description={t.skills.deleteDesc}
        confirmLabel={t.skills.deleteConfirm}
        onCancel={() => setDeletingSkill(null)}
        onConfirm={async () => {
          if (deletingSkill) {
            await deleteSkillAndSessions(deletingSkill.id);
          }
        }}
      />
    </div>
  );
}
