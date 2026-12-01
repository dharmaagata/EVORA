import React, { useEffect, useState } from 'react';
import { useEvent } from '../../context/EventContext';
import {
  formatEventTimestamp,
  formatOfficialEventDate,
  getContextualTodayFormatted,
} from '../../utils/dateUtils';
import { ROLE_DISPLAY_LABELS } from '../../utils/permissions';
import { ROLE_STYLE_META } from '../../styles/tokens';
import { Card, CardHeader } from '../common/Card';
import { Button } from '../common/Button';
import { UserAvatar } from '../common/UserAvatar';
import { EmptyState } from '../common/EmptyState';
import { RoomLinkCard } from '../common/RoomLinkCard';
import { AccessMatrix } from '../common/AccessMatrix';
import { ConfirmDialog } from '../common/Modal';
import { Tabs } from '../common/Tabs';
import { MembershipBadge, RoleBadge } from '../common/StatusBadge';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  History,
  Info,
  Layers,
  Link as LinkIcon,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  User,
  UserCircle2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { EventInfo, InvitationLink, UserRole } from '../../types';

interface SettingsViewProps {
  onNavigateTab: (tabId: string) => void;
}

type SettingsSection = 'info' | 'roomlink' | 'divisions' | 'account';

export const SettingsView: React.FC<SettingsViewProps> = ({ onNavigateTab }) => {
  const {
    eventInfo,
    users,
    divisions,
    tasks,
    invitationLinks,
    joinRequests,
    currentUser,
    activeTab,
    activityLogs,
    demoAccounts,
    canPerform,
    switchUser,
    signOut,
    updateEventInfo,
    createInvitationLink,
    revokeInvitationLink,
    resetDemoData,
    showToast,
  } = useEvent();

  const deriveSection = (tab: string): SettingsSection => {
    if (tab === 'settings-room') return 'info';
    if (tab === 'settings-roomlink') return 'roomlink';
    if (tab === 'settings-account') return 'account';
    return canPerform('manage_event') ? 'info' : 'account';
  };

  const [activeSection, setActiveSection] = useState<SettingsSection>(() =>
    deriveSection(activeTab)
  );

  useEffect(() => {
    if (activeTab === 'settings-room' || activeTab === 'settings-roomlink' || activeTab === 'settings-account') {
      setActiveSection(deriveSection(activeTab));
    }
  }, [activeTab]);

  const [eventName, setEventName] = useState(eventInfo?.name || '');
  const [eventTagline, setEventTagline] = useState(eventInfo?.tagline || '');
  const [eventDate, setEventDate] = useState<string>(eventInfo?.eventDate || '');
  const [startTime, setStartTime] = useState(eventInfo?.startTime || '08:00');
  const [endTime, setEndTime] = useState(eventInfo?.endTime || '17:00');
  const [eventVenue, setEventVenue] = useState(eventInfo?.venue || '');
  const [eventCity, setEventCity] = useState(eventInfo?.city || '');
  const [timezone, setTimezone] = useState(eventInfo?.timezone || 'Asia/Jakarta');
  const [eventStatus, setEventStatus] = useState<EventInfo['status']>(
    eventInfo?.status || 'Persiapan'
  );
  const [opsPicId, setOpsPicId] = useState<string>(eventInfo?.opsPicId || '');
  const [isSavingInfo, setIsSavingInfo] = useState(false);

  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [logCategoryFilter, setLogCategoryFilter] = useState<string>('all');

  // Room Link Management
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [invLabel, setInvLabel] = useState('');
  const [invDefaultRole, setInvDefaultRole] = useState<UserRole>('member');
  const [invDefaultDivId, setInvDefaultDivId] = useState('');
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [revokingLink, setRevokingLink] = useState<InvitationLink | null>(null);
  const [isRotatingLink, setIsRotatingLink] = useState(false);

  useEffect(() => {
    if (!eventInfo) return;
    setEventName(eventInfo.name);
    setEventTagline(eventInfo.tagline);
    setEventDate(eventInfo.eventDate || '');
    setStartTime(eventInfo.startTime);
    setEndTime(eventInfo.endTime);
    setEventVenue(eventInfo.venue);
    setEventCity(eventInfo.city);
    setTimezone(eventInfo.timezone || 'Asia/Jakarta');
    setEventStatus(eventInfo.status);
    setOpsPicId(eventInfo.opsPicId || '');
  }, [eventInfo]);

  if (!eventInfo || !currentUser) return null;

  const canManageEvent = canPerform('manage_event');
  const canManageMembership = canPerform('manage_membership');

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingInfo(true);
    try {
      await updateEventInfo({
        name: eventName.trim() || eventInfo.name,
        tagline: eventTagline.trim(),
        eventDate: eventDate ? eventDate : null,
        startTime,
        endTime,
        venue: eventVenue.trim(),
        city: eventCity.trim(),
        timezone,
        status: eventStatus,
        opsPicId: opsPicId || undefined,
      });
    } finally {
      setIsSavingInfo(false);
    }
  };

  const handleToggleModule = async (key: keyof EventInfo['modules']) => {
    await updateEventInfo({
      modules: {
        ...eventInfo.modules,
        [key]: !eventInfo.modules[key],
      },
    });
  };

  const handleConfirmReset = async () => {
    await resetDemoData();
    setIsResetConfirmOpen(false);
    onNavigateTab('overview');
  };

  const handleCopyInviteUrl = (token: string, id: string) => {
    const url = `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(token)}`;
    navigator.clipboard?.writeText(url);
    setCopiedLinkId(id);
    showToast({
      title: 'Room Link Disalin',
      description: 'Bagikan tautan ini ke calon anggota.',
      type: 'success',
    });
    setTimeout(() => setCopiedLinkId(null), 2000);
  };

  const handleShareInviteUrl = async (token: string, id: string) => {
    const url = `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(token)}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Undangan Kepanitiaan — ${eventInfo.name}`,
          text: `Bergabung ke Event Room "${eventInfo.name}" di EVORA:`,
          url,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    handleCopyInviteUrl(token, id);
  };

  const handleCreateInviteLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invLabel.trim()) return;
    const created = await createInvitationLink({
      label: invLabel.trim(),
      defaultRole: invDefaultRole,
      defaultDivisionId: invDefaultDivId || divisions[0]?.id || '',
    });
    if (created) {
      setIsInviteModalOpen(false);
      setInvLabel('');
    }
  };

  const handleRegenerateRoomLink = async () => {
    setIsRotatingLink(true);
    try {
      const activeLinks = invitationLinks.filter((l) => l.isActive);
      for (const oldLink of activeLinks) {
        await revokeInvitationLink(oldLink.id);
      }
      await createInvitationLink({
        label: `Room Link Panitia ${eventInfo.name}`,
        defaultRole: 'member',
        defaultDivisionId: divisions[0]?.id || '',
      });
    } finally {
      setIsRotatingLink(false);
    }
  };

  const roleCards: {
    userId: string;
    role: UserRole;
    title: string;
    person: string;
    icon: React.ReactNode;
    chips: { label: string; allowed: boolean }[];
  }[] = [
    {
      userId: 'usr-1',
      role: 'event_leader',
      title: 'Event Leader',
      person: 'Raditya Pratama',
      icon: <Crown className="w-4 h-4" />,
      chips: [
        { label: 'Tugas', allowed: true },
        { label: 'Rundown', allowed: true },
        { label: 'Anggaran', allowed: true },
        { label: 'Shift', allowed: true },
        { label: 'Day Mode', allowed: true },
      ],
    },
    {
      userId: 'usr-2',
      role: 'admin',
      title: 'Admin',
      person: 'Sarah Anindita',
      icon: <ShieldCheck className="w-4 h-4" />,
      chips: [
        { label: 'Tugas', allowed: true },
        { label: 'Rundown', allowed: true },
        { label: 'Shift', allowed: true },
        { label: 'Day Mode', allowed: true },
        { label: 'Anggaran', allowed: false },
      ],
    },
    {
      userId: 'usr-3',
      role: 'division_coordinator',
      title: 'Division Coord.',
      person: 'Budi Santoso',
      icon: <Layers className="w-4 h-4" />,
      chips: [
        { label: 'Tugas', allowed: true },
        { label: 'Shift', allowed: true },
        { label: 'Pengumuman', allowed: true },
        { label: 'Anggaran', allowed: false },
      ],
    },
    {
      userId: 'usr-15',
      role: 'treasurer',
      title: 'Treasurer',
      person: 'Larasati Dewi',
      icon: <Wallet className="w-4 h-4" />,
      chips: [
        { label: 'Anggaran', allowed: true },
        { label: 'Saldo', allowed: true },
        { label: 'Tugas', allowed: false },
        { label: 'Shift', allowed: false },
      ],
    },
    {
      userId: 'usr-9',
      role: 'member',
      title: 'Member',
      person: 'Fajar Nugraha',
      icon: <User className="w-4 h-4" />,
      chips: [
        { label: 'Tugas Saya', allowed: true },
        { label: 'Shift Saya', allowed: true },
        { label: 'Mendesak', allowed: true },
        { label: 'Anggaran', allowed: false },
      ],
    },
  ];

  const filteredLogs = activityLogs.filter((log) =>
    logCategoryFilter === 'all' ? true : log.category === logCategoryFilter
  );

  const activeUsers = users.filter((u) => u.membershipStatus === 'active');
  const pendingJoinCount = joinRequests.filter(
    (r) => r.status === 'Menunggu Persetujuan'
  ).length;

  const sections: { id: SettingsSection; label: string; icon: React.ReactNode; visible: boolean }[] = [
    { id: 'info', label: 'Event Room', icon: <Info className="w-4 h-4" />, visible: canManageEvent },
    { id: 'roomlink', label: 'Room Link', icon: <LinkIcon className="w-4 h-4" />, visible: canManageMembership },
    { id: 'divisions', label: 'Divisi', icon: <Users className="w-4 h-4" />, visible: true },
    { id: 'account', label: 'Akun', icon: <UserCircle2 className="w-4 h-4" />, visible: true },
  ];

  const visibleSections = sections.filter((s) => s.visible);

  return (
    <div className="space-y-6">
      <Tabs
        items={visibleSections.map((s) => ({ id: s.id, label: s.label, icon: s.icon }))}
        activeId={activeSection}
        onChange={(id) => setActiveSection(id as SettingsSection)}
        ariaLabel="Submenu Pengaturan"
      />

      {/* SECTION 1: EVENT ROOM */}
      {activeSection === 'info' && (
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Informasi Event Room"
              description="Identitas acara, tanggal resmi, venue, dan penanggung jawab operasional."
              action={
                !canManageEvent ? (
                  <span className="text-[11px] font-semibold text-[#B45309] bg-[#FEF3C7] border border-[#B45309]/25 px-3 py-1 rounded-full">
                    Mode Baca Saja
                  </span>
                ) : undefined
              }
            />

            <div className="mt-4 mb-5 p-3.5 rounded-[12px] bg-[#EFEDFF] border border-[#6D5DFB]/20 text-[12px] text-[#374151] flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-[#5B4AE8] shrink-0" />
              <span>
                Hari ini ({timezone}):{' '}
                <strong className="text-[#111827]">{getContextualTodayFormatted(timezone)}</strong> · Tanggal resmi event tetap tersimpan terisolasi.
              </span>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="set-event-name" className="text-[12px] font-semibold text-[#111827] block mb-1.5">
                    Nama Event
                  </label>
                  <input
                    id="set-event-name"
                    type="text"
                    disabled={!canManageEvent}
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  />
                </div>

                <div>
                  <label htmlFor="set-event-status" className="text-[12px] font-semibold text-[#111827] block mb-1.5">
                    Status Event
                  </label>
                  <select
                    id="set-event-status"
                    disabled={!canManageEvent}
                    value={eventStatus}
                    onChange={(e) => setEventStatus(e.target.value as EventInfo['status'])}
                    className="w-full px-3.5 py-2.5 evora-input"
                  >
                    <option value="Persiapan">Persiapan</option>
                    <option value="Berlangsung">Berlangsung</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="set-event-tagline" className="text-[12px] font-semibold text-[#111827] block mb-1.5">
                    Tagline
                  </label>
                  <input
                    id="set-event-tagline"
                    type="text"
                    disabled={!canManageEvent}
                    value={eventTagline}
                    onChange={(e) => setEventTagline(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  />
                </div>
                <div>
                  <label
                    htmlFor="set-ops-pic"
                    title="PIC (Person In Charge)"
                    className="text-[12px] font-semibold text-[#111827] block mb-1.5"
                  >
                    Penanggung jawab Operasional (Event Day Mode)
                  </label>
                  <select
                    id="set-ops-pic"
                    disabled={!canManageEvent}
                    value={opsPicId}
                    onChange={(e) => setOpsPicId(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  >
                    <option value="">Pilih Penanggung jawab Operasional</option>
                    {activeUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.phone || '-'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="set-event-date" className="text-[12px] font-semibold text-[#111827]">
                      Tanggal Resmi Acara
                    </label>
                    {canManageEvent && eventDate && (
                      <button
                        type="button"
                        onClick={() => setEventDate('')}
                        className="text-[11px] font-medium text-[#6B7280] hover:text-[#DC2626] cursor-pointer"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                  <input
                    id="set-event-date"
                    type="date"
                    disabled={!canManageEvent}
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  />
                  <p className="text-[11px] text-[#6B7280] mt-1">
                    {formatOfficialEventDate(eventDate || null)}
                  </p>
                </div>

                <div>
                  <label htmlFor="set-start-time" className="text-[12px] font-semibold text-[#111827] block mb-1.5">
                    Jam Mulai
                  </label>
                  <input
                    id="set-start-time"
                    type="time"
                    disabled={!canManageEvent}
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input font-mono"
                  />
                </div>

                <div>
                  <label htmlFor="set-end-time" className="text-[12px] font-semibold text-[#111827] block mb-1.5">
                    Jam Selesai
                  </label>
                  <input
                    id="set-end-time"
                    type="time"
                    disabled={!canManageEvent}
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="set-venue" className="text-[12px] font-semibold text-[#111827] block mb-1.5">
                    Venue / Lokasi
                  </label>
                  <input
                    id="set-venue"
                    type="text"
                    disabled={!canManageEvent}
                    value={eventVenue}
                    onChange={(e) => setEventVenue(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  />
                </div>

                <div>
                  <label htmlFor="set-city" className="text-[12px] font-semibold text-[#111827] block mb-1.5">
                    Kota
                  </label>
                  <input
                    id="set-city"
                    type="text"
                    disabled={!canManageEvent}
                    value={eventCity}
                    onChange={(e) => setEventCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  />
                </div>

                <div>
                  <label htmlFor="set-tz" className="text-[12px] font-semibold text-[#111827] block mb-1.5">
                    Zona Waktu
                  </label>
                  <select
                    id="set-tz"
                    disabled={!canManageEvent}
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full px-3.5 py-2.5 evora-input"
                  >
                    <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
                    <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
                    <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
                  </select>
                </div>
              </div>

              {canManageEvent && (
                <div className="pt-2 flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={isSavingInfo}
                    leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  >
                    Simpan Pengaturan
                  </Button>
                </div>
              )}
            </form>
          </Card>

          {/* Operational Module Toggles */}
          <Card>
            <CardHeader
              title="Modul Operasional Aktif"
              description="Aktifkan atau nonaktifkan modul yang digunakan di Event Room ini."
            />
            <div className="divide-y divide-slate-100 mt-2">
              {[
                {
                  key: 'impactAlerts' as const,
                  title: 'Peringatan Dampak Jadwal',
                  desc: 'Deteksi tugas terdampak saat jam rundown berubah.',
                },
                {
                  key: 'shifts' as const,
                  title: 'Manajemen Shift & Serah Terima',
                  desc: 'Jadwal jaga, deteksi bentrok, dan catatan handover.',
                },
                {
                  key: 'budget' as const,
                  title: 'Pemantauan Anggaran',
                  desc: 'Tab Anggaran khusus peran dengan izin keuangan.',
                },
                {
                  key: 'checklists' as const,
                  title: 'Checklist Kesiapan Fasilitas',
                  desc: 'Daftar periksa teknis di Event Day Mode.',
                },
              ].map((mod) => {
                const enabled = eventInfo.modules[mod.key];
                return (
                  <div key={mod.key} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[14px] font-semibold text-[#111827]">{mod.title}</p>
                      <p className="text-[12px] text-[#6B7280] mt-0.5">{mod.desc}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canManageEvent}
                      onClick={() => handleToggleModule(mod.key)}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-[12px] font-semibold border evora-transition cursor-pointer disabled:opacity-50 ${
                        enabled
                          ? 'bg-[#E6F8F4] border-[#21C7A8]/35 text-[#0B7F6B]'
                          : 'bg-[#F7F8FC] border-[#E5E7EB] text-[#6B7280]'
                      }`}
                    >
                      {enabled ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Activity Log */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-semibold text-[#111827] flex items-center gap-2">
                  <History className="w-4 h-4 text-[#6D5DFB]" />
                  Activity Log ({filteredLogs.length})
                </h2>
                <p className="text-[12px] text-[#6B7280] mt-0.5">
                  Jejak audit otomatis siapa melakukan apa dan kapan.
                </p>
              </div>
              <select
                aria-label="Filter kategori activity log"
                value={logCategoryFilter}
                onChange={(e) => setLogCategoryFilter(e.target.value)}
                className="text-[12px] px-3 py-2 evora-input"
              >
                <option value="all">Semua Kategori</option>
                {[
                  'Task',
                  'Rundown',
                  'Budget',
                  'Shift',
                  'Incident',
                  'Announcement',
                  'Membership',
                  'System',
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-[13px]">
              {filteredLogs.length === 0 ? (
                <p className="p-6 text-center text-[#6B7280]">Belum ada catatan aktivitas.</p>
              ) : (
                filteredLogs.map((log) => (
                  <div
                    key={log.id}
                    className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#F7F8FC]/60 evora-transition"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#111827]">{log.actorName}</span>
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#EFEDFF] text-[#5B4AE8] font-semibold">
                          {log.category}
                        </span>
                        <span className="font-medium text-[#374151]">{log.action}</span>
                      </div>
                      <p className="text-[12px] text-[#6B7280] mt-0.5">{log.details}</p>
                    </div>
                    <span className="text-[11px] font-mono text-[#6B7280] tabular-nums shrink-0">
                      {formatEventTimestamp(log.timestamp, eventInfo.timezone)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Reset Demo Data (Event Leader Only) */}
          {currentUser.role === 'event_leader' && (
            <Card className="border-[#DC2626]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-[16px] text-[#DC2626] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
                  Reset Data Demonstrasi
                </h3>
                <p className="text-[12px] text-[#6B7280] mt-1 max-w-xl">
                  Mengembalikan tugas, rundown, anggaran, anggota, dan laporan Event Room ke kondisi awal.
                </p>
              </div>
              <Button variant="danger" size="md" onClick={() => setIsResetConfirmOpen(true)}>
                Reset Data
              </Button>
            </Card>
          )}
        </div>
      )}

      {/* SECTION 2: AKUN & HAK AKSES (PROFIL + ROLE CARDS + SLIDE 5 ACCESS MATRIX) */}
      {activeSection === 'account' && (
        <div className="space-y-6">
          {/* Current User Profile Card */}
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <UserAvatar name={currentUser.name} size="lg" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[20px] font-semibold text-[#111827] truncate">
                      {currentUser.name}
                    </h2>
                    <RoleBadge role={currentUser.role} />
                    <MembershipBadge status={currentUser.membershipStatus} />
                  </div>
                  <p className="text-[13px] text-[#6B7280] mt-0.5 truncate">
                    {currentUser.email} · {currentUser.roleTitle} · Divisi{' '}
                    <strong className="text-[#111827]">
                      {divisions.find((d) => d.id === currentUser.divisionId)?.name || 'Lintas Divisi'}
                    </strong>
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="md"
                onClick={signOut}
                className="text-[#DC2626] border-[#DC2626]/30 hover:bg-[#FEF2F2]"
                leftIcon={<LogOut className="w-4 h-4" />}
              >
                Keluar dari Sesi
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Peran & Izin Tim Panitia"
              description={
                demoAccounts.length > 0
                  ? 'Klik kartu peran untuk mencoba pengalaman dan otorisasi server secara langsung.'
                  : 'Ringkasan 5 peran resmi Event Room.'
              }
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigateTab('team-members')}
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                >
                  Atur Izin Anggota
                </Button>
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mt-5">
              {roleCards.map((rc) => {
                const isActive = currentUser.id === rc.userId;
                const styleMeta = ROLE_STYLE_META[rc.role];
                const canSwitch = demoAccounts.length > 0;

                return (
                  <button
                    key={rc.userId}
                    type="button"
                    disabled={!canSwitch}
                    onClick={() => canSwitch && switchUser(rc.userId)}
                    className={`rounded-[16px] p-4 border text-left flex flex-col justify-between gap-3 evora-transition ${
                      canSwitch ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      isActive
                        ? 'bg-[#EFEDFF] border-[#6D5DFB] shadow-[0_4px_16px_rgba(109,93,251,0.14)]'
                        : 'bg-white border-[#E5E7EB] hover:border-[#6D5DFB]/40 hover:bg-[#F7F8FC]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${styleMeta.iconBg} ${styleMeta.iconText}`}
                        >
                          {rc.icon}
                        </div>
                        <RoleBadge role={rc.role} />
                      </div>

                      <div className="flex items-center gap-2.5">
                        <UserAvatar name={rc.person} size="sm" />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#111827] truncate">
                            {rc.person}
                          </p>
                          <p className="text-[11px] text-[#6B7280]">
                            {isActive ? 'Sedang aktif' : 'Contoh akun'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#E5E7EB]">
                      {rc.chips.map((chip) => (
                        <span
                          key={chip.label}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            chip.allowed
                              ? 'bg-[#E6F8F4] text-[#0B7F6B]'
                              : 'bg-[#F7F8FC] text-[#6B7280] border border-[#E5E7EB]'
                          }`}
                        >
                          {chip.allowed ? (
                            <Check className="w-3 h-3 text-[#0B7F6B] shrink-0" />
                          ) : (
                            <Lock className="w-3 h-3 text-[#6B7280] shrink-0" />
                          )}
                          <span>{chip.label}</span>
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Slide 5 Access Matrix Heatmap */}
          <Card>
            <CardHeader
              title="Matriks Hak Akses per Peran"
              description="Distribusi kontrol akses untuk modul Tasks, Rundown, Budget, Shifts, dan Urgent."
            />
            <div className="mt-5">
              <AccessMatrix />
            </div>
          </Card>
        </div>
      )}

      {/* SECTION 3: ROOM LINK */}
      {activeSection === 'roomlink' && (
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Room Link Undangan"
              description="Lihat tautan aktif, salin, bagikan, cabut tautan, atau buat tautan baru yang aman."
              action={
                <div className="flex flex-wrap items-center gap-2">
                  {pendingJoinCount > 0 && canManageMembership && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onNavigateTab('team-requests')}
                    >
                      {pendingJoinCount} Pendaftar Menunggu
                    </Button>
                  )}
                  {canManageMembership && (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={isRotatingLink}
                        leftIcon={<RefreshCw className="w-4 h-4" />}
                        onClick={handleRegenerateRoomLink}
                      >
                        Buat Link Baru
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<Plus className="w-4 h-4" />}
                        onClick={() => {
                          setInvLabel('');
                          setInvDefaultRole('member');
                          setInvDefaultDivId(divisions[0]?.id || '');
                          setIsInviteModalOpen(true);
                        }}
                      >
                        Link Kustom
                      </Button>
                    </>
                  )}
                </div>
              }
            />

            {!canManageMembership ? (
              <div className="mt-5">
                <EmptyState
                  icon={<Lock className="w-5 h-5" />}
                  title="Pengelolaan Room Link Khusus Pimpinan"
                  description="Hanya Event Leader atau Admin dengan izin keanggotaan yang dapat mengelola Room Link."
                  tone="neutral"
                />
              </div>
            ) : invitationLinks.length === 0 ? (
              <div className="mt-5">
                <EmptyState
                  icon={<LinkIcon className="w-5 h-5" />}
                  title="Belum Ada Room Link"
                  description="Buat Room Link undangan pertama untuk mulai mengundang anggota panitia."
                  actionLabel="Buat Link Baru"
                  onAction={handleRegenerateRoomLink}
                />
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                {/* Primary Active Room Link Card + QR */}
                {(() => {
                  const primaryActive = invitationLinks.find((l) => l.isActive);
                  if (!primaryActive) {
                    return (
                      <div className="p-4 rounded-[12px] bg-[#FEF3C7] border border-[#B45309]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-[13px] text-[#374151]">
                          Semua Room Link sebelumnya telah dicabut. Klik <strong>Buat Link Baru</strong> untuk membuka kembali undangan.
                        </p>
                        <Button
                          variant="primary"
                          size="sm"
                          loading={isRotatingLink}
                          onClick={handleRegenerateRoomLink}
                        >
                          Buat Link Baru
                        </Button>
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-3">
                      <RoomLinkCard
                        token={primaryActive.token}
                        eventName={eventInfo.name}
                        label={primaryActive.label}
                        onNotifyCopy={(msg) =>
                          showToast({ title: 'Room Link Disalin', description: msg, type: 'success' })
                        }
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#6B7280]">
                        <span>
                          Membuat link baru otomatis mencabut link aktif sebelumnya agar link lama tidak berlaku lagi.
                        </span>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setRevokingLink(primaryActive)}
                          leftIcon={<Ban className="w-3.5 h-3.5" />}
                        >
                          Cabut Link
                        </Button>
                      </div>
                    </div>
                  );
                })()}

                {/* Full Link History Table / List */}
                <div className="pt-4 border-t border-[#E5E7EB]">
                  <p className="text-[12px] font-semibold text-[#6B7280] mb-2">
                    Daftar & Riwayat Room Link ({invitationLinks.length})
                  </p>
                  <div className="divide-y divide-[#E5E7EB]">
                    {invitationLinks.map((link) => {
                      const defaultDiv = divisions.find((d) => d.id === link.defaultDivisionId);
                      return (
                        <div
                          key={link.id}
                          className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[14px] font-semibold text-[#111827]">{link.label}</span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                  link.isActive
                                    ? 'bg-[#E6F8F4] text-[#0B7F6B]'
                                    : 'bg-[#F7F8FC] text-[#6B7280] border border-[#E5E7EB]'
                                }`}
                              >
                                {link.isActive ? 'Aktif' : 'Dicabut'}
                              </span>
                            </div>
                            <p className="text-[12px] text-[#6B7280]">
                              Peran default: <strong className="text-[#111827]">{ROLE_DISPLAY_LABELS[link.defaultRole]}</strong> · Divisi:{' '}
                              <strong className="text-[#111827]">{defaultDiv?.name || '-'}</strong>
                            </p>
                            <code className="inline-block text-[11px] font-mono text-[#5B4AE8] bg-[#EFEDFF] px-2 py-0.5 rounded-md">
                              ?invite={link.token}
                            </code>
                          </div>

                          {link.isActive && (
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleCopyInviteUrl(link.token, link.id)}
                                leftIcon={
                                  copiedLinkId === link.id ? (
                                    <Check className="w-3.5 h-3.5 text-[#0B7F6B]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )
                                }
                              >
                                Salin Link
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleShareInviteUrl(link.token, link.id)}
                                leftIcon={<Share2 className="w-3.5 h-3.5" />}
                              >
                                Bagikan
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => setRevokingLink(link)}
                                leftIcon={<Ban className="w-3.5 h-3.5" />}
                              >
                                Cabut Link
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* SECTION 4: DIVISI */}
      {activeSection === 'divisions' && (
        <Card>
          <CardHeader
            title={`Struktur Divisi (${divisions.length})`}
            description="Ringkasan divisi, koordinator, jumlah anggota, dan progres tugas."
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={() => onNavigateTab('team-divisions')}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Kelola Divisi & Anggota
              </Button>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
            {divisions.map((div) => {
              const coordinator = users.find((u) => u.id === div.coordinatorId);
              const divTasks = tasks.filter((t) => t.divisionId === div.id);
              const doneTasks = divTasks.filter((t) => t.status === 'Done').length;
              const pct = divTasks.length > 0 ? Math.round((doneTasks / divTasks.length) * 100) : 0;
              const memberCount = activeUsers.filter((u) => u.divisionId === div.id).length;

              return (
                <div
                  key={div.id}
                  className="p-4 rounded-[12px] bg-[#F7F8FC] border border-[#E5E7EB] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold text-[#111827] truncate">{div.name}</h3>
                      <p className="text-[12px] text-[#6B7280] truncate">{div.description}</p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111827] tabular-nums shrink-0">
                      {memberCount} org
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[12px] text-[#374151]">
                    {coordinator && <UserAvatar name={coordinator.name} size="xs" />}
                    <span className="truncate">
                      Koord: <strong className="text-[#111827]">{coordinator?.name || '-'}</strong>
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#6B7280] mb-1 tabular-nums">
                      <span>Progres Tugas</span>
                      <span className="font-semibold text-[#111827]">
                        {doneTasks}/{divTasks.length} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-white rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#21C7A8]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Create Room Link Modal */}
      {isInviteModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] max-w-md w-full p-6 evora-popover">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="font-semibold text-[18px] text-[#111827]">Buat Room Link Baru</h3>
              <button
                onClick={() => setIsInviteModalOpen(false)}
                className="text-[#6B7280] hover:text-[#111827] p-1 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateInviteLink} className="mt-4 space-y-4 text-[13px]">
              <div>
                <label htmlFor="set-inv-label" className="font-semibold text-[#111827] block mb-1.5">
                  Label Room Link *
                </label>
                <input
                  id="set-inv-label"
                  type="text"
                  required
                  value={invLabel}
                  onChange={(e) => setInvLabel(e.target.value)}
                  placeholder="Contoh: Rekrutmen Panitia Gelombang 2"
                  className="w-full px-3.5 py-2.5 evora-input"
                />
              </div>
              <div>
                <label htmlFor="set-inv-role" className="font-semibold text-[#111827] block mb-1.5">
                  Default Peran
                </label>
                <select
                  id="set-inv-role"
                  value={invDefaultRole}
                  onChange={(e) => setInvDefaultRole(e.target.value as UserRole)}
                  className="w-full px-3.5 py-2.5 evora-input"
                >
                  <option value="member">Member (Anggota)</option>
                  <option value="division_coordinator">Division Coordinator</option>
                  <option value="treasurer">Treasurer (Bendahara)</option>
                  <option value="admin">Admin Operasional</option>
                </select>
              </div>
              <div>
                <label htmlFor="set-inv-div" className="font-semibold text-[#111827] block mb-1.5">
                  Default Divisi
                </label>
                <select
                  id="set-inv-div"
                  value={invDefaultDivId}
                  onChange={(e) => setInvDefaultDivId(e.target.value)}
                  className="w-full px-3.5 py-2.5 evora-input"
                >
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setIsInviteModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Buat Room Link
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Revoke Room Link Confirmation */}
      <ConfirmDialog
        open={Boolean(revokingLink)}
        onClose={() => setRevokingLink(null)}
        title="Cabut Room Link Ini?"
        description={`Tautan "${revokingLink?.label || ''}" akan langsung dinonaktifkan.`}
        impactNote="Siapa pun yang membuka tautan ini tidak bisa lagi mengajukan bergabung ke Event Room. Anggota aktif tetap aman."
        confirmLabel="Ya, Cabut Link"
        tone="danger"
        onConfirm={async () => {
          if (!revokingLink) return;
          await revokeInvitationLink(revokingLink.id);
          setRevokingLink(null);
        }}
      />

      {/* Reset Demo Confirmation */}
      <ConfirmDialog
        open={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        title="Konfirmasi Reset Data"
        description="Semua perubahan pada Event Room demo ini akan dikembalikan ke kondisi awal."
        impactNote="Tugas, rundown, anggaran, shift, dan log aktivitas yang baru dibuat di room demo akan terganti dengan data awal."
        confirmLabel="Ya, Reset Data"
        tone="danger"
        onConfirm={handleConfirmReset}
      />
    </div>
  );
};
