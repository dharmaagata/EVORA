import React, { useMemo, useState } from 'react';
import { useEvent } from '../../context/EventContext';
import { AlertStatus, ImpactAlert } from '../../types';
import { formatEventTimestamp } from '../../utils/dateUtils';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { EmptyState } from '../common/EmptyState';
import {
  CheckCheck,
  CheckCircle2,
  Clock,
  Edit2,
  User,
  X,
} from 'lucide-react';

interface ImpactAlertsViewProps {
  onNavigateTab: (tabId: string) => void;
}

export const ImpactAlertsView: React.FC<ImpactAlertsViewProps> = ({ onNavigateTab }) => {
  const {
    eventInfo,
    impactAlerts,
    divisions,
    users,
    tasks,
    canPerform,
    updateImpactAlertStatus,
    updateTask,
    showToast,
  } = useEvent();

  const [filterDivision, setFilterDivision] = useState<string>('all');
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const [activeAlertForFollowUp, setActiveAlertForFollowUp] = useState<ImpactAlert | null>(null);
  const [newPicId, setNewPicId] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [isSavingFollowUp, setIsSavingFollowUp] = useState(false);

  const filteredAlerts = useMemo(() => {
    return impactAlerts.filter((a) => {
      if (filterDivision !== 'all' && a.divisionId !== filterDivision) return false;
      if (filterSeverity !== 'all' && a.severity !== filterSeverity) return false;
      if (filterStatus !== 'all' && a.status !== filterStatus) return false;
      return true;
    });
  }, [impactAlerts, filterDivision, filterSeverity, filterStatus]);

  if (!eventInfo) return null;

  const activeUsers = users.filter((u) => u.membershipStatus === 'active');
  const canManageAlerts = canPerform('manage_rundown') || canPerform('create_task');

  const openFollowUpModal = (alert: ImpactAlert) => {
    setActiveAlertForFollowUp(alert);
    const existingTask = tasks.find((t) => t.id === alert.taskId);
    setNewPicId(existingTask ? existingTask.picId : alert.picId);
    setNewDeadline(existingTask ? existingTask.deadline : eventInfo.eventDate || '');
    setFollowUpNote(
      `Jadwal sesi bergeser dari ${alert.oldTime} ke ${alert.newTime}. Penyesuaian kesiapan tim.`
    );
  };

  const handleSaveFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAlertForFollowUp) return;

    setIsSavingFollowUp(true);
    try {
      const existingTask = tasks.find((t) => t.id === activeAlertForFollowUp.taskId);
      if (existingTask) {
        const res = await updateTask(existingTask.id, {
          picId: newPicId || existingTask.picId,
          deadline: newDeadline || existingTask.deadline,
        });
        if (!res.ok) return;
      }
      await updateImpactAlertStatus(activeAlertForFollowUp.id, 'Ditindaklanjuti', followUpNote);
      showToast({
        title: 'Tindak Lanjut Tersimpan',
        description: 'Penanggung jawab atau tenggat tugas dan status peringatan telah diperbarui.',
        type: 'success',
      });
      setActiveAlertForFollowUp(null);
    } finally {
      setIsSavingFollowUp(false);
    }
  };

  const getStatusBadgeClass = (status: AlertStatus) => {
    switch (status) {
      case 'Baru':
        return 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]/25';
      case 'Ditinjau':
        return 'bg-[#FEF3C7] text-[#B45309] border-[#B45309]/25';
      case 'Ditindaklanjuti':
        return 'bg-[#EFEDFF] text-[#5B4AE8] border-[#6D5DFB]/25';
      case 'Selesai':
        return 'bg-[#E6F8F4] text-[#0B7F6B] border-[#21C7A8]/30';
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <Card padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter divisi peringatan dampak"
              value={filterDivision}
              onChange={(e) => setFilterDivision(e.target.value)}
              className="evora-input w-auto text-xs py-1.5 px-3 cursor-pointer"
            >
              <option value="all">Semua Divisi</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter tingkat keparahan peringatan dampak"
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="evora-input w-auto text-xs py-1.5 px-3 cursor-pointer"
            >
              <option value="all">Semua Keparahan</option>
              <option value="Kritis">Kritis</option>
              <option value="Tinggi">Tinggi</option>
              <option value="Sedang">Sedang</option>
              <option value="Rendah">Rendah</option>
            </select>

            <select
              aria-label="Filter status peringatan dampak"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="evora-input w-auto text-xs py-1.5 px-3 cursor-pointer"
            >
              <option value="all">Semua Status</option>
              <option value="Baru">Baru</option>
              <option value="Ditinjau">Ditinjau</option>
              <option value="Ditindaklanjuti">Ditindaklanjuti</option>
              <option value="Selesai">Selesai</option>
            </select>
          </div>

          <span className="text-xs text-[#6B7280]">
            Menampilkan {filteredAlerts.length} dari {impactAlerts.length} peringatan
          </span>
        </div>
      </Card>

      {/* Alerts List */}
      {filteredAlerts.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-6 h-6" />}
          title={
            impactAlerts.length === 0
              ? 'Jadwal & Tugas Sinkron'
              : 'Tidak ada peringatan yang sesuai filter'
          }
          description={
            impactAlerts.length === 0
              ? 'Peringatan dampak akan muncul secara otomatis ketika jam sesi pada Jadwal & Rundown berubah dan memengaruhi tugas terkait.'
              : 'Ubah kriteria filter di atas untuk menampilkan data lainnya.'
          }
          actionLabel={impactAlerts.length === 0 ? 'Buka Jadwal & Rundown' : undefined}
          onAction={impactAlerts.length === 0 ? () => onNavigateTab('rundown') : undefined}
          tone="mint"
        />
      ) : (
        <div className="space-y-3">
          {filteredAlerts.map((alert) => {
            const pic = users.find((u) => u.id === alert.picId);
            const div = divisions.find((d) => d.id === alert.divisionId);
            const task = tasks.find((t) => t.id === alert.taskId);

            return (
              <Card
                key={alert.id}
                className={alert.status === 'Baru' ? 'border-[#DC2626]/35 ring-1 ring-[#DC2626]/15' : ''}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex-1 space-y-2 text-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-semibold border text-[11px] ${getStatusBadgeClass(
                          alert.status
                        )}`}
                      >
                        {alert.status}
                      </span>
                      <span className="text-[#DC2626] font-semibold">
                        Urgensi: {alert.severity}
                      </span>
                      <span className="text-[#6B7280] font-medium">· {div?.name || '-'}</span>
                      <span className="text-[#6B7280]">
                        · {formatEventTimestamp(alert.createdAt, eventInfo.timezone)}
                      </span>
                    </div>

                    <h4 className="text-[15px] font-semibold text-[#111827]">
                      Tugas Terdampak: {alert.taskTitle}
                    </h4>

                    <p className="text-[#374151] bg-[#F7F8FC] p-3 rounded-[10px] border border-[#E5E7EB] leading-relaxed">
                      {alert.reason}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-[#374151]">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#5B4AE8]" />
                        {alert.rundownTitle}:
                      </span>
                      <span className="line-through text-[#6B7280] font-mono tabular-nums">{alert.oldTime}</span>
                      <span>→</span>
                      <span className="font-mono font-semibold text-[#DC2626] tabular-nums">{alert.newTime}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-[#6B7280] pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#6B7280]" />
                        <span title="PIC (Person In Charge)">Penanggung jawab</span>:{' '}
                        <strong className="text-[#111827]">
                          {pic?.name || 'Belum ditugaskan'}
                        </strong>
                      </span>
                      {task && (
                        <span>
                          Status tugas: <strong>{task.status}</strong> · Tenggat:{' '}
                          {task.deadline || '-'}
                        </span>
                      )}
                      {alert.acknowledgedBy && (
                        <span className="text-[#0B7F6B] font-semibold">
                          Ditinjau oleh {alert.acknowledgedBy}
                        </span>
                      )}
                    </div>

                    {alert.notes && (
                      <p className="text-[#111827] bg-[#F7F8FC] p-2.5 rounded-[10px] border border-[#E5E7EB]">
                        <strong>Catatan Tindak Lanjut:</strong> {alert.notes}
                      </p>
                    )}
                  </div>

                  {canManageAlerts && (
                    <div className="flex flex-wrap lg:flex-col items-end gap-2 shrink-0">
                      {alert.status === 'Baru' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateImpactAlertStatus(alert.id, 'Ditinjau')}
                          leftIcon={<CheckCheck className="w-3.5 h-3.5 text-[#B45309]" />}
                        >
                          Tinjau
                        </Button>
                      )}

                      {alert.status !== 'Selesai' && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => openFollowUpModal(alert)}
                            leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                          >
                            Tindak Lanjuti
                          </Button>

                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => updateImpactAlertStatus(alert.id, 'Selesai')}
                            leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          >
                            Selesai
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Follow-up Modal */}
      {activeAlertForFollowUp && (
        <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="evora-card max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E5E7EB]">
              <div>
                <h3 className="font-semibold text-[18px] text-[#111827]">
                  Tindak Lanjut Peringatan Dampak
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Sesuaikan penanggung jawab atau tenggat tugas yang terdampak perubahan jadwal.
                </p>
              </div>
              <button
                onClick={() => setActiveAlertForFollowUp(null)}
                aria-label="Tutup modal tindak lanjut"
                className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[8px] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveFollowUp} className="mt-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-[10px] bg-[#F7F8FC] border border-[#E5E7EB]">
                <p className="font-semibold text-[#111827]">{activeAlertForFollowUp.taskTitle}</p>
                <p className="text-[#6B7280] mt-0.5">
                  {activeAlertForFollowUp.rundownTitle} ({activeAlertForFollowUp.oldTime} →{' '}
                  {activeAlertForFollowUp.newTime})
                </p>
              </div>

              <div>
                <label htmlFor="fu-pic" className="font-medium text-[#111827] block mb-1">
                  <span title="PIC (Person In Charge)">Penanggung jawab</span> Tugas
                </label>
                <select
                  id="fu-pic"
                  value={newPicId}
                  onChange={(e) => setNewPicId(e.target.value)}
                  className="evora-input"
                >
                  {activeUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.roleTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fu-deadline" className="font-medium text-[#111827] block mb-1">
                  Penyesuaian Tenggat Waktu
                </label>
                <input
                  id="fu-deadline"
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="evora-input"
                />
              </div>

              <div>
                <label htmlFor="fu-note" className="font-medium text-[#111827] block mb-1">
                  Catatan Tindak Lanjut
                </label>
                <textarea
                  id="fu-note"
                  rows={3}
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                  className="evora-input"
                />
              </div>

              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="outline" onClick={() => setActiveAlertForFollowUp(null)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" loading={isSavingFollowUp}>
                  Simpan Tindak Lanjut
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
