import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Coins,
  Copy,
  Loader2,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';
import { usePreferences } from '../lib/preferences';

type TrendRange = '1d' | '7d' | '1m' | '1y';

interface RatesPayload {
  base: string;
  rates: Record<string, number>;
  updatedAtUtc: string;
  fetchedAtMs: number;
  source: string;
}

interface HistoryPoint {
  date: string;
  rate: number;
  isLive?: boolean;
}

interface HistoryPayload {
  from: string;
  to: string;
  range: TrendRange;
  points: HistoryPoint[];
  current: number;
  start: number;
  high: number;
  low: number;
  change: number;
  changePct: number;
  updatedAtUtc: string;
  source: string;
}

interface CurrencyMeta {
  code: string;
  nameId: string;
  nameEn: string;
  bg: string;
}

const FAVORITE_CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', nameId: 'Dolar AS', nameEn: 'US Dollar', bg: 'bg-[#E0FAEE]' },
  { code: 'MYR', nameId: 'Ringgit Malaysia', nameEn: 'Malaysian Ringgit', bg: 'bg-[#FFF4C2]' },
  { code: 'AMD', nameId: 'Dram Armenia', nameEn: 'Armenian Dram', bg: 'bg-[#FFE6DC]' },
  { code: 'KHR', nameId: 'Riel Kamboja', nameEn: 'Cambodian Riel', bg: 'bg-[#DFF2FF]' },
  { code: 'EUR', nameId: 'Euro', nameEn: 'Euro', bg: 'bg-[#ECE6FF]' },
  { code: 'SGD', nameId: 'Dolar Singapura', nameEn: 'Singapore Dollar', bg: 'bg-[#FFE6F1]' },
  { code: 'JPY', nameId: 'Yen Jepang', nameEn: 'Japanese Yen', bg: 'bg-[#FFF4C2]' },
];

const EXTRA_CURRENCIES: CurrencyMeta[] = [
  { code: 'IDR', nameId: 'Rupiah Indonesia', nameEn: 'Indonesian Rupiah', bg: 'bg-[#FFE6F1]' },
  { code: 'GBP', nameId: 'Pound Inggris', nameEn: 'British Pound', bg: 'bg-[#ECE6FF]' },
  { code: 'AUD', nameId: 'Dolar Australia', nameEn: 'Australian Dollar', bg: 'bg-[#DFF2FF]' },
  { code: 'CNY', nameId: 'Yuan Tiongkok', nameEn: 'Chinese Yuan', bg: 'bg-[#FFE6DC]' },
  { code: 'KRW', nameId: 'Won Korea', nameEn: 'South Korean Won', bg: 'bg-[#E0FAEE]' },
  { code: 'THB', nameId: 'Baht Thailand', nameEn: 'Thai Baht', bg: 'bg-[#FFF4C2]' },
  { code: 'SAR', nameId: 'Riyal Saudi', nameEn: 'Saudi Riyal', bg: 'bg-[#E0FAEE]' },
  { code: 'HKD', nameId: 'Dolar Hong Kong', nameEn: 'Hong Kong Dollar', bg: 'bg-[#FFE6F1]' },
  { code: 'TWD', nameId: 'Dolar Taiwan', nameEn: 'Taiwan Dollar', bg: 'bg-[#DFF2FF]' },
  { code: 'CHF', nameId: 'Franc Swiss', nameEn: 'Swiss Franc', bg: 'bg-[#FFE6DC]' },
  { code: 'CAD', nameId: 'Dolar Kanada', nameEn: 'Canadian Dollar', bg: 'bg-[#ECE6FF]' },
  { code: 'PHP', nameId: 'Peso Filipina', nameEn: 'Philippine Peso', bg: 'bg-[#FFF4C2]' },
  { code: 'VND', nameId: 'Dong Vietnam', nameEn: 'Vietnamese Dong', bg: 'bg-[#E0FAEE]' },
];

const ALL_CURRENCIES: CurrencyMeta[] = [
  EXTRA_CURRENCIES[0], // IDR first in dropdowns
  ...FAVORITE_CURRENCIES,
  ...EXTRA_CURRENCIES.slice(1),
];

