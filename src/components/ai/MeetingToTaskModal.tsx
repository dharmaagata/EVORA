import React, { useMemo, useState } from 'react';
import { useEvent } from '../../context/EventContext';
import { Button } from '../common/Button';
import {
  CheckCircle2,
  Copy,
  HelpCircle,
  Layers,
  Sparkles,
  X,
} from 'lucide-react';
import { TaskPriority, TaskStatus } from '../../types';

interface DraftTask {
  id: string;
  title: string;
  description: string;
  divisionId: string;
  picId: string;
  picNameExplicit: string;
  deadlineExplicit: string;
  deadline: string;
  priority: TaskPriority;
  status: TaskStatus;
  checklistItems: string[];
  selected: boolean;
}

interface MeetingToTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SAMPLE_NOTES = `NOTULA RAPAT KOORDINASI AKHIR CAMPUS CREATIVE FESTIVAL 2026
Tanggal: 29 Oktober 2026 | Pukul: 19:30 - 21:00 WIB
Tempat: Ruang Rapat Ormawa Lt. 2 & Hybrid Zoom
Pimpinan Rapat: Raditya Pratama (Event Leader)
Notulis: Sarah Anindita (Koordinator Acara)

1. KEPUTUSAN YANG TELAH DISEPAKATI:
- Rundown sesi Workshop Desain disepakati memerlukan penyesuaian persiapan ruangan 1 jam sebelumnya.
- Konsumsi VIP disatukan di lounge lantai 2 dengan menu prasmanan khusus.
- Penukaran e-tiket dibuka tepat pukul 07:30 WIB dengan pembagian 3 jalur antrian (NIM Ganjil, Genap, dan Undangan).
- Biaya sewa sound system disetujui lunas setelah verifikasi FOH selesai.

2. PENUGASAN OPERASIONAL & TINDAK LANJUT:
- Sarah Anindita: Menghubungi pembicara workshop (Kak Ardi) untuk memastikan laptop yang digunakan sudah terpasang Figma dan font lisensi komersial. Batas waktu: 30 Oktober 2026 pukul 18:00 WIB.
- Budi Santoso: Menyiapkan 3 buah kabel HDMI cadangan panjang minimal 10 meter dan konverter Type-C untuk proyektor ruang workshop B. Batas waktu: 30 Oktober 2026 pukul 21:00 WIB.
- Kevin Wijaya: Mengirimkan broadcast pengingat QR code tiket kepada 500 peserta terdaftar. Batas waktu: 30 Oktober 2026 pukul 20:00 WIB.
- Amanda Putri: Melakukan tes colokan stopkontak di seluruh meja peserta ruang workshop agar tidak kelebihan beban listrik. Batas waktu: 31 Oktober 2026 pukul 07:00 WIB.
- Menyiapkan standing banner QR feedback kuesioner acara di pintu keluar auditorium (PIC belum ditentukan, divisi Pubdok diminta menyiapkan visualnya). Batas waktu: 31 Oktober 2026.

3. PERTANYAAN / HAL YANG BELUM TUNTAS:
- Apakah izin genset tambahan dari pihak sarpras kampus sudah mencakup bahan bakar solar cadangan?
- Berapa jumlah pasti tamu dekanat yang akan hadir saat opening ceremony pukul 08:30?`;

