import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

// ============================================================================
// Live Currency Exchange Rate Service (Real Data, No API Key Required)
// Primary live source: open.er-api.com (USD-anchored high-precision rates)
// Historical & fallback source: @fawazahmed0/currency-api via jsDelivr CDN
// Supports 160+ currencies including USD, MYR, AMD, KHR, EUR, SGD, JPY, IDR.
// ============================================================================

const FAVORITE_CURRENCIES = ['USD', 'MYR', 'AMD', 'KHR', 'EUR', 'SGD', 'JPY'] as const;
const RATES_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const REFRESH_COOLDOWN_MS = 60 * 1000; // 1 minute cooldown for manual refresh
const HISTORY_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

interface CachedRatesPayload {
  base: string;
  rates: Record<string, number>;
  updatedAtUtc: string;
  fetchedAtMs: number;
  source: string;
}

let ratesCache: CachedRatesPayload | null = null;
const snapshotCache = new Map<string, Record<string, number>>();
const historyCache = new Map<string, { fetchedAtMs: number; payload: Record<string, unknown> }>();

function normalizeRatesMap(raw: Record<string, unknown>, uppercase = false): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    const num = Number(v);
    if (Number.isFinite(num) && num > 0) {
      out[uppercase ? k.toUpperCase() : k.toUpperCase()] = num;
    }
  }
  out.USD = 1;
  return out;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getLatestRates(forceRefresh = false): Promise<CachedRatesPayload> {
  const now = Date.now();
  if (ratesCache) {
    const age = now - ratesCache.fetchedAtMs;
    if (!forceRefresh && age < RATES_CACHE_TTL_MS) return ratesCache;
    if (forceRefresh && age < REFRESH_COOLDOWN_MS) return ratesCache;
  }

  try {
    const data = (await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD')) as {
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, unknown>;
    };
    if (data?.result === 'success' && data.rates && typeof data.rates === 'object') {
      const payload: CachedRatesPayload = {
        base: 'USD',
        rates: normalizeRatesMap(data.rates, true),
        updatedAtUtc: data.time_last_update_utc || new Date().toUTCString(),
        fetchedAtMs: now,
        source: 'ExchangeRate-API (Open)',
      };
      ratesCache = payload;
      return payload;
    }
    throw new Error('Invalid Open ER response');
  } catch {
    const fallback = (await fetchJsonWithTimeout(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'
    )) as { date?: string; usd?: Record<string, unknown> };
    if (fallback?.usd && typeof fallback.usd === 'object') {
      const payload: CachedRatesPayload = {
        base: 'USD',
        rates: normalizeRatesMap(fallback.usd, true),
        updatedAtUtc: fallback.date || new Date().toISOString().slice(0, 10),
        fetchedAtMs: now,
        source: 'Currency-API (jsDelivr)',
      };
      ratesCache = payload;
      return payload;
    }
    throw new Error('Tidak dapat memuat kurs mata uang saat ini.');
  }
}

async function fetchSnapshotForDate(dateStr: string): Promise<Record<string, number> | null> {
  const cached = snapshotCache.get(dateStr);
  if (cached) return cached;
  try {
    const data = (await fetchJsonWithTimeout(
      `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${dateStr}/v1/currencies/usd.json`,
      6500
    )) as { usd?: Record<string, unknown> };
    if (!data?.usd || typeof data.usd !== 'object') return null;
    const normalized = normalizeRatesMap(data.usd, true);
    snapshotCache.set(dateStr, normalized);
    // Bound cache size to ~200 dates
    if (snapshotCache.size > 200) {
      const firstKey = snapshotCache.keys().next().value;
      if (firstKey) snapshotCache.delete(firstKey);
    }
    return normalized;
  } catch {
    return null;
  }
}

