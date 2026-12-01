import React, { useState } from 'react';
import { useEvent } from '../../context/EventContext';
import { NotificationDropdown } from './NotificationDropdown';
import { formatOfficialEventDate, getTimezoneShortLabel } from '../../utils/dateUtils';
import { ROLE_DISPLAY_LABELS } from '../../utils/permissions';
import { UserAvatar } from '../common/UserAvatar';
import { Bell, Calendar, Check, ChevronDown, LogOut, Menu } from 'lucide-react';

interface HeaderProps {
  activeTab: string;
  onNavigateTab: (tabId: string) => void;
  onToggleMobileSidebar: () => void;
}

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  overview: {
    title: 'Dashboard',
    subtitle: 'Ringkasan progres acara dan hal yang perlu kamu tangani hari ini.',
  },
  daymode: {
    title: 'Event Day Mode',
    subtitle: 'Layar komando cepat untuk koordinasi selama acara berlangsung.',
  },
  tasks: {
    title: 'Tugas',
    subtitle: 'Kelola tugas, penanggung jawab, dan progres setiap divisi.',
  },
  rundown: {
    title: 'Rundown',
    subtitle: 'Susunan acara berurutan dengan penanda sesi aktif dan berikutnya.',
  },
  shifts: {
    title: 'Shift',
    subtitle: 'Jadwal tugas piket dan serah terima antar kru.',
  },
  budget: {
    title: 'Anggaran',
    subtitle: 'Pantau pemasukan, pengeluaran, dan saldo acara.',
  },
  'comm-updates': {
    title: 'Update Operasional',
    subtitle: 'Catatan perubahan terbaru di lapangan dan koordinasi divisi.',
  },
  'comm-announcements': {
    title: 'Pengumuman',
    subtitle: 'Informasi resmi yang wajib diketahui seluruh panitia.',
  },
  'comm-urgent': {
    title: 'Laporan Mendesak',
    subtitle: 'Pelaporan kendala lapangan yang memerlukan tindakan segera.',
  },
  'team-members': {
    title: 'Anggota dan Peran',
    subtitle: 'Daftar panitia, peran akses, dan status keanggotaan.',
  },
  'team-divisions': {
    title: 'Divisi',
    subtitle: 'Struktur divisi kerja beserta koordinator penanggung jawab.',
  },
  'team-requests': {
    title: 'Permintaan Bergabung',
    subtitle: 'Tinjau pendaftar yang masuk melalui Room Link.',
  },
  'settings-room': {
    title: 'Pengaturan Event Room',
    subtitle: 'Informasi acara, tanggal resmi, venue, dan aktivitas sistem.',
  },
  'settings-roomlink': {
    title: 'Room Link',
    subtitle: 'Kelola tautan undangan panitia dan kode QR Event Room.',
  },
  'settings-account': {
    title: 'Akun & Hak Akses',
    subtitle: 'Profil kamu, ringkasan peran, dan matriks izin EVORA.',
  },
};

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onNavigateTab,
  onToggleMobileSidebar,
}) => {
  const {
    eventInfo,
    currentUser,
    users,
    demoAccounts,
    notifications,
    switchUser,
    signOut,
  } = useEvent();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  if (!eventInfo || !currentUser) return null;

  const unreadNotificationsCount = notifications.filter((n) => !n.isRead).length;
  const pageMeta = PAGE_META[activeTab] || {
    title: 'EVORA',
    subtitle: 'Workspace koordinasi kepanitiaan acara.',
  };

  const quickRolePersonas = [
    { userId: 'usr-1', label: 'Event Leader' },
    { userId: 'usr-2', label: 'Admin' },
    { userId: 'usr-3', label: 'Division Coord.' },
    { userId: 'usr-15', label: 'Treasurer' },
    { userId: 'usr-9', label: 'Member' },
    { userId: 'usr-16', label: 'Accepted-Unassigned' },
  ];

  const demoRoomUsers = users.filter(
    (u) => u.isDemoAccount || demoAccounts.some((d) => d.id === u.id)
  );

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5E7EB] px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#111827] hover:bg-[#F7F8FC] evora-transition cursor-pointer shrink-0"
          aria-label="Buka Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="text-[20px] sm:text-[28px] font-semibold text-[#111827] leading-[28px] sm:leading-[36px] truncate">
            {pageMeta.title}
          </h1>
          <div className="flex items-center gap-2 text-[12px] leading-[16px] text-[#6B7280] mt-0.5 min-w-0">
            <span className="truncate hidden sm:inline">{pageMeta.subtitle}</span>
            <span className="hidden md:inline text-[#E5E7EB]">|</span>
            <span className="inline-flex items-center gap-1 shrink-0 font-medium text-[#374151]">
              <Calendar className="w-3.5 h-3.5 text-[#5B4AE8] shrink-0" aria-hidden="true" />
              <span>
                {formatOfficialEventDate(eventInfo.eventDate, false)} ·{' '}
                {getTimezoneShortLabel(eventInfo.timezone)}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsNotifOpen((prev) => !prev)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#374151] hover:text-[#111827] hover:bg-[#F7F8FC] evora-transition relative cursor-pointer"
            aria-label="Notifikasi"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 bg-[#DC2626] rounded-full ring-2 ring-white" />
            )}
          </button>

          <NotificationDropdown
            isOpen={isNotifOpen}
            onClose={() => setIsNotifOpen(false)}
            onNavigateTab={onNavigateTab}
          />
        </div>

        <div className="h-6 w-px bg-[#E5E7EB] hidden sm:block" />

        {/* Profile & Demo Role Switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsUserMenuOpen((prev) => !prev)}
            title={`${currentUser.name} (${ROLE_DISPLAY_LABELS[currentUser.role]})`}
            className="min-h-[44px] flex items-center gap-2.5 py-1.5 px-2 rounded-[12px] hover:bg-[#F7F8FC] evora-transition cursor-pointer"
          >
            <UserAvatar name={currentUser.name} size="sm" />
            <div className="hidden sm:block text-left max-w-[140px]">
              <p className="text-[13px] font-semibold text-[#111827] leading-tight truncate">
                {currentUser.name}
              </p>
              <p className="text-[11px] text-[#6B7280] leading-tight truncate">
                {ROLE_DISPLAY_LABELS[currentUser.role]}
              </p>
            </div>
            <ChevronDown className="w-4 h-4 text-[#6B7280] hidden sm:block shrink-0" />
          </button>

          {isUserMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsUserMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-[16px] evora-popover z-50 p-4">
                {demoAccounts.length > 0 && (
                  <>
                    <div className="pb-3 border-b border-[#E5E7EB] mb-3">
                      <p className="text-[13px] font-semibold text-[#111827]">
                        Pratinjau Peran (Akun Demo)
                      </p>
                      <p className="text-[12px] text-[#6B7280] mt-0.5">
                        Uji hak akses server-side antar 5 peran & status:
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 mt-2.5">
                        {quickRolePersonas.map((rc) => (
                          <button
                            key={rc.userId}
                            type="button"
                            onClick={() => {
                              switchUser(rc.userId);
                              setIsUserMenuOpen(false);
                            }}
                            className={`min-h-[38px] text-left px-3 py-1.5 rounded-[12px] text-[12px] font-medium cursor-pointer evora-transition ${
                              currentUser.id === rc.userId
                                ? 'bg-[#6D5DFB] text-white font-semibold'
                                : 'bg-[#F7F8FC] text-[#111827] hover:bg-[#EFEDFF] hover:text-[#5B4AE8]'
                            }`}
                          >
                            {rc.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {demoRoomUsers.length > 0 && (
                      <div className="mb-3">
                        <p className="text-[12px] font-semibold text-[#374151] mb-1.5">
                          Anggota Demo di Room Ini
                        </p>
                        <div className="max-h-44 overflow-y-auto space-y-1">
                          {demoRoomUsers.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                switchUser(u.id);
                                setIsUserMenuOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded-[12px] text-[12px] flex items-center justify-between evora-transition cursor-pointer ${
                                currentUser.id === u.id
                                  ? 'bg-[#EFEDFF] text-[#111827] font-semibold'
                                  : 'hover:bg-[#F7F8FC] text-[#374151]'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <UserAvatar name={u.name} size="xs" />
                                <div className="truncate">
                                  <p className="truncate text-[#111827]">{u.name}</p>
                                  <p className="text-[11px] text-[#6B7280] truncate">
                                    {ROLE_DISPLAY_LABELS[u.role]}
                                  </p>
                                </div>
                              </div>
                              {currentUser.id === u.id && (
                                <Check className="w-4 h-4 text-[#0B7F6B] shrink-0" />
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    signOut();
                  }}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-[12px] border border-[#DC2626]/25 text-[13px] font-semibold text-[#DC2626] hover:bg-[#FEF2F2] evora-transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar dari Sesi
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