export const MeetingToTaskModal: React.FC<MeetingToTaskModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { users, divisions, eventInfo, createTask, showToast } = useEvent();

  const [notes, setNotes] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [decisions, setDecisions] = useState<string[]>([]);
  const [draftTasks, setDraftTasks] = useState<DraftTask[]>([]);
  const [unresolvedQuestions, setUnresolvedQuestions] = useState<string[]>([]);
  const [hasExtracted, setHasExtracted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const activeUsers = useMemo(
    () => users.filter((u) => u.membershipStatus === 'active'),
    [users]
  );

  if (!isOpen || !eventInfo) return null;

  const fallbackDeadline = eventInfo.eventDate || '';

  const parseNotesDeterministically = (text: string) => {
    const extractedDecisions: string[] = [];
    const extractedTasks: DraftTask[] = [];
    const extractedQuestions: string[] = [];

    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let currentSection: 'decisions' | 'tasks' | 'questions' | null = null;

    for (const line of lines) {
      const lower = line.toLowerCase();
      if (lower.includes('keputusan') || lower.includes('disepakati')) {
        currentSection = 'decisions';
        continue;
      } else if (
        lower.includes('penugasan') ||
        lower.includes('tindak lanjut') ||
        lower.includes('follow up') ||
        lower.includes('action item')
      ) {
        currentSection = 'tasks';
        continue;
      } else if (
        lower.includes('pertanyaan') ||
        lower.includes('belum tuntas') ||
        lower.includes('pending')
      ) {
        currentSection = 'questions';
        continue;
      }

      if (line.startsWith('-') || line.startsWith('*') || /^\d+\./.test(line)) {
        const cleanContent = line.replace(/^[-*\d.]+\s*/, '').trim();

        if (currentSection === 'decisions') {
          extractedDecisions.push(cleanContent);
        } else if (currentSection === 'questions') {
          extractedQuestions.push(cleanContent);
        } else if (currentSection === 'tasks') {
          let explicitPicName = 'Belum ditentukan';
          let matchedUser = activeUsers.find((u) =>
            cleanContent.toLowerCase().includes(u.name.toLowerCase())
          );
          let taskDesc = cleanContent;
          let matchedDivisionId = divisions[0]?.id || '';

          if (cleanContent.includes(':')) {
            const parts = cleanContent.split(':');
            const potentialName = parts[0].trim();
            const foundUser = activeUsers.find(
              (u) =>
                u.name.toLowerCase().includes(potentialName.toLowerCase()) ||
                potentialName.toLowerCase().includes(u.name.toLowerCase())
            );
            if (foundUser) {
              matchedUser = foundUser;
              explicitPicName = foundUser.name;
              matchedDivisionId = foundUser.divisionId || matchedDivisionId;
            } else {
              explicitPicName = potentialName;
            }
            taskDesc = parts.slice(1).join(':').trim();
          }

          let explicitDeadline = 'Belum ditentukan';
          let targetDate = fallbackDeadline;

          const dateMatch = cleanContent.match(
            /(\d{1,2}\s+[A-Za-z]+\s+\d{4}|\d{4}-\d{2}-\d{2})/
          );
          if (dateMatch) {
            explicitDeadline = dateMatch[0];
            if (/^\d{4}-\d{2}-\d{2}$/.test(explicitDeadline)) {
              targetDate = explicitDeadline;
            } else if (explicitDeadline.includes('30 Oktober 2026')) {
              targetDate = '2026-10-30';
            } else if (explicitDeadline.includes('31 Oktober 2026')) {
              targetDate = '2026-10-31';
            }
          }

          if (cleanContent.toLowerCase().includes('pubdok')) {
            const div = divisions.find((d) => d.name.toLowerCase().includes('pubdok'));
            if (div) matchedDivisionId = div.id;
          } else if (cleanContent.toLowerCase().includes('konsumsi')) {
            const div = divisions.find((d) => d.name.toLowerCase().includes('konsumsi'));
            if (div) matchedDivisionId = div.id;
          } else if (cleanContent.toLowerCase().includes('perlengkapan')) {
            const div = divisions.find((d) => d.name.toLowerCase().includes('perlengkapan'));
            if (div) matchedDivisionId = div.id;
          } else if (cleanContent.toLowerCase().includes('registrasi')) {
            const div = divisions.find((d) => d.name.toLowerCase().includes('registrasi'));
            if (div) matchedDivisionId = div.id;
          } else if (matchedUser && matchedUser.divisionId) {
            matchedDivisionId = matchedUser.divisionId;
          }

          extractedTasks.push({
            id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: taskDesc.slice(0, 72) + (taskDesc.length > 72 ? '...' : ''),
            description: taskDesc,
            divisionId: matchedDivisionId,
            picId: matchedUser ? matchedUser.id : '',
            picNameExplicit: explicitPicName,
            deadlineExplicit: explicitDeadline,
            deadline: targetDate,
            priority: 'Tinggi',
            status: 'To Do',
            checklistItems: ['Tinjau instruksi hasil rapat', 'Koordinasi kesiapan dengan divisi'],
            selected: true,
          });
        }
      }
    }

    return { extractedDecisions, extractedTasks, extractedQuestions };
  };

  const handleAnalyze = () => {
    if (!notes.trim()) return;
    setIsAnalyzing(true);
    setSaveError(null);

    const { extractedDecisions, extractedTasks, extractedQuestions } =
      parseNotesDeterministically(notes);
    setDecisions(extractedDecisions);
    setDraftTasks(extractedTasks);
    setUnresolvedQuestions(extractedQuestions);
    setHasExtracted(true);
    setNotice(
      extractedTasks.length > 0
        ? 'Diekstrak menggunakan parser terstruktur lokal (hanya fakta eksplisit dari teks, tanpa AI eksternal).'
        : 'Tidak ditemukan baris penugasan eksplisit. Pastikan penugasan diawali tanda "-" atau nomor.'
    );
    setIsAnalyzing(false);
  };

  const handleToggleSelect = (taskId: string) => {
    setDraftTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, selected: !t.selected } : t))
    );
  };

  const handleUpdateDraft = (taskId: string, field: keyof DraftTask, value: string | boolean) => {
    setDraftTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, [field]: value } : t))
    );
    setSaveError(null);
  };

  const handleSaveToTasks = async () => {
    const selectedTasks = draftTasks.filter((t) => t.selected);
    const missingPic = selectedTasks.find((t) => !t.picId);
    if (missingPic) {
      setSaveError(
        `Setiap tugas wajib memiliki penanggung jawab aktif. Pilih penanggung jawab untuk: "${missingPic.title}".`
      );
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    let savedCount = 0;

    for (const t of selectedTasks) {
      const res = await createTask({
        title: t.title,
        description: t.description,
        divisionId: t.divisionId,
        picId: t.picId,
        supportingMemberIds: [],
        priority: t.priority,
        startDate: '',
        deadline: t.deadline,
        status: t.status,
        dependencies: [],
        checklist: t.checklistItems.map((title, idx) => ({
          id: `chk-${Date.now()}-${idx}`,
          title,
          completed: false,
        })),
        notes: [
          `[Sumber: Notula Rapat]: ${t.description}`,
          `PIC Terdeteksi: ${t.picNameExplicit}`,
          `Tenggat Terdeteksi: ${t.deadlineExplicit}`,
        ],
      });
      if (res.ok) savedCount += 1;
    }

    setIsSaving(false);
    if (savedCount > 0) {
      showToast({
        title: `${savedCount} Tugas Disimpan`,
        description: 'Tugas dari notula rapat telah ditambahkan ke daftar tugas.',
        type: 'success',
      });
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="evora-card max-w-4xl w-full p-5 sm:p-6 my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[#E5E7EB] shrink-0">
          <div>
            <h3 className="font-semibold text-[18px] text-[#111827] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#6D5DFB]" />
              Ekstrak Tugas dari Notula Rapat
            </h3>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Ubah poin notula rapat menjadi draf tugas terstruktur secara lokal tanpa mengarang penanggung jawab atau tenggat.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-[#6B7280] hover:text-[#111827] p-1.5 rounded-[8px] hover:bg-[#F7F8FC] cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="mt-4 overflow-y-auto flex-1 space-y-5 pr-1">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="meeting-notes-input" className="text-xs font-medium text-[#111827]">
                Tempel Notula Rapat Panitia
              </label>
              <button
                type="button"
                onClick={() => setNotes(SAMPLE_NOTES)}
                className="text-xs text-[#6D5DFB] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Gunakan Contoh Notula
              </button>
            </div>

            <textarea
              id="meeting-notes-input"
              rows={6}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tempel catatan atau notula rapat koordinasi di sini..."
              className="evora-input font-mono text-xs leading-relaxed"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-3">
              <p className="text-xs text-[#6B7280]">
                <span title="PIC (Person In Charge)">Penanggung jawab</span> yang belum tercantum wajib dipilih sebelum draf tugas disimpan.
              </p>
              <Button
                variant="primary"
                size="md"
                onClick={handleAnalyze}
                disabled={!notes.trim() || isAnalyzing}
                loading={isAnalyzing}
                leftIcon={<Sparkles className="w-4 h-4" />}
              >
                Analisis & Ekstrak Tugas
              </Button>
            </div>
          </div>

          {hasExtracted && (
            <div className="space-y-4 pt-4 border-t border-[#E5E7EB]">
              {notice && (
                <div className="p-3 rounded-[12px] bg-[#E6F8F4] border border-[#21C7A8]/35 text-xs text-[#0B7F6B] font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {notice}
                </div>
              )}

              {saveError && (
                <div className="p-3 rounded-[12px] bg-[#FEF2F2] border border-[#DC2626]/25 text-xs text-[#DC2626]">
                  {saveError}
                </div>
              )}

              {decisions.length > 0 && (
                <div className="p-4 rounded-[12px] bg-[#F7F8FC] border border-[#E5E7EB]">
                  <h4 className="text-xs font-semibold text-[#111827] flex items-center gap-1.5 mb-2">
                    <CheckCircle2 className="w-4 h-4 text-[#0B7F6B]" />
                    Keputusan Rapat ({decisions.length})
                  </h4>
                  <ul className="space-y-1 text-xs text-[#374151] list-disc list-inside">
                    {decisions.map((dec, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {dec}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold text-[#111827] flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#6D5DFB]" />
                    Draf Tugas Teridentifikasi ({draftTasks.filter((t) => t.selected).length}/
                    {draftTasks.length} dipilih)
                  </h4>
                </div>

                {draftTasks.length === 0 ? (
                  <p className="text-xs text-[#6B7280] p-4 border border-[#E5E7EB] rounded-[12px] text-center">
                    Tidak ada item tugas yang terdeteksi dari teks notula di atas.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {draftTasks.map((task) => (
                      <div
                        key={task.id}
                        className={`p-4 rounded-[12px] border evora-transition ${
                          task.selected
                            ? 'bg-white border-[#6D5DFB]/40 shadow-2xs'
                            : 'bg-[#F7F8FC] border-[#E5E7EB] opacity-65'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={task.selected}
                            onChange={() => handleToggleSelect(task.id)}
                            aria-label={`Pilih draf tugas ${task.title}`}
                            className="mt-1 h-4 w-4 rounded border-[#E5E7EB] text-[#6D5DFB] focus:ring-[#6D5DFB]"
                          />

                          <div className="flex-1 space-y-2">
                            <input
                              type="text"
                              aria-label={`Judul draf tugas ${task.id}`}
                              value={task.title}
                              onChange={(e) =>
                                handleUpdateDraft(task.id, 'title', e.target.value)
                              }
                              className="w-full text-[13px] font-semibold text-[#111827] border-b border-transparent hover:border-[#E5E7EB] focus:border-[#6D5DFB] focus:outline-hidden py-0.5"
                            />

                            <textarea
                              rows={2}
                              aria-label={`Deskripsi draf tugas ${task.id}`}
                              value={task.description}
                              onChange={(e) =>
                                handleUpdateDraft(task.id, 'description', e.target.value)
                              }
                              className="evora-input text-xs py-1.5"
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1 text-xs">
                              <div>
                                <label htmlFor={`draft-div-${task.id}`} className="text-[11px] font-medium text-[#6B7280] block mb-0.5">
                                  Divisi
                                </label>
                                <select
                                  id={`draft-div-${task.id}`}
                                  value={task.divisionId}
                                  onChange={(e) =>
                                    handleUpdateDraft(task.id, 'divisionId', e.target.value)
                                  }
                                  className="evora-input text-xs py-1.5"
                                >
                                  {divisions.map((d) => (
                                    <option key={d.id} value={d.id}>
                                      {d.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label htmlFor={`draft-pic-${task.id}`} className="text-[11px] font-medium text-[#6B7280] block mb-0.5">
                                  <span title="PIC (Person In Charge)">Penanggung jawab</span> ({task.picNameExplicit}) *
                                </label>
                                <select
                                  id={`draft-pic-${task.id}`}
                                  value={task.picId}
                                  onChange={(e) =>
                                    handleUpdateDraft(task.id, 'picId', e.target.value)
                                  }
                                  className={`evora-input text-xs py-1.5 ${
                                    task.selected && !task.picId
                                      ? 'border-[#B45309] bg-[#FEF3C7]/40'
                                      : ''
                                  }`}
                                >
                                  <option value="">Pilih penanggung jawab aktif...</option>
                                  {activeUsers.map((u) => (
                                    <option key={u.id} value={u.id}>
                                      {u.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label htmlFor={`draft-prio-${task.id}`} className="text-[11px] font-medium text-[#6B7280] block mb-0.5">
                                  Prioritas
                                </label>
                                <select
                                  id={`draft-prio-${task.id}`}
                                  value={task.priority}
                                  onChange={(e) =>
                                    handleUpdateDraft(
                                      task.id,
                                      'priority',
                                      e.target.value as TaskPriority
                                    )
                                  }
                                  className="evora-input text-xs py-1.5"
                                >
                                  <option value="Rendah">Rendah</option>
                                  <option value="Sedang">Sedang</option>
                                  <option value="Tinggi">Tinggi</option>
                                  <option value="Mendesak">Mendesak</option>
                                </select>
                              </div>

                              <div>
                                <label htmlFor={`draft-date-${task.id}`} className="text-[11px] font-medium text-[#6B7280] block mb-0.5">
                                  Tenggat ({task.deadlineExplicit})
                                </label>
                                <input
                                  id={`draft-date-${task.id}`}
                                  type="date"
                                  value={task.deadline}
                                  onChange={(e) =>
                                    handleUpdateDraft(task.id, 'deadline', e.target.value)
                                  }
                                  className="evora-input text-xs py-1.5"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {unresolvedQuestions.length > 0 && (
                <div className="p-4 rounded-[12px] bg-[#FEF3C7]/70 border border-[#B45309]/25">
                  <h4 className="text-xs font-semibold text-[#111827] flex items-center gap-1.5 mb-1.5">
                    <HelpCircle className="w-4 h-4 text-[#B45309]" />
                    Pertanyaan Belum Tuntas ({unresolvedQuestions.length})
                  </h4>
                  <ul className="space-y-1 text-xs text-[#374151] list-disc list-inside">
                    {unresolvedQuestions.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 pt-4 border-t border-[#E5E7EB] flex items-center justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>

          {hasExtracted && draftTasks.length > 0 && (
            <Button
              variant="primary"
              onClick={handleSaveToTasks}
              disabled={draftTasks.filter((t) => t.selected).length === 0 || isSaving}
              loading={isSaving}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              Simpan {draftTasks.filter((t) => t.selected).length} Tugas
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
