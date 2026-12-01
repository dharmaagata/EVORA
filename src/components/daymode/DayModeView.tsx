import React, { useEffect, useMemo, useState } from 'react';
import { ShiftConflictItem, useEvent } from '../../context/EventContext';
import {
  AnnouncementAudience,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
  RundownStatus,
  TaskStatus,
} from '../../types';
import {
  doTimeRangesOverlap,
  formatEventTimestamp,
  formatOfficialEventDate,
  getContextualTodayFormatted,
  getCurrentTimezoneTimeString,
  getTimezoneShortLabel,
  timeToMinutes,
} from '../../utils/dateUtils';
import { UserAvatar } from '../common/UserAvatar';
import { Card, CardHeader } from '../common/Card';
import { Button } from '../common/Button';
import {
  IncidentSeverityBadge,
  IncidentStatusBadge,
  RundownStatusBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '../common/StatusBadge';
import { INCIDENT_STATUS_META, TASK_STATUS_META } from '../../styles/tokens';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  Bell,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Clock,
  MapPin,
  Phone,
  Plus,
  Power,
  Radio,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';

interface DayModeViewProps {
  onNavigateTab: (tabId: string) => void;
}

const RUNDOWN_STATUSES: RundownStatus[] = [
  'Akan Datang',
  'Sedang Berlangsung',
  'Selesai',
  'Terlambat',
  'Ditunda',
];

const TASK_STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'Done', 'Blocked'];
const INCIDENT_STATUSES: IncidentStatus[] = ['NEW', 'IN PROGRESS', 'RESOLVED'];

