import { useMemo, useState } from 'react';
import {
  Check,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { useLanguage } from '../context/LanguageContext';
import { useTimer } from '../context/TimerContext';
import {
  formatClock,
  formatDurationCompact,
  formatHoursDecimal,
  getLocalDateKey,
  playCompletionChime,
} from '../lib/sound';
import { SCHEMA_LIMITS, SKILL_COLORS } from '../types/cadence';

interface FocusStudioViewProps {
  onOpenNewSkill: () => void;
}

const CUSTOM_PRESETS = [15, 25, 45, 60, 90];

export function FocusStudioView({ onOpenNewSkill }: FocusStudioViewProps) {
  const { profile, skills, sessions, updatePreferences } = useCadence();
  const { language, t } = useLanguage();
  const {
    mode,
    phase,
    status,
    selectedSkillId,
    customMinutes,
    targetSeconds,
    remainingSeconds,
    elapsedSeconds,
    completedCycles,
    taskNote,
    isSavingSession,
    setSelectedSkillId,
    setTaskNote,
    switchMode,
    selectPomodoroPhase,
    setCustomCountdownMinutes,
    startTimer,
    pauseTimer,
    resetTimer,
    finishAndLogEarly,
  } = useTimer();

  const [showSettings, setShowSettings] = useState(false);
  const [draftWork, setDraftWork] = useState(String(profile?.workMinutes ?? 25));
  const [draftShort, setDraftShort] = useState(String(profile?.shortBreakMinutes ?? 5));
  const [draftLong, setDraftLong] = useState(String(profile?.longBreakMinutes ?? 15));
  const [customInput, setCustomInput] = useState(String(customMinutes));
  const [savingPrefs, setSavingPrefs] = useState(false);

  const activeSkills = useMemo(() => skills.filter((s) => !s.archived), [skills]);
  const selectedSkill = useMemo(
    () => activeSkills.find((s) => s.id === selectedSkillId) ?? null,
    [activeSkills, selectedSkillId],
  );

  const todayKey = getLocalDateKey();
  const todayStats = useMemo(() => {
    let allToday = 0;
    let skillToday = 0;
    for (const s of sessions) {
      if (s.dateKey === todayKey) {
        allToday += s.durationMinutes;
        if (s.skillId === selectedSkillId) {
          skillToday += s.durationMinutes;
        }
      }
    }
    return { allToday, skillToday };
  }, [sessions, todayKey, selectedSkillId]);

  const soundEnabled = profile?.soundEnabled ?? true;
  const isBreakPhase = mode === 'pomodoro' && phase !== 'work';
  const progressRatio =
    targetSeconds > 0
      ? Math.min(1, Math.max(0, (targetSeconds - remainingSeconds) / targetSeconds))
      : 0;

  const dialSize = 296;
  const strokeWidth = 10;
  const radius = (dialSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressRatio);

  const activeAccentStroke = isBreakPhase
    ? '#4B7A5A'
    : selectedSkill
      ? SKILL_COLORS[selectedSkill.colorToken].stroke
      : '#C2593E';

  const canFinishEarly = !isBreakPhase && elapsedSeconds >= 60 && Boolean(selectedSkill);

  const handleOpenSettings = () => {
    setDraftWork(String(profile?.workMinutes ?? 25));
    setDraftShort(String(profile?.shortBreakMinutes ?? 5));
    setDraftLong(String(profile?.longBreakMinutes ?? 15));
    setShowSettings((v) => !v);
  };

  const handleSavePomodoroSettings = async () => {
    setSavingPrefs(true);
    await updatePreferences({
      workMinutes: Number(draftWork) || 25,
      shortBreakMinutes: Number(draftShort) || 5,
      longBreakMinutes: Number(draftLong) || 15,
    });
    setSavingPrefs(false);
    setShowSettings(false);
  };

  const handleApplyCustomMinutes = () => {
    const parsed = Number(customInput);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 180) {
      setCustomCountdownMinutes(parsed);
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    void updatePreferences({ soundEnabled: next });
    if (next) {
      playCompletionChime();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight">
            {t.focus.title}
          </h1>
          <p className="text-sm text-[#57534E] mt-1">{t.focus.subtitle}</p>
        </div>

        {/* Mode selector: Pomodoro vs Custom Countdown */}
        <div
          className="inline-flex items-center p-1 bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg self-start sm:self-auto"
          role="tablist"
          aria-label="Focus timer mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'pomodoro'}
            onClick={() => switchMode('pomodoro')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'pomodoro'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {t.focus.modePomodoro}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'countdown'}
            onClick={() => switchMode('countdown')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'countdown'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {t.focus.modeCountdown}
          </button>
        </div>
      </div>

      {activeSkills.length === 0 ? (
        <div className="bg-white border border-[#E6DFD3] rounded-xl p-10 text-center max-w-xl mx-auto">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1917] mb-2">
            {t.focus.emptyTitle}
          </h2>
          <p className="text-sm text-[#57534E] mb-6">{t.focus.emptyDesc}</p>
          <button
            type="button"
            onClick={onOpenNewSkill}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {t.focus.createFirstSkill}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Timer Canvas */}
          <section className="lg:col-span-8 bg-white border border-[#E6DFD3] rounded-xl p-6 sm:p-8 flex flex-col items-center">
            <div className="w-full flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-[#F0EAE0]">
              {mode === 'pomodoro' ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { id: 'work', label: t.focus.phaseWork(profile?.workMinutes ?? 25) },
                      {
                        id: 'shortBreak',
                        label: t.focus.phaseShort(profile?.shortBreakMinutes ?? 5),
                      },
                      {
                        id: 'longBreak',
                        label: t.focus.phaseLong(profile?.longBreakMinutes ?? 15),
                      },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectPomodoroPhase(item.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        phase === item.id
                          ? item.id === 'work'
                            ? 'border-[#C2593E] bg-[#F6E6E0]/70 text-[#9E3E26]'
                            : 'border-[#4B7A5A] bg-[#E6F0E9] text-[#355B41]'
                          : 'border-[#E6DFD3] bg-[#FAF8F4] text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {CUSTOM_PRESETS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setCustomCountdownMinutes(mins);
                        setCustomInput(String(mins));
                      }}
                      className={`px-3 py-1.5 text-xs font-mono tabular-nums rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        customMinutes === mins
                          ? 'border-[#C2593E] bg-[#F6E6E0]/70 text-[#9E3E26] font-semibold'
                          : 'border-[#E6DFD3] bg-[#FAF8F4] text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {mins}
                      {t.common.minsUnit}
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5 ml-1">
                    <input
                      type="number"
                      min={1}
                      max={180}
                      aria-label="Custom countdown minutes"
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      onBlur={handleApplyCustomMinutes}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleApplyCustomMinutes();
                      }}
                      className="w-16 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] rounded-lg outline-none text-center"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCustomMinutes}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-[#FAF8F4] hover:bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {t.focus.setMin}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleSound}
                  aria-label={soundEnabled ? t.focus.muteChime : t.focus.enableChime}
                  title={soundEnabled ? t.focus.muteChime : t.focus.enableChime}
                  className="p-2 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE7] rounded-lg transition-colors"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#8A8277]" />
                  )}
                </button>
                {mode === 'pomodoro' && (
                  <button
                    type="button"
                    onClick={handleOpenSettings}
                    aria-label={t.focus.customizeIntervals}
                    title={t.focus.customizeIntervals}
                    className={`p-2 rounded-lg transition-colors ${
                      showSettings
                        ? 'bg-[#F3EFE7] text-[#1C1917]'
                        : 'text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE7]'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {mode === 'pomodoro' && showSettings && (
              <div className="w-full mt-5 p-4 bg-[#FAF8F4] border border-[#E6DFD3] rounded-lg">
                <div className="grid grid-cols-3 gap-3 mb-3">
                  <div>
                    <label
                      htmlFor="pomo-work-mins"
                      className="block text-xs text-[#57534E] mb-1"
                    >
                      {t.focus.focusMinLabel}
                    </label>
                    <input
                      id="pomo-work-mins"
                      type="number"
                      min={SCHEMA_LIMITS.WORK_MINUTES_MIN}
                      max={SCHEMA_LIMITS.WORK_MINUTES_MAX}
                      value={draftWork}
                      onChange={(e) => setDraftWork(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#E6DFD3] rounded-md outline-none focus:border-[#C2593E]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="pomo-short-mins"
                      className="block text-xs text-[#57534E] mb-1"
                    >
                      {t.focus.shortBreakLabel}
                    </label>
                    <input
                      id="pomo-short-mins"
                      type="number"
                      min={SCHEMA_LIMITS.SHORT_BREAK_MIN}
                      max={SCHEMA_LIMITS.SHORT_BREAK_MAX}
                      value={draftShort}
                      onChange={(e) => setDraftShort(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#E6DFD3] rounded-md outline-none focus:border-[#C2593E]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="pomo-long-mins"
                      className="block text-xs text-[#57534E] mb-1"
                    >
                      {t.focus.longBreakLabel}
                    </label>
                    <input
                      id="pomo-long-mins"
                      type="number"
                      min={SCHEMA_LIMITS.LONG_BREAK_MIN}
                      max={SCHEMA_LIMITS.LONG_BREAK_MAX}
                      value={draftLong}
                      onChange={(e) => setDraftLong(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#E6DFD3] rounded-md outline-none focus:border-[#C2593E]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="px-3 py-1.5 text-xs text-[#57534E] hover:text-[#1C1917]"
                  >
                    {t.focus.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={savingPrefs}
                    onClick={() => void handleSavePomodoroSettings()}
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#1C1917] hover:bg-[#332E2B] rounded-md transition-colors"
                  >
                    {savingPrefs ? t.focus.saving : t.focus.saveIntervals}
                  </button>
                </div>
              </div>
            )}

            {/* Central Architectural Countdown Dial */}
            <div className="my-8 relative flex items-center justify-center">
              <svg
                width={dialSize}
                height={dialSize}
                viewBox={`0 0 ${dialSize} ${dialSize}`}
                className="-rotate-90 max-w-full h-auto"
                aria-hidden="true"
              >
                <circle
                  cx={dialSize / 2}
                  cy={dialSize / 2}
                  r={radius}
                  fill="none"
                  stroke="#F0EAE0"
                  strokeWidth={strokeWidth}
                />
                <circle
                  cx={dialSize / 2}
                  cy={dialSize / 2}
                  r={radius}
                  fill="none"
                  stroke={activeAccentStroke}
                  strokeWidth={strokeWidth}
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  className="transition-[stroke-dashoffset] duration-300 ease-out"
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8">
                <p className="text-xs font-medium text-[#8A8277] mb-2">
                  {isBreakPhase
                    ? phase === 'longBreak'
                      ? t.focus.longBreakTitle
                      : t.focus.shortBreakTitle
                    : selectedSkill
                      ? selectedSkill.name
                      : t.focus.focusBlockTitle}
                </p>
                <div
                  className="font-mono text-5xl sm:text-6xl font-medium tracking-tight text-[#1C1917] tabular-nums leading-none"
                  role="timer"
                  aria-live="off"
                >
                  {formatClock(remainingSeconds)}
                </div>
                <p className="text-xs text-[#8A8277] mt-3 tabular-nums">
                  {status === 'running'
                    ? isBreakPhase
                      ? t.focus.runningBreakHint
                      : t.focus.runningWorkHint
                    : status === 'paused'
                      ? t.focus.pausedHint
                      : mode === 'pomodoro'
                        ? t.focus.cycleHint((completedCycles % 4) + 1)
                        : t.focus.customBlockHint(customMinutes)}
                </p>
              </div>
            </div>

            {/* Primary Playback Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3 w-full">
              {status === 'running' ? (
                <button
                  type="button"
                  onClick={pauseTimer}
                  className="inline-flex items-center justify-center gap-2 min-w-[152px] px-6 py-3 text-sm font-semibold text-white bg-[#1C1917] hover:bg-[#332E2B] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Pause className="w-4 h-4 fill-current" />
                  {t.focus.pause}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startTimer}
                  disabled={isSavingSession}
                  className={`inline-flex items-center justify-center gap-2 min-w-[152px] px-6 py-3 text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isBreakPhase
                      ? 'bg-[#4B7A5A] hover:bg-[#3B6247]'
                      : 'bg-[#C2593E] hover:bg-[#A6472F]'
                  }`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  {status === 'paused'
                    ? t.focus.resume
                    : isBreakPhase
                      ? t.focus.startBreak
                      : t.focus.startFocus}
                </button>
              )}

              <button
                type="button"
                onClick={resetTimer}
                disabled={status === 'idle' && remainingSeconds === targetSeconds}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-[#FAF8F4] hover:bg-[#F3EFE7] border border-[#E6DFD3] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                {t.focus.reset}
              </button>

              {canFinishEarly && (
                <button
                  type="button"
                  disabled={isSavingSession}
                  onClick={() => void finishAndLogEarly()}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-[#355B41] bg-[#E6F0E9] hover:bg-[#D5E6DA] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Check className="w-4 h-4" />
                  {isSavingSession
                    ? t.focus.saving
                    : t.focus.finishLogEarly(Math.floor(elapsedSeconds / 60))}
                </button>
              )}
            </div>
          </section>

          {/* Right Context Panel */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E6DFD3] rounded-xl p-6 space-y-5">
              <div>
                <label
                  htmlFor="focus-skill-select"
                  className="block text-xs font-medium text-[#57534E] mb-2"
                >
                  {t.focus.practicingSkill}
                </label>
                <select
                  id="focus-skill-select"
                  value={selectedSkillId}
                  onChange={(e) => setSelectedSkillId(e.target.value)}
                  disabled={status === 'running'}
                  className="w-full px-3.5 py-2.5 text-sm font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] focus:bg-white disabled:opacity-65 rounded-lg outline-none transition-colors"
                >
                  {activeSkills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({formatHoursDecimal(s.loggedMinutes, language)} /{' '}
                      {Math.round(s.targetMinutes / 60)}
                      {t.common.hoursUnit})
                    </option>
                  ))}
                </select>
                {status === 'running' && (
                  <p className="text-[11px] text-[#8A8277] mt-1.5">
                    {t.focus.pauseToSwitch}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="focus-task-note"
                  className="block text-xs font-medium text-[#57534E] mb-2"
                >
                  {t.focus.intentionLabel}
                </label>
                <textarea
                  id="focus-task-note"
                  rows={3}
                  maxLength={SCHEMA_LIMITS.SESSION_NOTE_MAX}
                  value={taskNote}
                  onChange={(e) => setTaskNote(e.target.value)}
                  placeholder={t.focus.intentionPlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] focus:bg-white rounded-lg outline-none transition-colors resize-none"
                />
                <p className="text-[11px] text-[#8A8277] mt-1">{t.focus.intentionHint}</p>
              </div>
            </div>

            {selectedSkill && (
              <div className="bg-white border border-[#E6DFD3] rounded-xl p-6 space-y-4">
                <div>
                  <p className="text-xs text-[#8A8277]">{selectedSkill.category}</p>
                  <h2 className="font-serif text-lg font-semibold text-[#1C1917] mt-0.5">
                    {selectedSkill.name}
                  </h2>
                </div>

                <div>
                  <div className="flex items-baseline justify-between text-xs font-mono tabular-nums mb-1.5">
                    <span className="text-[#1C1917] font-medium">
                      {formatHoursDecimal(selectedSkill.loggedMinutes, language)}{' '}
                      {t.focus.loggedSuffix}
                    </span>
                    <span className="text-[#8A8277]">
                      {Math.round(selectedSkill.targetMinutes / 60)}
                      {t.common.hoursUnit} {t.focus.goalSuffix}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#EFEAE1] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          (selectedSkill.loggedMinutes / selectedSkill.targetMinutes) * 100,
                        )}%`,
                        backgroundColor: SKILL_COLORS[selectedSkill.colorToken].stroke,
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#F0EAE0] text-xs">
                  <div>
                    <p className="text-[#8A8277]">{t.focus.todaySkill}</p>
                    <p className="font-mono text-sm font-semibold text-[#1C1917] tabular-nums mt-0.5">
                      {formatDurationCompact(todayStats.skillToday, language)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#8A8277]">{t.focus.totalToday}</p>
                    <p className="font-mono text-sm font-semibold text-[#1C1917] tabular-nums mt-0.5">
                      {formatDurationCompact(todayStats.allToday, language)}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
