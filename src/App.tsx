import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore';
import {
  LogOut,
  X,
  Compass,
  Loader2,
  Search,
  Settings,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  evaluateMathExpression,
  formatCalcResult,
  formatRupiah,
  makeSafeId,
  normalizeWebUrl,
  toDateKey,
} from './lib/helpers';
import {
  LIMITS,
  type AccentColor,
  type AiActionProposal,
  type AppTab,
  type CalcHistoryItem,
  type CalendarEvent,
  type MediaType,
  type MovieItem,
  type MovieStatus,
  type NoteAlbum,
  type NoteColor,
  type NoteItem,
  type PhotoAlbum,
  type PhotoItem,
  type SavedLink,
  type SavingsPocket,
  type SavingsTransaction,
  type TxType,
} from './types';
import { AuthGate } from './components/AuthGate';
import { HomeView } from './components/HomeView';
import { PhotosView } from './components/PhotosView';
import { SavingsView } from './components/SavingsView';
import { CalendarView } from './components/CalendarView';
import { CalculatorView } from './components/CalculatorView';
import { NotepadView } from './components/NotepadView';
import { LinksView } from './components/LinksView';
import { MoviesView } from './components/MoviesView';
import { RatesView } from './components/RatesView';
import { FloatingChat } from './components/FloatingChat';
import { SettingsView } from './components/SettingsView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { usePreferences } from './lib/preferences';

const PHOTO_PAGE_SIZE = 36;

