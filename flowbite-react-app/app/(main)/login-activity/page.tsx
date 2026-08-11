"use client";

import { useState } from "react";
import { FileUpload } from "@/components/ui/FileUpload";
import {
  parseExcelFile,
  isValidExcelFile,
  type ParseResult,
} from "@/app/utils/excelParser";
import {
  filterByLoginDate,
  formatDate,
  detectDateField,
  parsePeriodFromTitle,
  getShortcutDate,
  type LoginFilterResult,
  type PeriodInfo,
} from "@/app/utils/loginActivity";

// Pilihan shortcut periode
const SHORTCUT_OPTIONS = [
  { label: "1 bulan", months: 1 },
  { label: "3 bulan", months: 3 },
  { label: "6 bulan", months: 6 },
  { label: "12 bulan", months: 12 },
];

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="mt-4 p-4 text-sm text-red-800 bg-red-50 rounded-lg dark:bg-red-900 dark:text-red-300">
      {message}
    </div>
  );
}

function Badge({ count, type }: { count: number; type: "before" | "after" }) {
  const styles = {
    before: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300",
    after: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  };
  const labels = {
    before: "login sebelum tanggal",
    after: "login pada/setelah tanggal",
  };
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${styles[type]}`}>
      {count} user {labels[type]}
    </span>
  );
}

export default function LoginActivityPage() {
  const [parseResult, setParseResult]   = useState<ParseResult | null>(null);
  const [periodInfo, setPeriodInfo]     = useState<PeriodInfo | null>(null);
  const [fileError, setFileError]       = useState("");
  const [cutoffDate, setCutoffDate]     = useState("");
  const [selectedShortcut, setSelectedShortcut] = useState<string>("");
  const [filterResult, setFilterResult] = useState<LoginFilterResult | null>(null);
  const [filterError, setFilterError]   = useState("");
  const [isFiltering, setIsFiltering]   = useState(false);
  const [activeTab, setActiveTab]       = useState<"before" | "after">("before");
  const [dateField, setDateField]       = useState<string>("");

  const handleFileSelect = async (fileOrFileList: File | FileList) => {
    // Handle both File and FileList - for login activity, we only need the first file
    const file = fileOrFileList instanceof FileList ? fileOrFileList[0] : fileOrFileList;
    
    if (!file) {
      setFileError("Tidak ada file yang dipilih");
      return;
    }

    if (!isValidExcelFile(file)) {
      setFileError("Format tidak didukung. Gunakan .xlsx, .xls, atau .csv");
      return;
    }
    setFileError("");
    setFilterResult(null);
    setFilterError("");
    setCutoffDate("");
    setSelectedShortcut("");

    try {
      const result = await parseExcelFile(file);
      setParseResult(result);

      // Auto-detect kolom tanggal
      const detected = detectDateField(result.data, result.headers);
      setDateField(detected ?? "");

      // Parse judul Excel untuk deteksi periode
      const period = parsePeriodFromTitle(result.titleRows);
      setPeriodInfo(period);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Gagal membaca file.");
    }
  };

  const handleShortcutChange = (months: number) => {
    const key = String(months);
    // Toggle: klik ulang shortcut yang sama = batal
    if (selectedShortcut === key) {
      setSelectedShortcut("");
      setCutoffDate("");
      return;
    }
    setSelectedShortcut(key);
    const dateStr = getShortcutDate(periodInfo?.endDate ?? null, months);
    setCutoffDate(dateStr);
  };

  const handleDateChange = (value: string) => {
    setCutoffDate(value);
    // Jika user edit manual, lepas shortcut aktif
    setSelectedShortcut("");
  };

  const handleFilter = async () => {
    if (!parseResult) return;
    if (!cutoffDate) {
      setFilterError("Pilih tanggal batas atau shortcut periode terlebih dahulu.");
      return;
    }

    setFilterError("");
    setIsFiltering(true);
    setFilterResult(null);

    await new Promise((r) => setTimeout(r, 400));

    const cutoff = new Date(cutoffDate);
    cutoff.setHours(0, 0, 0, 0);

    const result = filterByLoginDate(
      parseResult.data,
      parseResult.headers,
      cutoff,
      dateField || undefined
    );

    if (!result.detectedDateField) {
      setFilterError("Tidak dapat mendeteksi kolom tanggal login. Pilih kolom secara manual.");
      setIsFiltering(false);
      return;
    }

    setFilterResult(result);
    setActiveTab("before");
    setIsFiltering(false);
  };

  const handleReset = () => {
    setParseResult(null);
    setPeriodInfo(null);
    setFileError("");
    setCutoffDate("");
    setSelectedShortcut("");
    setFilterResult(null);
    setFilterError("");
    setDateField("");
  };

  const displayHeaders = parseResult
    ? parseResult.headers.filter((h) => h !== "_parsedDate")
    : [];

  const tableData = filterResult
    ? activeTab === "before" ? filterResult.before : filterResult.onOrAfter
    : [];

  return (
    <div className="mx-auto px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">
        Login Activity
      </h1>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">
        Upload file Excel berisi data login, tentukan tanggal batas, lalu lihat user mana yang login sebelum tanggal tersebut.
      </p>

      {/* Step 1 — Upload */}
      <div className="mb-8">
        <StepHeader n={1} label="Upload File Excel" />

        {parseResult === null ? (
          <>
            <FileUpload
              id="upload-login"
              label="Upload File Login Activity"
              onFileSelect={handleFileSelect}
            />
            {fileError && <ErrorBanner message={fileError} />}
          </>
        ) : (
          <div className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg dark:bg-gray-800 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <svg className="w-8 h-8 text-green-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="text-sm font-semibold text-gray-800 dark:text-white">
                  {parseResult.fileName}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {parseResult.data.length} baris · {parseResult.headers.length} kolom
                  {periodInfo?.matchedText && (
                    <span className="ml-2 text-blue-600 dark:text-blue-400">
                      · Periode: <strong>{periodInfo.matchedText}</strong>
                      {periodInfo.endDate && (
                        <> (end: {formatDate(periodInfo.endDate)})</>
                      )}
                    </span>
                  )}
                </p>
              </div>
            </div>
            <button
              onClick={handleReset}
              className="cursor-pointer text-sm text-red-500 hover:text-red-700 dark:hover:text-red-400 font-medium shrink-0"
            >
              Ganti File
            </button>
          </div>
        )}
      </div>

      {/* Step 2 — Filter */}
      {parseResult && (
        <div className="mb-8">
          <StepHeader n={2} label="Tentukan Filter" />

          <div className="p-5 bg-white border border-gray-200 rounded-lg dark:bg-gray-800 dark:border-gray-700 space-y-5">
            {/* Kolom tanggal */}
            <div>
              <label className="block mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
                Kolom Tanggal Login
              </label>
              <select
                value={dateField}
                onChange={(e) => setDateField(e.target.value)}
                className="w-full sm:w-72 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
              >
                {/* <option value="">— Deteksi otomatis —</option> */}
                {parseResult.headers.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
              {dateField && (
                <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
                  Kolom yang digunakan: <strong>{dateField}</strong>
                </p>
              )}
            </div>

            {/* Shortcut periode */}
            <div>
              <label className="block mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                Shortcut Periode
                {periodInfo?.endDate && (
                  <span className="ml-2 text-xs font-normal text-gray-400">
                    (dihitung mundur dari {formatDate(periodInfo.endDate)})
                  </span>
                )}
                {!periodInfo?.endDate && (
                  <span className="ml-2 text-xs font-normal text-gray-400">
                    (dihitung mundur dari hari ini)
                  </span>
                )}
              </label>
              <div className="flex flex-wrap gap-2">
                {SHORTCUT_OPTIONS.map(({ label, months }) => {
                  const isActive = selectedShortcut === String(months);
                  return (
                    <button
                      key={months}
                      type="button"
                      onClick={() => handleShortcutChange(months)}
                      className={`cursor-pointer px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400 ${
                        isActive
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-600"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tanggal batas manual */}
            <div>
              <label className="block mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
                Tanggal Batas{" "}
                <span className="text-gray-400 font-normal">
                  (atau isi manual — user yang login sampai dengan tanggal ini)
                </span>
              </label>
              <input
                type="date"
                value={cutoffDate}
                onChange={(e) => handleDateChange(e.target.value)}
                max={
                  periodInfo?.endDate
                    ? toDateInputValue(periodInfo.endDate)
                    : undefined
                }
                className="w-full sm:w-72 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
              />
              {periodInfo?.endDate && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Maksimal: <strong>{formatDate(periodInfo.endDate)}</strong>{" "}
                  (akhir periode)
                </p>
              )}
            </div>

            <div className="pt-1">
              <button
                onClick={handleFilter}
                disabled={!cutoffDate || isFiltering}
                className={`cursor-pointer px-6 py-2.5 text-sm font-semibold rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  cutoffDate && !isFiltering
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-gray-200 text-gray-400 cursor-not-allowed dark:bg-gray-700 dark:text-gray-500"
                }`}
              >
                {isFiltering ? "Memfilter..." : "Tampilkan Hasil"}
              </button>
            </div>

            {filterError && <ErrorBanner message={filterError} />}
          </div>
        </div>
      )}

      {/* Loader */}
      {isFiltering && (
        <div className="flex flex-col items-center gap-4 py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
          <p className="text-sm text-gray-600 dark:text-gray-400">Sedang memfilter data...</p>
        </div>
      )}

      {/* Step 3 — Hasil */}
      {filterResult && !isFiltering && (
        <div>
          <StepHeader n={3} label="Hasil Filter" />

          <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
            Kolom tanggal:{" "}
            <strong className="text-gray-700 dark:text-gray-300">
              {filterResult.detectedDateField}
            </strong>
            {" · "}Batas:{" "}
            <strong className="text-gray-700 dark:text-gray-300">
              {cutoffDate
                ? new Date(cutoffDate).toLocaleDateString("id-ID", {
                    day: "2-digit", month: "long", year: "numeric",
                  })
                : "—"}
            </strong>
          </p>

          <div className="flex flex-wrap gap-2 mb-4">
            <Badge count={filterResult.before.length} type="before" />
            <Badge count={filterResult.onOrAfter.length} type="after" />
          </div>

          {/* Tabs */}
          <div className="flex border-b border-gray-200 dark:border-gray-700 mb-4">
            {(["before", "after"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`cursor-pointer px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab
                    ? "border-blue-600 text-blue-600 dark:text-blue-400"
                    : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                }`}
              >
                {tab === "before" ? "Sebelum Tanggal" : "Setelah Tanggal"}
                <span className={`ml-2 px-1.5 py-0.5 rounded text-xs ${
                  tab === "before"
                    ? "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300"
                    : "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                }`}>
                  {tab === "before" ? filterResult.before.length : filterResult.onOrAfter.length}
                </span>
              </button>
            ))}
          </div>

          {/* Tabel */}
          {tableData.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-500 dark:text-gray-400 bg-white rounded-lg border border-gray-200 dark:bg-gray-800 dark:border-gray-700">
              Tidak ada data untuk kategori ini.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr>
                    {displayHeaders.map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className={`divide-y divide-gray-200 dark:divide-gray-700 ${
                  activeTab === "before"
                    ? "bg-orange-50 dark:bg-orange-900/5"
                    : "bg-green-50 dark:bg-green-900/5"
                }`}>
                  {tableData.map((row, i) => (
                    <tr key={i} className="hover:bg-white/60 dark:hover:bg-white/5">
                      {displayHeaders.map((h) => {
                        const isDateCol = h === filterResult.detectedDateField;
                        const cellVal = isDateCol
                          ? formatDate(row._parsedDate)
                          : String(row[h] ?? "");
                        return (
                          <td key={h} className={`px-4 py-3 whitespace-nowrap ${
                            isDateCol
                              ? "font-medium text-blue-700 dark:text-blue-400"
                              : "text-gray-700 dark:text-gray-300"
                          }`}>
                            {cellVal}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Format Date ke YYYY-MM-DD tanpa konversi timezone (untuk input[type="date"] max/min) */
function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function StepHeader({ n, label }: { n: number; label: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold shrink-0">
        {n}
      </span>
      <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300">{label}</h2>
    </div>
  );
}
