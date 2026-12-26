import type { Timestamp } from 'firebase/firestore';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatShortDate(dateStr: string, lang: 'id' | 'en' = 'id'): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimestamp(ts?: Timestamp | null, lang: 'id' | 'en' = 'id'): string {
  if (!ts || typeof ts.toDate !== 'function') return lang === 'en' ? 'Just now' : 'Baru saja';
  return ts.toDate().toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function makeSafeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function normalizeWebUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (/\s/.test(parsed.href)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * Compress an uploaded image file to a JPEG data URL well under Firestore's 1MB limit.
 */
export async function compressImageFile(file: File, maxBytes = 420_000): Promise<string> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    throw new Error('Pilih file gambar JPG, PNG, atau WebP.');
  }

  const bitmapUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format gambar tidak didukung.'));
    el.src = bitmapUrl;
  });

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung kompresi gambar.');

  const attempts: { maxDim: number; quality: number }[] = [
    { maxDim: 1600, quality: 0.86 },
    { maxDim: 1200, quality: 0.82 },
    { maxDim: 1000, quality: 0.72 },
    { maxDim: 820, quality: 0.62 },
    { maxDim: 640, quality: 0.55 },
  ];

  for (const { maxDim, quality } of attempts) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= maxBytes) {
      return dataUrl;
    }
  }

  const fallback = canvas.toDataURL('image/jpeg', 0.42);
  if (fallback.length > 680_000) {
    throw new Error('Ukuran gambar terlalu besar setelah dikompres. Pilih gambar yang lebih kecil.');
  }
  return fallback;
}

/**
 * Pure safe recursive-descent arithmetic parser (+, -, *, /, %, parentheses).
 * Never uses eval() or Function().
 */
export function evaluateMathExpression(raw: string): number {
  const expr = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');

  if (!expr || !/^[0-9+\-*/().%]+$/.test(expr)) {
    throw new Error('Ekspresi tidak valid');
  }

  let pos = 0;

  function peek(): string {
    return expr[pos] || '';
  }

  function consume(): string {
    return expr[pos++] || '';
  }

  function parseExpression(): number {
    let value = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }

  function parseTerm(): number {
    let value = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('Tidak bisa dibagi 0');
        value /= right;
      } else {
        value *= right;
      }
    }
    return value;
  }

  function parseFactor(): number {
    if (peek() === '+') {
      consume();
      return parseFactor();
    }
    if (peek() === '-') {
      consume();
      return -parseFactor();
    }

    let value: number;
    if (peek() === '(') {
      consume();
      value = parseExpression();
      if (consume() !== ')') throw new Error('Kurung tidak lengkap');
    } else {
      const start = pos;
      let dotSeen = false;
      while (/[0-9.]/.test(peek())) {
        if (peek() === '.') {
          if (dotSeen) throw new Error('Angka tidak valid');
          dotSeen = true;
        }
        consume();
      }
      if (start === pos) throw new Error('Ekspresi tidak valid');
      value = Number(expr.slice(start, pos));
      if (!Number.isFinite(value)) throw new Error('Angka tidak valid');
    }

    while (peek() === '%') {
      consume();
      value /= 100;
    }

    return value;
  }

  const result = parseExpression();
  if (pos !== expr.length || !Number.isFinite(result)) {
    throw new Error('Ekspresi tidak valid');
  }
  return result;
}

export function formatCalcResult(num: number): string {
  if (!Number.isFinite(num)) return 'Error';
  const rounded = Math.round(num * 1e10) / 1e10;
  return String(rounded);
}
