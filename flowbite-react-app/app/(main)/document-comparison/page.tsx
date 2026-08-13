"use client";

import { useState, useEffect } from "react";
import { FileUpload } from "@/components/ui/FileUpload";
import { DataTable } from "@/components/ui/DataTable";
import { CompareResult } from "@/components/ui/CompareResult";
import { FormAnalyzer } from "@/components/ui/FormAnalyzer";
import {
  AIvsExcelComparison,
  parseAIInterpretation,
  type ParsedFormFile,
} from "@/components/ui/AIvsExcelComparison";
import {
  parseExcelFile,
  findDuplicates,
  compareDocuments,
  isValidExcelFile,
  type ParseResult,
  type DuplicateResult,
  type CompareResult as CompareResultType,
} from "@/app/utils/excelParser";
import type { AnalyzeFormResult } from "@/app/utils/documentIntelligence";

interface DocumentState {
  parseResult: ParseResult | null;
  duplicates: DuplicateResult | null;
  error: string;
}

// Add ProcessedFile interface for form analysis
interface ProcessedFile {
  id: string;
  name: string;
  result: AnalyzeFormResult;
  aiInterpretation: string;
  isInterpreting: boolean;
  interpretError: string;
}

const initialDocumentState: DocumentState = {
  parseResult: null,
  duplicates: null,
  error: "",
};

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="mt-4 p-4 text-sm text-red-800 bg-red-50 rounded-lg dark:bg-red-900 dark:text-red-300">
      {message}
    </div>
  );
}

