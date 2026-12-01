import React, { useMemo, useState } from 'react';
import { useEvent } from '../../context/EventContext';
import { Task, TaskPriority, TaskStatus } from '../../types';
import { MeetingToTaskModal } from '../ai/MeetingToTaskModal';
import { formatOfficialEventDate } from '../../utils/dateUtils';
import { UserAvatar } from '../common/UserAvatar';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { TaskPriorityBadge, TaskStatusBadge } from '../common/StatusBadge';
import { EmptyState } from '../common/EmptyState';
import { ConfirmDialog } from '../common/Modal';
import { TASK_STATUS_META } from '../../styles/tokens';
import {
  AlertCircle,
  Calendar,
  CheckSquare,
  Edit2,
  Kanban,
  Link as LinkIcon,
  ListTodo,
  MessageSquarePlus,
  Plus,
  Search,
  Sparkles,
  Table as TableIcon,
  Trash2,
  X,
} from 'lucide-react';

interface TasksViewProps {
  onNavigateTab: (tabId: string) => void;
}

const TASK_STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'Done', 'Blocked'];

export const TasksView: React.FC<TasksViewProps> = ({ onNavigateTab }) => {
  const {
    eventInfo,
    currentUser,
    tasks,
    divisions,
    users,
    rundown,
    canPerform,
    canEditTask,
    hasFinePerm,
    createTask,
    updateTask,
    deleteTask,
    addTaskNote,
  } = useEvent();

  const [scopeTab, setScopeTab] = useState<'all' | 'mine' | 'division'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDivision, setSelectedDivision] = useState<string>('all');
  const [selectedPic, setSelectedPic] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [onlyBlockedOrDelayed, setOnlyBlockedOrDelayed] = useState(false);

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [selectedTaskDetailId, setSelectedTaskDetailId] = useState<string | null>(null);
  const [newNoteText, setNewNoteText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDivisionId, setFormDivisionId] = useState('');
  const [formPicId, setFormPicId] = useState('');
  const [formPriority, setFormPriority] = useState<TaskPriority>('Sedang');
  const [formStartDate, setFormStartDate] = useState('');
  const [formDeadline, setFormDeadline] = useState('');
  const [formStatus, setFormStatus] = useState<TaskStatus>('To Do');
  const [formRelatedRundownId, setFormRelatedRundownId] = useState('');
  const [formChecklistText, setFormChecklistText] = useState('');
  const [formNotesText, setFormNotesText] = useState('');
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({});

  const activeUsers = useMemo(
    () => users.filter((u) => u.membershipStatus === 'active'),
    [users]
  );

  const selectedTaskDetail = useMemo(
    () => tasks.find((t) => t.id === selectedTaskDetailId) || null,
    [tasks, selectedTaskDetailId]
  );

  const isTaskDelayed = (t: Task): boolean => {
    if (t.status === 'Done') return false;
    if (t.status === 'Blocked') return true;
    if (eventInfo?.eventDate && t.deadline && t.deadline < eventInfo.eventDate && t.status === 'To Do') {
      return true;
    }
    return false;
  };

  const filteredTasks = useMemo(() => {
    if (!currentUser) return [];
    return tasks.filter((t) => {
      if (scopeTab === 'mine') {
        if (t.picId !== currentUser.id && !t.supportingMemberIds.includes(currentUser.id)) {
          return false;
        }
      } else if (scopeTab === 'division') {
        if (t.divisionId !== currentUser.divisionId) return false;
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchDesc = t.description.toLowerCase().includes(q);
        const pic = users.find((u) => u.id === t.picId);
        const matchPic = pic && pic.name.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchPic) return false;
      }

      if (selectedDivision !== 'all' && t.divisionId !== selectedDivision) return false;
      if (selectedPic !== 'all' && t.picId !== selectedPic) return false;
      if (selectedPriority !== 'all' && t.priority !== selectedPriority) return false;
      if (selectedStatus !== 'all' && t.status !== selectedStatus) return false;
      if (onlyBlockedOrDelayed && !isTaskDelayed(t)) return false;

      return true;
    });
  }, [
    tasks,
    scopeTab,
    currentUser,
    searchQuery,
    selectedDivision,
    selectedPic,
    selectedPriority,
    selectedStatus,
    onlyBlockedOrDelayed,
    eventInfo?.eventDate,
    users,
  ]);

  if (!currentUser || !eventInfo) return null;

  const canCreateAnyTask = canPerform('create_task');
  const isDivisionCoordOnly =
    currentUser.role === 'division_coordinator' && !hasFinePerm('manage_tasks');
  const isMemberOnly = currentUser.role === 'member' && !hasFinePerm('manage_tasks');

  const openCreateModal = () => {
    const defaultDiv = isDivisionCoordOnly
      ? currentUser.divisionId
      : divisions[0]?.id || currentUser.divisionId || '';
    const defaultPic =
      activeUsers.find((u) => u.divisionId === defaultDiv)?.id || activeUsers[0]?.id || '';

    setEditingTask(null);
    setFormTitle('');
    setFormDescription('');
    setFormDivisionId(defaultDiv);
    setFormPicId(defaultPic);
    setFormPriority('Sedang');
    setFormStartDate('');
    setFormDeadline(eventInfo.eventDate || '');
    setFormStatus('To Do');
    setFormRelatedRundownId('');
    setFormChecklistText('Konfirmasi kebutuhan tugas\nLaporkan progres ke koordinator');
    setFormNotesText('');
    setFormErrors({});
    setIsCreateOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setFormTitle(task.title);
    setFormDescription(task.description);
    setFormDivisionId(task.divisionId);
    setFormPicId(task.picId || activeUsers[0]?.id || '');
    setFormPriority(task.priority);
    setFormStartDate(task.startDate || '');
    setFormDeadline(task.deadline || '');
    setFormStatus(task.status);
    setFormRelatedRundownId(task.relatedRundownId || '');
    setFormChecklistText(task.checklist.map((c) => c.title).join('\n'));
    setFormNotesText('');
    setFormErrors({});
    setIsCreateOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { [key: string]: string } = {};

    if (!formTitle.trim()) errors.title = 'Judul tugas wajib diisi';
    if (!formPicId) errors.pic = 'Setiap tugas wajib memiliki penanggung jawab aktif';
    if (formStartDate && formDeadline && formStartDate > formDeadline) {
      errors.deadline = 'Tenggat waktu tidak boleh lebih awal dari tanggal mulai';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const parsedChecklist = formChecklistText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title, idx) => {
        const existingItem = editingTask?.checklist.find((c) => c.title === title);
        return (
          existingItem || {
            id: `chk-${Date.now()}-${idx}`,
            title,
            completed: false,
          }
        );
      });

    setIsSaving(true);
    try {
      if (editingTask) {
        const updatedNotes = formNotesText.trim()
          ? [...editingTask.notes, `${currentUser.name}: ${formNotesText.trim()}`]
          : editingTask.notes;

        const payload: Partial<Task> = {
          title: formTitle.trim(),
          description: formDescription.trim(),
          priority: formPriority,
          startDate: formStartDate,
          deadline: formDeadline,
          status: formStatus,
          relatedRundownId: formRelatedRundownId || undefined,
          checklist: parsedChecklist,
          notes: updatedNotes,
        };
        if (!isMemberOnly) {
          payload.divisionId = formDivisionId;
          payload.picId = formPicId;
        }

        const res = await updateTask(editingTask.id, payload);
        if (res.ok) {
          setIsCreateOpen(false);
        } else if (res.error) {
          setFormErrors({ submit: res.error });
        }
      } else {
        const res = await createTask({
          title: formTitle.trim(),
          description: formDescription.trim(),
          divisionId: formDivisionId,
          picId: formPicId,
          supportingMemberIds: [],
          priority: formPriority,
          startDate: formStartDate,
          deadline: formDeadline,
          status: formStatus,
          relatedRundownId: formRelatedRundownId || undefined,
          dependencies: [],
          checklist: parsedChecklist,
          notes: formNotesText.trim() ? [`${currentUser.name}: ${formNotesText.trim()}`] : [],
        });
        if (res.ok) {
          setIsCreateOpen(false);
        } else if (res.error) {
          setFormErrors({ submit: res.error });
        }
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleChecklistItem = async (task: Task, itemId: string) => {
    const nextChecklist = task.checklist.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );
    await updateTask(task.id, { checklist: nextChecklist });
  };

  const handleAddDetailNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTaskDetail || !newNoteText.trim()) return;
    await addTaskNote(selectedTaskDetail.id, newNoteText.trim());
    setNewNoteText('');
  };

  return (
    <div className="space-y-5">
      {/* Scope Switcher & Primary Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 bg-white border border-[#E5E7EB] p-1 rounded-[12px] self-start shadow-2xs">
          <button
            onClick={() => setScopeTab('all')}
            className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium cursor-pointer evora-transition ${
              scopeTab === 'all'
                ? 'bg-[#6D5DFB] text-white shadow-xs font-semibold'
                : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F7F8FC]'
            }`}
          >
            Semua Tugas ({tasks.length})
          </button>
          <button
            onClick={() => setScopeTab('mine')}
            className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium cursor-pointer evora-transition ${
              scopeTab === 'mine'
                ? 'bg-[#6D5DFB] text-white shadow-xs font-semibold'
                : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F7F8FC]'
            }`}
          >
            Tugas Saya (
            {
              tasks.filter(
                (t) => t.picId === currentUser.id || t.supportingMemberIds.includes(currentUser.id)
              ).length
            }
            )
          </button>
          {currentUser.divisionId && (
            <button
              onClick={() => setScopeTab('division')}
              className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium cursor-pointer evora-transition ${
                scopeTab === 'division'
                  ? 'bg-[#6D5DFB] text-white shadow-xs font-semibold'
                  : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F7F8FC]'
              }`}
            >
              Divisi Saya ({tasks.filter((t) => t.divisionId === currentUser.divisionId).length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-white border border-[#E5E7EB] p-1 rounded-[12px] shadow-2xs">
            <button
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer evora-transition ${
                viewMode === 'table'
                  ? 'bg-[#6D5DFB] text-white shadow-xs font-semibold'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              Tabel
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer evora-transition ${
                viewMode === 'kanban'
                  ? 'bg-[#6D5DFB] text-white shadow-xs font-semibold'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Kanban
            </button>
          </div>

          {canCreateAnyTask && (
            <>
              <Button
                variant="outline"
                size="md"
                onClick={() => setIsAiModalOpen(true)}
                leftIcon={<Sparkles className="w-4 h-4 text-[#6D5DFB]" />}
              >
                Dari Notula Rapat
              </Button>

              <Button
                variant="primary"
                size="md"
                onClick={openCreateModal}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Tambah Tugas
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <Card padding="sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Cari tugas"
              placeholder="Cari judul tugas, deskripsi, atau penanggung jawab..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="evora-input pl-9 pr-3 py-2 text-[13px]"
            />
          </div>

          <select
            aria-label="Filter divisi"
            value={selectedDivision}
            onChange={(e) => setSelectedDivision(e.target.value)}
            className="evora-input w-auto text-[12px] py-2 px-3 cursor-pointer"
          >
            <option value="all">Semua Divisi</option>
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter penanggung jawab"
            value={selectedPic}
            onChange={(e) => setSelectedPic(e.target.value)}
            className="evora-input w-auto text-[12px] py-2 px-3 cursor-pointer"
          >
            <option value="all">Semua Penanggung Jawab</option>
            {activeUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter prioritas"
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="evora-input w-auto text-[12px] py-2 px-3 cursor-pointer"
          >
            <option value="all">Semua Prioritas</option>
            <option value="Mendesak">Mendesak</option>
            <option value="Tinggi">Tinggi</option>
            <option value="Sedang">Sedang</option>
            <option value="Rendah">Rendah</option>
          </select>

          <select
            aria-label="Filter status tugas"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="evora-input w-auto text-[12px] py-2 px-3 cursor-pointer"
          >
            <option value="all">Semua Status</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {TASK_STATUS_META[s].label}
              </option>
            ))}
          </select>

          <button
            onClick={() => setOnlyBlockedOrDelayed((prev) => !prev)}
            className={`min-h-[40px] text-[12px] px-3 py-2 rounded-[12px] border font-medium flex items-center gap-1.5 cursor-pointer evora-transition ${
              onlyBlockedOrDelayed
                ? 'bg-[#FEF3C7] border-[#B45309]/30 text-[#B45309] font-semibold'
                : 'bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F7F8FC]'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5 text-[#B45309]" />
            Terhambat
          </button>
        </div>
      </Card>

      {/* Main Content */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<ListTodo className="w-6 h-6" />}
          title="Tidak ada tugas yang sesuai"
          description="Belum ada tugas yang cocok dengan filter atau pencarian saat ini. Ubah filter atau tambahkan tugas baru."
          actionLabel={canCreateAnyTask ? 'Tambah Tugas' : undefined}
          onAction={canCreateAnyTask ? openCreateModal : undefined}
        />
      ) : viewMode === 'table' ? (
        <>
          {/* Desktop Sticky-Header Table */}
          <Card padding="none" className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto max-h-[640px]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-[#F7F8FC] border-b border-[#E5E7EB]">
                  <tr className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                    <th className="py-3.5 px-4">Tugas</th>
                    <th className="py-3.5 px-3">Divisi</th>
                    <th className="py-3.5 px-3">
                      <span title="PIC (Person In Charge)">Penanggung jawab</span>
                    </th>
                    <th className="py-3.5 px-3">Prioritas</th>
                    <th className="py-3.5 px-3">Tenggat</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 px-3">Checklist</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-[13px] text-[#111827]">
                  {filteredTasks.map((task) => {
                    const pic = users.find((u) => u.id === task.picId);
                    const div = divisions.find((d) => d.id === task.divisionId);
                    const relatedRundown = task.relatedRundownId
                      ? rundown.find((r) => r.id === task.relatedRundownId)
                      : null;
                    const completedChecklist = task.checklist.filter((c) => c.completed).length;
                    const userCanEdit = canEditTask(task);
                    const userCanDelete = canPerform('create_task', task.divisionId);
                    const delayed = isTaskDelayed(task);

                    return (
                      <tr key={task.id} className="hover:bg-[#F7F8FC] evora-transition">
                        <td className="py-3.5 px-4 max-w-sm">
                          <button
                            onClick={() => setSelectedTaskDetailId(task.id)}
                            className="font-semibold text-[#111827] hover:text-[#5B4AE8] text-left leading-snug cursor-pointer"
                          >
                            {task.title}
                          </button>
                          {task.description && (
                            <p className="text-xs text-[#6B7280] line-clamp-1 mt-0.5">
                              {task.description}
                            </p>
                          )}
                          {relatedRundown && (
                            <button
                              onClick={() => onNavigateTab('rundown')}
                              className="inline-flex items-center gap-1 text-[11px] text-[#5B4AE8] hover:underline mt-1 cursor-pointer"
                            >
                              <LinkIcon className="w-3 h-3" />
                              {relatedRundown.title} ({relatedRundown.startTime})
                            </button>
                          )}
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap text-xs text-[#374151]">
                          {div?.name || 'Umum'}
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {pic ? (
                            <div className="flex items-center gap-2">
                              <UserAvatar name={pic.name} size="xs" />
                              <span className="text-xs font-medium text-[#111827]">{pic.name}</span>
                            </div>
                          ) : (
                            <span className="text-[#B45309] text-xs font-medium">
                              Belum ditentukan
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <TaskPriorityBadge priority={task.priority} />
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-mono text-xs text-[#374151] tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-[#6B7280]" />
                            {task.deadline || 'Belum ditetapkan'}
                          </div>
                          {delayed && (
                            <span className="text-[11px] font-semibold text-[#B45309] mt-0.5 block">
                              Perlu perhatian
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {userCanEdit ? (
                            <select
                              aria-label={`Ubah status tugas ${task.title}`}
                              value={task.status}
                              onChange={(e) =>
                                updateTask(task.id, { status: e.target.value as TaskStatus })
                              }
                              className={`text-xs font-semibold py-1.5 px-2.5 rounded-full border cursor-pointer ${TASK_STATUS_META[task.status].bgClass} ${TASK_STATUS_META[task.status].textClass} ${TASK_STATUS_META[task.status].borderClass}`}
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
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap font-mono text-xs text-[#6B7280] tabular-nums">
                          {task.checklist.length > 0
                            ? `${completedChecklist}/${task.checklist.length}`
                            : '-'}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => setSelectedTaskDetailId(task.id)}
                              className="p-2 rounded-[10px] text-[#6B7280] hover:text-[#5B4AE8] hover:bg-[#EFEDFF] cursor-pointer evora-transition"
                              title="Detail Tugas"
                            >
                              <ListTodo className="w-4 h-4" />
                            </button>
                            {userCanEdit && (
                              <button
                                onClick={() => openEditModal(task)}
                                className="p-2 rounded-[10px] text-[#6B7280] hover:text-[#5B4AE8] hover:bg-[#EFEDFF] cursor-pointer evora-transition"
                                title="Edit Tugas"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}
                            {userCanDelete && (
                              <button
                                onClick={() => setDeletingTaskId(task.id)}
                                className="p-2 rounded-[10px] text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer evora-transition"
                                title="Hapus Tugas"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Stacked Cards (360px safe) */}
          <div className="md:hidden space-y-3">
            {filteredTasks.map((task) => {
              const pic = users.find((u) => u.id === task.picId);
              const div = divisions.find((d) => d.id === task.divisionId);
              const userCanEdit = canEditTask(task);
              const userCanDelete = canPerform('create_task', task.divisionId);
              const completedChecklist = task.checklist.filter((c) => c.completed).length;

              return (
                <Card key={task.id} padding="sm" className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      onClick={() => setSelectedTaskDetailId(task.id)}
                      className="text-left font-semibold text-[14px] text-[#111827] leading-snug cursor-pointer"
                    >
                      {task.title}
                    </button>
                    <TaskPriorityBadge priority={task.priority} />
                  </div>

                  {task.description && (
                    <p className="text-xs text-[#6B7280] line-clamp-2">{task.description}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
                    <div className="flex items-center gap-2">
                      {pic && <UserAvatar name={pic.name} size="xs" />}
                      <span>
                        {pic?.name || 'Belum ditentukan'} · {div?.name || 'Umum'}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums">
                      {task.deadline || '-'}
                      {task.checklist.length > 0 &&
                        ` · ${completedChecklist}/${task.checklist.length}`}
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
                    {userCanEdit ? (
                      <select
                        aria-label={`Ubah status tugas ${task.title}`}
                        value={task.status}
                        onChange={(e) =>
                          updateTask(task.id, { status: e.target.value as TaskStatus })
                        }
                        className={`min-h-[40px] text-xs font-semibold py-1 px-2.5 rounded-full border cursor-pointer ${TASK_STATUS_META[task.status].bgClass} ${TASK_STATUS_META[task.status].textClass} ${TASK_STATUS_META[task.status].borderClass}`}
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

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setSelectedTaskDetailId(task.id)}
                        className="min-h-[40px] px-3 rounded-[10px] text-xs font-semibold text-[#5B4AE8] bg-[#EFEDFF] cursor-pointer"
                      >
                        Detail
                      </button>
                      {userCanEdit && (
                        <button
                          onClick={() => openEditModal(task)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[10px] text-[#6B7280] hover:bg-[#F7F8FC] cursor-pointer"
                          aria-label="Edit Tugas"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                      {userCanDelete && (
                        <button
                          onClick={() => setDeletingTaskId(task.id)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[10px] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                          aria-label="Hapus Tugas"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      ) : (
        /* KANBAN BOARD */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {TASK_STATUSES.map((status) => {
            const columnTasks = filteredTasks.filter((t) => t.status === status);
            const statusMeta = TASK_STATUS_META[status];

            return (
              <div
                key={status}
                className="bg-white p-3.5 rounded-[16px] border border-[#E5E7EB] flex flex-col max-h-[calc(100vh-280px)] shadow-2xs"
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E5E7EB]">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${statusMeta.dotClass}`} />
                    <h4 className="text-[13px] font-semibold text-[#111827]">{statusMeta.label}</h4>
                  </div>
                  <span className="text-xs font-mono font-semibold text-[#6B7280] bg-[#F7F8FC] px-2 py-0.5 rounded-full tabular-nums">
                    {columnTasks.length}
                  </span>
                </div>

                <div className="overflow-y-auto space-y-2.5 flex-1 pr-0.5">
                  {columnTasks.map((task) => {
                    const pic = users.find((u) => u.id === task.picId);
                    const div = divisions.find((d) => d.id === task.divisionId);

                    return (
                      <div
                        key={task.id}
                        onClick={() => setSelectedTaskDetailId(task.id)}
                        className="p-3.5 bg-[#F7F8FC]/60 rounded-[12px] border border-[#E5E7EB] hover:border-[#6D5DFB]/40 hover:bg-white evora-transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] mb-2">
                          <span className="text-[#6B7280] font-medium truncate">
                            {div?.name || 'Umum'}
                          </span>
                          <TaskPriorityBadge priority={task.priority} />
                        </div>

                        <h5 className="text-[13px] font-semibold text-[#111827] leading-snug">
                          {task.title}
                        </h5>

                        <div className="flex items-center justify-between text-[11px] text-[#6B7280] mt-3 pt-2.5 border-t border-[#E5E7EB]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {pic && <UserAvatar name={pic.name} size="xs" />}
                            <span className="truncate max-w-[110px]">
                              {pic ? pic.name : 'Belum ditentukan'}
                            </span>
                          </div>
                          <span className="font-mono tabular-nums shrink-0">
                            {task.deadline ? task.deadline.slice(5) : '-'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="evora-card max-w-2xl w-full p-6 my-auto max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E7EB]">
              <h3 className="font-semibold text-[18px] text-[#111827]">
                {editingTask ? 'Edit Tugas' : 'Buat Tugas Baru'}
              </h3>
              <button
                onClick={() => setIsCreateOpen(false)}
                aria-label="Tutup modal tugas"
                className="text-[#6B7280] hover:text-[#111827] p-1.5 rounded-[8px] hover:bg-[#F7F8FC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="mt-4 space-y-4 overflow-y-auto flex-1 pr-1 text-[13px]">
              {formErrors.submit && (
                <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[#DC2626] text-xs">
                  {formErrors.submit}
                </div>
              )}

              <div>
                <label htmlFor="task-title" className="font-medium text-[#111827] block mb-1.5 text-xs">
                  Judul Tugas <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="task-title"
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Contoh: Finalisasi Naskah MC & Cue Card"
                  className="evora-input"
                />
                {formErrors.title && (
                  <p className="text-xs text-[#DC2626] mt-1">{formErrors.title}</p>
                )}
              </div>

              <div>
                <label htmlFor="task-desc" className="font-medium text-[#111827] block mb-1.5 text-xs">
                  Deskripsi & Instruksi Kerja
                </label>
                <textarea
                  id="task-desc"
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Instruksi jelas mengenai tugas dan koordinasi..."
                  className="evora-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-div" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    Divisi
                  </label>
                  <select
                    id="task-div"
                    value={formDivisionId}
                    disabled={isDivisionCoordOnly || (editingTask !== null && isMemberOnly)}
                    onChange={(e) => setFormDivisionId(e.target.value)}
                    className="evora-input disabled:bg-[#F7F8FC]"
                  >
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="task-pic" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    <span title="PIC (Person In Charge)">Penanggung jawab</span>{' '}
                    <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    id="task-pic"
                    value={formPicId}
                    disabled={editingTask !== null && isMemberOnly}
                    onChange={(e) => setFormPicId(e.target.value)}
                    className="evora-input disabled:bg-[#F7F8FC]"
                  >
                    <option value="" disabled>
                      Pilih anggota aktif sebagai penanggung jawab...
                    </option>
                    {activeUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} — {u.roleTitle}
                      </option>
                    ))}
                  </select>
                  {formErrors.pic && (
                    <p className="text-xs text-[#DC2626] mt-1">{formErrors.pic}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="task-prio" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    Prioritas
                  </label>
                  <select
                    id="task-prio"
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as TaskPriority)}
                    className="evora-input"
                  >
                    <option value="Rendah">Rendah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Tinggi">Tinggi</option>
                    <option value="Mendesak">Mendesak</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="task-status" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    Status
                  </label>
                  <select
                    id="task-status"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as TaskStatus)}
                    className="evora-input"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {TASK_STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="task-start" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    Tanggal Mulai
                  </label>
                  <input
                    id="task-start"
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="evora-input"
                  />
                </div>

                <div>
                  <label htmlFor="task-deadline" className="font-medium text-[#111827] block mb-1.5 text-xs">
                    Tenggat Waktu
                  </label>
                  <input
                    id="task-deadline"
                    type="date"
                    value={formDeadline}
                    onChange={(e) => setFormDeadline(e.target.value)}
                    className="evora-input"
                  />
                  {formErrors.deadline && (
                    <p className="text-xs text-[#DC2626] mt-1">{formErrors.deadline}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="task-rundown" className="font-medium text-[#111827] block mb-1.5 text-xs">
                  Hubungkan dengan Sesi Rundown
                </label>
                <select
                  id="task-rundown"
                  value={formRelatedRundownId}
                  onChange={(e) => setFormRelatedRundownId(e.target.value)}
                  className="evora-input"
                >
                  <option value="">Tidak terhubung spesifik ke rundown</option>
                  {rundown.map((r) => (
                    <option key={r.id} value={r.id}>
                      [{r.startTime}–{r.endTime}] {r.title} ({r.location})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[#6B7280] mt-1">
                  Perubahan jam sesi rundown terkait akan memicu Peringatan Dampak untuk tugas ini.
                </p>
              </div>

              <div>
                <label htmlFor="task-checklist" className="font-medium text-[#111827] block mb-1.5 text-xs">
                  Checklist Langkah Kerja (satu item per baris)
                </label>
                <textarea
                  id="task-checklist"
                  rows={3}
                  value={formChecklistText}
                  onChange={(e) => setFormChecklistText(e.target.value)}
                  placeholder="Contoh: Cek kelengkapan alat&#10;Konfirmasi ke koordinator"
                  className="evora-input"
                />
              </div>

              <div>
                <label htmlFor="task-notes" className="font-medium text-[#111827] block mb-1.5 text-xs">
                  Catatan Tambahan {editingTask ? '(Ditambahkan ke log catatan)' : ''}
                </label>
                <input
                  id="task-notes"
                  type="text"
                  value={formNotesText}
                  onChange={(e) => setFormNotesText(e.target.value)}
                  placeholder="Catatan koordinasi atau kendala..."
                  className="evora-input"
                />
              </div>

              <div className="pt-4 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" loading={isSaving}>
                  {editingTask ? 'Simpan Perubahan' : 'Buat Tugas'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Detail Modal */}
      {selectedTaskDetail && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="evora-card max-w-lg w-full p-6 my-auto max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <TaskStatusBadge status={selectedTaskDetail.status} />
                <TaskPriorityBadge priority={selectedTaskDetail.priority} />
              </div>
              <button
                onClick={() => setSelectedTaskDetailId(null)}
                aria-label="Tutup detail tugas"
                className="text-[#6B7280] hover:text-[#111827] p-1.5 rounded-[8px] hover:bg-[#F7F8FC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 overflow-y-auto flex-1 pr-1 text-[13px]">
              <div>
                <h3 className="text-[17px] font-semibold text-[#111827] leading-snug">
                  {selectedTaskDetail.title}
                </h3>
                <p className="text-[#374151] mt-2 leading-relaxed bg-[#F7F8FC] p-3.5 rounded-[12px] border border-[#E5E7EB] text-xs">
                  {selectedTaskDetail.description || 'Tidak ada deskripsi tambahan.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-[#F7F8FC] p-3.5 rounded-[12px] border border-[#E5E7EB] text-xs">
                <div>
                  <span className="text-[11px] text-[#6B7280] block">Divisi</span>
                  <span className="font-semibold text-[#111827]">
                    {divisions.find((d) => d.id === selectedTaskDetail.divisionId)?.name || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#6B7280] block" title="PIC (Person In Charge)">
                    Penanggung jawab
                  </span>
                  <span className="font-semibold text-[#111827]">
                    {users.find((u) => u.id === selectedTaskDetail.picId)?.name || 'Belum ditugaskan'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#6B7280] block">Tanggal Mulai</span>
                  <span className="font-mono text-[#111827] tabular-nums">
                    {selectedTaskDetail.startDate
                      ? formatOfficialEventDate(selectedTaskDetail.startDate, false)
                      : 'Tidak ditetapkan'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#6B7280] block">Tenggat Waktu</span>
                  <span className="font-mono text-[#111827] tabular-nums">
                    {selectedTaskDetail.deadline
                      ? formatOfficialEventDate(selectedTaskDetail.deadline, false)
                      : 'Tidak ditetapkan'}
                  </span>
                </div>
              </div>

              {/* Checklist */}
              <div>
                <h4 className="font-semibold text-[#111827] flex items-center gap-1.5 mb-2 text-xs">
                  <CheckSquare className="w-4 h-4 text-[#6D5DFB]" />
                  Checklist ({selectedTaskDetail.checklist.filter((c) => c.completed).length}/
                  {selectedTaskDetail.checklist.length})
                </h4>
                {selectedTaskDetail.checklist.length === 0 ? (
                  <p className="text-xs text-[#6B7280]">Belum ada item checklist.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedTaskDetail.checklist.map((item) => (
                      <label
                        key={item.id}
                        className="flex items-center gap-2.5 p-2.5 rounded-[10px] hover:bg-[#F7F8FC] text-[#111827] cursor-pointer border border-[#E5E7EB]/70 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={item.completed}
                          disabled={!canEditTask(selectedTaskDetail)}
                          onChange={() =>
                            handleToggleChecklistItem(selectedTaskDetail, item.id)
                          }
                          className="h-4 w-4 rounded border-[#E5E7EB] text-[#6D5DFB] focus:ring-[#6D5DFB]"
                        />
                        <span className={item.completed ? 'line-through text-[#6B7280]' : ''}>
                          {item.title}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Notes */}
              <div className="pt-3 border-t border-[#E5E7EB]">
                <h4 className="font-semibold text-[#111827] mb-2 text-xs">Catatan Tugas</h4>
                {selectedTaskDetail.notes.length > 0 ? (
                  <ul className="space-y-1.5 mb-3 text-xs">
                    {selectedTaskDetail.notes.map((n, idx) => (
                      <li
                        key={idx}
                        className="bg-[#F7F8FC] p-2.5 rounded-[10px] border border-[#E5E7EB] text-[#374151]"
                      >
                        {n}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#6B7280] mb-2">Belum ada catatan tambahan.</p>
                )}

                {canEditTask(selectedTaskDetail) && (
                  <form onSubmit={handleAddDetailNote} className="flex gap-2">
                    <input
                      type="text"
                      aria-label="Tambahkan catatan progres atau kendala"
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      placeholder="Tambahkan catatan progres atau kendala..."
                      className="evora-input flex-1 text-xs"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={!newNoteText.trim()}
                      leftIcon={<MessageSquarePlus className="w-3.5 h-3.5" />}
                    >
                      Tambah
                    </Button>
                  </form>
                )}
              </div>
            </div>

            <div className="mt-5 pt-3.5 border-t border-[#E5E7EB] flex justify-between items-center">
              {canEditTask(selectedTaskDetail) ? (
                <button
                  onClick={() => {
                    const t = selectedTaskDetail;
                    setSelectedTaskDetailId(null);
                    openEditModal(t);
                  }}
                  className="text-xs font-semibold text-[#5B4AE8] hover:underline cursor-pointer"
                >
                  Edit Detail Tugas
                </button>
              ) : (
                <span className="text-xs text-[#6B7280]">Mode baca saja</span>
              )}
              <Button variant="outline" size="sm" onClick={() => setSelectedTaskDetailId(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingTaskId)}
        onClose={() => setDeletingTaskId(null)}
        onConfirm={async () => {
          if (deletingTaskId) {
            await deleteTask(deletingTaskId);
            setDeletingTaskId(null);
          }
        }}
        title="Hapus Tugas?"
        description="Apakah kamu yakin ingin menghapus tugas ini dari daftar kerja Event Room?"
        impactNote="Tugas, checklist, dan catatan progres di dalamnya akan dihapus permanen dan tidak dapat dipulihkan."
        confirmLabel="Hapus Tugas"
        tone="danger"
      />

      <MeetingToTaskModal isOpen={isAiModalOpen} onClose={() => setIsAiModalOpen(false)} />
    </div>
  );
};
