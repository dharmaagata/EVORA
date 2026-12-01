import React, { useEffect, useState } from 'react';
import { EventProvider, useEvent } from './context/EventContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { AuthView } from './components/auth/AuthView';
import { DashboardView } from './components/dashboard/DashboardView';
import { TasksView } from './components/tasks/TasksView';
import { RundownView } from './components/rundown/RundownView';
import { BudgetView } from './components/budget/BudgetView';
import { ShiftsView } from './components/shifts/ShiftsView';
import { DivisionsView } from './components/divisions/DivisionsView';
import { AnnouncementsView } from './components/announcements/AnnouncementsView';
import { DayModeView } from './components/daymode/DayModeView';
import { SettingsView } from './components/settings/SettingsView';
import { WorkspaceLoadingSkeleton } from './components/common/EmptyState';
import { RestrictedAccess } from './components/common/RestrictedAccess';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

function normalizeTabId(tab: string): string {
  switch (tab) {
    case 'dashboard':
      return 'overview';
    case 'divisions':
      return 'team-divisions';
    case 'announcements':
      return 'comm-updates';
    case 'settings':
      return 'settings-account';
    default:
      return tab || 'overview';
  }
}

const EvoraMain: React.FC = () => {
  const {
    authAccount,
    eventInfo,
    currentUser,
    limitedAccess,
    isLoadingRoom,
    activeTab,
    setActiveTab,
    canPerform,
    toasts,
    dismissToast,
  } = useEvent();

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [wizardHold, setWizardHold] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('invite');
    if (token) {
      setInviteToken(token);
    }
    const urlTab = params.get('tab');
    if (urlTab) {
      setActiveTab(normalizeTabId(urlTab));
    }
  }, [setActiveTab]);

  const handleNavigateTab = (tabId: string) => {
    const normalized = normalizeTabId(tabId);
    setActiveTab(normalized);
  };

  const openInviteToken = (token: string) => {
    setInviteToken(token);
    setWizardHold(false);
    const url = new URL(window.location.href);
    url.searchParams.set('invite', token);
    window.history.replaceState({}, '', url.toString());
  };

  const clearInviteToken = () => {
    setInviteToken(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', url.toString());
  };

  // Show Auth / Wizard / Invite / Accepted-Unassigned / Create-First-Room Gate when applicable
  if (!authAccount || limitedAccess || inviteToken || !eventInfo || !currentUser || wizardHold) {
    if (authAccount && !limitedAccess && !inviteToken && !wizardHold && isLoadingRoom) {
      return <WorkspaceLoadingSkeleton />;
    }
    return (
      <>
        <AuthView
          inviteToken={inviteToken}
          onClearInviteToken={clearInviteToken}
          onOpenInviteToken={openInviteToken}
          wizardHold={wizardHold}
          onSetWizardHold={setWizardHold}
        />
        <ToastStack toasts={toasts} dismissToast={dismissToast} />
      </>
    );
  }

  const normalizedTab = normalizeTabId(activeTab);

  const renderActiveView = () => {
    switch (normalizedTab) {
      case 'overview':
        return <DashboardView onNavigateTab={handleNavigateTab} />;
      case 'tasks':
        return <TasksView onNavigateTab={handleNavigateTab} />;
      case 'rundown':
        return <RundownView onNavigateTab={handleNavigateTab} />;
      case 'shifts':
        if (!canPerform('view_shifts') || !eventInfo.modules.shifts) {
          return (
            <RestrictedAccess
              featureName="Jadwal Shift"
              grantedBy="Event Leader atau Admin"
              onBackToDashboard={() => handleNavigateTab('overview')}
            />
          );
        }
        return <ShiftsView onNavigateTab={handleNavigateTab} />;
      case 'budget':
        if (!canPerform('view_budget') || !eventInfo.modules.budget) {
          return (
            <RestrictedAccess
              featureName="Anggaran"
              grantedBy="Event Leader"
              onBackToDashboard={() => handleNavigateTab('overview')}
            />
          );
        }
        return <BudgetView onNavigateTab={handleNavigateTab} />;
      case 'team-members':
      case 'team-divisions':
      case 'team-requests':
        if (normalizedTab === 'team-requests' && !canPerform('manage_membership')) {
          return (
            <RestrictedAccess
              featureName="Permintaan Bergabung"
              grantedBy="Event Leader"
              onBackToDashboard={() => handleNavigateTab('overview')}
            />
          );
        }
        return <DivisionsView onNavigateTab={handleNavigateTab} />;
      case 'comm-updates':
      case 'comm-announcements':
      case 'comm-urgent':
        return <AnnouncementsView onNavigateTab={handleNavigateTab} />;
      case 'daymode':
        return <DayModeView onNavigateTab={handleNavigateTab} />;
      case 'settings-room':
        if (!canPerform('manage_event')) {
          return (
            <RestrictedAccess
              featureName="Pengaturan Event Room"
              grantedBy="Event Leader"
              onBackToDashboard={() => handleNavigateTab('overview')}
            />
          );
        }
        return <SettingsView onNavigateTab={handleNavigateTab} />;
      case 'settings-roomlink':
        if (!canPerform('manage_membership')) {
          return (
            <RestrictedAccess
              featureName="Room Link"
              grantedBy="Event Leader"
              onBackToDashboard={() => handleNavigateTab('overview')}
            />
          );
        }
        return <SettingsView onNavigateTab={handleNavigateTab} />;
      case 'settings-account':
        return <SettingsView onNavigateTab={handleNavigateTab} />;
      default:
        return <DashboardView onNavigateTab={handleNavigateTab} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-[#374151] font-sans antialiased flex">
      <Sidebar
        activeTab={normalizedTab}
        onNavigateTab={handleNavigateTab}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 pb-20 lg:pb-0">
        <Header
          activeTab={normalizedTab}
          onNavigateTab={handleNavigateTab}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1200px] w-full mx-auto">
          {renderActiveView()}
        </main>
      </div>

      <MobileBottomNav activeTab={normalizedTab} onNavigateTab={handleNavigateTab} />
      <ToastStack toasts={toasts} dismissToast={dismissToast} />
    </div>
  );
};

const ToastStack: React.FC<{
  toasts: { id: string; title: string; description?: string; type: 'info' | 'success' | 'warning' | 'error' }[];
  dismissToast: (id: string) => void;
}> = ({ toasts, dismissToast }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto rounded-[16px] border px-4 py-3.5 evora-popover flex items-start gap-3 text-[13px] bg-white ${
            t.type === 'error'
              ? 'border-[#DC2626]/30 text-[#111827]'
              : t.type === 'warning'
              ? 'border-[#B45309]/30 text-[#111827]'
              : t.type === 'success'
              ? 'border-[#21C7A8]/40 text-[#111827]'
              : 'border-[#6D5DFB]/25 text-[#111827]'
          }`}
        >
          {t.type === 'error' ? (
            <div className="w-7 h-7 rounded-full bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
          ) : t.type === 'warning' ? (
            <div className="w-7 h-7 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
          ) : t.type === 'success' ? (
            <div className="w-7 h-7 rounded-full bg-[#E6F8F4] text-[#0B7F6B] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          ) : (
            <div className="w-7 h-7 rounded-full bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center shrink-0">
              <Info className="w-4 h-4" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="font-semibold leading-snug text-[#111827]">{t.title}</p>
            {t.description && (
              <p className="text-[12px] text-[#6B7280] mt-0.5 leading-relaxed">{t.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="text-[#6B7280] hover:text-[#111827] cursor-pointer shrink-0 p-1"
            aria-label="Tutup notifikasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

export default function App() {
  return (
    <EventProvider>
      <EvoraMain />
    </EventProvider>
  );
}
