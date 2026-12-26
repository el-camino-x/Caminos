import {
  Camera,
  Wallet,
  CalendarDays,
  Calculator,
  StickyNote,
  Link2,
  Film,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import { usePreferences } from '../lib/preferences';

interface AuthGateProps {
  onSignIn: () => void;
  loading: boolean;
  error: string | null;
}

export function AuthGate({ onSignIn, loading, error }: AuthGateProps) {
  const { tr } = usePreferences();

  const features = [
    { icon: Camera, label: tr('Foto & Album', 'Photos & Albums'), bg: 'bg-[#ECE6FF]' },
    { icon: Wallet, label: tr('Savings Kantong', 'Savings Pockets'), bg: 'bg-[#FFF4C2]' },
    { icon: CalendarDays, label: tr('Kalender', 'Calendar'), bg: 'bg-[#DFF2FF]' },
    { icon: Calculator, label: tr('Kalkulator', 'Calculator'), bg: 'bg-[#E0FAEE]' },
    { icon: StickyNote, label: tr('Notepad', 'Notepad'), bg: 'bg-[#FFE6F1]' },
    { icon: Link2, label: tr('Links', 'Links'), bg: 'bg-[#ECE6FF]' },
    { icon: Film, label: tr('Movies, Series & Anime', 'Movies, Series & Anime'), bg: 'bg-[#FFE6DC]' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left grid hero card */}
        <section className="lg:col-span-8 pop-card hero-purple-grid relative overflow-hidden p-7 sm:p-10 flex flex-col justify-between min-h-[420px]">
          <svg
            aria-hidden="true"
            className="absolute top-6 right-8 w-36 h-16 opacity-90 pointer-events-none hidden sm:block"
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
            <h1 className="font-pixel-outline text-white text-4xl sm:text-6xl font-bold tracking-wider leading-[1.08] mb-4 select-none">
              CAMINOS
            </h1>
            <div className="inline-block px-4 py-1.5 rounded-lg bg-[#8E6BFF] border-2 border-[#18122B] text-white font-display font-bold text-xs sm:text-sm tracking-wide shadow-[0_3px_0_#18122B] mb-5">
              {tr('Ruang pribadi, rapi & tersimpan aman', 'Personal space, tidy & securely saved')}
            </div>
            <div className="bg-white border-2 border-[#18122B] rounded-2xl p-4 sm:p-5 shadow-[0_4px_0_#18122B] max-w-xl">
              <p className="text-[#18122B] font-bold text-sm sm:text-base leading-relaxed">
                {tr(
                  'Satu tempat buat simpan foto & album buatanmu sendiri, kantong tabungan, jadwal kalender, kalkulator, catatan harian, link penting, dan rating film, series & anime.',
                  'One place to store your personal photos & custom albums, savings pockets, calendar events, calculator, daily notes, saved links, and movie, series & anime ratings.'
                )}
              </p>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap gap-3 mt-8">
            <div className="px-3.5 py-2 rounded-xl bg-[#7B59FF] border-2 border-[#18122B] text-white text-xs sm:text-sm font-bold shadow-[0_3px_0_#18122B] inline-flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#FFE05E]" />
              {tr('Album Sendiri', 'Custom Albums')}
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-[#7B59FF] border-2 border-[#18122B] text-white text-xs sm:text-sm font-bold shadow-[0_3px_0_#18122B] inline-flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#FFE05E]" />
              {tr('Kantong Savings', 'Savings Pockets')}
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-[#7B59FF] border-2 border-[#18122B] text-white text-xs sm:text-sm font-bold shadow-[0_3px_0_#18122B] inline-flex items-center gap-2">
              <Film className="w-4 h-4 text-[#FFE05E]" />
              {tr('Rating Film', 'Watch Ratings')}
            </div>
          </div>
        </section>

        {/* Right sign-in card */}
        <aside className="lg:col-span-4 pop-card relative overflow-hidden p-6 sm:p-7 flex flex-col justify-between">
          <div
            aria-hidden="true"
            className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#FFF2A6] pointer-events-none"
          />
          <div className="relative z-10">
            <div className="flex items-start gap-3.5 mb-5">
              <div className="w-12 h-12 shrink-0 rounded-2xl bg-[#FFF4C2] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B]">
                <ShieldCheck className="w-6 h-6 text-[#18122B]" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-extrabold leading-tight">
                  {tr('Masuk ke Caminos', 'Sign in to Caminos')}
                </h2>
                <p className="text-xs sm:text-sm text-[#4F4863] mt-1">
                  {tr(
                    'Data pribadimu terkunci hanya untuk akun Google kamu.',
                    'Your personal data stays private to your Google account.'
                  )}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 mb-6">
              {features.map(({ icon: Icon, label, bg }) => (
                <div
                  key={label}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-[#E6DFD0] bg-[#FFFEFA]"
                >
                  <div className={`w-8 h-8 rounded-lg ${bg} border border-[#18122B] flex items-center justify-center shrink-0`}>
                    <Icon className="w-4 h-4 text-[#18122B]" />
                  </div>
                  <span className="text-sm font-bold text-[#18122B]">{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 space-y-3">
            {error && (
              <p className="text-xs font-semibold text-[#B42318] bg-[#FEE4E2] border border-[#FDA29B] rounded-xl px-3 py-2">
                {error}
              </p>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={onSignIn}
              className="pop-btn w-full py-3 px-5 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F5] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              {loading
                ? tr('Menghubungkan...', 'Connecting...')
                : tr('Masuk dengan Google', 'Sign in with Google')}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
