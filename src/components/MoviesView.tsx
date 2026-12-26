import React, { useMemo, useRef, useState } from 'react';
import {
  Film,
  Tv,
  Sparkles,
  Plus,
  Star,
  Pencil,
  Trash2,
  X,
  Search,
  Upload,
  Link as LinkIcon,
} from 'lucide-react';
import type { MediaType, MovieItem, MovieStatus } from '../types';
import { LIMITS } from '../types';
import { compressImageFile, normalizeWebUrl } from '../lib/helpers';
import { usePreferences } from '../lib/preferences';

interface MoviesViewProps {
  movies: MovieItem[];
  onCreateMovie: (payload: {
    title: string;
    category: string;
    rating: number;
    status: MovieStatus;
    year: string;
    review: string;
    posterUrl: string;
    mediaType: MediaType;
    progress: string;
  }) => Promise<void>;
  onUpdateMovie: (
    id: string,
    payload: {
      title: string;
      category: string;
      rating: number;
      status: MovieStatus;
      year: string;
      review: string;
      posterUrl: string;
      mediaType: MediaType;
      progress: string;
    }
  ) => Promise<void>;
  onDeleteMovie: (id: string) => Promise<void>;
}

const DEFAULT_MOVIE_CATS = ['Action', 'Drama', 'Comedy', 'Sci-Fi', 'Horror', 'Fantasy', 'Thriller', 'Romance', 'Slice of Life'];

const MEDIA_TYPES: { id: MediaType; label: string; labelEn: string; icon: typeof Film; badge: string }[] = [
  { id: 'movie', label: 'Film', labelEn: 'Movie', icon: Film, badge: 'bg-[#FFE6DC]' },
  { id: 'series', label: 'Series', labelEn: 'Series', icon: Tv, badge: 'bg-[#DFF2FF]' },
  { id: 'anime', label: 'Anime', labelEn: 'Anime', icon: Sparkles, badge: 'bg-[#ECE6FF]' },
];

const STATUS_META: { id: MovieStatus; label: string; labelEn: string; shortEn: string; tone: string }[] = [
  { id: 'watched', label: 'Sudah Ditonton', labelEn: 'Watched', shortEn: 'Watched', tone: 'bg-[#E0FAEE] text-[#0D6B44]' },
  { id: 'watchlist', label: 'Watchlist', labelEn: 'Watchlist', shortEn: 'Watchlist', tone: 'bg-[#FFF4C2] text-[#18122B]' },
  { id: 'rewatch', label: 'Rewatch', labelEn: 'Rewatch', shortEn: 'Rewatch', tone: 'bg-[#ECE6FF] text-[#4A2CD6]' },
];

function getMediaMeta(type?: MediaType) {
  return MEDIA_TYPES.find((m) => m.id === (type || 'movie')) || MEDIA_TYPES[0];
}

