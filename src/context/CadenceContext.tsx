import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { getLocalDateKey } from '../lib/sound';
import { useLanguage } from './LanguageContext';
import {
  SCHEMA_LIMITS,
  type PracticeSession,
  type SessionMode,
  type Skill,
  type SkillColorToken,
  type ToastMessage,
  type UserProfile,
} from '../types/cadence';

interface CreateSkillInput {
  name: string;
  category: string;
  targetHours: number;
  colorToken: SkillColorToken;
}

interface RecordSessionInput {
  skillId: string;
  durationMinutes: number;
  mode: SessionMode;
  note?: string;
  dateKey?: string;
}

interface UpdatePreferencesInput {
  workMinutes?: number;
  shortBreakMinutes?: number;
  longBreakMinutes?: number;
  soundEnabled?: boolean;
  displayName?: string;
}

interface CadenceContextValue {
  user: User | null;
  isCloudSynced: boolean;
  profile: UserProfile | null;
  skills: Skill[];
  sessions: PracticeSession[];
  authLoading: boolean;
  dataLoading: boolean;
  authError: string | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (title: string, detail?: string, tone?: ToastMessage['tone']) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  createSkill: (input: CreateSkillInput) => Promise<string | null>;
  updateSkill: (skillId: string, input: CreateSkillInput) => Promise<void>;
  toggleArchiveSkill: (skillId: string, archived: boolean) => Promise<void>;
  deleteSkillAndSessions: (skillId: string) => Promise<void>;
  recordSession: (input: RecordSessionInput) => Promise<boolean>;
  deleteSession: (session: PracticeSession) => Promise<void>;
  updatePreferences: (input: UpdatePreferencesInput) => Promise<void>;
}

const CadenceContext = createContext<CadenceContextValue | null>(null);

const ALLOWED_COLORS: SkillColorToken[] = [
  'terracotta',
  'sage',
  'ochre',
  'slate',
  'plum',
  'umber',
];

const LOCAL_SKILLS_KEY = 'cadence_local_skills_v1';
const LOCAL_SESSIONS_KEY = 'cadence_local_sessions_v1';
const LOCAL_PROFILE_KEY = 'cadence_local_profile_v1';

const DEFAULT_LOCAL_PROFILE: UserProfile = {
  uid: 'local',
  displayName: 'Local Workspace',
  workMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  soundEnabled: true,
};