export const DayModeView: React.FC<DayModeViewProps> = ({ onNavigateTab }) => {
  const {
    eventInfo,
    currentUser,
    users,
    divisions,
    tasks,
    rundown,
    incidents,
    announcements,
    operationalUpdates,
    shifts,
    handovers,
    checklists,
    isDayMode,
    canPerform,
    canEditTask,
    hasFinePerm,
    toggleDayMode,
    updateTask,
    updateRundownItem,
    createIncident,
    updateIncidentStatus,
    toggleChecklist,
    createShift,
    createHandover,
    acknowledgeHandover,
    createAnnouncement,
    markAnnouncementRead,
  } = useEvent();

  const canManageCommandCenter = Boolean(
    currentUser &&
      (['event_leader', 'admin', 'division_coordinator'].includes(currentUser.role) ||
        hasFinePerm('manage_rundown') ||
        hasFinePerm('review_urgent') ||
        hasFinePerm('manage_shifts'))
  );

  const [activeInterface, setActiveInterface] = useState<'member' | 'coordinator'>('member');

  useEffect(() => {
    if (!canManageCommandCenter) {
      setActiveInterface('member');
    }
  }, [canManageCommandCenter, currentUser?.id]);

  const [coordinatorTab, setCoordinatorTab] = useState<
    'rundown' | 'incidents' | 'shifts' | 'checklists' | 'broadcasts' | 'team'
  >('rundown');

  // Live clock
  const [currentTimeStr, setCurrentTimeStr] = useState<string>(() =>
    getCurrentTimezoneTimeString(eventInfo?.timezone || 'Asia/Jakarta')
  );
  useEffect(() => {
    const tz = eventInfo?.timezone || 'Asia/Jakarta';
    const updateClock = () => setCurrentTimeStr(getCurrentTimezoneTimeString(tz));
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [eventInfo?.timezone]);

  // Urgent Report modal
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [incidentTitle, setIncidentTitle] = useState('');
  const [incidentDesc, setIncidentDesc] = useState('');
  const [incidentCategory, setIncidentCategory] = useState<IncidentCategory>('Keselamatan / Darurat');
  const [incidentSeverity, setIncidentSeverity] = useState<IncidentSeverity>('High');
  const [incidentLocation, setIncidentLocation] = useState('');

  // Shift Create Modal + Pre-save Overlap Detection (F-10)
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [shiftName, setShiftName] = useState('');
  const [shiftDivId, setShiftDivId] = useState('');
  const [shiftStart, setShiftStart] = useState('08:00');
  const [shiftEnd, setShiftEnd] = useState('12:00');
  const [shiftLocation, setShiftLocation] = useState('');
  const [shiftMemberIds, setShiftMemberIds] = useState<string[]>([]);
  const [confirmOverlapOverride, setConfirmOverlapOverride] = useState(false);
  const [shiftFormError, setShiftFormError] = useState<string | null>(null);
  const [serverOverlapConflicts, setServerOverlapConflicts] = useState<ShiftConflictItem[]>([]);

  // Handover modal
  const [isHandoverModalOpen, setIsHandoverModalOpen] = useState(false);
  const [handoverShiftId, setHandoverShiftId] = useState('');
  const [handoverIncomingId, setHandoverIncomingId] = useState('');
  const [handoverSituation, setHandoverSituation] = useState('');
  const [handoverCompleted, setHandoverCompleted] = useState('');
  const [handoverPending, setHandoverPending] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');

  // Broadcast modal
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastContent, setBroadcastContent] = useState('');
  const [broadcastAudience, setBroadcastAudience] = useState<AnnouncementAudience>('all');
  const [broadcastTargetDiv, setBroadcastTargetDiv] = useState<string>('');
  const [broadcastPriority, setBroadcastPriority] = useState<'Normal' | 'Penting' | 'Mendesak'>(
    'Penting'
  );

  const [teamSearch, setTeamSearch] = useState('');

  const sortedRundown = useMemo(
    () => [...rundown].sort((a, b) => a.order - b.order),
    [rundown]
  );

  // Client-side live overlap preview in shift modal
  const localShiftConflicts = useMemo(() => {
    if (!isShiftModalOpen || shiftMemberIds.length === 0) return [];
    if (timeToMinutes(shiftEnd) <= timeToMinutes(shiftStart)) return [];
    const items: ShiftConflictItem[] = [];
    for (const s of shifts) {
      if (doTimeRangesOverlap(shiftStart, shiftEnd, s.startTime, s.endTime)) {
        for (const mId of shiftMemberIds) {
          if (s.assignedMemberIds.includes(mId)) {
            const u = users.find((x) => x.id === mId);
            items.push({
              memberId: mId,
              memberName: u?.name || mId,
              conflictingShiftId: s.id,
              conflictingShiftName: s.name,
              timeRange: `${s.startTime}–${s.endTime}`,
            });
          }
        }
      }
    }
    return items;
  }, [isShiftModalOpen, shiftMemberIds, shiftStart, shiftEnd, shifts, users]);

  const effectiveConflicts =
    serverOverlapConflicts.length > 0 ? serverOverlapConflicts : localShiftConflicts;

  if (!currentUser || !eventInfo) return null;

  const activeUsers = users.filter((u) => u.membershipStatus === 'active');
  const opsPic = users.find((u) => u.id === eventInfo.opsPicId) || activeUsers[0];
  const tzShort = getTimezoneShortLabel(eventInfo.timezone);

  const canToggleDayMode = canPerform('toggle_day_mode');
  const canManageRundown = canPerform('manage_rundown');
  const canReviewUrgent = canPerform('review_urgent');
  const canViewShifts = canPerform('view_shifts');
  const canManageShifts = canPerform('manage_shifts');
  const canPublishAnnouncement = canPerform('publish_announcement');

  const happeningNow = sortedRundown.find((r) => r.status === 'Sedang Berlangsung') || null;
  const nextSession = sortedRundown.find((r) => r.status === 'Akan Datang') || null;
  const myTasks = tasks.filter(
    (t) => t.picId === currentUser.id || t.supportingMemberIds.includes(currentUser.id)
  );
  const myActiveTasks = myTasks.filter((t) => t.status !== 'Done');
  const myShifts = canViewShifts
    ? shifts.filter((s) => s.assignedMemberIds.includes(currentUser.id))
    : [];
  const openIncidents = incidents.filter((i) => i.status !== 'RESOLVED');

  const isLeaderTier = ['event_leader', 'admin', 'division_coordinator', 'treasurer'].includes(
    currentUser.role
  );
  const visibleActiveAnnouncements = announcements
    .filter((a) => !a.isArchived)
    .filter((a) => {
      if (a.authorId === currentUser.id || a.targetAudience === 'all') return true;
      if (a.targetAudience === 'leaders') return isLeaderTier;
      if (a.targetAudience === 'division') {
        return (
          a.targetDivisionId === currentUser.divisionId ||
          currentUser.role === 'event_leader' ||
          currentUser.role === 'admin'
        );
      }
      return false;
    })
    .slice(0, 5);

  const openShiftModal = () => {
    setShiftName('');
    setShiftDivId(currentUser.divisionId || divisions[0]?.id || '');
    setShiftStart('08:00');
    setShiftEnd('12:00');
    setShiftLocation(eventInfo.venue || '');
    setShiftMemberIds(activeUsers[0]?.id ? [activeUsers[0].id] : []);
    setConfirmOverlapOverride(false);
    setShiftFormError(null);
    setServerOverlapConflicts([]);
    setIsShiftModalOpen(true);
  };

  const openHandoverModal = () => {
    setHandoverShiftId(shifts[0]?.id || '');
    setHandoverIncomingId(activeUsers[1]?.id || activeUsers[0]?.id || '');
    setHandoverSituation('');
    setHandoverCompleted('');
    setHandoverPending('');
    setHandoverNotes('');
    setIsHandoverModalOpen(true);
  };

  const openBroadcastModal = () => {
    setBroadcastTitle('');
    setBroadcastContent('');
    setBroadcastAudience(currentUser.role === 'division_coordinator' ? 'division' : 'all');
    setBroadcastTargetDiv(currentUser.divisionId || divisions[0]?.id || '');
    setBroadcastPriority('Penting');
    setIsBroadcastModalOpen(true);
  };

  const handleReportIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incidentTitle.trim()) return;

    const res = await createIncident({
      title: incidentTitle.trim(),
      description: incidentDesc.trim() || 'Laporan kendala operasional lapangan.',
      category: incidentCategory,
      severity: incidentSeverity,
      location: incidentLocation.trim() || eventInfo.venue,
      reporterId: currentUser.id,
    });

    if (res.ok) {
      setIsHelpModalOpen(false);
      setIncidentTitle('');
      setIncidentDesc('');
      setIncidentLocation('');
    }
  };

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setShiftFormError(null);
    if (!shiftName.trim()) {
      setShiftFormError('Nama shift wajib diisi.');
      return;
    }
    if (timeToMinutes(shiftEnd) <= timeToMinutes(shiftStart)) {
      setShiftFormError('Jam selesai shift harus lebih akhir dari jam mulai.');
      return;
    }

    const res = await createShift(
      {
        shiftNumber: `Shift-${shifts.length + 1}`,
        name: shiftName.trim(),
        divisionId: shiftDivId,
        assignedMemberIds: shiftMemberIds,
        startTime: shiftStart,
        endTime: shiftEnd,
        location: shiftLocation.trim() || eventInfo.venue,
        coordinatorId: currentUser.id,
        responsibilities: ['Koordinasi pos tugas'],
        status: 'Akan Datang',
      },
      confirmOverlapOverride
    );

    if (!res.ok) {
      if (res.conflicts && res.conflicts.length > 0) {
        setServerOverlapConflicts(res.conflicts);
      }
      setShiftFormError(res.error || 'Gagal menyimpan shift.');
      return;
    }

    setIsShiftModalOpen(false);
    setShiftName('');
    setShiftLocation('');
    setConfirmOverlapOverride(false);
    setServerOverlapConflicts([]);
  };

  const handleToggleShiftMember = (uid: string) => {
    setServerOverlapConflicts([]);
    setConfirmOverlapOverride(false);
    setShiftMemberIds((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );
  };

  const handleSubmitHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    const shift = shifts.find((s) => s.id === handoverShiftId);

    await createHandover({
      shiftId: handoverShiftId,
      divisionId: shift ? shift.divisionId : currentUser.divisionId,
      outgoingPicId: currentUser.id,
      incomingPicId: handoverIncomingId || currentUser.id,
      currentSituation: handoverSituation.trim() || 'Operasional berjalan kondusif.',
      tasksCompleted: handoverCompleted ? [handoverCompleted.trim()] : [],
      tasksInProgress: handoverPending ? [handoverPending.trim()] : [],
      unresolvedIssues: [],
      equipmentStatus: 'Perlengkapan pos dalam kondisi lengkap.',
      notesForNextShift: handoverNotes.trim() || 'Lanjutkan pemantauan pos.',
    });

    setIsHandoverModalOpen(false);
  };

  const handleCreateBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastContent.trim()) return;

    const isCoordOnly = currentUser.role === 'division_coordinator';
    const res = await createAnnouncement({
      title: broadcastTitle.trim(),
      content: broadcastContent.trim(),
      targetAudience: isCoordOnly ? 'division' : broadcastAudience,
      targetDivisionId: isCoordOnly
        ? currentUser.divisionId
        : broadcastAudience === 'division'
        ? broadcastTargetDiv
        : 'all',
      authorId: currentUser.id,
      priority: broadcastPriority,
    });

    if (res.ok) {
      setIsBroadcastModalOpen(false);
    }
  };

  return (
    <div
      className={
        activeInterface === 'member'
          ? 'max-w-2xl mx-auto space-y-5 pb-16'
          : 'space-y-6 pb-16'
      }
    >
      {/* Always-visible Quick Action: Laporkan masalah */}
      <button
        type="button"
        onClick={() => setIsHelpModalOpen(true)}
        className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 min-h-[48px] px-4 py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-[14px] shadow-[0_6px_20px_rgba(220,38,38,0.32)] inline-flex items-center gap-2 cursor-pointer evora-transition"
        aria-label="Laporkan masalah"
      >
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>Laporkan masalah</span>
      </button>

      {/* BLOK 1: INFO ACARA */}
      <Card
        className={
          isDayMode
            ? 'border-[#21C7A8] ring-1 ring-[#21C7A8]/30 bg-[#E6F8F4]/30'
            : ''
        }
      >
        <div className="flex flex-col gap-4">
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold ${
                  isDayMode
                    ? 'bg-[#E6F8F4] text-[#0B7F6B] border border-[#21C7A8]/35'
                    : 'bg-[#F7F8FC] text-[#374151] border border-[#E5E7EB]'
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${isDayMode ? 'animate-pulse' : ''}`} />
                {isDayMode ? 'Event Day Mode Aktif' : 'Event Day Mode Siaga'}
              </span>
              <span className="font-mono font-bold text-[15px] text-[#111827] bg-[#F7F8FC] border border-[#E5E7EB] px-3 py-0.5 rounded-[10px] tabular-nums">
                {currentTimeStr}
              </span>
              <span className="text-[13px] text-[#6B7280]">
                {formatOfficialEventDate(eventInfo.eventDate, false)}
              </span>
            </div>

            <h2 className="text-[20px] sm:text-[22px] font-semibold text-[#111827] leading-snug">
              {eventInfo.name}
            </h2>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] text-[#374151]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#0B7F6B] shrink-0" />
                Venue: <strong className="text-[#111827]">{eventInfo.venue}</strong>
              </span>
              {opsPic && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-[#5B4AE8] shrink-0" />
                  <span title="PIC (Person In Charge)">Penanggung jawab Operasional</span>:{' '}
                  <strong className="text-[#111827]">{opsPic.name}</strong> ({opsPic.phone || '-'})
                </span>
              )}
            </div>
            <p className="text-[13px] text-[#6B7280]">
              {getContextualTodayFormatted(eventInfo.timezone)}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <Button
              variant="danger"
              size="lg"
              onClick={() => setIsHelpModalOpen(true)}
              leftIcon={<ShieldAlert className="w-4 h-4" />}
              className="min-h-[44px] flex-1 sm:flex-initial"
            >
              Laporkan masalah
            </Button>

            {canToggleDayMode && (
              <Button
                variant={isDayMode ? 'outline' : 'primary'}
                size="lg"
                onClick={() => toggleDayMode(!isDayMode)}
                leftIcon={<Power className="w-4 h-4" />}
                className="min-h-[44px] flex-1 sm:flex-initial"
              >
                {isDayMode ? 'Akhiri Day Mode' : 'Aktifkan Day Mode'}
              </Button>
            )}
          </div>
        </div>

        {/* Sub-Interface Switcher */}
        <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 bg-[#F7F8FC] border border-[#E5E7EB] p-1 rounded-[12px] self-start">
            <button
              type="button"
              onClick={() => setActiveInterface('member')}
              className={`min-h-[44px] px-3.5 py-2 rounded-[10px] text-[13px] font-semibold cursor-pointer evora-transition ${
                activeInterface === 'member'
                  ? 'bg-[#6D5DFB] text-white shadow-xs'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Tampilan Lapangan (6 Blok)
            </button>
            {canManageCommandCenter && (
              <button
                type="button"
                onClick={() => setActiveInterface('coordinator')}
                className={`min-h-[44px] px-3.5 py-2 rounded-[10px] text-[13px] font-semibold cursor-pointer evora-transition ${
                  activeInterface === 'coordinator'
                    ? 'bg-[#6D5DFB] text-white shadow-xs'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                Panel Koordinator
              </button>
            )}
          </div>

          <div className="text-[13px] text-[#6B7280]">
            Bertugas sebagai <strong className="text-[#111827]">{currentUser.name}</strong> ·{' '}
            {divisions.find((d) => d.id === currentUser.divisionId)?.name || currentUser.roleTitle}
          </div>
        </div>
      </Card>

      {/* BLOK 2: RUNDOWN (SEKARANG DAN BERIKUTNYA) */}
      <div className="space-y-5">
        <div
          className={
            activeInterface === 'member'
              ? 'space-y-4'
              : 'grid grid-cols-1 md:grid-cols-2 gap-4'
          }
        >
          <Card
            className={
              happeningNow
                ? 'border-[#6D5DFB] ring-1 ring-[#6D5DFB]/20 bg-[#EFEDFF]/35'
                : ''
            }
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 bg-[#6D5DFB] text-white px-3 py-1 rounded-full text-[12px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                Rundown Sekarang
              </span>
              <span className="font-mono text-[15px] font-bold text-[#111827] tabular-nums">
                {happeningNow ? `${happeningNow.startTime}–${happeningNow.endTime} ${tzShort}` : '-'}
              </span>
            </div>
            <p className="text-[18px] font-semibold text-[#111827] leading-snug">
              {happeningNow ? happeningNow.title : 'Belum ada sesi berlangsung'}
            </p>
            <p className="text-[15px] text-[#374151] mt-1.5">
              {happeningNow
                ? `${happeningNow.location} · Penanggung jawab: ${
                    users.find((u) => u.id === happeningNow.picId)?.name || '-'
                  }`
                : 'Koordinator dapat menandai sesi berlangsung di Panel Koordinator.'}
            </p>
          </Card>

          <Card className="border-[#21C7A8]/50 bg-[#E6F8F4]/35">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-[12px] font-semibold bg-[#E6F8F4] text-[#0B7F6B] border border-[#21C7A8]/35">
                Rundown Berikutnya
              </span>
              <span className="font-mono text-[15px] font-bold text-[#111827] tabular-nums">
                {nextSession ? `${nextSession.startTime}–${nextSession.endTime} ${tzShort}` : '-'}
              </span>
            </div>
            <p className="text-[18px] font-semibold text-[#111827] leading-snug">
              {nextSession ? nextSession.title : 'Tidak ada sesi terjadwal berikutnya'}
            </p>
            <p className="text-[15px] text-[#374151] mt-1.5">
              {nextSession
                ? `${nextSession.location} · Penanggung jawab: ${
                    users.find((u) => u.id === nextSession.picId)?.name || '-'
                  }`
                : 'Semua sesi pada jadwal telah selesai atau belum ditambahkan.'}
            </p>
          </Card>
        </div>

        {/* MOBILE-FIRST SINGLE-COLUMN 6-BLOCK FIELD VIEW (BLOCKS 3, 4, 5, 6) */}
        {activeInterface === 'member' && (
          <div className="space-y-5">
            {/* BLOK 3: SHIFT SAYA */}
            {canViewShifts && (
              <Card>
                <CardHeader
                  title="Shift Saya"
                  description="Jadwal pos bertugas dan catatan serah terima hari ini."
                  icon={
                    <div className="w-9 h-9 rounded-full bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center">
                      <Clock className="w-4 h-4" />
                    </div>
                  }
                  action={
                    eventInfo.modules.shifts ? (
                      <Button
                        variant="secondary"
                        size="md"
                        onClick={openHandoverModal}
                        leftIcon={<ArrowRightLeft className="w-4 h-4" />}
                        className="min-h-[44px]"
                      >
                        Serah Terima
                      </Button>
                    ) : undefined
                  }
                />

                {!eventInfo.modules.shifts ? (
                  <p className="text-[15px] text-[#6B7280] pt-4">
                    Modul shift dinonaktifkan di Pengaturan.
                  </p>
                ) : myShifts.length === 0 ? (
                  <p className="text-[15px] text-[#6B7280] pt-4">
                    Kamu tidak memiliki jadwal shift khusus hari ini.
                  </p>
                ) : (
                  <div className="space-y-3 pt-4">
                    {myShifts.map((s) => (
                      <div
                        key={s.id}
                        className="p-4 rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FC] space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[16px] font-semibold text-[#111827]">{s.name}</span>
                          <span className="font-mono text-[14px] font-bold text-[#0B7F6B] tabular-nums">
                            {s.startTime}–{s.endTime} {tzShort}
                          </span>
                        </div>
                        <p className="text-[14px] text-[#374151]">
                          Pos: <strong>{s.location}</strong> · Status: <strong>{s.status}</strong>
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {/* BLOK 4: SOROTAN TUGAS */}
            <Card>
              <CardHeader
                title={`Sorotan Tugas (${myActiveTasks.length} aktif)`}
                icon={
                  <div className="w-9 h-9 rounded-full bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center">
                    <CheckSquare className="w-4 h-4" />
                  </div>
                }
                action={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('tasks')}
                    className="min-h-[44px] inline-flex items-center gap-1 text-[13px] font-semibold text-[#5B4AE8] hover:underline cursor-pointer"
                  >
                    Semua tugas <ArrowRight className="w-4 h-4" />
                  </button>
                }
              />

              {myTasks.length === 0 ? (
                <p className="text-[15px] text-[#6B7280] py-6 text-center">
                  Belum ada tugas yang ditugaskan kepada kamu saat ini.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB]">
                  {myTasks.map((task) => {
                    const editable = canEditTask(task);
                    return (
                      <div key={task.id} className="py-4 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p className="font-semibold text-[#111827] text-[16px] leading-snug">
                              {task.title}
                            </p>
                            {task.description && (
                              <p className="text-[14px] text-[#374151] leading-relaxed">
                                {task.description}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <TaskPriorityBadge priority={task.priority} />
                              <span className="text-[13px] text-[#6B7280] font-mono tabular-nums">
                                Tenggat: {task.deadline || '-'}
                              </span>
                            </div>
                          </div>

                          {editable ? (
                            <select
                              aria-label={`Status tugas ${task.title}`}
                              value={task.status}
                              onChange={(e) =>
                                updateTask(task.id, { status: e.target.value as TaskStatus })
                              }
                              className={`min-h-[44px] text-[13px] font-semibold px-3 py-2 rounded-[12px] border cursor-pointer shrink-0 ${TASK_STATUS_META[task.status].bgClass} ${TASK_STATUS_META[task.status].textClass} ${TASK_STATUS_META[task.status].borderClass}`}
                            >
                              {TASK_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {TASK_STATUS_META[s].label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <TaskStatusBadge status={task.status} />
                          )}
                        </div>

                        {task.checklist.length > 0 && (
                          <div className="space-y-2">
                            {task.checklist.map((item) => (
                              <label
                                key={item.id}
                                className="min-h-[44px] flex items-center gap-3 p-3 rounded-[12px] bg-[#F7F8FC] border border-[#E5E7EB] cursor-pointer text-[14px]"
                              >
                                <input
                                  type="checkbox"
                                  checked={item.completed}
                                  disabled={!editable}
                                  onChange={() => {
                                    const updated = task.checklist.map((c) =>
                                      c.id === item.id ? { ...c, completed: !c.completed } : c
                                    );
                                    updateTask(task.id, { checklist: updated });
                                  }}
                                  className="h-5 w-5 rounded border-[#E5E7EB] text-[#6D5DFB] focus:ring-[#6D5DFB]"
                                />
                                <span
                                  className={
                                    item.completed
                                      ? 'line-through text-[#6B7280]'
                                      : 'text-[#111827] font-medium'
                                  }
                                >
                                  {item.title}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* BLOK 5: UPDATE OPERASIONAL */}
            <Card>
              <CardHeader
                title="Update Operasional"
                description="Apa yang berubah di jadwal, tugas, dan shift."
                icon={
                  <div className="w-9 h-9 rounded-full bg-[#E6F8F4] text-[#0B7F6B] flex items-center justify-center">
                    <Activity className="w-4 h-4" />
                  </div>
                }
                action={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('comm-updates')}
                    className="min-h-[44px] inline-flex items-center gap-1 text-[13px] font-semibold text-[#0B7F6B] hover:underline cursor-pointer"
                  >
                    Lihat semua <ArrowRight className="w-4 h-4" />
                  </button>
                }
              />

              {operationalUpdates.length === 0 ? (
                <p className="text-[14px] text-[#6B7280] py-4 text-center">
                  Belum ada perubahan operasional terbaru.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] text-[14px]">
                  {operationalUpdates.slice(0, 5).map((up) => (
                    <div key={up.id} className="py-3.5 flex items-start justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#E6F8F4] text-[#0B7F6B] font-semibold text-[11px]">
                            {up.category}
                          </span>
                          <span className="font-semibold text-[#111827]">{up.title}</span>
                        </div>
                        <p className="text-[#374151] text-[13px]">{up.summary}</p>
                      </div>
                      <span className="text-[12px] text-[#6B7280] shrink-0">{up.actorName}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* BLOK 6: PENGUMUMAN DAN MENDESAK */}
            <Card>
              <CardHeader
                title="Pengumuman dan Mendesak"
                description="Informasi penting seluruh tim dan laporan insiden aktif."
                icon={
                  <div className="w-9 h-9 rounded-full bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center">
                    <Bell className="w-4 h-4" />
                  </div>
                }
                action={
                  <button
                    type="button"
                    onClick={() => onNavigateTab('comm-urgent')}
                    className="min-h-[44px] inline-flex items-center gap-1 text-[13px] font-semibold text-[#5B4AE8] hover:underline cursor-pointer"
                  >
                    Pusat komunikasi <ArrowRight className="w-4 h-4" />
                  </button>
                }
              />

              <div className="mt-3 p-3.5 rounded-[12px] bg-[#FEF3C7] border border-[#B45309]/25 text-[#374151] text-[13px] leading-relaxed">
                EVORA mendukung koordinasi internal. Dalam keadaan darurat sungguhan, hubungi petugas di lokasi atau layanan darurat secara langsung.
              </div>

              {openIncidents.length > 0 && (
                <div className="mt-4 p-4 rounded-[12px] bg-[#FEF2F2] border border-[#DC2626]/25 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#DC2626] inline-flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" />
                      {openIncidents.length} Laporan Situasi Mendesak Aktif
                    </span>
                    <IncidentStatusBadge status={openIncidents[0].status} />
                  </div>
                  <p className="text-[15px] font-semibold text-[#111827]">
                    {openIncidents[0].code}: {openIncidents[0].title}
                  </p>
                  <p className="text-[13px] text-[#374151]">
                    Lokasi: {openIncidents[0].location}
                  </p>
                </div>
              )}

              <div className="divide-y divide-[#E5E7EB] text-[14px] mt-3">
                {visibleActiveAnnouncements.length === 0 ? (
                  <p className="text-[14px] text-[#6B7280] py-4 text-center">
                    Belum ada pengumuman aktif saat ini.
                  </p>
                ) : (
                  visibleActiveAnnouncements.map((ann) => {
                    const isRead = ann.readByIds.includes(currentUser.id);
                    return (
                      <div
                        key={ann.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                                ann.priority === 'Mendesak'
                                  ? 'bg-[#FEF2F2] text-[#DC2626]'
                                  : ann.priority === 'Penting'
                                  ? 'bg-[#FEF3C7] text-[#B45309]'
                                  : 'bg-[#F7F8FC] text-[#6B7280]'
                              }`}
                            >
                              {ann.priority}
                            </span>
                            <span className="font-semibold text-[15px] text-[#111827]">{ann.title}</span>
                          </div>
                          <p className="text-[#374151] text-[14px] mt-1 leading-relaxed">{ann.content}</p>
                          <p className="text-[12px] text-[#6B7280] mt-1">
                            {formatEventTimestamp(ann.timestamp, eventInfo.timezone)}
                          </p>
                        </div>
                        {!isRead && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => markAnnouncementRead(ann.id)}
                            className="min-h-[44px] self-start shrink-0"
                          >
                            Tandai Dibaca
                          </Button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>
        )}

        {/* COORDINATOR COMMAND CENTER */}
        {activeInterface === 'coordinator' && canManageCommandCenter && (
          <div className="space-y-5">
            {/* Coordinator Navigation Tabs */}
            <Card padding="sm">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'rundown', label: 'Live Rundown' },
                  {
                    id: 'incidents',
                    label: `Laporan Mendesak (${openIncidents.length})`,
                  },
                  ...(eventInfo.modules.shifts && canViewShifts
                    ? [{ id: 'shifts', label: 'Shift & Handover' }]
                    : []),
                  ...(eventInfo.modules.checklists
                    ? [
                        {
                          id: 'checklists',
                          label: `Kesiapan (${checklists.filter((c) => c.status === 'Selesai').length}/${checklists.length})`,
                        },
                      ]
                    : []),
                  { id: 'broadcasts', label: 'Broadcast' },
                  { id: 'team', label: 'Direktori Tim' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setCoordinatorTab(tab.id as typeof coordinatorTab)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-[10px] text-xs font-medium cursor-pointer evora-transition ${
                      coordinatorTab === tab.id
                        ? 'bg-[#6D5DFB] text-white font-semibold shadow-xs'
                        : 'text-[#6B7280] hover:bg-[#F7F8FC] hover:text-[#111827]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </Card>

            {/* 1. LIVE RUNDOWN */}
            {coordinatorTab === 'rundown' && (
              <Card className="space-y-4">
                <CardHeader
                  title={`Kontrol Live Rundown (${tzShort})`}
                  description='Perbarui status sesi saat acara berlangsung. Sesi "Sedang Berlangsung" tampil dengan status Sekarang.'
                  icon={<CalendarDays className="w-5 h-5 text-[#6D5DFB]" />}
                />

                <div className="space-y-3">
                  {sortedRundown.map((item) => {
                    const isCurrent = item.status === 'Sedang Berlangsung';
                    const pic = users.find((u) => u.id === item.picId);
                    const div = divisions.find((d) => d.id === item.divisionId);

                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-[12px] border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isCurrent
                            ? 'border-[#6D5DFB] bg-[#6D5DFB]/[0.04]'
                            : 'border-[#E5E7EB] bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-start sm:items-center gap-3 text-xs">
                          <RundownStatusBadge status={item.status} />
                          <span className="font-mono font-bold text-[#111827] tabular-nums shrink-0">
                            {item.startTime}–{item.endTime}
                          </span>
                          <div>
                            <p className="font-semibold text-[14px] text-[#111827]">{item.title}</p>
                            <p className="text-[#6B7280] mt-0.5">
                              {item.location} · Penanggung jawab: {pic?.name || '-'} · {div?.name || '-'}
                            </p>
                          </div>
                        </div>

                        <select
                          aria-label={`Ubah status sesi ${item.title}`}
                          value={item.status}
                          disabled={!canManageRundown}
                          onChange={(e) =>
                            updateRundownItem(item.id, { status: e.target.value as RundownStatus })
                          }
                          className="evora-input w-auto min-h-[44px] text-xs font-semibold py-2 px-3 disabled:opacity-60 self-end sm:self-center"
                        >
                          {RUNDOWN_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* 2. URGENT REPORTS */}
            {coordinatorTab === 'incidents' && (
              <div className="space-y-4">
                <div className="p-4 rounded-[14px] bg-[#FEF3C7] border border-[#B45309]/25 text-[#374151] text-xs leading-relaxed">
                  EVORA mendukung koordinasi internal. Dalam keadaan darurat sungguhan, hubungi petugas di lokasi atau layanan darurat secara langsung.
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-[16px] text-[#111827]">
                      Laporan Situasi Mendesak Lapangan
                    </h3>
                    <p className="text-xs text-[#6B7280]">
                      Alur status: Baru → Diproses → Selesai.
                    </p>
                  </div>
                  <Button
                    variant="danger"
                    size="md"
                    onClick={() => setIsHelpModalOpen(true)}
                    leftIcon={<Plus className="w-4 h-4" />}
                    className="min-h-[44px]"
                  >
                    Laporkan masalah
                  </Button>
                </div>

                {incidents.map((inc) => {
                  const reporter = users.find((u) => u.id === inc.reporterId);
                  return (
                    <Card
                      key={inc.id}
                      className={`text-xs space-y-2 ${
                        inc.status !== 'RESOLVED' && inc.severity === 'Critical'
                          ? 'border-[#DC2626]/40 ring-1 ring-[#DC2626]/15'
                          : ''
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <IncidentStatusBadge status={inc.status} />
                            <IncidentSeverityBadge severity={inc.severity} />
                            <span className="font-mono font-semibold text-[#111827]">
                              {inc.code}
                            </span>
                            <span className="text-[#6B7280]">· {inc.category}</span>
                            <span className="text-[#6B7280]">
                              · {formatEventTimestamp(inc.timestamp, eventInfo.timezone)}
                            </span>
                          </div>

                          <h4 className="text-[15px] font-semibold text-[#111827]">{inc.title}</h4>
                          <p className="text-[13px] text-[#374151] leading-relaxed">
                            {inc.description}
                          </p>
                          <p className="text-[#6B7280] pt-0.5">
                            Lokasi: <strong className="text-[#111827]">{inc.location}</strong> · Pelapor:{' '}
                            <strong className="text-[#111827]">{reporter?.name || '-'}</strong>
                          </p>

                          {inc.resolutionNotes && (
                            <p className="text-[#0B7F6B] bg-[#E6F8F4] p-2.5 rounded-[10px] border border-[#21C7A8]/35 mt-1 font-medium">
                              <strong>Catatan Penanganan:</strong> {inc.resolutionNotes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 shrink-0 min-w-[200px]">
                          <select
                            aria-label={`Status laporan ${inc.code}`}
                            value={inc.status}
                            disabled={!canReviewUrgent}
                            onChange={(e) =>
                              updateIncidentStatus(
                                inc.id,
                                e.target.value as IncidentStatus,
                                inc.resolutionNotes || 'Diperbarui melalui Panel Koordinator',
                                inc.responderId
                              )
                            }
                            className="evora-input min-h-[44px] font-semibold disabled:opacity-60"
                          >
                            {INCIDENT_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {INCIDENT_STATUS_META[st].label}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label={`Responder laporan ${inc.code}`}
                            value={inc.responderId || ''}
                            disabled={!canReviewUrgent}
                            onChange={(e) => {
                              if (e.target.value) {
                                updateIncidentStatus(
                                  inc.id,
                                  inc.status === 'NEW' ? 'IN PROGRESS' : inc.status,
                                  inc.resolutionNotes,
                                  e.target.value
                                );
                              }
                            }}
                            className="evora-input min-h-[44px] disabled:opacity-60"
                          >
                            <option value="">Tugaskan Responder...</option>
                            {activeUsers.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}

            {/* 3. SHIFTS & HANDOVERS (F-10) */}
            {coordinatorTab === 'shifts' && canViewShifts && (
              <div className="space-y-5">
                <Card className="space-y-4">
                  <CardHeader
                    title="Serah Terima Shift"
                    description="Verifikasi catatan pergantian tugas antar shift."
                    action={
                      <Button
                        variant="primary"
                        size="md"
                        onClick={openHandoverModal}
                        leftIcon={<Plus className="w-4 h-4" />}
                        className="min-h-[44px]"
                      >
                        Buat Serah Terima
                      </Button>
                    }
                  />

                  <div className="space-y-3 text-xs">
                    {handovers.map((h) => {
                      const outgoing = users.find((u) => u.id === h.outgoingPicId);
                      const incoming = users.find((u) => u.id === h.incomingPicId);
                      const shift = shifts.find((s) => s.id === h.shiftId);

                      return (
                        <div
                          key={h.id}
                          className="p-4 rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FC]/60 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#111827] text-[14px]">
                              {shift?.name || 'Serah Terima Shift'}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                h.status === 'Diterima'
                                  ? 'bg-[#E6F8F4] text-[#0B7F6B]'
                                  : 'bg-[#FEF3C7] text-[#B45309]'
                              }`}
                            >
                              {h.status}
                            </span>
                          </div>
                          <p className="text-[#374151]">
                            Dari <strong className="text-[#111827]">{outgoing?.name || '-'}</strong>{' '}
                            → Ke <strong className="text-[#111827]">{incoming?.name || '-'}</strong>
                          </p>
                          <div className="p-3 rounded-[10px] bg-white border border-[#E5E7EB] space-y-1 text-[#374151]">
                            <p>
                              <strong className="text-[#111827]">Situasi:</strong> {h.currentSituation}
                            </p>
                            <p>
                              <strong className="text-[#111827]">Alat:</strong> {h.equipmentStatus}
                            </p>
                            <p>
                              <strong className="text-[#111827]">Catatan:</strong> {h.notesForNextShift}
                            </p>
                          </div>

                          {h.status !== 'Diterima' && (
                            <div className="flex justify-end">
                              <Button
                                variant="secondary"
                                size="md"
                                onClick={() => acknowledgeHandover(h.id)}
                                leftIcon={<CheckCircle2 className="w-4 h-4" />}
                                className="min-h-[44px]"
                              >
                                Verifikasi & Terima
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>

                <Card className="space-y-4">
                  <CardHeader
                    title="Roster Shift Panitia"
                    action={
                      canManageShifts ? (
                        <Button
                          variant="outline"
                          size="md"
                          onClick={openShiftModal}
                          leftIcon={<Plus className="w-4 h-4" />}
                          className="min-h-[44px]"
                        >
                          Tambah Shift
                        </Button>
                      ) : undefined
                    }
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    {shifts.map((s) => {
                      const div = divisions.find((d) => d.id === s.divisionId);
                      const members = s.assignedMemberIds
                        .map((id) => users.find((u) => u.id === id)?.name)
                        .filter(Boolean)
                        .join(', ');

                      return (
                        <div
                          key={s.id}
                          className="p-4 rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FC]/40 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[14px] text-[#111827]">
                              {s.name}
                            </span>
                            <span className="font-mono font-semibold text-[#6D5DFB] tabular-nums shrink-0">
                              {s.startTime}–{s.endTime}
                            </span>
                          </div>
                          <p className="text-[#6B7280]">
                            {s.location} · {div?.name || '-'}
                          </p>
                          <p className="text-[#111827] pt-1">
                            Petugas: <strong>{members || '-'}</strong>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </div>
            )}

            {/* 4. CHECKLISTS */}
            {coordinatorTab === 'checklists' && (
              <Card className="space-y-4">
                <CardHeader
                  title="Checklist Kesiapan Fasilitas"
                  description="Verifikasi kesiapan teknis, keamanan, dan registrasi sebelum sesi dimulai."
                  action={
                    <span className="text-xs font-mono font-semibold text-[#0B7F6B] bg-[#E6F8F4] px-3 py-1 rounded-full tabular-nums">
                      {checklists.filter((c) => c.status === 'Selesai').length}/{checklists.length} siap
                    </span>
                  }
                />

                <div className="divide-y divide-[#E5E7EB] text-[13px]">
                  {checklists.map((chk) => {
                    const pic = users.find((u) => u.id === chk.picId);
                    const isDone = chk.status === 'Selesai';
                    return (
                      <div key={chk.id} className="py-3 flex items-start justify-between gap-3">
                        <label className="min-h-[44px] flex items-start gap-3 cursor-pointer flex-1 py-1">
                          <input
                            type="checkbox"
                            checked={isDone}
                            onChange={() => toggleChecklist(chk.id)}
                            className="mt-0.5 h-5 w-5 rounded border-[#E5E7EB] text-[#6D5DFB] focus:ring-[#6D5DFB]"
                          />
                          <div>
                            <span
                              className={`font-medium ${
                                isDone ? 'line-through text-[#6B7280]' : 'text-[#111827]'
                              }`}
                            >
                              {chk.title}
                            </span>
                            {chk.isCritical && (
                              <span className="ml-2 px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#DC2626] text-[11px] font-semibold">
                                Kritis
                              </span>
                            )}
                            <p className="text-xs text-[#6B7280] mt-0.5">
                              {chk.category} · {chk.location} · Penanggung jawab: {pic?.name || '-'}
                            </p>
                          </div>
                        </label>
                        {isDone && chk.completedBy && (
                          <span className="text-xs font-semibold text-[#0B7F6B] shrink-0 pt-1">
                            {chk.completedBy}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* 5. BROADCASTS */}
            {coordinatorTab === 'broadcasts' && (
              <Card className="space-y-4">
                <CardHeader
                  title="Broadcast Lapangan"
                  description="Kirim pengumuman cepat ke seluruh panitia atau divisi tertentu."
                  action={
                    canPublishAnnouncement ? (
                      <Button
                        variant="primary"
                        size="md"
                        onClick={openBroadcastModal}
                        leftIcon={<Plus className="w-4 h-4" />}
                        className="min-h-[44px]"
                      >
                        Kirim Broadcast
                      </Button>
                    ) : undefined
                  }
                />

                <div className="divide-y divide-[#E5E7EB] text-[13px]">
                  {visibleActiveAnnouncements.map((ann) => (
                    <div key={ann.id} className="py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#111827]">{ann.title}</span>
                        <span className="text-xs text-[#6B7280]">
                          {formatEventTimestamp(ann.timestamp, eventInfo.timezone)}
                        </span>
                      </div>
                      <p className="text-[#374151] text-xs mt-1 leading-relaxed">{ann.content}</p>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* 6. TEAM DIRECTORY */}
            {coordinatorTab === 'team' && (
              <Card className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h3 className="font-semibold text-[18px] text-[#111827]">
                    Direktori Kontak Panitia
                  </h3>
                  <div className="relative min-w-[220px]">
                    <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      aria-label="Cari kontak panitia"
                      placeholder="Cari nama atau divisi..."
                      value={teamSearch}
                      onChange={(e) => setTeamSearch(e.target.value)}
                      className="evora-input pl-9 pr-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {activeUsers
                    .filter((u) => {
                      if (!teamSearch) return true;
                      const q = teamSearch.toLowerCase();
                      const divName = divisions.find((d) => d.id === u.divisionId)?.name || '';
                      return (
                        u.name.toLowerCase().includes(q) ||
                        u.roleTitle.toLowerCase().includes(q) ||
                        divName.toLowerCase().includes(q)
                      );
                    })
                    .map((u) => (
                      <div
                        key={u.id}
                        className="p-3.5 rounded-[12px] border border-[#E5E7EB] flex items-start gap-3 bg-[#F7F8FC]/40"
                      >
                        <UserAvatar name={u.name} size="md" />
                        <div className="min-w-0">
                          <p className="font-semibold text-[13px] text-[#111827] truncate">
                            {u.name}
                          </p>
                          <p className="text-xs text-[#374151] truncate">{u.roleTitle}</p>
                          <p className="text-[11px] text-[#6B7280] truncate">
                            {divisions.find((d) => d.id === u.divisionId)?.name || '-'}
                          </p>
                          <p className="text-xs font-mono text-[#111827] mt-1.5 flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-[#5B4AE8]" />
                            {u.phone || '-'}
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              </Card>
            )}
          </div>
        )}
      </div>

      {/* Report Urgent Modal */}
      {isHelpModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="evora-card max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E5E7EB]">
              <h3 className="font-semibold text-[18px] text-[#111827]">
                Laporkan Situasi Mendesak
              </h3>
              <button
                onClick={() => setIsHelpModalOpen(false)}
                aria-label="Tutup modal laporan"
                className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[8px] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReportIncident} className="mt-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-[12px] bg-[#FEF3C7] border border-[#B45309]/25 text-[#374151] text-[12px]">
                EVORA mendukung koordinasi internal. Dalam keadaan darurat sungguhan, hubungi petugas di lokasi atau layanan darurat secara langsung.
              </div>
              <div>
                <label htmlFor="dm-inc-title" className="font-medium text-[#111827] block mb-1">
                  Judul Kendala *
                </label>
                <input
                  id="dm-inc-title"
                  type="text"
                  value={incidentTitle}
                  onChange={(e) => setIncidentTitle(e.target.value)}
                  required
                  placeholder="Contoh: Proyektor ruang workshop B mati mendadak"
                  className="evora-input"
                />
              </div>
              <div>
                <label htmlFor="dm-inc-desc" className="font-medium text-[#111827] block mb-1">
                  Kronologi Singkat
                </label>
                <textarea
                  id="dm-inc-desc"
                  rows={3}
                  value={incidentDesc}
                  onChange={(e) => setIncidentDesc(e.target.value)}
                  className="evora-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dm-inc-cat" className="font-medium text-[#111827] block mb-1">
                    Kategori
                  </label>
                  <select
                    id="dm-inc-cat"
                    value={incidentCategory}
                    onChange={(e) => setIncidentCategory(e.target.value as IncidentCategory)}
                    className="evora-input"
                  >
                    <option value="Keselamatan / Darurat">Keselamatan / Darurat</option>
                    <option value="Teknis">Teknis</option>
                    <option value="Perlengkapan">Perlengkapan</option>
                    <option value="Acara">Acara</option>
                    <option value="Registrasi">Registrasi</option>
                    <option value="Konsumsi">Konsumsi</option>
                    <option value="Peserta">Peserta</option>
                    <option value="Keamanan">Keamanan</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="dm-inc-sev" className="font-medium text-[#111827] block mb-1">
                    Tingkat Urgensi
                  </label>
                  <select
                    id="dm-inc-sev"
                    value={incidentSeverity}
                    onChange={(e) => setIncidentSeverity(e.target.value as IncidentSeverity)}
                    className="evora-input"
                  >
                    <option value="Low">Rendah</option>
                    <option value="Medium">Sedang</option>
                    <option value="High">Tinggi</option>
                    <option value="Critical">Kritis</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="dm-inc-loc" className="font-medium text-[#111827] block mb-1">
                  Lokasi Kejadian (Teks bebas) *
                </label>
                <input
                  id="dm-inc-loc"
                  type="text"
                  value={incidentLocation}
                  onChange={(e) => setIncidentLocation(e.target.value)}
                  required
                  placeholder="Contoh: Auditorium Utama, Pintu Timur"
                  className="evora-input"
                />
              </div>
              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsHelpModalOpen(false)} className="min-h-[44px]">
                  Batal
                </Button>
                <Button type="submit" variant="danger" className="min-h-[44px]">
                  Kirim Laporan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Shift Modal with Pre-Save Overlap Detection & Intentional Override (F-10) */}
      {isShiftModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="evora-card max-w-lg w-full p-6 my-auto max-h-[92vh] flex flex-col text-xs">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E5E7EB]">
              <h3 className="font-semibold text-[18px] text-[#111827]">Tambah Jadwal Shift</h3>
              <button
                onClick={() => setIsShiftModalOpen(false)}
                aria-label="Tutup modal shift"
                className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[8px] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateShift} className="mt-4 space-y-3 overflow-y-auto flex-1 pr-1">
              {shiftFormError && (
                <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[#DC2626]">
                  {shiftFormError}
                </div>
              )}

              <div>
                <label htmlFor="sh-name" className="font-medium text-[#111827] block mb-1">
                  Nama Shift
                </label>
                <input
                  id="sh-name"
                  type="text"
                  value={shiftName}
                  onChange={(e) => setShiftName(e.target.value)}
                  required
                  placeholder="Contoh: Shift Siang Meja Informasi"
                  className="evora-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="sh-start" className="font-medium text-[#111827] block mb-1">
                    Mulai
                  </label>
                  <input
                    id="sh-start"
                    type="time"
                    value={shiftStart}
                    onChange={(e) => {
                      setShiftStart(e.target.value);
                      setConfirmOverlapOverride(false);
                      setServerOverlapConflicts([]);
                    }}
                    className="evora-input font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="sh-end" className="font-medium text-[#111827] block mb-1">
                    Selesai
                  </label>
                  <input
                    id="sh-end"
                    type="time"
                    value={shiftEnd}
                    onChange={(e) => {
                      setShiftEnd(e.target.value);
                      setConfirmOverlapOverride(false);
                      setServerOverlapConflicts([]);
                    }}
                    className="evora-input font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="sh-div" className="font-medium text-[#111827] block mb-1">
                    Divisi
                  </label>
                  <select
                    id="sh-div"
                    value={shiftDivId}
                    onChange={(e) => setShiftDivId(e.target.value)}
                    className="evora-input"
                  >
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sh-loc" className="font-medium text-[#111827] block mb-1">
                    Lokasi Pos
                  </label>
                  <input
                    id="sh-loc"
                    type="text"
                    value={shiftLocation}
                    onChange={(e) => setShiftLocation(e.target.value)}
                    required
                    className="evora-input"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-[#111827] block mb-1">
                  Pilih Petugas Shift ({shiftMemberIds.length} dipilih)
                </label>
                <div className="max-h-36 overflow-y-auto border border-[#E5E7EB] rounded-[12px] divide-y divide-[#E5E7EB]">
                  {activeUsers
                    .filter((u) => u.role !== 'treasurer')
                    .map((u) => (
                      <label
                        key={u.id}
                        className="flex items-center justify-between px-3 py-2.5 hover:bg-[#F7F8FC] cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={shiftMemberIds.includes(u.id)}
                            onChange={() => handleToggleShiftMember(u.id)}
                            className="h-4 w-4 rounded border-[#E5E7EB] text-[#6D5DFB]"
                          />
                          <span className="font-medium text-[#111827]">{u.name}</span>
                        </div>
                        <span className="text-[11px] text-[#6B7280]">{u.roleTitle}</span>
                      </label>
                    ))}
                </div>
              </div>

              {effectiveConflicts.length > 0 && (
                <div className="p-3.5 rounded-[12px] bg-[#FEF3C7] border border-[#B45309]/30 text-[#111827] space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#B45309]">Peringatan Bentrok Jadwal Shift Terdeteksi</p>
                      <ul className="list-disc list-inside text-[11px] text-[#374151] mt-1 space-y-0.5">
                        {effectiveConflicts.map((c, idx) => (
                          <li key={idx}>
                            <strong>{c.memberName}</strong> sudah terjadwal di{' '}
                            <strong>{c.conflictingShiftName}</strong> ({c.timeRange}).
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 pt-2 border-t border-[#B45309]/20 cursor-pointer font-semibold text-[#111827]">
                    <input
                      type="checkbox"
                      checked={confirmOverlapOverride}
                      onChange={(e) => setConfirmOverlapOverride(e.target.checked)}
                      className="h-4 w-4 rounded border-[#B45309]/40 text-[#B45309]"
                    />
                    Saya mengerti dan konfirmasi simpan shift dengan abaikan bentrok
                  </label>
                </div>
              )}

              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsShiftModalOpen(false)}>
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={effectiveConflicts.length > 0 && !confirmOverlapOverride}
                >
                  {effectiveConflicts.length > 0 && confirmOverlapOverride
                    ? 'Tetap simpan'
                    : 'Simpan Shift'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Handover Modal */}
      {isHandoverModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="evora-card max-w-lg w-full p-6 text-xs">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E5E7EB]">
              <h3 className="font-semibold text-[18px] text-[#111827]">Serah Terima Shift</h3>
              <button
                onClick={() => setIsHandoverModalOpen(false)}
                aria-label="Tutup modal serah terima"
                className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[8px] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitHandover} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ho-shift" className="font-medium text-[#111827] block mb-1">
                    Shift
                  </label>
                  <select
                    id="ho-shift"
                    value={handoverShiftId}
                    onChange={(e) => setHandoverShiftId(e.target.value)}
                    className="evora-input"
                  >
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.startTime}–{s.endTime})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ho-rec" className="font-medium text-[#111827] block mb-1">
                    Penerima Shift
                  </label>
                  <select
                    id="ho-rec"
                    value={handoverIncomingId}
                    onChange={(e) => setHandoverIncomingId(e.target.value)}
                    className="evora-input"
                  >
                    {activeUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="ho-sit" className="font-medium text-[#111827] block mb-1">
                  Kondisi Saat Ini
                </label>
                <textarea
                  id="ho-sit"
                  rows={2}
                  value={handoverSituation}
                  onChange={(e) => setHandoverSituation(e.target.value)}
                  className="evora-input"
                />
              </div>
              <div>
                <label htmlFor="ho-comp" className="font-medium text-[#111827] block mb-1">
                  Tugas Selesai
                </label>
                <input
                  id="ho-comp"
                  type="text"
                  value={handoverCompleted}
                  onChange={(e) => setHandoverCompleted(e.target.value)}
                  className="evora-input"
                />
              </div>
              <div>
                <label htmlFor="ho-pend" className="font-medium text-[#111827] block mb-1">
                  Masih Berjalan / Tindak Lanjut
                </label>
                <input
                  id="ho-pend"
                  type="text"
                  value={handoverPending}
                  onChange={(e) => setHandoverPending(e.target.value)}
                  className="evora-input"
                />
              </div>
              <div>
                <label htmlFor="ho-note" className="font-medium text-[#111827] block mb-1">
                  Catatan untuk Shift Berikutnya
                </label>
                <textarea
                  id="ho-note"
                  rows={2}
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  className="evora-input"
                />
              </div>
              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsHandoverModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary">
                  Kirim Serah Terima
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Broadcast Modal */}
      {isBroadcastModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="evora-card max-w-lg w-full p-6 text-xs">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E5E7EB]">
              <h3 className="font-semibold text-[18px] text-[#111827]">
                Kirim Broadcast Lapangan
              </h3>
              <button
                onClick={() => setIsBroadcastModalOpen(false)}
                aria-label="Tutup modal broadcast"
                className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[8px] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateBroadcast} className="mt-4 space-y-3">
              <div>
                <label htmlFor="bc-title" className="font-medium text-[#111827] block mb-1">
                  Judul
                </label>
                <input
                  id="bc-title"
                  type="text"
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  required
                  className="evora-input"
                />
              </div>
              <div>
                <label htmlFor="bc-content" className="font-medium text-[#111827] block mb-1">
                  Isi Instruksi
                </label>
                <textarea
                  id="bc-content"
                  rows={3}
                  value={broadcastContent}
                  onChange={(e) => setBroadcastContent(e.target.value)}
                  required
                  className="evora-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bc-aud" className="font-medium text-[#111827] block mb-1">
                    Target
                  </label>
                  <select
                    id="bc-aud"
                    value={currentUser.role === 'division_coordinator' ? 'division' : broadcastAudience}
                    disabled={currentUser.role === 'division_coordinator'}
                    onChange={(e) => setBroadcastAudience(e.target.value as AnnouncementAudience)}
                    className="evora-input"
                  >
                    <option value="all">Semua Panitia</option>
                    <option value="leaders">Pimpinan & Koordinator</option>
                    <option value="division">Divisi Tertentu</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="bc-prio" className="font-medium text-[#111827] block mb-1">
                    Urgensi
                  </label>
                  <select
                    id="bc-prio"
                    value={broadcastPriority}
                    onChange={(e) =>
                      setBroadcastPriority(e.target.value as 'Normal' | 'Penting' | 'Mendesak')
                    }
                    className="evora-input"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Penting">Penting</option>
                    <option value="Mendesak">Mendesak</option>
                  </select>
                </div>
              </div>
              {(broadcastAudience === 'division' || currentUser.role === 'division_coordinator') && (
                <div>
                  <label htmlFor="bc-div" className="font-medium text-[#111827] block mb-1">
                    Divisi
                  </label>
                  <select
                    id="bc-div"
                    value={
                      currentUser.role === 'division_coordinator'
                        ? currentUser.divisionId
                        : broadcastTargetDiv
                    }
                    disabled={currentUser.role === 'division_coordinator'}
                    onChange={(e) => setBroadcastTargetDiv(e.target.value)}
                    className="evora-input"
                  >
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsBroadcastModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary">
                  Kirim Broadcast
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