export function MoviesView({
  movies,
  onCreateMovie,
  onUpdateMovie,
  onDeleteMovie,
}: MoviesViewProps) {
  const { language, tr } = usePreferences();
  const [selectedType, setSelectedType] = useState<'all' | MediaType>('all');
  const [selectedCat, setSelectedCat] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | MovieStatus>('all');
  const [sortBy, setSortBy] = useState<'rating' | 'title'>('rating');
  const [search, setSearch] = useState('');
  const [brokenPosters, setBrokenPosters] = useState<Record<string, boolean>>({});
  const [previewMovie, setPreviewMovie] = useState<MovieItem | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<MovieItem | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Drama');
  const [rating, setRating] = useState(8);
  const [status, setStatus] = useState<MovieStatus>('watched');
  const [mediaType, setMediaType] = useState<MediaType>('movie');
  const [progress, setProgress] = useState('');
  const [year, setYear] = useState('');
  const [review, setReview] = useState('');
  const [posterMode, setPosterMode] = useState<'upload' | 'url'>('upload');
  const [posterDataUrl, setPosterDataUrl] = useState('');
  const [posterUrlInput, setPosterUrlInput] = useState('');
  const [posterError, setPosterError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const scopedByType = useMemo(() => {
    if (selectedType === 'all') return movies;
    return movies.filter((m) => (m.mediaType || 'movie') === selectedType);
  }, [movies, selectedType]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    scopedByType.forEach((m) => {
      if (m.category) set.add(m.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [scopedByType]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...scopedByType]
      .filter((m) => {
        if (selectedCat !== 'all' && m.category !== selectedCat) return false;
        if (selectedStatus !== 'all' && m.status !== selectedStatus) return false;
        if (!q) return true;
        return (
          (m.title || '').toLowerCase().includes(q) ||
          (m.category || '').toLowerCase().includes(q) ||
          (m.review || '').toLowerCase().includes(q) ||
          (m.progress || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
        return (a.title || '').localeCompare(b.title || '');
      });
  }, [scopedByType, selectedCat, selectedStatus, sortBy, search]);

  const avgRating = useMemo(() => {
    const rated = scopedByType.filter((m) => (m.rating || 0) > 0);
    if (rated.length === 0) return '0.0';
    return (rated.reduce((s, m) => s + (m.rating || 0), 0) / rated.length).toFixed(1);
  }, [scopedByType]);

  function openNew() {
    setEditing(null);
    setTitle('');
    setCategory(selectedCat !== 'all' ? selectedCat : 'Drama');
    setRating(8);
    setStatus('watched');
    setMediaType(selectedType === 'all' ? 'movie' : selectedType);
    setProgress('');
    setYear('');
    setReview('');
    setPosterMode('upload');
    setPosterDataUrl('');
    setPosterUrlInput('');
    setPosterError('');
    setShowModal(true);
  }

  function openEdit(movie: MovieItem) {
    setEditing(movie);
    setTitle(movie.title || '');
    setCategory(movie.category || 'Drama');
    setRating(typeof movie.rating === 'number' ? movie.rating : 0);
    setStatus(movie.status || 'watched');
    setMediaType(movie.mediaType || 'movie');
    setProgress(movie.progress || '');
    setYear(movie.year || '');
    setReview(movie.review || '');
    const existingPoster = movie.posterUrl || '';
    if (existingPoster.startsWith('http://') || existingPoster.startsWith('https://')) {
      setPosterMode('url');
      setPosterUrlInput(existingPoster);
      setPosterDataUrl('');
    } else {
      setPosterMode('upload');
      setPosterDataUrl(existingPoster);
      setPosterUrlInput('');
    }
    setPosterError('');
    setShowModal(true);
  }

  async function handlePosterFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPosterError('');
    try {
      const compressed = await compressImageFile(file);
      setPosterDataUrl(compressed);
    } catch (err) {
      setPosterError(err instanceof Error ? err.message : tr('Gagal memproses poster.', 'Failed to process poster.'));
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setPosterError('');
    const cleanTitle = title.trim().slice(0, LIMITS.MOVIE_TITLE);
    const cleanCat = category.trim().slice(0, LIMITS.MOVIE_CATEGORY) || tr('Umum', 'General');
    const cleanYear = year.trim().replace(/\D/g, '').slice(0, 4);
    const validYear = cleanYear.length === 4 ? cleanYear : '';
    const cleanProgress = mediaType === 'movie' ? '' : progress.trim().slice(0, LIMITS.MOVIE_PROGRESS);

    if (!cleanTitle) return;

    let finalPosterUrl = '';
    if (posterMode === 'upload') {
      finalPosterUrl = posterDataUrl;
    } else if (posterUrlInput.trim()) {
      const normalized = normalizeWebUrl(posterUrlInput);
      if (!normalized) {
        setPosterError(tr('Masukkan URL poster https:// yang valid.', 'Enter a valid https:// poster URL.'));
        return;
      }
      finalPosterUrl = normalized;
    }

    setSaving(true);
    try {
      const payload = {
        title: cleanTitle,
        category: cleanCat,
        rating: Math.max(0, Math.min(10, Number(rating) || 0)),
        status,
        year: validYear,
        review: review.trim().slice(0, LIMITS.MOVIE_REVIEW),
        posterUrl: finalPosterUrl,
        mediaType,
        progress: cleanProgress,
      };
      if (editing) {
        await onUpdateMovie(editing.id, payload);
        setBrokenPosters((prev) => ({ ...prev, [editing.id]: false }));
      } else {
        await onCreateMovie(payload);
      }
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  }

  const currentPreviewPoster =
    posterMode === 'upload'
      ? posterDataUrl
      : posterUrlInput.trim()
        ? normalizeWebUrl(posterUrlInput) || ''
        : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FFE6DC] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] shrink-0">
            <Film className="w-6 h-6 text-[#18122B]" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              Movies, Series &amp; Anime
            </h1>
            <p className="text-sm text-[#4F4863] tabular-nums">
              {tr(
                `${scopedByType.length} judul · Rata-rata rating ${avgRating}/10`,
                `${scopedByType.length} titles · Average rating ${avgRating}/10`
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="pop-btn px-4 py-2.5 rounded-xl bg-[#6D4AFF] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {tr('Tambah Judul', 'Add Title')}
        </button>
      </div>

      {/* Media type tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white border-2 border-[#18122B] shadow-[0_3px_0_#18122B]">
          <button
            type="button"
            onClick={() => {
              setSelectedType('all');
              setSelectedCat('all');
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              selectedType === 'all' ? 'bg-[#18122B] text-white' : 'hover:bg-[#F4F0FA]'
            }`}
          >
            {tr('Semua', 'All')} · {movies.length}
          </button>
          {MEDIA_TYPES.map((mt) => {
            const Icon = mt.icon;
            const count = movies.filter((m) => (m.mediaType || 'movie') === mt.id).length;
            const active = selectedType === mt.id;
            return (
              <button
                key={mt.id}
                type="button"
                onClick={() => {
                  setSelectedType(mt.id);
                  setSelectedCat('all');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active ? 'bg-[#6D4AFF] text-white' : 'hover:bg-[#F4F0FA]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {language === 'en' ? mt.labelEn : mt.label} · {count}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value as 'all' | MovieStatus)}
            className="px-3 py-2 rounded-xl border-2 border-[#18122B] text-xs font-bold bg-white"
          >
            <option value="all">{tr('Semua Status', 'All Statuses')}</option>
            {STATUS_META.map((s) => (
              <option key={s.id} value={s.id}>
                {language === 'en' ? s.labelEn : s.label}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'rating' | 'title')}
            className="px-3 py-2 rounded-xl border-2 border-[#18122B] text-xs font-bold bg-white"
          >
            <option value="rating">{tr('Urutkan: Rating Tertinggi', 'Sort: Highest Rated')}</option>
            <option value="title">{tr('Urutkan: Judul A–Z', 'Sort: Title A–Z')}</option>
          </select>
          <div className="relative">
            <Search className="w-4 h-4 text-[#4F4863] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Cari judul...', 'Search titles...')}
              className="pl-9 pr-3 py-2 rounded-xl border-2 border-[#18122B] text-xs bg-white w-44"
            />
          </div>
        </div>
      </div>

      {/* Category Filter */}
      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-3 py-1 rounded-xl text-xs font-bold border-2 border-[#18122B] cursor-pointer ${
              selectedCat === 'all' ? 'bg-[#FFE05E] text-[#18122B]' : 'bg-white hover:bg-[#F4F0FA]'
            }`}
          >
            {tr('Semua Kategori', 'All Categories')}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`px-3 py-1 rounded-xl text-xs font-bold border-2 border-[#18122B] cursor-pointer ${
                selectedCat === cat ? 'bg-[#FFE05E] text-[#18122B]' : 'bg-white hover:bg-[#F4F0FA]'
              }`}
            >
              {cat} · {scopedByType.filter((m) => m.category === cat).length}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="pop-card p-10 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#FFE6DC] border-2 border-[#18122B] flex items-center justify-center">
            <Film className="w-7 h-7 text-[#18122B]" />
          </div>
          <h3 className="font-display text-xl font-extrabold mb-1">
            {tr('Belum ada judul di daftar ini', 'No titles in this list yet')}
          </h3>
          <p className="text-sm text-[#4F4863] mb-5">
            {tr(
              'Tambahkan film, series, atau anime beserta poster, kategori, episode, dan rating pribadimu.',
              'Add movies, series, or anime with posters, genres, episode progress, and your personal rating.'
            )}
          </p>
          <button
            type="button"
            onClick={openNew}
            className="pop-btn px-5 py-2.5 rounded-xl bg-[#6D4AFF] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {tr('Tambah Pertama', 'Add First Title')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((movie) => {
            const st = STATUS_META.find((s) => s.id === movie.status) || STATUS_META[0];
            const mediaMeta = getMediaMeta(movie.mediaType);
            const MediaIcon = mediaMeta.icon;
            const hasPoster = Boolean(movie.posterUrl) && !brokenPosters[movie.id];
            return (
              <div key={movie.id} className="pop-card p-4 flex gap-4">
                {/* Poster thumbnail */}
                <button
                  type="button"
                  disabled={!hasPoster}
                  onClick={() => hasPoster && setPreviewMovie(movie)}
                  className={`w-24 sm:w-28 shrink-0 aspect-[2/3] rounded-xl border-2 border-[#18122B] overflow-hidden bg-[#F4F0FA] flex items-center justify-center relative ${
                    hasPoster ? 'cursor-pointer group' : 'cursor-default'
                  }`}
                >
                  {hasPoster ? (
                    <img
                      src={movie.posterUrl}
                      alt={`Poster ${movie.title}`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenPosters((prev) => ({ ...prev, [movie.id]: true }))
                      }
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-[#4F4863]/70 p-2 text-center">
                      <MediaIcon className="w-6 h-6 mb-1" />
                      <span className="text-[10px] font-bold">{tr('Tanpa Poster', 'No Poster')}</span>
                    </div>
                  )}
                </button>

                {/* Movie details */}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFE05E] border-2 border-[#18122B] font-mono text-xs font-bold tabular-nums shrink-0">
                        <Star className="w-3 h-3 fill-[#18122B] text-[#18122B]" />
                        {(movie.rating || 0).toFixed(1)}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={tr('Edit judul', 'Edit title')}
                          onClick={() => openEdit(movie)}
                          className="w-7 h-7 rounded-lg border border-[#ECE6DA] hover:border-[#18122B] flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={tr('Hapus judul', 'Delete title')}
                          onClick={() => onDeleteMovie(movie.id)}
                          className="w-7 h-7 rounded-lg border border-[#ECE6DA] hover:border-[#9A2E14] text-[#9A2E14] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className="font-display text-lg font-extrabold text-[#18122B] leading-snug line-clamp-2">
                      {movie.title}
                    </h3>
                    <p className="text-xs font-semibold text-[#4F4863] mt-1 tabular-nums">
                      {language === 'en' ? mediaMeta.labelEn : mediaMeta.label} · {movie.category}
                      {movie.year ? ` · ${movie.year}` : ''}
                    </p>
                    <p className="text-[11px] font-bold text-[#18122B] mt-0.5">
                      {language === 'en' ? st.labelEn : st.label}
                      {movie.progress ? ` · ${movie.progress}` : ''}
                    </p>

                    {movie.review && (
                      <p className="text-xs text-[#4F4863] mt-2 leading-relaxed line-clamp-2">
                        {movie.review}
                      </p>
                    )}
                  </div>

                  {/* Visual 10-step bar */}
                  <div className="mt-3 pt-2.5 border-t border-[#ECE6DA]">
                    <div className="h-2 w-full rounded-full bg-[#F2ECE0] border border-[#18122B] overflow-hidden">
                      <div
                        className="h-full bg-[#6D4AFF]"
                        style={{ width: `${Math.min(100, Math.max(0, (movie.rating || 0) * 10))}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Poster Lightbox Preview */}
      {previewMovie && previewMovie.posterUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#18122B]/70 flex items-center justify-center p-4"
          onClick={() => setPreviewMovie(null)}
        >
          <div
            className="pop-card max-w-sm w-full overflow-hidden bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#18122B] relative">
              <img
                src={previewMovie.posterUrl}
                alt={`Poster ${previewMovie.title}`}
                referrerPolicy="no-referrer"
                className="w-full max-h-[70vh] object-contain"
              />
              <button
                type="button"
                aria-label="Tutup pratinjau"
                onClick={() => setPreviewMovie(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-white border-2 border-[#18122B] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display font-extrabold text-base truncate">{previewMovie.title}</h3>
                <p className="text-xs text-[#4F4863] tabular-nums">
                  {language === 'en' ? getMediaMeta(previewMovie.mediaType).labelEn : getMediaMeta(previewMovie.mediaType).label} · {previewMovie.category}
                  {previewMovie.year ? ` · ${previewMovie.year}` : ''}
                </p>
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FFE05E] border-2 border-[#18122B] font-mono text-xs font-bold tabular-nums shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#18122B] text-[#18122B]" />
                {(previewMovie.rating || 0).toFixed(1)}/10
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#18122B]/50 flex items-center justify-center p-4">
          <div className="pop-card w-full max-w-md p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold">
                {editing ? tr('Edit Tontonan', 'Edit Title') : tr('Tambah Film / Series / Anime', 'Add Movie / Series / Anime')}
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
              {/* Type selector */}
              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Jenis', 'Type')}</label>
                <div className="grid grid-cols-3 gap-2">
                  {MEDIA_TYPES.map((mt) => {
                    const Icon = mt.icon;
                    return (
                      <button
                        key={mt.id}
                        type="button"
                        onClick={() => setMediaType(mt.id)}
                        className={`py-2 px-2 rounded-xl border-2 border-[#18122B] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          mediaType === mt.id ? 'bg-[#18122B] text-white' : mt.badge
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {language === 'en' ? mt.labelEn : mt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Poster input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold">{tr('Poster (opsional)', 'Poster (optional)')}</label>
                  {currentPreviewPoster && (
                    <button
                      type="button"
                      onClick={() => {
                        setPosterDataUrl('');
                        setPosterUrlInput('');
                        setPosterError('');
                      }}
                      className="text-[11px] font-bold text-[#9A2E14] hover:underline cursor-pointer"
                    >
                      {tr('Hapus Poster', 'Remove Poster')}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F4F0FA] border-2 border-[#18122B] mb-2.5">
                  <button
                    type="button"
                    onClick={() => setPosterMode('upload')}
                    className={`py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      posterMode === 'upload' ? 'bg-white border border-[#18122B] shadow-sm' : ''
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {tr('Upload File', 'Upload File')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosterMode('url')}
                    className={`py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      posterMode === 'url' ? 'bg-white border border-[#18122B] shadow-sm' : ''
                    }`}
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    {tr('Dari URL', 'From URL')}
                  </button>
                </div>

                {posterMode === 'upload' ? (
                  <div key="poster-upload">
                    <input
                      key="poster-file-input"
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePosterFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="w-full py-4 px-3 rounded-xl border-2 border-dashed border-[#18122B] bg-[#FFFDF5] hover:bg-[#FFF4C2] transition-colors flex items-center justify-center gap-3 cursor-pointer"
                    >
                      {posterDataUrl ? (
                        <img
                          src={posterDataUrl}
                          alt={tr('Pratinjau poster', 'Poster preview')}
                          className="h-28 aspect-[2/3] object-cover rounded-lg border-2 border-[#18122B]"
                        />
                      ) : (
                        <>
                          <Upload className="w-5 h-5 text-[#6D4AFF]" />
                          <span className="text-xs font-bold">
                            {tr('Pilih gambar poster (JPG/PNG/WebP)', 'Choose poster image (JPG/PNG/WebP)')}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <div key="poster-url" className="space-y-2">
                    <input
                      key="poster-url-input"
                      type="url"
                      value={posterUrlInput}
                      onChange={(e) => setPosterUrlInput(e.target.value)}
                      placeholder="https://example.com/poster.jpg"
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-[#18122B] text-xs font-mono"
                    />
                    {currentPreviewPoster && (
                      <img
                        src={currentPreviewPoster}
                        alt={tr('Pratinjau poster URL', 'Poster URL preview')}
                        referrerPolicy="no-referrer"
                        className="h-28 aspect-[2/3] object-cover rounded-lg border-2 border-[#18122B]"
                      />
                    )}
                  </div>
                )}

                {posterError && (
                  <p className="text-xs font-bold text-[#9A2E14] bg-[#FFE6DC] border border-[#18122B] rounded-xl px-3 py-1.5 mt-2">
                    {posterError}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Judul', 'Title')}</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.MOVIE_TITLE}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    mediaType === 'anime'
                      ? tr('Contoh: Frieren', 'Example: Frieren')
                      : mediaType === 'series'
                        ? tr('Contoh: Breaking Bad', 'Example: Breaking Bad')
                        : tr('Contoh: Interstellar', 'Example: Interstellar')
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-bold mb-1.5">{tr('Kategori / Genre', 'Category / Genre')}</label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.MOVIE_CATEGORY}
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    list="movie-category-suggestions"
                    placeholder="Drama, Sci-Fi..."
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                  />
                  <datalist id="movie-category-suggestions">
                    {Array.from(new Set([...DEFAULT_MOVIE_CATS, ...categories])).map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1.5">{tr('Tahun', 'Year')}</label>
                  <input
                    type="text"
                    maxLength={4}
                    value={year}
                    onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))}
                    placeholder="2024"
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-[#18122B] text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              {mediaType !== 'movie' && (
                <div>
                  <label className="block text-xs font-bold mb-1.5">
                    {tr('Progress Episode / Season (opsional)', 'Episode / Season Progress (optional)')}
                  </label>
                  <input
                    type="text"
                    maxLength={LIMITS.MOVIE_PROGRESS}
                    value={progress}
                    onChange={(e) => setProgress(e.target.value)}
                    placeholder={tr('Contoh: S1 · Ep 8/12', 'Example: S1 · Ep 8/12')}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold">{tr('Rating Pribadi', 'Personal Rating')}</label>
                  <span className="font-mono text-sm font-bold text-[#6D4AFF] tabular-nums">
                    {rating.toFixed(1)} / 10
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={0.5}
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="w-full accent-[#6D4AFF] cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-2">Status</label>
                <div className="grid grid-cols-3 gap-2">
                  {STATUS_META.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStatus(s.id)}
                      className={`py-2 px-2 rounded-xl border-2 border-[#18122B] text-xs font-bold cursor-pointer ${
                        status === s.id ? 'bg-[#18122B] text-white' : s.tone
                      }`}
                    >
                      {language === 'en'
                        ? s.shortEn
                        : s.label === 'Sudah Ditonton'
                          ? 'Ditonton'
                          : s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Review Singkat (opsional)', 'Short Review (optional)')}</label>
                <textarea
                  rows={3}
                  maxLength={LIMITS.MOVIE_REVIEW}
                  value={review}
                  onChange={(e) => setReview(e.target.value)}
                  placeholder={tr('Kesanmu setelah nonton...', 'Your thoughts after watching...')}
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
