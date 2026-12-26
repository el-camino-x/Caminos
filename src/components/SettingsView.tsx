import { useState } from 'react';
import {
  Settings,
  Globe,
  Palette,
  Check,
  User as UserIcon,
  ArrowUp,
  ArrowDown,
  GripVertical,
  RotateCcw,
  LayoutList,
  Compass,
  Image as ImageIcon,
  Wallet,
  Calendar,
  Calculator,
  NotebookPen,
  Link2,
  Film,
  Coins,
} from 'lucide-react';
import {
  DEFAULT_NAV_ORDER,
  usePreferences,
  type Language,
  type NavTabId,
  type ThemeMode,
} from '../lib/preferences';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  displayName: string;
  email: string;
}

export function SettingsView({ displayName, email }: SettingsViewProps) {
  const { language, setLanguage, theme, setTheme, navOrder, setNavOrder, resetNavOrder, tr } =
    usePreferences();
  const [draggedId, setDraggedId] = useState<NavTabId | null>(null);
  const [dragOverId, setDragOverId] = useState<NavTabId | null>(null);

  const languageOptions: {
    id: Language;
    code: string;
    title: string;
    subtitle: string;
  }[] = [
    {
      id: 'id',
      code: 'ID',
      title: 'Bahasa Indonesia',
      subtitle: tr('Tampilan bahasa default Caminos saat ini', 'Current default Caminos display language'),
    },
    {
      id: 'en',
      code: 'EN',
      title: 'English',
      subtitle: tr('Ubah seluruh menu dan tombol ke bahasa Inggris', 'Switch all menus and labels to English'),
    },
  ];

  const themeOptions: {
    id: ThemeMode;
    title: string;
    subtitle: string;
    canvasBg: string;
    dotColor: string;
    heroBg: string;
    inkColor: string;
    pillBg: string;
    btnBg: string;
    tagBg: string;
  }[] = [
    {
      id: 'classic',
      title: tr('Klasik (Ungu Pop)', 'Classic (Pop Purple)'),
      subtitle: tr('Krem dot-grid, ungu cerah & aksen kuning', 'Cream dot-grid, bold purple & yellow accents'),
      canvasBg: '#FFFBF0',
      dotColor: '#E8D9B5',
      heroBg: '#6B4EFF',
      inkColor: '#18122B',
      pillBg: '#FFE05E',
      btnBg: '#6D4AFF',
      tagBg: '#ECE6FF',
    },
    {
      id: 'pink',
      title: tr('Pink Neo-Brutalism', 'Pink Neo-Brutalism'),
      subtitle: tr('Blush dot-grid, pink pop & border berry tegas', 'Blush dot-grid, pop pink & crisp berry borders'),
      canvasBg: '#FFF0F6',
      dotColor: '#F3B7D2',
      heroBg: '#FF4D94',
      inkColor: '#2B1020',
      pillBg: '#FFE46B',
      btnBg: '#FF3D8B',
      tagBg: '#FFE3EF',
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-[#FFE05E] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] shrink-0">
          <Settings className="w-6 h-6 text-[#18122B]" />
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
            {tr('Pengaturan', 'Settings')}
          </h1>
          <p className="text-sm text-[#4F4863]">
            {tr(
              'Atur bahasa, tema tampilan, dan urutan menu navbar Caminos sesuai seleramu.',
              'Customize your Caminos language, visual theme, and navbar menu order.'
            )}
          </p>
        </div>
      </div>

      {/* Language section */}
      <section className="pop-card p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#DFF2FF] border-2 border-[#18122B] flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5 text-[#18122B]" />
          </div>
          <div>
            <h2 className="font-display text-xl font-extrabold">
              {tr('Bahasa Aplikasi', 'App Language')}
            </h2>
            <p className="text-xs sm:text-sm text-[#4F4863]">
              {tr(
                'Perubahan langsung diterapkan ke semua halaman dan asisten AI.',
                'Changes apply immediately across all pages and the AI assistant.'
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {languageOptions.map((opt) => {
            const active = language === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLanguage(opt.id)}
                aria-pressed={active}
                className={`pop-btn rounded-2xl p-4 text-left flex items-center justify-between gap-3 cursor-pointer ${
                  active
                    ? 'bg-[#FFE05E] text-[#18122B]'
                    : 'bg-white text-[#18122B] hover:bg-[#F4F0FA]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-xl border-2 border-[#18122B] flex items-center justify-center font-mono font-extrabold text-sm shrink-0 ${
                      active ? 'bg-[#18122B] text-white' : 'bg-[#ECE6FF] text-[#18122B]'
                    }`}
                  >
                    {opt.code}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-extrabold text-base leading-tight">
                      {opt.title}
                    </p>
                    <p className="text-xs text-[#4F4863] mt-0.5 leading-snug">
                      {opt.subtitle}
                    </p>
                  </div>
                </div>
                {active && (
                  <div className="w-7 h-7 rounded-full bg-[#18122B] text-white flex items-center justify-center shrink-0">
                    <Check className="w-4 h-4" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Theme section */}
      <section className="pop-card p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFE6F1] border-2 border-[#18122B] flex items-center justify-center shrink-0">
            <Palette className="w-5 h-5 text-[#18122B]" />
          </div>
          <div>
            <h2 className="font-display text-xl font-extrabold">
              {tr('Tema Tampilan', 'Appearance Theme')}
            </h2>
            <p className="text-xs sm:text-sm text-[#4F4863]">
              {tr(
                'Keduanya tetap memakai gaya Neo-Brutalism dengan border tegas dan bayangan tajam.',
                'Both keep the crisp Neo-Brutalism look with bold borders and hard shadows.'
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {themeOptions.map((opt) => {
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                aria-pressed={active}
                className={`rounded-2xl border-2 text-left overflow-hidden transition-transform hover:-translate-y-0.5 cursor-pointer bg-white ${
                  active
                    ? 'border-[#18122B] shadow-[0_5px_0_#18122B] ring-2 ring-[#6D4AFF] ring-offset-2'
                    : 'border-[#18122B] shadow-[0_3px_0_#18122B]'
                }`}
              >
                {/* Miniature neo-brutalist live swatch preview */}
                <div
                  className="p-4 border-b-2"
                  style={{
                    backgroundColor: opt.canvasBg,
                    backgroundImage: `radial-gradient(${opt.dotColor} 1.2px, transparent 1.2px)`,
                    backgroundSize: '14px 14px',
                    borderColor: opt.inkColor,
                  }}
                >
                  <div className="grid grid-cols-12 gap-2.5 items-stretch">
                    <div
                      className="col-span-8 rounded-xl border-2 p-3 flex flex-col justify-between min-h-[92px]"
                      style={{
                        backgroundColor: opt.heroBg,
                        backgroundImage:
                          'linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)',
                        backgroundSize: '16px 16px',
                        borderColor: opt.inkColor,
                        boxShadow: `0 3px 0 ${opt.inkColor}`,
                      }}
                    >
                      <div
                        className="h-3 w-16 rounded-sm border"
                        style={{ backgroundColor: '#FFFFFF', borderColor: opt.inkColor }}
                      />
                      <div className="flex gap-1.5">
                        <div
                          className="h-4 w-10 rounded-md border"
                          style={{ backgroundColor: opt.pillBg, borderColor: opt.inkColor }}
                        />
                        <div
                          className="h-4 w-8 rounded-md border"
                          style={{ backgroundColor: '#FFFFFF', borderColor: opt.inkColor }}
                        />
                      </div>
                    </div>
                    <div
                      className="col-span-4 rounded-xl border-2 bg-white p-2.5 flex flex-col justify-between"
                      style={{
                        borderColor: opt.inkColor,
                        boxShadow: `0 3px 0 ${opt.inkColor}`,
                      }}
                    >
                      <div
                        className="h-4 rounded-md border"
                        style={{ backgroundColor: opt.tagBg, borderColor: opt.inkColor }}
                      />
                      <div
                        className="h-5 rounded-md border"
                        style={{ backgroundColor: opt.btnBg, borderColor: opt.inkColor }}
                      />
                    </div>
                  </div>
                </div>

                {/* Label row */}
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display font-extrabold text-base text-[#18122B]">
                      {opt.title}
                    </p>
                    <p className="text-xs text-[#4F4863] mt-0.5 leading-snug">
                      {opt.subtitle}
                    </p>
                  </div>
                  <div
                    className={`w-7 h-7 rounded-full border-2 border-[#18122B] flex items-center justify-center shrink-0 ${
                      active ? 'bg-[#18122B] text-white' : 'bg-white'
                    }`}
                  >
                    {active && <Check className="w-4 h-4" />}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Navbar order section */}
      {(() => {
        const metaMap: Record<NavTabId, { label: string; bg: string; icon: React.ReactNode }> = {
          home: {
            label: tr('Beranda', 'Home'),
            bg: 'bg-[#ECE6FF]',
            icon: <Compass className="w-4 h-4 text-[#18122B]" />,
          },
          photos: {
            label: tr('Foto', 'Photos'),
            bg: 'bg-[#DFF2FF]',
            icon: <ImageIcon className="w-4 h-4 text-[#18122B]" />,
          },
          savings: {
            label: 'Savings',
            bg: 'bg-[#E0FAEE]',
            icon: <Wallet className="w-4 h-4 text-[#18122B]" />,
          },
          calendar: {
            label: tr('Kalender', 'Calendar'),
            bg: 'bg-[#FFF4C2]',
            icon: <Calendar className="w-4 h-4 text-[#18122B]" />,
          },
          calculator: {
            label: tr('Kalkulator', 'Calculator'),
            bg: 'bg-[#FFE6DC]',
            icon: <Calculator className="w-4 h-4 text-[#18122B]" />,
          },
          notepad: {
            label: 'Notepad',
            bg: 'bg-[#F1ECFF]',
            icon: <NotebookPen className="w-4 h-4 text-[#18122B]" />,
          },
          links: {
            label: 'Links',
            bg: 'bg-[#DFF2FF]',
            icon: <Link2 className="w-4 h-4 text-[#18122B]" />,
          },
          movies: {
            label: 'Movies',
            bg: 'bg-[#FFE6F1]',
            icon: <Film className="w-4 h-4 text-[#18122B]" />,
          },
          rates: {
            label: tr('Kurs', 'Rates'),
            bg: 'bg-[#E0FAEE]',
            icon: <Coins className="w-4 h-4 text-[#18122B]" />,
          },
        };

        const isDefaultOrder = navOrder.every((id, idx) => id === DEFAULT_NAV_ORDER[idx]);

        const moveItem = (index: number, direction: -1 | 1) => {
          const targetIndex = index + direction;
          if (targetIndex < 0 || targetIndex >= navOrder.length) return;
          const next = [...navOrder];
          const [moved] = next.splice(index, 1);
          next.splice(targetIndex, 0, moved);
          setNavOrder(next);
        };

        const handleDropOn = (targetId: NavTabId) => {
          if (!draggedId || draggedId === targetId) {
            setDraggedId(null);
            setDragOverId(null);
            return;
          }
          const fromIdx = navOrder.indexOf(draggedId);
          const toIdx = navOrder.indexOf(targetId);
          if (fromIdx === -1 || toIdx === -1) {
            setDraggedId(null);
            setDragOverId(null);
            return;
          }
          const next = [...navOrder];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(toIdx, 0, moved);
          setNavOrder(next);
          setDraggedId(null);
          setDragOverId(null);
        };

        return (
          <section className="pop-card p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF4C2] border-2 border-[#18122B] flex items-center justify-center shrink-0">
                  <LayoutList className="w-5 h-5 text-[#18122B]" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-extrabold">
                    {tr('Urutan Menu Navbar', 'Navbar Menu Order')}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4F4863]">
                    {tr(
                      'Geser atau pakai tombol panah untuk mengatur posisi menu di navbar.',
                      'Drag items or use the arrows to reorder your navbar menus.'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isDefaultOrder}
                onClick={resetNavOrder}
                className="pop-btn px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFE05E] text-[#18122B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {tr('Reset Default', 'Reset Default')}
              </button>
            </div>

            {/* Live horizontal preview */}
            <div className="rounded-xl border-2 border-[#18122B] bg-[#FFFBF0] p-3 overflow-x-auto">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#4F4863] mb-2">
                {tr('Pratinjau Urutan', 'Order Preview')}
              </p>
              <div className="flex items-center gap-1.5">
                {navOrder.map((id, idx) => (
                  <span
                    key={id}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 border border-[#18122B] ${
                      idx === 0 ? 'bg-[#18122B] text-white' : 'bg-white text-[#18122B]'
                    }`}
                  >
                    {metaMap[id].label}
                  </span>
                ))}
              </div>
            </div>

            {/* Reorderable list */}
            <div className="space-y-2">
              {navOrder.map((id, idx) => {
                const meta = metaMap[id];
                const isDragged = draggedId === id;
                const isDragOver = dragOverId === id && draggedId !== id;
                return (
                  <div
                    key={id}
                    draggable
                    onDragStart={(e) => {
                      setDraggedId(id);
                      e.dataTransfer.effectAllowed = 'move';
                      try {
                        e.dataTransfer.setData('text/plain', id);
                      } catch {
                        // Ignore unsupported drag payloads
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverId !== id) setDragOverId(id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === id) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOn(id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border-2 transition-colors select-none ${
                      isDragged
                        ? 'opacity-55 bg-[#ECE6FF] border-[#18122B]'
                        : isDragOver
                          ? 'bg-[#FFE05E] border-[#18122B]'
                          : 'bg-white border-[#18122B]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        title={tr('Seret untuk memindah', 'Drag to reorder')}
                        className="text-[#4F4863] cursor-grab active:cursor-grabbing shrink-0"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      <span className="w-6 text-center text-xs font-mono font-extrabold text-[#4F4863] tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      <span
                        className={`w-8 h-8 rounded-lg border border-[#18122B] ${meta.bg} flex items-center justify-center shrink-0`}
                      >
                        {meta.icon}
                      </span>
                      <span className="font-bold text-sm text-[#18122B] truncate">
                        {meta.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        aria-label={tr(`Pindahkan ${meta.label} ke atas`, `Move ${meta.label} up`)}
                        title={tr('Naik', 'Move up')}
                        className="w-8 h-8 rounded-lg border-2 border-[#18122B] bg-white hover:bg-[#FFE05E] flex items-center justify-center text-[#18122B] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === navOrder.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        aria-label={tr(`Pindahkan ${meta.label} ke bawah`, `Move ${meta.label} down`)}
                        title={tr('Turun', 'Move down')}
                        className="w-8 h-8 rounded-lg border-2 border-[#18122B] bg-white hover:bg-[#FFE05E] flex items-center justify-center text-[#18122B] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* PWA Install card */}
      <PWAInstallButton variant="card" />

      {/* Account info strip (read-only) */}
      <section className="pop-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#E0FAEE] border-2 border-[#18122B] flex items-center justify-center shrink-0">
            <UserIcon className="w-5 h-5 text-[#18122B]" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm text-[#18122B] truncate">{displayName}</p>
            <p className="text-xs text-[#4F4863] truncate">{email}</p>
          </div>
        </div>
        <p className="text-xs font-semibold text-[#4F4863]">
          {tr(
            'Preferensi tersimpan & sinkron otomatis ke akun Google kamu.',
            'Preferences save & sync automatically to your Google account.'
          )}
        </p>
      </section>
    </div>
  );
}
