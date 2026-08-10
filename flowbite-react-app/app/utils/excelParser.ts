import * as XLSX from "xlsx";

export interface RowData {
  [key: string]: unknown;
}

export interface ParseResult {
  headers: string[];
  data: RowData[];
  fileName: string;
  /** Baris-baris teks sebelum header (metadata/judul dari Excel) */
  titleRows: string[];
}

export interface DuplicateInfo<T = RowData> {
  key: string;
  items: T[];
}

export interface DuplicateResult {
  duplicateNames: DuplicateInfo[];
  duplicateEmails: DuplicateInfo[];
}

/**
 * Parse Excel/CSV file dan deteksi header otomatis
 */
export const parseExcelFile = (
  file: File
): Promise<ParseResult> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const data = event.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });

        // Ambil sheet pertama
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        // Baca sebagai array of arrays agar bisa deteksi letak header
        const raw: unknown[][] = XLSX.utils.sheet_to_json(worksheet, {
          header: 1,
          defval: "",
        });

        // Buang baris yang seluruhnya kosong
        const nonEmptyRows = raw.filter((row) =>
          row.some((cell) => String(cell).trim() !== "")
        );

        if (nonEmptyRows.length === 0) {
          reject(new Error("Sheet kosong atau format tidak sesuai."));
          return;
        }

        // Deteksi baris header: cari baris pertama yang:
        //   1. Punya >= 3 sel non-kosong
        //   2. Semua sel non-kosong bertipe string dan bukan angka murni
        const headerRowIndex = nonEmptyRows.findIndex((row) => {
          const nonEmptyCells = row.filter((c) => String(c).trim() !== "");
          if (nonEmptyCells.length < 3) return false;
          return nonEmptyCells.every(
            (c) => typeof c === "string" && isNaN(Number(c))
          );
        });

        if (headerRowIndex === -1) {
          reject(new Error("Tidak ditemukan baris header yang valid di file ini."));
          return;
        }

        const headerRow = nonEmptyRows[headerRowIndex] as string[];
        const dataRows = nonEmptyRows.slice(headerRowIndex + 1);

        // Ambil baris sebelum header sebagai metadata/judul
        const titleRows = nonEmptyRows
          .slice(0, headerRowIndex)
          .map((row) => row.filter((c) => String(c).trim() !== "").join(" "))
          .filter((line) => line.trim() !== "");

        // Hanya pakai kolom yang punya nama header, lowercase untuk konsistensi
        const validCols = headerRow
          .map((h, i) => ({ name: String(h).trim().toLowerCase(), index: i }))
          .filter((c) => c.name !== "");

        // Konversi baris data → array of objects (key sudah lowercase)
        const jsonData: RowData[] = dataRows.map((row) => {
          const obj: RowData = {};
          validCols.forEach(({ name, index }) => {
            obj[name] = row[index] ?? "";
          });
          return obj;
        });

        const cols = validCols.map((c) => c.name);

        resolve({
          headers: cols,
          data: jsonData,
          fileName: file.name,
          titleRows,
        });
      } catch (error) {
        reject(new Error("Gagal membaca file. Pastikan file tidak rusak."));
      }
    };

    reader.onerror = () => {
      reject(new Error("Gagal membaca file."));
    };

    reader.readAsBinaryString(file);
  });
};

/**
 * Deteksi duplikasi berdasarkan name dan email
 */
export const findDuplicates = (
  data: RowData[],
  nameField = "name",
  emailField = "email"
): DuplicateResult => {
  const nameMap = new Map<string, RowData[]>();
  const emailMap = new Map<string, RowData[]>();

  for (const item of data) {
    const nameValue = String(item[nameField] ?? "").trim().toLowerCase();
    const emailValue = String(item[emailField] ?? "").trim().toLowerCase();

    // Skip jika kosong
    if (nameValue) {
      if (!nameMap.has(nameValue)) nameMap.set(nameValue, []);
      nameMap.get(nameValue)!.push(item);
    }

    if (emailValue) {
      if (!emailMap.has(emailValue)) emailMap.set(emailValue, []);
      emailMap.get(emailValue)!.push(item);
    }
  }

  const duplicateNames = [...nameMap.entries()]
    .filter(([, items]) => items.length > 1)
    .map(([key, items]) => ({ key, items }));

  const duplicateEmails = [...emailMap.entries()]
    .filter(([, items]) => items.length > 1)
    .map(([key, items]) => ({ key, items }));

  return { duplicateNames, duplicateEmails };
};

