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

export interface FieldChange {
  field: string;
  oldValue: string;
  newValue: string;
}

export interface RoleChange {
  email: string;
  name: string;
  oldRole: string;
  newRole: string;
  /** field lain yang juga berubah selain role */
  otherChanges: FieldChange[];
}

/**
 * Perubahan data selain role — termasuk perubahan identifier (email/username)
 * yang terdeteksi lewat pencocokan nama.
 */
export interface DataChange {
  /** Identifier lama (mungkin berubah jika identifierChanged = true) */
  oldIdentifier: string;
  /** Identifier baru */
  newIdentifier: string;
  /** true jika field identifier itu sendiri yang berubah */
  identifierChanged: boolean;
  name: string;
  changes: FieldChange[];
  /** Baris lama (doc1) */
  oldRow: RowData;
  /** Baris baru (doc2) */
  newRow: RowData;
}

export interface CompareResult {
  /** User ada di doc2 tapi tidak ada di doc1 (berdasarkan identifier) */
  added: RowData[];
  /** User ada di doc1 tapi tidak ada di doc2 (berdasarkan identifier) */
  removed: RowData[];
  /** User ada di kedua dokumen dan role berubah */
  roleChanged: RoleChange[];
  /** User ada di kedua dokumen dan ada field lain yang berubah (selain role), atau identifier berubah */
  dataChanged: DataChange[];
}

/** Kolom yang diabaikan saat menghitung perubahan field */
const SKIP_FIELDS = new Set(["no", "no."]);

function collectFieldChanges(
  row1: RowData,
  row2: RowData,
  skipFields: string[]
): FieldChange[] {
  const allFields = new Set([...Object.keys(row1), ...Object.keys(row2)]);
  const changes: FieldChange[] = [];
  for (const field of allFields) {
    if (SKIP_FIELDS.has(field.toLowerCase())) continue;
    if (skipFields.includes(field)) continue;
    const v1 = String(row1[field] ?? "").trim();
    const v2 = String(row2[field] ?? "").trim();
    if (v1.toLowerCase() !== v2.toLowerCase()) {
      changes.push({ field, oldValue: v1, newValue: v2 });
    }
  }
  return changes;
}

/**
 * Bandingkan dua dokumen berdasarkan kolom identifier unik yang dipilih user.
 *
 * Logika khusus:
 * - Jika user tampaknya "hilang" dari doc1 dan "muncul" di doc2 dengan nama
 *   yang sama, itu dianggap perubahan identifier (bukan benar-benar baru/hapus)
 *   dan dimasukkan ke dataChanged.
 * - Jika user ada di kedua dokumen (matched by identifier) tapi ada field
 *   selain role yang berubah, dimasukkan ke dataChanged.
 * - Perubahan dari nilai berisi ke kosong (atau sebaliknya) tetap dihitung
 *   sebagai perubahan data, bukan add/remove.
 */
export const compareDocuments = (
  doc1: RowData[],
  doc2: RowData[],
  identifierField = "email",
  roleField = "role",
  nameField = "name"
): CompareResult => {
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

  const addedRaw: RowData[] = [];
  const removedRaw: RowData[] = [];
  const roleChanged: RoleChange[] = [];
  const dataChanged: DataChange[] = [];

  // ── Pass 1: identifier-matched users ──────────────────────────────────────
  for (const [id, row1] of map1) {
    const row2 = map2.get(id);
    if (!row2) continue;

    const oldRole = String(row1[roleField] ?? "").trim();
    const newRole = String(row2[roleField] ?? "").trim();
    const roleChangedFlag = oldRole.toLowerCase() !== newRole.toLowerCase();

    // Collect all non-identifier, non-role changes
    const otherChanges = collectFieldChanges(row1, row2, [identifierField, roleField]);

    if (roleChangedFlag) {
      roleChanged.push({
        email: id,
        name: String(row2[nameField] ?? row1[nameField] ?? "").trim(),
        oldRole,
        newRole,
        otherChanges,
      });
    } else if (otherChanges.length > 0) {
      // Role sama tapi ada field lain yang berubah
      dataChanged.push({
        oldIdentifier: id,
        newIdentifier: id,
        identifierChanged: false,
        name: String(row2[nameField] ?? row1[nameField] ?? "").trim(),
        changes: otherChanges,
        oldRow: row1,
        newRow: row2,
      });
    }
  }

  // ── Pass 2: apparent add/remove ────────────────────────────────────────────
  for (const [id, row] of map2) {
    if (!map1.has(id)) addedRaw.push(row);
  }
  for (const [id, row] of map1) {
    if (!map2.has(id)) removedRaw.push(row);
  }

  // ── Pass 3: reconcile identifier renames via name matching ─────────────────
  // If a row in removedRaw and a row in addedRaw share the same name,
  // treat it as a DataChange (identifier was updated) instead of add+remove.
  const reconciledAddedKeys = new Set<string>();
  const reconciledRemovedKeys = new Set<string>();

  for (const removedRow of removedRaw) {
    const removedName = String(removedRow[nameField] ?? "").trim().toLowerCase();
    if (!removedName) continue;

    const matchingAdded = addedRaw.find(
      (r) =>
        String(r[nameField] ?? "").trim().toLowerCase() === removedName &&
        !reconciledAddedKeys.has(String(r[identifierField] ?? "").trim().toLowerCase())
    );

    if (matchingAdded) {
      const oldId = String(removedRow[identifierField] ?? "").trim().toLowerCase();
      const newId = String(matchingAdded[identifierField] ?? "").trim().toLowerCase();

      reconciledRemovedKeys.add(oldId);
      reconciledAddedKeys.add(newId);

      // Collect all changed fields (including the identifier itself)
      const allChanges = collectFieldChanges(removedRow, matchingAdded, []);

      dataChanged.push({
        oldIdentifier: oldId,
        newIdentifier: newId,
        identifierChanged: oldId !== newId,
        name: String(matchingAdded[nameField] ?? removedRow[nameField] ?? "").trim(),
        changes: allChanges,
        oldRow: removedRow,
        newRow: matchingAdded,
      });
    }
  }

  // Final add/remove — exclude reconciled pairs
  const added = addedRaw.filter(
    (r) => !reconciledAddedKeys.has(String(r[identifierField] ?? "").trim().toLowerCase())
  );
  const removed = removedRaw.filter(
    (r) => !reconciledRemovedKeys.has(String(r[identifierField] ?? "").trim().toLowerCase())
  );

  return { added, removed, roleChanged, dataChanged };
};
