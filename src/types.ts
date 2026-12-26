import type { Timestamp } from 'firebase/firestore';

export type AppTab =
  | 'home'
  | 'photos'
  | 'savings'
  | 'calendar'
  | 'calculator'
  | 'notepad'
  | 'links'
  | 'movies'
  | 'rates'
  | 'settings';

export type AccentColor = 'purple' | 'yellow' | 'sky' | 'mint' | 'pink' | 'coral';
export type NoteColor = 'white' | 'yellow' | 'purple' | 'sky' | 'mint' | 'pink';
export type MovieStatus = 'watched' | 'watchlist' | 'rewatch';
export type MediaType = 'movie' | 'series' | 'anime';
export type TxType = 'deposit' | 'withdraw' | 'transfer';

// Synchronized verbatim with firebase-blueprint.json limits
export const LIMITS = {
  DISPLAY_NAME: 80,
  ALBUM_NAME: 60,
  ALBUM_DESC: 200,
  PHOTO_TITLE: 80,
  PHOTO_CAPTION: 300,
  PHOTO_URL: 700000,
  POCKET_NAME: 60,
  POCKET_MAX_AMOUNT: 999999999999,
  TX_NOTE: 160,
  TX_CATEGORY: 32,
  EVENT_TITLE: 80,
  EVENT_NOTE: 300,
  CALC_EXPR: 120,
  CALC_RESULT: 64,
  NOTE_TITLE: 100,
  NOTE_CONTENT: 15000,
  LINK_TITLE: 100,
  LINK_URL: 1000,
  LINK_CATEGORY: 40,
  LINK_NOTE: 250,
  MOVIE_TITLE: 100,
  MOVIE_CATEGORY: 40,
  MOVIE_REVIEW: 500,
  MOVIE_PROGRESS: 40,
  CHAT_TEXT: 4000,
  CHAT_MAX_ACTIONS: 8,
} as const;

export const ACCENT_COLORS: {
  id: AccentColor;
  label: string;
  labelEn: string;
  bg: string;
  swatch: string;
  badge: string;
}[] = [
  { id: 'purple', label: 'Ungu', labelEn: 'Purple', bg: 'bg-[#ECE6FF]', swatch: 'bg-[#6D4AFF]', badge: 'bg-[#6D4AFF] text-white' },
  { id: 'yellow', label: 'Kuning', labelEn: 'Yellow', bg: 'bg-[#FFF4C2]', swatch: 'bg-[#FFE05E]', badge: 'bg-[#FFE05E] text-[#18122B]' },
  { id: 'sky', label: 'Biru', labelEn: 'Blue', bg: 'bg-[#DFF2FF]', swatch: 'bg-[#5CB8FF]', badge: 'bg-[#5CB8FF] text-[#18122B]' },
  { id: 'mint', label: 'Mint', labelEn: 'Mint', bg: 'bg-[#E0FAEE]', swatch: 'bg-[#4ADE9D]', badge: 'bg-[#4ADE9D] text-[#18122B]' },
  { id: 'pink', label: 'Pink', labelEn: 'Pink', bg: 'bg-[#FFE6F1]', swatch: 'bg-[#FF85B8]', badge: 'bg-[#FF85B8] text-[#18122B]' },
  { id: 'coral', label: 'Coral', labelEn: 'Coral', bg: 'bg-[#FFE6DC]', swatch: 'bg-[#FF8C66]', badge: 'bg-[#FF8C66] text-[#18122B]' },
];

export const NOTE_COLORS: {
  id: NoteColor;
  label: string;
  labelEn: string;
  bg: string;
  swatch: string;
}[] = [
  { id: 'white', label: 'Putih', labelEn: 'White', bg: 'bg-white', swatch: 'bg-white' },
  { id: 'yellow', label: 'Kuning', labelEn: 'Yellow', bg: 'bg-[#FFF7CE]', swatch: 'bg-[#FFE05E]' },
  { id: 'purple', label: 'Lavender', labelEn: 'Lavender', bg: 'bg-[#F1ECFF]', swatch: 'bg-[#A68BFF]' },
  { id: 'sky', label: 'Biru', labelEn: 'Blue', bg: 'bg-[#E8F5FF]', swatch: 'bg-[#7AC7FF]' },
  { id: 'mint', label: 'Mint', labelEn: 'Mint', bg: 'bg-[#E6FBF1]', swatch: 'bg-[#63E2AA]' },
  { id: 'pink', label: 'Pink', labelEn: 'Pink', bg: 'bg-[#FFEDF5]', swatch: 'bg-[#FF9AC4]' },
];

