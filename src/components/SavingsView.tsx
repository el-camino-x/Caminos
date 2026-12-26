import React, { useMemo, useState } from 'react';
import {
  Wallet,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Pencil,
  Trash2,
  X,
  PiggyBank,
  AlertTriangle,
} from 'lucide-react';
import type { AccentColor, SavingsPocket, SavingsTransaction, TxType } from '../types';
import {
  ACCENT_COLORS,
  LIMITS,
  TX_CATEGORIES,
  getAccentMeta,
  getTxCategoryLabel,
} from '../types';
import { formatRupiah, formatTimestamp } from '../lib/helpers';
import { usePreferences } from '../lib/preferences';
import { SavingsAnalytics } from './SavingsAnalytics';

interface SavingsViewProps {
  pockets: SavingsPocket[];
  transactions: SavingsTransaction[];
  onCreatePocket: (payload: { name: string; color: AccentColor; target: number }) => Promise<void>;
  onUpdatePocket: (id: string, payload: { name: string; color: AccentColor; target: number }) => Promise<void>;
  onDeletePocket: (id: string) => Promise<void>;
  onRecordTx: (payload: {
    pocketId: string;
    targetPocketId?: string;
    type: TxType;
    category?: string;
    amount: number;
    note: string;
  }) => Promise<void>;
  onDeleteTx: (tx: SavingsTransaction) => Promise<void>;
}

