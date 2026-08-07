import { RowData } from "./excelParser";

export interface LoginRow extends RowData {
  /** nilai asli kolom tanggal login sebagai string */
  _parsedDate?: Date;
}

export interface LoginFilterResult {
  /** Baris yang login SEBELUM tanggal cutoff */
  before: LoginRow[];
  /** Baris yang login PADA atau SETELAH tanggal cutoff */
  onOrAfter: LoginRow[];
  /** Kolom tanggal yang terdeteksi */
  detectedDateField: string | null;
}

// Format tanggal yang umum dipakai di Excel Indonesia
const DATE_PATTERNS: { regex: RegExp; parse: (m: RegExpMatchArray) => Date | null }[] = [
  // ISO: 2024-12-31 atau 2024-12-31 08:00:00
  {
    regex: /^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/,
    parse: (m) => new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])),
  },
  // DD/MM/YYYY atau DD-MM-YYYY
  {
    regex: /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/,
    parse: (m) => new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])),
  },
  // MM/DD/YYYY (fallback)
  {
    regex: /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
    parse: (m) => {
      const d = new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2]));
      return isNaN(d.getTime()) ? null : d;
    },
  },
];

/**
 * Coba parse string atau angka serial Excel menjadi Date.
 */
export const parseDate = (value: unknown): Date | null => {
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;

  // Angka serial Excel (hari sejak 1 Jan 1900)
  if (typeof value === "number") {
    // Koreksi bug Excel: Excel salah hitung 1900 sebagai tahun kabisat
    const excelEpoch = new Date(1899, 11, 30);
    const date = new Date(excelEpoch.getTime() + value * 86400000);
    return isNaN(date.getTime()) ? null : date;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;

    for (const { regex, parse } of DATE_PATTERNS) {
      const match = trimmed.match(regex);
      if (match) {
        const d = parse(match);
        if (d && !isNaN(d.getTime())) return d;
      }
    }

    // Last resort: native Date parse
    const native = new Date(trimmed);
    return isNaN(native.getTime()) ? null : native;
  }

  return null;
};

/**
 * Deteksi otomatis kolom mana yang berisi tanggal login.
 * Cari kolom pertama yang namanya mengandung kata kunci tanggal/login
 * DAN minimal 50% barisnya bisa diparsing sebagai tanggal.
 */
export const detectDateField = (data: RowData[], headers: string[]): string | null => {
  const dateKeywords = ["login", "tanggal", "date", "last_login", "last login", "waktu", "time", "timestamp"];

  // Prioritaskan kolom dengan nama yang mengandung keyword
  const candidates = headers.filter((h) =>
    dateKeywords.some((kw) => h.toLowerCase().includes(kw))
  );

  // Jika tidak ada keyword match, coba semua kolom
  const toCheck = candidates.length > 0 ? candidates : headers;

  for (const field of toCheck) {
    const nonEmpty = data.filter((row) => String(row[field] ?? "").trim() !== "");
    if (nonEmpty.length === 0) continue;

    const parseable = nonEmpty.filter((row) => parseDate(row[field]) !== null);
    const ratio = parseable.length / nonEmpty.length;

    if (ratio >= 0.5) return field;
  }

  return null;
};

/**
 * Filter data berdasarkan tanggal login vs cutoff date.
 * @param data        Array baris dari Excel
 * @param headers     Daftar header kolom
 * @param cutoffDate  Tanggal batas — tampilkan user yang login SEBELUM tanggal ini
 * @param dateField   Nama kolom tanggal (opsional, akan auto-detect jika tidak diisi)
 */
export const filterByLoginDate = (
  data: RowData[],
  headers: string[],
  cutoffDate: Date,
  dateField?: string
): LoginFilterResult => {
  const detectedDateField = dateField ?? detectDateField(data, headers);

  if (!detectedDateField) {
    return { before: [], onOrAfter: [], detectedDateField: null };
  }

  // Normalise cutoff ke awal hari (00:00:00)
  const cutoff = new Date(cutoffDate);
  cutoff.setHours(0, 0, 0, 0);

  const before: LoginRow[] = [];
  const onOrAfter: LoginRow[] = [];

  for (const row of data) {
    const date = parseDate(row[detectedDateField]);
    const enriched: LoginRow = { ...row, _parsedDate: date ?? undefined };

    if (!date) {
      // Tidak bisa diparsing — masukkan ke onOrAfter agar tidak luput
      onOrAfter.push(enriched);
      continue;
    }

    const d = new Date(date);
    d.setHours(0, 0, 0, 0);

    if (d < cutoff) {
      before.push(enriched);
    } else {
      onOrAfter.push(enriched);
    }
  }

  return { before, onOrAfter, detectedDateField };
};

/**
 * Format Date ke string lokal Indonesia (DD MMM YYYY)
 */
export const formatDate = (date: Date | null | undefined): string => {
  if (!date) return "—";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};
