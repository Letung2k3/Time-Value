/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CoachChatView } from './components/CoachChatView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FocusStudioView } from './components/FocusStudioView';
import { ManualSessionModal, SkillModal } from './components/Modals';
import { OverviewView } from './components/OverviewView';
import { OfflineBanner } from './components/PWAInstallButton';
import { PracticeLogView } from './components/PracticeLogView';
import { SkillsView } from './components/SkillsView';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { CadenceProvider, useCadence } from './context/CadenceContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { TimerProvider } from './context/TimerContext';
import type { Skill, ViewRoute } from './types/cadence';

function CadenceWorkspace() {
  const { authLoading, skills, createSkill, updateSkill, recordSession } = useCadence();
  const { t } = useLanguage();
  const [activeView, setActiveView] = useState<ViewRoute>('overview');

  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualDefaultSkillId, setManualDefaultSkillId] = useState<string | undefined>(undefined);
  const [logDateFilter, setLogDateFilter] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-serif text-2xl font-semibold text-[#1C1917] mb-2">{t.brand}</p>
          <p className="text-xs text-[#8A8277]">{t.auth.preparing}</p>
        </div>
      </div>
    );
  }

  const handleOpenNewSkill = () => {
    setEditingSkill(null);
    setSkillModalOpen(true);
  };

  const handleEditSkill = (skill: Skill) => {
    setEditingSkill(skill);
    setSkillModalOpen(true);
  };

  const handleOpenManualLog = (skillId?: string) => {
    setManualDefaultSkillId(skillId);
    setManualModalOpen(true);
  };

  const handleInspectDate = (dateKey: string) => {
    setLogDateFilter(dateKey);
    setActiveView('log');
  };

  return (
    <>
      <WorkspaceLayout
        activeView={activeView}
        onNavigate={setActiveView}
        onOpenNewSkill={handleOpenNewSkill}
        onOpenManualLog={() => handleOpenManualLog()}
      >
        {activeView === 'overview' && (
          <OverviewView
            onNavigate={setActiveView}
            onOpenNewSkill={handleOpenNewSkill}
            onOpenManualLog={handleOpenManualLog}
            onInspectDate={handleInspectDate}
          />
        )}

        {activeView === 'focus' && (
          <FocusStudioView onOpenNewSkill={handleOpenNewSkill} />
        )}

        {activeView === 'skills' && (
          <SkillsView
            onNavigate={setActiveView}
            onOpenNewSkill={handleOpenNewSkill}
            onEditSkill={handleEditSkill}
            onOpenManualLog={handleOpenManualLog}
          />
        )}

        {activeView === 'log' && (
          <PracticeLogView
            selectedDateFilter={logDateFilter}
            onClearDateFilter={() => setLogDateFilter(null)}
            onOpenManualLog={() => handleOpenManualLog()}
          />
        )}

        {activeView === 'coach' && <CoachChatView />}
      </WorkspaceLayout>

      <OfflineBanner />

      <SkillModal
        open={skillModalOpen}
        editingSkill={editingSkill}
        onClose={() => {
          setSkillModalOpen(false);
          setEditingSkill(null);
        }}
        onSubmit={async (data) => {
          if (editingSkill) {
            await updateSkill(editingSkill.id, data);
          } else {
            await createSkill(data);
          }
        }}
      />

      <ManualSessionModal
        open={manualModalOpen}
        skills={skills}
        defaultSkillId={manualDefaultSkillId}
        onClose={() => setManualModalOpen(false)}
        onSubmit={async ({ skillId, durationMinutes, dateKey, note }) =>
          recordSession({
            skillId,
            durationMinutes,
            mode: 'manual',
            dateKey,
            note,
          })
        }
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <CadenceProvider>
          <TimerProvider>
            <CadenceWorkspace />
          </TimerProvider>
        </CadenceProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
