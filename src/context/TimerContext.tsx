import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { formatClock, getLocalDateKey, playCompletionChime } from '../lib/sound';
import type { PomodoroPhase, TimerMode } from '../types/cadence';
import { useCadence } from './CadenceContext';
import { useLanguage } from './LanguageContext';

type TimerStatus = 'idle' | 'running' | 'paused';

interface PersistedTimerState {
  mode: TimerMode;
  phase: PomodoroPhase;
  status: TimerStatus;
  selectedSkillId: string;
  customMinutes: number;
  targetSeconds: number;
  remainingSeconds: number;
  endTimeMs: number | null;
  completedCycles: number;
  taskNote: string;
}

interface TimerContextValue {
  mode: TimerMode;
  phase: PomodoroPhase;
  status: TimerStatus;
  selectedSkillId: string;
  customMinutes: number;
  targetSeconds: number;
  remainingSeconds: number;
  elapsedSeconds: number;
  completedCycles: number;
  taskNote: string;
  isSavingSession: boolean;
  setSelectedSkillId: (skillId: string) => void;
  setTaskNote: (note: string) => void;
  switchMode: (nextMode: TimerMode) => void;
  selectPomodoroPhase: (nextPhase: PomodoroPhase) => void;
  setCustomCountdownMinutes: (minutes: number) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  finishAndLogEarly: () => Promise<void>;
  startFocusForSkill: (skillId: string) => void;
}

const STORAGE_KEY = 'cadence_active_timer_v1';

const TimerContext = createContext<TimerContextValue | null>(null);

