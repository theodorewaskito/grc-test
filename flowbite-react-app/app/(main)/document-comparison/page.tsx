"use client";

import { useState } from "react";
import { FileUpload } from "@/components/ui/FileUpload";
import { DataTable } from "@/components/ui/DataTable";
import { CompareResult } from "@/components/ui/CompareResult";
import { FormAnalyzer } from "@/components/ui/FormAnalyzer";
import {
  parseExcelFile,
  findDuplicates,
  compareDocuments,
  isValidExcelFile,
  type ParseResult,
  type DuplicateResult,
  type CompareResult as CompareResultType,
} from "@/app/utils/excelParser";

interface DocumentState {
  parseResult: ParseResult | null;
  duplicates: DuplicateResult | null;
  error: string;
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

export default function DocumentComparisonPage() {
  const [doc1, setDoc1] = useState<DocumentState>(initialDocumentState);
  const [doc2, setDoc2] = useState<DocumentState>(initialDocumentState);
  const [compareResult, setCompareResult] = useState<CompareResultType | null>(null);
  const [compareError, setCompareError] = useState("");
  const [isComparing, setIsComparing] = useState(false);
  const [identifierField, setIdentifierField] = useState<string>("");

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

    await new Promise((resolve) => setTimeout(resolve, 500));

    const result = compareDocuments(
      doc1.parseResult.data,
      doc2.parseResult.data,
      identifierField
    );
    setCompareResult(result);
    setIsComparing(false);
  };

  // Kolom yang ada di kedua dokumen (intersection) — pilihan valid untuk identifier
  const sharedHeaders = doc1.parseResult && doc2.parseResult
    ? doc1.parseResult.headers.filter((h) =>
        doc2.parseResult!.headers.includes(h)
      )
    : [];

  const mergedHeaders = doc1.parseResult?.headers ?? doc2.parseResult?.headers ?? [];
  const bothReady = !!doc1.parseResult && !!doc2.parseResult;

  // console.log(doc1.parseResult);
  // console.log(doc2.parseResult);
  // console.log(mergedHeaders);
  

  return (
    <div className="mx-auto px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-800 dark:text-white mb-8">
        Perbandingan Dokumen
      </h1>

      {/* Upload area – 2 kolom */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        {/* Dokumen 1 */}
        <div>
          <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-3">
            Dokumen 1 <span className="text-xs font-normal text-gray-400">(sebelumnya)</span>
          </h2>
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
          <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-3">
            Dokumen 2 <span className="text-xs font-normal text-gray-400">(sekarang)</span>
          </h2>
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
        <CompareResult result={compareResult} headers={mergedHeaders} identifierField={identifierField} />
      )}

      {/* Form Analyzer — selalu tampil */}
      <div className="mt-16">
        <FormAnalyzer />
      </div>
    </div>
  );
}
