import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { SavingsTransaction } from '../types';
import { getTxCategoryLabel } from '../types';
import { formatRupiah } from '../lib/helpers';
import { usePreferences } from '../lib/preferences';

interface SavingsAnalyticsProps {
  transactions: SavingsTransaction[];
  activeCategoryFilter: string;
  onSelectCategoryFilter: (catId: string) => void;
}

const CATEGORY_BAR_COLORS: Record<string, string> = {
  makan: 'bg-[#FF8C66]',
  transport: 'bg-[#5CB8FF]',
  belanja: 'bg-[#FF85B8]',
  tagihan: 'bg-[#FFE05E]',
  gaji: 'bg-[#4ADE9D]',
  hiburan: 'bg-[#A68BFF]',
  kesehatan: 'bg-[#63E2AA]',
  lainnya: 'bg-[#C6B8FF]',
  uncategorized: 'bg-[#D8D0C0]',
};

function getTxDate(tx: SavingsTransaction): Date {
  if (tx.createdAt && typeof tx.createdAt.toDate === 'function') {
    return tx.createdAt.toDate();
  }
  return new Date();
}

function monthKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

function compactRupiah(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}rb`;
  return String(Math.round(value));
}

export function SavingsAnalytics({
  transactions,
  activeCategoryFilter,
  onSelectCategoryFilter,
}: SavingsAnalyticsProps) {
  const { language, tr } = usePreferences();
  const now = new Date();
  const [selectedOffset, setSelectedOffset] = useState(0); // 0 = current month, -1 = last month, etc.
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const selectedDate = useMemo(
    () => new Date(now.getFullYear(), now.getMonth() + selectedOffset, 1),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedOffset, now.getFullYear(), now.getMonth()]
  );

  const selectedMonthKey = monthKey(selectedDate.getFullYear(), selectedDate.getMonth());
  const selectedMonthLabel = selectedDate.toLocaleDateString(language === 'en' ? 'en-US' : 'id-ID', {
    month: 'long',
    year: 'numeric',
  });

  // Build 6-month series ending at current month (or shifting back if selectedOffset < -5)
  const sixMonths = useMemo(() => {
    const endOffset = selectedOffset < -5 ? selectedOffset + 5 : 0;
    const buckets: {
      key: string;
      label: string;
      offset: number;
      income: number;
      expense: number;
      transfers: number;
      count: number;
    }[] = [];

    for (let i = 5; i >= 0; i--) {
      const offset = endOffset - i;
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      buckets.push({
        key: monthKey(d.getFullYear(), d.getMonth()),
        label: d.toLocaleDateString(language === 'en' ? 'en-US' : 'id-ID', { month: 'short' }),
        offset,
        income: 0,
        expense: 0,
        transfers: 0,
        count: 0,
      });
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    for (const tx of transactions) {
      const d = getTxDate(tx);
      const b = bucketMap.get(monthKey(d.getFullYear(), d.getMonth()));
      if (!b) continue;
      b.count += 1;
      if (tx.type === 'deposit') b.income += tx.amount;
      else if (tx.type === 'withdraw') b.expense += tx.amount;
      else if (tx.type === 'transfer') b.transfers += tx.amount;
    }

    return buckets;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, selectedOffset, language, now.getFullYear(), now.getMonth()]);

  const maxBarValue = useMemo(() => {
    let max = 0;
    for (const b of sixMonths) {
      if (b.income > max) max = b.income;
      if (b.expense > max) max = b.expense;
    }
    return max;
  }, [sixMonths]);

  // Selected month metrics & category breakdown
  const monthStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let transfers = 0;
    let count = 0;
    const catTotals = new Map<string, number>();

    for (const tx of transactions) {
      const d = getTxDate(tx);
      if (monthKey(d.getFullYear(), d.getMonth()) !== selectedMonthKey) continue;
      count += 1;
      if (tx.type === 'deposit') {
        income += tx.amount;
      } else if (tx.type === 'withdraw') {
        expense += tx.amount;
        const catKey = (tx.category || '').trim().toLowerCase() || 'uncategorized';
        catTotals.set(catKey, (catTotals.get(catKey) || 0) + tx.amount);
      } else if (tx.type === 'transfer') {
        transfers += tx.amount;
      }
    }

    const breakdown = Array.from(catTotals.entries())
      .map(([catId, amount]) => ({
        catId,
        label:
          catId === 'uncategorized'
            ? tr('Tanpa Kategori', 'Uncategorized')
            : getTxCategoryLabel(catId, language),
        amount,
        pct: expense > 0 ? Math.round((amount / expense) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return { income, expense, net: income - expense, transfers, count, breakdown };
  }, [transactions, selectedMonthKey, language, tr]);

  const focusedBucket = useMemo(() => {
    const key = hoveredKey || selectedMonthKey;
    return sixMonths.find((b) => b.key === key) || null;
  }, [hoveredKey, selectedMonthKey, sixMonths]);

  return (
    <div className="pop-card p-5 sm:p-6 space-y-5">
      {/* Header + Month Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#DFF2FF] border-2 border-[#18122B] flex items-center justify-center shadow-[0_2px_0_#18122B] shrink-0">
            <BarChart3 className="w-5 h-5 text-[#18122B]" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold leading-tight">
              {tr('Analitik Arus Kas', 'Cashflow Analytics')}
            </h2>
            <p className="text-xs text-[#4F4863]">
              {tr(
                'Pantau tren masuk-keluar & kategori pengeluaran terbesar',
                'Track income vs expenses & top spending categories'
              )}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-[#FFFBF0] border-2 border-[#18122B] rounded-xl p-1">
          <button
            type="button"
            aria-label={tr('Bulan sebelumnya', 'Previous month')}
            onClick={() => setSelectedOffset((o) => o - 1)}
            className="w-7 h-7 rounded-lg hover:bg-white border border-transparent hover:border-[#18122B] flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 text-xs font-extrabold text-[#18122B] capitalize min-w-[110px] text-center">
            {selectedMonthLabel}
          </span>
          <button
            type="button"
            disabled={selectedOffset >= 0}
            aria-label={tr('Bulan berikutnya', 'Next month')}
            onClick={() => setSelectedOffset((o) => Math.min(0, o + 1))}
            className="w-7 h-7 rounded-lg hover:bg-white border border-transparent hover:border-[#18122B] flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border-2 border-[#18122B] bg-[#E0FAEE] p-3.5 shadow-[0_2px_0_#18122B]">
          <p className="text-[11px] font-extrabold text-[#0D6B44] inline-flex items-center gap-1">
            <ArrowDownLeft className="w-3.5 h-3.5" />
            {tr('Uang Masuk', 'Income')}
          </p>
          <p className="font-mono text-lg sm:text-xl font-bold text-[#18122B] tabular-nums mt-1">
            +{formatRupiah(monthStats.income)}
          </p>
        </div>

        <div className="rounded-2xl border-2 border-[#18122B] bg-[#FFE6DC] p-3.5 shadow-[0_2px_0_#18122B]">
          <p className="text-[11px] font-extrabold text-[#9A2E14] inline-flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5" />
            {tr('Pengeluaran', 'Expenses')}
          </p>
          <p className="font-mono text-lg sm:text-xl font-bold text-[#18122B] tabular-nums mt-1">
            −{formatRupiah(monthStats.expense)}
          </p>
        </div>

        <div
          className={`rounded-2xl border-2 border-[#18122B] p-3.5 shadow-[0_2px_0_#18122B] ${
            monthStats.net >= 0 ? 'bg-[#FFF4C2]' : 'bg-[#FFE6DC]'
          }`}
        >
          <p className="text-[11px] font-extrabold text-[#18122B] inline-flex items-center gap-1">
            {monthStats.net >= 0 ? (
              <TrendingUp className="w-3.5 h-3.5 text-[#0D6B44]" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-[#9A2E14]" />
            )}
            {tr('Arus Bersih', 'Net Cashflow')}
          </p>
          <p
            className={`font-mono text-lg sm:text-xl font-bold tabular-nums mt-1 ${
              monthStats.net >= 0 ? 'text-[#0D6B44]' : 'text-[#9A2E14]'
            }`}
          >
            {monthStats.net >= 0 ? '+' : '−'}
            {formatRupiah(Math.abs(monthStats.net))}
          </p>
          <p className="text-[10px] font-bold text-[#4F4863] mt-0.5 tabular-nums">
            {monthStats.count} {tr('transaksi', monthStats.count === 1 ? 'tx' : 'txs')}
            {monthStats.transfers > 0 ? ` · ${tr('transfer', 'moved')} ${compactRupiah(monthStats.transfers)}` : ''}
          </p>
        </div>
      </div>

      {/* Main 2-column Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 6-Month Bar Chart */}
        <div className="lg:col-span-7 rounded-2xl border-2 border-[#18122B] bg-[#FFFBF0] p-4 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-extrabold text-[#18122B]">
              {tr('Tren 6 Bulan', '6-Month Trend')}
            </h3>
            <div className="flex items-center gap-3 text-[11px] font-bold text-[#4F4863]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#4ADE9D] border border-[#18122B]" />
                {tr('Masuk', 'In')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#FF8C66] border border-[#18122B]" />
                {tr('Keluar', 'Out')}
              </span>
            </div>
          </div>

          {maxBarValue === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs font-bold text-[#4F4863] text-center px-4">
              {tr(
                'Belum ada data masuk/keluar pada 6 bulan ini. Mulai catat transaksi untuk melihat grafik.',
                'No income/expense data in this 6-month window yet. Log a transaction to see the chart.'
              )}
            </div>
          ) : (
            <>
              <div className="h-44 flex items-end justify-between gap-2 sm:gap-3 pt-4 pb-1 border-b-2 border-[#18122B]">
                {sixMonths.map((b) => {
                  const inPct = Math.max(b.income > 0 ? 6 : 0, Math.round((b.income / maxBarValue) * 100));
                  const outPct = Math.max(b.expense > 0 ? 6 : 0, Math.round((b.expense / maxBarValue) * 100));
                  const isSelected = b.key === selectedMonthKey;
                  const isHovered = b.key === hoveredKey;
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setSelectedOffset(b.offset)}
                      onMouseEnter={() => setHoveredKey(b.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      onFocus={() => setHoveredKey(b.key)}
                      onBlur={() => setHoveredKey(null)}
                      className={`flex-1 h-full flex flex-col justify-end items-center rounded-t-xl px-1 pt-1 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#ECE6FF]/80'
                          : isHovered
                            ? 'bg-white/80'
                            : 'bg-transparent'
                      }`}
                      title={`${b.label}: +${formatRupiah(b.income)} / −${formatRupiah(b.expense)}`}
                    >
                      <div className="w-full h-full flex items-end justify-center gap-1 sm:gap-1.5">
                        <div
                          className="w-1/2 max-w-[26px] rounded-t-md bg-[#4ADE9D] border-2 border-b-0 border-[#18122B] transition-all duration-300"
                          style={{
                            height: `${inPct}%`,
                            borderWidth: b.income > 0 ? '2px' : '0px',
                          }}
                        />
                        <div
                          className="w-1/2 max-w-[26px] rounded-t-md bg-[#FF8C66] border-2 border-b-0 border-[#18122B] transition-all duration-300"
                          style={{
                            height: `${outPct}%`,
                            borderWidth: b.expense > 0 ? '2px' : '0px',
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 sm:gap-3 pt-2">
                {sixMonths.map((b) => {
                  const isSelected = b.key === selectedMonthKey;
                  return (
                    <span
                      key={b.key}
                      className={`flex-1 text-center text-[11px] font-extrabold capitalize ${
                        isSelected ? 'text-[#18122B] underline decoration-2 underline-offset-2' : 'text-[#4F4863]'
                      }`}
                    >
                      {b.label}
                    </span>
                  );
                })}
              </div>

              {focusedBucket && (
                <div className="mt-3 pt-2.5 border-t border-[#E6DFD0] flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="text-[#18122B] capitalize">
                    {tr('Ringkasan', 'Summary')} {focusedBucket.label}:
                  </span>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-[#0D6B44]">+{formatRupiah(focusedBucket.income)}</span>
                    <span className="text-[#9A2E14]">−{formatRupiah(focusedBucket.expense)}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Category Breakdown */}
        <div className="lg:col-span-5 rounded-2xl border-2 border-[#18122B] bg-white p-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-extrabold text-[#18122B]">
              {tr('Pengeluaran per Kategori', 'Spending by Category')}
            </h3>
            {activeCategoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => onSelectCategoryFilter('all')}
                className="text-[11px] font-extrabold text-[#6D4AFF] hover:underline cursor-pointer"
              >
                {tr('Reset filter', 'Reset filter')}
              </button>
            )}
          </div>

          {monthStats.breakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs font-bold text-[#4F4863] text-center py-8 px-3">
              {tr(
                'Belum ada pengeluaran di bulan ini.',
                'No expenses recorded for this month.'
              )}
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {monthStats.breakdown.map((item) => {
                const isSelected = activeCategoryFilter === item.catId;
                const barColor = CATEGORY_BAR_COLORS[item.catId] || 'bg-[#C6B8FF]';
                return (
                  <button
                    key={item.catId}
                    type="button"
                    onClick={() => onSelectCategoryFilter(isSelected ? 'all' : item.catId)}
                    className={`w-full text-left rounded-xl p-2 -mx-1 transition-colors cursor-pointer border-2 ${
                      isSelected
                        ? 'bg-[#ECE6FF] border-[#18122B]'
                        : 'border-transparent hover:bg-[#FFFBF0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-extrabold text-[#18122B] truncate">{item.label}</span>
                      <span className="font-mono font-bold text-[#18122B] tabular-nums shrink-0">
                        {formatRupiah(item.amount)}{' '}
                        <span className="text-[10px] text-[#4F4863]">({item.pct}%)</span>
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-[#F2ECE0] border-2 border-[#18122B] overflow-hidden">
                      <div
                        className={`h-full ${barColor} transition-all duration-300`}
                        style={{ width: `${Math.max(4, item.pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
              <p className="text-[10px] font-semibold text-[#4F4863] pt-1">
                {tr(
                  'Klik kategori untuk memfilter riwayat transaksi di bawah.',
                  'Click a category to filter transaction history below.'
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
