import React, { useEffect, useRef, useState } from 'react';
import {
  MessageCircle,
  X,
  Send,
  Trash2,
  Loader2,
  Bot,
  Check,
  Wallet,
  Calendar,
  NotebookPen,
  Link2,
  Film,
  FolderPlus,
  Calculator,
  Compass,
  AlertCircle,
  ImagePlus,
  Pencil,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { usePreferences } from '../lib/preferences';
import { compressImageFile, formatRupiah, formatShortDate, makeSafeId, toDateKey } from '../lib/helpers';
import { LIMITS, type AiActionProposal } from '../types';
import { getTxCategoryLabel } from '../types';

type ActionStatus = 'pending' | 'saving' | 'done' | 'cancelled' | 'error';

interface ActionState {
  status: ActionStatus;
  error?: string;
}

interface AttachedImage {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUrl?: string;
  hadImage?: boolean;
  isError?: boolean;
  actions?: AiActionProposal[];
}

interface StoredChatPayload {
  messages: ChatMessage[];
  actionStates: Record<string, ActionState>;
}

interface FloatingChatProps {
  userId: string;
  contextSummary: string;
  onExecuteAction: (action: AiActionProposal) => Promise<void>;
}

const MAX_STORED_MESSAGES = 60;

interface FirestoreChatDoc {
  ownerId: string;
  role: 'user' | 'assistant';
  text: string;
  hadImage: boolean;
  actions: AiActionProposal[];
  actionStates: Record<string, ActionState>;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

function getStorageKey(userId: string): string {
  return `caminos_chat_${userId}`;
}

function sanitizeActionForFirestore(action: AiActionProposal): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(action)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeActionStatesForFirestore(
  states: Record<string, ActionState>
): Record<string, { status: string; error?: string }> {
  const out: Record<string, { status: string; error?: string }> = {};
  let count = 0;
  for (const [k, v] of Object.entries(states)) {
    if (count >= LIMITS.CHAT_MAX_ACTIONS) break;
    if (!v || typeof v !== 'object') continue;
    const status = v.status === 'saving' ? 'pending' : v.status;
    out[k] = v.error ? { status, error: String(v.error).slice(0, 240) } : { status };
    count += 1;
  }
  return out;
}

function loadStoredChat(userId: string): StoredChatPayload {
  if (!userId) return { messages: [], actionStates: {} };
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return { messages: [], actionStates: {} };
    const parsed = JSON.parse(raw) as Partial<StoredChatPayload>;
    const messages = Array.isArray(parsed.messages) ? parsed.messages.slice(-MAX_STORED_MESSAGES) : [];
    const actionStates =
      parsed.actionStates && typeof parsed.actionStates === 'object' ? parsed.actionStates : {};
    return { messages, actionStates };
  } catch {
    return { messages: [], actionStates: {} };
  }
}

function saveStoredChat(userId: string, messages: ChatMessage[], actionStates: Record<string, ActionState>) {
  if (!userId) return;
  try {
    // Strip raw base64 imageUrl to keep localStorage lightweight while preserving hadImage marker
    const compactMessages: ChatMessage[] = messages
      .filter((m) => !m.isError)
      .slice(-MAX_STORED_MESSAGES)
      .map(({ imageUrl, ...rest }) => ({
        ...rest,
        ...(imageUrl || rest.hadImage ? { hadImage: true } : {}),
      }));

    const liveActionIds = new Set<string>();
    for (const m of compactMessages) {
      if (m.actions) {
        for (const a of m.actions) liveActionIds.add(a.id);
      }
    }
    const compactStates: Record<string, ActionState> = {};
    for (const [k, v] of Object.entries(actionStates)) {
      if (liveActionIds.has(k)) {
        compactStates[k] = v.status === 'saving' ? { status: 'pending' } : v;
      }
    }

    window.localStorage.setItem(
      getStorageKey(userId),
      JSON.stringify({ messages: compactMessages, actionStates: compactStates })
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function dataUrlToAttachment(dataUrl: string): AttachedImage | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  return {
    dataUrl,
    mimeType: match[1] as AttachedImage['mimeType'],
    base64: match[2],
  };
}

export function FloatingChat({ userId, contextSummary, onExecuteAction }: FloatingChatProps) {
  const { language, tr } = usePreferences();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadStoredChat(userId).messages);
  const [actionStates, setActionStates] = useState<Record<string, ActionState>>(
    () => loadStoredChat(userId).actionStates
  );
  const [confirmClear, setConfirmClear] = useState(false);
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<AttachedImage | null>(null);
  const [imageError, setImageError] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const syncedMsgIdsRef = useRef<Set<string>>(new Set());

  // Helper to persist a single chat message to Firestore (without base64 image payload)
  async function persistCloudMessage(
    uid: string,
    msg: ChatMessage,
    msgActionStates: Record<string, ActionState>
  ) {
    if (!uid || msg.isError) return;
    const cleanText = (msg.text || '...').slice(0, LIMITS.CHAT_TEXT);
    const cleanActions = (msg.actions || [])
      .slice(0, LIMITS.CHAT_MAX_ACTIONS)
      .map(sanitizeActionForFirestore);
    const cleanStates = sanitizeActionStatesForFirestore(msgActionStates);
    try {
      await setDoc(doc(db, 'users', uid, 'chatMessages', msg.id), {
        ownerId: uid,
        role: msg.role,
        text: cleanText,
        hadImage: Boolean(msg.imageUrl || msg.hadImage),
        actions: cleanActions,
        actionStates: cleanStates,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedMsgIdsRef.current.add(msg.id);
    } catch {
      // Keep local message visible even if network momentarily fails
    }
  }

  async function persistCloudActionStates(
    uid: string,
    msgId: string,
    nextStatesForMsg: Record<string, ActionState>
  ) {
    if (!uid || !syncedMsgIdsRef.current.has(msgId)) return;
    try {
      await updateDoc(doc(db, 'users', uid, 'chatMessages', msgId), {
        actionStates: sanitizeActionStatesForFirestore(nextStatesForMsg),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal sync error
    }
  }

  // Load synced chat history from Firestore whenever userId changes
  useEffect(() => {
    if (!userId) {
      setMessages([]);
      setActionStates({});
      syncedMsgIdsRef.current.clear();
      return;
    }

    let cancelled = false;
    const localSnapshot = loadStoredChat(userId);
    setMessages(localSnapshot.messages);
    setActionStates(localSnapshot.actionStates);
    setConfirmClear(false);
    syncedMsgIdsRef.current.clear();

    async function syncFromCloud() {
      try {
        const colRef = collection(db, 'users', userId, 'chatMessages');
        const q = query(colRef, where('ownerId', '==', userId), limit(100));
        const snap = await getDocs(q);
        if (cancelled) return;

        if (!snap.empty) {
          const loaded = snap.docs
            .map((d) => ({ id: d.id, data: d.data() as FirestoreChatDoc }))
            .sort((a, b) => {
              const ta =
                a.data.createdAt && typeof a.data.createdAt.toMillis === 'function'
                  ? a.data.createdAt.toMillis()
                  : 0;
              const tb =
                b.data.createdAt && typeof b.data.createdAt.toMillis === 'function'
                  ? b.data.createdAt.toMillis()
                  : 0;
              if (ta !== tb) return ta - tb;
              return a.id.localeCompare(b.id);
            })
            .slice(-MAX_STORED_MESSAGES);

          const cloudMessages: ChatMessage[] = [];
          const cloudStates: Record<string, ActionState> = {};
          for (const item of loaded) {
            syncedMsgIdsRef.current.add(item.id);
            cloudMessages.push({
              id: item.id,
              role: item.data.role === 'user' ? 'user' : 'assistant',
              text: item.data.text || '',
              ...(item.data.hadImage ? { hadImage: true } : {}),
              ...(Array.isArray(item.data.actions) && item.data.actions.length > 0
                ? { actions: item.data.actions }
                : {}),
            });
            if (item.data.actionStates && typeof item.data.actionStates === 'object') {
              for (const [k, v] of Object.entries(item.data.actionStates)) {
                if (v && typeof v === 'object' && typeof v.status === 'string') {
                  cloudStates[k] = {
                    status: (v.status === 'saving' ? 'pending' : v.status) as ActionStatus,
                    ...(v.error ? { error: v.error } : {}),
                  };
                }
              }
            }
          }
          setMessages(cloudMessages);
          setActionStates(cloudStates);
        } else if (localSnapshot.messages.length > 0) {
          // One-time safe migration of pre-existing localStorage chat to Firestore
          const batch = writeBatch(db);
          const toMigrate = localSnapshot.messages.filter((m) => !m.isError).slice(-40);
          for (const m of toMigrate) {
            const safeId = /^[a-zA-Z0-9_-]{1,128}$/.test(m.id) ? m.id : makeSafeId('msg');
            const msgStates: Record<string, ActionState> = {};
            for (const a of m.actions || []) {
              if (localSnapshot.actionStates[a.id]) {
                msgStates[a.id] = localSnapshot.actionStates[a.id];
              }
            }
            batch.set(doc(db, 'users', userId, 'chatMessages', safeId), {
              ownerId: userId,
              role: m.role,
              text: (m.text || '...').slice(0, LIMITS.CHAT_TEXT),
              hadImage: Boolean(m.imageUrl || m.hadImage),
              actions: (m.actions || [])
                .slice(0, LIMITS.CHAT_MAX_ACTIONS)
                .map(sanitizeActionForFirestore),
              actionStates: sanitizeActionStatesForFirestore(msgStates),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            syncedMsgIdsRef.current.add(safeId);
          }
          await batch.commit();
        }
      } catch {
        // Offline or network hiccup — localStorage cache stays active
      }
    }

    void syncFromCloud();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Keep localStorage cache synchronized for instant loads
  useEffect(() => {
    saveStoredChat(userId, messages, actionStates);
  }, [userId, messages, actionStates]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending, attachment]);

  async function attachFile(file: File) {
    setImageError('');
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      setImageError(tr('Pilih file JPG, PNG, atau WebP.', 'Choose a JPG, PNG, or WebP image.'));
      return;
    }
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file, 420_000);
      const parsed = dataUrlToAttachment(compressed);
      if (!parsed) {
        throw new Error(tr('Format gambar tidak didukung.', 'Unsupported image format.'));
      }
      setAttachment(parsed);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : tr('Gagal memproses gambar.', 'Failed to process image.'));
    } finally {
      setCompressing(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void attachFile(file);
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void attachFile(file);
          return;
        }
      }
    }
  }

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    const imgToSend = attachment;
    if ((!text && !imgToSend) || sending || compressing) return;

    const userMsg: ChatMessage = {
      id: makeSafeId('msg_u'),
      role: 'user',
      text: text || tr('Tolong analisis foto ini', 'Please analyze this photo'),
      imageUrl: imgToSend?.dataUrl,
      ...(imgToSend ? { hadImage: true } : {}),
    };
    const nextHistory = messages
      .filter((m) => !m.isError)
      .slice(-12)
      .map(({ role, text: t }) => ({ role, text: t }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setAttachment(null);
    setImageError('');
    setConfirmClear(false);
    setSending(true);
    void persistCloudMessage(userId, userMsg, {});

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: nextHistory,
          context: contextSummary,
          todayDate: toDateKey(new Date()),
          ...(imgToSend
            ? {
                image: {
                  mimeType: imgToSend.mimeType,
                  data: imgToSend.base64,
                },
              }
            : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        actions?: AiActionProposal[];
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || tr('Gagal mendapatkan jawaban dari AI.', 'Failed to get a reply from AI.'));
      }

      const incomingActions = (Array.isArray(data.actions) ? data.actions : []).slice(
        0,
        LIMITS.CHAT_MAX_ACTIONS
      );
      const initialMsgStates: Record<string, ActionState> = {};
      if (incomingActions.length > 0) {
        for (const a of incomingActions) {
          initialMsgStates[a.id] = { status: 'pending' };
        }
        setActionStates((prev) => ({ ...prev, ...initialMsgStates }));
      }

      const assistantMsg: ChatMessage = {
        id: makeSafeId('msg_a'),
        role: 'assistant',
        text: data.reply!,
        actions: incomingActions,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      void persistCloudMessage(userId, assistantMsg, initialMsgStates);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : tr('Koneksi AI sedang bermasalah.', 'AI connection is having trouble.'),
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function getMsgActionStates(msgId: string, overrideActionId: string, nextVal: ActionState) {
    const ownerMsg = messages.find((m) => m.id === msgId);
    const out: Record<string, ActionState> = {};
    for (const a of ownerMsg?.actions || []) {
      out[a.id] = a.id === overrideActionId ? nextVal : actionStates[a.id] || { status: 'pending' };
    }
    return out;
  }

  async function handleConfirmAction(msgId: string, action: AiActionProposal) {
    const current = actionStates[action.id];
    if (current?.status === 'saving' || current?.status === 'done') return;
    setActionStates((prev) => ({ ...prev, [action.id]: { status: 'saving' } }));
    try {
      await onExecuteAction(action);
      const doneState: ActionState = { status: 'done' };
      setActionStates((prev) => ({ ...prev, [action.id]: doneState }));
      void persistCloudActionStates(userId, msgId, getMsgActionStates(msgId, action.id, doneState));
    } catch (err) {
      const errState: ActionState = {
        status: 'error',
        error: err instanceof Error ? err.message : tr('Gagal menjalankan aksi.', 'Failed to run action.'),
      };
      setActionStates((prev) => ({
        ...prev,
        [action.id]: errState,
      }));
      void persistCloudActionStates(userId, msgId, getMsgActionStates(msgId, action.id, errState));
    }
  }

  function handleCancelAction(msgId: string, actionId: string) {
    const cancelState: ActionState = { status: 'cancelled' };
    setActionStates((prev) => ({ ...prev, [actionId]: cancelState }));
    void persistCloudActionStates(userId, msgId, getMsgActionStates(msgId, actionId, cancelState));
  }

  async function handleClearChat() {
    setMessages([]);
    setActionStates({});
    setConfirmClear(false);
    syncedMsgIdsRef.current.clear();
    try {
      window.localStorage.removeItem(getStorageKey(userId));
    } catch {
      // Ignore
    }
    if (!userId) return;
    try {
      const colRef = collection(db, 'users', userId, 'chatMessages');
      const snap = await getDocs(query(colRef, where('ownerId', '==', userId), limit(150)));
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch {
      // Ignore if offline
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  function isUpdateAction(type: AiActionProposal['type']): boolean {
    return type.startsWith('update_');
  }

  function renderActionIcon(type: AiActionProposal['type']) {
    const cls = 'w-3.5 h-3.5 text-[#18122B]';
    if (isUpdateAction(type)) return <Pencil className={cls} />;
    switch (type) {
      case 'record_tx':
      case 'create_pocket':
        return <Wallet className={cls} />;
      case 'create_event':
        return <Calendar className={cls} />;
      case 'create_note':
        return <NotebookPen className={cls} />;
      case 'create_note_album':
      case 'create_photo_album':
        return <FolderPlus className={cls} />;
      case 'create_link':
        return <Link2 className={cls} />;
      case 'create_movie':
        return <Film className={cls} />;
      case 'save_calc':
        return <Calculator className={cls} />;
      case 'navigate':
        return <Compass className={cls} />;
      default:
        return <Pencil className={cls} />;
    }
  }

  function getActionMetaLines(action: AiActionProposal): string[] {
    const lines: string[] = [];
    if (action.type === 'record_tx') {
      const txLabel =
        action.txType === 'transfer'
          ? 'Transfer'
          : action.txType === 'deposit'
            ? tr('Masuk', 'Income')
            : tr('Keluar', 'Expense');
      lines.push(`${txLabel} · ${formatRupiah(Number(action.amount) || 0)}`);
      if (action.txType === 'transfer') {
        lines.push(`${action.pocketName || '?'} → ${action.targetPocketName || '?'}`);
      } else if (action.pocketName) {
        lines.push(tr(`Kantong: ${action.pocketName}`, `Pocket: ${action.pocketName}`));
      }
      const catLabel = action.category && action.category !== 'transfer'
        ? getTxCategoryLabel(action.category, language)
        : '';
      if (catLabel) lines.push(tr(`Kategori: ${catLabel}`, `Category: ${catLabel}`));
      if (action.note) lines.push(action.note);
    } else if (action.type === 'create_pocket') {
      lines.push(action.name || '');
      if (action.target && action.target > 0) {
        lines.push(`${tr('Target', 'Goal')}: ${formatRupiah(action.target)}`);
      }
    } else if (action.type === 'update_pocket') {
      lines.push(tr(`Kantong: ${action.pocketName || action.targetTitle || '?'}`, `Pocket: ${action.pocketName || action.targetTitle || '?'}`));
      if (action.name) lines.push(tr(`Nama baru: ${action.name}`, `New name: ${action.name}`));
      if (typeof action.target === 'number') lines.push(`${tr('Target baru', 'New goal')}: ${formatRupiah(action.target)}`);
      if (action.color) lines.push(`${tr('Warna', 'Color')}: ${action.color}`);
    } else if (action.type === 'create_event') {
      if (action.title) lines.push(action.title);
      const when = [action.date ? formatShortDate(action.date, language) : '', action.time || '']
        .filter(Boolean)
        .join(' · ');
      if (when) lines.push(when);
      if (action.note) lines.push(action.note);
    } else if (action.type === 'update_event') {
      lines.push(tr(`Jadwal: ${action.targetTitle || action.title || '?'}`, `Event: ${action.targetTitle || action.title || '?'}`));
      if (action.newTitle) lines.push(tr(`Judul baru: ${action.newTitle}`, `New title: ${action.newTitle}`));
      const when = [action.date ? formatShortDate(action.date, language) : '', action.time || '']
        .filter(Boolean)
        .join(' · ');
      if (when) lines.push(when);
      if (action.note !== undefined && action.note !== '') lines.push(action.note);
    } else if (action.type === 'create_note') {
      if (action.title) lines.push(action.title);
      if (action.albumName) lines.push(`${tr('Album', 'Album')}: ${action.albumName}`);
      if (action.content) lines.push(action.content.slice(0, 90) + (action.content.length > 90 ? '…' : ''));
    } else if (action.type === 'update_note') {
      lines.push(tr(`Catatan: ${action.targetTitle || action.title || '?'}`, `Note: ${action.targetTitle || action.title || '?'}`));
      if (action.newTitle) lines.push(tr(`Judul baru: ${action.newTitle}`, `New title: ${action.newTitle}`));
      if (action.albumName) lines.push(`${tr('Album', 'Album')}: ${action.albumName}`);
      if (typeof action.pinned === 'boolean') lines.push(action.pinned ? tr('Sematkan catatan', 'Pin note') : tr('Lepas sematan', 'Unpin note'));
      if (action.content) lines.push(action.content.slice(0, 90) + (action.content.length > 90 ? '…' : ''));
    } else if (action.type === 'create_note_album' || action.type === 'create_photo_album') {
      if (action.name) lines.push(action.name);
      if (action.description) lines.push(action.description);
    } else if (action.type === 'create_link') {
      if (action.title) lines.push(action.title);
      if (action.url) lines.push(action.url);
      if (action.category) lines.push(action.category);
    } else if (action.type === 'update_link') {
      lines.push(tr(`Link: ${action.targetTitle || action.title || '?'}`, `Link: ${action.targetTitle || action.title || '?'}`));
      if (action.newTitle) lines.push(tr(`Judul baru: ${action.newTitle}`, `New title: ${action.newTitle}`));
      if (action.url) lines.push(action.url);
      if (action.category) lines.push(`${tr('Kategori', 'Category')}: ${action.category}`);
    } else if (action.type === 'create_movie') {
      const mType = action.mediaType === 'series' ? 'Series' : action.mediaType === 'anime' ? 'Anime' : 'Movie';
      lines.push(`${action.title || ''} (${mType})`);
      const details = [
        action.category || '',
        typeof action.rating === 'number' && action.rating > 0 ? `${action.rating}/10` : '',
        action.status || '',
        action.progress || '',
      ].filter(Boolean);
      if (details.length) lines.push(details.join(' · '));
    } else if (action.type === 'update_movie') {
      lines.push(tr(`Judul: ${action.targetTitle || action.title || '?'}`, `Title: ${action.targetTitle || action.title || '?'}`));
      if (action.newTitle) lines.push(tr(`Nama baru: ${action.newTitle}`, `New title: ${action.newTitle}`));
      const changes: string[] = [];
      if (typeof action.rating === 'number') changes.push(`Rating: ${action.rating}/10`);
      if (action.status) changes.push(`Status: ${action.status}`);
      if (action.progress) changes.push(`Progress: ${action.progress}`);
      if (action.category) changes.push(`${tr('Genre', 'Genre')}: ${action.category}`);
      if (action.year) changes.push(`${tr('Tahun', 'Year')}: ${action.year}`);
      if (changes.length) lines.push(changes.join(' · '));
      if (action.review) lines.push(action.review.slice(0, 90) + (action.review.length > 90 ? '…' : ''));
    } else if (action.type === 'save_calc') {
      lines.push(`${action.expression || ''} = ${action.result || ''}`);
    } else if (action.type === 'navigate' && action.tab) {
      lines.push(tr(`Buka tab ${action.tab}`, `Open ${action.tab} tab`));
    }
    return lines.filter(Boolean);
  }

  function getActionBadge(type: AiActionProposal['type']): string {
    switch (type) {
      case 'record_tx':
        return 'Savings';
      case 'create_pocket':
        return tr('Kantong Baru', 'New Pocket');
      case 'update_pocket':
        return tr('Update Kantong', 'Update Pocket');
      case 'create_event':
        return tr('Kalender', 'Calendar');
      case 'update_event':
        return tr('Update Jadwal', 'Update Event');
      case 'create_note':
        return 'Notepad';
      case 'update_note':
        return tr('Update Catatan', 'Update Note');
      case 'create_note_album':
        return tr('Album Catatan', 'Note Album');
      case 'create_photo_album':
        return tr('Album Foto', 'Photo Album');
      case 'create_link':
        return 'Links';
      case 'update_link':
        return tr('Update Link', 'Update Link');
      case 'create_movie':
        return 'Movies';
      case 'update_movie':
        return tr('Update Tontonan', 'Update Watchlist');
      case 'save_calc':
        return tr('Kalkulator', 'Calculator');
      case 'navigate':
        return tr('Navigasi', 'Navigate');
    }
  }

  const exampleLines = [
    tr('Catat keluar 45rb kopi dari Harian', 'Log 45k coffee expense from Daily'),
    tr('Transfer 200rb dari Gaji ke Harian', 'Transfer 200k from Salary to Daily'),
    tr('Ubah rating Frieren jadi 9.5', 'Change Frieren rating to 9.5'),
    tr('Tambah jadwal dokter besok jam 10', 'Add doctor appointment tomorrow at 10:00'),
  ];

  const canSend = (Boolean(input.trim()) || Boolean(attachment)) && !sending && !compressing;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label="Livechat Caminos AI"
          className="pop-card w-[calc(100vw-2.5rem)] sm:w-[395px] h-[560px] max-h-[80vh] overflow-hidden flex flex-col bg-[#FFFBF0]"
        >
          {/* Chat Header */}
          <div className="hero-purple-grid border-b-2 border-[#18122B] px-4 py-3 flex items-center justify-between text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#FFE05E] border-2 border-[#18122B] flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-[#18122B]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-extrabold text-sm leading-tight truncate">
                  Caminos AI
                </h2>
                <p className="text-[11px] text-white/90 truncate">
                  {tr('Sinkron akun Google · tambah & edit', 'Synced to Google account · add & edit')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  title={tr('Bersihkan chat', 'Clear chat')}
                  aria-label={tr('Bersihkan chat', 'Clear chat')}
                  onClick={() => setConfirmClear((v) => !v)}
                  className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 border border-white/40 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-label={tr('Tutup chat', 'Close chat')}
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-lg bg-white text-[#18122B] border-2 border-[#18122B] flex items-center justify-center hover:bg-[#FFE05E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Inline clear-history confirmation strip */}
          {confirmClear && (
            <div className="px-4 py-2.5 bg-[#FFE6DC] border-b-2 border-[#18122B] flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-extrabold text-[#9A2E14]">
                {tr('Hapus semua riwayat chat?', 'Clear all chat history?')}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="px-2.5 py-1 rounded-lg bg-[#9A2E14] text-white text-[11px] font-extrabold cursor-pointer"
                >
                  {tr('Ya, Hapus', 'Delete')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#18122B] text-[#18122B] text-[11px] font-bold cursor-pointer"
                >
                  {tr('Batal', 'Cancel')}
                </button>
              </div>
            </div>
          )}

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="space-y-3 pt-2">
                <div className="bg-white border-2 border-[#18122B] rounded-2xl rounded-tl-sm p-3.5 shadow-[0_2px_0_#18122B]">
                  <p className="text-sm font-bold text-[#18122B] mb-1">
                    {tr('Halo! Mau dibantu apa hari ini?', 'Hi! What can I help with today?')}
                  </p>
                  <p className="text-xs text-[#4F4863] leading-relaxed">
                    {tr(
                      'Obrolan otomatis tersimpan di akun Google kamu (ikut sinkron di HP & laptop). Bisa catat baru, edit data, atau kirim/paste foto struk & jadwal.',
                      'Chats sync automatically to your Google account across devices. Add new items, edit existing ones, or send/paste receipt & schedule photos.'
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="pop-btn w-full py-2.5 px-3 rounded-xl bg-[#DFF2FF] hover:bg-[#C9E9FF] text-[#18122B] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  {tr('Kirim Foto Struk / Jadwal / Poster', 'Send Receipt / Schedule / Poster Photo')}
                </button>

                {/* Non-clickable display examples */}
                <div className="px-3.5 py-2.5 rounded-xl border border-dashed border-[#18122B]/30 bg-white/60">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#4F4863] mb-1.5">
                    {tr('Contoh perintah', 'Example commands')}
                  </p>
                  <ul className="space-y-1 text-xs text-[#4F4863] list-disc list-inside select-text">
                    {exampleLines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="space-y-2">
                  <div className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[88%] px-3.5 py-2.5 text-sm leading-relaxed border-2 border-[#18122B] shadow-[0_2px_0_#18122B] whitespace-pre-wrap break-words ${
                        m.role === 'user'
                          ? 'bg-[#FFE05E] text-[#18122B] rounded-2xl rounded-tr-sm font-semibold'
                          : m.isError
                            ? 'bg-[#FFE6DC] text-[#9A2E14] rounded-2xl rounded-tl-sm font-semibold'
                            : 'bg-white text-[#18122B] rounded-2xl rounded-tl-sm'
                      }`}
                    >
                      {m.imageUrl ? (
                        <img
                          src={m.imageUrl}
                          alt={tr('Foto lampiran', 'Attached photo')}
                          className="w-full max-h-44 object-cover rounded-xl border-2 border-[#18122B] mb-2 bg-white"
                        />
                      ) : m.hadImage ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 mb-1.5 rounded-md bg-white/75 border border-[#18122B]/25 text-[10px] font-bold text-[#4F4863]">
                          <ImagePlus className="w-3 h-3" />
                          {tr('Foto terlampir', 'Photo attached')}
                        </span>
                      ) : null}
                      <div>{m.text}</div>
                    </div>
                  </div>

                  {/* Confirmation Action Cards */}
                  {m.actions && m.actions.length > 0 && (
                    <div className="space-y-2 pl-1 pr-2">
                      {m.actions.map((act) => {
                        const st = actionStates[act.id] || { status: 'pending' as ActionStatus };
                        const metaLines = getActionMetaLines(act);
                        const isDone = st.status === 'done';
                        const isCancelled = st.status === 'cancelled';
                        const isSaving = st.status === 'saving';
                        const isError = st.status === 'error';
                        const isUpdate = isUpdateAction(act.type);

                        return (
                          <div
                            key={act.id}
                            className={`rounded-2xl border-2 border-[#18122B] p-3 shadow-[0_2px_0_#18122B] transition-colors ${
                              isDone
                                ? 'bg-[#E0FAEE]'
                                : isCancelled
                                  ? 'bg-[#F2ECE0] opacity-75'
                                  : isError
                                    ? 'bg-[#FFE6DC]'
                                    : 'bg-white'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-6 h-6 rounded-lg border border-[#18122B] flex items-center justify-center shrink-0 ${
                                    isUpdate ? 'bg-[#ECE6FF]' : 'bg-[#FFF4C2]'
                                  }`}
                                >
                                  {renderActionIcon(act.type)}
                                </span>
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#4F4863] truncate">
                                  {getActionBadge(act.type)}
                                </span>
                              </div>
                              {isDone && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#4ADE9D] border border-[#18122B] text-[10px] font-extrabold text-[#18122B]">
                                  <Check className="w-3 h-3" />
                                  {act.type === 'navigate'
                                    ? tr('Dibuka', 'Opened')
                                    : isUpdate
                                      ? tr('Diperbarui', 'Updated')
                                      : tr('Tersimpan', 'Saved')}
                                </span>
                              )}
                              {isCancelled && (
                                <span className="px-2 py-0.5 rounded-md bg-white border border-[#18122B]/30 text-[10px] font-bold text-[#4F4863]">
                                  {tr('Dibatalkan', 'Cancelled')}
                                </span>
                              )}
                            </div>

                            <p className="text-xs font-extrabold text-[#18122B] mb-1">
                              {act.summary}
                            </p>

                            {metaLines.length > 0 && (
                              <div className="space-y-0.5 mb-2.5">
                                {metaLines.map((line, i) => (
                                  <p key={i} className="text-[11px] font-medium text-[#4F4863] break-words">
                                    {line}
                                  </p>
                                ))}
                              </div>
                            )}

                            {isError && st.error && (
                              <div className="flex items-start gap-1.5 text-[11px] font-bold text-[#9A2E14] mb-2">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>{st.error}</span>
                              </div>
                            )}

                            {!isDone && !isCancelled && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => void handleConfirmAction(m.id, act)}
                                  className="pop-btn flex-1 py-1.5 px-3 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F5] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                                >
                                  {isSaving ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5" />
                                  )}
                                  {act.type === 'navigate'
                                    ? tr('Buka', 'Open')
                                    : isError
                                      ? tr('Coba Lagi', 'Retry')
                                      : isUpdate
                                        ? tr('Terapkan', 'Apply')
                                        : tr('Simpan', 'Save')}
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleCancelAction(m.id, act.id)}
                                  className="pop-btn py-1.5 px-3 rounded-xl bg-white text-[#18122B] text-xs font-bold cursor-pointer disabled:opacity-60"
                                >
                                  {tr('Batal', 'Cancel')}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-white border-2 border-[#18122B] inline-flex items-center gap-2 text-xs font-bold text-[#4F4863]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6D4AFF]" />
                  {tr('Sedang memproses...', 'Processing...')}
                </div>
              </div>
            )}
          </div>

          {/* Attachment preview & errors */}
          {(attachment || compressing || imageError) && (
            <div className="px-3 pt-2.5 pb-1 bg-white border-t-2 border-[#18122B]/15 shrink-0">
              {compressing && (
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#4F4863]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6D4AFF]" />
                  {tr('Menyiapkan foto...', 'Preparing photo...')}
                </div>
              )}
              {imageError && (
                <p className="text-[11px] font-bold text-[#9A2E14]">{imageError}</p>
              )}
              {attachment && (
                <div className="inline-flex items-center gap-2.5 p-1.5 pr-2.5 rounded-xl bg-[#FFFBF0] border-2 border-[#18122B]">
                  <img
                    src={attachment.dataUrl}
                    alt={tr('Pratinjau foto', 'Photo preview')}
                    className="w-11 h-11 rounded-lg object-cover border border-[#18122B]"
                  />
                  <div className="text-[11px] font-bold text-[#18122B]">
                    <p>{tr('Foto siap dikirim', 'Photo ready')}</p>
                    <p className="text-[10px] font-medium text-[#4F4863]">
                      {tr('Tambah pesan atau langsung kirim', 'Add a note or send now')}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={tr('Hapus foto', 'Remove photo')}
                    onClick={() => setAttachment(null)}
                    className="w-6 h-6 rounded-md border border-[#18122B] bg-white hover:bg-[#FFE6DC] flex items-center justify-center text-[#18122B] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t-2 border-[#18122B] bg-white flex items-center gap-2 shrink-0"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={sending || compressing}
              aria-label={tr('Lampirkan foto', 'Attach photo')}
              title={tr('Kirim foto (atau tempel Ctrl+V)', 'Send photo (or paste Ctrl+V)')}
              onClick={() => fileInputRef.current?.click()}
              className="pop-btn w-10 h-10 rounded-xl bg-[#FFF4C2] hover:bg-[#FFE05E] text-[#18122B] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={handlePaste}
              placeholder={
                attachment
                  ? tr('Tulis instruksi (opsional)...', 'Add instruction (optional)...')
                  : tr('Ketik atau paste foto...', 'Type or paste a photo...')
              }
              maxLength={2000}
              disabled={sending}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border-2 border-[#18122B] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D4AFF] disabled:opacity-60"
            />
            <button
              type="submit"
              aria-label={tr('Kirim pesan', 'Send message')}
              disabled={!canSend}
              className="pop-btn w-10 h-10 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F5] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}

      {/* Floating trigger button */}
      <button
        type="button"
        aria-label={open ? tr('Tutup livechat AI', 'Close AI chat') : tr('Buka livechat Caminos AI', 'Open Caminos AI chat')}
        onClick={() => setOpen((v) => !v)}
        className="pop-btn h-14 px-5 rounded-full bg-[#6D4AFF] hover:bg-[#5B38F5] text-white font-display font-extrabold text-sm inline-flex items-center gap-2.5 cursor-pointer"
      >
        {open ? (
          <X className="w-5 h-5" />
        ) : (
          <span className="w-7 h-7 rounded-full bg-[#FFE05E] border border-[#18122B] flex items-center justify-center">
            <MessageCircle className="w-4 h-4 text-[#18122B]" />
          </span>
        )}
        <span>{open ? tr('Tutup', 'Close') : 'Caminos AI'}</span>
      </button>
    </div>
  );
}
