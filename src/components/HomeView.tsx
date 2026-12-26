import { useEffect, useState } from 'react';
import {
  Camera,
  Wallet,
  CalendarDays,
  Calculator,
  StickyNote,
  Link2,
  Film,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  LayoutGrid,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import type { AppTab, CalendarEvent } from '../types';
import { formatRupiah, formatShortDate } from '../lib/helpers';
import { usePreferences } from '../lib/preferences';

interface HomeViewProps {
  displayName: string;
  onNavigate: (tab: AppTab) => void;
  counts: {
    photos: number;
    albums: number;
    pockets: number;
    totalSavings: number;
    events: number;
    calcHistory: number;
    notes: number;
    links: number;
    movies: number;
  };
  nextEvent: CalendarEvent | null;
}

export function HomeView({ displayName, onNavigate, counts, nextEvent }: HomeViewProps) {
  const { language, tr } = usePreferences();
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [filter, setFilter] = useState<'all' | AppTab>('all');

  const slides = [
    {
      title: 'CAMINOS',
      pill: tr('Ruang pribadi, rapi & terorganisir', 'Personal space, tidy & organized'),
      desc: tr(
        'Simpan foto & album buatan sendiri, atur kantong tabungan, jadwal harian, kalkulator cepat, catatan pribadi, link penting, dan rating film, series & anime.',
        'Save your personal photos & custom albums, manage savings pockets, daily schedule, quick calculator, private notes, important links, and movie, series & anime ratings.'
      ),
      tags: [
        { label: tr('Foto & Album', 'Photos & Albums'), icon: Camera },
        { label: tr('Kantong Savings', 'Savings Pockets'), icon: Wallet },
        { label: tr('Rating Film', 'Watch Ratings'), icon: Film },
      ],
    },
    {
      title: 'SAVINGS',
      pill: tr('Pisahkan uang sesuai tujuanmu', 'Split money by your goals'),
      desc: tr(
        'Bikin kantong tabungan bebas tanpa batas — tentukan target, setor atau tarik kapan saja, dan pantau progresnya dengan rapi.',
        'Create custom savings pockets freely — set goals, deposit or withdraw anytime, and track every step cleanly.'
      ),
      tags: [
        { label: tr('Target Jelas', 'Clear Goals'), icon: Sparkles },
        { label: tr('Catat Setor', 'Log Deposits'), icon: Wallet },
        { label: tr('Riwayat Rapi', 'Clean History'), icon: CalendarDays },
      ],
    },
    {
      title: 'MOVIES',
      pill: tr('Rating film, series & anime pribadi', 'Personal movie, series & anime ratings'),
      desc: tr(
        'Kelompokkan film, series, dan anime favoritmu, beri nilai 0–10, simpan poster, serta catat progres episode dan ulasan singkat.',
        'Organize your favorite movies, series, and anime, rate them 0–10, save posters, and track episode progress with short reviews.'
      ),
      tags: [
        { label: tr('Film · Series · Anime', 'Movie · Series · Anime'), icon: LayoutGrid },
        { label: tr('Skor 0–10', 'Score 0–10'), icon: Film },
        { label: tr('Progres Episode', 'Episode Progress'), icon: StickyNote },
      ],
    },
  ];

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const currentSlide = slides[slideIdx];
  const firstName = displayName.split(' ')[0] || tr('Kamu', 'You');

  const modules: {
    id: AppTab;
    label: string;
    desc: string;
    countLabel: string;
    count: number;
    icon: typeof Camera;
    tint: string;
  }[] = [
    {
      id: 'photos',
      label: tr('Foto & Album', 'Photos & Albums'),
      desc: tr(
        'Upload foto pribadi dan susun ke dalam album pilihanmu sendiri.',
        'Upload personal photos and organize them into your own albums.'
      ),
      countLabel: tr(
        `${counts.photos} foto · ${counts.albums} album`,
        `${counts.photos} photos · ${counts.albums} albums`
      ),
      count: counts.photos,
      icon: Camera,
      tint: 'bg-[#ECE6FF]',
    },
    {
      id: 'savings',
      label: 'Savings',
      desc: tr(
        'Buat kantong tabungan terpisah, catat setor/tarik, dan lihat target.',
        'Create custom savings pockets, log deposits/withdrawals, and track goals.'
      ),
      countLabel: tr(
        `${counts.pockets} kantong · ${formatRupiah(counts.totalSavings)}`,
        `${counts.pockets} pockets · ${formatRupiah(counts.totalSavings)}`
      ),
      count: counts.pockets,
      icon: Wallet,
      tint: 'bg-[#FFF4C2]',
    },
    {
      id: 'calendar',
      label: tr('Kalender', 'Calendar'),
      desc: tr(
        'Jadwal bulanan pribadi supaya agenda penting nggak kelewat.',
        'Personal monthly schedule so important plans never slip by.'
      ),
      countLabel: tr(
        `${counts.events} jadwal tersimpan`,
        `${counts.events} saved events`
      ),
      count: counts.events,
      icon: CalendarDays,
      tint: 'bg-[#DFF2FF]',
    },
    {
      id: 'calculator',
      label: tr('Kalkulator', 'Calculator'),
      desc: tr(
        'Hitung cepat dengan dukungan keyboard dan riwayat tersimpan.',
        'Calculate quickly with keyboard support and saved history.'
      ),
      countLabel: tr(
        `${counts.calcHistory} riwayat hitungan`,
        `${counts.calcHistory} calculations saved`
      ),
      count: counts.calcHistory,
      icon: Calculator,
      tint: 'bg-[#E0FAEE]',
    },
    {
      id: 'notepad',
      label: 'Notepad',
      desc: tr(
        'Catat ide, daftar belanja, atau tulisan pribadi dalam album rapi.',
        'Jot down ideas, checklists, or private notes organized in albums.'
      ),
      countLabel: tr(`${counts.notes} catatan`, `${counts.notes} notes`),
      count: counts.notes,
      icon: StickyNote,
      tint: 'bg-[#FFE6F1]',
    },
    {
      id: 'links',
      label: 'Links',
      desc: tr(
        'Kumpulkan tautan penting lengkap dengan kategori dan catatan singkat.',
        'Collect important links with categories and short notes.'
      ),
      countLabel: tr(`${counts.links} link tersimpan`, `${counts.links} saved links`),
      count: counts.links,
      icon: Link2,
      tint: 'bg-[#ECE6FF]',
    },
    {
      id: 'movies',
      label: 'Movies',
      desc: tr(
        'Rating film, series & anime 0–10 lengkap dengan poster, progres episode, dan review.',
        'Rate movies, series & anime 0–10 with posters, episode progress, and reviews.'
      ),
      countLabel: tr(`${counts.movies} tontonan`, `${counts.movies} titles`),
      count: counts.movies,
      icon: Film,
      tint: 'bg-[#FFE6DC]',
    },
  ];

  const visibleModules =
    filter === 'all' ? modules : modules.filter((m) => m.id === filter);

  return (
    <div className="space-y-10">
      {/* Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left grid hero card */}
        <div className="lg:col-span-8 relative pb-5">
          <section className="pop-card hero-purple-grid relative overflow-hidden p-7 sm:p-10 h-full min-h-[370px] flex flex-col justify-between">
            <svg
              aria-hidden="true"
              className="absolute top-5 right-8 w-36 h-16 opacity-90 pointer-events-none hidden sm:block"
              viewBox="0 0 144 64"
              fill="none"
            >
              <rect x="24" y="24" width="96" height="24" fill="#D4F0FF" />
              <rect x="40" y="12" width="64" height="16" fill="#FFFFFF" />
              <rect x="56" y="4" width="32" height="12" fill="#FFFFFF" />
              <rect x="12" y="34" width="120" height="16" fill="#BDE6FF" />
              <rect x="24" y="44" width="96" height="8" fill="#9BD7FA" />
            </svg>
            <svg
              aria-hidden="true"
              className="absolute bottom-14 right-6 w-24 h-12 opacity-75 pointer-events-none hidden sm:block"
              viewBox="0 0 96 48"
              fill="none"
            >
              <rect x="16" y="16" width="64" height="16" fill="#D4F0FF" />
              <rect x="28" y="6" width="40" height="12" fill="#FFFFFF" />
              <rect x="8" y="26" width="80" height="12" fill="#A9DCFA" />
            </svg>

            <div className="relative z-10 max-w-2xl">
              <p className="text-xs font-bold text-[#FFE05E] tracking-wide mb-2">
                {tr('Halo', 'Hello')}, {firstName}
              </p>
              <h1 className="font-pixel-outline text-white text-4xl sm:text-6xl font-bold tracking-wider leading-[1.08] mb-4 select-none">
                {currentSlide.title}
              </h1>
              <div className="inline-block px-4 py-1.5 rounded-lg bg-[#8E6BFF] border-2 border-[#18122B] text-white font-display font-bold text-xs sm:text-sm shadow-[0_3px_0_#18122B] mb-5">
                {currentSlide.pill}
              </div>
              <div className="bg-white border-2 border-[#18122B] rounded-2xl p-4 sm:p-5 shadow-[0_4px_0_#18122B] max-w-xl">
                <p className="text-[#18122B] font-bold text-sm sm:text-base leading-relaxed">
                  {currentSlide.desc}
                </p>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap gap-3 mt-7 pb-3">
              {currentSlide.tags.map(({ label, icon: Icon }) => (
                <div
                  key={label}
                  className="px-3.5 py-2 rounded-xl bg-[#7B59FF] border-2 border-[#18122B] text-white text-xs sm:text-sm font-bold shadow-[0_3px_0_#18122B] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Icon className="w-4 h-4 text-[#FFE05E]" />
                  {label}
                </div>
              ))}
            </div>
          </section>

          {/* Carousel pill control */}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border-2 border-[#18122B] shadow-[0_3px_0_#18122B]">
            <button
              type="button"
              aria-label={tr('Slide sebelumnya', 'Previous slide')}
              onClick={() => setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#F3EEFF] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {slides.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-2 rounded-full border border-[#18122B] transition-all cursor-pointer ${
                  idx === slideIdx ? 'w-5 bg-[#6D4AFF]' : 'w-2 bg-white'
                }`}
              />
            ))}
            <button
              type="button"
              aria-label={tr('Slide berikutnya', 'Next slide')}
              onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#F3EEFF] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label={paused ? tr('Putar slide', 'Play slides') : tr('Jeda slide', 'Pause slides')}
              onClick={() => setPaused((p) => !p)}
              className="w-7 h-7 ml-1 rounded-full bg-[#F5F2FA] border border-[#18122B] flex items-center justify-center hover:bg-[#ECE6FF] cursor-pointer"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Right white summary card */}
        <aside className="lg:col-span-4 pop-card relative overflow-hidden p-6 sm:p-7 flex flex-col justify-between">
          <div
            aria-hidden="true"
            className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#FFF2A6] pointer-events-none"
          />

          <div className="relative z-10">
            <div className="flex items-start gap-3.5 mb-5">
              <div className="w-12 h-12 shrink-0 rounded-2xl bg-[#FFF4C2] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B]">
                <LayoutGrid className="w-6 h-6 text-[#18122B]" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-extrabold leading-tight">
                  {tr('Ringkasan pribadi', 'Personal snapshot')}
                </h2>
                <p className="text-xs sm:text-sm text-[#4F4863] mt-1">
                  {tr(
                    'Akses cepat ke isi Caminos milikmu hari ini.',
                    'Quick access to your Caminos workspace today.'
                  )}
                </p>
              </div>
            </div>

            <div className="space-y-3 mb-6">
              <button
                type="button"
                onClick={() => onNavigate('savings')}
                className="w-full text-left flex items-center gap-3.5 p-3 rounded-2xl border border-[#E6DFD0] bg-[#FFFEFA] hover:border-[#18122B] transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-[#FFF4C2] border border-[#18122B] flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5 text-[#18122B]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#18122B] tabular-nums truncate">
                    {formatRupiah(counts.totalSavings)}
                  </p>
                  <p className="text-xs text-[#4F4863]">
                    {tr(
                      `Tersebar di ${counts.pockets} kantong tabungan`,
                      `Across ${counts.pockets} savings pockets`
                    )}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('photos')}
                className="w-full text-left flex items-center gap-3.5 p-3 rounded-2xl border border-[#E6DFD0] bg-[#FFFEFA] hover:border-[#18122B] transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-[#ECE6FF] border border-[#18122B] flex items-center justify-center shrink-0">
                  <Camera className="w-5 h-5 text-[#18122B]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#18122B] tabular-nums">
                    {tr(`${counts.photos} foto tersimpan`, `${counts.photos} saved photos`)}
                  </p>
                  <p className="text-xs text-[#4F4863]">
                    {tr(
                      `Dalam ${counts.albums} album buatan sendiri`,
                      `In ${counts.albums} custom albums`
                    )}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="w-full text-left flex items-center gap-3.5 p-3 rounded-2xl border border-[#E6DFD0] bg-[#FFFEFA] hover:border-[#18122B] transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-[#E0FAEE] border border-[#18122B] flex items-center justify-center shrink-0">
                  <CalendarDays className="w-5 h-5 text-[#18122B]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#18122B] truncate">
                    {nextEvent
                      ? nextEvent.title
                      : tr('Belum ada jadwal terdekat', 'No upcoming events')}
                  </p>
                  <p className="text-xs text-[#4F4863]">
                    {nextEvent
                      ? `${formatShortDate(nextEvent.date, language)}${nextEvent.time ? ` · ${nextEvent.time}` : ''}`
                      : tr('Tambahkan agenda di kalender', 'Add an event on your calendar')}
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className="relative z-10 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('savings')}
                className="pop-btn py-2.5 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F5] text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Wallet className="w-4 h-4" />
                Savings
              </button>
              <button
                type="button"
                onClick={() => onNavigate('notepad')}
                className="pop-btn py-2.5 px-4 rounded-xl bg-[#FFE05E] hover:bg-[#FFD733] text-[#18122B] font-bold text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <StickyNote className="w-4 h-4" />
                Notepad
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('movies')}
              className="w-full text-center text-xs font-bold text-[#18122B] hover:text-[#6D4AFF] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              {tr(
                'Mau lanjut rating film, series & anime? Buka Movies',
                'Want to rate movies, series & anime? Open Movies'
              )}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      </div>

      {/* Section header + segmented tab bar */}
      <section className="space-y-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#FFE05E] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] shrink-0">
            <LayoutGrid className="w-5 h-5 text-[#18122B]" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-extrabold leading-tight">
              {tr('Pilih ruang pribadi', 'Choose your space')}
            </h2>
            <p className="text-sm text-[#4F4863]">
              {tr(
                'Semua fitur yang kamu butuhkan tersimpan dalam satu tempat.',
                'Everything you need organized in one place.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white border-2 border-[#18122B] shadow-[0_3px_0_#18122B]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                filter === 'all'
                  ? 'bg-[#6D4AFF] text-white border border-[#18122B]'
                  : 'text-[#18122B] hover:bg-[#F4F0FA]'
              }`}
            >
              All
              <span className="tabular-nums opacity-80">{modules.length}</span>
            </button>
            {modules.map((m) => {
              const Icon = m.icon;
              const active = filter === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFilter(m.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#6D4AFF] text-white border border-[#18122B]'
                      : 'text-[#18122B] hover:bg-[#F4F0FA]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {m.label}
                  <span className="tabular-nums opacity-75">{m.count}</span>
                </button>
              );
            })}
          </div>
          <span className="text-xs font-semibold text-[#4F4863] tabular-nums">
            {tr(`${visibleModules.length} ruang`, `${visibleModules.length} spaces`)}
          </span>
        </div>

        {/* Bento module cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {visibleModules.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onNavigate(m.id)}
                className="pop-card p-5 text-left flex flex-col justify-between group hover:-translate-y-1 transition-transform cursor-pointer"
              >
                <div>
                  <div className={`w-12 h-12 rounded-2xl ${m.tint} border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] mb-4`}>
                    <Icon className="w-6 h-6 text-[#18122B]" />
                  </div>
                  <h3 className="font-display text-lg font-extrabold text-[#18122B] mb-1.5">
                    {m.label}
                  </h3>
                  <p className="text-sm text-[#4F4863] leading-relaxed mb-4">
                    {m.desc}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#ECE6DA]">
                  <span className="text-xs font-bold text-[#4F4863] tabular-nums truncate">
                    {m.countLabel}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#18122B] group-hover:translate-x-1 transition-transform shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