function getCurrencyMeta(code: string): CurrencyMeta {
  return (
    ALL_CURRENCIES.find((c) => c.code === code) || {
      code,
      nameId: code,
      nameEn: code,
      bg: 'bg-[#F4F0FA]',
    }
  );
}

function formatRateValue(val: number, lang: 'id' | 'en'): string {
  if (!Number.isFinite(val)) return '—';
  const abs = Math.abs(val);
  const digits = abs < 0.01 ? 6 : abs < 1 ? 4 : abs < 100 ? 2 : 2;
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'id-ID', {
    minimumFractionDigits: abs >= 100 ? 0 : 2,
    maximumFractionDigits: digits,
  }).format(val);
}

function formatAmountOut(val: number, code: string, lang: 'id' | 'en'): string {
  if (!Number.isFinite(val)) return '—';
  const noDecimals = code === 'IDR' || code === 'JPY' || code === 'KRW' || code === 'VND' || code === 'KHR';
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'id-ID', {
    minimumFractionDigits: noDecimals ? 0 : 2,
    maximumFractionDigits: noDecimals ? (Math.abs(val) < 10 ? 2 : 0) : val < 1 ? 4 : 2,
  }).format(val);
}

function formatChartDate(dateStr: string, range: TrendRange, lang: 'id' | 'en'): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (range === '1y') {
    return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    });
  }
  return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

interface RatesViewProps {
  onCopy?: (msg: string) => void;
}

