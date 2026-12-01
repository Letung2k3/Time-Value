import React, { useState } from 'react';
import {
  BookOpen,
  Clock,
  Cloud,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  X,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { useLanguage } from '../context/LanguageContext';
import { useTimer } from '../context/TimerContext';
import { formatClock } from '../lib/sound';
import type { ViewRoute } from '../types/cadence';
import { PWAInstallButton } from './PWAInstallButton';

interface WorkspaceLayoutProps {
  activeView: ViewRoute;
  onNavigate: (view: ViewRoute) => void;
  onOpenNewSkill: () => void;
  onOpenManualLog: () => void;
  children: React.ReactNode;
}

export function WorkspaceLayout({
  activeView,
  onNavigate,
  onOpenNewSkill,
  onOpenManualLog,
  children,
}: WorkspaceLayoutProps) {
  const {
    user,
    isCloudSynced,
    profile,
    skills,
    toasts,
    dismissToast,
    signInWithGoogle,
    signOutUser,
  } = useCadence();
  const { language, setLanguage, t } = useLanguage();
  const { status, remainingSeconds, selectedSkillId, mode, phase } = useTimer();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const navItems: Array<{
    id: ViewRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: t.nav.overview, icon: LayoutDashboard },
    { id: 'focus', label: t.nav.focus, icon: Clock },
    { id: 'skills', label: t.nav.skills, icon: Layers },
    { id: 'log', label: t.nav.log, icon: BookOpen },
    { id: 'coach', label: t.nav.coach, icon: MessageSquare },
  ];

  const viewBreadcrumbs: Record<ViewRoute, string> = {
    overview: t.nav.overview,
    focus: t.nav.focus,
    skills: t.nav.skillsBreadcrumb,
    log: t.nav.log,
    coach: t.nav.coach,
  };

  const activeSkill = skills.find((s) => s.id === selectedSkillId);
  const displayName = profile?.displayName || user?.displayName || 'Practitioner';
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const primaryAction =
    activeView === 'log' || activeView === 'focus'
      ? { label: t.nav.logSession, onClick: onOpenManualLog }
      : { label: t.nav.newSkill, onClick: onOpenNewSkill };

  const handleSignInClick = async () => {
    setSigningIn(true);
    await signInWithGoogle();
    setSigningIn(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F3EFE7] border-r border-[#E6DFD3]">
      {/* Brand mark */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-[#E6DFD3]">
        <button
          type="button"
          onClick={() => {
            onNavigate('overview');
            setMobileMenuOpen(false);
          }}
          className="font-serif text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
        >
          {t.brand}
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label={t.nav.closeNav}
          className="lg:hidden p-1.5 text-[#57534E] hover:text-[#1C1917] rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary workspace navigation">
        {navItems.map(({ id, label, icon: Icon }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onNavigate(id);
                setMobileMenuOpen(false);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-white text-[#1C1917] border border-[#E6DFD3]'
                  : 'text-[#57534E] hover:text-[#1C1917] hover:bg-[#EAE4D9]/70 border border-transparent'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#C2593E]' : 'text-[#8A8277]'
                }`}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active background timer readout when away from Focus Studio */}
      {(status === 'running' || status === 'paused') && activeView !== 'focus' && (
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => {
              onNavigate('focus');
              setMobileMenuOpen(false);
            }}
            className="w-full text-left bg-white border border-[#E6DFD3] hover:border-[#C2593E] rounded-lg p-3.5 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-medium text-[#C2593E]">
                {status === 'running'
                  ? mode === 'pomodoro' && phase !== 'work'
                    ? t.nav.breakActive
                    : t.nav.focusActive
                  : t.nav.timerPaused}
              </span>
              <span className="font-mono text-sm font-semibold text-[#1C1917] tabular-nums">
                {formatClock(remainingSeconds)}
              </span>
            </div>
            <p className="text-xs text-[#57534E] truncate">
              {activeSkill?.name ?? t.nav.selectSkill}
            </p>
          </button>
        </div>
      )}

      {/* Install PWA button (renders when browser offers install or on iOS) */}
      <div className="px-4 pb-3 empty:hidden">
        <PWAInstallButton />
      </div>

      {/* Language Switcher */}
      <div className="px-4 py-3 border-t border-[#E6DFD3] flex items-center justify-between gap-2">
        <span className="text-xs text-[#8A8277]">{t.nav.language}</span>
        <div
          className="inline-flex items-center p-0.5 bg-[#EAE4D9] rounded-md"
          role="group"
          aria-label={t.nav.language}
        >
          <button
            type="button"
            onClick={() => setLanguage('vi')}
            className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              language === 'vi'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Tiếng Việt
          </button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              language === 'en'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            EN
          </button>
        </div>
      </div>

      {/* Account / Cloud Sync footer */}
      <div className="p-4 border-t border-[#E6DFD3]">
        {isCloudSynced && user ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-[#D6CCBC] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#E6DFD3] text-[#1C1917] text-xs font-semibold flex items-center justify-center shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1C1917] truncate">{displayName}</p>
                <p className="text-[11px] text-[#4B7A5A] truncate">{t.nav.syncedAccount}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={signOutUser}
              title={t.nav.signOut}
              aria-label={t.nav.signOut}
              className="p-2 text-[#8A8277] hover:text-[#1C1917] hover:bg-[#EAE4D9] rounded-lg transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => void handleSignInClick()}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#1C1917] bg-white hover:bg-[#FAF8F4] border border-[#D6CCBC] hover:border-[#C2593E] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Cloud className="w-3.5 h-3.5 text-[#C2593E] shrink-0" />
              <span>
                {signingIn
                  ? t.auth.signingIn
                  : language === 'vi'
                    ? 'Đăng nhập Google'
                    : 'Sign in with Google'}
              </span>
            </button>
            <p className="text-[11px] text-[#8A8277] leading-snug text-center">
              {language === 'vi'
                ? 'Đang lưu trên trình duyệt · Đăng nhập để đồng bộ đa thiết bị'
                : 'Saved in browser · Sign in to sync across devices'}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] flex">
      {/* Desktop persistent sidebar (256px) */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-[#1C1917]/40 backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-64 max-w-[82vw] h-full"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar following SaaS dashboard contract */}
        <header className="sticky top-0 z-20 h-16 bg-[#FAF8F4]/95 backdrop-blur-xs border-b border-[#E6DFD3] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t.nav.openNav}
              className="lg:hidden p-2 -ml-2 text-[#57534E] hover:text-[#1C1917] rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#8A8277] hidden sm:inline whitespace-nowrap">
                {t.nav.workspace}
              </span>
              <span className="text-[#D6CCBC] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#1C1917] truncate">
                {viewBreadcrumbs[activeView]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton variant="compact" />
            </div>
            <button
              type="button"
              onClick={primaryAction.onClick}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{primaryAction.label}</span>
            </button>
          </div>
        </header>

        {/* Main content viewport */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>

      {/* Editorial toast stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)]"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`bg-white border rounded-xl px-4 py-3 flex items-start justify-between gap-3 shadow-sm ${
                toast.tone === 'error'
                  ? 'border-[#D99B8C]'
                  : toast.tone === 'success'
                    ? 'border-[#A7C5B0]'
                    : 'border-[#E6DFD3]'
              }`}
            >
              <div className="min-w-0">
                <p
                  className={`text-sm font-semibold ${
                    toast.tone === 'error'
                      ? 'text-[#9E3E26]'
                      : toast.tone === 'success'
                        ? 'text-[#355B41]'
                        : 'text-[#1C1917]'
                  }`}
                >
                  {toast.title}
                </p>
                {toast.detail && (
                  <p className="text-xs text-[#57534E] mt-0.5">{toast.detail}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label={t.nav.dismissNotification}
                className="p-1 text-[#8A8277] hover:text-[#1C1917] rounded-md shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
