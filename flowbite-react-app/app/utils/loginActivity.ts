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

    if (d <= cutoff) {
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

// ─── Period Detection ───────────────────────────────────────────────────────

export interface PeriodInfo {
  /** Tanggal akhir periode yang terdeteksi */
  endDate: Date | null;
  /** String yang cocok (misal "Semester 1 2025") */
  matchedText: string | null;
}

/**
 * Parse judul Excel untuk deteksi periode (Semester 1/2, Biannual, dll).
 * Contoh input: "Semester 1 2025" atau "Semester 1 - 2025"
 * Output: { endDate: 30 Juni 2025, matchedText: "Semester 1 2025" }
 */
export const parsePeriodFromTitle = (titleRows: string[]): PeriodInfo => {
  const combined = titleRows.join(" ");

  // Pattern: Semester 1/2 YYYY
  const semesterMatch = combined.match(/semester\s*(\d+)\s*[-–]?\s*(\d{4})/i);
  if (semesterMatch) {
    const semester = parseInt(semesterMatch[1]);
    const year = parseInt(semesterMatch[2]);
    if ((semester === 1 || semester === 2) && year >= 2000 && year <= 2100) {
      // Semester 1 = Jan-Jun, end: 30 Juni
      // Semester 2 = Jul-Des, end: 31 Desember
      const endMonth = semester === 1 ? 5 : 11; // 0-indexed (5 = Juni, 11 = Desember)
      const endDay = semester === 1 ? 30 : 31;
      return {
        endDate: new Date(year, endMonth, endDay),
        matchedText: semesterMatch[0],
      };
    }
  }

  // Pattern: Biannual/Biannually YYYY (sama dengan Semester 1/2)
  const biannualMatch = combined.match(/biannual(?:ly)?\s*[-–]?\s*(\d{4})/i);
  if (biannualMatch) {
    const year = parseInt(biannualMatch[1]);
    if (year >= 2000 && year <= 2100) {
      // Asumsi Biannual = 6 bulan pertama, end: 30 Juni
      return {
        endDate: new Date(year, 5, 30),
        matchedText: biannualMatch[0],
      };
    }
  }

  return { endDate: null, matchedText: null };
};

/**
 * Hitung tanggal batas berdasarkan periode terdeteksi dan shortcut bulan.
 * @param periodEndDate Tanggal akhir periode dari judul (misal 30 Juni 2025)
 * @param monthsBack Berapa bulan ke belakang (1, 3, 6, 12)
 * @returns Tanggal cutoff dalam format YYYY-MM-DD untuk input date
 */
export const getShortcutDate = (
  periodEndDate: Date | null,
  monthsBack: number
): string => {
  const referenceDate = periodEndDate ?? new Date();
  const cutoff = new Date(referenceDate);
  cutoff.setMonth(cutoff.getMonth() - monthsBack);

  // Format ke YYYY-MM-DD untuk input[type="date"]
  const year = cutoff.getFullYear();
  const month = String(cutoff.getMonth() + 1).padStart(2, "0");
  const day = String(cutoff.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