function clampInt(val: number, min: number, max: number): number {
  const n = Math.round(Number.isFinite(val) ? val : min);
  return Math.min(max, Math.max(min, n));
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function CadenceProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudSkills, setCloudSkills] = useState<Skill[]>([]);
  const [cloudSessions, setCloudSessions] = useState<PracticeSession[]>([]);

  const [localProfile, setLocalProfile] = useState<UserProfile>(() =>
    readLocalJson<UserProfile>(LOCAL_PROFILE_KEY, DEFAULT_LOCAL_PROFILE),
  );
  const [localSkills, setLocalSkills] = useState<Skill[]>(() =>
    readLocalJson<Skill[]>(LOCAL_SKILLS_KEY, []),
  );
  const [localSessions, setLocalSessions] = useState<PracticeSession[]>(() =>
    readLocalJson<PracticeSession[]>(LOCAL_SESSIONS_KEY, []),
  );

  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isCloudSynced = Boolean(user);
  const profile = isCloudSynced ? cloudProfile : localProfile;
  const skills = isCloudSynced ? cloudSkills : localSkills;
  const sessions = isCloudSynced ? cloudSessions : localSessions;

  useEffect(() => {
    writeLocalJson(LOCAL_PROFILE_KEY, localProfile);
  }, [localProfile]);

  useEffect(() => {
    writeLocalJson(LOCAL_SKILLS_KEY, localSkills);
  }, [localSkills]);

  useEffect(() => {
    writeLocalJson(LOCAL_SESSIONS_KEY, localSessions);
  }, [localSessions]);

  const pushToast = useCallback(
    (title: string, detail?: string, tone: ToastMessage['tone'] = 'default') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, detail, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
      if (!firebaseUser) {
        setCloudProfile(null);
        setCloudSkills([]);
        setCloudSessions([]);
        setDataLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to Firestore when signed in
  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    setDataLoading(true);
    const uid = user.uid;
    const userDocRef = doc(db, 'users', uid);

    let skillsLoaded = false;
    let sessionsLoaded = false;
    const markReady = () => {
      if (skillsLoaded && sessionsLoaded && !cancelled) {
        setDataLoading(false);
      }
    };

    const ensureProfile = async () => {
      try {
        const snap = await getDoc(userDocRef);
        if (!snap.exists() && !cancelled) {
          const cleanName =
            (user.displayName || 'Practitioner')
              .trim()
              .slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX) || 'Practitioner';
          await setDoc(userDocRef, {
            uid,
            displayName: cleanName,
            workMinutes: clampInt(localProfile.workMinutes, 1, 180),
            shortBreakMinutes: clampInt(localProfile.shortBreakMinutes, 1, 60),
            longBreakMinutes: clampInt(localProfile.longBreakMinutes, 1, 90),
            soundEnabled: Boolean(localProfile.soundEnabled),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
        } catch (err) {
          if (!cancelled) setFatalError(err as Error);
        }
      }
    };

    void ensureProfile();

    const unsubProfile = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          setCloudProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `users/${uid}`);
        } catch (err) {
          if (!cancelled) setFatalError(err as Error);
        }
      },
    );

    const skillsQuery = query(collection(db, 'skills'), where('ownerId', '==', uid));
    const unsubSkills = onSnapshot(
      skillsQuery,
      (snapshot) => {
        const list: Skill[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Skill, 'id'>),
        }));
        list.sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() ?? Date.now();
          const bTime = b.createdAt?.toMillis?.() ?? Date.now();
          return bTime - aTime;
        });
        setCloudSkills(list);
        skillsLoaded = true;
        markReady();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'skills');
        } catch (err) {
          if (!cancelled) setFatalError(err as Error);
        }
      },
    );

    const sessionsQuery = query(collection(db, 'sessions'), where('ownerId', '==', uid));
    const unsubSessions = onSnapshot(
      sessionsQuery,
      (snapshot) => {
        const list: PracticeSession[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PracticeSession, 'id'>),
        }));
        list.sort((a, b) => {
          if (a.dateKey !== b.dateKey) return b.dateKey.localeCompare(a.dateKey);
          const aTime = a.createdAt?.toMillis?.() ?? Date.now();
          const bTime = b.createdAt?.toMillis?.() ?? Date.now();
          return bTime - aTime;
        });
        setCloudSessions(list);
        sessionsLoaded = true;
        markReady();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'sessions');
        } catch (err) {
          if (!cancelled) setFatalError(err as Error);
        }
      },
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubSkills();
      unsubSessions();
    };
  }, [user]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const signedInUser = result.user;

      // Migrate locally created guest skills & sessions to Firestore if any exist
      const pendingLocalSkills = readLocalJson<Skill[]>(LOCAL_SKILLS_KEY, []);
      const pendingLocalSessions = readLocalJson<PracticeSession[]>(LOCAL_SESSIONS_KEY, []);
      if (signedInUser && pendingLocalSkills.length > 0) {
        const idMap = new Map<string, string>();
        for (const s of pendingLocalSkills) {
          const newSkillRef = doc(collection(db, 'skills'));
          idMap.set(s.id, newSkillRef.id);
          await setDoc(newSkillRef, {
            ownerId: signedInUser.uid,
            name: s.name.trim().slice(0, SCHEMA_LIMITS.SKILL_NAME_MAX),
            category: s.category.trim().slice(0, SCHEMA_LIMITS.SKILL_CATEGORY_MAX) || 'Practice',
            targetMinutes: clampInt(
              s.targetMinutes,
              SCHEMA_LIMITS.TARGET_MINUTES_MIN,
              SCHEMA_LIMITS.TARGET_MINUTES_MAX,
            ),
            loggedMinutes: 0,
            colorToken: ALLOWED_COLORS.includes(s.colorToken) ? s.colorToken : 'terracotta',
            archived: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const sess of pendingLocalSessions) {
          const mappedSkillId = idMap.get(sess.skillId);
          if (!mappedSkillId) continue;
          const cleanMins = clampInt(
            sess.durationMinutes,
            SCHEMA_LIMITS.SESSION_MINUTES_MIN,
            SCHEMA_LIMITS.SESSION_MINUTES_MAX,
          );
          const batch = writeBatch(db);
          batch.set(doc(collection(db, 'sessions')), {
            ownerId: signedInUser.uid,
            skillId: mappedSkillId,
            durationMinutes: cleanMins,
            mode: sess.mode,
            note: (sess.note || '').slice(0, SCHEMA_LIMITS.SESSION_NOTE_MAX),
            dateKey: SCHEMA_LIMITS.DATE_KEY_PATTERN.test(sess.dateKey)
              ? sess.dateKey
              : getLocalDateKey(),
            createdAt: serverTimestamp(),
          });
          batch.update(doc(db, 'skills', mappedSkillId), {
            loggedMinutes: increment(cleanMins),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        }
        setLocalSkills([]);
        setLocalSessions([]);
      }
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthError(t.auth.authFailed);
      pushToast(t.auth.signIn, t.auth.authFailed, 'error');
    }
  }, [t, pushToast]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      pushToast(t.common.toastSignedOut, t.common.toastSignedOutDetail);
    } catch {
      pushToast(t.common.toastSignOutError, t.common.toastTryAgain, 'error');
    }
  }, [pushToast, t]);

  const createSkill = useCallback(
    async (input: CreateSkillInput): Promise<string | null> => {
      const cleanName = input.name.trim().slice(0, SCHEMA_LIMITS.SKILL_NAME_MAX);
      const cleanCategory =
        input.category.trim().slice(0, SCHEMA_LIMITS.SKILL_CATEGORY_MAX) || 'Practice';
      if (!cleanName) return null;

      const targetMinutes = clampInt(
        input.targetHours * 60,
        SCHEMA_LIMITS.TARGET_MINUTES_MIN,
        SCHEMA_LIMITS.TARGET_MINUTES_MAX,
      );
      const colorToken: SkillColorToken = ALLOWED_COLORS.includes(input.colorToken)
        ? input.colorToken
        : 'terracotta';

      if (!user) {
        const newSkill: Skill = {
          id: makeLocalId('skill'),
          ownerId: 'local',
          name: cleanName,
          category: cleanCategory,
          targetMinutes,
          loggedMinutes: 0,
          colorToken,
          archived: false,
        };
        setLocalSkills((prev) => [newSkill, ...prev]);
        pushToast(
          t.common.toastSkillCreated,
          `${cleanName} · ${t.overview.targetUnit(Math.round(targetMinutes / 60))}`,
          'success',
        );
        return newSkill.id;
      }

      const skillRef = doc(collection(db, 'skills'));
      try {
        await setDoc(skillRef, {
          ownerId: user.uid,
          name: cleanName,
          category: cleanCategory,
          targetMinutes,
          loggedMinutes: 0,
          colorToken,
          archived: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast(
          t.common.toastSkillCreated,
          `${cleanName} · ${t.overview.targetUnit(Math.round(targetMinutes / 60))}`,
          'success',
        );
        return skillRef.id;
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.CREATE, `skills/${skillRef.id}`);
        } catch (err) {
          setFatalError(err as Error);
        }
        return null;
      }
    },
    [user, pushToast, t],
  );

  const updateSkill = useCallback(
    async (skillId: string, input: CreateSkillInput) => {
      const cleanName = input.name.trim().slice(0, SCHEMA_LIMITS.SKILL_NAME_MAX);
      const cleanCategory =
        input.category.trim().slice(0, SCHEMA_LIMITS.SKILL_CATEGORY_MAX) || 'Practice';
      if (!cleanName) return;

      const targetMinutes = clampInt(
        input.targetHours * 60,
        SCHEMA_LIMITS.TARGET_MINUTES_MIN,
        SCHEMA_LIMITS.TARGET_MINUTES_MAX,
      );
      const colorToken: SkillColorToken = ALLOWED_COLORS.includes(input.colorToken)
        ? input.colorToken
        : 'terracotta';

      if (!user) {
        setLocalSkills((prev) =>
          prev.map((s) =>
            s.id === skillId
              ? { ...s, name: cleanName, category: cleanCategory, targetMinutes, colorToken }
              : s,
          ),
        );
        pushToast(t.common.toastSkillUpdated, t.common.toastSkillSaved(cleanName), 'success');
        return;
      }

      try {
        await updateDoc(doc(db, 'skills', skillId), {
          name: cleanName,
          category: cleanCategory,
          targetMinutes,
          colorToken,
          updatedAt: serverTimestamp(),
        });
        pushToast(t.common.toastSkillUpdated, t.common.toastSkillSaved(cleanName), 'success');
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `skills/${skillId}`);
        } catch (err) {
          setFatalError(err as Error);
        }
      }
    },
    [user, pushToast, t],
  );

  const toggleArchiveSkill = useCallback(
    async (skillId: string, archived: boolean) => {
      if (!user) {
        setLocalSkills((prev) =>
          prev.map((s) => (s.id === skillId ? { ...s, archived } : s)),
        );
        pushToast(archived ? t.common.toastSkillArchived : t.common.toastSkillRestored);
        return;
      }

      try {
        await updateDoc(doc(db, 'skills', skillId), {
          archived,
          updatedAt: serverTimestamp(),
        });
        pushToast(archived ? t.common.toastSkillArchived : t.common.toastSkillRestored);
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `skills/${skillId}`);
        } catch (err) {
          setFatalError(err as Error);
        }
      }
    },
    [user, pushToast, t],
  );

  const deleteSkillAndSessions = useCallback(
    async (skillId: string) => {
      const targetSkill = skills.find((s) => s.id === skillId);

      if (!user) {
        setLocalSkills((prev) => prev.filter((s) => s.id !== skillId));
        setLocalSessions((prev) => prev.filter((s) => s.skillId !== skillId));
        pushToast(
          t.common.toastSkillDeleted,
          targetSkill ? t.common.toastSkillDeletedDetail(targetSkill.name) : undefined,
        );
        return;
      }

      const relatedSessions = sessions.filter((s) => s.skillId === skillId);
      try {
        const CHUNK = 400;
        for (let i = 0; i < relatedSessions.length; i += CHUNK) {
          const batch = writeBatch(db);
          const slice = relatedSessions.slice(i, i + CHUNK);
          for (const sess of slice) {
            batch.delete(doc(db, 'sessions', sess.id));
          }
          if (i + CHUNK >= relatedSessions.length) {
            batch.delete(doc(db, 'skills', skillId));
          }
          await batch.commit();
        }
        if (relatedSessions.length === 0) {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'skills', skillId));
          await batch.commit();
        }
        pushToast(
          t.common.toastSkillDeleted,
          targetSkill ? t.common.toastSkillDeletedDetail(targetSkill.name) : undefined,
        );
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.DELETE, `skills/${skillId}`);
        } catch (err) {
          setFatalError(err as Error);
        }
      }
    },
    [user, sessions, skills, pushToast, t],
  );

  const recordSession = useCallback(
    async (input: RecordSessionInput): Promise<boolean> => {
      const parentSkill = skills.find((s) => s.id === input.skillId);
      if (!parentSkill) {
        pushToast(t.common.toastSelectSkillFirst, t.common.toastSelectSkillDetail, 'error');
        return false;
      }

      const cleanMinutes = clampInt(
        input.durationMinutes,
        SCHEMA_LIMITS.SESSION_MINUTES_MIN,
        SCHEMA_LIMITS.SESSION_MINUTES_MAX,
      );
      const cleanNote = (input.note ?? '').trim().slice(0, SCHEMA_LIMITS.SESSION_NOTE_MAX);
      const rawDate = input.dateKey?.trim() || getLocalDateKey();
      const cleanDateKey = SCHEMA_LIMITS.DATE_KEY_PATTERN.test(rawDate)
        ? rawDate
        : getLocalDateKey();

      if (!user) {
        const newSess: PracticeSession = {
          id: makeLocalId('sess'),
          ownerId: 'local',
          skillId: input.skillId,
          durationMinutes: cleanMinutes,
          mode: input.mode,
          note: cleanNote,
          dateKey: cleanDateKey,
        };
        setLocalSessions((prev) =>
          [newSess, ...prev].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
        );
        setLocalSkills((prev) =>
          prev.map((s) =>
            s.id === input.skillId
              ? { ...s, loggedMinutes: s.loggedMinutes + cleanMinutes }
              : s,
          ),
        );
        pushToast(
          t.common.toastLoggedMinutes(cleanMinutes),
          t.common.toastAddedTo(parentSkill.name),
          'success',
        );
        return true;
      }

      const sessionRef = doc(collection(db, 'sessions'));
      const skillRef = doc(db, 'skills', input.skillId);

      try {
        const batch = writeBatch(db);
        batch.set(sessionRef, {
          ownerId: user.uid,
          skillId: input.skillId,
          durationMinutes: cleanMinutes,
          mode: input.mode,
          note: cleanNote,
          dateKey: cleanDateKey,
          createdAt: serverTimestamp(),
        });
        batch.update(skillRef, {
          loggedMinutes: increment(cleanMinutes),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        pushToast(
          t.common.toastLoggedMinutes(cleanMinutes),
          t.common.toastAddedTo(parentSkill.name),
          'success',
        );
        return true;
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.CREATE, `sessions/${sessionRef.id}`);
        } catch (err) {
          setFatalError(err as Error);
        }
        return false;
      }
    },
    [user, skills, pushToast, t],
  );

  const deleteSession = useCallback(
    async (session: PracticeSession) => {
      const parentSkill = skills.find((s) => s.id === session.skillId);

      if (!user) {
        setLocalSessions((prev) => prev.filter((s) => s.id !== session.id));
        if (parentSkill) {
          setLocalSkills((prev) =>
            prev.map((s) =>
              s.id === session.skillId
                ? { ...s, loggedMinutes: Math.max(0, s.loggedMinutes - session.durationMinutes) }
                : s,
            ),
          );
        }
        pushToast(
          t.common.toastSessionRemoved,
          t.common.toastSubtracted(session.durationMinutes),
        );
        return;
      }

      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'sessions', session.id));
        if (parentSkill) {
          const nextMinutes = Math.max(0, parentSkill.loggedMinutes - session.durationMinutes);
          batch.update(doc(db, 'skills', session.skillId), {
            loggedMinutes: nextMinutes,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        pushToast(
          t.common.toastSessionRemoved,
          t.common.toastSubtracted(session.durationMinutes),
        );
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.DELETE, `sessions/${session.id}`);
        } catch (err) {
          setFatalError(err as Error);
        }
      }
    },
    [user, skills, pushToast, t],
  );

  const updatePreferences = useCallback(
    async (input: UpdatePreferencesInput) => {
      if (!user) {
        setLocalProfile((prev) => ({
          ...prev,
          workMinutes:
            input.workMinutes !== undefined
              ? clampInt(input.workMinutes, SCHEMA_LIMITS.WORK_MINUTES_MIN, SCHEMA_LIMITS.WORK_MINUTES_MAX)
              : prev.workMinutes,
          shortBreakMinutes:
            input.shortBreakMinutes !== undefined
              ? clampInt(input.shortBreakMinutes, SCHEMA_LIMITS.SHORT_BREAK_MIN, SCHEMA_LIMITS.SHORT_BREAK_MAX)
              : prev.shortBreakMinutes,
          longBreakMinutes:
            input.longBreakMinutes !== undefined
              ? clampInt(input.longBreakMinutes, SCHEMA_LIMITS.LONG_BREAK_MIN, SCHEMA_LIMITS.LONG_BREAK_MAX)
              : prev.longBreakMinutes,
          soundEnabled:
            input.soundEnabled !== undefined ? Boolean(input.soundEnabled) : prev.soundEnabled,
          displayName:
            input.displayName !== undefined && input.displayName.trim()
              ? input.displayName.trim().slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX)
              : prev.displayName,
        }));
        return;
      }

      const payload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (input.workMinutes !== undefined) {
        payload.workMinutes = clampInt(
          input.workMinutes,
          SCHEMA_LIMITS.WORK_MINUTES_MIN,
          SCHEMA_LIMITS.WORK_MINUTES_MAX,
        );
      }
      if (input.shortBreakMinutes !== undefined) {
        payload.shortBreakMinutes = clampInt(
          input.shortBreakMinutes,
          SCHEMA_LIMITS.SHORT_BREAK_MIN,
          SCHEMA_LIMITS.SHORT_BREAK_MAX,
        );
      }
      if (input.longBreakMinutes !== undefined) {
        payload.longBreakMinutes = clampInt(
          input.longBreakMinutes,
          SCHEMA_LIMITS.LONG_BREAK_MIN,
          SCHEMA_LIMITS.LONG_BREAK_MAX,
        );
      }
      if (input.soundEnabled !== undefined) {
        payload.soundEnabled = Boolean(input.soundEnabled);
      }
      if (input.displayName !== undefined) {
        const clean = input.displayName.trim().slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
        if (clean) payload.displayName = clean;
      }

      try {
        await updateDoc(doc(db, 'users', user.uid), payload);
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
        } catch (err) {
          setFatalError(err as Error);
        }
      }
    },
    [user],
  );

  const value = useMemo<CadenceContextValue>(
    () => ({
      user,
      isCloudSynced,
      profile,
      skills,
      sessions,
      authLoading,
      dataLoading,
      authError,
      toasts,
      dismissToast,
      pushToast,
      signInWithGoogle,
      signOutUser,
      createSkill,
      updateSkill,
      toggleArchiveSkill,
      deleteSkillAndSessions,
      recordSession,
      deleteSession,
      updatePreferences,
    }),
    [
      user,
      isCloudSynced,
      profile,
      skills,
      sessions,
      authLoading,
      dataLoading,
      authError,
      toasts,
      dismissToast,
      pushToast,
      signInWithGoogle,
      signOutUser,
      createSkill,
      updateSkill,
      toggleArchiveSkill,
      deleteSkillAndSessions,
      recordSession,
      deleteSession,
      updatePreferences,
    ],
  );

  return <CadenceContext.Provider value={value}>{children}</CadenceContext.Provider>;
}

export function useCadence(): CadenceContextValue {
  const ctx = useContext(CadenceContext);
  if (!ctx) {
    throw new Error('useCadence must be used inside CadenceProvider');
  }
  return ctx;
}
