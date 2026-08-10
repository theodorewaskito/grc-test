"use client";

import { useState } from "react";
import { FileUpload } from "./FileUpload";
import {
  analyzeForm,
  formatConfidence,
  confidenceBadgeClass,
  type AnalyzeFormResult,
  type ExtractedField,
} from "@/app/utils/documentIntelligence";

function FieldTable({ fields, emptyMessage }: { fields: ExtractedField[]; emptyMessage: string }) {
  if (fields.length === 0) {
    return (
      <p className="text-sm text-gray-500 italic dark:text-gray-400">{emptyMessage}</p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
        <thead className="bg-gray-100 dark:bg-gray-700">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider w-1/3">
              Field
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">
              Nilai
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider w-24">
              Confidence
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200 dark:bg-gray-800 dark:divide-gray-700">
          {fields.map((field, i) => (
            <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-700">
              <td className="px-4 py-3 font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">
                {field.key}
              </td>
              <td className="px-4 py-3 text-gray-700 dark:text-gray-300 max-w-xs break-words">
                {field.value || <span className="italic text-gray-400">—</span>}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${confidenceBadgeClass(field.confidence)}`}>
                  {formatConfidence(field.confidence)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FormAnalyzer() {
  const [result, setResult]     = useState<AnalyzeFormResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fileName, setFileName]   = useState("");
  const [activeTab, setActiveTab] = useState<"fields" | "kv">("fields");

  const handleFileSelect = async (file: File) => {
    setFileName(file.name);
    setResult(null);
    setIsLoading(true);

    const res = await analyzeForm(file);
    
    // Log ke console untuk debugging
    console.log("=== Azure Form Recognizer Result ===");
    console.log("Success:", res.success);
    if (res.success && res.raw) {
      // console.log("Full Response:", res.raw);
      // console.log("Content:", res.raw.content);
      if (res.raw.pages) {
        console.log("Pages:", res.raw.pages.length);
      }
      if (res.raw.tables) {
        console.log("Tables:", res.raw.tables.length);
      }
    } else {
      console.error("Error:", res.error);
    }
    console.log("=====================================");
    
    setResult(res);
    // Default ke tab yang punya data
    setActiveTab(res.fields.length > 0 ? "fields" : "kv");
    setIsLoading(false);
  };

  const handleReset = () => {
    setResult(null);
    setFileName("");
  };

  const totalExtracted = result
    ? result.fields.length + result.keyValuePairs.length
    : 0;

  return (
    <div className="mt-10 border-t border-gray-200 dark:border-gray-700 pt-8">
      {/* Header */}
      <div className="mb-5">
        <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-1">
          Analisis Formulir Baru
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Upload formulir (PDF/gambar) untuk diekstrak datanya menggunakan Azure Document Intelligence.
          Mendukung format PDF, JPG, PNG, TIFF.
        </p>
      </div>

      {/* Upload area */}
      {!result && !isLoading && (
        <FileUpload
          id="upload-form-analyzer"
          label="Upload Formulir"
          onFileSelect={handleFileSelect}
          accept=".pdf,.jpg,.jpeg,.png,.tiff,.bmp"
        />
      )}

      {/* File info bar */}
      {(isLoading || result) && (
        <div className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg dark:bg-gray-800 dark:border-gray-700 mb-5">
          <div className="flex items-center gap-3">
            <svg
              className="w-7 h-7 text-blue-500 shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{fileName}</p>
              {result?.success && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {totalExtracted} field diekstrak
                </p>
              )}
            </div>
          </div>
          {!isLoading && (
            <button
              onClick={handleReset}
              className="cursor-pointer text-sm text-red-500 hover:text-red-700 dark:hover:text-red-400 font-medium"
            >
              Ganti File
            </button>
          )}
        </div>
      )}

      {/* Loader */}
      {isLoading && (
        <div className="flex flex-col items-center gap-4 py-12">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Menganalisis dokumen dengan Azure Document Intelligence...
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Biasanya memakan waktu 5–15 detik
          </p>
        </div>
      )}

      {/* Error */}
      {result && !result.success && (
        <div className="p-4 text-sm text-red-800 bg-red-50 rounded-lg dark:bg-red-900/30 dark:text-red-300">
          <strong>Gagal menganalisis:</strong> {result.error}
        </div>
      )}

      {/* Hasil */}
      {result?.success && (
        <div>
          {/* Raw JSON Display */}
          <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
            <details className="cursor-pointer">
              <summary className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                📋 Raw JSON Response (klik untuk expand)
              </summary>
              <pre className="mt-3 p-3 bg-white dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-600 overflow-x-auto text-xs text-gray-700 dark:text-gray-300 max-h-96 overflow-y-auto">
                {JSON.stringify(result.raw, null, 2)}
              </pre>
            </details>
          </div>

          {totalExtracted === 0 ? (
            <div className="p-4 text-sm text-gray-500 bg-gray-50 rounded-lg dark:bg-gray-800 dark:text-gray-400">
              Tidak ada field yang berhasil diekstrak. Pastikan model yang dikonfigurasi sesuai
              dengan jenis formulir yang diupload.
            </div>
          ) : (
            <>
              {/* Tabs — hanya tampil jika ada kedua jenis data */}
              {result.fields.length > 0 && result.keyValuePairs.length > 0 && (
                <div className="flex border-b border-gray-200 dark:border-gray-700 mb-4">
                  <button
                    onClick={() => setActiveTab("fields")}
                    className={`cursor-pointer px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === "fields"
                        ? "border-blue-600 text-blue-600 dark:text-blue-400"
                        : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400"
                    }`}
                  >
                    Structured Fields
                    <span className="ml-2 px-1.5 py-0.5 rounded text-xs bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                      {result.fields.length}
                    </span>
                  </button>
                  <button
                    onClick={() => setActiveTab("kv")}
                    className={`cursor-pointer px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === "kv"
                        ? "border-blue-600 text-blue-600 dark:text-blue-400"
                        : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400"
                    }`}
                  >
                    Key-Value Pairs
                    <span className="ml-2 px-1.5 py-0.5 rounded text-xs bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                      {result.keyValuePairs.length}
                    </span>
                  </button>
                </div>
              )}

              {/* Tabel */}
              {(activeTab === "fields" || result.keyValuePairs.length === 0) && (
                <FieldTable
                  fields={result.fields}
                  emptyMessage="Tidak ada structured fields. Lihat tab Key-Value Pairs."
                />
              )}
              {(activeTab === "kv" || result.fields.length === 0) && (
                <FieldTable
                  fields={result.keyValuePairs}
                  emptyMessage="Tidak ada key-value pairs yang terdeteksi."
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
