import React, { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  Layers,
  LayoutDashboard,
  Link2,
  Megaphone,
  MessageSquareText,
  MoreHorizontal,
  Radio,
  Settings,
  UserCheck,
  UserCircle2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useEvent } from '../../context/EventContext';

interface MobileBottomNavProps {
  activeTab: string;
  onNavigateTab: (tabId: string) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onNavigateTab,
}) => {
  const {
    eventInfo,
    isDayMode,
    incidents,
    joinRequests,
    canPerform,
  } = useEvent();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  if (!eventInfo) return null;

  const openUrgentCount = incidents.filter((i) => i.status !== 'RESOLVED').length;
  const pendingJoinCount = canPerform('manage_membership')
    ? joinRequests.filter((r) => r.status === 'Menunggu Persetujuan').length
    : 0;

  const primaryItems = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'tasks', label: 'Tugas', icon: CheckSquare },
    { id: 'rundown', label: 'Rundown', icon: CalendarDays },
    { id: 'daymode', label: 'Hari-H', icon: Radio, isMint: isDayMode },
  ];

  const isPrimaryTab = primaryItems.some((item) => item.id === activeTab);

  const drawerSections = [
    {
      title: 'Pekerjaan Lainnya',
      items: [
        {
          id: 'shifts',
          label: 'Shift',
          icon: CalendarClock,
          visible: canPerform('view_shifts') && eventInfo.modules.shifts,
        },
        {
          id: 'budget',
          label: 'Anggaran',
          icon: Wallet,
          visible: canPerform('view_budget') && eventInfo.modules.budget,
        },
      ],
    },
    {
      title: 'Komunikasi',
      items: [
        { id: 'comm-updates', label: 'Update Operasional', icon: MessageSquareText, visible: true },
        { id: 'comm-announcements', label: 'Pengumuman', icon: Megaphone, visible: true },
        {
          id: 'comm-urgent',
          label: 'Laporan Mendesak',
          icon: AlertTriangle,
          badge: openUrgentCount > 0 ? openUrgentCount : undefined,
          visible: true,
        },
      ],
    },
    {
      title: 'Tim',
      items: [
        { id: 'team-members', label: 'Anggota dan Peran', icon: Users, visible: true },
        { id: 'team-divisions', label: 'Divisi', icon: Layers, visible: true },
        {
          id: 'team-requests',
          label: 'Permintaan Bergabung',
          icon: UserCheck,
          badge: pendingJoinCount > 0 ? pendingJoinCount : undefined,
          visible: canPerform('manage_membership'),
        },
      ],
    },
    {
      title: 'Pengaturan',
      items: [
        {
          id: 'settings-room',
          label: 'Event Room',
          icon: Settings,
          visible: canPerform('manage_event'),
        },
        {
          id: 'settings-roomlink',
          label: 'Room Link',
          icon: Link2,
          visible: canPerform('manage_membership'),
        },
        { id: 'settings-account', label: 'Akun', icon: UserCircle2, visible: true },
      ],
    },
  ];

  const handleSelect = (tabId: string) => {
    onNavigateTab(tabId);
    setIsMoreOpen(false);
  };

  return (
    <>
      <nav
        aria-label="Navigasi Cepat Mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] px-1.5 py-1 shadow-[0_-4px_20px_rgba(17,24,39,0.06)] no-print"
      >
        <div className="grid grid-cols-5 gap-1">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-[12px] px-1 py-1 relative evora-transition cursor-pointer ${
                  isActive
                    ? 'bg-[#EFEDFF] text-[#5B4AE8] font-semibold'
                    : 'text-[#6B7280] hover:text-[#111827] font-medium'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] ${
                    item.isMint && !isActive ? 'text-[#0B7F6B]' : ''
                  }`}
                />
                <span className="text-[11px] leading-tight truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsMoreOpen(true)}
            aria-expanded={isMoreOpen}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-[12px] px-1 py-1 relative evora-transition cursor-pointer ${
              !isPrimaryTab
                ? 'bg-[#EFEDFF] text-[#5B4AE8] font-semibold'
                : 'text-[#6B7280] hover:text-[#111827] font-medium'
            }`}
          >
            <div className="relative">
              <MoreHorizontal className="w-[18px] h-[18px]" />
              {(openUrgentCount > 0 || pendingJoinCount > 0) && (
                <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-[#DC2626] ring-2 ring-white" />
              )}
            </div>
            <span className="text-[11px] leading-tight">Lainnya</span>
          </button>
        </div>
      </nav>

      {/* "Lainnya" Bottom Sheet Drawer */}
      {isMoreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-[#111827]/50 backdrop-blur-xs">
          <div className="flex-1" onClick={() => setIsMoreOpen(false)} />
          <div className="bg-white rounded-t-[20px] border-t border-[#E5E7EB] p-4 max-h-[82vh] overflow-y-auto space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <div>
                <h2 className="text-[16px] font-semibold text-[#111827]">Menu Lainnya</h2>
                <p className="text-[12px] text-[#6B7280]">
                  Akses cepat komunikasi, tim, dan pengaturan sesuai peranmu
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMoreOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#6B7280] hover:bg-[#F7F8FC] cursor-pointer"
                aria-label="Tutup Menu Lainnya"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {drawerSections.map((sec) => {
              const items = sec.items.filter((i) => i.visible);
              if (items.length === 0) return null;
              return (
                <div key={sec.title} className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] px-1">
                    {sec.title}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelect(item.id)}
                          className={`min-h-[44px] w-full flex items-center justify-between px-3.5 py-2.5 rounded-[12px] text-[14px] font-medium evora-transition cursor-pointer ${
                            isActive
                              ? 'bg-[#EFEDFF] text-[#5B4AE8] font-semibold'
                              : 'bg-[#F7F8FC] text-[#111827] hover:bg-[#EFEDFF]/60'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.label}</span>
                          </div>
                          {item.badge !== undefined && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#DC2626] text-white tabular-nums">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};