export default function FormAnalysisPage() {
  // Form Analysis state (Primary - moved to top)
  const [processedFiles, setProcessedFiles] = useState<ProcessedFile[]>([]);
  const [allInterpretationsComplete, setAllInterpretationsComplete] = useState(false);

  // Document Comparison state (Secondary)
  const [doc1, setDoc1] = useState<DocumentState>(initialDocumentState);
  const [doc2, setDoc2] = useState<DocumentState>(initialDocumentState);
  const [compareResult, setCompareResult] = useState<CompareResultType | null>(null);
  const [compareError, setCompareError] = useState("");
  const [isComparing, setIsComparing] = useState(false);
  const [identifierField, setIdentifierField] = useState<string>("");

  // AI vs Excel cross-comparison state
  const [aiVsExcelForms, setAiVsExcelForms] = useState<ParsedFormFile[] | null>(null);
  const [aiVsExcelError, setAiVsExcelError] = useState("");

  // Check if all AI interpretations are complete
  useEffect(() => {
    const totalFiles = processedFiles.length;
    const completedInterpretations = processedFiles.filter(file => 
      file.aiInterpretation !== "" || file.interpretError !== ""
    ).length;
    
    const allComplete = totalFiles > 0 && completedInterpretations === totalFiles;
    setAllInterpretationsComplete(allComplete);
  }, [processedFiles]);

  const handleFileSelect = async (
    fileOrFileList: File | FileList,
    setter: React.Dispatch<React.SetStateAction<DocumentState>>
  ) => {
    // Handle both File and FileList - for document comparison, we only need the first file
    const file = fileOrFileList instanceof FileList ? fileOrFileList[0] : fileOrFileList;
    
    if (!file) {
      setter({ ...initialDocumentState, error: "Tidak ada file yang dipilih" });
      return;
    }

    if (!isValidExcelFile(file)) {
      setter({ ...initialDocumentState, error: "Format tidak didukung. Gunakan .xlsx, .xls, atau .csv" });
      return;
    }

    try {
      const result = await parseExcelFile(file);
      const duplicates = findDuplicates(result.data);
      setter({ parseResult: result, duplicates, error: "" });
    } catch (err) {
      setter({
        ...initialDocumentState,
        error: err instanceof Error ? err.message : "Gagal membaca file.",
      });
    }

    setCompareResult(null);
    setCompareError("");
    setIdentifierField("");
  };

  const handleReset = (setter: React.Dispatch<React.SetStateAction<DocumentState>>) => {
    setter(initialDocumentState);
    setCompareResult(null);
    setCompareError("");
    setIdentifierField("");
  };

  const handleCompare = async () => {
    if (!doc1.parseResult || !doc2.parseResult) {
      setCompareError("Upload kedua dokumen terlebih dahulu sebelum membandingkan.");
      return;
    }
    if (!identifierField) {
      setCompareError("Pilih kolom pembanding terlebih dahulu.");
      return;
    }
    setCompareError("");
    setIsComparing(true);
    setCompareResult(null);
    // Reset AI vs Excel result when re-comparing
    setAiVsExcelForms(null);
    setAiVsExcelError("");

    await new Promise((resolve) => setTimeout(resolve, 500));

    const result = compareDocuments(
      doc1.parseResult.data,
      doc2.parseResult.data,
      identifierField
    );
    setCompareResult(result);
    setIsComparing(false);
  };

  const handleAIvsExcel = () => {
    setAiVsExcelError("");
    setAiVsExcelForms(null);

    const parsed: ParsedFormFile[] = [];
    const failed: string[] = [];

    for (const file of processedFiles) {
      if (!file.aiInterpretation) continue;
      const interpretation = parseAIInterpretation(file.aiInterpretation);
      if (!interpretation) {
        failed.push(file.name);
        continue;
      }
      parsed.push({ fileName: file.name, interpretation });
    }

    if (parsed.length === 0) {
      setAiVsExcelError(
        failed.length > 0
          ? `Gagal mem-parsing hasil interpretasi AI dari: ${failed.join(", ")}. Pastikan AI mengembalikan JSON yang valid.`
          : "Tidak ada interpretasi AI yang tersedia. Jalankan interpretasi terlebih dahulu."
      );
      return;
    }

    if (failed.length > 0) {
      setAiVsExcelError(`Peringatan: ${failed.length} file gagal di-parse (${failed.join(", ")}) dan dilewati.`);
    }

    setAiVsExcelForms(parsed);
  };

  // Kolom yang ada di kedua dokumen (intersection) — pilihan valid untuk identifier
  const sharedHeaders = doc1.parseResult && doc2.parseResult
    ? doc1.parseResult.headers.filter((h) =>
        doc2.parseResult!.headers.includes(h)
      )
    : [];

  const mergedHeaders = doc1.parseResult?.headers ?? doc2.parseResult?.headers ?? [];
  const bothReady = !!doc1.parseResult && !!doc2.parseResult;

  // Calculate progress
  const totalFiles = processedFiles.length;
  const completedInterpretations = processedFiles.filter(file => 
    file.aiInterpretation !== "" || file.interpretError !== ""
  ).length;

  return (
    <div className="mx-auto px-4 py-8 sm:px-6 lg:px-8">
      {/* Updated Page Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">
          📄 Analisis Formulir & Perbandingan Dokumen
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Workflow terpandu: Analisis formulir terlebih dahulu, kemudian lakukan perbandingan dokumen.
        </p>
        
        {/* Step indicators */}
        <div className="mt-4 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold">
              1
            </span>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Analisis Formulir Multi-File
            </span>
            {allInterpretationsComplete && (
              <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </div>
          
          <div className={`flex items-center gap-2 ${!allInterpretationsComplete ? 'opacity-50' : ''}`}>
            <span className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
              allInterpretationsComplete ? 'bg-blue-600 text-white' : 'bg-gray-300 text-gray-600'
            }`}>
              2
            </span>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Perbandingan Dokumen Excel
            </span>
          </div>
        </div>
      </div>

      {/* Progress indicator when files are being processed */}
      {!allInterpretationsComplete && totalFiles > 0 && (
        <div className="mb-8 p-4 bg-blue-50 border border-blue-200 rounded-lg dark:bg-blue-900/20 dark:border-blue-800">
          <div className="flex items-center gap-3">
            <svg className="animate-spin w-5 h-5 text-blue-600" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <div className="flex-1">
              <div className="text-sm font-medium text-blue-800 dark:text-blue-300">
                Menunggu analisis formulir selesai... ({completedInterpretations}/{totalFiles})
              </div>
              <div className="text-blue-600 dark:text-blue-400 text-xs">
                Perbandingan dokumen akan muncul setelah semua interpretasi AI selesai.
              </div>
              <div className="mt-2 bg-blue-200 rounded-full h-2 dark:bg-blue-700">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${totalFiles > 0 ? (completedInterpretations / totalFiles) * 100 : 0}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 1: Form Analysis Multi-File (PRIMARY FEATURE) */}
      <div className="mb-16">
        <FormAnalyzer 
          processedFiles={processedFiles}
          setProcessedFiles={setProcessedFiles}
          allInterpretationsComplete={allInterpretationsComplete}
        />
      </div>

      {/* STEP 2: Document Comparison (APPEARS AFTER AI COMPLETE) */}
      {allInterpretationsComplete && (
        <div className="border-t border-gray-200 pt-16 dark:border-gray-700">
          {/* Completion celebration message */}
          <div className="mb-8 p-4 bg-green-50 border border-green-200 rounded-lg dark:bg-green-900/20 dark:border-green-800">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="text-sm">
                <div className="font-medium text-green-800 dark:text-green-300">
                  🎉 Semua analisis formulir selesai!
                </div>
                <div className="text-green-600 dark:text-green-400">
                  Sekarang Anda bisa menggunakan fitur perbandingan dokumen Excel di bawah ini.
                </div>
              </div>
            </div>
          </div>

          <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-6 flex items-center gap-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-600 text-white text-sm font-bold">
              2
            </span>
            📊 Perbandingan Dokumen Excel
          </h2>
          <p className="text-sm text-gray-500 mb-8 dark:text-gray-400">
            Bandingkan dua dokumen Excel untuk melihat perbedaan data, user baru, user hilang, dan perubahan role.
          </p>

          {/* Upload area – 2 kolom */}
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {/* Dokumen 1 */}
            <div>
              <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-3">
                Dokumen 1 <span className="text-xs font-normal text-gray-400">(sebelumnya)</span>
              </h3>
              {doc1.parseResult === null ? (
                <>
                  <FileUpload
                    id="upload-doc1"
                    label="Upload Dokumen 1"
                    onFileSelect={(fileOrFileList) => handleFileSelect(fileOrFileList, setDoc1)}
                  />
                  {doc1.error && <ErrorBanner message={doc1.error} />}
                </>
              ) : (
                <DataTable
                  fileName={doc1.parseResult.fileName}
                  headers={doc1.parseResult.headers}
                  data={doc1.parseResult.data}
                  duplicates={doc1.duplicates!}
                  onReset={() => handleReset(setDoc1)}
                />
              )}
            </div>

            {/* Dokumen 2 */}
            <div>
              <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-3">
                Dokumen 2 <span className="text-xs font-normal text-gray-400">(sekarang)</span>
              </h3>
              {doc2.parseResult === null ? (
                <>
                  <FileUpload
                    id="upload-doc2"
                    label="Upload Dokumen 2"
                    onFileSelect={(fileOrFileList) => handleFileSelect(fileOrFileList, setDoc2)}
                  />
                  {doc2.error && <ErrorBanner message={doc2.error} />}
                </>
              ) : (
                <DataTable
                  fileName={doc2.parseResult.fileName}
                  headers={doc2.parseResult.headers}
                  data={doc2.parseResult.data}
                  duplicates={doc2.duplicates!}
                  onReset={() => handleReset(setDoc2)}
                />
              )}
            </div>
          </div>

          {/* Pilihan kolom pembanding — muncul setelah kedua dokumen diupload */}
          {bothReady && (
            <div className="mt-8 p-5 bg-white border border-gray-200 rounded-lg dark:bg-gray-800 dark:border-gray-700">
              <label className="block mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
                Kolom Pembanding{" "}
                <span className="font-normal text-gray-400">
                  (kolom yang dipakai sebagai identifier unik tiap user)
                </span>
              </label>
              <select
                value={identifierField}
                onChange={(e) => {
                  setIdentifierField(e.target.value);
                  setCompareResult(null);
                  setCompareError("");
                }}
                className="w-full sm:w-72 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
              >
                <option value="" disabled>— Pilih kolom —</option>
                {sharedHeaders.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
              {identifierField && (
                <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
                  Membandingkan berdasarkan: <strong>{identifierField}</strong>
                </p>
              )}
              {sharedHeaders.length === 0 && (
                <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                  Tidak ada kolom yang sama antara kedua dokumen.
                </p>
              )}
            </div>
          )}

          {/* Tombol Compare */}
          <div className="mt-8 flex flex-col items-center gap-3">
            <button
              onClick={handleCompare}
              disabled={!bothReady || !identifierField || isComparing}
              className={`cursor-pointer px-8 py-3 text-sm font-semibold rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                bothReady && identifierField && !isComparing
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "cursor-not-allowed bg-gray-200 text-gray-400 dark:bg-gray-700 dark:text-gray-500"
              }`}
            >
              {isComparing ? "Membandingkan..." : "Bandingkan Dokumen"}
            </button>
            {!bothReady && !isComparing && (
              <p className="text-xs text-gray-400 dark:text-gray-500">
                Upload kedua dokumen untuk mengaktifkan perbandingan
              </p>
            )}
            {bothReady && !identifierField && !isComparing && (
              <p className="text-xs text-gray-400 dark:text-gray-500">
                Pilih kolom pembanding untuk mengaktifkan perbandingan
              </p>
            )}
            {compareError && <ErrorBanner message={compareError} />}
          </div>

          {/* Loader */}
          {isComparing && (
            <div className="mt-8 flex flex-col items-center gap-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Sedang menganalisis perbedaan...
              </p>
            </div>
          )}

          {/* Hasil Compare */}
          {compareResult && !isComparing && (
            <>
              <CompareResult result={compareResult} headers={mergedHeaders} identifierField={identifierField} />

              {/* ── AI vs Excel Button ── */}
              <div className="mt-10 border-t border-gray-200 dark:border-gray-700 pt-10">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                  <div>
                    <h3 className="text-base font-bold text-gray-800 dark:text-white flex items-center gap-2">
                      🔍 Validasi AI vs Excel
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                      Cocokkan perubahan yang ada di formulir (hasil interpretasi AI) dengan data yang berubah di Excel.
                    </p>
                  </div>
                  <button
                    onClick={handleAIvsExcel}
                    className="flex-shrink-0 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                    Bandingkan dengan Formulir AI
                  </button>
                </div>

                {aiVsExcelError && (
                  <div className={`p-4 text-sm rounded-lg mb-6 ${
                    aiVsExcelError.startsWith("Peringatan")
                      ? "bg-yellow-50 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300"
                      : "bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300"
                  }`}>
                    {aiVsExcelError}
                  </div>
                )}

                {aiVsExcelForms && (
                  <AIvsExcelComparison
                    parsedForms={aiVsExcelForms}
                    compareResult={compareResult}
                    doc2Data={doc2.parseResult?.data ?? []}
                  />
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
