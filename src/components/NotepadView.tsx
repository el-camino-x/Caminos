import React, { useMemo, useState } from 'react';
import {
  StickyNote,
  Plus,
  Pin,
  Trash2,
  Save,
  Search,
  FolderPlus,
  Pencil,
  X,
} from 'lucide-react';
import type { AccentColor, NoteAlbum, NoteColor, NoteItem } from '../types';
import { ACCENT_COLORS, LIMITS, NOTE_COLORS, getAccentMeta, getNoteColorMeta } from '../types';
import { formatTimestamp } from '../lib/helpers';
import { usePreferences } from '../lib/preferences';

interface NotepadViewProps {
  noteAlbums: NoteAlbum[];
  notes: NoteItem[];
  onCreateNoteAlbum: (payload: { name: string; color: AccentColor; description: string }) => Promise<void>;
  onUpdateNoteAlbum: (id: string, payload: { name: string; color: AccentColor; description: string }) => Promise<void>;
  onDeleteNoteAlbum: (id: string) => Promise<void>;
  onCreateNote: (payload: {
    albumId: string;
    title: string;
    content: string;
    color: NoteColor;
    pinned: boolean;
  }) => Promise<NoteItem>;
  onUpdateNote: (
    id: string,
    payload: {
      albumId: string;
      title: string;
      content: string;
      color: NoteColor;
      pinned: boolean;
    }
  ) => Promise<void>;
  onTogglePin: (id: string, pinned: boolean) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
}

