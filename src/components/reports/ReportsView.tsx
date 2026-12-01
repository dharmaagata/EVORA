import React, { useState } from 'react';
import { useEvent } from '../../context/EventContext';
import { formatOfficialEventDate } from '../../utils/dateUtils';
import { Card, CardHeader } from '../common/Card';
import { Button } from '../common/Button';
import { CheckSquare, Clock, Download, Printer, ShieldCheck, Wallet } from 'lucide-react';

interface ReportsViewProps {
  onNavigateTab: (tabId: string) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = () => {
  const {
    eventInfo,
    tasks,
    divisions,
    users,
    rundown,
    budget,
    impactAlerts,
    incidents,
    handovers,
    checklists,
    canPerform,
  } = useEvent();

  const [positiveNotes, setPositiveNotes] = useState<string>(
    'Alur registrasi dengan 3 jalur antrian berjalan lancar tanpa penumpukan peserta.'
  );
  const [challengesNotes, setChallengesNotes] = useState<string>(
    'Kabel HDMI di ruang workshop sempat bermasalah dan langsung ditangani dengan penggantian kabel cadangan.'
  );
  const [recommendationNotes, setRecommendationNotes] = useState<string>(
    'Sediakan kabel cadangan HDMI dan converter di tiap ruang sesi sebelum acara dimulai.'
  );

  if (!eventInfo) return null;

  const canViewBudget = canPerform('view_budget');
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.status === 'Done').length;
  const blockedTasks = tasks.filter((t) => t.status === 'Blocked').length;
  const completionPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const totalIncome = budget
    .filter((b) => b.type === 'income')
    .reduce((acc, curr) => acc + (Number(curr.amount ?? curr.actualAmount) || 0), 0);
  const totalExpenses = budget
    .filter((b) => b.type === 'expense')
    .reduce((acc, curr) => acc + (Number(curr.amount ?? curr.actualAmount) || 0), 0);
  const balance = totalIncome - totalExpenses;

