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
  
  // AI Interpretation states
  const [aiInterpretation, setAiInterpretation] = useState("");
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [interpretError, setInterpretError] = useState("");

  const handleFileSelect = async (file: File) => {
    setFileName(file.name);
    setResult(null);
    setIsLoading(true);

    const res = await analyzeForm(file);
    
    // Log ke console untuk debugging
    console.log("=== Azure Form Recognizer Result ===");
    console.log("Success:", res.success);
    if (res.success && res.raw) {
      console.log("Full Response:", res.raw);
      console.log("Content:", res.raw.content);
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
    setAiInterpretation("");
    setInterpretError("");
  };

  const handleInterpret = async () => {
    if (!result?.raw) return;

    setIsInterpreting(true);
    setInterpretError("");
    setAiInterpretation("");

    try {
      const response = await fetch("/api/interpret-form", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          analyzeResult: result.raw,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Gagal menginterpretasi formulir");
      }

      // Read streaming response
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("Stream tidak tersedia");
      }

      let accumulated = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") continue;

            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                accumulated += parsed.content;
                setAiInterpretation(accumulated);
              }
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (error) {
      console.error("[AI Interpretation] Error:", error);
      setInterpretError(
        error instanceof Error ? error.message : "Gagal menginterpretasi formulir"
      );
    } finally {
      setIsInterpreting(false);
    }
  };

  const totalExtracted = result
    ? result.fields.length + result.keyValuePairs.length
    : 0;

  return (
    <div className="bg-white border border-gray-200 rounded-lg dark:bg-gray-800 dark:border-gray-700 p-6">;
      {/* Header */}
      <div className="mb-5">
        <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-1">
          Analisis Formulir Baru
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Upload formulir (DOC/PDF/gambar) untuk diekstrak datanya menggunakan Azure Document Intelligence.
          Mendukung format PDF, DOC, JPG, PNG, TIFF.
        </p>
      </div>

      {/* Upload area */}
      {!result && !isLoading && (
        <FileUpload
          id="upload-form-analyzer"
          label="Upload Formulir"
          onFileSelect={handleFileSelect}
          accept=".pdf, .doc, .docx, .jpg,.jpeg,.png,.tiff,.bmp"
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

          {/* AI Interpretation Section */}
          <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-700 rounded-lg border border-blue-200 dark:border-gray-600">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-800 dark:text-white flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
                Interpretasi AI
              </h3>
              <button
                onClick={handleInterpret}
                disabled={isInterpreting}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed rounded-lg transition-colors"
              >
                {isInterpreting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Menganalisis...
                  </span>
                ) : (
                  "🤖 Interpretasi dengan AI"
                )}
              </button>
            </div>

            {interpretError && (
              <div className="p-3 text-sm text-red-800 bg-red-100 dark:bg-red-900/30 dark:text-red-300 rounded border border-red-200 dark:border-red-800">
                ❌ {interpretError}
              </div>
            )}

            {aiInterpretation && (
              <div className="p-4 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-600">
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <div className="whitespace-pre-wrap text-gray-700 dark:text-gray-300">
                    {aiInterpretation}
                  </div>
                </div>
              </div>
            )}

            {!aiInterpretation && !interpretError && !isInterpreting && (
              <p className="text-xs text-gray-600 dark:text-gray-400">
                Klik tombol di atas untuk mendapatkan interpretasi dari Azure OpenAI tentang isi formulir ini.
              </p>
            )}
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