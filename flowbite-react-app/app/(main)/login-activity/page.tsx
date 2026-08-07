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
  type LoginFilterResult,
} from "@/app/utils/loginActivity";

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
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [fileError, setFileError] = useState("");
  const [cutoffDate, setCutoffDate] = useState("");
  const [filterResult, setFilterResult] = useState<LoginFilterResult | null>(null);
  const [filterError, setFilterError] = useState("");
  const [isFiltering, setIsFiltering] = useState(false);
  const [activeTab, setActiveTab] = useState<"before" | "after">("before");
  const [dateField, setDateField] = useState<string>("");

  const handleFileSelect = async (file: File) => {
    if (!isValidExcelFile(file)) {
      setFileError("Format tidak didukung. Gunakan .xlsx, .xls, atau .csv");
      return;
    }
    setFileError("");
    setFilterResult(null);
    setFilterError("");

    try {
      const result = await parseExcelFile(file);
      setParseResult(result);
      const detected = detectDateField(result.data, result.headers);
      setDateField(detected ?? "");
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Gagal membaca file.");
    }
  };

  const handleFilter = async () => {
    if (!parseResult) return;
    if (!cutoffDate) {
      setFilterError("Pilih tanggal batas terlebih dahulu.");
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
    setFileError("");
    setCutoffDate("");
    setFilterResult(null);
    setFilterError("");
    setDateField("");
  };

  const displayHeaders = parseResult
    ? parseResult.headers.filter((h) => h !== "_parsedDate")
    : [];

  const tableData = filterResult
    ? activeTab === "before"
      ? filterResult.before
      : filterResult.onOrAfter
    : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">
        Login Activity
      </h1>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">
        Upload file Excel berisi data login, tentukan tanggal batas, lalu lihat user mana yang login sebelum tanggal tersebut.
      </p>

      {/* Step 1 — Upload */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold">1</span>
          <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300">Upload File Excel</h2>
        </div>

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
              <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="text-sm font-semibold text-gray-800 dark:text-white">{parseResult.fileName}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {parseResult.data.length} baris · {parseResult.headers.length} kolom
                </p>
              </div>
            </div>
            <button
              onClick={handleReset}
              className="text-sm text-red-500 hover:text-red-700 dark:hover:text-red-400 font-medium"
            >
              Ganti File
            </button>
          </div>
        )}
      </div>

      {/* Step 2 — Filter */}
      {parseResult && (
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold">2</span>
            <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300">Tentukan Filter</h2>
          </div>

          <div className="p-5 bg-white border border-gray-200 rounded-lg dark:bg-gray-800 dark:border-gray-700 space-y-4">
            <div>
              <label className="block mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
                Kolom Tanggal Login
              </label>
              <select
                value={dateField}
                onChange={(e) => setDateField(e.target.value)}
                className="w-full sm:w-72 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
              >
                <option value="">— Deteksi otomatis —</option>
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

            <div>
              <label className="block mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
                Tanggal Batas{" "}
                <span className="text-gray-400 font-normal">(tampilkan user yang login sebelum tanggal ini)</span>
              </label>
              <input
                type="date"
                value={cutoffDate}
                onChange={(e) => setCutoffDate(e.target.value)}
                className="w-full sm:w-72 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
              />
            </div>

            <div className="pt-1">
              <button
                onClick={handleFilter}
                disabled={!cutoffDate || isFiltering}
                className={`px-6 py-2.5 text-sm font-semibold rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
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
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="text-sm text-gray-600 dark:text-gray-400">Sedang memfilter data...</p>
        </div>
      )}

      {/* Step 3 — Hasil */}
      {filterResult && !isFiltering && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold">3</span>
            <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300">Hasil Filter</h2>
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
            Kolom tanggal:{" "}
            <strong className="text-gray-700 dark:text-gray-300">{filterResult.detectedDateField}</strong>
            {" · "}Batas:{" "}
            <strong className="text-gray-700 dark:text-gray-300">
              {cutoffDate
                ? new Date(cutoffDate).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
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
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab
                    ? "border-blue-600 text-blue-600 dark:text-blue-400"
                    : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                }`}
              >
                {tab === "before" ? "Sebelum Tanggal" : "Pada / Setelah Tanggal"}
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
