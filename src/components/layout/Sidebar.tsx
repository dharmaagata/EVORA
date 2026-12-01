import React, { useState } from 'react';
import { useEvent } from '../../context/EventContext';
import { formatOfficialEventDate } from '../../utils/dateUtils';
import { ROLE_DISPLAY_LABELS } from '../../utils/permissions';
import { UserAvatar } from '../common/UserAvatar';
import { EvoraLogo } from '../common/EvoraLogo';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { DatePicker, Input } from '../common/FormControls';
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  Layers,
  LayoutDashboard,
  Link2,
  Megaphone,
  MessageSquareText,
  Plus,
  Radio,
  Settings,
  UserCheck,
  UserCircle2,
  Users,
  Wallet,
  X,
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  onNavigateTab: (tabId: string) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | null;
  badgeTone?: 'danger' | 'mint' | 'primary' | 'neutral';
  visible: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onNavigateTab,
  isMobileOpen,
  onCloseMobile,
}) => {
  const {
    eventInfo,
    currentUser,
    rooms,
    activeRoomId,
    switchRoom,
    createRoom,
    tasks,
    impactAlerts,
    incidents,
    joinRequests,
    announcements,
    isDayMode,
    canPerform,
  } = useEvent();

  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomVenue, setNewRoomVenue] = useState('');
  const [newRoomDate, setNewRoomDate] = useState('2026-11-20');
  const [newRoomCity, setNewRoomCity] = useState('Jakarta');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);

  if (!eventInfo || !currentUser) return null;

  const blockedCount = tasks.filter((t) => t.status === 'Blocked').length;
  const newImpactCount = impactAlerts.filter((a) => a.status === 'Baru').length;
  const openUrgentCount = incidents.filter((i) => i.status !== 'RESOLVED').length;
  const pendingJoinCount = canPerform('manage_membership')
    ? joinRequests.filter((r) => r.status === 'Menunggu Persetujuan').length
    : 0;

  const visibleAnnouncements = announcements.filter((a) => {
    if (a.isArchived) return false;
    if (a.targetAudience === 'all') return true;
    if (a.targetAudience === 'leaders') {
      return (
        currentUser.role === 'event_leader' ||
        currentUser.role === 'admin' ||
        currentUser.role === 'division_coordinator'
      );
    }
    if (a.targetAudience === 'division') {
      return (
        a.targetDivisionId === currentUser.divisionId ||
        currentUser.role === 'event_leader' ||
        currentUser.role === 'admin'
      );
    }
    return true;
  });

  const unreadAnnouncements = visibleAnnouncements.filter(
    (a) => !a.readByIds.includes(currentUser.id)
  ).length;

  const canViewShifts = canPerform('view_shifts') && eventInfo.modules.shifts;
  const canViewBudget = canPerform('view_budget') && eventInfo.modules.budget;
  const canManageMembership = canPerform('manage_membership');
  const canManageEvent = canPerform('manage_event');

  const navGroups: NavGroup[] = [
    {
      title: 'Utama',
      items: [
        {
          id: 'overview',
          label: 'Dashboard',
          icon: LayoutDashboard,
          visible: true,
        },
        {
          id: 'daymode',
          label: 'Event Day Mode',
          icon: Radio,
          badge: isDayMode ? 'LIVE' : null,
          badgeTone: isDayMode ? 'mint' : 'neutral',
          visible: true,
        },
      ],
    },
    {
      title: 'Pekerjaan',
      items: [
        {
          id: 'tasks',
          label: 'Tugas',
          icon: CheckSquare,
          badge: blockedCount > 0 ? String(blockedCount) : null,
          badgeTone: blockedCount > 0 ? 'danger' : 'neutral',
          visible: true,
        },
        {
          id: 'rundown',
          label: 'Rundown',
          icon: CalendarDays,
          badge: newImpactCount > 0 ? String(newImpactCount) : null,
          badgeTone: newImpactCount > 0 ? 'danger' : 'neutral',
          visible: true,
        },
        {
          id: 'shifts',
          label: 'Shift',
          icon: CalendarClock,
          visible: canViewShifts,
        },
        {
          id: 'budget',
          label: 'Anggaran',
          icon: Wallet,
          visible: canViewBudget,
        },
      ],
    },
    {
      title: 'Komunikasi',
      items: [
        {
          id: 'comm-updates',
          label: 'Update Operasional',
          icon: MessageSquareText,
          visible: true,
        },
        {
          id: 'comm-announcements',
          label: 'Pengumuman',
          icon: Megaphone,
          badge: unreadAnnouncements > 0 ? String(unreadAnnouncements) : null,
          badgeTone: 'primary',
          visible: true,
        },
        {
          id: 'comm-urgent',
          label: 'Laporan Mendesak',
          icon: AlertTriangle,
          badge: openUrgentCount > 0 ? String(openUrgentCount) : null,
          badgeTone: 'danger',
          visible: true,
        },
      ],
    },
    {
      title: 'Tim',
      items: [
        {
          id: 'team-members',
          label: 'Anggota dan Peran',
          icon: Users,
          visible: true,
        },
        {
          id: 'team-divisions',
          label: 'Divisi',
          icon: Layers,
          visible: true,
        },
        {
          id: 'team-requests',
          label: 'Permintaan Bergabung',
          icon: UserCheck,
          badge: pendingJoinCount > 0 ? String(pendingJoinCount) : null,
          badgeTone: 'primary',
          visible: canManageMembership,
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
          visible: canManageEvent,
        },
        {
          id: 'settings-roomlink',
          label: 'Room Link',
          icon: Link2,
          visible: canManageMembership,
        },
        {
          id: 'settings-account',
          label: 'Akun',
          icon: UserCircle2,
          visible: true,
        },
      ],
    },
  ];

  const handleSelectTab = (tabId: string) => {
    onNavigateTab(tabId);
    onCloseMobile();
  };

  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || !newRoomVenue.trim()) {
      setCreateError('Nama event dan lokasi wajib diisi.');
      return;
    }
    setCreateError(null);
    setIsCreatingRoom(true);
    const res = await createRoom({
      name: newRoomName.trim(),
      venue: newRoomVenue.trim(),
      eventDate: newRoomDate || null,
      startTime: '08:00',
      endTime: '17:00',
      city: newRoomCity.trim() || 'Jakarta',
    });
    setIsCreatingRoom(false);
    if (res.ok) {
      setIsCreateRoomOpen(false);
      setNewRoomName('');
      setNewRoomVenue('');
    } else {
      setCreateError(res.error || 'Gagal membuat Event Room.');
    }
  };

  return (
    <>
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-[#111827]/50 backdrop-blur-xs z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-[#111827] text-slate-200 flex flex-col justify-between transition-transform duration-200 ease-in-out lg:translate-x-0 shadow-[4px_0_24px_rgba(17,24,39,0.16)] ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top: Logo EVORA */}
        <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between shrink-0">
          <EvoraLogo variant="dark" size="sm" />
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[10px] text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Tutup Menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Middle: Grouped Navigation (A5) */}
        <nav
          className="px-3 py-4 space-y-5 overflow-y-auto flex-1"
          aria-label="Navigasi Utama"
        >
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((i) => i.visible);
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title} className="space-y-1">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    const badgeClasses = isActive
                      ? 'bg-white/20 text-white'
                      : item.badgeTone === 'danger'
                      ? 'bg-[#DC2626] text-white'
                      : item.badgeTone === 'mint'
                      ? 'bg-[#21C7A8]/20 text-[#21C7A8]'
                      : item.badgeTone === 'primary'
                      ? 'bg-[#6D5DFB]/25 text-white'
                      : 'bg-white/10 text-slate-300';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTab(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`w-full min-h-[44px] lg:min-h-[40px] flex items-center justify-between px-3 py-2 rounded-[12px] text-[13px] evora-transition cursor-pointer ${
                          isActive
                            ? 'bg-[#6D5DFB] text-white font-semibold shadow-[0_4px_14px_rgba(109,93,251,0.35)]'
                            : 'text-slate-300 hover:bg-white/[0.07] hover:text-white font-medium'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive
                                ? 'text-white'
                                : item.badgeTone === 'mint'
                                ? 'text-[#21C7A8]'
                                : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </div>

                        {item.badge && (
                          <span
                            className={`text-[11px] font-semibold tabular-nums shrink-0 ml-2 px-2 py-0.5 rounded-full ${badgeClasses}`}
                          >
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
        </nav>

        {/* Bottom: Pemilih Event Room + Profil Pengguna (A5) */}
        <div className="p-3 border-t border-white/10 bg-[#1F2937]/50 space-y-2.5 shrink-0">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-slate-400 text-[10px]">
                Event Room
              </span>
              <button
                type="button"
                onClick={() => setIsCreateRoomOpen(true)}
                className="text-[#21C7A8] hover:text-white font-semibold inline-flex items-center gap-0.5 cursor-pointer py-0.5 px-1 rounded"
              >
                <Plus className="w-3.5 h-3.5" />
                Baru
              </button>
            </div>

            {rooms.length > 1 ? (
              <select
                value={activeRoomId || eventInfo.id}
                onChange={(e) => switchRoom(e.target.value)}
                aria-label="Pilih Event Room"
                className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[12px] border border-white/15 bg-[#111827] text-[12px] font-semibold text-white focus:outline-none focus:border-[#6D5DFB] cursor-pointer"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-[12px] font-semibold text-white leading-snug truncate">
                {eventInfo.name}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-400 truncate">
                {formatOfficialEventDate(eventInfo.eventDate, false)}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                  isDayMode
                    ? 'bg-[#21C7A8]/20 text-[#21C7A8]'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                {isDayMode ? 'Hari-H Aktif' : eventInfo.status}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSelectTab('settings-account')}
            title={`${currentUser.name} — ${ROLE_DISPLAY_LABELS[currentUser.role]}`}
            className="w-full min-h-[44px] flex items-center gap-2.5 p-2 rounded-[12px] bg-white/[0.04] hover:bg-white/[0.09] evora-transition text-left cursor-pointer border border-white/10"
          >
            <UserAvatar name={currentUser.name} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-semibold text-white truncate">{currentUser.name}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {ROLE_DISPLAY_LABELS[currentUser.role]}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </aside>

      {/* Create Isolated Event Room Modal */}
      <Modal
        open={isCreateRoomOpen}
        onClose={() => setIsCreateRoomOpen(false)}
        title="Buat Event Room Baru"
        description="Room baru terisolasi dengan Anda sebagai Event Leader awal."
        size="sm"
      >
        <form onSubmit={handleCreateRoomSubmit} className="space-y-4">
          <Input
            label="Nama Event"
            required
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
            placeholder="Contoh: Pekan Ilmiah Mahasiswa 2026"
          />
          <Input
            label="Lokasi / Venue"
            required
            value={newRoomVenue}
            onChange={(e) => setNewRoomVenue(e.target.value)}
            placeholder="Contoh: Auditorium Fakultas Teknik"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <DatePicker
              label="Tanggal Resmi"
              value={newRoomDate}
              onChange={(e) => setNewRoomDate(e.target.value)}
            />
            <Input
              label="Kota"
              value={newRoomCity}
              onChange={(e) => setNewRoomCity(e.target.value)}
            />
          </div>
          {createError && (
            <p className="text-[12px] font-medium text-[#DC2626]">{createError}</p>
          )}
          <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
            <Button
              variant="ghost"
              size="md"
              onClick={() => setIsCreateRoomOpen(false)}
              disabled={isCreatingRoom}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="md" loading={isCreatingRoom}>
              Buat Event Room
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
