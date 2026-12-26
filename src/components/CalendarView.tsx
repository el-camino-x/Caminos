import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Pencil,
  X,
  Clock,
} from 'lucide-react';
import type { AccentColor, CalendarEvent } from '../types';
import { ACCENT_COLORS, LIMITS, getAccentMeta } from '../types';
import { formatShortDate, toDateKey } from '../lib/helpers';
import { usePreferences } from '../lib/preferences';

interface CalendarViewProps {
  events: CalendarEvent[];
  onCreateEvent: (payload: {
    title: string;
    date: string;
    time: string;
    color: AccentColor;
    note: string;
  }) => Promise<void>;
  onUpdateEvent: (
    id: string,
    payload: {
      title: string;
      date: string;
      time: string;
      color: AccentColor;
      note: string;
    }
  ) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
}

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function CalendarView({
  events,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
}: CalendarViewProps) {
  const { language, tr } = usePreferences();
  const weekdays = language === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : WEEKDAYS;
  const todayKey = toDateKey(new Date());
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayKey);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayKey);
  const [time, setTime] = useState('');
  const [color, setColor] = useState<AccentColor>('sky');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    }
    map.forEach((list) =>
      list.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'))
    );
    return map;
  }, [events]);

  const monthCells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: { key: string; day: number; inMonth: boolean }[] = [];
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthDays - i);
      cells.push({ key: toDateKey(d), day: d.getDate(), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      cells.push({ key: toDateKey(dt), day: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (startOffset + daysInMonth) + 1;
      const dt = new Date(year, month + 1, nextDay);
      cells.push({ key: toDateKey(dt), day: dt.getDate(), inMonth: false });
    }
    return cells;
  }, [cursor]);

  const selectedEvents = eventsByDate.get(selectedDate) || [];
  const upcomingEvents = useMemo(
    () =>
      events
        .filter((e) => e.date >= todayKey)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
        .slice(0, 6),
    [events, todayKey]
  );

  function openNewEvent(dateOverride?: string) {
    setEditing(null);
    setTitle('');
    setDate(dateOverride || selectedDate);
    setTime('');
    setColor('sky');
    setNote('');
    setShowModal(true);
  }

  function openEditEvent(ev: CalendarEvent) {
    setEditing(ev);
    setTitle(ev.title || '');
    setDate(ev.date || todayKey);
    setTime(ev.time || '');
    setColor(ev.color || 'sky');
    setNote(ev.note || '');
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim().slice(0, LIMITS.EVENT_TITLE);
    if (!cleanTitle || !date) return;
    setSaving(true);
    try {
      const payload = {
        title: cleanTitle,
        date,
        time,
        color,
        note: note.trim().slice(0, LIMITS.EVENT_NOTE),
      };
      if (editing) {
        await onUpdateEvent(editing.id, payload);
      } else {
        await onCreateEvent(payload);
      }
      setSelectedDate(date);
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  }

  const monthLabel = cursor.toLocaleDateString(language === 'en' ? 'en-US' : 'id-ID', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#DFF2FF] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] shrink-0">
            <CalendarDays className="w-6 h-6 text-[#18122B]" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">{tr('Kalender', 'Calendar')}</h1>
            <p className="text-sm text-[#4F4863]">
              {tr(`${events.length} jadwal pribadi tersimpan`, `${events.length} personal events saved`)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
              setSelectedDate(todayKey);
            }}
            className="pop-btn px-3.5 py-2.5 rounded-xl bg-white text-sm font-bold cursor-pointer"
          >
            {tr('Hari Ini', 'Today')}
          </button>
          <button
            type="button"
            onClick={() => openNewEvent()}
            className="pop-btn px-4 py-2.5 rounded-xl bg-[#6D4AFF] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {tr('Tambah Jadwal', 'Add Event')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly grid */}
        <section className="lg:col-span-8 pop-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-xl font-extrabold capitalize">{monthLabel}</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
                className="pop-btn w-9 h-9 rounded-xl bg-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
                className="pop-btn w-9 h-9 rounded-xl bg-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {weekdays.map((wd) => (
              <div key={wd} className="text-center text-xs font-bold text-[#4F4863] py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell) => {
              const dayEvents = eventsByDate.get(cell.key) || [];
              const isToday = cell.key === todayKey;
              const isSelected = cell.key === selectedDate;
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedDate(cell.key)}
                  className={`min-h-[64px] sm:min-h-[78px] p-1.5 sm:p-2 rounded-xl border-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#18122B] bg-[#ECE6FF] shadow-[0_2px_0_#18122B]'
                      : isToday
                        ? 'border-[#6D4AFF] bg-[#FFF9DC]'
                        : cell.inMonth
                          ? 'border-[#ECE6DA] bg-white hover:border-[#18122B]'
                          : 'border-transparent bg-[#FAF5E8]/60 text-[#9B92A8]'
                  }`}
                >
                  <span
                    className={`text-xs font-bold tabular-nums w-6 h-6 rounded-lg flex items-center justify-center ${
                      isToday ? 'bg-[#6D4AFF] text-white' : ''
                    }`}
                  >
                    {cell.day}
                  </span>
                  {dayEvents.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <span
                          key={ev.id}
                          className={`w-2.5 h-2.5 rounded-full border border-[#18122B] ${getAccentMeta(ev.color).swatch}`}
                          title={ev.title}
                        />
                      ))}
                      {dayEvents.length > 3 && (
                        <span className="text-[10px] font-bold text-[#4F4863] leading-none">
                          +{dayEvents.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected day & upcoming */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="pop-card p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xs font-bold text-[#4F4863]">{tr('Tanggal dipilih', 'Selected date')}</p>
                <h3 className="font-display text-lg font-extrabold">{formatShortDate(selectedDate, language)}</h3>
              </div>
              <button
                type="button"
                onClick={() => openNewEvent(selectedDate)}
                className="pop-btn w-9 h-9 rounded-xl bg-[#FFE05E] flex items-center justify-center cursor-pointer"
                aria-label={tr('Tambah jadwal tanggal ini', 'Add event on this date')}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {selectedEvents.length === 0 ? (
              <p className="text-sm text-[#4F4863] py-4">
                {tr('Tidak ada jadwal di tanggal ini.', 'No events on this date.')}
              </p>
            ) : (
              <div className="space-y-2.5">
                {selectedEvents.map((ev) => {
                  const meta = getAccentMeta(ev.color);
                  return (
                    <div
                      key={ev.id}
                      className={`p-3 rounded-xl border-2 border-[#18122B] ${meta.bg}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#18122B]">{ev.title}</p>
                          {ev.time && (
                            <p className="text-xs text-[#4F4863] inline-flex items-center gap-1 mt-0.5 font-mono tabular-nums">
                              <Clock className="w-3 h-3" />
                              {ev.time}
                            </p>
                          )}
                          {ev.note && <p className="text-xs text-[#18122B]/80 mt-1">{ev.note}</p>}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditEvent(ev)}
                            className="w-7 h-7 rounded-lg bg-white/80 border border-[#18122B] flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEvent(ev.id)}
                            className="w-7 h-7 rounded-lg bg-white/80 border border-[#18122B] text-[#9A2E14] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pop-card p-5">
            <h3 className="font-display text-base font-extrabold mb-3">{tr('Agenda Terdekat', 'Upcoming Events')}</h3>
            {upcomingEvents.length === 0 ? (
              <p className="text-xs text-[#4F4863]">{tr('Belum ada jadwal mendatang.', 'No upcoming events yet.')}</p>
            ) : (
              <div className="space-y-2.5">
                {upcomingEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      const [y, m] = ev.date.split('-').map(Number);
                      setCursor(new Date(y, m - 1, 1));
                      setSelectedDate(ev.date);
                    }}
                    className="w-full text-left flex items-center gap-3 p-2.5 rounded-xl border border-[#ECE6DA] hover:border-[#18122B] cursor-pointer"
                  >
                    <span className={`w-3 h-3 rounded-full border border-[#18122B] shrink-0 ${getAccentMeta(ev.color).swatch}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{ev.title}</p>
                      <p className="text-[11px] text-[#4F4863] tabular-nums">
                        {formatShortDate(ev.date, language)}{ev.time ? ` · ${ev.time}` : ''}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#18122B]/50 flex items-center justify-center p-4">
          <div className="pop-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold">
                {editing ? tr('Edit Jadwal', 'Edit Event') : tr('Jadwal Baru', 'New Event')}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-lg border-2 border-[#18122B] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Judul Agenda', 'Event Title')}</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.EVENT_TITLE}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={tr('Contoh: Rapat / Nongkrong / Bayar tagihan', 'Example: Meeting / Hangout / Pay bills')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1.5">{tr('Tanggal', 'Date')}</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-[#18122B] text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1.5">{tr('Jam (opsional)', 'Time (optional)')}</label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-[#18122B] text-sm bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-2">{tr('Warna', 'Color')}</label>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setColor(c.id)}
                      className={`px-3 py-1.5 rounded-xl border-2 border-[#18122B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        color === c.id ? 'bg-[#18122B] text-white' : c.bg
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full border border-[#18122B] ${c.swatch}`} />
                      {language === 'en' ? c.labelEn : c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Catatan (opsional)', 'Note (optional)')}</label>
                <textarea
                  rows={2}
                  maxLength={LIMITS.EVENT_NOTE}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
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
    </div>
  );
}
