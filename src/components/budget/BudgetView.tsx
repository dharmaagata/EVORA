import React, { useMemo, useState } from 'react';
import { useEvent } from '../../context/EventContext';
import { BudgetCategory, BudgetItem, BudgetType, PaymentStatus } from '../../types';
import { Card, CardHeader } from '../common/Card';
import { Button } from '../common/Button';
import { StatCard } from '../common/StatCard';
import { RestrictedAccess } from '../common/RestrictedAccess';
import { ConfirmDialog } from '../common/Modal';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Edit2,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';

interface BudgetViewProps {
  onNavigateTab: (tabId: string) => void;
}

export const BudgetView: React.FC<BudgetViewProps> = ({ onNavigateTab }) => {
  const {
    budget,
    divisions,
    currentUser,
    canPerform,
    createBudgetItem,
    updateBudgetItem,
    deleteBudgetItem,
  } = useEvent();

  const canView = canPerform('view_budget');
  const canManage = canPerform('manage_budget');

  const [typeFilter, setTypeFilter] = useState<'all' | BudgetType>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BudgetItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [formType, setFormType] = useState<BudgetType>('expense');
  const [formCategory, setFormCategory] = useState<BudgetCategory>('Perlengkapan & Sound');
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formAmount, setFormAmount] = useState<number>(0);
  const [formPlanned, setFormPlanned] = useState<number>(0);
  const [formDate, setFormDate] = useState('2026-10-30');
  const [formDivisionId, setFormDivisionId] = useState(divisions[0]?.id || '');
  const [formPaymentStatus, setFormPaymentStatus] = useState<PaymentStatus>('Lunas');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const incomeCategories: BudgetCategory[] = [
    'Pemasukan / Sponsor',
    'Dana Kemahasiswaan / Kas',
    'Penjualan Tiket / Tenant',
    'Lainnya',
  ];

  const expenseCategories: BudgetCategory[] = [
    'Venue & Panggung',
    'Perlengkapan & Sound',
    'Konsumsi',
    'Pubdok & Media',
    'Hadiah & Plakat',
    'Logistik & Operasional',
    'Lainnya',
  ];

  const allCategories = Array.from(new Set([...incomeCategories, ...expenseCategories]));

  const summary = useMemo(() => {
    const totalIncome = budget
      .filter((b) => b.type === 'income')
      .reduce((acc, curr) => acc + (Number(curr.amount ?? curr.actualAmount) || 0), 0);
    const totalExpenses = budget
      .filter((b) => b.type === 'expense')
      .reduce((acc, curr) => acc + (Number(curr.amount ?? curr.actualAmount) || 0), 0);
    const balance = totalIncome - totalExpenses;
    const totalPlannedExpenses = budget
      .filter((b) => b.type === 'expense')
      .reduce((acc, curr) => acc + (Number(curr.plannedAmount) || 0), 0);
    return {
      totalIncome,
      totalExpenses,
      balance,
      totalPlannedExpenses,
    };
  }, [budget]);

  const expenseCategoryBreakdown = useMemo(() => {
    return expenseCategories.map((cat) => {
      const items = budget.filter((b) => b.type === 'expense' && b.category === cat);
      const planned = items.reduce((acc, curr) => acc + (Number(curr.plannedAmount) || 0), 0);
      const actual = items.reduce((acc, curr) => acc + (Number(curr.amount ?? curr.actualAmount) || 0), 0);
      const percent = planned > 0 ? Math.round((actual / planned) * 100) : 0;
      return { category: cat, planned, actual, count: items.length, percent };
    });
  }, [budget]);

  const filteredBudget = useMemo(() => {
    return budget.filter((b) => {
      if (typeFilter !== 'all' && b.type !== typeFilter) return false;
      if (selectedCategory !== 'all' && b.category !== selectedCategory) return false;
      return true;
    });
  }, [budget, typeFilter, selectedCategory]);

  if (!canView) {
    return (
      <RestrictedAccess
        featureName="Anggaran"
        grantedBy="Event Leader"
        reason="Sesuai kebijakan hak akses EVORA, modul keuangan dan saldo hanya dapat diakses oleh Event Leader, Treasurer, atau Admin yang diberi izin khusus."
        onBackToDashboard={() => onNavigateTab('overview')}
      />
    );
  }

  const openCreateModal = (presetType: BudgetType = 'expense') => {
    setEditingItem(null);
    setFormType(presetType);
    setFormCategory(presetType === 'income' ? 'Pemasukan / Sponsor' : 'Perlengkapan & Sound');
    setFormName('');
    setFormDescription('');
    setFormAmount(1000000);
    setFormPlanned(1000000);
    setFormDate('2026-10-30');
    setFormDivisionId(divisions[0]?.id || '');
    setFormPaymentStatus('Lunas');
    setFormNotes('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: BudgetItem) => {
    setEditingItem(item);
    setFormType(item.type);
    setFormCategory(item.category);
    setFormName(item.name);
    setFormDescription(item.description);
    setFormAmount(item.amount ?? item.actualAmount);
    setFormPlanned(item.plannedAmount);
    setFormDate(item.date);
    setFormDivisionId(item.divisionId);
    setFormPaymentStatus(item.paymentStatus);
    setFormNotes(item.notes);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError('Nama transaksi wajib diisi.');
      return;
    }
    if (formAmount < 0 || formPlanned < 0) {
      setFormError('Nominal tidak boleh bernilai negatif.');
      return;
    }

    const payload = {
      type: formType,
      category: formCategory,
      name: formName.trim(),
      description: formDescription.trim(),
      amount: Number(formAmount),
      plannedAmount: Number(formPlanned || formAmount),
      actualAmount: Number(formAmount),
      date: formDate,
      divisionId: formDivisionId,
      recordedBy: currentUser?.name || 'Bendahara',
      paymentStatus: formPaymentStatus,
      notes: formNotes.trim(),
    };

    const res = editingItem
      ? await updateBudgetItem(editingItem.id, payload)
      : await createBudgetItem(payload);

    if (!res.ok) {
      setFormError(res.error || 'Gagal menyimpan transaksi.');
      return;
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-semibold text-[#111827]">
              Anggaran Event — Pemasukan, Pengeluaran & Saldo
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Saldo dihitung otomatis (Saldo = Pemasukan − Pengeluaran) dari seluruh transaksi terotorisasi.
            </p>
          </div>
          {canManage && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                size="md"
                onClick={() => openCreateModal('income')}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Catat Pemasukan
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => openCreateModal('expense')}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Catat Pengeluaran
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* 3 Prominent Summary Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          label="Total Pemasukan"
          value={`Rp ${summary.totalIncome.toLocaleString('id-ID')}`}
          helper={`${budget.filter((b) => b.type === 'income').length} sumber dana tercatat`}
          icon={<ArrowDownLeft className="w-5 h-5" />}
          tone="mint"
        />

        <StatCard
          label="Total Pengeluaran"
          value={`Rp ${summary.totalExpenses.toLocaleString('id-ID')}`}
          helper={`Pagu rencana: Rp ${summary.totalPlannedExpenses.toLocaleString('id-ID')}`}
          icon={<ArrowUpRight className="w-5 h-5" />}
          tone="primary"
        />

        <StatCard
          label="Saldo Bersih"
          value={`${summary.balance >= 0 ? '' : '-'}Rp ${Math.abs(summary.balance).toLocaleString('id-ID')}`}
          helper={
            summary.balance >= 0
              ? 'Surplus kas operasional tersedia'
              : 'Defisit — pengeluaran melebihi pemasukan'
          }
          icon={<Wallet className="w-5 h-5" />}
          tone={summary.balance >= 0 ? 'mint' : 'danger'}
        />
      </div>

      {/* Expense Breakdown */}
      <Card>
        <CardHeader
          title="Realisasi Pengeluaran Per Kategori"
          description="Perbandingan pengeluaran aktual terhadap pagu anggaran yang direncanakan."
        />

        <div className="divide-y divide-[#E5E7EB]">
          {expenseCategoryBreakdown
            .filter((c) => c.planned > 0 || c.actual > 0)
            .map((c) => (
              <div
                key={c.category}
                className="py-3.5 first:pt-2 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="sm:w-1/3">
                  <p className="font-semibold text-[#111827]">{c.category}</p>
                  <p className="text-[#6B7280] mt-0.5">{c.count} item pengeluaran</p>
                </div>

                <div className="flex-1 flex items-center gap-3">
                  <div className="flex-1 bg-[#E5E7EB]/60 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        c.percent > 100 ? 'bg-[#DC2626]' : 'bg-[#6D5DFB]'
                      }`}
                      style={{ width: `${Math.min(100, c.percent)}%` }}
                    />
                  </div>
                  <span className="font-mono font-semibold text-[#111827] w-11 text-right tabular-nums">
                    {c.percent}%
                  </span>
                </div>

                <div className="sm:w-56 text-left sm:text-right tabular-nums">
                  <span className="font-semibold text-[#111827]">
                    Rp {c.actual.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[#6B7280]">
                    {' '}
                    / Rp {c.planned.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            ))}
        </div>
      </Card>

      {/* Transactions Table + Mobile Stacked Cards */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[16px] font-semibold text-[#111827]">
            Buku Kas & Transaksi ({filteredBudget.length})
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 bg-[#F7F8FC] border border-[#E5E7EB] p-1 rounded-[10px] text-xs">
              {(['all', 'income', 'expense'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1 rounded-[7px] font-medium cursor-pointer evora-transition ${
                    typeFilter === t
                      ? 'bg-[#6D5DFB] text-white shadow-xs font-semibold'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {t === 'all' ? 'Semua' : t === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                </button>
              ))}
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter kategori anggaran"
              className="evora-input w-auto text-xs py-1.5 px-3 cursor-pointer"
            >
              <option value="all">Semua Kategori</option>
              {allCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto max-h-[540px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[#F7F8FC] border-b border-[#E5E7EB]">
              <tr className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                <th className="py-3 px-5">Item & Keterangan</th>
                <th className="py-3 px-3">Tipe</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3">Divisi</th>
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3 text-right">Nominal</th>
                <th className="py-3 px-3">Status</th>
                {canManage && <th className="py-3 px-5 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-[#111827]">
              {filteredBudget.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 8 : 7} className="py-12 text-center text-[#6B7280]">
                    Belum ada transaksi pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredBudget.map((item) => {
                  const div = divisions.find((d) => d.id === item.divisionId);
                  const val = Number(item.amount ?? item.actualAmount) || 0;
                  return (
                    <tr key={item.id} className="hover:bg-[#F7F8FC] evora-transition">
                      <td className="py-3.5 px-5 max-w-xs">
                        <p className="font-semibold text-[#111827]">{item.name}</p>
                        {item.description && (
                          <p className="text-[#6B7280] mt-0.5 line-clamp-1">{item.description}</p>
                        )}
                        {item.notes && (
                          <p className="text-[11px] text-[#6B7280] mt-0.5">Catatan: {item.notes}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                            item.type === 'income'
                              ? 'bg-[#E6F8F4] text-[#0B7F6B] border-[#21C7A8]/35'
                              : 'bg-[#F7F8FC] text-[#374151] border-[#E5E7EB]'
                          }`}
                        >
                          {item.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap text-[#374151]">{item.category}</td>
                      <td className="py-3.5 px-3 whitespace-nowrap text-[#374151]">
                        {div?.name || '-'}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap font-mono text-[#6B7280] tabular-nums">
                        {item.date}
                      </td>
                      <td
                        className={`py-3.5 px-3 whitespace-nowrap text-right font-mono font-semibold tabular-nums ${
                          item.type === 'income' ? 'text-[#0B7F6B]' : 'text-[#111827]'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'}Rp {val.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                            item.paymentStatus === 'Lunas'
                              ? 'bg-[#E6F8F4] text-[#0B7F6B] border-[#21C7A8]/35'
                              : item.paymentStatus === 'Menunggu Pembayaran'
                              ? 'bg-[#FEF3C7] text-[#B45309] border-[#B45309]/25'
                              : 'bg-[#F7F8FC] text-[#6B7280] border-[#E5E7EB]'
                          }`}
                        >
                          {item.paymentStatus}
                        </span>
                      </td>
                      {canManage && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => openEditModal(item)}
                              className="p-2 rounded-[10px] text-[#6B7280] hover:text-[#5B4AE8] hover:bg-[#EFEDFF] cursor-pointer"
                              title="Edit transaksi"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeletingId(item.id)}
                              className="p-2 rounded-[10px] text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                              title="Hapus transaksi"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="md:hidden divide-y divide-[#E5E7EB]">
          {filteredBudget.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#6B7280]">
              Belum ada transaksi pada filter ini.
            </p>
          ) : (
            filteredBudget.map((item) => {
              const div = divisions.find((d) => d.id === item.divisionId);
              const val = Number(item.amount ?? item.actualAmount) || 0;
              return (
                <div key={item.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#111827]">{item.name}</p>
                      <p className="text-[#6B7280] mt-0.5">
                        {item.category} · {div?.name || '-'} · {item.date}
                      </p>
                    </div>
                    <span
                      className={`font-mono font-bold tabular-nums shrink-0 ${
                        item.type === 'income' ? 'text-[#0B7F6B]' : 'text-[#111827]'
                      }`}
                    >
                      {item.type === 'income' ? '+' : '-'}Rp {val.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] font-semibold text-[#6B7280]">
                      {item.paymentStatus}
                    </span>
                    {canManage && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(item)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[10px] text-[#6B7280] hover:text-[#5B4AE8] cursor-pointer"
                          aria-label="Edit transaksi"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeletingId(item.id)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[10px] text-[#DC2626] cursor-pointer"
                          aria-label="Hapus transaksi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="evora-card max-w-lg w-full p-6 my-auto">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E5E7EB]">
              <h3 className="font-semibold text-[18px] text-[#111827]">
                {editingItem ? 'Edit Transaksi Anggaran' : 'Catat Transaksi Anggaran Baru'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                aria-label="Tutup modal anggaran"
                className="text-[#6B7280] hover:text-[#111827] p-1 rounded-[8px] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="mt-4 space-y-3.5 text-xs">
              {formError && (
                <p className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#DC2626]/25 text-[#DC2626]">
                  {formError}
                </p>
              )}

              <div className="flex gap-2 bg-[#F7F8FC] border border-[#E5E7EB] p-1 rounded-[12px]">
                <button
                  type="button"
                  onClick={() => {
                    setFormType('income');
                    setFormCategory('Pemasukan / Sponsor');
                  }}
                  className={`flex-1 py-2 rounded-[8px] font-semibold cursor-pointer evora-transition ${
                    formType === 'income'
                      ? 'bg-[#21C7A8] text-[#111827] shadow-xs'
                      : 'text-[#6B7280]'
                  }`}
                >
                  Pemasukan (Income)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormType('expense');
                    setFormCategory('Perlengkapan & Sound');
                  }}
                  className={`flex-1 py-2 rounded-[8px] font-semibold cursor-pointer evora-transition ${
                    formType === 'expense'
                      ? 'bg-[#6D5DFB] text-white shadow-xs'
                      : 'text-[#6B7280]'
                  }`}
                >
                  Pengeluaran (Expense)
                </button>
              </div>

              <div>
                <label htmlFor="bd-name" className="font-medium text-[#111827] block mb-1">
                  Nama Item / Transaksi *
                </label>
                <input
                  id="bd-name"
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder={
                    formType === 'income'
                      ? 'Contoh: Sponsor Utama Platinum'
                      : 'Contoh: Sewa Videotron LED Panggung'
                  }
                  className="evora-input"
                  required
                />
              </div>

              <div>
                <label htmlFor="bd-desc" className="font-medium text-[#111827] block mb-1">
                  Keterangan
                </label>
                <input
                  id="bd-desc"
                  type="text"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Detail singkat transaksi..."
                  className="evora-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bd-cat" className="font-medium text-[#111827] block mb-1">
                    Kategori
                  </label>
                  <select
                    id="bd-cat"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as BudgetCategory)}
                    className="evora-input"
                  >
                    {(formType === 'income' ? incomeCategories : expenseCategories).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="bd-div" className="font-medium text-[#111827] block mb-1">
                    Divisi
                  </label>
                  <select
                    id="bd-div"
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bd-amt" className="font-medium text-[#111827] block mb-1">
                    Nominal Aktual (IDR) *
                  </label>
                  <input
                    id="bd-amt"
                    type="number"
                    min={0}
                    value={formAmount}
                    onChange={(e) => setFormAmount(Number(e.target.value))}
                    className="evora-input font-mono"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="bd-plan" className="font-medium text-[#111827] block mb-1">
                    {formType === 'income' ? 'Target Pemasukan (IDR)' : 'Pagu Rencana (IDR)'}
                  </label>
                  <input
                    id="bd-plan"
                    type="number"
                    min={0}
                    value={formPlanned}
                    onChange={(e) => setFormPlanned(Number(e.target.value))}
                    className="evora-input font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bd-date" className="font-medium text-[#111827] block mb-1">
                    Tanggal
                  </label>
                  <input
                    id="bd-date"
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="evora-input"
                  />
                </div>

                <div>
                  <label htmlFor="bd-pay" className="font-medium text-[#111827] block mb-1">
                    Status Pembayaran
                  </label>
                  <select
                    id="bd-pay"
                    value={formPaymentStatus}
                    onChange={(e) => setFormPaymentStatus(e.target.value as PaymentStatus)}
                    className="evora-input"
                  >
                    <option value="Rencana">Rencana</option>
                    <option value="Menunggu Pembayaran">Menunggu Pembayaran</option>
                    <option value="Lunas">Lunas</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="bd-notes" className="font-medium text-[#111827] block mb-1">
                  Catatan / No. Kwitansi
                </label>
                <input
                  id="bd-notes"
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Contoh: Kwitansi vendor no. B-092"
                  className="evora-input"
                />
              </div>

              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary">
                  Simpan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingId)}
        onClose={() => setDeletingId(null)}
        onConfirm={() => {
          if (deletingId) {
            deleteBudgetItem(deletingId);
            setDeletingId(null);
          }
        }}
        title="Hapus Transaksi Anggaran?"
        description="Apakah kamu yakin ingin menghapus catatan transaksi ini dari buku kas?"
        impactNote="Total Pemasukan, Total Pengeluaran, dan Saldo Bersih Event Room akan dihitung ulang secara otomatis."
        confirmLabel="Hapus Transaksi"
        tone="danger"
      />
    </div>
  );
};
