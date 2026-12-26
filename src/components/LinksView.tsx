import React, { useMemo, useState } from 'react';
import {
  Link2,
  Plus,
  ExternalLink,
  Copy,
  Check,
  Pencil,
  Trash2,
  X,
  Search,
} from 'lucide-react';
import type { SavedLink } from '../types';
import { LIMITS } from '../types';
import { getHostname, normalizeWebUrl } from '../lib/helpers';
import { usePreferences } from '../lib/preferences';

interface LinksViewProps {
  links: SavedLink[];
  onCreateLink: (payload: {
    title: string;
    url: string;
    category: string;
    note: string;
  }) => Promise<void>;
  onUpdateLink: (
    id: string,
    payload: {
      title: string;
      url: string;
      category: string;
      note: string;
    }
  ) => Promise<void>;
  onDeleteLink: (id: string) => Promise<void>;
}

const DEFAULT_CATEGORIES = ['Referensi', 'Hiburan', 'Kerja', 'Inspirasi', 'Lainnya'];

export function LinksView({
  links,
  onCreateLink,
  onUpdateLink,
  onDeleteLink,
}: LinksViewProps) {
  const { tr } = usePreferences();
  const [selectedCat, setSelectedCat] = useState('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<SavedLink | null>(null);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState('Referensi');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    links.forEach((l) => set.add(l.category));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [links]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return links.filter((l) => {
      if (selectedCat !== 'all' && l.category !== selectedCat) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.url.toLowerCase().includes(q) ||
        l.note.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q)
      );
    });
  }, [links, selectedCat, search]);

  function openNew() {
    setEditing(null);
    setTitle('');
    setUrl('');
    setCategory(selectedCat !== 'all' ? selectedCat : 'Referensi');
    setNote('');
    setError('');
    setShowModal(true);
  }

  function openEdit(link: SavedLink) {
    setEditing(link);
    setTitle(link.title || '');
    setUrl(link.url || '');
    setCategory(link.category || 'Referensi');
    setNote(link.note || '');
    setError('');
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const cleanTitle = title.trim().slice(0, LIMITS.LINK_TITLE);
    const normalizedUrl = normalizeWebUrl(url);
    const cleanCat = category.trim().slice(0, LIMITS.LINK_CATEGORY) || 'Lainnya';

    if (!cleanTitle) {
      setError(tr('Judul link wajib diisi.', 'Link title is required.'));
      return;
    }
    if (!normalizedUrl || normalizedUrl.length > LIMITS.LINK_URL) {
      setError(tr('Masukkan URL http:// atau https:// yang valid.', 'Enter a valid http:// or https:// URL.'));
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: cleanTitle,
        url: normalizedUrl,
        category: cleanCat,
        note: note.trim().slice(0, LIMITS.LINK_NOTE),
      };
      if (editing) {
        await onUpdateLink(editing.id, payload);
      } else {
        await onCreateLink(payload);
      }
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleCopy(link: SavedLink) {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopiedId(link.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked in iframe fallback ignored
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#ECE6FF] border-2 border-[#18122B] flex items-center justify-center shadow-[0_3px_0_#18122B] shrink-0">
            <Link2 className="w-6 h-6 text-[#18122B]" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              {tr('Links Tersimpan', 'Saved Links')}
            </h1>
            <p className="text-sm text-[#4F4863]">
              {tr(`${links.length} tautan penting tersimpan rapi`, `${links.length} important links saved neatly`)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="pop-btn px-4 py-2.5 rounded-xl bg-[#6D4AFF] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {tr('Simpan Link', 'Save Link')}
        </button>
      </div>

      {/* Filters & search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white border-2 border-[#18122B] shadow-[0_3px_0_#18122B]">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              selectedCat === 'all' ? 'bg-[#18122B] text-white' : 'hover:bg-[#F4F0FA]'
            }`}
          >
            {tr('Semua', 'All')} · {links.length}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                selectedCat === cat ? 'bg-[#6D4AFF] text-white' : 'hover:bg-[#F4F0FA]'
              }`}
            >
              {cat} · {links.filter((l) => l.category === cat).length}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#4F4863] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr('Cari link...', 'Search links...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl border-2 border-[#18122B] text-sm bg-white"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="pop-card p-10 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#ECE6FF] border-2 border-[#18122B] flex items-center justify-center">
            <Link2 className="w-7 h-7 text-[#18122B]" />
          </div>
          <h3 className="font-display text-xl font-extrabold mb-1">
            {tr('Belum ada link di sini', 'No links here yet')}
          </h3>
          <p className="text-sm text-[#4F4863] mb-5">
            {tr(
              'Simpan website, artikel, video, atau referensi yang mau dibuka lagi nanti.',
              'Save websites, articles, videos, or references to revisit later.'
            )}
          </p>
          <button
            type="button"
            onClick={openNew}
            className="pop-btn px-5 py-2.5 rounded-xl bg-[#6D4AFF] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {tr('Simpan Link Pertama', 'Save First Link')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((link) => (
            <div key={link.id} className="pop-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-[#6D4AFF]">{link.category}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Salin link"
                      onClick={() => void handleCopy(link)}
                      className="w-7 h-7 rounded-lg border border-[#ECE6DA] hover:border-[#18122B] flex items-center justify-center cursor-pointer"
                    >
                      {copiedId === link.id ? (
                        <Check className="w-3.5 h-3.5 text-[#0D6B44]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="Edit link"
                      onClick={() => openEdit(link)}
                      className="w-7 h-7 rounded-lg border border-[#ECE6DA] hover:border-[#18122B] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Hapus link"
                      onClick={() => onDeleteLink(link.id)}
                      className="w-7 h-7 rounded-lg border border-[#ECE6DA] hover:border-[#9A2E14] text-[#9A2E14] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="font-display text-lg font-extrabold text-[#18122B] break-words">
                  {link.title}
                </h3>
                <p className="text-xs font-mono text-[#4F4863] truncate mt-1">
                  {getHostname(link.url)}
                </p>
                {link.note && (
                  <p className="text-sm text-[#4F4863] mt-2.5 line-clamp-2">{link.note}</p>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-[#ECE6DA]">
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pop-btn w-full py-2 px-3 rounded-xl bg-[#FFE05E] text-[#18122B] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {tr('Buka Tautan', 'Open Link')}
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#18122B]/50 flex items-center justify-center p-4">
          <div className="pop-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold">
                {editing ? tr('Edit Link', 'Edit Link') : tr('Simpan Link Baru', 'Save New Link')}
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
                <label className="block text-xs font-bold mb-1.5">{tr('Judul', 'Title')}</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.LINK_TITLE}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={tr('Contoh: Tutorial Masak', 'Example: Design Inspiration')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">URL</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.LINK_URL}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Kategori', 'Category')}</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.LINK_CATEGORY}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder={tr('Ketik kategori bebas...', 'Type any category...')}
                  list="link-category-suggestions"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                />
                <datalist id="link-category-suggestions">
                  {Array.from(new Set([...DEFAULT_CATEGORIES, ...categories])).map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">{tr('Catatan (opsional)', 'Note (optional)')}</label>
                <textarea
                  rows={2}
                  maxLength={LIMITS.LINK_NOTE}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={tr('Kenapa link ini penting?', 'Why is this link worth saving?')}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#18122B] text-sm"
                />
              </div>
              {error && (
                <p className="text-xs font-bold text-[#9A2E14] bg-[#FFE6DC] border border-[#18122B] rounded-xl px-3 py-2">
                  {error}
                </p>
              )}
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
