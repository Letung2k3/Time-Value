import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getLocalDateKey } from '../lib/sound';
import {
  SCHEMA_LIMITS,
  SKILL_COLORS,
  type Skill,
  type SkillColorToken,
} from '../types/cadence';

interface SkillModalProps {
  open: boolean;
  editingSkill?: Skill | null;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    category: string;
    targetHours: number;
    colorToken: SkillColorToken;
  }) => Promise<void>;
}

const COLOR_KEYS = Object.keys(SKILL_COLORS) as SkillColorToken[];

export function SkillModal({ open, editingSkill, onClose, onSubmit }: SkillModalProps) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [targetHours, setTargetHours] = useState('200');
  const [colorToken, setColorToken] = useState<SkillColorToken>('terracotta');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingSkill) {
      setName(editingSkill.name);
      setCategory(editingSkill.category);
      setTargetHours(String(Math.max(1, Math.round(editingSkill.targetMinutes / 60))));
      setColorToken(editingSkill.colorToken);
    } else {
      setName('');
      setCategory(t.modals.templates[0].category);
      setTargetHours('200');
      setColorToken('terracotta');
    }
  }, [open, editingSkill, t]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedCategory = category.trim();
    const parsedHours = Number(targetHours);

    if (!trimmedName) {
      setError(t.modals.errName);
      return;
    }
    if (!trimmedCategory) {
      setError(t.modals.errCategory);
      return;
    }
    if (
      !Number.isFinite(parsedHours) ||
      parsedHours < SCHEMA_LIMITS.TARGET_HOURS_MIN ||
      parsedHours > SCHEMA_LIMITS.TARGET_HOURS_MAX
    ) {
      setError(t.modals.errHours);
      return;
    }

    setSubmitting(true);
    await onSubmit({
      name: trimmedName,
      category: trimmedCategory,
      targetHours: Math.round(parsedHours),
      colorToken,
    });
    setSubmitting(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="skill-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-[#E6DFD3] rounded-xl p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2
              id="skill-modal-title"
              className="font-serif text-xl font-semibold text-[#1C1917]"
            >
              {editingSkill ? t.modals.editSkillTitle : t.modals.newSkillTitle}
            </h2>
            <p className="text-xs text-[#57534E] mt-1">{t.modals.skillSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modals.cancel}
            className="p-2 text-[#8A8277] hover:text-[#1C1917] rounded-lg hover:bg-[#F3EFE7] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!editingSkill && (
          <div className="mb-5">
            <p className="text-xs text-[#8A8277] mb-2">{t.modals.quickStarters}</p>
            <div className="flex flex-wrap gap-1.5">
              {t.modals.templates.map((tpl) => (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() => {
                    setName(tpl.name);
                    setCategory(tpl.category);
                    setTargetHours(String(tpl.targetHours));
                    setColorToken(tpl.colorToken);
                    setError(null);
                  }}
                  className="px-2.5 py-1.5 text-xs text-[#57534E] hover:text-[#1C1917] bg-[#FAF8F4] hover:bg-[#F3EFE7] border border-[#E6DFD3] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  {tpl.name} ({tpl.targetHours}
                  {t.common.hoursUnit})
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="skill-name-input"
              className="block text-xs font-medium text-[#1C1917] mb-1.5"
            >
              {t.modals.skillNameLabel}
            </label>
            <input
              id="skill-name-input"
              type="text"
              maxLength={SCHEMA_LIMITS.SKILL_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.modals.skillNamePlaceholder}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] focus:bg-white rounded-lg outline-none transition-colors"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="skill-category-input"
                className="block text-xs font-medium text-[#1C1917] mb-1.5"
              >
                {t.modals.categoryLabel}
              </label>
              <input
                id="skill-category-input"
                type="text"
                maxLength={SCHEMA_LIMITS.SKILL_CATEGORY_MAX}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={t.modals.categoryPlaceholder}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] focus:bg-white rounded-lg outline-none transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="skill-hours-input"
                className="block text-xs font-medium text-[#1C1917] mb-1.5"
              >
                {t.modals.targetHoursLabel}
              </label>
              <input
                id="skill-hours-input"
                type="number"
                min={SCHEMA_LIMITS.TARGET_HOURS_MIN}
                max={SCHEMA_LIMITS.TARGET_HOURS_MAX}
                step={1}
                value={targetHours}
                onChange={(e) => setTargetHours(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] focus:bg-white rounded-lg outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#1C1917] mb-2">
              {t.modals.ringInkLabel}
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {COLOR_KEYS.map((key) => {
                const info = SKILL_COLORS[key];
                const active = colorToken === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setColorToken(key)}
                    className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-xs transition-colors ${
                      active
                        ? 'border-[#1C1917] bg-[#FAF8F4] font-semibold text-[#1C1917]'
                        : 'border-[#E6DFD3] bg-white text-[#57534E] hover:border-[#D6CCBC]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: info.stroke }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{t.modals.colors[key]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#9E3E26] bg-[#F6E6E0] px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F0EAE0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE7] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {t.modals.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {submitting
                ? t.modals.saving
                : editingSkill
                  ? t.modals.saveChanges
                  : t.modals.createSkill}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ManualSessionModalProps {
  open: boolean;
  skills: Skill[];
  defaultSkillId?: string;
  onClose: () => void;
  onSubmit: (data: {
    skillId: string;
    durationMinutes: number;
    dateKey: string;
    note: string;
  }) => Promise<boolean>;
}

export function ManualSessionModal({
  open,
  skills,
  defaultSkillId,
  onClose,
  onSubmit,
}: ManualSessionModalProps) {
  const { t } = useLanguage();
  const activeSkills = skills.filter((s) => !s.archived);
  const [skillId, setSkillId] = useState('');
  const [minutes, setMinutes] = useState('45');
  const [dateKey, setDateKey] = useState(getLocalDateKey());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDateKey(getLocalDateKey());
    setMinutes('45');
    setNote('');
    if (defaultSkillId && activeSkills.some((s) => s.id === defaultSkillId)) {
      setSkillId(defaultSkillId);
    } else if (activeSkills[0]) {
      setSkillId(activeSkills[0].id);
    }
  }, [open, defaultSkillId, activeSkills.length]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillId) {
      setError(t.modals.errSkill);
      return;
    }
    const parsedMinutes = Math.round(Number(minutes));
    if (
      !Number.isFinite(parsedMinutes) ||
      parsedMinutes < SCHEMA_LIMITS.SESSION_MINUTES_MIN ||
      parsedMinutes > SCHEMA_LIMITS.SESSION_MINUTES_MAX
    ) {
      setError(t.modals.errDuration);
      return;
    }
    if (!SCHEMA_LIMITS.DATE_KEY_PATTERN.test(dateKey)) {
      setError(t.modals.errDate);
      return;
    }

    setSubmitting(true);
    const ok = await onSubmit({
      skillId,
      durationMinutes: parsedMinutes,
      dateKey,
      note: note.trim(),
    });
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-session-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-[#E6DFD3] rounded-xl p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2
              id="manual-session-title"
              className="font-serif text-xl font-semibold text-[#1C1917]"
            >
              {t.modals.logModalTitle}
            </h2>
            <p className="text-xs text-[#57534E] mt-1">{t.modals.logModalSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modals.cancel}
            className="p-2 text-[#8A8277] hover:text-[#1C1917] rounded-lg hover:bg-[#F3EFE7] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="manual-skill-select"
              className="block text-xs font-medium text-[#1C1917] mb-1.5"
            >
              {t.modals.skillSelectLabel}
            </label>
            <select
              id="manual-skill-select"
              value={skillId}
              onChange={(e) => setSkillId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] focus:bg-white rounded-lg outline-none transition-colors"
            >
              {activeSkills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="manual-duration-input"
                className="block text-xs font-medium text-[#1C1917] mb-1.5"
              >
                {t.modals.minutesLabel}
              </label>
              <input
                id="manual-duration-input"
                type="number"
                min={1}
                max={720}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] focus:bg-white rounded-lg outline-none transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="manual-date-input"
                className="block text-xs font-medium text-[#1C1917] mb-1.5"
              >
                {t.modals.dateLabel}
              </label>
              <input
                id="manual-date-input"
                type="date"
                max={getLocalDateKey()}
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] focus:bg-white rounded-lg outline-none transition-colors"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[15, 30, 45, 60, 90, 120].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setMinutes(String(preset))}
                className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md border transition-colors ${
                  Number(minutes) === preset
                    ? 'border-[#C2593E] bg-[#F6E6E0] text-[#9E3E26] font-medium'
                    : 'border-[#E6DFD3] bg-[#FAF8F4] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {preset}
                {t.common.minsUnit}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="manual-note-input"
              className="block text-xs font-medium text-[#1C1917] mb-1.5"
            >
              {t.modals.noteLabel}
            </label>
            <textarea
              id="manual-note-input"
              rows={2}
              maxLength={SCHEMA_LIMITS.SESSION_NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.modals.notePlaceholder}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#E6DFD3] focus:border-[#C2593E] focus:bg-white rounded-lg outline-none transition-colors resize-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#9E3E26] bg-[#F6E6E0] px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F0EAE0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE7] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {t.modals.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting || activeSkills.length === 0}
              className="px-5 py-2 text-sm font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? t.modals.loggingBtn : t.modals.logBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const { t } = useLanguage();
  const [working, setWorking] = useState(false);

  if (!open) return null;

  const handleConfirm = async () => {
    setWorking(true);
    await onConfirm();
    setWorking(false);
    onCancel();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md bg-white border border-[#E6DFD3] rounded-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id="confirm-delete-title"
          className="font-serif text-lg font-semibold text-[#1C1917] mb-2"
        >
          {title}
        </h2>
        <p className="text-sm text-[#57534E] leading-relaxed mb-6">{description}</p>
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE7] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {t.modals.cancel}
          </button>
          <button
            type="button"
            disabled={working}
            onClick={handleConfirm}
            className="px-4 py-2 text-sm font-medium text-white bg-[#B93829] hover:bg-[#992D20] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {working ? t.modals.removing : confirmLabel ?? t.skills.deleteConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}