export function SavingsView({
  pockets,
  transactions,
  onCreatePocket,
  onUpdatePocket,
  onDeletePocket,
  onRecordTx,
  onDeleteTx,
}: SavingsViewProps) {
  const { language, tr } = usePreferences();
  const [showPocketModal, setShowPocketModal] = useState(false);
  const [editingPocket, setEditingPocket] = useState<SavingsPocket | null>(null);
  const [pocketName, setPocketName] = useState('');
  const [pocketTarget, setPocketTarget] = useState('');
  const [pocketColor, setPocketColor] = useState<AccentColor>('yellow');

  const [txPocket, setTxPocket] = useState<SavingsPocket | null>(null);
  const [txType, setTxType] = useState<TxType>('deposit');
  const [txTargetPocketId, setTxTargetPocketId] = useState('');
  const [txCategory, setTxCategory] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');
  const [txError, setTxError] = useState('');

  const [confirmDeleteTx, setConfirmDeleteTx] = useState<SavingsTransaction | null>(null);
  const [confirmDeletePocket, setConfirmDeletePocket] = useState<SavingsPocket | null>(null);

  const [filterPocketId, setFilterPocketId] = useState('all');
  const [filterType, setFilterType] = useState<'all' | TxType>('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [saving, setSaving] = useState(false);

  const totalBalance = useMemo(
    () => pockets.reduce((sum, p) => sum + (Number(p.balance) || 0), 0),
    [pockets]
  );

  const totalTarget = useMemo(
    () => pockets.reduce((sum, p) => sum + (Number(p.target) || 0), 0),
    [pockets]
  );

  const monthlyStats = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    let income = 0;
    let expense = 0;
    let transfers = 0;
    for (const tx of transactions) {
      const dt = tx.createdAt && typeof tx.createdAt.toDate === 'function' ? tx.createdAt.toDate() : now;
      if (dt.getFullYear() === y && dt.getMonth() === m) {
        if (tx.type === 'deposit') income += tx.amount;
        else if (tx.type === 'withdraw') expense += tx.amount;
        else if (tx.type === 'transfer') transfers += tx.amount;
      }
    }
    return { income, expense, transfers };
  }, [transactions]);

  const pocketMap = useMemo(() => {
    const m = new Map<string, SavingsPocket>();
    pockets.forEach((p) => m.set(p.id, p));
    return m;
  }, [pockets]);

  const filteredTx = useMemo(() => {
    return transactions.filter((t) => {
      if (filterPocketId !== 'all' && t.pocketId !== filterPocketId && t.targetPocketId !== filterPocketId) {
        return false;
      }
      if (filterType !== 'all' && t.type !== filterType) {
        return false;
      }
      if (filterCategory !== 'all') {
        const txCat = (t.category || '').trim().toLowerCase() || 'uncategorized';
        if (filterCategory === 'uncategorized') {
          if (t.type === 'transfer' || txCat !== 'uncategorized') return false;
        } else if (txCat !== filterCategory) {
          return false;
        }
      }
      return true;
    });
  }, [transactions, filterPocketId, filterType, filterCategory]);

  const availableTargets = useMemo(() => {
    if (!txPocket) return [];
    return pockets.filter((p) => p.id !== txPocket.id);
  }, [pockets, txPocket]);

  function openNewPocket() {
    setEditingPocket(null);
    setPocketName('');
    setPocketTarget('');
    setPocketColor('yellow');
    setShowPocketModal(true);
  }

  function openEditPocket(pocket: SavingsPocket) {
    setEditingPocket(pocket);
    setPocketName(pocket.name || '');
    setPocketTarget(typeof pocket.target === 'number' && pocket.target > 0 ? String(pocket.target) : '');
    setPocketColor(pocket.color || 'yellow');
    setShowPocketModal(true);
  }

  async function handleSavePocket(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = pocketName.trim().slice(0, LIMITS.POCKET_NAME);
    if (!cleanName) return;
    const numericTarget = Math.max(0, Math.min(LIMITS.POCKET_MAX_AMOUNT, Number(pocketTarget) || 0));
    setSaving(true);
    try {
      if (editingPocket) {
        await onUpdatePocket(editingPocket.id, {
          name: cleanName,
          color: pocketColor,
          target: numericTarget,
        });
      } else {
        await onCreatePocket({
          name: cleanName,
          color: pocketColor,
          target: numericTarget,
        });
      }
      setShowPocketModal(false);
    } finally {
      setSaving(false);
    }
  }

  function openTxModal(pocket: SavingsPocket, type: TxType) {
    setTxPocket(pocket);
    setTxType(type);
    const others = pockets.filter((p) => p.id !== pocket.id);
    setTxTargetPocketId(others[0]?.id || '');
    setTxCategory('');
    setTxAmount('');
    setTxNote('');
    setTxError('');
  }

  async function handleSaveTx(e: React.FormEvent) {
    e.preventDefault();
    if (!txPocket) return;
    setTxError('');
    const amount = Number(txAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > LIMITS.POCKET_MAX_AMOUNT) {
      setTxError(tr('Masukkan nominal lebih dari 0.', 'Enter an amount greater than 0.'));
      return;
    }
    if ((txType === 'withdraw' || txType === 'transfer') && amount > txPocket.balance) {
      setTxError(tr('Saldo di kantong ini tidak cukup.', 'Insufficient balance in this pocket.'));
      return;
    }
    if (txType === 'transfer') {
      if (!txTargetPocketId || txTargetPocketId === txPocket.id) {
        setTxError(tr('Pilih kantong tujuan yang berbeda.', 'Choose a different destination pocket.'));
        return;
      }
    }
    setSaving(true);
    try {
      await onRecordTx({
        pocketId: txPocket.id,
        targetPocketId: txType === 'transfer' ? txTargetPocketId : '',
        type: txType,
        category: txType === 'transfer' ? 'transfer' : txCategory,
        amount: Math.round(amount),
        note: txNote.trim().slice(0, LIMITS.TX_NOTE),
      });
      setTxPocket(null);
    } catch (err) {
      setTxError(err instanceof Error ? err.message : tr('Gagal menyimpan transaksi.', 'Failed to save transaction.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmedDeleteTx() {
    if (!confirmDeleteTx) return;
    setSaving(true);
    try {
      await onDeleteTx(confirmDeleteTx);
      setConfirmDeleteTx(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmedDeletePocket() {
    if (!confirmDeletePocket) return;
    setSaving(true);
    try {
      await onDeletePocket(confirmDeletePocket.id);
      if (filterPocketId === confirmDeletePocket.id) {
        setFilterPocketId('all');
      }
      setConfirmDeletePocket(null);
    } finally {
      setSaving(false);
    }
  }

  const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalBalance / totalTarget) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF4C2] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] shrink-0">
            <Wallet className="w-6 h-6 text-[#18122B]" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">Savings</h1>
            <p className="text-sm text-[#4F4863]">
              {tr(
                'Atur kantong tabungan, catat keluar-masuk & transfer harian',
                'Manage savings pockets, daily cashflow & transfers'
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openNewPocket}
          className="pop-btn px-4 py-2.5 rounded-xl bg-[#6D4AFF] text-white font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {tr('Kantong Baru', 'New Pocket')}
        </button>
      </div>

      {/* Total summary card */}
      <div className="pop-card hero-purple-grid p-6 sm:p-8 text-white">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7">
            <p className="text-xs font-bold text-[#FFE05E] mb-1">
              {tr('Total semua kantong', 'Total across pockets')}
            </p>
            <p className="font-mono text-3xl sm:text-5xl font-bold tabular-nums tracking-tight">
              {formatRupiah(totalBalance)}
            </p>
            <p className="text-sm text-white/90 mt-2">
              {tr(`${pockets.length} kantong aktif`, `${pockets.length} active pockets`)}
              {totalTarget > 0 ? ` · ${tr('Target gabungan', 'Combined goal')} ${formatRupiah(totalTarget)}` : ''}
            </p>
          </div>
          <div className="md:col-span-5 grid grid-cols-1 gap-3">
            {totalTarget > 0 && (
              <div className="bg-white text-[#18122B] border-2 border-[#18122B] rounded-2xl p-3.5 shadow-[0_4px_0_#18122B]">
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span>{tr('Progres Target', 'Goal Progress')}</span>
                  <span className="font-mono tabular-nums">{overallPct}%</span>
                </div>
                <div className="h-3.5 w-full rounded-full bg-[#ECE6FF] border-2 border-[#18122B] overflow-hidden">
                  <div
                    className="h-full bg-[#FFE05E] transition-all duration-300"
                    style={{ width: `${overallPct}%` }}
                  />
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white text-[#18122B] border-2 border-[#18122B] rounded-2xl px-3.5 py-2.5 shadow-[0_3px_0_#18122B]">
                <p className="text-[11px] font-bold text-[#4F4863] flex items-center gap-1">
                  <ArrowDownLeft className="w-3.5 h-3.5 text-[#0D6B44]" />
                  {tr('Masuk bln ini', 'In this month')}
                </p>
                <p className="font-mono text-sm font-bold text-[#0D6B44] tabular-nums truncate mt-0.5">
                  +{formatRupiah(monthlyStats.income)}
                </p>
              </div>
              <div className="bg-white text-[#18122B] border-2 border-[#18122B] rounded-2xl px-3.5 py-2.5 shadow-[0_3px_0_#18122B]">
                <p className="text-[11px] font-bold text-[#4F4863] flex items-center gap-1">
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#9A2E14]" />
                  {tr('Keluar bln ini', 'Out this month')}
                </p>
                <p className="font-mono text-sm font-bold text-[#9A2E14] tabular-nums truncate mt-0.5">
                  −{formatRupiah(monthlyStats.expense)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pockets grid */}
      {pockets.length === 0 ? (
        <div className="pop-card p-10 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#FFF4C2] border-2 border-[#18122B] flex items-center justify-center">
            <PiggyBank className="w-7 h-7 text-[#18122B]" />
          </div>
          <h3 className="font-display text-xl font-extrabold mb-1">
            {tr('Belum ada kantong tabungan', 'No savings pockets yet')}
          </h3>
          <p className="text-sm text-[#4F4863] mb-5">
            {tr(
              'Misalnya: Gaji, Harian, Dana Darurat, Beli Gadget, atau Liburan.',
              'For example: Income, Daily, Emergency Fund, Gadget, or Vacation.'
            )}
          </p>
          <button
            type="button"
            onClick={openNewPocket}
            className="pop-btn px-5 py-2.5 rounded-xl bg-[#6D4AFF] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {tr('Buat Kantong Pertama', 'Create First Pocket')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pockets.map((pocket) => {
            const meta = getAccentMeta(pocket.color);
            const pct = pocket.target > 0
              ? Math.min(100, Math.round((pocket.balance / pocket.target) * 100))
              : null;
            return (
              <div key={pocket.id} className="pop-card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-11 h-11 rounded-2xl ${meta.bg} border-2 border-[#18122B] flex items-center justify-center shrink-0`}>
                        <PiggyBank className="w-5 h-5 text-[#18122B]" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-extrabold truncate">{pocket.name}</h3>
                        <p className="text-xs text-[#4F4863]">
                          {pocket.target > 0
                            ? `${tr('Target', 'Goal')} ${formatRupiah(pocket.target)}`
                            : tr('Tanpa target', 'No goal')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={tr('Edit kantong', 'Edit pocket')}
                        onClick={() => openEditPocket(pocket)}
                        className="w-8 h-8 rounded-lg border border-[#D8D0C0] hover:border-[#18122B] flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={tr('Hapus kantong', 'Delete pocket')}
                        onClick={() => setConfirmDeletePocket(pocket)}
                        className="w-8 h-8 rounded-lg border border-[#D8D0C0] hover:border-[#9A2E14] text-[#9A2E14] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="font-mono text-2xl font-bold tabular-nums text-[#18122B] mb-3">
                    {formatRupiah(pocket.balance)}
                  </p>

                  {pct !== null && (
                    <div className="mb-4">
                      <div className="flex justify-between text-xs font-bold text-[#4F4863] mb-1">
                        <span>{tr('Terkumpul', 'Saved')}</span>
                        <span className="font-mono tabular-nums">{pct}%</span>
                      </div>
                      <div className="h-3 rounded-full bg-[#F2ECE0] border-2 border-[#18122B] overflow-hidden">
                        <div
                          className={`h-full ${meta.swatch} transition-all duration-300`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#ECE6DA]">
                  <button
                    type="button"
                    onClick={() => openTxModal(pocket, 'deposit')}
                    className="pop-btn py-2 px-2 rounded-xl bg-[#E0FAEE] text-[#18122B] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tr('Masuk', 'In')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openTxModal(pocket, 'withdraw')}
                    className="pop-btn py-2 px-2 rounded-xl bg-white text-[#18122B] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tr('Keluar', 'Out')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={pockets.length < 2}
                    title={
                      pockets.length < 2
                        ? tr('Buat minimal 2 kantong untuk transfer', 'Create at least 2 pockets to transfer')
                        : tr('Transfer ke kantong lain', 'Transfer to another pocket')
                    }
                    onClick={() => openTxModal(pocket, 'transfer')}
                    className="pop-btn py-2 px-2 rounded-xl bg-[#DFF2FF] text-[#18122B] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tr('Transfer', 'Move')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cashflow Analytics & Charts */}
      <SavingsAnalytics
        transactions={transactions}
        activeCategoryFilter={filterCategory}
        onSelectCategoryFilter={(cat) => {
          setFilterCategory(cat);
          if (cat !== 'all') {
            setFilterType('withdraw');
          } else {
            setFilterType('all');
          }
        }}
      />

      {/* Transaction History */}
      <div className="pop-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="font-display text-xl font-extrabold">
            {tr('Riwayat Transaksi', 'Transaction History')}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-3 py-1.5 rounded-xl border-2 border-[#18122B] text-xs font-bold bg-white"
            >
              <option value="all">{tr('Semua Kategori', 'All Categories')}</option>
              {TX_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {language === 'en' ? c.labelEn : c.label}
                </option>
              ))}
              <option value="transfer">Transfer</option>
              <option value="uncategorized">{tr('Tanpa Kategori', 'Uncategorized')}</option>
            </select>
            <select
              value={filterPocketId}
              onChange={(e) => setFilterPocketId(e.target.value)}
              className="px-3 py-1.5 rounded-xl border-2 border-[#18122B] text-xs font-bold bg-white"
            >
              <option value="all">{tr('Semua Kantong', 'All Pockets')}</option>
              {pockets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mb-4">
          {([
            { id: 'all', label: tr('Semua', 'All') },
            { id: 'deposit', label: tr('Masuk', 'Income') },
            { id: 'withdraw', label: tr('Keluar', 'Expense') },
            { id: 'transfer', label: 'Transfer' },
          ] as const).map((tab) => {
            const active = filterType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-3 py-1 rounded-lg border-2 text-xs font-extrabold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#18122B] border-[#18122B] text-white'
                    : 'bg-white border-[#E6DFD0] text-[#18122B] hover:border-[#18122B]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          {(filterPocketId !== 'all' || filterType !== 'all' || filterCategory !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setFilterPocketId('all');
                setFilterType('all');
                setFilterCategory('all');
              }}
              className="px-2.5 py-1 text-xs font-extrabold text-[#6D4AFF] hover:underline cursor-pointer"
            >
              {tr('Reset filter', 'Reset filters')}
            </button>
          )}
        </div>

        {filteredTx.length === 0 ? (
          <p className="text-sm text-[#4F4863] py-6 text-center">
            {tr(
              'Belum ada catatan masuk, keluar, atau transfer dana.',
              'No income, expense, or transfer records yet.'
            )}
          </p>
        ) : (
          <div className="divide-y divide-[#ECE6DA]">
            {filteredTx.map((tx) => {
              const pocket = pocketMap.get(tx.pocketId);
              const targetPocket = tx.targetPocketId ? pocketMap.get(tx.targetPocketId) : undefined;
              const isDeposit = tx.type === 'deposit';
              const isTransfer = tx.type === 'transfer';
              const catLabel = getTxCategoryLabel(tx.category, language);

              const pocketLabel = isTransfer
                ? `${pocket ? pocket.name : tr('Kantong dihapus', 'Deleted pocket')} → ${
                    targetPocket ? targetPocket.name : tr('Kantong dihapus', 'Deleted pocket')
                  }`
                : pocket
                  ? pocket.name
                  : tr('Kantong dihapus', 'Deleted pocket');

              return (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl border border-[#18122B] flex items-center justify-center shrink-0 ${
                        isTransfer ? 'bg-[#DFF2FF]' : isDeposit ? 'bg-[#E0FAEE]' : 'bg-[#FFE6DC]'
                      }`}
                    >
                      {isTransfer ? (
                        <ArrowLeftRight className="w-4 h-4 text-[#18122B]" />
                      ) : isDeposit ? (
                        <ArrowDownLeft className="w-4 h-4 text-[#0D6B44]" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 text-[#9A2E14]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-[#18122B] truncate">
                          {tx.note ||
                            (isTransfer
                              ? tr('Transfer antar kantong', 'Pocket transfer')
                              : isDeposit
                                ? tr('Uang masuk', 'Income')
                                : tr('Pengeluaran', 'Expense'))}
                        </p>
                        {catLabel && !isTransfer && (
                          <span className="px-1.5 py-0.5 rounded-md border border-[#18122B]/20 bg-[#FFFBF0] text-[10px] font-extrabold text-[#4F4863]">
                            {catLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4F4863] truncate">
                        {pocketLabel} · {formatTimestamp(tx.createdAt, language)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        isTransfer ? 'text-[#18122B]' : isDeposit ? 'text-[#0D6B44]' : 'text-[#9A2E14]'
                      }`}
                    >
                      {isTransfer ? '⇄ ' : isDeposit ? '+' : '−'}
                      {formatRupiah(tx.amount)}
                    </span>
                    <button
                      type="button"
                      aria-label={tr('Hapus transaksi', 'Delete transaction')}
                      onClick={() => setConfirmDeleteTx(tx)}
                      className="text-[#4F4863] hover:text-[#9A2E14] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pocket Modal */}
      {showPocketModal && (
        <div className="fixed inset-0 z-50 bg-[#18122B]/50 flex items-center justify-center p-4">
          <div className="pop-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold">
                {editingPocket ? tr('Edit Kantong', 'Edit Pocket') : tr('Buat Kantong Baru', 'Create New Pocket')}
              </h2>
              <button
                type="button"
                onClick={() => setShowPocketModal(false)}
                className="w-8 h-8 rounded-lg border-2 border-[#18122B] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePocket} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Nama Kantong', 'Pocket Name')}</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.POCKET_NAME}
                  value={pocketName}
                  onChange={(e) => setPocketName(e.target.value)}
                  placeholder={tr('Contoh: Dana Darurat', 'Example: Emergency Fund')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Target Nominal (Rp, opsional)', 'Target Amount (IDR, optional)')}</label>
                <input
                  type="number"
                  min={0}
                  max={LIMITS.POCKET_MAX_AMOUNT}
                  value={pocketTarget}
                  onChange={(e) => setPocketTarget(e.target.value)}
                  placeholder={tr('Contoh: 5000000', 'Example: 5000000')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-2">{tr('Warna Kantong', 'Pocket Color')}</label>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setPocketColor(c.id)}
                      className={`px-3 py-1.5 rounded-xl border-2 border-[#18122B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        pocketColor === c.id ? 'bg-[#18122B] text-white' : c.bg
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full border border-[#18122B] ${c.swatch}`} />
                      {language === 'en' ? c.labelEn : c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPocketModal(false)}
                  className="pop-btn px-4 py-2 rounded-xl bg-white text-sm font-bold cursor-pointer"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="pop-btn px-5 py-2 rounded-xl bg-[#6D4AFF] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transaction / Transfer Modal */}
      {txPocket && (
        <div className="fixed inset-0 z-50 bg-[#18122B]/50 flex items-center justify-center p-4">
          <div className="pop-card w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-xl font-extrabold">
                  {txType === 'deposit'
                    ? tr('Catat Uang Masuk', 'Record Income')
                    : txType === 'transfer'
                      ? tr('Transfer Antar Kantong', 'Pocket Transfer')
                      : tr('Catat Pengeluaran', 'Record Expense')}
                </h2>
                <p className="text-xs text-[#4F4863]">
                  {txPocket.name} · {tr('Saldo', 'Balance')} {formatRupiah(txPocket.balance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTxPocket(null)}
                className="w-8 h-8 rounded-lg border-2 border-[#18122B] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTx} className="space-y-4">
              {txType === 'transfer' && (
                <div>
                  <label className="block text-xs font-bold mb-1.5">
                    {tr('Transfer ke Kantong', 'Transfer to Pocket')}
                  </label>
                  <select
                    required
                    value={txTargetPocketId}
                    onChange={(e) => setTxTargetPocketId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm font-bold bg-white"
                  >
                    {availableTargets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatRupiah(p.balance)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Nominal (Rp)', 'Amount (IDR)')}</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={LIMITS.POCKET_MAX_AMOUNT}
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder={tr('Contoh: 100000', 'Example: 100000')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-base font-mono font-bold tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[25000, 50000, 100000, 250000, 500000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setTxAmount(String(v))}
                      className="px-2.5 py-1 rounded-lg bg-[#F4F0FA] border border-[#18122B] text-xs font-bold font-mono tabular-nums hover:bg-[#FFE05E] cursor-pointer"
                    >
                      {v / 1000}k
                    </button>
                  ))}
                </div>
              </div>

              {txType !== 'transfer' && (
                <div>
                  <label className="block text-xs font-bold mb-1.5">
                    {tr('Kategori (opsional)', 'Category (optional)')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {TX_CATEGORIES.map((cat) => {
                      const active = txCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setTxCategory(active ? '' : cat.id)}
                          className={`px-2.5 py-1 rounded-lg border border-[#18122B] text-xs font-bold cursor-pointer transition-colors ${
                            active ? 'bg-[#18122B] text-white' : 'bg-white text-[#18122B] hover:bg-[#FFE05E]'
                          }`}
                        >
                          {language === 'en' ? cat.labelEn : cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Catatan (opsional)', 'Note (optional)')}</label>
                <input
                  type="text"
                  maxLength={LIMITS.TX_NOTE}
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder={
                    txType === 'transfer'
                      ? tr('Contoh: Jatah makan minggu ini', 'Example: Weekly meal budget')
                      : txType === 'deposit'
                        ? tr('Contoh: Sisihan gaji', 'Example: Monthly savings')
                        : tr('Contoh: Kopi & makan siang', 'Example: Coffee & lunch')
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                />
              </div>

              {txError && (
                <p className="text-xs font-bold text-[#9A2E14] bg-[#FFE6DC] border border-[#18122B] rounded-xl px-3 py-2">
                  {txError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTxPocket(null)}
                  className="pop-btn px-4 py-2 rounded-xl bg-white text-sm font-bold cursor-pointer"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={`pop-btn px-5 py-2 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-60 ${
                    txType === 'deposit'
                      ? 'bg-[#4ADE9D] text-[#18122B]'
                      : txType === 'transfer'
                        ? 'bg-[#5CB8FF] text-[#18122B]'
                        : 'bg-[#6D4AFF] text-white'
                  }`}
                >
                  {saving
                    ? tr('Menyimpan...', 'Saving...')
                    : txType === 'deposit'
                      ? tr('Simpan Masuk', 'Save Income')
                      : txType === 'transfer'
                        ? tr('Transfer Sekarang', 'Transfer Now')
                        : tr('Simpan Keluar', 'Save Expense')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Transaction Modal (with Rollback Preview) */}
      {confirmDeleteTx && (() => {
        const src = pocketMap.get(confirmDeleteTx.pocketId);
        const dst = confirmDeleteTx.targetPocketId ? pocketMap.get(confirmDeleteTx.targetPocketId) : undefined;
        return (
          <div className="fixed inset-0 z-50 bg-[#18122B]/55 flex items-center justify-center p-4">
            <div className="pop-card w-full max-w-md p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#FFE6DC] border-2 border-[#18122B] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-[#9A2E14]" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#18122B]">
                    {tr('Hapus Transaksi Ini?', 'Delete This Transaction?')}
                  </h2>
                  <p className="text-xs text-[#4F4863] mt-0.5">
                    {tr(
                      'Saldo kantong terkait akan otomatis dikembalikan agar tidak selisih.',
                      'Related pocket balances will automatically be rolled back to stay accurate.'
                    )}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border-2 border-[#18122B] bg-[#FFFBF0] p-3.5 space-y-1.5 text-xs">
                <p className="font-extrabold text-[#18122B] text-sm">
                  {confirmDeleteTx.note ||
                    (confirmDeleteTx.type === 'transfer'
                      ? tr('Transfer antar kantong', 'Pocket transfer')
                      : confirmDeleteTx.type === 'deposit'
                        ? tr('Uang masuk', 'Income')
                        : tr('Pengeluaran', 'Expense'))}
                </p>
                <p className="font-mono font-bold text-[#18122B]">
                  {formatRupiah(confirmDeleteTx.amount)}
                </p>
                {confirmDeleteTx.type === 'transfer' ? (
                  <p className="text-[#4F4863] font-semibold">
                    {src
                      ? tr(
                          `• Saldo ${src.name}: +${formatRupiah(confirmDeleteTx.amount)}`,
                          `• ${src.name} balance: +${formatRupiah(confirmDeleteTx.amount)}`
                        )
                      : tr('• Kantong asal sudah dihapus', '• Source pocket was deleted')}
                    <br />
                    {dst
                      ? tr(
                          `• Saldo ${dst.name}: −${formatRupiah(confirmDeleteTx.amount)}`,
                          `• ${dst.name} balance: −${formatRupiah(confirmDeleteTx.amount)}`
                        )
                      : tr('• Kantong tujuan sudah dihapus', '• Destination pocket was deleted')}
                  </p>
                ) : src ? (
                  <p className="text-[#4F4863] font-semibold">
                    {confirmDeleteTx.type === 'deposit'
                      ? tr(
                          `Saldo ${src.name} akan dikurangi ${formatRupiah(confirmDeleteTx.amount)}.`,
                          `${src.name} balance will decrease by ${formatRupiah(confirmDeleteTx.amount)}.`
                        )
                      : tr(
                          `Saldo ${src.name} akan dikembalikan +${formatRupiah(confirmDeleteTx.amount)}.`,
                          `${src.name} balance will be restored by +${formatRupiah(confirmDeleteTx.amount)}.`
                        )}
                  </p>
                ) : (
                  <p className="text-[#4F4863] font-semibold">
                    {tr('Kantong terkait sudah dihapus.', 'Related pocket was already deleted.')}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmDeleteTx(null)}
                  className="pop-btn px-4 py-2 rounded-xl bg-white text-sm font-bold cursor-pointer"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleConfirmedDeleteTx()}
                  className="pop-btn px-4 py-2 rounded-xl bg-[#FF8C66] text-[#18122B] text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? tr('Menghapus...', 'Deleting...')
                    : tr('Ya, Hapus & Rollback', 'Yes, Delete & Rollback')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Confirm Delete Pocket Modal */}
      {confirmDeletePocket && (
        <div className="fixed inset-0 z-50 bg-[#18122B]/55 flex items-center justify-center p-4">
          <div className="pop-card w-full max-w-md p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FFE6DC] border-2 border-[#18122B] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#9A2E14]" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#18122B]">
                  {tr('Hapus Kantong?', 'Delete Pocket?')}
                </h2>
                <p className="text-xs text-[#4F4863] mt-0.5">
                  {tr(
                    `Kantong "${confirmDeletePocket.name}" saat ini memiliki saldo ${formatRupiah(confirmDeletePocket.balance)}.`,
                    `Pocket "${confirmDeletePocket.name}" currently holds ${formatRupiah(confirmDeletePocket.balance)}.`
                  )}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDeletePocket(null)}
                className="pop-btn px-4 py-2 rounded-xl bg-white text-sm font-bold cursor-pointer"
              >
                {tr('Batal', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmedDeletePocket()}
                className="pop-btn px-4 py-2 rounded-xl bg-[#FF8C66] text-[#18122B] text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? tr('Menghapus...', 'Deleting...') : tr('Ya, Hapus', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
