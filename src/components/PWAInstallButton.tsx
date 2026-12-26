import { useState } from 'react';
import { Check, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../lib/usePWAInstall';
import { usePreferences } from '../lib/preferences';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { tr } = usePreferences();
  const [showGuide, setShowGuide] = useState(false);

  const guideModal = showGuide && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18122B]/55 backdrop-blur-[2px] p-4"
      onClick={() => setShowGuide(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('Cara Install Caminos', 'How to Install Caminos')}
        onClick={(e) => e.stopPropagation()}
        className="pop-card w-full max-w-sm bg-[#FFFDF5] p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFE05E] border-2 border-[#18122B] flex items-center justify-center shrink-0">
              {isIOS ? (
                <Share className="w-5 h-5 text-[#18122B]" />
              ) : (
                <Smartphone className="w-5 h-5 text-[#18122B]" />
              )}
            </div>
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#18122B] leading-tight">
                {isIOS
                  ? tr('Install di iPhone / iPad', 'Install on iPhone / iPad')
                  : tr('Install Caminos', 'Install Caminos')}
              </h3>
              <p className="text-xs text-[#4F4863]">
                {tr('Tanpa Play Store / App Store', 'No app store needed')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            aria-label={tr('Tutup panduan', 'Close guide')}
            className="w-8 h-8 rounded-lg border-2 border-[#18122B] bg-white hover:bg-[#F4F0FA] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 text-[#18122B]" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-2.5 text-sm text-[#18122B]">
            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-md bg-[#ECE6FF] border border-[#18122B] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                {tr(
                  'Buka tautan Caminos di browser Safari.',
                  'Open the Caminos link in Safari.'
                )}
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-md bg-[#ECE6FF] border border-[#18122B] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                {tr(
                  'Ketuk ikon Share (kotak dengan panah ke atas) di bagian bawah.',
                  'Tap the Share button in the Safari toolbar.'
                )}
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-md bg-[#ECE6FF] border border-[#18122B] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                {tr(
                  'Pilih "Add to Home Screen" / "Tambahkan ke Layar Utama", lalu ketuk Tambah.',
                  'Scroll down, tap "Add to Home Screen", then tap Add.'
                )}
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-2.5 text-sm text-[#18122B]">
            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-md bg-[#ECE6FF] border border-[#18122B] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                {tr(
                  'Buka Caminos langsung di tab browser Chrome atau Edge (bukan pratinjau dalam iframe).',
                  'Open Caminos directly in a Chrome or Edge browser tab (outside the preview frame).'
                )}
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="w-5 h-5 rounded-md bg-[#ECE6FF] border border-[#18122B] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                {tr(
                  'Ketuk tombol "Install" di bilah alamat (desktop) atau menu titik tiga → "Install app" / "Tambahkan ke layar utama" (HP Android).',
                  'Click the Install icon in the address bar (desktop) or menu → "Install app" / "Add to Home screen" (Android).'
                )}
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={() => setShowGuide(false)}
          className="pop-btn w-full py-2.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F5] text-white text-sm font-extrabold cursor-pointer"
        >
          {tr('Mengerti', 'Got it')}
        </button>
      </div>
    </div>
  );

  // Header compact button: hide completely when already running standalone
  if (variant === 'header') {
    if (isInstalled) return null;
    if (!isInstallable && !isIOS) return null;

    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (isInstallable) {
              void install();
            } else {
              setShowGuide(true);
            }
          }}
          title={tr('Install Caminos ke perangkat', 'Install Caminos on your device')}
          aria-label={tr('Install aplikasi', 'Install app')}
          className="pop-btn h-9 px-2.5 rounded-xl bg-[#FFE05E] hover:bg-[#FFD633] text-[#18122B] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">{tr('Install', 'Install')}</span>
        </button>
        {guideModal}
      </>
    );
  }

  // Settings card variant: always clear status & action
  return (
    <section className="pop-card p-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-11 h-11 rounded-xl bg-[#DFF2FF] border-2 border-[#18122B] flex items-center justify-center shrink-0">
          {isInstalled ? (
            <Check className="w-5 h-5 text-[#18122B]" />
          ) : (
            <Smartphone className="w-5 h-5 text-[#18122B]" />
          )}
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold text-[#18122B]">
            {tr('Install sebagai Aplikasi (PWA)', 'Install as App (PWA)')}
          </h2>
          <p className="text-xs sm:text-sm text-[#4F4863]">
            {isInstalled
              ? tr(
                  'Caminos sudah berjalan dalam mode aplikasi layar penuh.',
                  'Caminos is already running as an installed standalone app.'
                )
              : tr(
                  'Pasang ikon Caminos di layar utama HP atau desktop biar buka lebih cepat tanpa bar browser.',
                  'Pin Caminos to your phone or desktop home screen for instant full-screen access.'
                )}
          </p>
        </div>
      </div>

      {isInstalled ? (
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E0FAEE] border-2 border-[#18122B] text-xs font-extrabold text-[#18122B] shrink-0">
          <Check className="w-3.5 h-3.5" />
          {tr('Ter-install', 'Installed')}
        </span>
      ) : isInstallable ? (
        <button
          type="button"
          onClick={() => void install()}
          className="pop-btn px-4 py-2.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F5] text-white text-sm font-extrabold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          {tr('Install Aplikasi', 'Install App')}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="pop-btn px-4 py-2.5 rounded-xl bg-[#FFE05E] hover:bg-[#FFD633] text-[#18122B] text-sm font-extrabold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          {isIOS ? tr('Panduan iPhone', 'iPhone Guide') : tr('Cara Install', 'How to Install')}
        </button>
      )}
      {guideModal}
    </section>
  );
}