/**
 * Validasi ekstensi file
 */
export const isValidExcelFile = (file: File): boolean => {
  const ext = file.name.split(".").pop()?.toLowerCase();
  return ext === "xlsx" || ext === "xls" || ext === "csv";
};

// ─── Compare ────────────────────────────────────────────────────────────────

export interface RoleChange {
  email: string;
  name: string;
  oldRole: string;
  newRole: string;
  /** field lain yang juga berubah selain role */
  otherChanges: { field: string; oldValue: string; newValue: string }[];
}

export interface CompareResult {
  /** User ada di doc2 tapi tidak ada di doc1 (berdasarkan email) */
  added: RowData[];
  /** User ada di doc1 tapi tidak ada di doc2 (berdasarkan email) */
  removed: RowData[];
  /** User ada di kedua dokumen tapi role berubah */
  roleChanged: RoleChange[];
}

/**
 * Bandingkan dua dokumen berdasarkan kolom identifier unik yang dipilih user.
 * @param doc1            Data dokumen lama (sebelumnya)
 * @param doc2            Data dokumen baru (sekarang)
 * @param identifierField Nama kolom yang dijadikan identifier unik (misal: email, nik, username)
 * @param roleField       Nama kolom role, default "role"
 * @param nameField       Nama kolom name, default "name"
 */
export const compareDocuments = (
  doc1: RowData[],
  doc2: RowData[],
  identifierField = "email",
  roleField = "role",
  nameField = "name"
): CompareResult => {
  // Buat map email → row untuk masing-masing dokumen
  const map1 = new Map<string, RowData>();
  const map2 = new Map<string, RowData>();

  for (const row of doc1) {
    const key = String(row[identifierField] ?? "").trim().toLowerCase();
    if (key) map1.set(key, row);
  }
  for (const row of doc2) {
    const key = String(row[identifierField] ?? "").trim().toLowerCase();
    if (key) map2.set(key, row);
  }

  const added: RowData[] = [];
  const removed: RowData[] = [];
  const roleChanged: RoleChange[] = [];

  // User baru (ada di doc2, tidak ada di doc1)
  for (const [email, row] of map2) {
    if (!map1.has(email)) {
      added.push(row);
    }
  }

  // User hilang (ada di doc1, tidak ada di doc2)
  for (const [email, row] of map1) {
    if (!map2.has(email)) {
      removed.push(row);
    }
  }

  // User ada di kedua — cek perubahan role (dan field lain)
  for (const [email, row1] of map1) {
    const row2 = map2.get(email);
    if (!row2) continue;

    const oldRole = String(row1[roleField] ?? "").trim();
    const newRole = String(row2[roleField] ?? "").trim();

    if (oldRole.toLowerCase() !== newRole.toLowerCase()) {
      // Kumpulkan field lain yang juga berubah (selain email, role, dan No)
      const allFields = new Set([...Object.keys(row1), ...Object.keys(row2)]);
      const otherChanges: RoleChange["otherChanges"] = [];

      for (const field of allFields) {
        // Skip email, role, dan field "No" (case-insensitive)
        const fieldLower = field.toLowerCase();
        if (
          field === identifierField ||
          field === roleField ||
          fieldLower === "no" ||
          fieldLower === "no."
        ) {
          continue;
        }

        const v1 = String(row1[field] ?? "").trim();
        const v2 = String(row2[field] ?? "").trim();
        if (v1.toLowerCase() !== v2.toLowerCase()) {
          otherChanges.push({ field, oldValue: v1, newValue: v2 });
        }
      }

      roleChanged.push({
        email,
        name: String(row2[nameField] ?? row1[nameField] ?? "").trim(),
        oldRole,
        newRole,
        otherChanges,
      });
    }
  }

  return { added, removed, roleChanged };
};