export function NotepadView({
  noteAlbums,
  notes,
  onCreateNoteAlbum,
  onUpdateNoteAlbum,
  onDeleteNoteAlbum,
  onCreateNote,
  onUpdateNote,
  onTogglePin,
  onDeleteNote,
}: NotepadViewProps) {
  const { language, tr } = usePreferences();
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [albumId, setAlbumId] = useState('');
  const [color, setColor] = useState<NoteColor>('yellow');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [showAlbumModal, setShowAlbumModal] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<NoteAlbum | null>(null);
  const [albumName, setAlbumName] = useState('');
  const [albumDesc, setAlbumDesc] = useState('');
  const [albumColor, setAlbumColor] = useState<AccentColor>('yellow');

  const albumMap = useMemo(() => {
    const map = new Map<string, NoteAlbum>();
    noteAlbums.forEach((a) => map.set(a.id, a));
    return map;
  }, [noteAlbums]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        const noteAlb = n.albumId || '';
        if (selectedAlbumId === 'none' && noteAlb) return false;
        if (selectedAlbumId !== 'all' && selectedAlbumId !== 'none' && noteAlb !== selectedAlbumId) {
          return false;
        }
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [notes, selectedAlbumId, search]);

  const currentAlbumObj =
    selectedAlbumId !== 'all' && selectedAlbumId !== 'none'
      ? albumMap.get(selectedAlbumId) || null
      : null;

  function startNewNote() {
    setSelectedId(null);
    setTitle('');
    setContent('');
    setAlbumId(selectedAlbumId !== 'all' && selectedAlbumId !== 'none' ? selectedAlbumId : '');
    setColor('yellow');
    setPinned(false);
    setDirty(false);
  }

  function selectNote(note: NoteItem) {
    setSelectedId(note.id);
    setTitle(note.title || '');
    setContent(note.content || '');
    setAlbumId(note.albumId || '');
    setColor(note.color || 'yellow');
    setPinned(Boolean(note.pinned));
    setDirty(false);
  }

  function openNewAlbum() {
    setEditingAlbum(null);
    setAlbumName('');
    setAlbumDesc('');
    setAlbumColor('yellow');
    setShowAlbumModal(true);
  }

  function openEditAlbum(album: NoteAlbum) {
    setEditingAlbum(album);
    setAlbumName(album.name || '');
    setAlbumDesc(album.description || '');
    setAlbumColor(album.color || 'yellow');
    setShowAlbumModal(true);
  }

  async function handleSaveAlbum(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = albumName.trim().slice(0, LIMITS.ALBUM_NAME);
    if (!cleanName) return;
    setSaving(true);
    try {
      const payload = {
        name: cleanName,
        color: albumColor,
        description: albumDesc.trim().slice(0, LIMITS.ALBUM_DESC),
      };
      if (editingAlbum) {
        await onUpdateNoteAlbum(editingAlbum.id, payload);
      } else {
        await onCreateNoteAlbum(payload);
      }
      setShowAlbumModal(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleSave() {
    const cleanTitle = title.trim().slice(0, LIMITS.NOTE_TITLE) || tr('Catatan Tanpa Judul', 'Untitled Note');
    const cleanContent = content.slice(0, LIMITS.NOTE_CONTENT);
    setSaving(true);
    try {
      if (selectedId) {
        await onUpdateNote(selectedId, {
          albumId,
          title: cleanTitle,
          content: cleanContent,
          color,
          pinned,
        });
      } else {
        const created = await onCreateNote({
          albumId,
          title: cleanTitle,
          content: cleanContent,
          color,
          pinned,
        });
        setSelectedId(created.id);
      }
      setTitle(cleanTitle);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  const editorMeta = getNoteColorMeta(color);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FFE6F1] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] shrink-0">
            <StickyNote className="w-6 h-6 text-[#18122B]" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">Notepad</h1>
            <p className="text-sm text-[#4F4863]">
              {tr(
                `${notes.length} catatan · ${noteAlbums.length} album`,
                `${notes.length} notes · ${noteAlbums.length} albums`
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={openNewAlbum}
            className="pop-btn px-4 py-2.5 rounded-xl bg-white text-[#18122B] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            {tr('Album Baru', 'New Album')}
          </button>
          <button
            type="button"
            onClick={startNewNote}
            className="pop-btn px-4 py-2.5 rounded-xl bg-[#FFE05E] text-[#18122B] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {tr('Catatan Baru', 'New Note')}
          </button>
        </div>
      </div>

      {/* Album filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white border-2 border-[#18122B] shadow-[0_3px_0_#18122B]">
          <button
            type="button"
            onClick={() => setSelectedAlbumId('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
              selectedAlbumId === 'all'
                ? 'bg-[#18122B] text-white'
                : 'text-[#18122B] hover:bg-[#F4F0FA]'
            }`}
          >
            {tr('Semua', 'All')} · {notes.length}
          </button>
          <button
            type="button"
            onClick={() => setSelectedAlbumId('none')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
              selectedAlbumId === 'none'
                ? 'bg-[#18122B] text-white'
                : 'text-[#18122B] hover:bg-[#F4F0FA]'
            }`}
          >
            {tr('Tanpa Album', 'No Album')} · {notes.filter((n) => !n.albumId).length}
          </button>
          {noteAlbums.map((alb) => {
            const count = notes.filter((n) => n.albumId === alb.id).length;
            const meta = getAccentMeta(alb.color);
            const active = selectedAlbumId === alb.id;
            return (
              <button
                key={alb.id}
                type="button"
                onClick={() => setSelectedAlbumId(alb.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active ? `${meta.badge} border border-[#18122B]` : 'text-[#18122B] hover:bg-[#F4F0FA]'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full border border-[#18122B] ${meta.swatch}`} />
                {alb.name} · {count}
              </button>
            );
          })}
        </div>

        {currentAlbumObj && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openEditAlbum(currentAlbumObj)}
              className="pop-btn px-3 py-1.5 rounded-xl bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              {tr('Edit Album', 'Edit Album')}
            </button>
            <button
              type="button"
              onClick={async () => {
                await onDeleteNoteAlbum(currentAlbumObj.id);
                setSelectedAlbumId('all');
                if (albumId === currentAlbumObj.id) setAlbumId('');
              }}
              className="pop-btn px-3 py-1.5 rounded-xl bg-[#FFE6DC] text-xs font-bold text-[#9A2E14] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {tr('Hapus Album', 'Delete Album')}
            </button>
          </div>
        )}
      </div>

      {currentAlbumObj && currentAlbumObj.description && (
        <p className="text-sm text-[#4F4863] px-1">{currentAlbumObj.description}</p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Note list */}
        <aside className="lg:col-span-4 pop-card p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#4F4863] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Cari catatan...', 'Search notes...')}
              className="w-full pl-9 pr-3 py-2 rounded-xl border-2 border-[#18122B] text-sm bg-[#FFFEFA]"
            />
          </div>

          {filtered.length === 0 ? (
            <p className="text-xs text-[#4F4863] py-6 text-center">
              {notes.length === 0
                ? tr('Belum ada catatan. Tulis yang pertama di sebelah!', 'No notes yet. Write your first one!')
                : tr('Tidak ada catatan di album ini.', 'No notes in this album.')}
            </p>
          ) : (
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {filtered.map((n) => {
                const meta = getNoteColorMeta(n.color);
                const alb = n.albumId ? albumMap.get(n.albumId) : null;
                const active = selectedId === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => selectNote(n)}
                    className={`w-full text-left p-3.5 rounded-xl border-2 transition-colors cursor-pointer ${meta.bg} ${
                      active
                        ? 'border-[#18122B] shadow-[0_3px_0_#18122B]'
                        : 'border-[#E6DFD0] hover:border-[#18122B]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-sm text-[#18122B] truncate">{n.title}</h3>
                      {n.pinned && <Pin className="w-3.5 h-3.5 text-[#6D4AFF] shrink-0 fill-[#6D4AFF]" />}
                    </div>
                    <p className="text-xs text-[#4F4863] line-clamp-2 mt-1">
                      {n.content || tr('Kosong', 'Empty')}
                    </p>
                    <p className="text-[11px] text-[#4F4863] mt-2 truncate">
                      {alb ? `${alb.name} · ` : ''}{formatTimestamp(n.updatedAt, language)}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Editor */}
        <section className={`lg:col-span-8 pop-card p-5 sm:p-6 transition-colors ${editorMeta.bg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                {NOTE_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={language === 'en' ? c.labelEn : c.label}
                    aria-label={`${tr('Warna', 'Color')} ${language === 'en' ? c.labelEn : c.label}`}
                    onClick={() => {
                      setColor(c.id);
                      setDirty(true);
                    }}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${c.swatch} ${
                      color === c.id ? 'border-[#18122B] scale-110 ring-2 ring-[#6D4AFF]' : 'border-[#18122B]/50'
                    }`}
                  />
                ))}
              </div>
              <select
                value={albumId}
                aria-label={tr('Pilih album catatan', 'Select note album')}
                onChange={(e) => {
                  setAlbumId(e.target.value);
                  setDirty(true);
                }}
                className="px-3 py-1.5 rounded-xl border-2 border-[#18122B] bg-white text-xs font-bold"
              >
                <option value="">{tr('Tanpa Album', 'No Album')}</option>
                {noteAlbums.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const next = !pinned;
                  setPinned(next);
                  if (selectedId) {
                    await onTogglePin(selectedId, next);
                  } else {
                    setDirty(true);
                  }
                }}
                className={`pop-btn px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  pinned ? 'bg-[#6D4AFF] text-white' : 'bg-white text-[#18122B]'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                {pinned ? tr('Disematkan', 'Pinned') : tr('Sematkan', 'Pin')}
              </button>

              {selectedId && (
                <button
                  type="button"
                  aria-label={tr('Hapus catatan', 'Delete note')}
                  onClick={async () => {
                    await onDeleteNote(selectedId);
                    startNewNote();
                  }}
                  className="pop-btn px-3 py-1.5 rounded-xl bg-[#FFE6DC] text-[#9A2E14] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {tr('Hapus', 'Delete')}
                </button>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="pop-btn px-4 py-1.5 rounded-xl bg-[#18122B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving
                  ? tr('Menyimpan...', 'Saving...')
                  : dirty
                    ? tr('Simpan*', 'Save*')
                    : tr('Simpan', 'Save')}
              </button>
            </div>
          </div>

          <input
            type="text"
            maxLength={LIMITS.NOTE_TITLE}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            placeholder={tr('Judul catatan...', 'Note title...')}
            className="w-full bg-transparent font-display text-2xl font-extrabold text-[#18122B] placeholder:text-[#4F4863]/60 border-b-2 border-[#18122B]/20 pb-2 mb-4 focus:outline-none focus:border-[#18122B]"
          />

          <textarea
            rows={14}
            maxLength={LIMITS.NOTE_CONTENT}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setDirty(true);
            }}
            placeholder={tr('Tulis apa aja yang ada di pikiranmu...', 'Write anything on your mind...')}
            className="w-full bg-transparent text-sm sm:text-base text-[#18122B] placeholder:text-[#4F4863]/60 leading-relaxed resize-y focus:outline-none"
          />

          <div className="flex items-center justify-between pt-3 mt-3 border-t border-[#18122B]/15 text-xs text-[#4F4863] font-mono tabular-nums">
            <span>{content.length} / {LIMITS.NOTE_CONTENT} {tr('karakter', 'chars')}</span>
            <span>
              {dirty
                ? tr('Belum disimpan', 'Unsaved changes')
                : selectedId
                  ? tr('Tersimpan', 'Saved')
                  : tr('Draf baru', 'New draft')}
            </span>
          </div>
        </section>
      </div>

      {/* Album Modal */}
      {showAlbumModal && (
        <div className="fixed inset-0 z-50 bg-[#18122B]/50 flex items-center justify-center p-4">
          <div className="pop-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold">
                {editingAlbum ? tr('Edit Album Catatan', 'Edit Note Album') : tr('Album Catatan Baru', 'New Note Album')}
              </h2>
              <button
                type="button"
                onClick={() => setShowAlbumModal(false)}
                className="w-8 h-8 rounded-lg border-2 border-[#18122B] flex items-center justify-center hover:bg-[#F4F0FA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAlbum} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Nama Album', 'Album Name')}</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.ALBUM_NAME}
                  value={albumName}
                  onChange={(e) => setAlbumName(e.target.value)}
                  placeholder={tr('Contoh: Ide, Kuliah, Harian', 'Example: Ideas, Work, Journal')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Deskripsi (opsional)', 'Description (optional)')}</label>
                <input
                  type="text"
                  maxLength={LIMITS.ALBUM_DESC}
                  value={albumDesc}
                  onChange={(e) => setAlbumDesc(e.target.value)}
                  placeholder={tr('Catatan singkat isi album ini', 'Short note about this album')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-2">{tr('Warna Label', 'Label Color')}</label>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setAlbumColor(c.id)}
                      className={`px-3 py-1.5 rounded-xl border-2 border-[#18122B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        albumColor === c.id ? 'bg-[#18122B] text-white' : c.bg
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full border border-[#18122B] ${c.swatch}`} />
                      {language === 'en' ? c.labelEn : c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAlbumModal(false)}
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