function formatIsoDateUtc(daysAgo: number): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function getSampleDaysAgo(range: string): number[] {
  switch (range) {
    case '1d':
      return [1];
    case '7d':
      return [6, 5, 4, 3, 2, 1];
    case '1m':
      return [30, 27, 24, 21, 18, 15, 12, 9, 6, 3, 1];
    case '1y':
      return [365, 335, 305, 275, 245, 215, 185, 155, 125, 95, 65, 35, 15, 1];
    default:
      return [6, 5, 4, 3, 2, 1];
  }
}

function formatRatesSummaryForAi(payload: CachedRatesPayload | null): string {
  if (!payload || !payload.rates.IDR) return '';
  const idrPerUsd = payload.rates.IDR;
  const lines = FAVORITE_CURRENCIES.map((code) => {
    const codePerUsd = payload.rates[code];
    if (!codePerUsd) return null;
    const idrValue = idrPerUsd / codePerUsd;
    return `1 ${code} = ${idrValue.toLocaleString('id-ID', { maximumFractionDigits: idrValue < 100 ? 4 : 2 })} IDR`;
  }).filter(Boolean);

  // Include compact raw USD multipliers for other common currencies so AI can compute cross-rates too
  const extras = ['GBP', 'AUD', 'CNY', 'KRW', 'THB', 'SAR', 'HKD', 'TWD', 'CHF', 'CAD', 'PHP', 'VND']
    .map((c) => {
      const r = payload.rates[c];
      return r ? `1 USD=${r} ${c}` : null;
    })
    .filter(Boolean);

  return [
    `KURS MATA UANG LIVE (${payload.source}, diperbarui: ${payload.updatedAtUtc}):`,
    ...lines,
    extras.length ? `Referensi silang USD: ${extras.join(', ')}` : '',
    'Gunakan angka kurs live di atas ketika pengguna menanyakan konversi atau nilai tukar mata uang asing (jangan mengarang angka lain).',
  ]
    .filter(Boolean)
    .join('\n');
}

// ============================================================================
// Caminos AI Action Schema
// ============================================================================