  const handleExportTasksCsv = () => {
    const headers = ['ID', 'Judul Tugas', 'Divisi', 'Penanggung Jawab', 'Prioritas', 'Tenggat', 'Status'];
    const rows = tasks.map((t) => [
      t.id,
      `"${t.title.replace(/"/g, '""')}"`,
      divisions.find((d) => d.id === t.divisionId)?.name || '',
      users.find((u) => u.id === t.picId)?.name || 'Belum ditugaskan',
      t.priority,
      t.deadline,
      t.status,
    ]);

    const csvContent = [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Evora_Laporan_Tugas_${eventInfo.name.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportBudgetCsv = () => {
    if (!canViewBudget) return;
    const headers = ['ID', 'Tipe', 'Item', 'Kategori', 'Divisi', 'Nominal', 'Status Pembayaran', 'Tanggal'];
    const rows = budget.map((b) => [
      b.id,
      b.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      `"${b.name.replace(/"/g, '""')}"`,
      b.category,
      divisions.find((d) => d.id === b.divisionId)?.name || '',
      b.amount ?? b.actualAmount,
      b.paymentStatus,
      b.date,
    ]);

    const csvContent = [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Evora_Laporan_Anggaran_${eventInfo.name.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-semibold text-[#111827]">
              Laporan Operasional & Evaluasi Event
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {eventInfo.name} · {formatOfficialEventDate(eventInfo.eventDate, false)} · Data dihitung dari catatan aktual Event Room.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button
              variant="outline"
              size="md"
              onClick={handleExportTasksCsv}
              leftIcon={<Download className="w-4 h-4" />}
            >
              Ekspor Tugas (CSV)
            </Button>
            {canViewBudget && (
              <Button
                variant="outline"
                size="md"
                onClick={handleExportBudgetCsv}
                leftIcon={<Download className="w-4 h-4" />}
              >
                Ekspor Anggaran (CSV)
              </Button>
            )}
            <Button
              variant="primary"
              size="md"
              onClick={() => window.print()}
              leftIcon={<Printer className="w-4 h-4" />}
            >
              Cetak Ringkasan
            </Button>
          </div>
        </div>
      </Card>

      {/* Factual Summary Strip */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${canViewBudget ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4`}>
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#6B7280]">Tugas Selesai</p>
              <p className="text-[24px] font-bold text-[#111827] tabular-nums mt-1">
                {doneTasks} / {totalTasks}
              </p>
              <p className="text-xs text-[#6B7280] mt-1">{completionPct}% tuntas</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center shrink-0">
              <CheckSquare className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#6B7280]">Sesi Rundown</p>
              <p className="text-[24px] font-bold text-[#111827] tabular-nums mt-1">
                {rundown.filter((r) => r.status === 'Selesai').length} / {rundown.length}
              </p>
              <p className="text-xs text-[#6B7280] mt-1">sesi selesai terlaksana</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#E6F8F4] text-[#0B7F6B] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#6B7280]">Laporan Mendesak (Selesai)</p>
              <p className="text-[24px] font-bold text-[#111827] tabular-nums mt-1">
                {incidents.filter((i) => i.status === 'RESOLVED').length} / {incidents.length}
              </p>
              <p className="text-xs text-[#6B7280] mt-1">laporan terselesaikan</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#EFEDFF] text-[#5B4AE8] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
        </Card>

        {canViewBudget && (
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#6B7280]">Saldo Bersih Keuangan</p>
                <p
                  className={`text-[20px] font-bold tabular-nums mt-1 ${
                    balance >= 0 ? 'text-[#0B7F6B]' : 'text-[#DC2626]'
                  }`}
                >
                  {balance >= 0 ? '' : '-'}Rp {Math.abs(balance).toLocaleString('id-ID')}
                </p>
                <p className="text-xs text-[#6B7280] mt-1 tabular-nums">
                  Keluar: Rp {totalExpenses.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#E6F8F4] text-[#0B7F6B] flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Division & Operational Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Penyelesaian Tugas Per Divisi" />
          <div className="divide-y divide-[#E5E7EB] text-xs">
            {divisions.map((div) => {
              const divTasks = tasks.filter((t) => t.divisionId === div.id);
              const done = divTasks.filter((t) => t.status === 'Done').length;
              const percent = divTasks.length > 0 ? Math.round((done / divTasks.length) * 100) : 0;

              return (
                <div key={div.id} className="py-3 flex items-center justify-between">
                  <span className="font-semibold text-[#111827]">{div.name}</span>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="text-[#6B7280]">
                      {divTasks.length > 0 ? `${done}/${divTasks.length} tugas` : 'Belum ada tugas'}
                    </span>
                    <span className="font-semibold text-[#111827] w-10 text-right">
                      {divTasks.length > 0 ? `${percent}%` : '-'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader title="Ringkasan Kesiapan & Perubahan" />
          <div className="divide-y divide-[#E5E7EB] text-xs">
            <div className="py-3 flex justify-between">
              <span className="text-[#374151]">Checklist Kesiapan Selesai</span>
              <span className="font-semibold text-[#111827] tabular-nums">
                {checklists.filter((c) => c.status === 'Selesai').length} / {checklists.length}
              </span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-[#374151]">Serah Terima Shift Diterima</span>
              <span className="font-semibold text-[#111827] tabular-nums">
                {handovers.filter((h) => h.status === 'Diterima').length} / {handovers.length}
              </span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-[#374151]">Peringatan Dampak Jadwal Ditangani</span>
              <span className="font-semibold text-[#111827] tabular-nums">
                {
                  impactAlerts.filter(
                    (a) => a.status === 'Selesai' || a.status === 'Ditindaklanjuti'
                  ).length
                }{' '}
                / {impactAlerts.length}
              </span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-[#374151]">Tugas Status Terblokir</span>
              <span className="font-semibold text-[#111827] tabular-nums">
                {blockedTasks} tugas
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Post-Event Evaluation Notes */}
      <Card className="space-y-4">
        <CardHeader title="Catatan Evaluasi & Pembelajaran" />

        <div className="space-y-4 text-xs">
          <div>
            <label htmlFor="eval-pos" className="font-medium text-[#111827] block mb-1.5">
              Hal yang Berjalan Baik
            </label>
            <textarea
              id="eval-pos"
              rows={2}
              value={positiveNotes}
              onChange={(e) => setPositiveNotes(e.target.value)}
              className="evora-input leading-relaxed"
            />
          </div>

          <div>
            <label htmlFor="eval-chal" className="font-medium text-[#111827] block mb-1.5">
              Kendala yang Terjadi
            </label>
            <textarea
              id="eval-chal"
              rows={2}
              value={challengesNotes}
              onChange={(e) => setChallengesNotes(e.target.value)}
              className="evora-input leading-relaxed"
            />
          </div>

          <div>
            <label htmlFor="eval-rec" className="font-medium text-[#111827] block mb-1.5">
              Rekomendasi Perbaikan
            </label>
            <textarea
              id="eval-rec"
              rows={2}
              value={recommendationNotes}
              onChange={(e) => setRecommendationNotes(e.target.value)}
              className="evora-input leading-relaxed"
            />
          </div>
        </div>
      </Card>
    </div>
  );
};
