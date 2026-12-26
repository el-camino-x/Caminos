import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Calendar,
  Coins,
  Compass,
  Copy,
  ExternalLink,
  Film,
  Folder,
  Image as ImageIcon,
  Link2,
  NotebookPen,
  Search,
  Settings,
  Star,
  Tv,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatRupiah,
  formatShortDate,
  getHostname,
  normalizeWebUrl,
  toDateKey,
} from '../lib/helpers';
import { usePreferences } from '../lib/preferences';
import type {
  AppTab,
  CalcHistoryItem,
  CalendarEvent,
  MovieItem,
  NoteAlbum,
  NoteItem,
  PhotoAlbum,
  PhotoItem,
  SavedLink,
  SavingsPocket,
  SavingsTransaction,
} from '../types';
import { getAccentMeta } from '../types';

type SearchCategory =
  | 'all'
  | 'notepad'
  | 'links'
  | 'movies'
  | 'calendar'
  | 'savings'
  | 'photos'
  | 'calculator';

interface SearchResultItem {
  id: string;
  category: Exclude<SearchCategory, 'all'> | 'page';
  targetTab: AppTab;
  title: string;
  subtitle: string;
  badge?: string;
  thumbnailUrl?: string;
  accentBg: string;
  iconKey:
    | 'home'
    | 'photo'
    | 'album'
    | 'savings'
    | 'tx'
    | 'calendar'
    | 'calculator'
    | 'note'
    | 'link'
    | 'movie'
    | 'series'
    | 'anime'
    | 'rates'
    | 'settings';
  externalUrl?: string;
  copyText?: string;
  metaRight?: string;
  score: number;
}

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: AppTab) => void;
  onCopyResult: (value: string) => void;
  albums: PhotoAlbum[];
  photos: PhotoItem[];
  pockets: SavingsPocket[];
  transactions: SavingsTransaction[];
  events: CalendarEvent[];
  calcHistory: CalcHistoryItem[];
  noteAlbums: NoteAlbum[];
  notes: NoteItem[];
  links: SavedLink[];
  movies: MovieItem[];
}