const VALID_ACTION_TYPES = new Set([
  'record_tx',
  'create_pocket',
  'update_pocket',
  'create_event',
  'update_event',
  'create_note',
  'update_note',
  'create_note_album',
  'create_link',
  'update_link',
  'create_movie',
  'update_movie',
  'create_photo_album',
  'save_calc',
  'navigate',
]);

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_LENGTH = 1_500_000;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Friendly concise natural language response to the user in their preferred language.',
    },
    actions: {
      type: 'array',
      description:
        'Optional list of structured actions proposed when the user asks to create, update, edit, record, transfer, save, or open something in Caminos, or sends a photo such as a receipt/schedule/note/movie poster. Empty array if the user is just chatting or asking a question.',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: [
              'record_tx',
              'create_pocket',
              'update_pocket',
              'create_event',
              'update_event',
              'create_note',
              'update_note',
              'create_note_album',
              'create_link',
              'update_link',
              'create_movie',
              'update_movie',
              'create_photo_album',
              'save_calc',
              'navigate',
            ],
          },
          summary: {
            type: 'string',
            description: 'Short human-readable summary label shown on the confirmation card.',
          },
          targetTitle: {
            type: 'string',
            description: 'Exact or close title/name of the EXISTING record to edit/update for update_* actions.',
          },
          newTitle: {
            type: 'string',
            description: 'Optional new title when renaming an existing record in update_* actions.',
          },
          txType: { type: 'string', enum: ['deposit', 'withdraw', 'transfer'] },
          pocketName: { type: 'string', description: 'Source or target pocket name for record_tx or update_pocket.' },
          targetPocketName: { type: 'string', description: 'Destination pocket name for transfer only.' },
          amount: { type: 'number', description: 'Positive IDR integer amount for record_tx.' },
          category: { type: 'string', description: 'Category tag for tx (makan, transport, belanja, tagihan, gaji, hiburan, kesehatan, lainnya, transfer), link, or movie.' },
          note: { type: 'string', description: 'Short note/description for tx, event, or link.' },
          name: { type: 'string', description: 'Name for create_pocket, update_pocket rename, create_note_album, or create_photo_album.' },
          target: { type: 'number', description: 'Savings goal amount in IDR for create_pocket or update_pocket.' },
          description: { type: 'string', description: 'Description for album creation.' },
          title: { type: 'string', description: 'Title for create_event, create_note, create_link, or create_movie.' },
          content: { type: 'string', description: 'Body text for create_note or replacement content for update_note.' },
          albumName: { type: 'string', description: 'Optional note album name for create_note or update_note.' },
          pinned: { type: 'boolean', description: 'Pin/unpin note if requested.' },
          date: { type: 'string', description: 'Date in YYYY-MM-DD format for create_event or update_event.' },
          time: { type: 'string', description: 'Optional 24-hour time in HH:MM format for event.' },
          color: { type: 'string', description: 'Accent color: purple, yellow, sky, mint, pink, coral (or white for notes).' },
          url: { type: 'string', description: 'Valid http/https URL for create_link or update_link.' },
          mediaType: { type: 'string', enum: ['movie', 'series', 'anime'] },
          rating: { type: 'number', description: '0 to 10 rating (decimals allowed, e.g. 9.5) for create_movie or update_movie.' },
          status: { type: 'string', enum: ['watched', 'watchlist', 'rewatch'] },
          year: { type: 'string', description: 'Optional 4-digit release year or empty string.' },
          progress: { type: 'string', description: 'Optional episode/season progress for series/anime, e.g. Ep 1120.' },
          review: { type: 'string', description: 'Short personal review for create_movie or update_movie.' },
          expression: { type: 'string', description: 'Arithmetic expression using digits and + - * / ( ) % for save_calc.' },
          result: { type: 'string', description: 'Computed result string for save_calc.' },
          tab: {
            type: 'string',
            enum: ['home', 'photos', 'savings', 'calendar', 'calculator', 'notepad', 'links', 'movies', 'rates', 'settings'],
          },
        },
        required: ['type', 'summary'],
      },
    },
  },
  required: ['reply', 'actions'],
};

function sanitizeActions(raw: unknown): Record<string, unknown>[] {
  if (!Array.isArray(raw)) return [];
  const out: Record<string, unknown>[] = [];
  for (let i = 0; i < Math.min(raw.length, 6); i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const type = typeof obj.type === 'string' ? obj.type : '';
    if (!VALID_ACTION_TYPES.has(type)) continue;
    const summary = typeof obj.summary === 'string' ? obj.summary.trim().slice(0, 120) : '';
    if (!summary) continue;

    out.push({
      ...obj,
      id: `act_${Date.now().toString(36)}_${i}`,
      type,
      summary,
    });
  }
  return out;
}

const app = express();
app.use(express.json({ limit: '4mb' }));

// Live currency rates endpoint
app.get('/api/rates', async (req, res) => {
  const force = req.query.refresh === '1' || req.query.refresh === 'true';
  try {
    const payload = await getLatestRates(force);
    res.json(payload);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Gagal mengambil data kurs terbaru.',
    });
  }
});

