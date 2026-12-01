import React, { useEffect, useState } from 'react';
import { useEvent } from '../../context/EventContext';
import { BudgetView } from '../budget/BudgetView';
import { ReportsView } from '../reports/ReportsView';
import { Card, CardHeader } from '../common/Card';
import { Button } from '../common/Button';
import { StatCard } from '../common/StatCard';
import { Tabs } from '../common/Tabs';
import {
  RundownStatusBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '../common/StatusBadge';
import { UserAvatar } from '../common/UserAvatar';
import { EmptyState } from '../common/EmptyState';
import {
  formatEventTimestamp,
  formatOfficialEventDate,
  getTimezoneShortLabel,
} from '../../utils/dateUtils';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  History,
  Layers,
  MapPin,
  Megaphone,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react';

interface DashboardViewProps {
  onNavigateTab: (tabId: string) => void;
}

const formatRupiah = (amount: number): string => {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(abs);
  return amount < 0 ? `-${formatted}` : formatted;
};

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigateTab }) => {
  const {
    eventInfo,
    currentUser,
    divisions,
    tasks,
    users,
    rundown,
    shifts,
    budget,
    impactAlerts,
    incidents,
    announcements,
    joinRequests,
    activityLogs,
    isDayMode,
    canPerform,
  } = useEvent();

  const [subTab, setSubTab] = useState<'overview' | 'budget' | 'reports'>('overview');
  const canViewBudget = Boolean(eventInfo?.modules.budget && canPerform('view_budget'));
  const canViewShifts = Boolean(eventInfo?.modules.shifts && canPerform('view_shifts'));

  useEffect(() => {
    if (subTab === 'budget' && !canViewBudget) {
      setSubTab('overview');
    }
  }, [subTab, canViewBudget]);

  if (!eventInfo || !currentUser) return null;

  const totalTasks = tasks.length;
  const doneCount = tasks.filter((t) => t.status === 'Done').length;
  const inProgressCount = tasks.filter((t) => t.status === 'In Progress').length;
  const toDoCount = tasks.filter((t) => t.status === 'To Do').length;
  const blockedCount = tasks.filter((t) => t.status === 'Blocked').length;
  const completionPct = totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;

  const myTodayTasks = tasks
    .filter(
      (t) =>
        t.status !== 'Done' &&
        (t.picId === currentUser.id || t.supportingMemberIds.includes(currentUser.id))
    )
    .sort((a, b) => {
      if (a.status === 'Blocked' && b.status !== 'Blocked') return -1;
      if (b.status === 'Blocked' && a.status !== 'Blocked') return 1;
      return (a.deadline || '9999-12-31').localeCompare(b.deadline || '9999-12-31');
    });

  const dueOrUrgentTasks =
    myTodayTasks.length > 0
      ? myTodayTasks.slice(0, 5)
      : tasks
          .filter((t) => t.status !== 'Done')
          .sort((a, b) => (a.deadline || '9999-12-31').localeCompare(b.deadline || '9999-12-31'))
          .slice(0, 4);

  const unresolvedAlerts = impactAlerts.filter(
    (a) => a.status === 'Baru' || a.status === 'Ditinjau'
  );
  const openIncidents = incidents.filter((i) => i.status !== 'RESOLVED');
  const blockedTasks = tasks.filter((t) => t.status === 'Blocked');
  const pendingJoinCount = canPerform('manage_membership')
    ? joinRequests.filter((r) => r.status === 'Menunggu Persetujuan').length
    : 0;

  const myShifts = canViewShifts
    ? shifts.filter(
        (s) =>
          s.assignedMemberIds.includes(currentUser.id) ||
          s.coordinatorId === currentUser.id
      )
    : [];
  const activeOrUpcomingShift =
    myShifts.find((s) => s.status === 'Berjalan') ||
    myShifts.find((s) => s.status === 'Akan Datang') ||
    myShifts[0];

  const totalIncome = budget
    .filter((b) => b.type === 'income')
    .reduce((sum, b) => sum + (b.actualAmount || b.amount || 0), 0);
  const totalExpense = budget
    .filter((b) => b.type === 'expense')
    .reduce((sum, b) => sum + (b.actualAmount || b.amount || 0), 0);
  const netBalance = totalIncome - totalExpense;

  const visibleAnnouncements = announcements
    .filter((a) => {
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
    })
    .slice(0, 3);

  const upcomingRundown = rundown
    .filter((r) => r.status !== 'Selesai')
    .slice(0, 4);

  const currentOrNextRundown =
    rundown.find((r) => r.status === 'Sedang Berlangsung') || upcomingRundown[0];

  const hasUrgentAttention =
    openIncidents.length > 0 ||
    unresolvedAlerts.length > 0 ||
    blockedTasks.length > 0 ||
    pendingJoinCount > 0 ||
    !eventInfo.eventDate;

  const activeMembers = users.filter((u) => u.membershipStatus === 'active');
  const recentLogs = activityLogs.slice(0, 6);

  const statCount = 3 + (canViewShifts ? 1 : 0) + (canViewBudget ? 1 : 0);
  const statGridCols =
    statCount === 5
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'
      : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4';

  const tabItems = [
    { id: 'overview', label: 'Ringkasan' },
    ...(canViewBudget ? [{ id: 'budget', label: 'Anggaran' }] : []),
    { id: 'reports', label: 'Laporan & Evaluasi' },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-Navigation inside Dashboard */}
      <Tabs
        items={tabItems}
        activeId={subTab}
        onChange={(id) => setSubTab(id as 'overview' | 'budget' | 'reports')}
        ariaLabel="Tampilan Dashboard"
      />

      {subTab === 'budget' && canViewBudget && <BudgetView onNavigateTab={onNavigateTab} />}
      {subTab === 'reports' && <ReportsView onNavigateTab={onNavigateTab} />}

      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* 1. Event Information & Overall Progress */}
          <Card>
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[12px] mb-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold ${
                      isDayMode
                        ? 'bg-[#E6F8F4] text-[#0B7F6B]'
                        : 'bg-[#EFEDFF] text-[#5B4AE8]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isDayMode ? 'bg-[#21C7A8] animate-pulse' : 'bg-[#6D5DFB]'
                      }`}
                    />
                    {isDayMode ? 'Berlangsung · Event Day Mode Aktif' : eventInfo.status}
                  </span>
                  <span className="text-[#6B7280] font-medium">
                    {divisions.length} divisi · {activeMembers.length} anggota aktif
                  </span>
                </div>

                <h2 className="text-[20px] font-semibold leading-[28px] text-[#111827]">
                  {eventInfo.name}
                </h2>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-2 text-[13px] text-[#6B7280]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#5B4AE8] shrink-0" />
                    {eventInfo.eventDate ? (
                      <span className="tabular-nums text-[#374151]">
                        {formatOfficialEventDate(eventInfo.eventDate)} · {eventInfo.startTime}–{eventInfo.endTime}{' '}
                        {getTimezoneShortLabel(eventInfo.timezone)}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('settings-room')}
                        className="text-[#B45309] font-semibold hover:underline cursor-pointer"
                      >
                        Tanggal acara belum ditetapkan — Tetapkan sekarang
                      </button>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#374151]">
                    <MapPin className="w-4 h-4 text-[#0B7F6B] shrink-0" />
                    <span>
                      {eventInfo.venue}, {eventInfo.city}
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => onNavigateTab('tasks')}
                  leftIcon={<CheckSquare className="w-4 h-4" />}
                >
                  Kelola Tugas
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => onNavigateTab('rundown')}
                  leftIcon={<Clock className="w-4 h-4" />}
                >
                  Lihat Jadwal
                </Button>
              </div>
            </div>

            {/* Overall Task Progress Bar */}
            <div className="pt-5">
              <div className="flex items-center justify-between text-[13px] mb-2">
                <span className="font-semibold text-[#111827]">
                  Penyelesaian Tugas Keseluruhan
                </span>
                <span className="font-mono font-semibold text-[#111827] tabular-nums">
                  {doneCount} / {totalTasks} selesai ({completionPct}%)
                </span>
              </div>
              <div className="w-full bg-[#F7F8FC] border border-[#E5E7EB] h-3 rounded-full overflow-hidden">
                <div
                  className="bg-[#21C7A8] h-full rounded-full transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-[12px] text-[#6B7280] tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#6B7280]" />
                  Belum Mulai: <strong className="text-[#111827]">{toDoCount}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#6D5DFB]" />
                  Sedang Dikerjakan: <strong className="text-[#111827]">{inProgressCount}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                  Terblokir:{' '}
                  <strong className={blockedCount > 0 ? 'text-[#DC2626]' : 'text-[#111827]'}>
                    {blockedCount}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#21C7A8]" />
                  Selesai: <strong className="text-[#0B7F6B]">{doneCount}</strong>
                </span>
              </div>
            </div>
          </Card>

          {/* 2. Top Stat Cards Row (32/40 Bold tabular-nums) */}
          <div className={`grid ${statGridCols} gap-4`}>
            <StatCard
              label="Progres Tugas"
              value={`${completionPct}%`}
              helper={`${doneCount} dari ${totalTasks} tugas selesai`}
              icon={<CheckSquare className="w-5 h-5" />}
              tone="primary"
              onClick={() => onNavigateTab('tasks')}
            />

            <StatCard
              label={
                currentOrNextRundown?.status === 'Sedang Berlangsung'
                  ? 'Sesi Berlangsung'
                  : 'Rundown Berikutnya'
              }
              value={currentOrNextRundown ? currentOrNextRundown.startTime : 'Selesai'}
              helper={
                currentOrNextRundown
                  ? currentOrNextRundown.title
                  : 'Semua sesi telah selesai'
              }
              icon={<Clock className="w-5 h-5" />}
              tone="mint"
              onClick={() => onNavigateTab('rundown')}
            />

            {canViewShifts && (
              <StatCard
                label="Shift Saya"
                value={myShifts.length}
                helper={
                  activeOrUpcomingShift
                    ? `${activeOrUpcomingShift.startTime}–${activeOrUpcomingShift.endTime} · ${activeOrUpcomingShift.location}`
                    : 'Belum ada shift ditugaskan'
                }
                icon={<CalendarClock className="w-5 h-5" />}
                tone="primary"
                onClick={() => onNavigateTab('shifts')}
              />
            )}

            <StatCard
              label="Laporan Mendesak"
              value={openIncidents.length}
              helper={
                openIncidents.length > 0
                  ? 'Perlu respons dan tindak lanjut'
                  : 'Tidak ada laporan terbuka'
              }
              icon={
                openIncidents.length > 0 ? (
                  <ShieldAlert className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )
              }
              tone={openIncidents.length > 0 ? 'danger' : 'mint'}
              onClick={() => onNavigateTab('comm-urgent')}
            />

            {canViewBudget && (
              <StatCard
                label="Saldo Anggaran"
                value={formatRupiah(netBalance)}
                helper={`${budget.length} transaksi tercatat`}
                icon={<Wallet className="w-5 h-5" />}
                tone={netBalance < 0 ? 'danger' : 'mint'}
                onClick={() => onNavigateTab('budget')}
              />
            )}
          </div>

          {/* 3. Hal yang perlu kamu lakukan hari ini */}
          <Card>
            <CardHeader
              title="Hal yang perlu kamu lakukan hari ini"
              description={
                myTodayTasks.length > 0
                  ? 'Daftar tugas aktif yang menjadi tanggung jawabmu.'
                  : 'Tugas terdekat yang perlu segera diselesaikan tim.'
              }
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigateTab('tasks')}
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                >
                  Buka Semua Tugas
                </Button>
              }
            />

            <div className="mt-4">
              {dueOrUrgentTasks.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 className="w-5 h-5" />}
                  title="Semua tugas sudah selesai"
                  description="Belum ada tugas aktif atau jatuh tempo yang perlu ditindaklanjuti hari ini."
                  tone="mint"
                />
              ) : (
                <div className="divide-y divide-[#E5E7EB]">
                  {dueOrUrgentTasks.map((task) => {
                    const div = divisions.find((d) => d.id === task.divisionId);
                    const assignee = users.find((u) => u.id === task.picId);
                    return (
                      <div
                        key={task.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[14px] font-semibold text-[#111827]">{task.title}</p>
                            <TaskPriorityBadge priority={task.priority} />
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#6B7280]">
                            <span>{div?.name || '-'}</span>
                            <span>·</span>
                            <span title="PIC (Person In Charge)">
                              Penanggung jawab:{' '}
                              <strong className="text-[#111827]">
                                {assignee?.name || 'Belum ditugaskan'}
                              </strong>
                            </span>
                            {task.deadline && (
                              <>
                                <span>·</span>
                                <span className="tabular-nums">Tenggat: {task.deadline}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <TaskStatusBadge status={task.status} />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onNavigateTab('tasks')}
                          >
                            Buka
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>

          {/* 4. Memerlukan Perhatian */}
          <Card>
            <CardHeader
              title="Memerlukan Perhatian"
              description="Tindakan prioritas yang perlu segera ditinjau oleh pimpinan atau koordinator."
            />

            {!hasUrgentAttention ? (
              <div className="mt-4 flex items-center gap-3 py-3 px-4 rounded-[12px] bg-[#E6F8F4] text-[#0B7F6B] font-semibold text-[13px]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Tidak ada laporan mendesak terbuka, peringatan jadwal, atau permintaan persetujuan yang tertunda saat ini.
                </span>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E7EB] text-[13px] mt-2">
                {!eventInfo.eventDate && (
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-[#B45309]">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Tanggal resmi acara belum ditetapkan oleh Event Leader.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('settings-room')}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#5B4AE8] hover:underline shrink-0 cursor-pointer self-start sm:self-auto"
                    >
                      Tetapkan tanggal <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {openIncidents.length > 0 && (
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-2.5 text-[#111827]">
                      <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0 mt-1.5 sm:mt-0" />
                      <span>
                        <strong>{openIncidents.length} laporan mendesak</strong> masih aktif (
                        {openIncidents[0].code}: {openIncidents[0].title}).
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('comm-urgent')}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#DC2626] hover:underline shrink-0 cursor-pointer self-start sm:self-auto"
                    >
                      Tangani <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {unresolvedAlerts.length > 0 && (
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-2.5 text-[#111827]">
                      <span className="w-2 h-2 rounded-full bg-[#B45309] shrink-0 mt-1.5 sm:mt-0" />
                      <span>
                        <strong>{unresolvedAlerts.length} peringatan dampak rundown</strong> menunggu peninjauan koordinator.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('comm-updates')}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#B45309] hover:underline shrink-0 cursor-pointer self-start sm:self-auto"
                    >
                      Tinjau <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {blockedTasks.length > 0 && (
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-2.5 text-[#111827]">
                      <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0 mt-1.5 sm:mt-0" />
                      <span>
                        <strong>{blockedTasks.length} tugas berstatus Terblokir</strong> perlu tindak lanjut divisi.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('tasks')}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#5B4AE8] hover:underline shrink-0 cursor-pointer self-start sm:self-auto"
                    >
                      Lihat tugas <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {pendingJoinCount > 0 && (
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-2.5 text-[#111827]">
                      <span className="w-2 h-2 rounded-full bg-[#21C7A8] shrink-0 mt-1.5 sm:mt-0" />
                      <span>
                        <strong>{pendingJoinCount} permintaan bergabung</strong> menunggu persetujuan.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('team-requests')}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0B7F6B] hover:underline shrink-0 cursor-pointer self-start sm:self-auto"
                    >
                      Tinjau pendaftar <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* 5. Schedule & Announcements Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader
                title="Jadwal & Rundown Mendatang"
                action={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('rundown')}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#5B4AE8] hover:underline cursor-pointer"
                  >
                    Semua sesi <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                }
              />

              <div className="divide-y divide-[#E5E7EB]">
                {upcomingRundown.length === 0 ? (
                  <p className="text-[13px] text-[#6B7280] py-8 text-center">
                    Semua sesi pada rundown telah selesai.
                  </p>
                ) : (
                  upcomingRundown.map((item) => {
                    const pic = users.find((u) => u.id === item.picId);
                    const div = divisions.find((d) => d.id === item.divisionId);
                    const isLive = item.status === 'Sedang Berlangsung';
                    return (
                      <div
                        key={item.id}
                        className={`py-3.5 flex items-start justify-between gap-3 text-[13px] ${
                          isLive ? 'bg-[#EFEDFF]/50 -mx-3 px-3 rounded-[12px]' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="font-mono text-[12px] text-[#111827] font-semibold tabular-nums shrink-0 mt-0.5 bg-[#F7F8FC] border border-[#E5E7EB] px-2 py-0.5 rounded-[8px]">
                            {item.startTime}–{item.endTime}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#111827]">{item.title}</p>
                            <p className="text-[12px] text-[#6B7280] mt-0.5">
                              {item.location} · {div?.name || '-'} ·{' '}
                              <span title="PIC (Person In Charge)">
                                {pic?.name || 'Belum ditentukan'}
                              </span>
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0">
                          <RundownStatusBadge status={item.status} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Pengumuman Terbaru"
                action={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('comm-announcements')}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#5B4AE8] hover:underline cursor-pointer"
                  >
                    Semua pengumuman <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                }
              />

              <div className="divide-y divide-[#E5E7EB]">
                {visibleAnnouncements.length === 0 ? (
                  <p className="text-[13px] text-[#6B7280] py-8 text-center">
                    Belum ada pengumuman aktif yang diterbitkan.
                  </p>
                ) : (
                  visibleAnnouncements.map((ann) => {
                    const author = users.find((u) => u.id === ann.authorId);
                    return (
                      <div key={ann.id} className="py-3.5 text-[13px]">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Megaphone className="w-3.5 h-3.5 text-[#5B4AE8] shrink-0" />
                            <p className="font-semibold text-[#111827] truncate">{ann.title}</p>
                          </div>
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                              ann.priority === 'Mendesak'
                                ? 'bg-[#FEF2F2] text-[#DC2626]'
                                : ann.priority === 'Penting'
                                ? 'bg-[#FEF3C7] text-[#B45309]'
                                : 'bg-[#F7F8FC] text-[#6B7280] border border-[#E5E7EB]'
                            }`}
                          >
                            {ann.priority}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#6B7280] mt-1.5 line-clamp-2 leading-relaxed">
                          {ann.content}
                        </p>
                        <p className="text-[11px] text-[#6B7280] mt-1.5">
                          {author?.name || 'Admin'} ·{' '}
                          {formatEventTimestamp(ann.timestamp, eventInfo.timezone)}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>

          {/* 6. Aktivitas Terbaru & Progres Divisi */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-5">
              <CardHeader
                title="Aktivitas Terbaru"
                description="Pembaruan operasional terkini di Event Room."
                icon={<History className="w-4 h-4 text-[#5B4AE8]" />}
              />

              {recentLogs.length === 0 ? (
                <p className="text-[13px] text-[#6B7280] py-8 text-center">
                  Belum ada aktivitas tercatat.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] mt-2">
                  {recentLogs.map((log) => (
                    <div key={log.id} className="py-3 text-[13px] space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#111827] truncate">
                          {log.actorName}
                        </span>
                        <span className="text-[11px] text-[#6B7280] tabular-nums shrink-0">
                          {formatEventTimestamp(log.timestamp, eventInfo.timezone, {
                            includeDate: false,
                            includeTime: true,
                          })}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#374151] leading-snug">
                        <span className="font-medium text-[#5B4AE8]">{log.action}:</span>{' '}
                        {log.details}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader
                title="Progres Divisi & Anggota"
                description="Ringkasan penyelesaian tugas per divisi aktif."
                action={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('team-divisions')}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#5B4AE8] hover:underline cursor-pointer"
                  >
                    Kelola divisi <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                }
              />

              <div className="divide-y divide-[#E5E7EB] text-[13px]">
                {divisions.map((div) => {
                  const divTasks = tasks.filter((t) => t.divisionId === div.id);
                  const doneDivCount = divTasks.filter((t) => t.status === 'Done').length;
                  const percent =
                    divTasks.length > 0 ? Math.round((doneDivCount / divTasks.length) * 100) : 0;
                  const coordinator = users.find((u) => u.id === div.coordinatorId);
                  const memberCount = activeMembers.filter((u) => u.divisionId === div.id).length;

                  return (
                    <div
                      key={div.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 sm:w-1/2 min-w-0">
                        <div className="w-8 h-8 rounded-[10px] bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center shrink-0">
                          <Layers className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#111827] truncate">{div.name}</p>
                          <div className="flex items-center gap-1.5 text-[12px] text-[#6B7280] mt-0.5">
                            <span>{memberCount} anggota</span>
                            <span aria-hidden="true">·</span>
                            {coordinator ? (
                              <span className="inline-flex items-center gap-1 truncate">
                                <UserAvatar name={coordinator.name} size="xs" />
                                <span className="truncate">{coordinator.name}</span>
                              </span>
                            ) : (
                              <span>Koordinator belum ditentukan</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex-1 flex items-center gap-3 sm:max-w-xs">
                        <div className="flex-1 bg-[#F7F8FC] border border-[#E5E7EB] h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              percent === 100 ? 'bg-[#21C7A8]' : 'bg-[#6D5DFB]'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span className="font-mono text-[12px] font-semibold text-[#111827] w-24 text-right tabular-nums shrink-0">
                          {doneDivCount}/{divTasks.length} ({percent}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};