function makeSnippet(text: string, query: string, maxLen = 90): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (!query) return clean.length > maxLen ? `${clean.slice(0, maxLen)}…` : clean;
  const idx = clean.toLowerCase().indexOf(query);
  if (idx === -1) return clean.length > maxLen ? `${clean.slice(0, maxLen)}…` : clean;
  const start = Math.max(0, idx - 26);
  const end = Math.min(clean.length, start + maxLen);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end)}${suffix}`;
}

function computeScore(primary: string, secondary: string[], q: string): number {
  const p = primary.toLowerCase();
  if (p === q) return 100;
  if (p.startsWith(q)) return 85;
  if (p.includes(q)) return 70;
  for (const s of secondary) {
    const lower = s.toLowerCase();
    if (lower.startsWith(q)) return 50;
    if (lower.includes(q)) return 35;
  }
  return 0;
}

export function GlobalSearchModal({
  open,
  onClose,
  onNavigate,
  onCopyResult,
  albums,
  photos,
  pockets,
  transactions,
  events,
  calcHistory,
  noteAlbums,
  notes,
  links,
  movies,
}: GlobalSearchModalProps) {
  const { language, tr } = usePreferences();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCategory('all');
    setActiveIndex(0);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const albumMap = useMemo(() => {
    const map = new Map<string, PhotoAlbum>();
    albums.forEach((a) => map.set(a.id, a));
    return map;
  }, [albums]);

  const noteAlbumMap = useMemo(() => {
    const map = new Map<string, NoteAlbum>();
    noteAlbums.forEach((a) => map.set(a.id, a));
    return map;
  }, [noteAlbums]);

  const pocketMap = useMemo(() => {
    const map = new Map<string, SavingsPocket>();
    pockets.forEach((p) => map.set(p.id, p));
    return map;
  }, [pockets]);

  const quickPages = useMemo<
    {
      id: AppTab;
      label: string;
      keywords: string;
      accentBg: string;
      iconKey: SearchResultItem['iconKey'];
    }[]
  >(
    () => [
      { id: 'home', label: tr('Beranda', 'Home'), keywords: 'beranda home dashboard utama', accentBg: 'bg-[#ECE6FF]', iconKey: 'home' },
      { id: 'photos', label: tr('Foto', 'Photos'), keywords: 'foto photo album galeri gallery gambar', accentBg: 'bg-[#DFF2FF]', iconKey: 'photo' },
      { id: 'savings', label: 'Savings', keywords: 'savings tabungan kantong pocket uang duit saldo transaksi', accentBg: 'bg-[#E0FAEE]', iconKey: 'savings' },
      { id: 'calendar', label: tr('Kalender', 'Calendar'), keywords: 'kalender calendar jadwal agenda event tanggal', accentBg: 'bg-[#FFF4C2]', iconKey: 'calendar' },
      { id: 'calculator', label: tr('Kalkulator', 'Calculator'), keywords: 'kalkulator calculator hitung math riwayat', accentBg: 'bg-[#FFE6DC]', iconKey: 'calculator' },
      { id: 'notepad', label: 'Notepad', keywords: 'notepad catatan note tulis album memo', accentBg: 'bg-[#F1ECFF]', iconKey: 'note' },
      { id: 'links', label: 'Links', keywords: 'link links tautan bookmark url web website', accentBg: 'bg-[#DFF2FF]', iconKey: 'link' },
      { id: 'movies', label: 'Movies', keywords: 'movies film series anime tontonan rating poster watchlist', accentBg: 'bg-[#FFE6F1]', iconKey: 'movie' },
      { id: 'rates', label: tr('Kurs', 'Rates'), keywords: 'kurs rates mata uang currency konverter usd myr amd khr eur sgd jpy idr', accentBg: 'bg-[#E0FAEE]', iconKey: 'rates' },
      { id: 'settings', label: tr('Pengaturan', 'Settings'), keywords: 'pengaturan settings bahasa language tema theme pink klasik', accentBg: 'bg-[#FFF4C2]', iconKey: 'settings' },
    ],
    [tr]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const allMatches = useMemo<SearchResultItem[]>(() => {
    const q = normalizedQuery;
    if (!q) return [];

    const results: SearchResultItem[] = [];

    // Pages
    for (const page of quickPages) {
      const score = computeScore(page.label, [page.keywords], q);
      if (score > 0) {
        results.push({
          id: `page_${page.id}`,
          category: 'page',
          targetTab: page.id,
          title: page.label,
          subtitle: tr('Buka halaman', 'Open page'),
          badge: tr('Halaman', 'Page'),
          accentBg: page.accentBg,
          iconKey: page.iconKey,
          score: score + 5,
        });
      }
    }

    // Notes
    for (const n of notes) {
      const albumName = n.albumId ? noteAlbumMap.get(n.albumId)?.name || '' : '';
      const score = computeScore(n.title || tr('Tanpa Judul', 'Untitled'), [n.content || '', albumName], q);
      if (score > 0) {
        const snippet = makeSnippet(n.content || '', q, 72);
        results.push({
          id: `note_${n.id}`,
          category: 'notepad',
          targetTab: 'notepad',
          title: n.title || tr('Tanpa Judul', 'Untitled'),
          subtitle: [albumName, snippet].filter(Boolean).join(' · ') || tr('Catatan pribadi', 'Personal note'),
          badge: n.pinned ? tr('Disematkan', 'Pinned') : 'Notepad',
          accentBg: 'bg-[#F1ECFF]',
          iconKey: 'note',
          score,
        });
      }
    }

    // Note Albums
    for (const a of noteAlbums) {
      const score = computeScore(a.name, [a.description || ''], q);
      if (score > 0) {
        results.push({
          id: `note_alb_${a.id}`,
          category: 'notepad',
          targetTab: 'notepad',
          title: a.name,
          subtitle: a.description || tr('Album catatan', 'Note album'),
          badge: tr('Album Catatan', 'Note Album'),
          accentBg: getAccentMeta(a.color).bg,
          iconKey: 'album',
          score: score - 2,
        });
      }
    }

    // Saved Links
    for (const l of links) {
      const host = getHostname(l.url);
      const score = computeScore(l.title, [l.url, l.category || '', l.note || '', host], q);
      if (score > 0) {
        const safeUrl = normalizeWebUrl(l.url) || undefined;
        results.push({
          id: `link_${l.id}`,
          category: 'links',
          targetTab: 'links',
          title: l.title,
          subtitle: [l.category, host, makeSnippet(l.note || '', q, 46)].filter(Boolean).join(' · '),
          badge: 'Link',
          accentBg: 'bg-[#DFF2FF]',
          iconKey: 'link',
          externalUrl: safeUrl,
          score,
        });
      }
    }

    // Movies, Series & Anime
    for (const m of movies) {
      const mType = m.mediaType || 'movie';
      const typeLabel = mType === 'series' ? 'Series' : mType === 'anime' ? 'Anime' : 'Movie';
      const statusLabel =
        m.status === 'watched'
          ? tr('Sudah Ditonton', 'Watched')
          : m.status === 'rewatch'
            ? tr('Tonton Ulang', 'Rewatch')
            : 'Watchlist';
      const score = computeScore(
        m.title,
        [m.category || '', typeLabel, statusLabel, m.year || '', m.review || '', m.progress || ''],
        q
      );
      if (score > 0) {
        results.push({
          id: `mov_${m.id}`,
          category: 'movies',
          targetTab: 'movies',
          title: m.title,
          subtitle: [typeLabel, m.category, m.year, statusLabel, m.progress].filter(Boolean).join(' · '),
          badge: m.rating > 0 ? `${m.rating}/10` : typeLabel,
          thumbnailUrl: m.posterUrl || undefined,
          accentBg: 'bg-[#FFE6F1]',
          iconKey: mType === 'series' ? 'series' : mType === 'anime' ? 'anime' : 'movie',
          metaRight: m.rating > 0 ? `${m.rating}/10` : undefined,
          score,
        });
      }
    }

    // Calendar Events
    for (const e of events) {
      const score = computeScore(e.title, [e.note || '', e.date, e.time || ''], q);
      if (score > 0) {
        results.push({
          id: `evt_${e.id}`,
          category: 'calendar',
          targetTab: 'calendar',
          title: e.title,
          subtitle: [
            formatShortDate(e.date, language),
            e.time,
            makeSnippet(e.note || '', q, 48),
          ]
            .filter(Boolean)
            .join(' · '),
          badge: tr('Kalender', 'Calendar'),
          accentBg: getAccentMeta(e.color).bg,
          iconKey: 'calendar',
          score,
        });
      }
    }

    // Savings Pockets
    for (const p of pockets) {
      const score = computeScore(p.name, [String(p.balance), String(p.target || '')], q);
      if (score > 0) {
        results.push({
          id: `pkt_${p.id}`,
          category: 'savings',
          targetTab: 'savings',
          title: p.name,
          subtitle:
            p.target > 0
              ? `${formatRupiah(p.balance)} / ${formatRupiah(p.target)}`
              : formatRupiah(p.balance),
          badge: tr('Kantong', 'Pocket'),
          accentBg: getAccentMeta(p.color).bg,
          iconKey: 'savings',
          score,
        });
      }
    }

    // Savings Transactions
    for (const t of transactions) {
      const pName = pocketMap.get(t.pocketId)?.name || tr('Kantong', 'Pocket');
      const targetName = t.targetPocketId ? pocketMap.get(t.targetPocketId)?.name || tr('Kantong', 'Pocket') : '';
      const isTransfer = t.type === 'transfer';
      const displayPockets = isTransfer ? `${pName} → ${targetName}` : pName;
      const cat = t.category || '';
      const score = computeScore(t.note || displayPockets, [pName, targetName, String(t.amount), t.type, cat], q);
      if (score > 0) {
        const sign = isTransfer ? '⇄ ' : t.type === 'deposit' ? '+' : '−';
        results.push({
          id: `tx_${t.id}`,
          category: 'savings',
          targetTab: 'savings',
          title:
            t.note ||
            (isTransfer
              ? tr('Transfer antar kantong', 'Pocket transfer')
              : t.type === 'deposit'
                ? tr('Uang masuk', 'Income')
                : tr('Pengeluaran', 'Expense')),
          subtitle: [displayPockets, cat && cat !== 'transfer' ? cat : '', `${sign}${formatRupiah(t.amount)}`]
            .filter(Boolean)
            .join(' · '),
          badge: isTransfer ? 'Transfer' : tr('Transaksi', 'Transaction'),
          accentBg: isTransfer ? 'bg-[#DFF2FF]' : t.type === 'deposit' ? 'bg-[#E0FAEE]' : 'bg-[#FFE6DC]',
          iconKey: 'tx',
          score: score - 5,
        });
      }
    }

    // Photo Albums
    for (const a of albums) {
      const score = computeScore(a.name, [a.description || ''], q);
      if (score > 0) {
        results.push({
          id: `alb_${a.id}`,
          category: 'photos',
          targetTab: 'photos',
          title: a.name,
          subtitle: a.description || tr('Album foto', 'Photo album'),
          badge: tr('Album Foto', 'Photo Album'),
          accentBg: getAccentMeta(a.color).bg,
          iconKey: 'album',
          score,
        });
      }
    }

    // Photos
    for (const p of photos) {
      const albName = p.albumId ? albumMap.get(p.albumId)?.name || '' : '';
      const score = computeScore(p.title || tr('Foto Tanpa Judul', 'Untitled Photo'), [p.caption || '', albName], q);
      if (score > 0) {
        results.push({
          id: `pho_${p.id}`,
          category: 'photos',
          targetTab: 'photos',
          title: p.title || tr('Foto Tanpa Judul', 'Untitled Photo'),
          subtitle: [albName, makeSnippet(p.caption || '', q, 56)].filter(Boolean).join(' · ') || tr('Foto pribadi', 'Personal photo'),
          badge: tr('Foto', 'Photo'),
          thumbnailUrl: p.imageUrl || undefined,
          accentBg: 'bg-[#DFF2FF]',
          iconKey: 'photo',
          score,
        });
      }
    }

    // Calculator History
    for (const c of calcHistory) {
      const score = computeScore(c.expression, [c.result], q);
      if (score > 0) {
        results.push({
          id: `clc_${c.id}`,
          category: 'calculator',
          targetTab: 'calculator',
          title: `${c.expression} = ${c.result}`,
          subtitle: tr('Riwayat kalkulator', 'Calculator history'),
          badge: tr('Hitung', 'Calc'),
          accentBg: 'bg-[#FFE6DC]',
          iconKey: 'calculator',
          copyText: c.result,
          score: score - 6,
        });
      }
    }

    return results.sort((a, b) => b.score - a.score).slice(0, 48);
  }, [
    albums,
    albumMap,
    calcHistory,
    events,
    language,
    links,
    movies,
    normalizedQuery,
    noteAlbums,
    noteAlbumMap,
    notes,
    photos,
    pocketMap,
    pockets,
    quickPages,
    tr,
    transactions,
  ]);

  const recentItems = useMemo<SearchResultItem[]>(() => {
    const items: SearchResultItem[] = [];
    const today = toDateKey(new Date());
    const upcomingEvent = [...events]
      .filter((e) => e.date >= today)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))[0];
    if (upcomingEvent) {
      items.push({
        id: `recent_evt_${upcomingEvent.id}`,
        category: 'calendar',
        targetTab: 'calendar',
        title: upcomingEvent.title,
        subtitle: [formatShortDate(upcomingEvent.date, language), upcomingEvent.time]
          .filter(Boolean)
          .join(' · '),
        badge: tr('Jadwal Terdekat', 'Next Event'),
        accentBg: getAccentMeta(upcomingEvent.color).bg,
        iconKey: 'calendar',
        score: 0,
      });
    }
    if (notes[0]) {
      const n = notes[0];
      const albumName = n.albumId ? noteAlbumMap.get(n.albumId)?.name || '' : '';
      items.push({
        id: `recent_note_${n.id}`,
        category: 'notepad',
        targetTab: 'notepad',
        title: n.title || tr('Tanpa Judul', 'Untitled'),
        subtitle: albumName || makeSnippet(n.content || '', '', 60) || tr('Catatan terbaru', 'Latest note'),
        badge: 'Notepad',
        accentBg: 'bg-[#F1ECFF]',
        iconKey: 'note',
        score: 0,
      });
    }
    if (movies[0]) {
      const m = movies[0];
      const mType = m.mediaType || 'movie';
      const typeLabel = mType === 'series' ? 'Series' : mType === 'anime' ? 'Anime' : 'Movie';
      items.push({
        id: `recent_mov_${m.id}`,
        category: 'movies',
        targetTab: 'movies',
        title: m.title,
        subtitle: [typeLabel, m.category, m.year].filter(Boolean).join(' · '),
        badge: m.rating > 0 ? `${m.rating}/10` : typeLabel,
        thumbnailUrl: m.posterUrl || undefined,
        accentBg: 'bg-[#FFE6F1]',
        iconKey: mType === 'series' ? 'series' : mType === 'anime' ? 'anime' : 'movie',
        score: 0,
      });
    }
    if (links[0]) {
      const l = links[0];
      items.push({
        id: `recent_link_${l.id}`,
        category: 'links',
        targetTab: 'links',
        title: l.title,
        subtitle: [l.category, getHostname(l.url)].filter(Boolean).join(' · '),
        badge: 'Link',
        accentBg: 'bg-[#DFF2FF]',
        iconKey: 'link',
        externalUrl: normalizeWebUrl(l.url) || undefined,
        score: 0,
      });
    }
    return items;
  }, [events, language, links, movies, noteAlbumMap, notes, tr]);

  const categoryCounts = useMemo(() => {
    const counts: Record<SearchCategory, number> = {
      all: allMatches.length,
      notepad: 0,
      links: 0,
      movies: 0,
      calendar: 0,
      savings: 0,
      photos: 0,
      calculator: 0,
    };
    for (const item of allMatches) {
      if (item.category !== 'page') {
        counts[item.category] += 1;
      }
    }
    return counts;
  }, [allMatches]);

  const visibleItems = useMemo(() => {
    if (!normalizedQuery) return recentItems;
    if (category === 'all') return allMatches;
    return allMatches.filter((item) => item.category === category);
  }, [allMatches, category, normalizedQuery, recentItems]);

  useEffect(() => {
    setActiveIndex(0);
  }, [normalizedQuery, category, open]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  function handleSelectItem(item: SearchResultItem) {
    onNavigate(item.targetTab);
    onClose();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (!visibleItems.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % visibleItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + visibleItems.length) % visibleItems.length);
    } else if (e.key === 'Enter') {
      const target = visibleItems[activeIndex];
      if (target) {
        e.preventDefault();
        handleSelectItem(target);
      }
    }
  }

  const filterChips: { id: SearchCategory; label: string }[] = [
    { id: 'all', label: tr('Semua', 'All') },
    { id: 'notepad', label: tr('Catatan', 'Notes') },
    { id: 'links', label: 'Links' },
    { id: 'movies', label: tr('Tontonan', 'Watchlist') },
    { id: 'calendar', label: tr('Kalender', 'Calendar') },
    { id: 'savings', label: 'Savings' },
    { id: 'photos', label: tr('Foto', 'Photos') },
    { id: 'calculator', label: tr('Kalkulator', 'Calc') },
  ];

  function renderIcon(key: SearchResultItem['iconKey']) {
    const cls = 'w-4 h-4 text-[#18122B]';
    switch (key) {
      case 'home':
        return <Compass className={cls} />;
      case 'photo':
        return <ImageIcon className={cls} />;
      case 'album':
        return <Folder className={cls} />;
      case 'savings':
      case 'tx':
        return <Wallet className={cls} />;
      case 'calendar':
        return <Calendar className={cls} />;
      case 'calculator':
        return <Calculator className={cls} />;
      case 'note':
        return <NotebookPen className={cls} />;
      case 'link':
        return <Link2 className={cls} />;
      case 'series':
      case 'anime':
        return <Tv className={cls} />;
      case 'movie':
        return <Film className={cls} />;
      case 'rates':
        return <Coins className={cls} />;
      case 'settings':
        return <Settings className={cls} />;
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#18122B]/50 backdrop-blur-[2px] px-4 pt-[8vh] sm:pt-[11vh] pb-6"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('Pencarian Cepat Global', 'Global Quick Search')}
        onClick={(e) => e.stopPropagation()}
        className="pop-card w-full max-w-2xl bg-[#FFFDF5] overflow-hidden flex flex-col max-h-[80vh]"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b-2 border-[#18122B] bg-white">
          <div className="w-9 h-9 rounded-xl bg-[#FFE05E] border-2 border-[#18122B] flex items-center justify-center shrink-0">
            <Search className="w-4 h-4 text-[#18122B]" />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr(
              'Cari catatan, link, film/anime, jadwal, foto, atau tabungan...',
              'Search notes, links, movies/anime, events, photos, or savings...'
            )}
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-bold text-[#18122B] placeholder:text-[#4F4863]/65 outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label={tr('Hapus pencarian', 'Clear search')}
              className="w-7 h-7 rounded-lg border border-[#E6DFD0] hover:bg-[#F3EEDC] flex items-center justify-center text-[#4F4863] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="hidden sm:inline-flex items-center px-2 py-1 rounded-lg border-2 border-[#18122B] bg-[#FFFBF0] hover:bg-[#FFE05E] text-[11px] font-extrabold text-[#18122B] cursor-pointer shrink-0"
          >
            ESC
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Tutup pencarian', 'Close search')}
            className="sm:hidden w-8 h-8 rounded-lg border-2 border-[#18122B] bg-[#FFFBF0] flex items-center justify-center text-[#18122B] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Bar (shown when searching) */}
        {normalizedQuery && (
          <div className="px-4 py-2.5 border-b border-[#ECE6DA] bg-[#FFFBF0] flex items-center gap-1.5 overflow-x-auto">
            {filterChips.map((chip) => {
              const count = categoryCounts[chip.id];
              const active = category === chip.id;
              if (chip.id !== 'all' && count === 0 && !active) return null;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setCategory(chip.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 border-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#18122B] border-[#18122B] text-white'
                      : 'bg-white border-[#E6DFD0] text-[#18122B] hover:border-[#18122B]'
                  }`}
                >
                  <span>{chip.label}</span>
                  <span
                    className={`text-[10px] font-mono tabular-nums px-1 rounded ${
                      active ? 'bg-white/20 text-white' : 'bg-[#F4F0FA] text-[#4F4863]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Results Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {!normalizedQuery ? (
            <>
              {/* Quick Jump Grid */}
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#4F4863] px-1 mb-2">
                  {tr('Lompat Cepat', 'Quick Jump')}
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-3 gap-2">
                  {quickPages.map((page) => (
                    <button
                      key={page.id}
                      type="button"
                      onClick={() => {
                        onNavigate(page.id);
                        onClose();
                      }}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-xl border-2 border-[#E6DFD0] hover:border-[#18122B] bg-white hover:bg-[#FFFBF0] text-left transition-colors cursor-pointer"
                    >
                      <span
                        className={`w-7 h-7 rounded-lg border border-[#18122B] ${page.accentBg} flex items-center justify-center shrink-0`}
                      >
                        {renderIcon(page.iconKey)}
                      </span>
                      <span className="text-xs font-extrabold text-[#18122B] truncate">
                        {page.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent Peek */}
              {recentItems.length > 0 && (
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#4F4863] px-1 mb-2">
                    {tr('Terbaru & Terdekat', 'Recent & Upcoming')}
                  </p>
                  <div className="space-y-1.5">
                    {recentItems.map((item, idx) => {
                      const active = idx === activeIndex;
                      return (
                        <div
                          key={item.id}
                          ref={(el) => {
                            itemRefs.current[idx] = el;
                          }}
                          role="button"
                          tabIndex={0}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelectItem(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectItem(item);
                            }
                          }}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border-2 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#ECE6FF] border-[#18122B]'
                              : 'bg-white border-[#ECE6DA] hover:border-[#18122B]'
                          }`}
                        >
                          {item.thumbnailUrl ? (
                            <img
                              src={item.thumbnailUrl}
                              alt=""
                              className="w-9 h-9 rounded-lg object-cover border border-[#18122B] shrink-0"
                            />
                          ) : (
                            <div
                              className={`w-9 h-9 rounded-lg border border-[#18122B] ${item.accentBg} flex items-center justify-center shrink-0`}
                            >
                              {renderIcon(item.iconKey)}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-extrabold text-[#18122B] truncate">
                              {item.title}
                            </p>
                            <p className="text-xs font-medium text-[#4F4863] truncate">
                              {item.subtitle}
                            </p>
                          </div>
                          {item.badge && (
                            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md border border-[#18122B]/20 bg-[#FFFBF0] text-[10px] font-extrabold text-[#18122B] shrink-0">
                              {item.badge}
                            </span>
                          )}
                          <ArrowRight className="w-4 h-4 text-[#4F4863] shrink-0" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : visibleItems.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#FFF4C2] border-2 border-[#18122B] mx-auto mb-3 flex items-center justify-center shadow-[0_3px_0_#18122B]">
                <Search className="w-5 h-5 text-[#18122B]" />
              </div>
              <p className="text-sm font-extrabold text-[#18122B]">
                {tr('Tidak ada hasil yang cocok', 'No matching results found')}
              </p>
              <p className="text-xs font-medium text-[#4F4863] mt-1">
                {tr(
                  `Tidak menemukan "${query.trim()}". Coba kata kunci lain atau ubah filter.`,
                  `Couldn't find "${query.trim()}". Try another keyword or switch filters.`
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                  inputRef.current?.focus();
                }}
                className="pop-btn mt-4 px-3.5 py-1.5 rounded-xl bg-[#FFE05E] text-[#18122B] text-xs font-extrabold cursor-pointer"
              >
                {tr('Reset pencarian', 'Reset search')}
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {visibleItems.map((item, idx) => {
                const active = idx === activeIndex;
                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelectItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectItem(item);
                      }
                    }}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#ECE6FF] border-[#18122B]'
                        : 'bg-white border-[#ECE6DA] hover:border-[#18122B]'
                    }`}
                  >
                    {item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt=""
                        className="w-10 h-10 rounded-lg object-cover border border-[#18122B] shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-10 h-10 rounded-lg border border-[#18122B] ${item.accentBg} flex items-center justify-center shrink-0`}
                      >
                        {renderIcon(item.iconKey)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-sm font-extrabold text-[#18122B] truncate">
                          {item.title}
                        </p>
                      </div>
                      <p className="text-xs font-medium text-[#4F4863] truncate">
                        {item.subtitle}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.metaRight ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#18122B] bg-[#FFE05E] text-[10px] font-extrabold text-[#18122B] tabular-nums">
                          <Star className="w-2.5 h-2.5 fill-[#18122B] text-[#18122B]" />
                          {item.metaRight}
                        </span>
                      ) : (
                        item.badge && (
                          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md border border-[#18122B]/20 bg-[#FFFBF0] text-[10px] font-extrabold text-[#18122B]">
                            {item.badge}
                          </span>
                        )
                      )}

                      {item.externalUrl && (
                        <a
                          href={item.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title={tr('Buka link di tab baru', 'Open link in new tab')}
                          aria-label={tr('Buka link di tab baru', 'Open link in new tab')}
                          className="w-7 h-7 rounded-lg border border-[#18122B] bg-white hover:bg-[#FFE05E] flex items-center justify-center text-[#18122B]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}

                      {item.copyText && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCopyResult(item.copyText!);
                          }}
                          title={tr('Salin hasil', 'Copy result')}
                          aria-label={tr('Salin hasil', 'Copy result')}
                          className="w-7 h-7 rounded-lg border border-[#18122B] bg-white hover:bg-[#FFE05E] flex items-center justify-center text-[#18122B] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <ArrowRight className="w-4 h-4 text-[#4F4863]" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer keyboard hints */}
        <div className="px-4 py-2 border-t border-[#ECE6DA] bg-[#FFFBF0] flex items-center justify-between gap-2 text-[11px] font-bold text-[#4F4863]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded border border-[#18122B]/30 bg-white text-[#18122B] text-[10px]">
                ↑↓
              </kbd>
              {tr('Pilih', 'Move')}
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded border border-[#18122B]/30 bg-white text-[#18122B] text-[10px]">
                Enter
              </kbd>
              {tr('Buka', 'Open')}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded border border-[#18122B]/30 bg-white text-[#18122B] text-[10px]">
                Esc
              </kbd>
              {tr('Tutup', 'Close')}
            </span>
          </div>
          {normalizedQuery && (
            <span className="tabular-nums">
              {visibleItems.length} {tr('hasil', visibleItems.length === 1 ? 'result' : 'results')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
