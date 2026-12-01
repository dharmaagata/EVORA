import React, { useMemo, useState } from 'react';
import { useEvent } from '../../context/EventContext';
import { RundownItem, RundownStatus } from '../../types';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { RundownStatusBadge, TaskStatusBadge } from '../common/StatusBadge';
import { EmptyState } from '../common/EmptyState';
import { UserAvatar } from '../common/UserAvatar';
import { ConfirmDialog } from '../common/Modal';
import {
  doTimeRangesOverlap,
  formatEventTimestamp,
  formatOfficialEventDate,
  getTimezoneShortLabel,
  timeToMinutes,
} from '../../utils/dateUtils';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Clock,
  Edit2,
  FileText,
  History,
  Link as LinkIcon,
  MapPin,
  Plus,
  Table as TableIcon,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react';

interface RundownViewProps {
  onNavigateTab: (tabId: string) => void;
}

const RUNDOWN_STATUSES: RundownStatus[] = [
  'Akan Datang',
  'Sedang Berlangsung',
  'Selesai',
  'Terlambat',
  'Ditunda',
];

export const RundownView: React.FC<RundownViewProps> = ({ onNavigateTab }) => {
  const {
    eventInfo,
    rundown,
    tasks,
    users,
    divisions,
    impactAlerts,
    canPerform,
    createRundownItem,
    updateRundownItem,
    deleteRundownItem,
    reorderRundownItem,
  } = useEvent();

  const [viewMode, setViewMode] = useState<'timeline' | 'table'>('timeline');
  const [editingItem, setEditingItem] = useState<RundownItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [historyItem, setHistoryItem] = useState<RundownItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formOperationalNotes, setFormOperationalNotes] = useState('');
  const [formStartTime, setFormStartTime] = useState('13:00');
  const [formEndTime, setFormEndTime] = useState('15:00');
  const [formLocation, setFormLocation] = useState('');
  const [formPicId, setFormPicId] = useState('');
  const [formDivisionId, setFormDivisionId] = useState('');
  const [formTech, setFormTech] = useState('');
  const [formStatus, setFormStatus] = useState<RundownStatus>('Akan Datang');
  const [formLinkedTaskIds, setFormLinkedTaskIds] = useState<string[]>([]);

  const sortedRundown = useMemo(
    () => [...rundown].sort((a, b) => a.order - b.order),
    [rundown]
  );

  // Determine the "Berikutnya" session ID cleanly
  const nextSessionId = useMemo(() => {
    const ongoingIdx = sortedRundown.findIndex((r) => r.status === 'Sedang Berlangsung');
    if (ongoingIdx >= 0) {
      const nextAfterOngoing = sortedRundown
        .slice(ongoingIdx + 1)
        .find((r) => r.status === 'Akan Datang');
      if (nextAfterOngoing) return nextAfterOngoing.id;
    }
    return sortedRundown.find((r) => r.status === 'Akan Datang')?.id || null;
  }, [sortedRundown]);

  // Deterministic overlap map across all rundown items
  const overlappingMap = useMemo(() => {
    const conflicts: Record<string, string[]> = {};
    for (let i = 0; i < sortedRundown.length; i++) {
      for (let j = i + 1; j < sortedRundown.length; j++) {
        const a = sortedRundown[i];
        const b = sortedRundown[j];
        if (doTimeRangesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) {
          conflicts[a.id] = [...(conflicts[a.id] || []), b.title];
          conflicts[b.id] = [...(conflicts[b.id] || []), a.title];
        }
      }
    }
    return conflicts;
  }, [sortedRundown]);

  const formOverlaps = useMemo(() => {
    return sortedRundown
      .filter((r) => !editingItem || r.id !== editingItem.id)
      .filter((r) => doTimeRangesOverlap(formStartTime, formEndTime, r.startTime, r.endTime));
  }, [sortedRundown, editingItem, formStartTime, formEndTime]);

  if (!eventInfo) return null;

  const activeUsers = users.filter((u) => u.membershipStatus === 'active');
  const canManageRundown = canPerform('manage_rundown');
  const tzShort = getTimezoneShortLabel(eventInfo.timezone);
  const unresolvedAlertsCount = impactAlerts.filter(
    (a) => a.status === 'Baru' || a.status === 'Ditinjau'
  ).length;

  const openEditModal = (item: RundownItem) => {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormDescription(item.description);
    setFormOperationalNotes(item.operationalNotes || '');
    setFormStartTime(item.startTime);
    setFormEndTime(item.endTime);
    setFormLocation(item.location);
    setFormPicId(item.picId);
    setFormDivisionId(item.divisionId);
    setFormTech(item.techRequirements);
    setFormStatus(item.status);
    setFormLinkedTaskIds(item.linkedTaskIds || []);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormDescription('');
    setFormOperationalNotes('');
    setFormStartTime('14:00');
    setFormEndTime('15:30');
    setFormLocation(eventInfo.venue || 'Panggung Utama');
    setFormPicId(activeUsers[1]?.id || activeUsers[0]?.id || '');
    setFormDivisionId(divisions[0]?.id || '');
    setFormTech('');
    setFormStatus('Akan Datang');
    setFormLinkedTaskIds([]);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formTitle.trim()) {
      setFormError('Nama sesi wajib diisi.');
      return;
    }

    const startMins = timeToMinutes(formStartTime);
    const endMins = timeToMinutes(formEndTime);
    if (startMins < 0 || endMins <= startMins) {
      setFormError('Waktu selesai harus lebih akhir dari waktu mulai.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingItem) {
        const res = await updateRundownItem(editingItem.id, {
          title: formTitle.trim(),
          description: formDescription.trim(),
          operationalNotes: formOperationalNotes.trim(),
          startTime: formStartTime,
          endTime: formEndTime,
          location: formLocation.trim(),
          picId: formPicId,
          divisionId: formDivisionId,
          techRequirements: formTech.trim(),
          status: formStatus,
          linkedTaskIds: formLinkedTaskIds,
        });
        if (res.ok) {
          setIsModalOpen(false);
        } else {
          setFormError(res.error || 'Gagal memperbarui sesi rundown.');
        }
      } else {
        const res = await createRundownItem({
          title: formTitle.trim(),
          description: formDescription.trim(),
          operationalNotes: formOperationalNotes.trim(),
          startTime: formStartTime,
          endTime: formEndTime,
          location: formLocation.trim(),
          picId: formPicId,
          divisionId: formDivisionId,
          techRequirements: formTech.trim(),
          status: formStatus,
          linkedTaskIds: formLinkedTaskIds,
          prepChecklist: [
            {
              id: `ck-${Date.now()}-1`,
              title: 'Cek kesiapan ruangan & perangkat teknis',
              completed: false,
            },
          ],
        });
        if (res.ok) {
          setIsModalOpen(false);
        } else {
          setFormError(res.error || 'Gagal menambah sesi rundown.');
        }
      }
    } finally {
      setIsSaving(false);
    }
  };

  const isTimeChanged =
    editingItem &&
    (editingItem.startTime !== formStartTime || editingItem.endTime !== formEndTime);

  const affectedTasksCount = editingItem
    ? tasks.filter(
        (t) =>
          (editingItem.linkedTaskIds && editingItem.linkedTaskIds.includes(t.id)) ||
          t.relatedRundownId === editingItem.id
      ).length
    : 0;

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-semibold text-[#111827]">
              Jadwal & Master Rundown
            </h2>
            <p className="text-xs text-[#6B7280] mt-1">
              {eventInfo.eventDate ? (
                <>
                  Tanggal pelaksanaan:{' '}
                  <strong className="text-[#111827]">
                    {formatOfficialEventDate(eventInfo.eventDate)}
                  </strong>{' '}
                  · Zona waktu {tzShort} ({eventInfo.timezone}) · {sortedRundown.length} sesi
                </>
              ) : (
                <span className="text-[#B45309] font-medium">
                  Tanggal resmi acara belum ditetapkan. Atur tanggal di Pengaturan.
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center bg-[#F7F8FC] border border-[#E5E7EB] p-1 rounded-[12px]">
              <button
                onClick={() => setViewMode('timeline')}
                className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer evora-transition ${
                  viewMode === 'timeline'
                    ? 'bg-[#6D5DFB] text-white shadow-xs font-semibold'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Timeline
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer evora-transition ${
                  viewMode === 'table'
                    ? 'bg-[#6D5DFB] text-white shadow-xs font-semibold'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                Tabel
              </button>
            </div>

            {canManageRundown && (
              <Button
                variant="primary"
                size="md"
                onClick={openCreateModal}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Tambah Sesi
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Contextual Impact Alert Awareness Banner */}
      {eventInfo.modules.impactAlerts && unresolvedAlertsCount > 0 && (
        <div className="bg-[#FEF3C7] border border-[#B45309]/25 rounded-[14px] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5 text-[#111827]">
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
            <span>
              Terdapat <strong>{unresolvedAlertsCount} peringatan dampak jadwal</strong> akibat perubahan jam sesi pada tugas terkait.
            </span>
          </div>
          <button
            onClick={() => onNavigateTab('comm-updates')}
            className="text-[#B45309] font-semibold hover:underline shrink-0 cursor-pointer text-left"
          >
            Tinjau Peringatan Dampak →
          </button>
        </div>
      )}

      {sortedRundown.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="w-6 h-6" />}
          title="Belum ada sesi rundown"
          description="Belum ada sesi rundown yang ditambahkan untuk Event Room ini."
          actionLabel={canManageRundown ? 'Tambah Sesi Pertama' : undefined}
          onAction={canManageRundown ? openCreateModal : undefined}
        />
      ) : viewMode === 'timeline' ? (
        /* VERTICAL TIMELINE VIEW */
        <div className="relative pl-6 sm:pl-8 space-y-4">
          {/* Vertical Timeline Connector Line */}
          <div
            aria-hidden="true"
            className="absolute left-[11px] sm:left-[15px] top-6 bottom-6 w-0.5 bg-[#E5E7EB]"
          />

          {sortedRundown.map((item, index) => {
            const pic = users.find((u) => u.id === item.picId);
            const div = divisions.find((d) => d.id === item.divisionId);
            const isOngoing = item.status === 'Sedang Berlangsung';
            const isNext = item.id === nextSessionId && !isOngoing;
            const isDelayed = item.status === 'Terlambat' || item.status === 'Ditunda';
            const isDone = item.status === 'Selesai';
            const conflicts = overlappingMap[item.id] || [];
            const linkedTasks = tasks.filter(
              (t) =>
                (item.linkedTaskIds && item.linkedTaskIds.includes(t.id)) ||
                t.relatedRundownId === item.id
            );

            return (
              <div key={item.id} className="relative">
                {/* Timeline Node Dot */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-6 sm:-left-8 top-6 w-6 h-6 rounded-full border-2 flex items-center justify-center bg-white ${
                    isOngoing
                      ? 'border-[#6D5DFB] ring-4 ring-[#6D5DFB]/15'
                      : isNext
                      ? 'border-[#21C7A8] ring-4 ring-[#21C7A8]/15'
                      : isDelayed
                      ? 'border-[#DC2626]'
                      : isDone
                      ? 'border-[#21C7A8]'
                      : 'border-[#E5E7EB]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isOngoing
                        ? 'bg-[#6D5DFB] animate-pulse'
                        : isNext || isDone
                        ? 'bg-[#21C7A8]'
                        : isDelayed
                        ? 'bg-[#DC2626]'
                        : 'bg-[#6B7280]'
                    }`}
                  />
                </span>

                <div
                  className={`evora-card p-5 evora-transition ${
                    isOngoing
                      ? 'border-[#6D5DFB] ring-1 ring-[#6D5DFB]/20 bg-[#EFEDFF]/25'
                      : isNext
                      ? 'border-[#21C7A8]/60 bg-[#E6F8F4]/30'
                      : isDelayed
                      ? 'border-[#DC2626]/35'
                      : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs mb-2">
                        <RundownStatusBadge status={item.status} />
                        {isNext && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E6F8F4] text-[#0B7F6B] border border-[#21C7A8]/35">
                            Berikutnya
                          </span>
                        )}
                        <span className="font-mono font-semibold text-[#111827] bg-[#F7F8FC] border border-[#E5E7EB] px-2.5 py-0.5 rounded-[8px] tabular-nums">
                          {item.startTime}–{item.endTime} {tzShort}
                        </span>
                        <span className="text-[#6B7280] font-medium">
                          · {div?.name || 'Umum'}
                        </span>
                      </div>

                      <h3 className="text-[16px] font-semibold text-[#111827] leading-snug">
                        {index + 1}. {item.title}
                      </h3>
                      {item.description && (
                        <p className="text-[13px] text-[#374151] mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-xs text-[#6B7280]">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#0B7F6B]" />
                          {item.location || 'Lokasi menyusul'}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          {pic ? (
                            <UserAvatar name={pic.name} size="xs" />
                          ) : (
                            <User className="w-3.5 h-3.5 text-[#6B7280]" />
                          )}
                          <span>
                            <span title="PIC (Person In Charge)">Penanggung jawab</span>:{' '}
                            <strong className="text-[#111827] font-semibold">
                              {pic?.name || 'Belum ditentukan'}
                            </strong>
                          </span>
                        </span>
                      </div>

                      {item.techRequirements && (
                        <div className="mt-3 p-3 rounded-[10px] bg-[#F7F8FC] border border-[#E5E7EB] text-xs text-[#374151] flex items-start gap-2">
                          <Wrench className="w-3.5 h-3.5 text-[#5B4AE8] shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-[#111827]">Teknis:</strong>{' '}
                            {item.techRequirements}
                          </span>
                        </div>
                      )}

                      {item.operationalNotes && (
                        <div className="mt-2 p-3 rounded-[10px] bg-[#F7F8FC] border border-[#E5E7EB] text-xs text-[#374151] flex items-start gap-2">
                          <FileText className="w-3.5 h-3.5 text-[#0B7F6B] shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-[#111827]">Catatan Operasional:</strong>{' '}
                            {item.operationalNotes}
                          </span>
                        </div>
                      )}

                      {conflicts.length > 0 && (
                        <div className="mt-2.5 p-3 rounded-[10px] bg-[#FEF3C7] border border-[#B45309]/25 text-xs text-[#B45309] flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
                          <span>
                            Waktu sesi bersinggungan dengan: <strong>{conflicts.join(', ')}</strong> (pastikan ruangan/tim berbeda).
                          </span>
                        </div>
                      )}

                      {linkedTasks.length > 0 && (
                        <div className="mt-3.5 pt-3 border-t border-[#E5E7EB]">
                          <p className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider flex items-center gap-1.5 mb-2">
                            <LinkIcon className="w-3 h-3 text-[#5B4AE8]" />
                            Tugas Terhubung ({linkedTasks.length})
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {linkedTasks.map((t) => {
                              const taskPic = users.find((u) => u.id === t.picId);
                              return (
                                <div
                                  key={t.id}
                                  className="p-2.5 rounded-[10px] bg-[#F7F8FC] border border-[#E5E7EB] text-xs flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#111827] truncate">{t.title}</p>
                                    <p className="text-[11px] text-[#6B7280] truncate">
                                      <span title="PIC (Person In Charge)">Penanggung jawab</span>: {taskPic?.name || 'Belum ditugaskan'}
                                    </p>
                                  </div>
                                  <TaskStatusBadge status={t.status} />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex sm:flex-col items-end gap-1.5 shrink-0">
                      {canManageRundown && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditModal(item)}
                            leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                          >
                            Edit
                          </Button>
                          <button
                            onClick={() => setDeletingId(item.id)}
                            className="p-2 rounded-[10px] text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer evora-transition"
                            title="Hapus Sesi"
                            aria-label={`Hapus sesi ${item.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {item.history && item.history.length > 0 && (
                        <button
                          onClick={() => setHistoryItem(item)}
                          className="px-2.5 py-1.5 rounded-[8px] text-[#6B7280] hover:text-[#111827] hover:bg-[#F7F8FC] text-xs font-medium flex items-center gap-1 cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                          Riwayat ({item.history.length})
                        </button>
                      )}

                      {canManageRundown && (
                        <div className="flex items-center gap-1">
                          {index > 0 && (
                            <button
                              onClick={() => reorderRundownItem(item.id, 'up')}
                              className="p-1.5 rounded-[8px] text-[#6B7280] hover:text-[#111827] hover:bg-[#F7F8FC] cursor-pointer"
                              title="Geser Naik"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                          )}
                          {index < sortedRundown.length - 1 && (
                            <button
                              onClick={() => reorderRundownItem(item.id, 'down')}
                              className="p-1.5 rounded-[8px] text-[#6B7280] hover:text-[#111827] hover:bg-[#F7F8FC] cursor-pointer"
                              title="Geser Turun"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW (Desktop + Mobile Stacked Cards) */
        <>
          <Card padding="none" className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto max-h-[640px]">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="sticky top-0 z-10 bg-[#F7F8FC] border-b border-[#E5E7EB]">
                  <tr className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                    <th className="py-3.5 px-3">No</th>
                    <th className="py-3.5 px-3">Waktu ({tzShort})</th>
                    <th className="py-3.5 px-4">Sesi & Lokasi</th>
                    <th className="py-3.5 px-3">Divisi</th>
                    <th className="py-3.5 px-3">
                      <span title="PIC (Person In Charge)">Penanggung jawab</span>
                    </th>
                    <th className="py-3.5 px-3">Catatan Operasional</th>
                    <th className="py-3.5 px-3">Status</th>
                    {canManageRundown && <th className="py-3.5 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {sortedRundown.map((item, idx) => {
                    const pic = users.find((u) => u.id === item.picId);
                    const div = divisions.find((d) => d.id === item.divisionId);
                    const hasConflict = (overlappingMap[item.id] || []).length > 0;
                    const isNext = item.id === nextSessionId && item.status !== 'Sedang Berlangsung';

                    return (
                      <tr key={item.id} className="hover:bg-[#F7F8FC] evora-transition">
                        <td className="py-3.5 px-3 font-mono text-xs text-[#6B7280]">{idx + 1}</td>
                        <td className="py-3.5 px-3 font-mono font-semibold text-xs text-[#111827] whitespace-nowrap tabular-nums">
                          {item.startTime}–{item.endTime}
                          {hasConflict && (
                            <span className="block text-[10px] text-[#B45309] font-sans mt-0.5">
                              Beririsan waktu
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#111827] flex items-center gap-2">
                            <span>{item.title}</span>
                            {isNext && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E6F8F4] text-[#0B7F6B]">
                                Berikutnya
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#6B7280] mt-0.5">{item.location}</div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap text-xs text-[#374151]">
                          {div?.name || '-'}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap text-xs text-[#111827]">
                          {pic?.name || '-'}
                        </td>
                        <td className="py-3.5 px-3 max-w-xs text-xs text-[#6B7280]">
                          {item.operationalNotes || item.techRequirements || '-'}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <RundownStatusBadge status={item.status} />
                        </td>
                        {canManageRundown && (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditModal(item)}
                            >
                              Edit
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="md:hidden space-y-3">
            {sortedRundown.map((item, idx) => {
              const pic = users.find((u) => u.id === item.picId);
              const div = divisions.find((d) => d.id === item.divisionId);
              const isNext = item.id === nextSessionId && item.status !== 'Sedang Berlangsung';

              return (
                <Card key={item.id} padding="sm" className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#111827] tabular-nums">
                      #{idx + 1} · {item.startTime}–{item.endTime} {tzShort}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isNext && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E6F8F4] text-[#0B7F6B]">
                          Berikutnya
                        </span>
                      )}
                      <RundownStatusBadge status={item.status} />
                    </div>
                  </div>
                  <p className="font-semibold text-[14px] text-[#111827]">{item.title}</p>
                  <p className="text-xs text-[#6B7280]">
                    {item.location} · {div?.name || '-'} · Penanggung jawab: {pic?.name || '-'}
                  </p>
                  {canManageRundown && (
                    <div className="pt-2 border-t border-[#E5E7EB] flex justify-end">
                      <Button variant="outline" size="sm" onClick={() => openEditModal(item)}>
                        Edit Sesi
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Edit / Create Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="evora-card max-w-xl w-full p-6 my-auto max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E7EB]">
              <div>
                <h3 className="font-semibold text-[18px] text-[#111827]">
                  {editingItem ? 'Edit Sesi Rundown' : 'Tambah Sesi Rundown'}
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Perubahan waktu akan dievaluasi otomatis terhadap tugas terkait.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                aria-label="Tutup modal rundown"
                className="text-[#6B7280] hover:text-[#111827] p-1.5 rounded-[8px] hover:bg-[#F7F8FC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="mt-4 space-y-4 overflow-y-auto flex-1 pr-1 text-[13px]">
              {formError && (
                <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[#DC2626] text-xs">
                  {formError}
                </div>
              )}

              {isTimeChanged && affectedTasksCount > 0 && (
                <div className="p-3 rounded-[12px] bg-[#FEF3C7] border border-[#B45309]/25 text-[#111827] flex items-start gap-2.5 text-xs">
                  <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#B45309]">
                      Perubahan Waktu: {editingItem.startTime}–{editingItem.endTime} →{' '}
                      {formStartTime}–{formEndTime} {tzShort}
                    </p>
                    <p className="mt-0.5 text-[#374151]">
                      Sesi ini terhubung ke <strong>{affectedTasksCount} tugas</strong>. Menyimpan perubahan akan memicu Peringatan Dampak di pusat komunikasi.
                    </p>
                  </div>
                </div>
              )}

              {formOverlaps.length > 0 && (
                <div className="p-3 rounded-[12px] bg-[#FEF3C7] border border-[#B45309]/25 text-[#111827] flex items-start gap-2.5 text-xs">
                  <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#B45309]">Peringatan Bentrok / Irisan Jadwal</p>
                    <p className="mt-0.5 text-[#374151]">
                      Jam sesi bersinggungan dengan:{' '}
                      <strong>
                        {formOverlaps
                          .map((o) => `${o.title} (${o.startTime}–${o.endTime})`)
                          .join(', ')}
                      </strong>
                      .
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="rd-title" className="font-medium text-[#111827] block mb-1.5 text-xs">
                  Nama Sesi
                </label>
                <input
                  id="rd-title"
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="evora-input"
                  required
                />
              </div>

              <div>
                <label htmlFor="rd-desc" className="font-medium text-[#111827] block mb-1.5 text-xs">
                  Deskripsi Kegiatan
                </label>
                <textarea
                  id="rd-desc"
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="evora-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rd-start" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    Jam Mulai ({tzShort})
                  </label>
                  <input
                    id="rd-start"
                    type="time"
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                    className="evora-input font-mono"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="rd-end" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    Jam Selesai ({tzShort})
                  </label>
                  <input
                    id="rd-end"
                    type="time"
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className="evora-input font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rd-loc" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    Lokasi
                  </label>
                  <input
                    id="rd-loc"
                    type="text"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    className="evora-input"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="rd-div" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    Divisi
                  </label>
                  <select
                    id="rd-div"
                    value={formDivisionId}
                    onChange={(e) => setFormDivisionId(e.target.value)}
                    className="evora-input"
                  >
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rd-pic" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    <span title="PIC (Person In Charge)">Penanggung jawab</span> Sesi
                  </label>
                  <select
                    id="rd-pic"
                    value={formPicId}
                    onChange={(e) => setFormPicId(e.target.value)}
                    className="evora-input"
                  >
                    {activeUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="rd-status" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    Status
                  </label>
                  <select
                    id="rd-status"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as RundownStatus)}
                    className="evora-input"
                  >
                    {RUNDOWN_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="rd-tech" className="font-medium text-[#111827] block mb-1.5 text-xs">
                  Kebutuhan Teknis
                </label>
                <input
                  id="rd-tech"
                  type="text"
                  value={formTech}
                  onChange={(e) => setFormTech(e.target.value)}
                  className="evora-input"
                />
              </div>

              <div>
                <label htmlFor="rd-ops" className="font-medium text-[#111827] block mb-1.5 text-xs">
                  Catatan Operasional
                </label>
                <textarea
                  id="rd-ops"
                  rows={2}
                  value={formOperationalNotes}
                  onChange={(e) => setFormOperationalNotes(e.target.value)}
                  placeholder="Instruksi koordinasi ruang, transisi antar sesi, atau catatan lapangan..."
                  className="evora-input"
                />
              </div>

              <div className="pt-4 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" loading={isSaving}>
                  {editingItem ? 'Simpan Perubahan' : 'Tambah Sesi'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Audit History Modal */}
      {historyItem && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="evora-card max-w-md w-full p-5">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#6D5DFB]" />
                <h4 className="font-semibold text-[16px] text-[#111827]">
                  Riwayat Perubahan Jadwal
                </h4>
              </div>
              <button
                onClick={() => setHistoryItem(null)}
                aria-label="Tutup riwayat"
                className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[8px] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 space-y-2.5 max-h-80 overflow-y-auto pr-1 text-xs">
              <p className="font-semibold text-[#111827]">{historyItem.title}</p>
              {historyItem.history.map((h) => (
                <div key={h.id} className="p-3 rounded-[10px] bg-[#F7F8FC] border border-[#E5E7EB]">
                  <p className="font-medium text-[#111827]">{h.changeDescription}</p>
                  {h.oldTime && h.newTime && (
                    <p className="font-mono text-[#5B4AE8] font-semibold mt-1 tabular-nums">
                      {h.oldTime} → {h.newTime}
                    </p>
                  )}
                  <p className="text-[11px] text-[#6B7280] mt-1">
                    {h.userName} · {formatEventTimestamp(h.timestamp, eventInfo.timezone)}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setHistoryItem(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingId)}
        onClose={() => setDeletingId(null)}
        onConfirm={async () => {
          if (deletingId) {
            await deleteRundownItem(deletingId);
            setDeletingId(null);
          }
        }}
        title="Hapus Sesi Rundown?"
        description="Apakah kamu yakin ingin menghapus sesi ini dari jadwal master acara?"
        impactNote="Sesi akan dihapus permanen dan tautan dengan tugas terkait akan dilepas."
        confirmLabel="Hapus Sesi"
        tone="danger"
      />
    </div>
  );
};