function loadPersistedState(): Partial<PersistedTimerState> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<PersistedTimerState>;
  } catch {
    return null;
  }
}

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const { profile, skills, recordSession, pushToast } = useCadence();
  const { t } = useLanguage();

  const workMinutes = profile?.workMinutes ?? 25;
  const shortBreakMinutes = profile?.shortBreakMinutes ?? 5;
  const longBreakMinutes = profile?.longBreakMinutes ?? 15;
  const soundEnabled = profile?.soundEnabled ?? true;

  const initial = useMemo(() => loadPersistedState(), []);

  const [mode, setMode] = useState<TimerMode>(initial?.mode ?? 'pomodoro');
  const [phase, setPhase] = useState<PomodoroPhase>(initial?.phase ?? 'work');
  const [status, setStatus] = useState<TimerStatus>(() => {
    if (initial?.status === 'running' && initial.endTimeMs) {
      return initial.endTimeMs > Date.now() ? 'running' : 'idle';
    }
    return initial?.status === 'paused' ? 'paused' : 'idle';
  });
  const [selectedSkillId, setSelectedSkillId] = useState<string>(
    initial?.selectedSkillId ?? '',
  );
  const [customMinutes, setCustomMinutes] = useState<number>(
    initial?.customMinutes ?? 45,
  );
  const [targetSeconds, setTargetSeconds] = useState<number>(
    initial?.targetSeconds ?? 25 * 60,
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (initial?.status === 'running' && initial.endTimeMs) {
      const diff = Math.ceil((initial.endTimeMs - Date.now()) / 1000);
      return diff > 0 ? diff : initial.targetSeconds ?? 25 * 60;
    }
    return initial?.remainingSeconds ?? 25 * 60;
  });
  const [endTimeMs, setEndTimeMs] = useState<number | null>(() => {
    if (initial?.status === 'running' && initial.endTimeMs && initial.endTimeMs > Date.now()) {
      return initial.endTimeMs;
    }
    return null;
  });
  const [completedCycles, setCompletedCycles] = useState<number>(
    initial?.completedCycles ?? 0,
  );
  const [taskNote, setTaskNote] = useState<string>(initial?.taskNote ?? '');
  const [isSavingSession, setIsSavingSession] = useState(false);

  const completingRef = useRef(false);

  const activeSkills = useMemo(() => skills.filter((s) => !s.archived), [skills]);

  // Auto-select first active skill if current selection is missing or deleted
  useEffect(() => {
    if (activeSkills.length === 0) {
      if (selectedSkillId) setSelectedSkillId('');
      return;
    }
    const exists = activeSkills.some((s) => s.id === selectedSkillId);
    if (!exists) {
      setSelectedSkillId(activeSkills[0].id);
    }
  }, [activeSkills, selectedSkillId]);

  const getPhaseDurationSeconds = useCallback(
    (m: TimerMode, p: PomodoroPhase, customMins: number) => {
      if (m === 'countdown') return customMins * 60;
      if (p === 'work') return workMinutes * 60;
      if (p === 'shortBreak') return shortBreakMinutes * 60;
      return longBreakMinutes * 60;
    },
    [workMinutes, shortBreakMinutes, longBreakMinutes],
  );

  // Sync idle timer length when Pomodoro preferences change
  useEffect(() => {
    if (status === 'idle') {
      const nextSecs = getPhaseDurationSeconds(mode, phase, customMinutes);
      setTargetSeconds(nextSecs);
      setRemainingSeconds(nextSecs);
    }
  }, [status, mode, phase, customMinutes, getPhaseDurationSeconds]);

  // Persist timer state to localStorage for refresh resilience
  useEffect(() => {
    try {
      const snapshot: PersistedTimerState = {
        mode,
        phase,
        status,
        selectedSkillId,
        customMinutes,
        targetSeconds,
        remainingSeconds,
        endTimeMs,
        completedCycles,
        taskNote,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    mode,
    phase,
    status,
    selectedSkillId,
    customMinutes,
    targetSeconds,
    remainingSeconds,
    endTimeMs,
    completedCycles,
    taskNote,
  ]);

  const handleTimerComplete = useCallback(async () => {
    if (completingRef.current) return;
    completingRef.current = true;

    setStatus('idle');
    setEndTimeMs(null);

    if (soundEnabled) {
      playCompletionChime();
    }

    const isFocusBlock = mode === 'countdown' || phase === 'work';

    if (isFocusBlock && selectedSkillId) {
      const durationMinutes = Math.max(1, Math.round(targetSeconds / 60));
      setIsSavingSession(true);
      await recordSession({
        skillId: selectedSkillId,
        durationMinutes,
        mode: mode === 'pomodoro' ? 'pomodoro' : 'countdown',
        note: taskNote,
        dateKey: getLocalDateKey(),
      });
      setIsSavingSession(false);
      setTaskNote('');
    } else if (!isFocusBlock) {
      pushToast(t.common.toastBreakComplete, t.common.toastBreakCompleteDetail);
    }

    if (mode === 'pomodoro') {
      if (phase === 'work') {
        const nextCycles = completedCycles + 1;
        setCompletedCycles(nextCycles);
        const nextPhase: PomodoroPhase = nextCycles % 4 === 0 ? 'longBreak' : 'shortBreak';
        const nextDuration = getPhaseDurationSeconds('pomodoro', nextPhase, customMinutes);
        setPhase(nextPhase);
        setTargetSeconds(nextDuration);
        setRemainingSeconds(nextDuration);
      } else {
        const nextDuration = getPhaseDurationSeconds('pomodoro', 'work', customMinutes);
        setPhase('work');
        setTargetSeconds(nextDuration);
        setRemainingSeconds(nextDuration);
      }
    } else {
      const nextDuration = customMinutes * 60;
      setTargetSeconds(nextDuration);
      setRemainingSeconds(nextDuration);
    }

    completingRef.current = false;
  }, [
    soundEnabled,
    mode,
    phase,
    selectedSkillId,
    targetSeconds,
    recordSession,
    taskNote,
    pushToast,
    completedCycles,
    getPhaseDurationSeconds,
    customMinutes,
  ]);

  // Drift-resistant wall-clock interval
  useEffect(() => {
    if (status !== 'running' || !endTimeMs) return;

    const tick = () => {
      const secsLeft = Math.ceil((endTimeMs - Date.now()) / 1000);
      if (secsLeft <= 0) {
        setRemainingSeconds(0);
        void handleTimerComplete();
      } else {
        setRemainingSeconds(secsLeft);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [status, endTimeMs, handleTimerComplete]);

  // Synchronize browser tab title while running
  useEffect(() => {
    if (status === 'running') {
      const activeSkill = skills.find((s) => s.id === selectedSkillId);
      const label =
        mode === 'pomodoro' && phase !== 'work'
          ? phase === 'longBreak'
            ? t.focus.longBreakTitle
            : t.focus.shortBreakTitle
          : activeSkill?.name ?? t.focus.focusBlockTitle;
      document.title = `${formatClock(remainingSeconds)} · ${label} — Cadence`;
    } else {
      document.title = `${t.brand} — ${t.tagline}`;
    }
  }, [status, remainingSeconds, skills, selectedSkillId, mode, phase, t]);

  const switchMode = useCallback(
    (nextMode: TimerMode) => {
      setStatus('idle');
      setEndTimeMs(null);
      setMode(nextMode);
      const nextPhase: PomodoroPhase = 'work';
      setPhase(nextPhase);
      const nextDuration = getPhaseDurationSeconds(nextMode, nextPhase, customMinutes);
      setTargetSeconds(nextDuration);
      setRemainingSeconds(nextDuration);
    },
    [getPhaseDurationSeconds, customMinutes],
  );

  const selectPomodoroPhase = useCallback(
    (nextPhase: PomodoroPhase) => {
      setStatus('idle');
      setEndTimeMs(null);
      setMode('pomodoro');
      setPhase(nextPhase);
      const nextDuration = getPhaseDurationSeconds('pomodoro', nextPhase, customMinutes);
      setTargetSeconds(nextDuration);
      setRemainingSeconds(nextDuration);
    },
    [getPhaseDurationSeconds, customMinutes],
  );

  const setCustomCountdownMinutes = useCallback((minutes: number) => {
    const clean = Math.min(180, Math.max(1, Math.round(minutes)));
    setStatus('idle');
    setEndTimeMs(null);
    setMode('countdown');
    setCustomMinutes(clean);
    setTargetSeconds(clean * 60);
    setRemainingSeconds(clean * 60);
  }, []);

  const startTimer = useCallback(() => {
    const isFocusBlock = mode === 'countdown' || phase === 'work';
    if (isFocusBlock && !selectedSkillId) {
      pushToast(t.common.toastCreateSkillFirst, t.common.toastCreateSkillDetail, 'error');
      return;
    }
    const secs = remainingSeconds > 0 ? remainingSeconds : targetSeconds;
    setRemainingSeconds(secs);
    setEndTimeMs(Date.now() + secs * 1000);
    setStatus('running');
  }, [mode, phase, selectedSkillId, remainingSeconds, targetSeconds, pushToast, t]);

  const pauseTimer = useCallback(() => {
    if (status !== 'running') return;
    const secsLeft = endTimeMs ? Math.max(1, Math.ceil((endTimeMs - Date.now()) / 1000)) : remainingSeconds;
    setRemainingSeconds(secsLeft);
    setEndTimeMs(null);
    setStatus('paused');
  }, [status, endTimeMs, remainingSeconds]);

  const resetTimer = useCallback(() => {
    setStatus('idle');
    setEndTimeMs(null);
    const nextDuration = getPhaseDurationSeconds(mode, phase, customMinutes);
    setTargetSeconds(nextDuration);
    setRemainingSeconds(nextDuration);
  }, [getPhaseDurationSeconds, mode, phase, customMinutes]);

  const elapsedSeconds = Math.max(0, targetSeconds - remainingSeconds);

  const finishAndLogEarly = useCallback(async () => {
    const isFocusBlock = mode === 'countdown' || phase === 'work';
    const loggedMinutes = Math.floor(elapsedSeconds / 60);
    if (!isFocusBlock || !selectedSkillId || loggedMinutes < 1) {
      pushToast(t.common.toastKeepPracticing, t.common.toastMinOneMinute);
      return;
    }

    setStatus('idle');
    setEndTimeMs(null);
    setIsSavingSession(true);
    const saved = await recordSession({
      skillId: selectedSkillId,
      durationMinutes: loggedMinutes,
      mode: mode === 'pomodoro' ? 'pomodoro' : 'countdown',
      note: taskNote,
      dateKey: getLocalDateKey(),
    });
    setIsSavingSession(false);

    if (saved) {
      setTaskNote('');
      const nextDuration = getPhaseDurationSeconds(mode, phase, customMinutes);
      setTargetSeconds(nextDuration);
      setRemainingSeconds(nextDuration);
    }
  }, [
    mode,
    phase,
    elapsedSeconds,
    selectedSkillId,
    pushToast,
    recordSession,
    taskNote,
    getPhaseDurationSeconds,
    customMinutes,
  ]);

  const startFocusForSkill = useCallback(
    (skillId: string) => {
      setSelectedSkillId(skillId);
      if (status === 'idle') {
        if (mode === 'pomodoro' && phase !== 'work') {
          setPhase('work');
          const dur = getPhaseDurationSeconds('pomodoro', 'work', customMinutes);
          setTargetSeconds(dur);
          setRemainingSeconds(dur);
        }
      }
    },
    [status, mode, phase, getPhaseDurationSeconds, customMinutes],
  );

  const value = useMemo<TimerContextValue>(
    () => ({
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
      startFocusForSkill,
    }),
    [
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
      switchMode,
      selectPomodoroPhase,
      setCustomCountdownMinutes,
      startTimer,
      pauseTimer,
      resetTimer,
      finishAndLogEarly,
      startFocusForSkill,
    ],
  );

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}

export function useTimer(): TimerContextValue {
  const ctx = useContext(TimerContext);
  if (!ctx) {
    throw new Error('useTimer must be used inside TimerProvider');
  }
  return ctx;
}