// Historical exchange rate trend endpoint (1d, 7d, 1m, 1y)
app.get('/api/rates/history', async (req, res) => {
  const from = typeof req.query.from === 'string' ? req.query.from.toUpperCase().trim() : 'USD';
  const to = typeof req.query.to === 'string' ? req.query.to.toUpperCase().trim() : 'IDR';
  const range = typeof req.query.range === 'string' ? req.query.range.toLowerCase().trim() : '7d';

  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) {
    res.status(400).json({ error: 'Kode mata uang tidak valid.' });
    return;
  }
  if (!['1d', '7d', '1m', '1y'].includes(range)) {
    res.status(400).json({ error: 'Pilihan rentang harus 1d, 7d, 1m, atau 1y.' });
    return;
  }

  const cacheKey = `${range}:${from}:${to}`;
  const cached = historyCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAtMs < HISTORY_CACHE_TTL_MS) {
    res.json(cached.payload);
    return;
  }

  try {
    const latest = await getLatestRates(false);
    const liveFrom = latest.rates[from];
    const liveTo = latest.rates[to];
    if (!liveFrom || !liveTo) {
      res.status(404).json({ error: `Pasangan mata uang ${from}/${to} tidak tersedia.` });
      return;
    }

    const daysList = getSampleDaysAgo(range);
    const dates = daysList.map((d) => formatIsoDateUtc(d));
    const snapshots = await Promise.all(dates.map((dateStr) => fetchSnapshotForDate(dateStr)));

    const points: { date: string; rate: number; isLive?: boolean }[] = [];
    for (let i = 0; i < dates.length; i++) {
      const snap = snapshots[i];
      if (!snap) continue;
      const rFrom = snap[from];
      const rTo = snap[to];
      if (!rFrom || !rTo) continue;
      points.push({ date: dates[i], rate: rTo / rFrom });
    }

    const todayStr = formatIsoDateUtc(0);
    const liveRate = liveTo / liveFrom;
    if (points.length === 0 || points[points.length - 1].date !== todayStr) {
      points.push({ date: todayStr, rate: liveRate, isLive: true });
    } else {
      points[points.length - 1] = { date: todayStr, rate: liveRate, isLive: true };
    }

    const ratesOnly = points.map((p) => p.rate);
    const startRate = ratesOnly[0] ?? liveRate;
    const change = liveRate - startRate;
    const changePct = startRate > 0 ? (change / startRate) * 100 : 0;

    const payload = {
      from,
      to,
      range,
      points,
      current: liveRate,
      start: startRate,
      high: Math.max(...ratesOnly),
      low: Math.min(...ratesOnly),
      change,
      changePct,
      updatedAtUtc: latest.updatedAtUtc,
      source: range === '1d' ? `${latest.source} & Currency-API` : 'Currency-API (jsDelivr)',
    };

    historyCache.set(cacheKey, { fetchedAtMs: Date.now(), payload });
    res.json(payload);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Gagal memuat riwayat tren kurs.',
    });
  }
});