export default function App() {
  const {
    language,
    theme,
    navOrder,
    prefsVersion,
    hydratePreferences,
    tr,
  } = usePreferences();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [albums, setAlbums] = useState<PhotoAlbum[]>([]);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [totalPhotosCount, setTotalPhotosCount] = useState(0);
  const [hasMorePhotos, setHasMorePhotos] = useState(false);
  const [loadingMorePhotos, setLoadingMorePhotos] = useState(false);
  const lastPhotoDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const photosOrderSupportedRef = useRef(true);
  const prefDocExistsRef = useRef(false);
  const prefHydratedUidRef = useRef<string | null>(null);
  const lastSavedPrefsVersionRef = useRef(0);
  const currentPrefsRef = useRef({ language, theme, navOrder });
  const [pockets, setPockets] = useState<SavingsPocket[]>([]);
  const [transactions, setTransactions] = useState<SavingsTransaction[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [calcHistory, setCalcHistory] = useState<CalcHistoryItem[]>([]);
  const [noteAlbums, setNoteAlbums] = useState<NoteAlbum[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [links, setLinks] = useState<SavedLink[]>([]);
  const [movies, setMovies] = useState<MovieItem[]>([]);

  useEffect(() => {
    currentPrefsRef.current = { language, theme, navOrder };
  }, [language, theme, navOrder]);

  const navItems: { id: AppTab; label: string }[] = useMemo(() => {
    const labels: Record<(typeof navOrder)[number], string> = {
      home: tr('Beranda', 'Home'),
      photos: tr('Foto', 'Photos'),
      savings: tr('Savings', 'Savings'),
      calendar: tr('Kalender', 'Calendar'),
      calculator: tr('Kalkulator', 'Calculator'),
      notepad: tr('Notepad', 'Notepad'),
      links: tr('Links', 'Links'),
      movies: tr('Movies', 'Movies'),
      rates: tr('Kurs', 'Rates'),
    };
    return navOrder.map((id) => ({ id, label: labels[id] }));
  }, [navOrder, tr]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) return;
    function handleGlobalKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
          return;
        }
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [user]);

  const loadUserData = useCallback(async (uid: string, displayName: string) => {
    setDataLoading(true);
    try {
      // Ensure root profile document exists
      const profileRef = doc(db, 'users', uid);
      let profileExists = false;
      try {
        const snap = await getDoc(profileRef);
        profileExists = snap.exists();
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }
      if (!profileExists) {
        try {
          await setDoc(profileRef, {
            ownerId: uid,
            displayName: (displayName || 'Pengguna Caminos').slice(0, 80),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
        }
      }

      // Load or bootstrap synced display preferences (language, theme, navbar order)
      const prefRef = doc(db, 'users', uid, 'preferences', 'default');
      try {
        const prefSnap = await getDoc(prefRef);
        if (prefSnap.exists()) {
          prefDocExistsRef.current = true;
          const pData = prefSnap.data() as {
            language?: 'id' | 'en';
            theme?: 'classic' | 'pink';
            navOrder?: unknown;
          };
          hydratePreferences({
            language: pData.language,
            theme: pData.theme,
            navOrder: pData.navOrder,
          });
        } else {
          prefDocExistsRef.current = false;
          const localPrefs = currentPrefsRef.current;
          await setDoc(prefRef, {
            ownerId: uid,
            language: localPrefs.language,
            theme: localPrefs.theme,
            navOrder: localPrefs.navOrder,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          prefDocExistsRef.current = true;
        }
        prefHydratedUidRef.current = uid;
      } catch {
        // Non-fatal: fall back to localStorage preferences
      }

      const fetchCol = async <T extends { id: string }>(
        subName: string,
        maxItems: number
      ): Promise<T[]> => {
        const colPath = `users/${uid}/${subName}`;
        try {
          const q = query(
            collection(db, colPath),
            where('ownerId', '==', uid),
            limit(maxItems)
          );
          const snap = await getDocs(q);
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, colPath);
        }
      };

      const fetchInitialPhotos = async (): Promise<{
        items: PhotoItem[];
        totalCount: number;
        hasMore: boolean;
      }> => {
        const photosPath = `users/${uid}/photos`;
        const photosCol = collection(db, photosPath);
        let serverTotal = -1;
        try {
          const countSnap = await getCountFromServer(
            query(photosCol, where('ownerId', '==', uid))
          );
          serverTotal = countSnap.data().count;
        } catch {
          serverTotal = -1;
        }

        try {
          const pagedQ = query(
            photosCol,
            where('ownerId', '==', uid),
            orderBy('createdAt', 'desc'),
            limit(PHOTO_PAGE_SIZE)
          );
          const snap = await getDocs(pagedQ);
          photosOrderSupportedRef.current = true;
          lastPhotoDocRef.current = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
          const items = snap.docs.map(
            (d) => ({ id: d.id, ...(d.data() as Omit<PhotoItem, 'id'>) }) as PhotoItem
          );
          const total = serverTotal >= 0 ? serverTotal : items.length;
          return {
            items,
            totalCount: total,
            hasMore: snap.docs.length === PHOTO_PAGE_SIZE && (serverTotal < 0 || items.length < serverTotal),
          };
        } catch {
          // Graceful fallback if composite index isn't present
          photosOrderSupportedRef.current = false;
          lastPhotoDocRef.current = null;
          const fallbackItems = await fetchCol<PhotoItem>('photos', 200);
          return {
            items: fallbackItems,
            totalCount: serverTotal >= 0 ? serverTotal : fallbackItems.length,
            hasMore: false,
          };
        }
      };

      const [
        loadedAlbums,
        loadedPhotosBundle,
        loadedPockets,
        loadedTx,
        loadedEvents,
        loadedCalc,
        loadedNoteAlbums,
        loadedNotes,
        loadedLinks,
        loadedMovies,
      ] = await Promise.all([
        fetchCol<PhotoAlbum>('albums', 120),
        fetchInitialPhotos(),
        fetchCol<SavingsPocket>('pockets', 40),
        fetchCol<SavingsTransaction>('pocketTx', 80),
        fetchCol<CalendarEvent>('events', 100),
        fetchCol<CalcHistoryItem>('calcHistory', 40),
        fetchCol<NoteAlbum>('noteAlbums', 40),
        fetchCol<NoteItem>('notes', 60),
        fetchCol<SavedLink>('links', 80),
        fetchCol<MovieItem>('movies', 80),
      ]);

      const sortByTime = <T extends { createdAt?: Timestamp | null }>(items: T[]) =>
        [...items].sort((a, b) => {
          const ta = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });

      setAlbums(sortByTime(loadedAlbums));
      setPhotos(sortByTime(loadedPhotosBundle.items));
      setTotalPhotosCount(loadedPhotosBundle.totalCount);
      setHasMorePhotos(loadedPhotosBundle.hasMore);
      setPockets(sortByTime(loadedPockets));
      setTransactions(sortByTime(loadedTx));
      setEvents(loadedEvents);
      setCalcHistory(sortByTime(loadedCalc));
      setNoteAlbums(sortByTime(loadedNoteAlbums));
      setNotes(sortByTime(loadedNotes));
      setLinks(sortByTime(loadedLinks));
      setMovies(sortByTime(loadedMovies));
    } finally {
      setDataLoading(false);
    }
  }, [hydratePreferences]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      prefDocExistsRef.current = false;
      prefHydratedUidRef.current = null;
      lastPhotoDocRef.current = null;
      setAlbums([]);
      setPhotos([]);
      setTotalPhotosCount(0);
      setHasMorePhotos(false);
      setPockets([]);
      setTransactions([]);
      setEvents([]);
      setCalcHistory([]);
      setNoteAlbums([]);
      setNotes([]);
      setLinks([]);
      setMovies([]);
      return;
    }
    void loadUserData(user.uid, user.displayName || user.email || 'Pengguna');
  }, [authReady, user, loadUserData]);

  // Debounced sync of user preference edits (language, theme, navbar order) to Firestore
  useEffect(() => {
    const activeUid = user?.uid;
    if (!activeUid || prefHydratedUidRef.current !== activeUid) return;
    if (prefsVersion === lastSavedPrefsVersionRef.current) return;

    const timer = window.setTimeout(() => {
      const prefRef = doc(db, 'users', activeUid, 'preferences', 'default');
      lastSavedPrefsVersionRef.current = prefsVersion;
      if (prefDocExistsRef.current) {
        void updateDoc(prefRef, {
          language,
          theme,
          navOrder,
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // Non-fatal offline error
        });
      } else {
        void setDoc(prefRef, {
          ownerId: activeUid,
          language,
          theme,
          navOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
          .then(() => {
            prefDocExistsRef.current = true;
          })
          .catch(() => {
            // Non-fatal offline error
          });
      }
    }, 700);

    return () => window.clearTimeout(timer);
  }, [user?.uid, language, theme, navOrder, prefsVersion]);

  async function handleSignIn() {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOutUser();
    setSearchOpen(false);
    setActiveTab('home');
  }

  const uid = user?.uid || '';

  // --- Albums & Photos ---
  async function handleCreateAlbum(payload: { name: string; color: AccentColor; description: string }) {
    if (!uid) return;
    const id = makeSafeId('alb');
    const path = `users/${uid}/albums/${id}`;
    const docData = {
      ownerId: uid,
      name: payload.name,
      color: payload.color,
      description: payload.description,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, path), docData);
      setAlbums((prev) => [{ id, ownerId: uid, ...payload }, ...prev]);
      showToast(tr('Album berhasil dibuat', 'Album created'));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleUpdateAlbum(id: string, payload: { name: string; color: AccentColor; description: string }) {
    if (!uid) return;
    const path = `users/${uid}/albums/${id}`;
    try {
      await updateDoc(doc(db, path), { ...payload, updatedAt: serverTimestamp() });
      setAlbums((prev) => prev.map((a) => (a.id === id ? { ...a, ...payload } : a)));
      showToast(tr('Album diperbarui', 'Album updated'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteAlbum(id: string) {
    if (!uid) return;
    const albumPath = `users/${uid}/albums/${id}`;
    try {
      const batch = writeBatch(db);
      const affected = photos.filter((p) => p.albumId === id);
      affected.forEach((p) => {
        batch.update(doc(db, `users/${uid}/photos/${p.id}`), {
          albumId: '',
          updatedAt: serverTimestamp(),
        });
      });
      batch.delete(doc(db, albumPath));
      await batch.commit();
      setPhotos((prev) => prev.map((p) => (p.albumId === id ? { ...p, albumId: '' } : p)));
      setAlbums((prev) => prev.filter((a) => a.id !== id));
      showToast(tr('Album dihapus (foto dipindah ke Tanpa Album)', 'Album deleted (photos moved to No Album)'));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, albumPath);
    }
  }

  async function handleCreatePhoto(payload: {
    albumId: string;
    title: string;
    caption: string;
    imageUrl: string;
  }) {
    if (!uid) return;
    const id = makeSafeId('pho');
    const path = `users/${uid}/photos/${id}`;
    try {
      await setDoc(doc(db, path), {
        ownerId: uid,
        albumId: payload.albumId,
        title: payload.title,
        caption: payload.caption,
        imageUrl: payload.imageUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPhotos((prev) => [{ id, ownerId: uid, ...payload }, ...prev]);
      setTotalPhotosCount((c) => c + 1);
      showToast(tr('Foto tersimpan', 'Photo saved'));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleLoadMorePhotos() {
    if (!uid || !photosOrderSupportedRef.current || !lastPhotoDocRef.current || loadingMorePhotos) {
      return;
    }
    setLoadingMorePhotos(true);
    const photosPath = `users/${uid}/photos`;
    try {
      const nextQ = query(
        collection(db, photosPath),
        where('ownerId', '==', uid),
        orderBy('createdAt', 'desc'),
        startAfter(lastPhotoDocRef.current),
        limit(PHOTO_PAGE_SIZE)
      );
      const snap = await getDocs(nextQ);
      lastPhotoDocRef.current = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
      const more = snap.docs.map(
        (d) => ({ id: d.id, ...(d.data() as Omit<PhotoItem, 'id'>) }) as PhotoItem
      );
      setPhotos((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const merged = [...prev, ...more.filter((p) => !seen.has(p.id))];
        setHasMorePhotos(snap.docs.length === PHOTO_PAGE_SIZE && merged.length < totalPhotosCount);
        return merged;
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, photosPath);
    } finally {
      setLoadingMorePhotos(false);
    }
  }

  async function handleUpdatePhoto(id: string, payload: { albumId: string; title: string; caption: string }) {
    if (!uid) return;
    const path = `users/${uid}/photos/${id}`;
    try {
      await updateDoc(doc(db, path), {
        albumId: payload.albumId,
        title: payload.title,
        caption: payload.caption,
        updatedAt: serverTimestamp(),
      });
      setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, ...payload } : p)));
      showToast(tr('Detail foto disimpan', 'Photo details saved'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleDeletePhoto(id: string) {
    if (!uid) return;
    const path = `users/${uid}/photos/${id}`;
    try {
      await deleteDoc(doc(db, path));
      setPhotos((prev) => prev.filter((p) => p.id !== id));
      setTotalPhotosCount((c) => Math.max(0, c - 1));
      showToast(tr('Foto dihapus', 'Photo deleted'));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Savings Pockets & Transactions ---
  async function handleCreatePocket(payload: { name: string; color: AccentColor; target: number }) {
    if (!uid) return;
    const id = makeSafeId('pkt');
    const path = `users/${uid}/pockets/${id}`;
    try {
      await setDoc(doc(db, path), {
        ownerId: uid,
        name: payload.name,
        color: payload.color,
        balance: 0,
        target: payload.target,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPockets((prev) => [{ id, ownerId: uid, balance: 0, ...payload }, ...prev]);
      showToast(tr('Kantong tabungan dibuat', 'Savings pocket created'));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleUpdatePocket(id: string, payload: { name: string; color: AccentColor; target: number }) {
    if (!uid) return;
    const path = `users/${uid}/pockets/${id}`;
    try {
      await updateDoc(doc(db, path), { ...payload, updatedAt: serverTimestamp() });
      setPockets((prev) => prev.map((p) => (p.id === id ? { ...p, ...payload } : p)));
      showToast(tr('Kantong diperbarui', 'Pocket updated'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleDeletePocket(id: string) {
    if (!uid) return;
    const path = `users/${uid}/pockets/${id}`;
    try {
      await deleteDoc(doc(db, path));
      setPockets((prev) => prev.filter((p) => p.id !== id));
      showToast(tr('Kantong dihapus', 'Pocket deleted'));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  async function handleRecordTx(payload: {
    pocketId: string;
    targetPocketId?: string;
    type: TxType;
    category?: string;
    amount: number;
    note: string;
  }) {
    if (!uid) return;
    const sourcePocket = pockets.find((p) => p.id === payload.pocketId);
    if (!sourcePocket) {
      throw new Error(tr('Kantong asal tidak ditemukan.', 'Source pocket not found.'));
    }

    const cleanAmount = Math.round(payload.amount);
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0 || cleanAmount > LIMITS.POCKET_MAX_AMOUNT) {
      throw new Error(tr('Nominal tidak valid.', 'Invalid amount.'));
    }

    const cleanCategory = (payload.category || '').trim().slice(0, LIMITS.TX_CATEGORY);
    const cleanNote = (payload.note || '').trim().slice(0, LIMITS.TX_NOTE);
    const isTransfer = payload.type === 'transfer';

    let targetPocket: SavingsPocket | undefined;
    if (isTransfer) {
      if (!payload.targetPocketId || payload.targetPocketId === payload.pocketId) {
        throw new Error(tr('Pilih kantong tujuan yang berbeda.', 'Choose a different destination pocket.'));
      }
      targetPocket = pockets.find((p) => p.id === payload.targetPocketId);
      if (!targetPocket) {
        throw new Error(tr('Kantong tujuan tidak ditemukan.', 'Destination pocket not found.'));
      }
      if (cleanAmount > sourcePocket.balance) {
        throw new Error(tr('Saldo di kantong asal tidak cukup.', 'Insufficient balance in source pocket.'));
      }
    } else if (payload.type === 'withdraw' && cleanAmount > sourcePocket.balance) {
      throw new Error(tr('Saldo di kantong ini tidak cukup.', 'Insufficient balance in this pocket.'));
    }

    const nextSourceBalance =
      payload.type === 'deposit'
        ? Math.min(LIMITS.POCKET_MAX_AMOUNT, sourcePocket.balance + cleanAmount)
        : Math.max(0, sourcePocket.balance - cleanAmount);

    const nextTargetBalance = targetPocket
      ? Math.min(LIMITS.POCKET_MAX_AMOUNT, targetPocket.balance + cleanAmount)
      : 0;

    const txId = makeSafeId('ptx');
    const txPath = `users/${uid}/pocketTx/${txId}`;
    const sourcePath = `users/${uid}/pockets/${sourcePocket.id}`;
    const targetPocketIdValue = isTransfer && targetPocket ? targetPocket.id : '';

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, txPath), {
        ownerId: uid,
        pocketId: sourcePocket.id,
        targetPocketId: targetPocketIdValue,
        type: payload.type,
        category: isTransfer ? 'transfer' : cleanCategory,
        amount: cleanAmount,
        note: cleanNote,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, sourcePath), {
        balance: nextSourceBalance,
        updatedAt: serverTimestamp(),
      });
      if (isTransfer && targetPocket) {
        batch.update(doc(db, `users/${uid}/pockets/${targetPocket.id}`), {
          balance: nextTargetBalance,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();

      setPockets((prev) =>
        prev.map((p) => {
          if (p.id === sourcePocket.id) return { ...p, balance: nextSourceBalance };
          if (isTransfer && targetPocket && p.id === targetPocket.id) {
            return { ...p, balance: nextTargetBalance };
          }
          return p;
        })
      );
      setTransactions((prev) => [
        {
          id: txId,
          ownerId: uid,
          pocketId: sourcePocket.id,
          targetPocketId: targetPocketIdValue,
          type: payload.type,
          category: isTransfer ? 'transfer' : cleanCategory,
          amount: cleanAmount,
          note: cleanNote,
        },
        ...prev,
      ]);
      showToast(
        isTransfer
          ? tr('Transfer berhasil tercatat', 'Transfer recorded')
          : payload.type === 'deposit'
            ? tr('Uang masuk tercatat', 'Income recorded')
            : tr('Pengeluaran tercatat', 'Expense recorded')
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, txPath);
    }
  }

  async function handleDeleteTx(tx: SavingsTransaction) {
    if (!uid) return;
    const txPath = `users/${uid}/pocketTx/${tx.id}`;
    const sourcePocket = pockets.find((p) => p.id === tx.pocketId);
    const targetPocket = tx.targetPocketId ? pockets.find((p) => p.id === tx.targetPocketId) : undefined;

    const updatedBalances = new Map<string, number>();
    if (tx.type === 'transfer') {
      if (sourcePocket) {
        updatedBalances.set(
          sourcePocket.id,
          Math.min(LIMITS.POCKET_MAX_AMOUNT, sourcePocket.balance + tx.amount)
        );
      }
      if (targetPocket) {
        updatedBalances.set(targetPocket.id, Math.max(0, targetPocket.balance - tx.amount));
      }
    } else if (sourcePocket) {
      const rolled =
        tx.type === 'deposit'
          ? Math.max(0, sourcePocket.balance - tx.amount)
          : Math.min(LIMITS.POCKET_MAX_AMOUNT, sourcePocket.balance + tx.amount);
      updatedBalances.set(sourcePocket.id, rolled);
    }

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, txPath));
      updatedBalances.forEach((nextBal, pId) => {
        batch.update(doc(db, `users/${uid}/pockets/${pId}`), {
          balance: nextBal,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();

      setPockets((prev) =>
        prev.map((p) => (updatedBalances.has(p.id) ? { ...p, balance: updatedBalances.get(p.id)! } : p))
      );
      setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
      showToast(tr('Transaksi dihapus & saldo dikembalikan', 'Transaction deleted & balance restored'));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, txPath);
    }
  }

  // --- Calendar Events ---
  async function handleCreateEvent(payload: {
    title: string;
    date: string;
    time: string;
    color: AccentColor;
    note: string;
  }) {
    if (!uid) return;
    const id = makeSafeId('evt');
    const path = `users/${uid}/events/${id}`;
    try {
      await setDoc(doc(db, path), {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setEvents((prev) => [...prev, { id, ownerId: uid, ...payload }]);
      showToast(tr('Jadwal ditambahkan', 'Event added'));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleUpdateEvent(
    id: string,
    payload: { title: string; date: string; time: string; color: AccentColor; note: string }
  ) {
    if (!uid) return;
    const path = `users/${uid}/events/${id}`;
    try {
      await updateDoc(doc(db, path), { ...payload, updatedAt: serverTimestamp() });
      setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, ...payload } : e)));
      showToast(tr('Jadwal diperbarui', 'Event updated'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteEvent(id: string) {
    if (!uid) return;
    const path = `users/${uid}/events/${id}`;
    try {
      await deleteDoc(doc(db, path));
      setEvents((prev) => prev.filter((e) => e.id !== id));
      showToast(tr('Jadwal dihapus', 'Event deleted'));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Calculator History ---
  async function handleSaveCalcHistory(expression: string, result: string) {
    if (!uid) return;
    const id = makeSafeId('clc');
    const path = `users/${uid}/calcHistory/${id}`;
    try {
      await setDoc(doc(db, path), {
        ownerId: uid,
        expression: expression.slice(0, 120),
        result: result.slice(0, 64),
        createdAt: serverTimestamp(),
      });
      setCalcHistory((prev) => [
        { id, ownerId: uid, expression: expression.slice(0, 120), result: result.slice(0, 64) },
        ...prev,
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleDeleteCalcHistory(id: string) {
    if (!uid) return;
    const path = `users/${uid}/calcHistory/${id}`;
    try {
      await deleteDoc(doc(db, path));
      setCalcHistory((prev) => prev.filter((h) => h.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Notepad Albums & Notes ---
  async function handleCreateNoteAlbum(payload: { name: string; color: AccentColor; description: string }) {
    if (!uid) return;
    const id = makeSafeId('nalb');
    const path = `users/${uid}/noteAlbums/${id}`;
    try {
      await setDoc(doc(db, path), {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNoteAlbums((prev) => [{ id, ownerId: uid, ...payload }, ...prev]);
      showToast(tr('Album catatan dibuat', 'Note album created'));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleUpdateNoteAlbum(id: string, payload: { name: string; color: AccentColor; description: string }) {
    if (!uid) return;
    const path = `users/${uid}/noteAlbums/${id}`;
    try {
      await updateDoc(doc(db, path), { ...payload, updatedAt: serverTimestamp() });
      setNoteAlbums((prev) => prev.map((a) => (a.id === id ? { ...a, ...payload } : a)));
      showToast(tr('Album catatan diperbarui', 'Note album updated'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteNoteAlbum(id: string) {
    if (!uid) return;
    const albumPath = `users/${uid}/noteAlbums/${id}`;
    try {
      const batch = writeBatch(db);
      const affected = notes.filter((n) => n.albumId === id);
      affected.forEach((n) => {
        batch.update(doc(db, `users/${uid}/notes/${n.id}`), {
          albumId: '',
          updatedAt: serverTimestamp(),
        });
      });
      batch.delete(doc(db, albumPath));
      await batch.commit();
      setNotes((prev) => prev.map((n) => (n.albumId === id ? { ...n, albumId: '' } : n)));
      setNoteAlbums((prev) => prev.filter((a) => a.id !== id));
      showToast(tr('Album catatan dihapus', 'Note album deleted'));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, albumPath);
    }
  }

  async function handleCreateNote(payload: {
    albumId: string;
    title: string;
    content: string;
    color: NoteColor;
    pinned: boolean;
  }): Promise<NoteItem> {
    const id = makeSafeId('not');
    const path = `users/${uid}/notes/${id}`;
    try {
      await setDoc(doc(db, path), {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const item: NoteItem = { id, ownerId: uid, ...payload };
      setNotes((prev) => [item, ...prev]);
      showToast(tr('Catatan tersimpan', 'Note saved'));
      return item;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleUpdateNote(
    id: string,
    payload: { albumId: string; title: string; content: string; color: NoteColor; pinned: boolean }
  ) {
    if (!uid) return;
    const path = `users/${uid}/notes/${id}`;
    try {
      await updateDoc(doc(db, path), { ...payload, updatedAt: serverTimestamp() });
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...payload } : n)));
      showToast(tr('Catatan diperbarui', 'Note updated'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleTogglePin(id: string, pinned: boolean) {
    if (!uid) return;
    const path = `users/${uid}/notes/${id}`;
    const target = notes.find((n) => n.id === id);
    const needsAlbumBackfill = target && target.albumId === undefined;
    try {
      await updateDoc(doc(db, path), {
        pinned,
        ...(needsAlbumBackfill ? { albumId: '' } : {}),
        updatedAt: serverTimestamp(),
      });
      setNotes((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, pinned, ...(needsAlbumBackfill ? { albumId: '' } : {}) } : n
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteNote(id: string) {
    if (!uid) return;
    const path = `users/${uid}/notes/${id}`;
    try {
      await deleteDoc(doc(db, path));
      setNotes((prev) => prev.filter((n) => n.id !== id));
      showToast(tr('Catatan dihapus', 'Note deleted'));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Saved Links ---
  async function handleCreateLink(payload: { title: string; url: string; category: string; note: string }) {
    if (!uid) return;
    const id = makeSafeId('lnk');
    const path = `users/${uid}/links/${id}`;
    try {
      await setDoc(doc(db, path), {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLinks((prev) => [{ id, ownerId: uid, ...payload }, ...prev]);
      showToast(tr('Link tersimpan', 'Link saved'));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleUpdateLink(
    id: string,
    payload: { title: string; url: string; category: string; note: string }
  ) {
    if (!uid) return;
    const path = `users/${uid}/links/${id}`;
    try {
      await updateDoc(doc(db, path), { ...payload, updatedAt: serverTimestamp() });
      setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, ...payload } : l)));
      showToast(tr('Link diperbarui', 'Link updated'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteLink(id: string) {
    if (!uid) return;
    const path = `users/${uid}/links/${id}`;
    try {
      await deleteDoc(doc(db, path));
      setLinks((prev) => prev.filter((l) => l.id !== id));
      showToast(tr('Link dihapus', 'Link deleted'));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // --- Movies, Series & Anime ---
  async function handleCreateMovie(payload: {
    title: string;
    category: string;
    rating: number;
    status: MovieStatus;
    year: string;
    review: string;
    posterUrl: string;
    mediaType: MediaType;
    progress: string;
  }) {
    if (!uid) return;
    const id = makeSafeId('mov');
    const path = `users/${uid}/movies/${id}`;
    try {
      await setDoc(doc(db, path), {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMovies((prev) => [{ id, ownerId: uid, ...payload }, ...prev]);
      showToast(tr('Berhasil ditambahkan', 'Added successfully'));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleUpdateMovie(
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
  ) {
    if (!uid) return;
    const path = `users/${uid}/movies/${id}`;
    try {
      await updateDoc(doc(db, path), { ...payload, updatedAt: serverTimestamp() });
      setMovies((prev) => prev.map((m) => (m.id === id ? { ...m, ...payload } : m)));
      showToast(tr('Berhasil diperbarui', 'Updated successfully'));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteMovie(id: string) {
    if (!uid) return;
    const path = `users/${uid}/movies/${id}`;
    try {
      await deleteDoc(doc(db, path));
      setMovies((prev) => prev.filter((m) => m.id !== id));
      showToast(tr('Judul dihapus', 'Title deleted'));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  const totalSavings = useMemo(
    () => pockets.reduce((sum, p) => sum + (Number(p.balance) || 0), 0),
    [pockets]
  );

  const nextEvent = useMemo(() => {
    const today = toDateKey(new Date());
    const upcoming = events
      .filter((e) => e.date >= today)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    return upcoming[0] || null;
  }, [events]);

  const validAccentColors: AccentColor[] = ['purple', 'yellow', 'sky', 'mint', 'pink', 'coral'];
  const validNoteColors: NoteColor[] = ['white', 'yellow', 'purple', 'sky', 'mint', 'pink'];

  function pickAccent(raw?: string, fallback: AccentColor = 'yellow'): AccentColor {
    return raw && validAccentColors.includes(raw as AccentColor) ? (raw as AccentColor) : fallback;
  }

  function pickNoteColor(raw?: string): NoteColor {
    return raw && validNoteColors.includes(raw as NoteColor) ? (raw as NoteColor) : 'white';
  }

  function findByName<T extends { name: string }>(items: T[], queryName?: string): T | undefined {
    const q = (queryName || '').trim().toLowerCase();
    if (!q) return undefined;
    return (
      items.find((i) => i.name.toLowerCase() === q) ||
      items.find((i) => i.name.toLowerCase().includes(q) || q.includes(i.name.toLowerCase()))
    );
  }

  function findByTitle<T extends { title: string }>(items: T[], queryTitle?: string): T | undefined {
    const q = (queryTitle || '').trim().toLowerCase();
    if (!q) return undefined;
    return (
      items.find((i) => i.title.toLowerCase() === q) ||
      items.find((i) => i.title.toLowerCase().includes(q) || q.includes(i.title.toLowerCase()))
    );
  }

  async function handleExecuteAiAction(action: AiActionProposal) {
    if (!uid && action.type !== 'navigate') {
      throw new Error(tr('Silakan masuk terlebih dahulu.', 'Please sign in first.'));
    }

    switch (action.type) {
      case 'record_tx': {
        const txType: TxType =
          action.txType === 'deposit' || action.txType === 'withdraw' || action.txType === 'transfer'
            ? action.txType
            : 'withdraw';
        const src = findByName(pockets, action.pocketName);
        if (!src) {
          throw new Error(
            tr(
              `Kantong "${action.pocketName || '?'}" tidak ditemukan. Buat kantongnya dulu atau sebut nama yang sesuai.`,
              `Pocket "${action.pocketName || '?'}" not found. Create it first or use an existing pocket name.`
            )
          );
        }
        let targetId = '';
        if (txType === 'transfer') {
          const dst = findByName(pockets, action.targetPocketName);
          if (!dst) {
            throw new Error(
              tr(
                `Kantong tujuan "${action.targetPocketName || '?'}" tidak ditemukan.`,
                `Destination pocket "${action.targetPocketName || '?'}" not found.`
              )
            );
          }
          targetId = dst.id;
        }
        await handleRecordTx({
          pocketId: src.id,
          targetPocketId: targetId,
          type: txType,
          category: (action.category || '').slice(0, LIMITS.TX_CATEGORY),
          amount: Math.round(Number(action.amount) || 0),
          note: (action.note || action.summary || '').slice(0, LIMITS.TX_NOTE),
        });
        break;
      }

      case 'create_pocket': {
        const cleanName = (action.name || action.title || '').trim().slice(0, LIMITS.POCKET_NAME);
        if (!cleanName) throw new Error(tr('Nama kantong kosong.', 'Pocket name is empty.'));
        await handleCreatePocket({
          name: cleanName,
          color: pickAccent(action.color, 'yellow'),
          target: Math.max(0, Math.min(LIMITS.POCKET_MAX_AMOUNT, Math.round(Number(action.target) || 0))),
        });
        break;
      }

      case 'update_pocket': {
        const existing = findByName(pockets, action.pocketName || action.targetTitle);
        if (!existing) {
          throw new Error(
            tr(
              `Kantong "${action.pocketName || action.targetTitle || '?'}" tidak ditemukan.`,
              `Pocket "${action.pocketName || action.targetTitle || '?'}" not found.`
            )
          );
        }
        await handleUpdatePocket(existing.id, {
          name: (action.name || action.newTitle || existing.name).trim().slice(0, LIMITS.POCKET_NAME),
          color: action.color ? pickAccent(action.color, existing.color) : existing.color,
          target:
            typeof action.target === 'number'
              ? Math.max(0, Math.min(LIMITS.POCKET_MAX_AMOUNT, Math.round(action.target)))
              : existing.target,
        });
        break;
      }

      case 'create_event': {
        const title = (action.title || action.summary || '').trim().slice(0, LIMITS.EVENT_TITLE);
        const date =
          action.date && /^\d{4}-\d{2}-\d{2}$/.test(action.date) ? action.date : toDateKey(new Date());
        const time = action.time && /^\d{2}:\d{2}$/.test(action.time) ? action.time : '';
        await handleCreateEvent({
          title,
          date,
          time,
          color: pickAccent(action.color, 'purple'),
          note: (action.note || '').slice(0, LIMITS.EVENT_NOTE),
        });
        break;
      }

      case 'update_event': {
        const existing = findByTitle(events, action.targetTitle || action.title);
        if (!existing) {
          throw new Error(
            tr(
              `Jadwal "${action.targetTitle || action.title || '?'}" tidak ditemukan.`,
              `Event "${action.targetTitle || action.title || '?'}" not found.`
            )
          );
        }
        await handleUpdateEvent(existing.id, {
          title: (action.newTitle || existing.title).trim().slice(0, LIMITS.EVENT_TITLE),
          date:
            action.date && /^\d{4}-\d{2}-\d{2}$/.test(action.date) ? action.date : existing.date,
          time:
            action.time !== undefined && (action.time === '' || /^\d{2}:\d{2}$/.test(action.time))
              ? action.time
              : existing.time,
          color: action.color ? pickAccent(action.color, existing.color) : existing.color,
          note: action.note !== undefined ? action.note.slice(0, LIMITS.EVENT_NOTE) : existing.note,
        });
        break;
      }

      case 'create_note': {
        const title = (action.title || action.summary || tr('Catatan Baru', 'New Note'))
          .trim()
          .slice(0, LIMITS.NOTE_TITLE);
        const album = findByName(noteAlbums, action.albumName);
        await handleCreateNote({
          albumId: album?.id || '',
          title,
          content: (action.content || action.note || '').slice(0, LIMITS.NOTE_CONTENT),
          color: pickNoteColor(action.color),
          pinned: Boolean(action.pinned),
        });
        break;
      }

      case 'update_note': {
        const existing = findByTitle(notes, action.targetTitle || action.title);
        if (!existing) {
          throw new Error(
            tr(
              `Catatan "${action.targetTitle || action.title || '?'}" tidak ditemukan.`,
              `Note "${action.targetTitle || action.title || '?'}" not found.`
            )
          );
        }
        const matchedAlbum = action.albumName ? findByName(noteAlbums, action.albumName) : undefined;
        await handleUpdateNote(existing.id, {
          albumId: matchedAlbum ? matchedAlbum.id : existing.albumId || '',
          title: (action.newTitle || existing.title).trim().slice(0, LIMITS.NOTE_TITLE),
          content:
            action.content !== undefined
              ? action.content.slice(0, LIMITS.NOTE_CONTENT)
              : existing.content,
          color: action.color ? pickNoteColor(action.color) : existing.color,
          pinned: typeof action.pinned === 'boolean' ? action.pinned : existing.pinned,
        });
        break;
      }

      case 'create_note_album': {
        const cleanName = (action.name || action.title || '').trim().slice(0, LIMITS.ALBUM_NAME);
        if (!cleanName) throw new Error(tr('Nama album catatan kosong.', 'Note album name is empty.'));
        await handleCreateNoteAlbum({
          name: cleanName,
          color: pickAccent(action.color, 'purple'),
          description: (action.description || '').slice(0, LIMITS.ALBUM_DESC),
        });
        break;
      }

      case 'create_photo_album': {
        const cleanName = (action.name || action.title || '').trim().slice(0, LIMITS.ALBUM_NAME);
        if (!cleanName) throw new Error(tr('Nama album foto kosong.', 'Photo album name is empty.'));
        await handleCreateAlbum({
          name: cleanName,
          color: pickAccent(action.color, 'sky'),
          description: (action.description || '').slice(0, LIMITS.ALBUM_DESC),
        });
        break;
      }

      case 'create_link': {
        const normalized = normalizeWebUrl(action.url || '');
        if (!normalized) {
          throw new Error(tr('URL link tidak valid.', 'Invalid link URL.'));
        }
        await handleCreateLink({
          title: (action.title || action.summary || normalized).trim().slice(0, LIMITS.LINK_TITLE),
          url: normalized.slice(0, LIMITS.LINK_URL),
          category: (action.category || 'Umum').trim().slice(0, LIMITS.LINK_CATEGORY),
          note: (action.note || '').slice(0, LIMITS.LINK_NOTE),
        });
        break;
      }

      case 'update_link': {
        const existing = findByTitle(links, action.targetTitle || action.title);
        if (!existing) {
          throw new Error(
            tr(
              `Link "${action.targetTitle || action.title || '?'}" tidak ditemukan.`,
              `Link "${action.targetTitle || action.title || '?'}" not found.`
            )
          );
        }
        let nextUrl = existing.url;
        if (action.url) {
          const normalized = normalizeWebUrl(action.url);
          if (!normalized) throw new Error(tr('URL link tidak valid.', 'Invalid link URL.'));
          nextUrl = normalized.slice(0, LIMITS.LINK_URL);
        }
        await handleUpdateLink(existing.id, {
          title: (action.newTitle || existing.title).trim().slice(0, LIMITS.LINK_TITLE),
          url: nextUrl,
          category: (action.category || existing.category).trim().slice(0, LIMITS.LINK_CATEGORY),
          note: action.note !== undefined ? action.note.slice(0, LIMITS.LINK_NOTE) : existing.note,
        });
        break;
      }

      case 'create_movie': {
        const mType: MediaType =
          action.mediaType === 'series' || action.mediaType === 'anime' ? action.mediaType : 'movie';
        const mStatus: MovieStatus =
          action.status === 'watched' || action.status === 'rewatch' ? action.status : 'watchlist';
        const rating = Math.max(0, Math.min(10, Number(action.rating) || 0));
        const year = action.year && /^\d{4}$/.test(action.year) ? action.year : '';
        await handleCreateMovie({
          title: (action.title || action.summary || '').trim().slice(0, LIMITS.MOVIE_TITLE),
          mediaType: mType,
          category: (action.category || 'Drama').trim().slice(0, LIMITS.MOVIE_CATEGORY),
          rating,
          status: mStatus,
          year,
          progress: (action.progress || '').slice(0, LIMITS.MOVIE_PROGRESS),
          review: (action.review || action.note || '').slice(0, LIMITS.MOVIE_REVIEW),
          posterUrl: '',
        });
        break;
      }

      case 'update_movie': {
        const existing = findByTitle(movies, action.targetTitle || action.title);
        if (!existing) {
          throw new Error(
            tr(
              `Judul "${action.targetTitle || action.title || '?'}" tidak ditemukan di daftar Movies/Series/Anime.`,
              `Title "${action.targetTitle || action.title || '?'}" not found in Movies/Series/Anime.`
            )
          );
        }
        const mType: MediaType =
          action.mediaType === 'movie' || action.mediaType === 'series' || action.mediaType === 'anime'
            ? action.mediaType
            : existing.mediaType || 'movie';
        const mStatus: MovieStatus =
          action.status === 'watched' || action.status === 'watchlist' || action.status === 'rewatch'
            ? action.status
            : existing.status;
        const rating =
          typeof action.rating === 'number' && Number.isFinite(action.rating)
            ? Math.max(0, Math.min(10, Math.round(action.rating * 10) / 10))
            : existing.rating;
        const year =
          action.year !== undefined && (action.year === '' || /^\d{4}$/.test(action.year))
            ? action.year
            : existing.year;
        await handleUpdateMovie(existing.id, {
          title: (action.newTitle || existing.title).trim().slice(0, LIMITS.MOVIE_TITLE),
          mediaType: mType,
          category: (action.category || existing.category).trim().slice(0, LIMITS.MOVIE_CATEGORY),
          rating,
          status: mStatus,
          year,
          progress:
            action.progress !== undefined
              ? action.progress.slice(0, LIMITS.MOVIE_PROGRESS)
              : existing.progress || '',
          review:
            action.review !== undefined
              ? action.review.slice(0, LIMITS.MOVIE_REVIEW)
              : existing.review || '',
          posterUrl: existing.posterUrl || '',
        });
        break;
      }

      case 'save_calc': {
        const expr = (action.expression || '').trim().slice(0, LIMITS.CALC_EXPR);
        if (!expr) throw new Error(tr('Ekspresi kalkulator kosong.', 'Expression is empty.'));
        let safeResult = (action.result || '').trim();
        try {
          safeResult = formatCalcResult(evaluateMathExpression(expr));
        } catch {
          if (!safeResult) {
            throw new Error(tr('Ekspresi matematika tidak valid.', 'Invalid math expression.'));
          }
        }
        await handleSaveCalcHistory(expr, safeResult.slice(0, LIMITS.CALC_RESULT));
        showToast(tr('Perhitungan tersimpan ke riwayat', 'Calculation saved to history'));
        break;
      }

      case 'navigate': {
        const allowedTabs: AppTab[] = [
          'home',
          'photos',
          'savings',
          'calendar',
          'calculator',
          'notepad',
          'links',
          'movies',
          'rates',
          'settings',
        ];
        if (action.tab && allowedTabs.includes(action.tab)) {
          setActiveTab(action.tab);
        }
        break;
      }
    }
  }

  const aiContextSummary = useMemo(() => {
    const today = toDateKey(new Date());
    const upcomingList = [...events]
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .filter((e) => e.date >= today)
      .slice(0, 15)
      .map((e) => `- ${e.title} (${e.date}${e.time ? ` ${e.time}` : ''})`);

    const pocketList = pockets
      .slice(0, 20)
      .map((p) => `- ${p.name}: ${formatRupiah(p.balance)}${p.target > 0 ? ` (target ${formatRupiah(p.target)})` : ''}`);

    const noteAlbumList = noteAlbums.slice(0, 12).map((a) => a.name).join(', ');
    const photoAlbumList = albums.slice(0, 12).map((a) => a.name).join(', ');

    const movieList = movies
      .slice(0, 25)
      .map(
        (m) =>
          `- [${(m.mediaType || 'movie').toUpperCase()}] ${m.title} (${m.category}, ${m.rating}/10, ${m.status}${m.progress ? `, ${m.progress}` : ''})`
      );

    const noteList = notes
      .slice(0, 20)
      .map((n) => `- ${n.title}${n.pinned ? ' [pinned]' : ''}`);

    const linkList = links
      .slice(0, 20)
      .map((l) => `- ${l.title} (${l.category})`);

    return [
      `Preferred reply language: ${language === 'en' ? 'English' : 'Bahasa Indonesia'}`,
      `Total foto: ${totalPhotosCount} (${albums.length} album${photoAlbumList ? `: ${photoAlbumList}` : ''})`,
      `Total tabungan: ${formatRupiah(totalSavings)} di ${pockets.length} kantong`,
      pocketList.length ? `Daftar kantong Savings (gunakan nama ini persis):\n${pocketList.join('\n')}` : 'Belum ada kantong Savings.',
      `Jumlah catatan: ${notes.length} (${noteAlbums.length} album${noteAlbumList ? `: ${noteAlbumList}` : ''})`,
      noteList.length ? `Daftar catatan:\n${noteList.join('\n')}` : '',
      `Jumlah link tersimpan: ${links.length}`,
      linkList.length ? `Daftar links:\n${linkList.join('\n')}` : '',
      `Jumlah Film/Series/Anime: ${movies.length}`,
      movieList.length ? `Daftar tontonan:\n${movieList.join('\n')}` : '',
      upcomingList.length ? `Jadwal terdekat:\n${upcomingList.join('\n')}` : 'Jadwal terdekat: belum ada',
    ]
      .filter(Boolean)
      .join('\n');
  }, [albums, events, language, links, movies, noteAlbums, notes, pockets, totalPhotosCount, totalSavings]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top welcome banner */}
      {bannerVisible && (
        <div className="bg-[#FFE05E] border-b-2 border-[#18122B] px-4 py-1.5 flex items-center justify-center relative">
          <p className="text-xs font-extrabold text-[#18122B] text-center pr-6">
            {tr(
              'Selamat datang di Caminos — ruang pribadi buat foto, savings, kalender, kalkulator, notepad, links, dan rating film, series & anime.',
              'Welcome to Caminos — your personal space for photos, savings, calendar, calculator, notepad, links, and movies, series & anime ratings.'
            )}
          </p>
          <button
            type="button"
            aria-label={tr('Tutup banner', 'Dismiss banner')}
            onClick={() => setBannerVisible(false)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#18122B] hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Header */}
      <header className="bg-[#FFFDF5]/95 backdrop-blur-sm border-b-2 border-[#18122B] sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-[#DFF2FF] border-2 border-[#18122B] flex items-center justify-center shadow-[0_2px_0_#18122B]">
              <Compass className="w-5 h-5 text-[#18122B]" />
            </div>
            <span className="font-display text-xl font-extrabold tracking-tight text-[#18122B]">
              Caminos
            </span>
          </button>

          {/* Desktop single-line nav */}
          {user && (
            <nav className="hidden lg:flex items-center gap-1 overflow-x-auto">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#18122B] text-white'
                        : 'text-[#18122B] hover:bg-[#F3EEDC]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Primary actions */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="header" />
            {user && (
              <button
                type="button"
                aria-label={tr('Pencarian Cepat (Ctrl+K)', 'Quick Search (Ctrl+K)')}
                title={tr('Pencarian Cepat (Ctrl+K)', 'Quick Search (Ctrl+K)')}
                onClick={() => setSearchOpen(true)}
                className="pop-btn h-9 px-2.5 rounded-xl bg-white hover:bg-[#FFE05E] text-[#18122B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Search className="w-4 h-4 shrink-0" />
                <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-md border border-[#18122B]/25 bg-[#FFFBF0] text-[10px] font-extrabold text-[#4F4863] leading-none">
                  Ctrl K
                </kbd>
              </button>
            )}
            <button
              type="button"
              aria-label={tr('Pengaturan', 'Settings')}
              title={tr('Pengaturan', 'Settings')}
              onClick={() => setActiveTab((prev) => (prev === 'settings' ? 'home' : 'settings'))}
              className={`pop-btn w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#18122B] text-white'
                  : 'bg-white text-[#18122B] hover:bg-[#FFE05E]'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
            {user ? (
              <>
                <span className="hidden xl:inline text-xs font-bold text-[#4F4863] max-w-[130px] truncate">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="pop-btn px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#FFE6DC] text-[#18122B] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {tr('Keluar', 'Sign Out')}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleSignIn()}
                className="pop-btn px-4 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F5] text-white text-sm font-bold whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {authLoading ? tr('Memuat...', 'Loading...') : tr('Masuk', 'Sign In')}
              </button>
            )}
          </div>
        </div>

        {/* Compact mobile/tablet horizontal nav */}
        {user && (
          <nav className="lg:hidden border-t border-[#ECE6DA] px-3 py-2 flex items-center gap-1.5 overflow-x-auto bg-[#FFFDF5]">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'bg-[#18122B] text-white' : 'text-[#18122B] bg-white border border-[#E6DFD0]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main content */}
      <main className="flex-1 w-full">
        {activeTab === 'settings' && !user ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-9">
            <SettingsView
              displayName={tr('Tamu', 'Guest')}
              email={tr('Belum masuk dengan Google', 'Not signed in with Google')}
            />
          </div>
        ) : !authReady ? (
          <div className="min-h-[60vh] flex items-center justify-center">
            <div className="pop-card px-6 py-4 inline-flex items-center gap-3 font-bold text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-[#6D4AFF]" />
              {tr('Membuka Caminos...', 'Opening Caminos...')}
            </div>
          </div>
        ) : !user ? (
          <AuthGate onSignIn={() => void handleSignIn()} loading={authLoading} error={authError} />
        ) : dataLoading ? (
          <div className="min-h-[60vh] flex items-center justify-center">
            <div className="pop-card px-6 py-4 inline-flex items-center gap-3 font-bold text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-[#6D4AFF]" />
              {tr('Memuat ruang pribadimu...', 'Loading your personal space...')}
            </div>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-9">
            {activeTab === 'home' && (
              <HomeView
                displayName={user.displayName || user.email || tr('Kamu', 'You')}
                onNavigate={setActiveTab}
                counts={{
                  photos: totalPhotosCount,
                  albums: albums.length,
                  pockets: pockets.length,
                  totalSavings,
                  events: events.length,
                  calcHistory: calcHistory.length,
                  notes: notes.length,
                  links: links.length,
                  movies: movies.length,
                }}
                nextEvent={nextEvent}
              />
            )}

            {activeTab === 'photos' && (
              <PhotosView
                albums={albums}
                photos={photos}
                totalCount={totalPhotosCount}
                hasMore={hasMorePhotos}
                loadingMore={loadingMorePhotos}
                onLoadMore={handleLoadMorePhotos}
                onCreateAlbum={handleCreateAlbum}
                onUpdateAlbum={handleUpdateAlbum}
                onDeleteAlbum={handleDeleteAlbum}
                onCreatePhoto={handleCreatePhoto}
                onUpdatePhoto={handleUpdatePhoto}
                onDeletePhoto={handleDeletePhoto}
              />
            )}

            {activeTab === 'savings' && (
              <SavingsView
                pockets={pockets}
                transactions={transactions}
                onCreatePocket={handleCreatePocket}
                onUpdatePocket={handleUpdatePocket}
                onDeletePocket={handleDeletePocket}
                onRecordTx={handleRecordTx}
                onDeleteTx={handleDeleteTx}
              />
            )}

            {activeTab === 'calendar' && (
              <CalendarView
                events={events}
                onCreateEvent={handleCreateEvent}
                onUpdateEvent={handleUpdateEvent}
                onDeleteEvent={handleDeleteEvent}
              />
            )}

            {activeTab === 'calculator' && (
              <CalculatorView
                history={calcHistory}
                onSaveHistory={handleSaveCalcHistory}
                onDeleteHistory={handleDeleteCalcHistory}
              />
            )}

            {activeTab === 'notepad' && (
              <NotepadView
                noteAlbums={noteAlbums}
                notes={notes}
                onCreateNoteAlbum={handleCreateNoteAlbum}
                onUpdateNoteAlbum={handleUpdateNoteAlbum}
                onDeleteNoteAlbum={handleDeleteNoteAlbum}
                onCreateNote={handleCreateNote}
                onUpdateNote={handleUpdateNote}
                onTogglePin={handleTogglePin}
                onDeleteNote={handleDeleteNote}
              />
            )}

            {activeTab === 'links' && (
              <LinksView
                links={links}
                onCreateLink={handleCreateLink}
                onUpdateLink={handleUpdateLink}
                onDeleteLink={handleDeleteLink}
              />
            )}

            {activeTab === 'movies' && (
              <MoviesView
                movies={movies}
                onCreateMovie={handleCreateMovie}
                onUpdateMovie={handleUpdateMovie}
                onDeleteMovie={handleDeleteMovie}
              />
            )}

            {activeTab === 'rates' && <RatesView onCopy={showToast} />}

            {activeTab === 'settings' && (
              <SettingsView
                displayName={user.displayName || tr('Pengguna Caminos', 'Caminos User')}
                email={user.email || ''}
              />
            )}
          </div>
        )}
      </main>

      {/* Quiet minimal footer */}
      <footer className="border-t-2 border-[#18122B]/15 py-5 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#4F4863]">
          <span>{tr('Caminos — Ruang Pribadi', 'Caminos — Personal Space')}</span>
          <span>
            {tr(
              'Data tersimpan aman di akun Google milikmu',
              'Data is securely saved to your Google account'
            )}
          </span>
        </div>
      </footer>

      {/* Global Quick Search Modal */}
      {user && (
        <GlobalSearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          onNavigate={setActiveTab}
          onCopyResult={(value) => {
            if (navigator.clipboard) {
              void navigator.clipboard.writeText(value);
            }
            showToast(tr('Hasil disalin', 'Result copied'));
          }}
          albums={albums}
          photos={photos}
          pockets={pockets}
          transactions={transactions}
          events={events}
          calcHistory={calcHistory}
          noteAlbums={noteAlbums}
          notes={notes}
          links={links}
          movies={movies}
        />
      )}

      {/* Floating AI Livechat */}
      {user && (
        <FloatingChat
          userId={user.uid}
          contextSummary={aiContextSummary}
          onExecuteAction={handleExecuteAiAction}
        />
      )}

      {/* Offline connectivity indicator */}
      <OfflineIndicator />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 right-5 z-50 pop-card-sm px-4 py-2.5 bg-[#18122B] text-white text-xs font-bold">
          {toast}
        </div>
      )}
    </div>
  );
}
