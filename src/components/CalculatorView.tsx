import { useCallback, useEffect, useState } from 'react';
import { Calculator, Delete, History, Trash2 } from 'lucide-react';
import type { CalcHistoryItem } from '../types';
import { evaluateMathExpression, formatCalcResult, formatTimestamp } from '../lib/helpers';
import { usePreferences } from '../lib/preferences';

interface CalculatorViewProps {
  history: CalcHistoryItem[];
  onSaveHistory: (expression: string, result: string) => Promise<void>;
  onDeleteHistory: (id: string) => Promise<void>;
}

const KEYS: { label: string; value: string; style?: string; span?: number }[] = [
  { label: 'C', value: 'C', style: 'bg-[#FFE6DC] text-[#9A2E14]' },
  { label: '(', value: '(', style: 'bg-[#ECE6FF]' },
  { label: ')', value: ')', style: 'bg-[#ECE6FF]' },
  { label: '÷', value: '÷', style: 'bg-[#FFE05E]' },

  { label: '7', value: '7' },
  { label: '8', value: '8' },
  { label: '9', value: '9' },
  { label: '×', value: '×', style: 'bg-[#FFE05E]' },

  { label: '4', value: '4' },
  { label: '5', value: '5' },
  { label: '6', value: '6' },
  { label: '−', value: '−', style: 'bg-[#FFE05E]' },

  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3', value: '3' },
  { label: '+', value: '+', style: 'bg-[#FFE05E]' },

  { label: '0', value: '0' },
  { label: '.', value: '.' },
  { label: '%', value: '%', style: 'bg-[#ECE6FF]' },
  { label: '=', value: '=', style: 'bg-[#6D4AFF] text-white' },
];

export function CalculatorView({
  history,
  onSaveHistory,
  onDeleteHistory,
}: CalculatorViewProps) {
  const { language, tr } = usePreferences();
  const [expression, setExpression] = useState('');
  const [display, setDisplay] = useState('0');
  const [errorMsg, setErrorMsg] = useState('');

  const handleEquals = useCallback(async () => {
    const cleanExpr = expression.trim();
    if (!cleanExpr) return;
    try {
      const value = evaluateMathExpression(cleanExpr);
      const formatted = formatCalcResult(value);
      setDisplay(formatted);
      setErrorMsg('');
      setExpression(formatted);
      await onSaveHistory(cleanExpr, formatted);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : tr('Ekspresi tidak valid', 'Invalid expression'));
    }
  }, [expression, onSaveHistory, tr]);

  const handleKey = useCallback(
    (val: string) => {
      setErrorMsg('');
      if (val === 'C') {
        setExpression('');
        setDisplay('0');
        return;
      }
      if (val === 'BACK') {
        setExpression((prev) => {
          const next = prev.slice(0, -1);
          setDisplay(next || '0');
          return next;
        });
        return;
      }
      if (val === '=') {
        void handleEquals();
        return;
      }
      setExpression((prev) => {
        if (prev.length >= 100) return prev;
        const next = prev + val;
        setDisplay(next);
        return next;
      });
    },
    [handleEquals]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (/^[0-9.()%]$/.test(e.key)) {
        e.preventDefault();
        handleKey(e.key);
      } else if (e.key === '+') {
        e.preventDefault();
        handleKey('+');
      } else if (e.key === '-') {
        e.preventDefault();
        handleKey('−');
      } else if (e.key === '*') {
        e.preventDefault();
        handleKey('×');
      } else if (e.key === '/') {
        e.preventDefault();
        handleKey('÷');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        void handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKey('BACK');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleKey('C');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKey, handleEquals]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-[#E0FAEE] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] shrink-0">
          <Calculator className="w-6 h-6 text-[#18122B]" />
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">{tr('Kalkulator', 'Calculator')}</h1>
          <p className="text-sm text-[#4F4863]">
            {tr('Bisa pakai keyboard · Riwayat tersimpan otomatis', 'Keyboard supported · History saved automatically')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 pop-card p-6">
          {/* Display */}
          <div className="rounded-2xl bg-[#18122B] text-white p-5 mb-5 border-2 border-[#18122B]">
            <div className="flex items-center justify-between gap-2 mb-2 min-h-[20px]">
              <span className="text-xs text-[#C6B8FF] font-mono truncate">
                {expression || tr('Siap menghitung', 'Ready to calculate')}
              </span>
              <button
                type="button"
                aria-label="Hapus satu karakter"
                onClick={() => handleKey('BACK')}
                className="text-white/80 hover:text-[#FFE05E] cursor-pointer shrink-0"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>
            <p className="font-mono text-3xl sm:text-4xl font-bold text-right tabular-nums break-all">
              {display}
            </p>
            {errorMsg && (
              <p className="text-xs font-bold text-[#FFE05E] text-right mt-2">{errorMsg}</p>
            )}
          </div>

          <div className="grid grid-cols-4 gap-3">
            {KEYS.map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={() => handleKey(k.value)}
                className={`pop-btn h-14 sm:h-16 rounded-2xl font-mono text-xl font-bold cursor-pointer ${
                  k.style || 'bg-white text-[#18122B]'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </section>

        {/* History */}
        <aside className="lg:col-span-6 pop-card p-6">
          <div className="flex items-center gap-2.5 mb-4">
            <History className="w-5 h-5 text-[#6D4AFF]" />
            <h2 className="font-display text-xl font-extrabold">
              {tr('Riwayat Hitungan', 'Calculation History')}
            </h2>
          </div>

          {history.length === 0 ? (
            <p className="text-sm text-[#4F4863] py-8 text-center">
              {tr(
                'Hasil hitunganmu akan muncul dan tersimpan di sini.',
                'Your calculations will appear and be saved here.'
              )}
            </p>
          ) : (
            <div className="divide-y divide-[#ECE6DA] max-h-[420px] overflow-y-auto">
              {history.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setExpression(item.result);
                      setDisplay(item.result);
                      setErrorMsg('');
                    }}
                    className="text-left min-w-0 flex-1 cursor-pointer group"
                  >
                    <p className="text-xs font-mono text-[#4F4863] truncate">
                      {item.expression} =
                    </p>
                    <p className="text-lg font-mono font-bold tabular-nums text-[#18122B] group-hover:text-[#6D4AFF]">
                      {item.result}
                    </p>
                    <p className="text-[11px] text-[#4F4863]">{formatTimestamp(item.createdAt, language)}</p>
                  </button>
                  <button
                    type="button"
                    aria-label="Hapus riwayat"
                    onClick={() => onDeleteHistory(item.id)}
                    className="w-8 h-8 rounded-lg border border-[#ECE6DA] hover:border-[#9A2E14] text-[#9A2E14] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
