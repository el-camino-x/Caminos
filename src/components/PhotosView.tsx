import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  FolderPlus,
  Plus,
  Trash2,
  X,
  Upload,
  Link as LinkIcon,
  Pencil,
  Check,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import type { AccentColor, PhotoAlbum, PhotoItem } from '../types';
import { ACCENT_COLORS, LIMITS, getAccentMeta } from '../types';
import { compressImageFile, formatTimestamp, normalizeWebUrl } from '../lib/helpers';
import { usePreferences } from '../lib/preferences';

interface PhotosViewProps {
  albums: PhotoAlbum[];
  photos: PhotoItem[];
  totalCount?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => Promise<void>;
  onCreateAlbum: (payload: { name: string; color: AccentColor; description: string }) => Promise<void>;
  onUpdateAlbum: (id: string, payload: { name: string; color: AccentColor; description: string }) => Promise<void>;
  onDeleteAlbum: (id: string) => Promise<void>;
  onCreatePhoto: (payload: { albumId: string; title: string; caption: string; imageUrl: string }) => Promise<void>;
  onUpdatePhoto: (id: string, payload: { albumId: string; title: string; caption: string }) => Promise<void>;
  onDeletePhoto: (id: string) => Promise<void>;
}

export function PhotosView({
  albums,
  photos,
  totalCount,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  onCreateAlbum,
  onUpdateAlbum,
  onDeleteAlbum,
  onCreatePhoto,
  onUpdatePhoto,
  onDeletePhoto,
}: PhotosViewProps) {
  const { language, tr } = usePreferences();
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('all');
  const [showAlbumModal, setShowAlbumModal] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<PhotoAlbum | null>(null);
  const [albumName, setAlbumName] = useState('');
  const [albumDesc, setAlbumDesc] = useState('');
  const [albumColor, setAlbumColor] = useState<AccentColor>('purple');

  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoAlbumId, setPhotoAlbumId] = useState('');
  const [photoMode, setPhotoMode] = useState<'upload' | 'url'>('upload');
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [activePhoto, setActivePhoto] = useState<PhotoItem | null>(null);
  const [editPhotoTitle, setEditPhotoTitle] = useState('');
  const [editPhotoCaption, setEditPhotoCaption] = useState('');
  const [editPhotoAlbumId, setEditPhotoAlbumId] = useState('');

  const filteredPhotos = useMemo(() => {
    if (selectedAlbumId === 'all') return photos;
    if (selectedAlbumId === 'none') return photos.filter((p) => !p.albumId);
    return photos.filter((p) => p.albumId === selectedAlbumId);
  }, [photos, selectedAlbumId]);

  const albumMap = useMemo(() => {
    const map = new Map<string, PhotoAlbum>();
    albums.forEach((a) => map.set(a.id, a));
    return map;
  }, [albums]);

  function openNewAlbum() {
    setEditingAlbum(null);
    setAlbumName('');
    setAlbumDesc('');
    setAlbumColor('purple');
    setShowAlbumModal(true);
  }

  function openEditAlbum(album: PhotoAlbum) {
    setEditingAlbum(album);
    setAlbumName(album.name || '');
    setAlbumDesc(album.description || '');
    setAlbumColor(album.color || 'purple');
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
        await onUpdateAlbum(editingAlbum.id, payload);
      } else {
        await onCreateAlbum(payload);
      }
      setShowAlbumModal(false);
    } finally {
      setSaving(false);
    }
  }

  function openAddPhoto() {
    setPhotoTitle('');
    setPhotoCaption('');
    setPhotoAlbumId(selectedAlbumId !== 'all' && selectedAlbumId !== 'none' ? selectedAlbumId : '');
    setPhotoMode('upload');
    setPhotoUrlInput('');
    setPhotoDataUrl('');
    setPhotoError('');
    setShowPhotoModal(true);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    try {
      const compressed = await compressImageFile(file, 620_000);
      setPhotoDataUrl(compressed);
      if (!photoTitle.trim()) {
        setPhotoTitle(file.name.replace(/\.[^.]+$/, '').slice(0, LIMITS.PHOTO_TITLE));
      }
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : tr('Gagal memproses foto.', 'Failed to process photo.'));
      setPhotoDataUrl('');
    }
  }

  async function handleSavePhoto(e: React.FormEvent) {
    e.preventDefault();
    setPhotoError('');
    const cleanTitle = photoTitle.trim().slice(0, LIMITS.PHOTO_TITLE);
    if (!cleanTitle) {
      setPhotoError(tr('Judul foto wajib diisi.', 'Photo title is required.'));
      return;
    }

    let finalUrl = '';
    if (photoMode === 'upload') {
      if (!photoDataUrl) {
        setPhotoError(tr('Pilih file foto terlebih dahulu.', 'Please choose a photo file first.'));
        return;
      }
      finalUrl = photoDataUrl;
    } else {
      const normalized = normalizeWebUrl(photoUrlInput);
      if (!normalized) {
        setPhotoError(tr('Masukkan URL gambar https:// yang valid.', 'Enter a valid https:// image URL.'));
        return;
      }
      finalUrl = normalized;
    }

    setSaving(true);
    try {
      await onCreatePhoto({
        albumId: photoAlbumId,
        title: cleanTitle,
        caption: photoCaption.trim().slice(0, LIMITS.PHOTO_CAPTION),
        imageUrl: finalUrl,
      });
      setShowPhotoModal(false);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : tr('Gagal menyimpan foto.', 'Failed to save photo.'));
    } finally {
      setSaving(false);
    }
  }

  function openPhotoDetail(photo: PhotoItem) {
    setActivePhoto(photo);
    setEditPhotoTitle(photo.title || '');
    setEditPhotoCaption(photo.caption || '');
    setEditPhotoAlbumId(photo.albumId || '');
  }

  async function handleUpdatePhotoDetail(e: React.FormEvent) {
    e.preventDefault();
    if (!activePhoto) return;
    const cleanTitle = editPhotoTitle.trim().slice(0, LIMITS.PHOTO_TITLE);
    if (!cleanTitle) return;
    setSaving(true);
    try {
      await onUpdatePhoto(activePhoto.id, {
        albumId: editPhotoAlbumId,
        title: cleanTitle,
        caption: editPhotoCaption.trim().slice(0, LIMITS.PHOTO_CAPTION),
      });
      setActivePhoto({
        ...activePhoto,
        albumId: editPhotoAlbumId,
        title: cleanTitle,
        caption: editPhotoCaption.trim().slice(0, LIMITS.PHOTO_CAPTION),
      });
    } finally {
      setSaving(false);
    }
  }

  const currentAlbumObj = selectedAlbumId !== 'all' && selectedAlbumId !== 'none'
    ? albumMap.get(selectedAlbumId) || null
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#ECE6FF] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] shrink-0">
            <Camera className="w-6 h-6 text-[#18122B]" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              {tr('Foto & Album', 'Photos & Albums')}
            </h1>
            <p className="text-sm text-[#4F4863]">
              {tr(
                `${totalCount ?? photos.length} foto · ${albums.length} album pribadi`,
                `${totalCount ?? photos.length} photos · ${albums.length} personal albums`
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={openNewAlbum}
            className="pop-btn px-4 py-2.5 rounded-xl bg-[#FFE05E] text-[#18122B] font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            {tr('Album Baru', 'New Album')}
          </button>
          <button
            type="button"
            onClick={openAddPhoto}
            className="pop-btn px-4 py-2.5 rounded-xl bg-[#6D4AFF] text-white font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {tr('Simpan Foto', 'Save Photo')}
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
            {tr('Semua Foto', 'All Photos')} · {totalCount ?? photos.length}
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
            {tr('Tanpa Album', 'No Album')} · {photos.filter((p) => !p.albumId).length}
          </button>
          {albums.map((album) => {
            const count = photos.filter((p) => p.albumId === album.id).length;
            const meta = getAccentMeta(album.color);
            const active = selectedAlbumId === album.id;
            return (
              <button
                key={album.id}
                type="button"
                onClick={() => setSelectedAlbumId(album.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active ? `${meta.badge} border border-[#18122B]` : 'text-[#18122B] hover:bg-[#F4F0FA]'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full border border-[#18122B] ${meta.swatch}`} />
                {album.name} · {count}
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
                await onDeleteAlbum(currentAlbumObj.id);
                setSelectedAlbumId('all');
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

      {/* Photo Grid */}
      {filteredPhotos.length === 0 ? (
        <div className="pop-card p-10 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#ECE6FF] border-2 border-[#18122B] flex items-center justify-center">
            <ImageIcon className="w-7 h-7 text-[#18122B]" />
          </div>
          <h3 className="font-display text-xl font-extrabold mb-1">
            {tr('Belum ada foto di sini', 'No photos here yet')}
          </h3>
          <p className="text-sm text-[#4F4863] mb-5">
            {tr(
              'Upload foto favoritmu atau simpan lewat URL gambar.',
              'Upload your favorite photos or save them via image URL.'
            )}
          </p>
          <button
            type="button"
            onClick={openAddPhoto}
            className="pop-btn px-5 py-2.5 rounded-xl bg-[#6D4AFF] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {tr('Simpan Foto Pertama', 'Save First Photo')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredPhotos.map((photo) => {
            const album = photo.albumId ? albumMap.get(photo.albumId) : null;
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => openPhotoDetail(photo)}
                className="pop-card overflow-hidden text-left group hover:-translate-y-1 transition-transform cursor-pointer flex flex-col"
              >
                <div className="aspect-[4/3] w-full bg-[#F4F0FA] border-b-2 border-[#18122B] overflow-hidden relative">
                  <img
                    src={photo.imageUrl}
                    alt={photo.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display font-extrabold text-base text-[#18122B] truncate">
                      {photo.title}
                    </h3>
                    {photo.caption && (
                      <p className="text-xs text-[#4F4863] line-clamp-2 mt-1">{photo.caption}</p>
                    )}
                  </div>
                  <p className="text-xs text-[#4F4863] mt-3 pt-2 border-t border-[#ECE6DA] truncate">
                    {album ? album.name : tr('Tanpa Album', 'No Album')} · {formatTimestamp(photo.createdAt, language)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {hasMore && onLoadMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void onLoadMore()}
            className="pop-btn px-5 py-2.5 rounded-xl bg-white hover:bg-[#FFE05E] text-[#18122B] text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
            {loadingMore
              ? tr('Memuat foto...', 'Loading photos...')
              : tr(
                  `Muat Foto Lainnya (${photos.length}/${totalCount ?? '?'})`,
                  `Load More Photos (${photos.length}/${totalCount ?? '?'})`
                )}
          </button>
        </div>
      )}

      {/* Album Modal */}
      {showAlbumModal && (
        <div className="fixed inset-0 z-50 bg-[#18122B]/50 flex items-center justify-center p-4">
          <div className="pop-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold">
                {editingAlbum ? tr('Edit Album', 'Edit Album') : tr('Album Baru', 'New Album')}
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
                  placeholder={tr('Contoh: Liburan Jogja', 'Example: Summer Trip')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Deskripsi (opsional)', 'Description (optional)')}</label>
                <input
                  type="text"
                  maxLength={LIMITS.ALBUM_DESC}
                  value={albumDesc}
                  onChange={(e) => setAlbumDesc(e.target.value)}
                  placeholder={tr('Catatan singkat tentang album ini', 'Short note about this album')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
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

      {/* Add Photo Modal */}
      {showPhotoModal && (
        <div className="fixed inset-0 z-50 bg-[#18122B]/50 flex items-center justify-center p-4">
          <div className="pop-card w-full max-w-lg p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold">
                {tr('Simpan Foto Baru', 'Save New Photo')}
              </h2>
              <button
                type="button"
                onClick={() => setShowPhotoModal(false)}
                className="w-8 h-8 rounded-lg border-2 border-[#18122B] flex items-center justify-center hover:bg-[#F4F0FA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F4F0FA] border-2 border-[#18122B] mb-4">
              <button
                type="button"
                onClick={() => setPhotoMode('upload')}
                className={`py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  photoMode === 'upload' ? 'bg-white border border-[#18122B] shadow-sm' : ''
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                {tr('Upload File', 'Upload File')}
              </button>
              <button
                type="button"
                onClick={() => setPhotoMode('url')}
                className={`py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  photoMode === 'url' ? 'bg-white border border-[#18122B] shadow-sm' : ''
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                {tr('Dari URL', 'From URL')}
              </button>
            </div>

            <form onSubmit={handleSavePhoto} className="space-y-4">
              {photoMode === 'upload' ? (
                <div key="photo-upload">
                  <input
                    key="photo-file-input"
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="w-full py-6 px-4 rounded-2xl border-2 border-dashed border-[#18122B] bg-[#FFFDF5] hover:bg-[#FFF4C2] transition-colors flex flex-col items-center gap-2 cursor-pointer"
                  >
                    {photoDataUrl ? (
                      <img
                        src={photoDataUrl}
                        alt={tr('Pratinjau', 'Preview')}
                        className="max-h-44 rounded-xl border-2 border-[#18122B] object-contain"
                      />
                    ) : (
                      <>
                        <Upload className="w-6 h-6 text-[#6D4AFF]" />
                        <span className="text-sm font-bold">{tr('Pilih gambar dari perangkat', 'Choose an image from device')}</span>
                        <span className="text-xs text-[#4F4863]">{tr('Otomatis dikompres supaya cepat tersimpan', 'Automatically compressed for fast saving')}</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div key="photo-url">
                  <label className="block text-xs font-bold mb-1.5">{tr('URL Gambar', 'Image URL')}</label>
                  <input
                    key="photo-url-input"
                    type="url"
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                    placeholder="https://example.com/photo.jpg"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Judul Foto', 'Photo Title')}</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.PHOTO_TITLE}
                  value={photoTitle}
                  onChange={(e) => setPhotoTitle(e.target.value)}
                  placeholder={tr('Contoh: Sunset di pantai', 'Example: Beach sunset')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Pilih Album', 'Select Album')}</label>
                <select
                  value={photoAlbumId}
                  onChange={(e) => setPhotoAlbumId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
                >
                  <option value="">{tr('Tanpa Album', 'No Album')}</option>
                  {albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Caption (opsional)', 'Caption (optional)')}</label>
                <textarea
                  rows={2}
                  maxLength={LIMITS.PHOTO_CAPTION}
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder={tr('Cerita singkat di balik foto ini...', 'Short story behind this photo...')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
                />
              </div>

              {photoError && (
                <p className="text-xs font-bold text-[#9A2E14] bg-[#FFE6DC] border border-[#18122B] rounded-xl px-3 py-2">
                  {photoError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPhotoModal(false)}
                  className="pop-btn px-4 py-2 rounded-xl bg-white text-sm font-bold cursor-pointer"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="pop-btn px-5 py-2 rounded-xl bg-[#6D4AFF] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Foto', 'Save Photo')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Detail Modal */}
      {activePhoto && (
        <div className="fixed inset-0 z-50 bg-[#18122B]/65 flex items-center justify-center p-4">
          <div className="pop-card w-full max-w-4xl max-h-[92vh] overflow-hidden grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-7 bg-[#18122B] flex items-center justify-center min-h-[260px]">
              <img
                src={activePhoto.imageUrl}
                alt={activePhoto.title}
                referrerPolicy="no-referrer"
                className="w-full h-full max-h-[75vh] object-contain"
              />
            </div>
            <div className="md:col-span-5 p-6 flex flex-col justify-between overflow-y-auto bg-white">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold text-[#4F4863]">{tr('Detail Foto', 'Photo Details')}</span>
                  <button
                    type="button"
                    onClick={() => setActivePhoto(null)}
                    className="w-8 h-8 rounded-lg border-2 border-[#18122B] flex items-center justify-center hover:bg-[#F4F0FA] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleUpdatePhotoDetail} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">{tr('Judul', 'Title')}</label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.PHOTO_TITLE}
                      value={editPhotoTitle}
                      onChange={(e) => setEditPhotoTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-[#18122B] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Album</label>
                    <select
                      value={editPhotoAlbumId}
                      onChange={(e) => setEditPhotoAlbumId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-[#18122B] text-sm bg-white"
                    >
                      <option value="">{tr('Tanpa Album', 'No Album')}</option>
                      {albums.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Caption</label>
                    <textarea
                      rows={3}
                      maxLength={LIMITS.PHOTO_CAPTION}
                      value={editPhotoCaption}
                      onChange={(e) => setEditPhotoCaption(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-[#18122B] text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="pop-btn w-full py-2.5 rounded-xl bg-[#6D4AFF] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Check className="w-4 h-4" />
                    {tr('Simpan Perubahan', 'Save Changes')}
                  </button>
                </form>
              </div>

              <div className="pt-4 mt-5 border-t border-[#ECE6DA] flex items-center justify-between">
                <span className="text-xs text-[#4F4863]">{formatTimestamp(activePhoto.createdAt, language)}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await onDeletePhoto(activePhoto.id);
                    setActivePhoto(null);
                  }}
                  className="text-xs font-bold text-[#9A2E14] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {tr('Hapus Foto', 'Delete Photo')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