export function RatesView({ onCopy }: RatesViewProps) {
  const { language, tr } = usePreferences();

  const [ratesData, setRatesData] = useState<RatesPayload | null>(null);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ratesError, setRatesError] = useState('');

  const [amountInput, setAmountInput] = useState('100');
  const [fromCode, setFromCode] = useState('USD');
  const [toCode, setToCode] = useState('IDR');

  const [chartRange, setChartRange] = useState<TrendRange>('7d');
  const [historyData, setHistoryData] = useState<HistoryPayload | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const loadRates = useCallback(
    async (force = false) => {
      if (force) setRefreshing(true);
      else setRatesLoading(true);
      setRatesError('');
      try {
        const res = await fetch(force ? '/api/rates?refresh=1' : '/api/rates');
        const data = (await res.json().catch(() => ({}))) as Partial<RatesPayload> & { error?: string };
        if (!res.ok || !data.rates) {
          throw new Error(data.error || tr('Gagal memuat kurs mata uang.', 'Failed to load exchange rates.'));
        }
        setRatesData(data as RatesPayload);
      } catch (err) {
        setRatesError(
          err instanceof Error ? err.message : tr('Koneksi data kurs sedang bermasalah.', 'Unable to reach live rates.')
        );
      } finally {
        setRatesLoading(false);
        setRefreshing(false);
      }
    },
    [tr]
  );

  useEffect(() => {
    void loadRates(false);
  }, [loadRates]);

  useEffect(() => {
    if (!ratesData) return;
    let cancelled = false;
    setHistoryLoading(true);
    setHistoryError('');
    setHoveredIdx(null);

    fetch(
      `/api/rates/history?from=${encodeURIComponent(fromCode)}&to=${encodeURIComponent(toCode)}&range=${chartRange}`
    )
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as Partial<HistoryPayload> & { error?: string };
        if (!res.ok || !Array.isArray(data.points)) {
          throw new Error(data.error || tr('Gagal memuat grafik tren.', 'Failed to load trend chart.'));
        }
        if (!cancelled) setHistoryData(data as HistoryPayload);
      })
      .catch((err) => {
        if (!cancelled) {
          setHistoryError(
            err instanceof Error ? err.message : tr('Riwayat kurs belum tersedia.', 'Trend data unavailable.')
          );
          setHistoryData(null);
        }
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fromCode, toCode, chartRange, ratesData, tr]);

  const numericAmount = useMemo(() => {
    const clean = amountInput.replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const n = Number(clean);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [amountInput]);

  const unitRate = useMemo(() => {
    if (!ratesData) return null;
    const f = ratesData.rates[fromCode];
    const t = ratesData.rates[toCode];
    if (!f || !t) return null;
    return t / f;
  }, [ratesData, fromCode, toCode]);

  const convertedValue = unitRate !== null ? numericAmount * unitRate : null;

  function handleSwap() {
    setFromCode(toCode);
    setToCode(fromCode);
  }

  function handlePickBoardCurrency(code: string) {
    setFromCode(code);
    setToCode('IDR');
  }

  function handleCopyConverted() {
    if (convertedValue === null) return;
    const formatted = `${formatAmountOut(convertedValue, toCode, language)} ${toCode}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(formatted);
    }
    onCopy?.(tr(`Disalin: ${formatted}`, `Copied: ${formatted}`));
  }

  const rangeOptions: { id: TrendRange; label: string }[] = [
    { id: '1d', label: tr('1 Hari', '1D') },
    { id: '7d', label: tr('7 Hari', '7D') },
    { id: '1m', label: tr('1 Bulan', '1M') },
    { id: '1y', label: tr('1 Tahun', '1Y') },
  ];

  // SVG Chart geometry
  const chartModel = useMemo(() => {
    if (!historyData || historyData.points.length === 0) return null;
    const pts = historyData.points;
    const W = 640;
    const H = 220;
    const padL = 16;
    const padR = 16;
    const padT = 22;
    const padB = 28;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const minVal = historyData.low;
    const maxVal = historyData.high;
    const span = maxVal - minVal || Math.max(minVal * 0.005, 0.0001);
    const yMin = minVal - span * 0.12;
    const yMax = maxVal + span * 0.12;
    const ySpan = yMax - yMin || 1;

    const coords = pts.map((p, idx) => {
      const x =
        pts.length === 1
          ? padL + innerW / 2
          : padL + (idx / (pts.length - 1)) * innerW;
      const y = padT + (1 - (p.rate - yMin) / ySpan) * innerH;
      return { x, y, point: p };
    });

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const baseY = padT + innerH;
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
        : '';

    return { W, H, padL, padR, padT, baseY, coords, linePath, areaPath };
  }, [historyData]);

  const activePoint =
    chartModel && hoveredIdx !== null && chartModel.coords[hoveredIdx]
      ? chartModel.coords[hoveredIdx].point
      : historyData?.points[historyData.points.length - 1] || null;

  const isUp = (historyData?.change ?? 0) >= 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#E0FAEE] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] shrink-0">
            <Coins className="w-6 h-6 text-[#18122B]" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              {tr('Kurs Mata Uang', 'Exchange Rates')}
            </h1>
            <p className="text-sm text-[#4F4863]">
              {ratesData
                ? `${ratesData.source} · ${tr('Diperbarui', 'Updated')} ${ratesData.updatedAtUtc}`
                : tr('Kurs live real-time & grafik tren historis', 'Live real exchange rates & historical trends')}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={refreshing || ratesLoading}
          onClick={() => void loadRates(true)}
          className="pop-btn px-4 py-2.5 rounded-xl bg-white hover:bg-[#FFE05E] text-[#18122B] font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          {tr('Perbarui', 'Refresh')}
        </button>
      </div>

      {/* Initial error */}
      {ratesError && !ratesData && (
        <div className="pop-card p-6 bg-[#FFE6DC] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm font-bold text-[#9A2E14]">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{ratesError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadRates(true)}
            className="pop-btn px-4 py-2 rounded-xl bg-white text-[#18122B] text-xs font-extrabold cursor-pointer"
          >
            {tr('Coba Lagi', 'Retry')}
          </button>
        </div>
      )}

      {/* Live Converter Hero Card */}
      <div className="pop-card hero-purple-grid p-5 sm:p-7 text-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#FFE05E] uppercase tracking-wider">
                {tr('Konverter Instan', 'Instant Converter')}
              </span>
              {unitRate !== null && (
                <span className="text-xs font-mono font-bold text-white/95 tabular-nums">
                  1 {fromCode} = {formatRateValue(unitRate, language)} {toCode}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-bold text-white/90 mb-1">
                  {tr('Nominal', 'Amount')}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="100"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] bg-white text-[#18122B] font-mono text-lg font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFE05E]"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-white/90 mb-1">
                  {tr('Dari', 'From')}
                </label>
                <select
                  value={fromCode}
                  onChange={(e) => setFromCode(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-[#18122B] bg-white text-[#18122B] font-extrabold text-sm cursor-pointer"
                >
                  {ALL_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {language === 'en' ? c.nameEn : c.nameId}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={handleSwap}
                  title={tr('Tukar mata uang', 'Swap currencies')}
                  aria-label={tr('Tukar mata uang', 'Swap currencies')}
                  className="pop-btn w-10 h-10 rounded-xl bg-[#FFE05E] text-[#18122B] flex items-center justify-center cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-white/90 mb-1">
                  {tr('Ke', 'To')}
                </label>
                <select
                  value={toCode}
                  onChange={(e) => setToCode(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-[#18122B] bg-white text-[#18122B] font-extrabold text-sm cursor-pointer"
                >
                  {ALL_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {language === 'en' ? c.nameEn : c.nameId}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {['1', '10', '100', '1000', '100000'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountInput(val)}
                  className="px-2.5 py-1 rounded-lg bg-white/95 hover:bg-[#FFE05E] border-2 border-[#18122B] text-[#18122B] text-xs font-mono font-bold tabular-nums cursor-pointer"
                >
                  {Number(val).toLocaleString(language === 'en' ? 'en-US' : 'id-ID')}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white text-[#18122B] border-2 border-[#18122B] rounded-2xl p-5 shadow-[0_4px_0_#18122B]">
            <p className="text-xs font-bold text-[#4F4863] mb-1">
              {formatAmountOut(numericAmount, fromCode, language)} {fromCode} =
            </p>
            {ratesLoading && !ratesData ? (
              <div className="py-3 inline-flex items-center gap-2 text-sm font-bold text-[#4F4863]">
                <Loader2 className="w-4 h-4 animate-spin text-[#6D4AFF]" />
                {tr('Memuat kurs live...', 'Loading live rate...')}
              </div>
            ) : (
              <p className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight break-all">
                {convertedValue !== null ? formatAmountOut(convertedValue, toCode, language) : '—'}{' '}
                <span className="text-base text-[#4F4863]">{toCode}</span>
              </p>
            )}
            <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-[#ECE6DA]">
              <span className="text-[11px] font-mono font-semibold text-[#4F4863] tabular-nums">
                {unitRate && unitRate > 0
                  ? `1 ${toCode} = ${formatRateValue(1 / unitRate, language)} ${fromCode}`
                  : '—'}
              </span>
              <button
                type="button"
                disabled={convertedValue === null}
                onClick={handleCopyConverted}
                className="pop-btn px-3 py-1 rounded-lg bg-[#FFF4C2] hover:bg-[#FFE05E] text-[#18122B] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Copy className="w-3 h-3" />
                {tr('Salin', 'Copy')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Favorite Live Rates Board */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-extrabold">
            {tr('Papan Kurs Live (ke IDR)', 'Live Rates Board (to IDR)')}
          </h2>
          <span className="text-xs font-bold text-[#4F4863]">
            {tr('Klik kartu untuk melihat grafik tren', 'Click a card to view its trend chart')}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {FAVORITE_CURRENCIES.map((cur) => {
            const idrRate =
              ratesData && ratesData.rates[cur.code] && ratesData.rates.IDR
                ? ratesData.rates.IDR / ratesData.rates[cur.code]
                : null;
            const active = fromCode === cur.code && toCode === 'IDR';

            return (
              <button
                key={cur.code}
                type="button"
                onClick={() => handlePickBoardCurrency(cur.code)}
                className={`text-left p-3.5 rounded-2xl border-2 border-[#18122B] transition-all cursor-pointer ${
                  active
                    ? 'bg-[#ECE6FF] shadow-[0_4px_0_#18122B] -translate-y-0.5'
                    : 'bg-white shadow-[0_3px_0_#18122B] hover:bg-[#FFFBF0] hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-2">
                  <span
                    className={`px-2 py-0.5 rounded-lg border border-[#18122B] ${cur.bg} font-mono text-xs font-extrabold text-[#18122B]`}
                  >
                    {cur.code}
                  </span>
                </div>
                <p className="text-[11px] font-bold text-[#4F4863] truncate">
                  {language === 'en' ? cur.nameEn : cur.nameId}
                </p>
                <p className="font-mono text-sm font-extrabold text-[#18122B] tabular-nums mt-1">
                  {idrRate !== null ? `Rp ${formatRateValue(idrRate, language)}` : '—'}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Historical Trend Chart */}
      <div className="pop-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display text-xl font-extrabold">
                {tr('Grafik Tren', 'Trend Chart')} {fromCode} / {toCode}
              </h2>
              {historyData && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border-2 border-[#18122B] text-xs font-mono font-extrabold tabular-nums ${
                    isUp ? 'bg-[#E0FAEE] text-[#0D6B44]' : 'bg-[#FFE6DC] text-[#9A2E14]'
                  }`}
                >
                  {isUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  {isUp ? '+' : ''}
                  {historyData.changePct.toFixed(2)}%
                </span>
              )}
            </div>
            <p className="text-xs text-[#4F4863] mt-0.5">
              {getCurrencyMeta(fromCode)[language === 'en' ? 'nameEn' : 'nameId']} →{' '}
              {getCurrencyMeta(toCode)[language === 'en' ? 'nameEn' : 'nameId']}
              {chartRange === '1d'
                ? ` · ${tr('Perbandingan penutupan kemarin ke kurs live', 'Yesterday close vs latest live rate')}`
                : ''}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 bg-[#FFFBF0] border-2 border-[#18122B] rounded-xl p-1">
            {rangeOptions.map((opt) => {
              const active = chartRange === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setChartRange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#18122B] text-white'
                      : 'text-[#18122B] hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart stats strip */}
        {historyData && activePoint && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border-2 border-[#18122B] bg-[#FFFBF0] px-3 py-2">
              <p className="text-[10px] font-bold text-[#4F4863] uppercase">
                {activePoint.isLive
                  ? tr('Kurs Live', 'Live Rate')
                  : formatChartDate(activePoint.date, chartRange, language)}
              </p>
              <p className="font-mono text-sm font-extrabold text-[#18122B] tabular-nums">
                {formatRateValue(activePoint.rate, language)} {toCode}
              </p>
            </div>
            <div className="rounded-xl border-2 border-[#18122B] bg-[#E0FAEE] px-3 py-2">
              <p className="text-[10px] font-bold text-[#0D6B44] uppercase">{tr('Tertinggi', 'High')}</p>
              <p className="font-mono text-sm font-extrabold text-[#18122B] tabular-nums">
                {formatRateValue(historyData.high, language)}
              </p>
            </div>
            <div className="rounded-xl border-2 border-[#18122B] bg-[#FFE6DC] px-3 py-2">
              <p className="text-[10px] font-bold text-[#9A2E14] uppercase">{tr('Terendah', 'Low')}</p>
              <p className="font-mono text-sm font-extrabold text-[#18122B] tabular-nums">
                {formatRateValue(historyData.low, language)}
              </p>
            </div>
            <div className="rounded-xl border-2 border-[#18122B] bg-[#FFF4C2] px-3 py-2">
              <p className="text-[10px] font-bold text-[#4F4863] uppercase">{tr('Selisih', 'Change')}</p>
              <p
                className={`font-mono text-sm font-extrabold tabular-nums ${
                  isUp ? 'text-[#0D6B44]' : 'text-[#9A2E14]'
                }`}
              >
                {isUp ? '+' : '−'}
                {formatRateValue(Math.abs(historyData.change), language)}
              </p>
            </div>
          </div>
        )}

        {/* SVG Line Chart */}
        <div className="rounded-2xl border-2 border-[#18122B] bg-[#FFFBF0] p-3 sm:p-4">
          {historyLoading ? (
            <div className="h-[220px] flex items-center justify-center gap-2 text-sm font-bold text-[#4F4863]">
              <Loader2 className="w-5 h-5 animate-spin text-[#6D4AFF]" />
              {tr('Memuat data tren...', 'Loading trend data...')}
            </div>
          ) : historyError ? (
            <div className="h-[220px] flex items-center justify-center text-sm font-bold text-[#9A2E14] text-center px-4">
              {historyError}
            </div>
          ) : chartModel ? (
            <div className="w-full">
              <svg
                viewBox={`0 0 ${chartModel.W} ${chartModel.H}`}
                className="w-full h-[220px] overflow-visible"
                role="img"
                aria-label={`${fromCode}/${toCode} ${chartRange}`}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {/* Horizontal guide lines */}
                {[0, 0.33, 0.66, 1].map((t) => {
                  const y = chartModel.padT + t * (chartModel.baseY - chartModel.padT);
                  return (
                    <line
                      key={t}
                      x1={chartModel.padL}
                      x2={chartModel.W - chartModel.padR}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={0.12}
                      strokeDasharray={t === 1 ? undefined : '4 4'}
                      strokeWidth={t === 1 ? 2 : 1}
                    />
                  );
                })}

                {/* Area fill */}
                {chartModel.areaPath && (
                  <path
                    d={chartModel.areaPath}
                    fill={isUp ? '#4ADE9D' : '#FF8C66'}
                    fillOpacity={0.22}
                  />
                )}

                {/* Main stroke */}
                <path
                  d={chartModel.linePath}
                  fill="none"
                  stroke={isUp ? '#0D6B44' : '#9A2E14'}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Data points & hit areas */}
                {chartModel.coords.map((c, idx) => {
                  const active = idx === hoveredIdx || (hoveredIdx === null && idx === chartModel.coords.length - 1);
                  return (
                    <g
                      key={`${c.point.date}_${idx}`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onClick={() => setHoveredIdx(idx)}
                    >
                      <circle cx={c.x} cy={c.y} r={16} fill="transparent" />
                      {active && (
                        <line
                          x1={c.x}
                          x2={c.x}
                          y1={chartModel.padT}
                          y2={chartModel.baseY}
                          stroke="currentColor"
                          strokeOpacity={0.25}
                          strokeDasharray="3 3"
                          strokeWidth={1.5}
                        />
                      )}
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={active ? 6.5 : 3.5}
                        fill={active ? '#FFE05E' : '#FFFFFF'}
                        stroke="#18122B"
                        strokeWidth={2}
                      />
                    </g>
                  );
                })}

                {/* X-axis edge & mid labels */}
                {chartModel.coords.length > 0 && (
                  <>
                    <text
                      x={chartModel.coords[0].x}
                      y={chartModel.H - 6}
                      textAnchor="start"
                      className="fill-[#4F4863] text-[11px] font-bold"
                    >
                      {formatChartDate(chartModel.coords[0].point.date, chartRange, language)}
                    </text>
                    {chartModel.coords.length >= 3 && (
                      <text
                        x={chartModel.coords[Math.floor(chartModel.coords.length / 2)].x}
                        y={chartModel.H - 6}
                        textAnchor="middle"
                        className="fill-[#4F4863] text-[11px] font-bold"
                      >
                        {formatChartDate(
                          chartModel.coords[Math.floor(chartModel.coords.length / 2)].point.date,
                          chartRange,
                          language
                        )}
                      </text>
                    )}
                    {chartModel.coords.length >= 2 && (
                      <text
                        x={chartModel.coords[chartModel.coords.length - 1].x}
                        y={chartModel.H - 6}
                        textAnchor="end"
                        className="fill-[#4F4863] text-[11px] font-bold"
                      >
                        {chartModel.coords[chartModel.coords.length - 1].point.isLive
                          ? tr('Live', 'Live')
                          : formatChartDate(
                              chartModel.coords[chartModel.coords.length - 1].point.date,
                              chartRange,
                              language
                            )}
                      </text>
                    )}
                  </>
                )}
              </svg>
            </div>
          ) : null}
        </div>

        {historyData && (
          <p className="text-[11px] font-semibold text-[#4F4863]">
            {tr('Sumber data real:', 'Live data source:')} {historyData.source} ·{' '}
            {tr('Arahkan kursor atau klik titik grafik untuk melihat nilai tiap tanggal.', 'Hover or tap points to inspect exact daily rates.')}
          </p>
        )}
      </div>
    </div>
  );
}