app.post('/api/chat', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: 'GEMINI_API_KEY belum terpasang di server. Periksa panel Settings > Secrets.',
    });
    return;
  }

  const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (rawMessage.length > 2000) {
    res.status(400).json({ error: 'Pesan terlalu panjang (maksimal 2000 karakter).' });
    return;
  }

  let safeImage: { mimeType: string; data: string } | null = null;
  if (req.body?.image && typeof req.body.image === 'object') {
    const mimeType = typeof req.body.image.mimeType === 'string' ? req.body.image.mimeType : '';
    const rawData = typeof req.body.image.data === 'string' ? req.body.image.data.trim() : '';
    if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
      res.status(400).json({ error: 'Format gambar harus JPG, PNG, atau WebP.' });
      return;
    }
    if (!rawData || rawData.length > MAX_IMAGE_BASE64_LENGTH || !/^[A-Za-z0-9+/=]+$/.test(rawData)) {
      res.status(400).json({ error: 'Ukuran atau format data gambar tidak valid.' });
      return;
    }
    safeImage = { mimeType, data: rawData };
  }

  if (!rawMessage && !safeImage) {
    res.status(400).json({ error: 'Pesan atau foto tidak boleh kosong.' });
    return;
  }

  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
  const safeHistory: ChatTurn[] = rawHistory
    .slice(-14)
    .filter(
      (item: unknown): item is ChatTurn =>
        typeof item === 'object' &&
        item !== null &&
        ((item as ChatTurn).role === 'user' || (item as ChatTurn).role === 'assistant') &&
        typeof (item as ChatTurn).text === 'string' &&
        (item as ChatTurn).text.trim().length > 0
    )
    .map((item: ChatTurn) => ({
      role: item.role,
      text: item.text.trim().slice(0, 1500),
    }));

  const rawContext = typeof req.body?.context === 'string' ? req.body.context.trim().slice(0, 4800) : '';
  const todayDate =
    typeof req.body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.todayDate)
      ? req.body.todayDate
      : new Date().toISOString().slice(0, 10);

  // Softly attach real live exchange rates to AI context (cached, never blocks if offline)
  let liveRatesNote = '';
  try {
    const liveRates = await getLatestRates(false);
    liveRatesNote = formatRatesSummaryForAi(liveRates);
  } catch {
    liveRatesNote = '';
  }

  const systemInstruction = [
    'Kamu adalah Caminos AI, asisten pribadi yang ramah, santai, ringkas, dan bisa menyiapkan aksi tambah maupun edit/update langsung di dalam aplikasi Caminos.',
    'Ikuti bahasa balasan yang diminta di ringkasan konteks ("Preferred reply language"). Jika tidak disebut, gunakan Bahasa Indonesia yang natural.',
    `Tanggal hari ini (waktu lokal pengguna): ${todayDate}. Gunakan tanggal ini untuk menghitung kata seperti "hari ini", "besok", "lusa", "minggu depan", atau nama hari menjadi format YYYY-MM-DD.`,
    'Aksi yang bisa kamu usulkan via array `actions` (pengguna selalu mengonfirmasi lewat kartu tombol Simpan/Terapkan/Batal dulu sebelum data berubah):',
    'TAMBAH / CATAT BARU:',
    '1. `record_tx`: Catat transaksi Savings (`txType`: "deposit" | "withdraw" | "transfer", `amount` integer IDR, `pocketName`, `targetPocketName` khusus transfer, `category` opsional, `note`).',
    '2. `create_pocket`: Buat kantong tabungan baru (`name`, `target`, `color`).',
    '3. `create_event`: Tambah jadwal kalender (`title`, `date` YYYY-MM-DD, `time` HH:MM atau "", `note`, `color`).',
    '4. `create_note`: Buat catatan baru (`title`, `content`, `albumName` opsional, `color`, `pinned`).',
    '5. `create_note_album`: Buat album catatan baru (`name`, `description`, `color`).',
    '6. `create_link`: Simpan link (`title`, `url` https/http, `category`, `note`).',
    '7. `create_movie`: Tambah/rating Film, Series, atau Anime (`title`, `mediaType`: "movie"|"series"|"anime", `category` genre, `rating` 0-10 boleh desimal, `status`: "watched"|"watchlist"|"rewatch", `year`, `progress`, `review`).',
    '8. `create_photo_album`: Buat album foto baru (`name`, `description`, `color`).',
    '9. `save_calc`: Simpan perhitungan ke riwayat kalkulator (`expression`, `result`).',
    '10. `navigate`: Buka halaman (`tab`: home|photos|savings|calendar|calculator|notepad|links|movies|rates|settings).',
    'EDIT / UPDATE DATA YANG SUDAH ADA (hanya isi field yang ingin diubah, jangan mengarang field lain!):',
    '11. `update_movie`: Ubah film/series/anime yang sudah ada. Wajib isi `targetTitle` sesuai judul di konteks. Isi hanya field yang diubah: `newTitle`, `rating` (0-10 desimal boleh), `status`, `progress`, `category`, `year`, `review`, `mediaType`.',
    '12. `update_event`: Ubah jadwal kalender yang sudah ada. Wajib isi `targetTitle`. Isi hanya yang diubah: `newTitle`, `date`, `time`, `color`, `note`.',
    '13. `update_note`: Ubah catatan yang sudah ada. Wajib isi `targetTitle`. Isi hanya yang diubah: `newTitle`, `content`, `albumName`, `color`, `pinned`.',
    '14. `update_pocket`: Ubah kantong Savings yang sudah ada. Wajib isi `pocketName` (atau `targetTitle`). Isi hanya yang diubah: `name`, `target`, `color`.',
    '15. `update_link`: Ubah link tersimpan yang sudah ada. Wajib isi `targetTitle`. Isi hanya yang diubah: `newTitle`, `url`, `category`, `note`.',
    'Aturan membaca foto / gambar:',
    '- Struk / nota / tagihan / QRIS / bukti transfer → ekstrak total pembayaran (integer IDR), merchant/item singkat, kategori paling pas, lalu usulkan `record_tx`. Jika pengguna tidak menyebut kantong, pilih kantong paling relevan dari konteks dan ingatkan untuk dicek sebelum Simpan.',
    '- Jadwal / undangan / tiket / poster acara → usulkan `create_event`.',
    '- Poster film / series / anime → usulkan `create_movie`.',
    '- Catatan tangan / papan tulis / screenshot teks penting → usulkan `create_note`.',
    '- Foto umum → jawab singkat dan biarkan `actions: []`.',
    'Aturan kurs mata uang:',
    '- Jika pengguna bertanya konversi atau kurs (mis. "250 USD berapa rupiah?", "1000 AMD ke IDR", "50000 KHR ke MYR"), hitung menggunakan angka kurs live di bawah dan sebutkan waktu pembaruannya. Kamu juga bisa tawarkan aksi `navigate` ke tab `rates` jika pengguna ingin melihat grafik tren.',
    'Aturan umum:',
    '- Jika pengguna hanya bertanya, ngobrol, atau minta ringkasan/saran, kembalikan `actions: []`.',
    '- Jangan mengarang nama kantong, album, judul, atau kurs yang tidak ada di konteks.',
    liveRatesNote,
    rawContext ? `Ringkasan data pengguna di Caminos saat ini:\n${rawContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const effectivePrompt =
    rawMessage ||
    'Analisis foto ini dan bantu usulkan aksi Caminos yang paling cocok jika ada (misalnya transaksi Savings untuk struk, jadwal Kalender untuk tiket/undangan, Movies untuk poster, atau Notepad untuk catatan). Jika hanya foto umum, jelaskan isinya secara singkat.';

  const transcript = safeHistory
    .map((t) => `${t.role === 'user' ? 'Pengguna' : 'Caminos AI'}: ${t.text}`)
    .join('\n\n');

  const finalPrompt = transcript
    ? `Riwayat percakapan:\n${transcript}\n\nPesan terbaru Pengguna:\n${effectivePrompt}`
    : effectivePrompt;

  const modelInput = safeImage
    ? [
        {
          type: 'image' as const,
          mime_type: safeImage.mimeType,
          data: safeImage.data,
        },
        {
          type: 'text' as const,
          text: finalPrompt,
        },
      ]
    : finalPrompt;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: modelInput,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RESPONSE_SCHEMA,
      },
      store: false,
    });

    const rawOutput = interaction.output_text?.trim();
    if (!rawOutput) {
      res.status(502).json({ error: 'Asisten tidak mengembalikan jawaban. Coba kirim ulang.' });
      return;
    }

    let reply = rawOutput;
    let actions: Record<string, unknown>[] = [];
    try {
      const parsed = JSON.parse(rawOutput) as { reply?: unknown; actions?: unknown };
      if (typeof parsed.reply === 'string' && parsed.reply.trim()) {
        reply = parsed.reply.trim();
      }
      actions = sanitizeActions(parsed.actions);
    } catch {
      actions = [];
    }

    res.json({ reply, actions });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal menghubungi layanan AI.';
    const statusMatch = message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')
        ? 403
        : 500;

    res.status(statusMatch).json({
      error:
        statusMatch === 429
          ? 'Kuota AI sementara penuh. Coba lagi sebentar lagi.'
          : statusMatch === 403
            ? 'API key AI perlu dicek di panel Settings > Secrets.'
            : 'Terjadi kendala saat menghubungi AI. Coba ulang sebentar lagi.',
    });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Caminos server running on http://localhost:${PORT}`);
  });
}

void startServer();