export function getAccentMeta(color: AccentColor) {
  return ACCENT_COLORS.find((c) => c.id === color) || ACCENT_COLORS[0];
}

export function getNoteColorMeta(color: NoteColor) {
  return NOTE_COLORS.find((c) => c.id === color) || NOTE_COLORS[0];
}

export interface PhotoAlbum {
  id: string;
  ownerId: string;
  name: string;
  color: AccentColor;
  description: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PhotoItem {
  id: string;
  ownerId: string;
  albumId: string;
  title: string;
  caption: string;
  imageUrl: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SavingsPocket {
  id: string;
  ownerId: string;
  name: string;
  color: AccentColor;
  balance: number;
  target: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const TX_CATEGORIES: { id: string; label: string; labelEn: string }[] = [
  { id: 'makan', label: 'Makan & Minum', labelEn: 'Food & Drink' },
  { id: 'transport', label: 'Transport', labelEn: 'Transport' },
  { id: 'belanja', label: 'Belanja', labelEn: 'Shopping' },
  { id: 'tagihan', label: 'Tagihan', labelEn: 'Bills' },
  { id: 'gaji', label: 'Gaji / Pemasukan', labelEn: 'Income' },
  { id: 'hiburan', label: 'Hiburan', labelEn: 'Entertainment' },
  { id: 'kesehatan', label: 'Kesehatan', labelEn: 'Health' },
  { id: 'lainnya', label: 'Lainnya', labelEn: 'Other' },
];

export function getTxCategoryLabel(catId: string | undefined, lang: 'id' | 'en' = 'id'): string {
  if (!catId) return '';
  if (catId === 'transfer') return 'Transfer';
  const match = TX_CATEGORIES.find((c) => c.id === catId.toLowerCase());
  if (match) return lang === 'en' ? match.labelEn : match.label;
  return catId;
}

export interface SavingsTransaction {
  id: string;
  ownerId: string;
  pocketId: string;
  targetPocketId?: string;
  type: TxType;
  category?: string;
  amount: number;
  note: string;
  createdAt?: Timestamp | null;
}

export interface CalendarEvent {
  id: string;
  ownerId: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM or ''
  color: AccentColor;
  note: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CalcHistoryItem {
  id: string;
  ownerId: string;
  expression: string;
  result: string;
  createdAt?: Timestamp | null;
}

export interface NoteAlbum {
  id: string;
  ownerId: string;
  name: string;
  color: AccentColor;
  description: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface NoteItem {
  id: string;
  ownerId: string;
  albumId?: string;
  title: string;
  content: string;
  color: NoteColor;
  pinned: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SavedLink {
  id: string;
  ownerId: string;
  title: string;
  url: string;
  category: string;
  note: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MovieItem {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  rating: number;
  status: MovieStatus;
  year: string;
  review: string;
  posterUrl?: string;
  mediaType?: MediaType;
  progress?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type AiActionType =
  | 'record_tx'
  | 'create_pocket'
  | 'update_pocket'
  | 'create_event'
  | 'update_event'
  | 'create_note'
  | 'update_note'
  | 'create_note_album'
  | 'create_link'
  | 'update_link'
  | 'create_movie'
  | 'update_movie'
  | 'create_photo_album'
  | 'save_calc'
  | 'navigate';

export interface AiActionProposal {
  id: string;
  type: AiActionType;
  summary: string;
  targetTitle?: string;
  newTitle?: string;
  txType?: TxType;
  pocketName?: string;
  targetPocketName?: string;
  amount?: number;
  category?: string;
  note?: string;
  name?: string;
  target?: number;
  description?: string;
  title?: string;
  content?: string;
  albumName?: string;
  pinned?: boolean;
  date?: string;
  time?: string;
  color?: string;
  url?: string;
  mediaType?: MediaType;
  rating?: number;
  status?: MovieStatus;
  year?: string;
  progress?: string;
  review?: string;
  expression?: string;
  result?: string;
  tab?: AppTab;
}
