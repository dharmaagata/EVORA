import React, { useMemo, useState } from 'react';
import { useEvent, ShiftConflictItem } from '../../context/EventContext';
import { Shift, ShiftHandover } from '../../types';
import { Card, CardHeader } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/StatusBadge';
import { UserAvatar } from '../common/UserAvatar';
import { EmptyState, SkeletonBlock } from '../common/EmptyState';
import { RestrictedAccess } from '../common/RestrictedAccess';
import { Modal } from '../common/Modal';
import { Input, Select, Textarea } from '../common/FormControls';
import {
  doTimeRangesOverlap,
  formatEventTimestamp,
  formatOfficialEventDate,
  getTimezoneShortLabel,
  timeToMinutes,
} from '../../utils/dateUtils';
import {
  AlertTriangle,
  ArrowRightLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit2,
  List,
  MapPin,
  Plus,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';

interface ShiftsViewProps {
  onNavigateTab: (tabId: string) => void;
}

const SHIFT_STATUSES: Shift['status'][] = ['Akan Datang', 'Berjalan', 'Selesai'];

const SHIFT_STATUS_TONE: Record<Shift['status'], 'neutral' | 'primary' | 'mint'> = {
  'Akan Datang': 'neutral',
  Berjalan: 'primary',
  Selesai: 'mint',
};

const WEEK_DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const ShiftsView: React.FC<ShiftsViewProps> = ({ onNavigateTab }) => {
  const {
    eventInfo,
    currentUser,
    isLoadingRoom,
    shifts,
    handovers,
    divisions,
    users,
    canPerform,
    createShift,
    updateShift,
    createHandover,
    acknowledgeHandover,
  } = useEvent();

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'mine'>('all');
  const [divisionFilter, setDivisionFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Shift create/edit modal state
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [formNumber, setFormNumber] = useState('');
  const [formName, setFormName] = useState('');
  const [formDivisionId, setFormDivisionId] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formCoordinatorId, setFormCoordinatorId] = useState('');
  const [formStartTime, setFormStartTime] = useState('08:00');
  const [formEndTime, setFormEndTime] = useState('12:00');
  const [formStatus, setFormStatus] = useState<Shift['status']>('Akan Datang');
  const [formMemberIds, setFormMemberIds] = useState<string[]>([]);
  const [formResponsibilities, setFormResponsibilities] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [serverConflicts, setServerConflicts] = useState<ShiftConflictItem[]>([]);
  const [isSavingShift, setIsSavingShift] = useState(false);

  // Handover modal state
  const [isHandoverModalOpen, setIsHandoverModalOpen] = useState(false);
  const [hoShiftId, setHoShiftId] = useState('');
  const [hoIncomingPicId, setHoIncomingPicId] = useState('');
  const [hoSituation, setHoSituation] = useState('');
  const [hoEquipment, setHoEquipment] = useState('');
  const [hoUnresolved, setHoUnresolved] = useState('');
  const [hoNotes, setHoNotes] = useState('');
  const [hoError, setHoError] = useState<string | null>(null);
  const [isSavingHandover, setIsSavingHandover] = useState(false);

  const canViewShifts = canPerform('view_shifts');
  const canManageShifts = canPerform('manage_shifts');

  const activeUsers = useMemo(
    () => users.filter((u) => u.membershipStatus === 'active'),
    [users]
  );

  // Client-side overlap preview for current modal draft
  const clientConflicts = useMemo<ShiftConflictItem[]>(() => {
    if (!isShiftModalOpen) return [];
    const startM = timeToMinutes(formStartTime);
    const endM = timeToMinutes(formEndTime);
    if (startM < 0 || endM <= startM || formMemberIds.length === 0) return [];

    const list: ShiftConflictItem[] = [];
    for (const memberId of formMemberIds) {
      const member = activeUsers.find((u) => u.id === memberId);
      for (const existing of shifts) {
        if (editingShift && existing.id === editingShift.id) continue;
        if (!existing.assignedMemberIds.includes(memberId)) continue;
        if (doTimeRangesOverlap(formStartTime, formEndTime, existing.startTime, existing.endTime)) {
          list.push({
            memberId,
            memberName: member?.name || memberId,
            conflictingShiftId: existing.id,
            conflictingShiftName: `${existing.shiftNumber} · ${existing.name}`,
            timeRange: `${existing.startTime}–${existing.endTime}`,
          });
        }
      }
    }
    return list;
  }, [isShiftModalOpen, formStartTime, formEndTime, formMemberIds, shifts, editingShift, activeUsers]);

  const combinedConflicts = serverConflicts.length > 0 ? serverConflicts : clientConflicts;

  const filteredShifts = useMemo(() => {
    if (!currentUser) return [];
    return [...shifts]
      .filter((s) => {
        if (scopeFilter === 'mine') {
          const isAssigned =
            s.assignedMemberIds.includes(currentUser.id) || s.coordinatorId === currentUser.id;
          if (!isAssigned) return false;
        }
        if (divisionFilter !== 'all' && s.divisionId !== divisionFilter) return false;
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName =
            s.name.toLowerCase().includes(q) ||
            s.shiftNumber.toLowerCase().includes(q) ||
            s.location.toLowerCase().includes(q);
          const matchMember = s.assignedMemberIds.some((id) =>
            users.find((u) => u.id === id)?.name.toLowerCase().includes(q)
          );
          if (!matchName && !matchMember) return false;
        }
        return true;
      })
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }, [shifts, scopeFilter, divisionFilter, statusFilter, searchQuery, currentUser, users]);

  // Global conflict check for badges on shift cards
  const shiftConflictIds = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (let i = 0; i < shifts.length; i++) {
      for (let j = i + 1; j < shifts.length; j++) {
        const a = shifts[i];
        const b = shifts[j];
        if (!doTimeRangesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) continue;
        const shared = a.assignedMemberIds.filter((id) => b.assignedMemberIds.includes(id));
        if (shared.length > 0) {
          const names = shared
            .map((id) => users.find((u) => u.id === id)?.name || id)
            .join(', ');
          map[a.id] = [...(map[a.id] || []), `${names} (${b.shiftNumber})`];
          map[b.id] = [...(map[b.id] || []), `${names} (${a.shiftNumber})`];
        }
      }
    }
    return map;
  }, [shifts, users]);

  // Event weekday index (0 = Mon ... 6 = Sun) for weekly calendar view
  const eventWeekdayIndex = useMemo(() => {
    if (!eventInfo?.eventDate) return 5; // default Saturday
    const d = new Date(`${eventInfo.eventDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return 5;
    const jsDay = d.getDay(); // 0=Sun .. 6=Sat
    return jsDay === 0 ? 6 : jsDay - 1;
  }, [eventInfo?.eventDate]);

  if (!currentUser || !eventInfo) return null;

  if (!canViewShifts || !eventInfo.modules.shifts) {
    return (
      <RestrictedAccess
        featureName="Jadwal Shift"
        grantedBy="Event Leader atau Admin"
        onBackToDashboard={() => onNavigateTab('overview')}
      />
    );
  }

  if (isLoadingRoom) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-24 w-full bg-white" />
        <SkeletonBlock className="h-64 w-full bg-white" />
      </div>
    );
  }

  const tzShort = getTimezoneShortLabel(eventInfo.timezone);
  const myShiftCount = shifts.filter(
    (s) => s.assignedMemberIds.includes(currentUser.id) || s.coordinatorId === currentUser.id
  ).length;

  const openCreateShift = () => {
    const nextNum = `S-${String(shifts.length + 1).padStart(2, '0')}`;
    const defaultDiv = divisions[0]?.id || '';
    setEditingShift(null);
    setFormNumber(nextNum);
    setFormName('');
    setFormDivisionId(defaultDiv);
    setFormLocation(eventInfo.venue || 'Area Utama');
    setFormCoordinatorId(activeUsers[0]?.id || currentUser.id);
    setFormStartTime('08:00');
    setFormEndTime('12:00');
    setFormStatus('Akan Datang');
    setFormMemberIds([]);
    setFormResponsibilities('Koordinasi pos tugas\nLaporan kesiapan kepada koordinator divisi');
    setFormError(null);
    setServerConflicts([]);
    setIsShiftModalOpen(true);
  };

  const openEditShift = (shift: Shift) => {
    setEditingShift(shift);
    setFormNumber(shift.shiftNumber);
    setFormName(shift.name);
    setFormDivisionId(shift.divisionId);
    setFormLocation(shift.location);
    setFormCoordinatorId(shift.coordinatorId);
    setFormStartTime(shift.startTime);
    setFormEndTime(shift.endTime);
    setFormStatus(shift.status);
    setFormMemberIds(shift.assignedMemberIds);
    setFormResponsibilities((shift.responsibilities || []).join('\n'));
    setFormError(null);
    setServerConflicts([]);
    setIsShiftModalOpen(true);
  };

  const toggleMemberSelection = (userId: string) => {
    setServerConflicts([]);
    setFormMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const submitShift = async (confirmOverlap: boolean) => {
    setFormError(null);
    if (!formName.trim()) {
      setFormError('Nama shift wajib diisi.');
      return;
    }
    const startM = timeToMinutes(formStartTime);
    const endM = timeToMinutes(formEndTime);
    if (startM < 0 || endM <= startM) {
      setFormError('Jam selesai harus lebih akhir dari jam mulai.');
      return;
    }

    const payload: Omit<Shift, 'id'> = {
      shiftNumber: formNumber.trim() || `S-${shifts.length + 1}`,
      name: formName.trim(),
      divisionId: formDivisionId,
      assignedMemberIds: formMemberIds,
      startTime: formStartTime,
      endTime: formEndTime,
      location: formLocation.trim() || eventInfo.venue || 'Area Acara',
      coordinatorId: formCoordinatorId || currentUser.id,
      responsibilities: formResponsibilities
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      status: formStatus,
    };

    setIsSavingShift(true);
    try {
      const res = editingShift
        ? await updateShift(editingShift.id, payload, confirmOverlap)
        : await createShift(payload, confirmOverlap);

      if (res.ok) {
        setIsShiftModalOpen(false);
        setServerConflicts([]);
      } else if (res.conflicts && res.conflicts.length > 0) {
        setServerConflicts(res.conflicts);
        setFormError(
          res.error ||
            'Terdeteksi bentrok jadwal anggota. Periksa konflik atau klik "Tetap simpan".'
        );
      } else {
        setFormError(res.error || 'Gagal menyimpan jadwal shift.');
      }
    } finally {
      setIsSavingShift(false);
    }
  };

  const openCreateHandover = (presetShift?: Shift) => {
    const targetShift = presetShift || shifts[0];
    setHoShiftId(targetShift?.id || '');
    setHoIncomingPicId(
      activeUsers.find((u) => u.id !== currentUser.id)?.id || activeUsers[0]?.id || ''
    );
    setHoSituation('');
    setHoEquipment('Semua perlengkapan pos dalam kondisi baik dan terverifikasi.');
    setHoUnresolved('');
    setHoNotes('');
    setHoError(null);
    setIsHandoverModalOpen(true);
  };

  const handleSaveHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    setHoError(null);
    if (!hoShiftId) {
      setHoError('Pilih shift yang akan diserahterimakan.');
      return;
    }
    if (!hoSituation.trim()) {
      setHoError('Ringkasan situasi pos saat ini wajib diisi.');
      return;
    }
    const targetShift = shifts.find((s) => s.id === hoShiftId);
    setIsSavingHandover(true);
    try {
      await createHandover({
        shiftId: hoShiftId,
        divisionId: targetShift?.divisionId || currentUser.divisionId || divisions[0]?.id || '',
        outgoingPicId: currentUser.id,
        incomingPicId: hoIncomingPicId || currentUser.id,
        currentSituation: hoSituation.trim(),
        tasksCompleted: [],
        tasksInProgress: [],
        unresolvedIssues: hoUnresolved
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        equipmentStatus: hoEquipment.trim(),
        notesForNextShift: hoNotes.trim(),
      });
      setIsHandoverModalOpen(false);
    } finally {
      setIsSavingHandover(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Summary & Actions */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[20px] font-semibold leading-[28px] text-[#111827]">
              Jadwal Shift & Roster Petugas
            </h2>
            <p className="text-[12px] leading-[16px] text-[#6B7280] mt-1">
              {eventInfo.eventDate
                ? `${formatOfficialEventDate(eventInfo.eventDate)} · Zona waktu ${tzShort} · ${shifts.length} shift terdaftar`
                : `Zona waktu ${tzShort} · ${shifts.length} shift terdaftar`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center bg-[#F7F8FC] border border-[#E5E7EB] p-1 rounded-[12px]">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`min-h-[36px] px-3 py-1.5 rounded-[8px] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer evora-transition ${
                  viewMode === 'list'
                    ? 'bg-[#6D5DFB] text-white'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Daftar
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`min-h-[36px] px-3 py-1.5 rounded-[8px] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer evora-transition ${
                  viewMode === 'calendar'
                    ? 'bg-[#6D5DFB] text-white'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Kalender Mingguan
              </button>
            </div>

            {canManageShifts && (
              <Button
                variant="primary"
                size="md"
                onClick={openCreateShift}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Tambah Shift
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Filter Bar */}
      <Card padding="sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center bg-[#F7F8FC] border border-[#E5E7EB] p-1 rounded-[12px]">
            <button
              type="button"
              onClick={() => setScopeFilter('all')}
              className={`min-h-[36px] px-3 py-1 rounded-[8px] text-[12px] font-semibold cursor-pointer evora-transition ${
                scopeFilter === 'all'
                  ? 'bg-[#6D5DFB] text-white'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Semua ({shifts.length})
            </button>
            <button
              type="button"
              onClick={() => setScopeFilter('mine')}
              className={`min-h-[36px] px-3 py-1 rounded-[8px] text-[12px] font-semibold cursor-pointer evora-transition ${
                scopeFilter === 'mine'
                  ? 'bg-[#6D5DFB] text-white'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Shift Saya ({myShiftCount})
            </button>
          </div>

          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Cari shift atau petugas"
              placeholder="Cari nama shift, lokasi, atau petugas..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="evora-input min-h-[40px] pl-9 pr-3 py-2 text-[13px]"
            />
          </div>

          <select
            aria-label="Filter divisi shift"
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="evora-input min-h-[40px] w-auto text-[12px] py-2 px-3 cursor-pointer"
          >
            <option value="all">Semua Divisi</option>
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status shift"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="evora-input min-h-[40px] w-auto text-[12px] py-2 px-3 cursor-pointer"
          >
            <option value="all">Semua Status</option>
            {SHIFT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Main Content */}
      {filteredShifts.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-6 h-6" />}
          title="Belum ada jadwal shift yang sesuai"
          description="Belum ada jadwal shift pada filter ini. Ubah filter atau tambahkan shift baru untuk mengatur rotasi tim."
          actionLabel={canManageShifts ? 'Tambah Shift Baru' : undefined}
          onAction={canManageShifts ? openCreateShift : undefined}
        />
      ) : viewMode === 'list' ? (
        <div className="space-y-3">
          {filteredShifts.map((shift) => {
            const div = divisions.find((d) => d.id === shift.divisionId);
            const coordinator = users.find((u) => u.id === shift.coordinatorId);
            const assignedMembers = shift.assignedMemberIds
              .map((id) => users.find((u) => u.id === id))
              .filter(Boolean);
            const overlaps = shiftConflictIds[shift.id] || [];
            const isMine =
              shift.assignedMemberIds.includes(currentUser.id) ||
              shift.coordinatorId === currentUser.id;

            return (
              <Card
                key={shift.id}
                padding="md"
                className={
                  shift.status === 'Berjalan'
                    ? 'border-[#6D5DFB]/40 bg-[#EFEDFF]/20'
                    : ''
                }
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-[#111827] text-white tabular-nums">
                        {shift.shiftNumber}
                      </span>
                      <Badge tone={SHIFT_STATUS_TONE[shift.status]}>{shift.status}</Badge>
                      {isMine && <Badge tone="primary">Shift Kamu</Badge>}
                      <span className="font-mono text-[12px] font-semibold text-[#111827] bg-[#F7F8FC] border border-[#E5E7EB] px-2.5 py-0.5 rounded-[8px] tabular-nums">
                        {shift.startTime}–{shift.endTime} {tzShort}
                      </span>
                      <span className="text-[12px] text-[#6B7280] font-medium">
                        · {div?.name || 'Umum'}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-[16px] font-medium leading-[24px] text-[#111827]">
                        {shift.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-[12px] text-[#6B7280]">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#0B7F6B]" />
                          {shift.location || 'Lokasi menyusul'}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-[#5B4AE8]" />
                          <span title="PIC (Person In Charge)">Penanggung jawab</span>:{' '}
                          <strong className="text-[#111827] font-semibold">
                            {coordinator?.name || 'Belum ditentukan'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {/* Assigned Members */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[12px] text-[#6B7280] inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        Petugas ({assignedMembers.length}):
                      </span>
                      {assignedMembers.length === 0 ? (
                        <span className="text-[12px] text-[#B45309] font-medium">
                          Belum ada petugas ditugaskan
                        </span>
                      ) : (
                        assignedMembers.map((member) =>
                          member ? (
                            <span
                              key={member.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F7F8FC] border border-[#E5E7EB] text-[12px] text-[#111827]"
                            >
                              <UserAvatar name={member.name} size="xs" />
                              <span className="font-medium">{member.name}</span>
                            </span>
                          ) : null
                        )
                      )}
                    </div>

                    {shift.responsibilities && shift.responsibilities.length > 0 && (
                      <ul className="text-[12px] leading-[18px] text-[#374151] bg-[#F7F8FC] border border-[#E5E7EB] rounded-[12px] p-3 space-y-1 list-disc list-inside">
                        {shift.responsibilities.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    )}

                    {overlaps.length > 0 && (
                      <div className="p-2.5 rounded-[12px] bg-[#FEF3C7] border border-[#B45309]/25 text-[12px] text-[#B45309] flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          <strong>Bentrok petugas:</strong> {overlaps.join('; ')}.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex sm:flex-col items-end gap-2 shrink-0">
                    {canManageShifts && (
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Ubah status shift ${shift.name}`}
                          value={shift.status}
                          onChange={(e) =>
                            updateShift(shift.id, { status: e.target.value as Shift['status'] }, true)
                          }
                          className="evora-input min-h-[38px] text-[12px] py-1.5 px-2.5 cursor-pointer w-auto"
                        >
                          {SHIFT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditShift(shift)}
                          leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                        >
                          Edit
                        </Button>
                      </div>
                    )}

                    {(canManageShifts || isMine) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openCreateHandover(shift)}
                        leftIcon={<ArrowRightLeft className="w-3.5 h-3.5" />}
                      >
                        Serah Terima
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        /* WEEKLY CALENDAR VIEW */
        <Card padding="none" className="overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[16px] font-medium text-[#111827]">
                Kalender Mingguan Operasional
              </h3>
              <p className="text-[12px] text-[#6B7280]">
                {eventInfo.eventDate
                  ? `Jadwal pelaksanaan terpusat pada ${formatOfficialEventDate(eventInfo.eventDate)}.`
                  : 'Menampilkan distribusi shift per hari dalam minggu pelaksanaan.'}
              </p>
            </div>
            <Badge tone="primary">
              Hari Acara: {WEEK_DAYS[eventWeekdayIndex]}
            </Badge>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[760px] grid grid-cols-7 divide-x divide-[#E5E7EB]">
              {WEEK_DAYS.map((dayLabel, idx) => {
                const isEventDay = idx === eventWeekdayIndex;
                return (
                  <div
                    key={dayLabel}
                    className={`min-h-[340px] flex flex-col ${
                      isEventDay ? 'bg-[#EFEDFF]/25' : 'bg-white'
                    }`}
                  >
                    <div
                      className={`px-3 py-2.5 border-b border-[#E5E7EB] text-center ${
                        isEventDay ? 'bg-[#111827] text-white' : 'bg-[#F7F8FC] text-[#374151]'
                      }`}
                    >
                      <p className="text-[12px] font-semibold">{dayLabel}</p>
                      {isEventDay && (
                        <p className="text-[11px] text-[#21C7A8] font-medium">Hari-H</p>
                      )}
                    </div>

                    <div className="p-2 space-y-2 flex-1">
                      {isEventDay ? (
                        filteredShifts.map((shift) => {
                          const div = divisions.find((d) => d.id === shift.divisionId);
                          const hasOverlap = (shiftConflictIds[shift.id] || []).length > 0;
                          return (
                            <button
                              key={shift.id}
                              type="button"
                              onClick={() => (canManageShifts ? openEditShift(shift) : undefined)}
                              className={`w-full text-left p-2.5 rounded-[12px] border text-[12px] space-y-1 evora-transition ${
                                canManageShifts ? 'cursor-pointer hover:border-[#6D5DFB]' : 'cursor-default'
                              } ${
                                hasOverlap
                                  ? 'bg-[#FEF3C7] border-[#B45309]/35'
                                  : shift.status === 'Berjalan'
                                  ? 'bg-[#EFEDFF] border-[#6D5DFB]/40'
                                  : shift.status === 'Selesai'
                                  ? 'bg-[#E6F8F4] border-[#21C7A8]/35'
                                  : 'bg-[#F7F8FC] border-[#E5E7EB]'
                              }`}
                            >
                              <p className="font-mono text-[11px] font-semibold text-[#111827] tabular-nums">
                                {shift.startTime}–{shift.endTime}
                              </p>
                              <p className="font-semibold text-[#111827] leading-snug">
                                {shift.shiftNumber} · {shift.name}
                              </p>
                              <p className="text-[11px] text-[#6B7280] truncate">
                                {div?.name || 'Umum'} · {shift.assignedMemberIds.length} petugas
                              </p>
                              {hasOverlap && (
                                <p className="text-[11px] font-semibold text-[#B45309] flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  Bentrok jadwal
                                </p>
                              )}
                            </button>
                          );
                        })
                      ) : (
                        <p className="text-[11px] text-[#6B7280] text-center pt-8 px-1">
                          Persiapan / Tidak ada shift
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      )}

      {/* Handover Section */}
      <Card>
        <CardHeader
          title="Catatan Serah Terima Shift"
          description="Pastikan pergantian petugas terdokumentasi agar kondisi lapangan dan perlengkapan tetap terjaga."
          action={
            shifts.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => openCreateHandover()}
                leftIcon={<ArrowRightLeft className="w-3.5 h-3.5" />}
              >
                Buat Serah Terima
              </Button>
            ) : undefined
          }
        />

        {handovers.length === 0 ? (
          <p className="text-[13px] text-[#6B7280] py-4 text-center">
            Belum ada catatan serah terima shift untuk Event Room ini.
          </p>
        ) : (
          <div className="space-y-3">
            {handovers.map((ho: ShiftHandover) => {
              const targetShift = shifts.find((s) => s.id === ho.shiftId);
              const outgoing = users.find((u) => u.id === ho.outgoingPicId);
              const incoming = users.find((u) => u.id === ho.incomingPicId);
              const isAcknowledged = ho.status === 'Diterima';
              const canAcknowledge =
                !isAcknowledged &&
                (ho.incomingPicId === currentUser.id || canManageShifts);

              return (
                <div
                  key={ho.id}
                  className="p-4 rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FC]/60 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0 flex-1 text-[13px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={isAcknowledged ? 'mint' : 'warning'}>{ho.status}</Badge>
                      <span className="font-semibold text-[#111827]">
                        {targetShift
                          ? `${targetShift.shiftNumber} · ${targetShift.name}`
                          : 'Shift'}
                      </span>
                      <span className="text-[12px] text-[#6B7280]">
                        · {formatEventTimestamp(ho.timestamp, eventInfo.timezone)}
                      </span>
                    </div>

                    <p className="text-[12px] text-[#6B7280]">
                      Dari <strong className="text-[#111827]">{outgoing?.name || '-'}</strong> ke{' '}
                      <strong className="text-[#111827]">{incoming?.name || '-'}</strong>
                    </p>

                    <p className="text-[#374151]">{ho.currentSituation}</p>
                    {ho.equipmentStatus && (
                      <p className="text-[12px] text-[#6B7280]">
                        Perlengkapan: {ho.equipmentStatus}
                      </p>
                    )}
                    {ho.notesForNextShift && (
                      <p className="text-[12px] text-[#5B4AE8] font-medium">
                        Catatan shift berikutnya: {ho.notesForNextShift}
                      </p>
                    )}
                  </div>

                  {canAcknowledge && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => acknowledgeHandover(ho.id)}
                      leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    >
                      Terima Serah Terima
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Create / Edit Shift Modal */}
      <Modal
        open={isShiftModalOpen}
        onClose={() => setIsShiftModalOpen(false)}
        title={editingShift ? 'Edit Jadwal Shift' : 'Tambah Jadwal Shift Baru'}
        description="Sistem otomatis memeriksa potensi jadwal ganda untuk petugas yang dipilih."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              size="md"
              onClick={() => setIsShiftModalOpen(false)}
              disabled={isSavingShift}
            >
              Batal
            </Button>
            {combinedConflicts.length > 0 ? (
              <Button
                variant="primary"
                size="md"
                loading={isSavingShift}
                onClick={() => submitShift(true)}
              >
                Tetap simpan
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                loading={isSavingShift}
                onClick={() => submitShift(false)}
              >
                {editingShift ? 'Simpan Perubahan' : 'Simpan Shift'}
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-4 max-h-[68vh] overflow-y-auto pr-1">
          {formError && (
            <div className="p-3 rounded-[12px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[#DC2626] text-[13px] font-medium">
              {formError}
            </div>
          )}

          {combinedConflicts.length > 0 && (
            <div className="p-3.5 rounded-[12px] bg-[#FEF3C7] border border-[#B45309]/30 text-[#B45309] space-y-1.5 text-[12px]">
              <div className="flex items-center gap-2 font-semibold text-[13px]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Peringatan Bentrok Jadwal Petugas</span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-[#374151]">
                {combinedConflicts.map((c, idx) => (
                  <li key={`${c.memberId}-${c.conflictingShiftId}-${idx}`}>
                    <strong>{c.memberName}</strong> sudah terjadwal di{' '}
                    <strong>{c.conflictingShiftName}</strong> ({c.timeRange}).
                  </li>
                ))}
              </ul>
              <p className="text-[12px] text-[#B45309] pt-1">
                Ubah jam atau daftar petugas, atau klik <strong>&quot;Tetap simpan&quot;</strong> jika penugasan rangkap ini disetujui.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Kode Shift"
              value={formNumber}
              onChange={(e) => setFormNumber(e.target.value)}
              placeholder="S-01"
              required
            />
            <Input
              label="Nama Shift"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Contoh: Shift Pagi Registrasi"
              containerClassName="sm:col-span-2"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Divisi"
              value={formDivisionId}
              onChange={(e) => setFormDivisionId(e.target.value)}
            >
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>

            <Input
              label="Lokasi Pos"
              value={formLocation}
              onChange={(e) => setFormLocation(e.target.value)}
              placeholder="Contoh: Meja Registrasi Utama"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label={`Jam Mulai (${tzShort})`}
              type="time"
              value={formStartTime}
              onChange={(e) => {
                setServerConflicts([]);
                setFormStartTime(e.target.value);
              }}
              required
            />
            <Input
              label={`Jam Selesai (${tzShort})`}
              type="time"
              value={formEndTime}
              onChange={(e) => {
                setServerConflicts([]);
                setFormEndTime(e.target.value);
              }}
              required
            />
            <Select
              label="Status Shift"
              value={formStatus}
              onChange={(e) => setFormStatus(e.target.value as Shift['status'])}
            >
              {SHIFT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>
          </div>

          <Select
            label="Penanggung jawab Shift"
            helper="PIC (Person In Charge) yang mengawasi jalannya shift ini."
            value={formCoordinatorId}
            onChange={(e) => setFormCoordinatorId(e.target.value)}
          >
            {activeUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} — {u.roleTitle}
              </option>
            ))}
          </Select>

          <div>
            <span className="block text-[13px] font-medium text-[#111827] mb-1.5">
              Petugas yang Ditugaskan ({formMemberIds.length} dipilih)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-3 rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FC]">
              {activeUsers.map((u) => {
                const checked = formMemberIds.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className={`flex items-center gap-2.5 p-2 rounded-[10px] border cursor-pointer text-[12px] evora-transition ${
                      checked
                        ? 'bg-[#EFEDFF] border-[#6D5DFB]/40 text-[#111827] font-semibold'
                        : 'bg-white border-[#E5E7EB] text-[#374151]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Tugaskan ${u.name}`}
                      checked={checked}
                      onChange={() => toggleMemberSelection(u.id)}
                      className="h-4 w-4 rounded border-[#E5E7EB] text-[#6D5DFB] focus:ring-[#6D5DFB]"
                    />
                    <UserAvatar name={u.name} size="xs" />
                    <span className="truncate">{u.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <Textarea
            label="Daftar Tugas & Tanggung Jawab (satu baris per poin)"
            value={formResponsibilities}
            onChange={(e) => setFormResponsibilities(e.target.value)}
            rows={3}
          />
        </div>
      </Modal>

      {/* Handover Modal */}
      <Modal
        open={isHandoverModalOpen}
        onClose={() => setIsHandoverModalOpen(false)}
        title="Buat Catatan Serah Terima Shift"
        description="Catat kondisi terakhir pos dan perlengkapan untuk petugas shift berikutnya."
        size="md"
        footer={
          <>
            <Button
              variant="outline"
              size="md"
              onClick={() => setIsHandoverModalOpen(false)}
              disabled={isSavingHandover}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="evora-handover-form"
              variant="primary"
              size="md"
              loading={isSavingHandover}
            >
              Kirim Serah Terima
            </Button>
          </>
        }
      >
        <form id="evora-handover-form" onSubmit={handleSaveHandover} className="space-y-3.5">
          {hoError && (
            <div className="p-3 rounded-[12px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[#DC2626] text-[12px] font-medium">
              {hoError}
            </div>
          )}

          <Select
            label="Shift yang Diserahterimakan"
            value={hoShiftId}
            onChange={(e) => setHoShiftId(e.target.value)}
            required
          >
            {shifts.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shiftNumber} · {s.name} ({s.startTime}–{s.endTime})
              </option>
            ))}
          </Select>

          <Select
            label="Penerima Shift Berikutnya"
            value={hoIncomingPicId}
            onChange={(e) => setHoIncomingPicId(e.target.value)}
            required
          >
            {activeUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} — {u.roleTitle}
              </option>
            ))}
          </Select>

          <Textarea
            label="Situasi Pos Saat Ini"
            value={hoSituation}
            onChange={(e) => setHoSituation(e.target.value)}
            placeholder="Jelaskan kondisi antrean, ruangan, atau kendala yang perlu diperhatikan..."
            rows={3}
            required
          />

          <Input
            label="Status Perlengkapan"
            value={hoEquipment}
            onChange={(e) => setHoEquipment(e.target.value)}
          />

          <Textarea
            label="Kendala Belum Selesai (opsional, satu baris per poin)"
            value={hoUnresolved}
            onChange={(e) => setHoUnresolved(e.target.value)}
            rows={2}
          />

          <Input
            label="Catatan untuk Shift Berikutnya"
            value={hoNotes}
            onChange={(e) => setHoNotes(e.target.value)}
            placeholder="Instruksi singkat untuk petugas pengganti..."
          />
        </form>
      </Modal>
    </div>
  );
};
