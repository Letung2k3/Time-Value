import type { Timestamp } from 'firebase/firestore';

export type SkillColorToken =
  | 'terracotta'
  | 'sage'
  | 'ochre'
  | 'slate'
  | 'plum'
  | 'umber';

export type SessionMode = 'pomodoro' | 'countdown' | 'manual';

export type TimerMode = 'pomodoro' | 'countdown';

export type PomodoroPhase = 'work' | 'shortBreak' | 'longBreak';

export type ViewRoute = 'overview' | 'focus' | 'skills' | 'log' | 'coach';

export interface UserProfile {
  uid: string;
  displayName: string;
  workMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  soundEnabled: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Skill {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  targetMinutes: number;
  loggedMinutes: number;
  colorToken: SkillColorToken;
  archived: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PracticeSession {
  id: string;
  ownerId: string;
  skillId: string;
  durationMinutes: number;
  mode: SessionMode;
  note: string;
  dateKey: string;
  createdAt?: Timestamp;
}

export interface ToastMessage {
  id: string;
  title: string;
  detail?: string;
  tone: 'default' | 'success' | 'error';
}

// Validation constants synced verbatim with firebase-blueprint.json & firestore.rules
export const SCHEMA_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  SKILL_NAME_MAX: 60,
  SKILL_CATEGORY_MAX: 40,
  TARGET_MINUTES_MIN: 60,
  TARGET_MINUTES_MAX: 600000,
  TARGET_HOURS_MIN: 1,
  TARGET_HOURS_MAX: 10000,
  SESSION_MINUTES_MIN: 1,
  SESSION_MINUTES_MAX: 720,
  SESSION_NOTE_MAX: 240,
  WORK_MINUTES_MIN: 1,
  WORK_MINUTES_MAX: 180,
  SHORT_BREAK_MIN: 1,
  SHORT_BREAK_MAX: 60,
  LONG_BREAK_MIN: 1,
  LONG_BREAK_MAX: 90,
  DATE_KEY_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
} as const;

export const SKILL_COLORS: Record<
  SkillColorToken,
  { label: string; stroke: string; softBg: string; text: string }
> = {
  terracotta: {
    label: 'Terracotta',
    stroke: '#C2593E',
    softBg: '#F6E6E0',
    text: '#9E3E26',
  },
  sage: {
    label: 'Sage',
    stroke: '#4B7A5A',
    softBg: '#E6F0E9',
    text: '#355B41',
  },
  ochre: {
    label: 'Ochre',
    stroke: '#B87B28',
    softBg: '#F7EFE0',
    text: '#8C5B18',
  },
  slate: {
    label: 'Slate',
    stroke: '#4B6378',
    softBg: '#E7EDF2',
    text: '#364A5B',
  },
  plum: {
    label: 'Plum',
    stroke: '#7D4E66',
    softBg: '#F2E8ED',
    text: '#5E384B',
  },
  umber: {
    label: 'Umber',
    stroke: '#7D5C43',
    softBg: '#F2EAE3',
    text: '#5D4330',
  },
};

export const SKILL_TEMPLATES: Array<{
  name: string;
  category: string;
  targetHours: number;
  colorToken: SkillColorToken;
}> = [
  {
    name: 'Communication Skills',
    category: 'Leadership',
    targetHours: 200,
    colorToken: 'terracotta',
  },
  {
    name: 'Deep Writing',
    category: 'Craft',
    targetHours: 100,
    colorToken: 'umber',
  },
  {
    name: 'Conversational Spanish',
    category: 'Language',
    targetHours: 150,
    colorToken: 'sage',
  },
  {
    name: 'System Design',
    category: 'Engineering',
    targetHours: 120,
    colorToken: 'slate',
  },
];
