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

interface ProcessedFile {
  id: string;
  name: string;
  result: AnalyzeFormResult;
  aiInterpretation: string;
  isInterpreting: boolean;
  interpretError: string;
}

interface FormAnalyzerProps {
  processedFiles: ProcessedFile[];
  setProcessedFiles: React.Dispatch<React.SetStateAction<ProcessedFile[]>>;
  allInterpretationsComplete: boolean;
}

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
function FileAnalysisCard({ processedFile, onInterpret, onRemove }: {
  processedFile: ProcessedFile;
  onInterpret: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const { result, aiInterpretation, isInterpreting, interpretError } = processedFile;
  const [activeTab, setActiveTab] = useState<"fields" | "kv">("fields");
  
  const totalExtracted = result.success
    ? result.fields.length + result.keyValuePairs.length
    : 0;

  return (
    <div className="border border-gray-200 rounded-lg dark:border-gray-700 mb-6">
      {/* File Header */}
      <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-t-lg border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <div>
              <h3 className="font-medium text-gray-800 dark:text-white">{processedFile.name}</h3>
              {/* {result.success && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {totalExtracted} field diekstrak
                </p>
              )} */}
            </div>
          </div>
          <button
            onClick={() => onRemove(processedFile.id)}
            className="text-red-500 hover:text-red-700 dark:hover:text-red-400 p-1"
            title="Hapus file"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <div className="p-4">
        {/* Error Display */}
        {!result.success && (
          <div className="p-4 text-sm text-red-800 bg-red-50 rounded-lg dark:bg-red-900/30 dark:text-red-300 mb-4">
            <strong>Gagal menganalisis:</strong> {result.error}
          </div>
        )}

        {/* Success Results */}
        {result.success && (
          <>
            {/* AI Interpretation Section - No Raw JSON */}
            <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-700 rounded-lg border border-blue-200 dark:border-gray-600">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-semibold text-gray-800 dark:text-white flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                  Interpretasi AI
                </h4>
                <button
                  onClick={() => onInterpret(processedFile.id)}
                  disabled={isInterpreting}
                  className="px-3 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed rounded transition-colors"
                >
                  {isInterpreting ? (
                    <span className="flex items-center gap-1">
                      <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Menganalisis...
                    </span>
                  ) : (
                    "🤖 Interpretasi"
                  )}
                </button>
              </div>

              {interpretError && (
                <div className="p-3 text-sm text-red-800 bg-red-100 dark:bg-red-900/30 dark:text-red-300 rounded border border-red-200 dark:border-red-800 mb-3">
                  ❌ {interpretError}
                </div>
              )}

              {aiInterpretation && (
                <div className="p-3 bg-white dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-600">
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <div className="whitespace-pre-wrap text-gray-700 dark:text-gray-300 text-sm">
                      {aiInterpretation}
                    </div>
                  </div>
                </div>
              )}

              {!aiInterpretation && !interpretError && !isInterpreting && (
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Klik tombol di atas untuk interpretasi AI dari formulir ini.
                </p>
              )}
            </div>

            {interpretError ? (
              <div className="p-4 text-sm text-gray-500 bg-gray-50 rounded-lg dark:bg-gray-800 dark:text-gray-400">
                Tidak ada field yang berhasil diekstrak.
              </div>
            ) : (
              <>
                {/* Tabs */}
                {result.fields.length > 0 && result.keyValuePairs.length > 0 && (
                  <div className="flex border-b border-gray-200 dark:border-gray-700 mb-4">
                    <button
                      onClick={() => setActiveTab("fields")}
                      className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                        activeTab === "fields"
                          ? "border-blue-600 text-blue-600 dark:text-blue-400"
                          : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400"
                      }`}
                    >
                      Structured Fields ({result.fields.length})
                    </button>
                    <button
                      onClick={() => setActiveTab("kv")}
                      className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                        activeTab === "kv"
                          ? "border-blue-600 text-blue-600 dark:text-blue-400"
                          : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400"
                      }`}
                    >
                      Key-Value Pairs ({result.keyValuePairs.length})
                    </button>
                  </div>
                )}
                {/* Tables */}
                {(activeTab === "fields" || result.keyValuePairs.length === 0) && (
                  <FieldTable
                    fields={result.fields}
                    emptyMessage="Tidak ada structured fields."
                  />
                )}
                {(activeTab === "kv" || result.fields.length === 0) && (
                  <FieldTable
                    fields={result.keyValuePairs}
                    emptyMessage="Tidak ada key-value pairs."
                  />
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function FormAnalyzer({ processedFiles, setProcessedFiles, allInterpretationsComplete }: FormAnalyzerProps) {
  // Remove internal processedFiles state - now managed externally
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingFileName, setProcessingFileName] = useState("");

  // Calculate progress
  const totalFiles = processedFiles.length;
  const completedInterpretations = processedFiles.filter(file => 
    file.aiInterpretation !== "" || file.interpretError !== ""
  ).length;

  const handleFilesSelect = async (files: File[]) => {
    if (files.length === 0) return;
    
    setIsProcessing(true);
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setProcessingFileName(file.name);
      
      
      try {
        const result = await analyzeForm(file);
        
        if (result.success && result.raw) {
          // File processed successfully
        } else {
          console.error("Error:", result.error);
        }
        
        const processedFile: ProcessedFile = {
          id: `${Date.now()}_${i}`,
          name: file.name,
          result: result,
          aiInterpretation: "",
          isInterpreting: false,
          interpretError: ""
        };
        
        setProcessedFiles(prev => [...prev, processedFile]);
      } catch (error) {
        console.error(`Failed to process ${file.name}:`, error);
        
        const processedFile: ProcessedFile = {
          id: `${Date.now()}_${i}`,
          name: file.name,
          result: {
            success: false,
            error: error instanceof Error ? error.message : "Gagal memproses file",
            fields: [],
            keyValuePairs: [],
            raw: null
          },
          aiInterpretation: "",
          isInterpreting: false,
          interpretError: ""
        };
        
        setProcessedFiles(prev => [...prev, processedFile]);
      }
    }
    
    setIsProcessing(false);
    setProcessingFileName("");
  };

  const handleInterpret = async (fileId: string) => {
    const file = processedFiles.find(f => f.id === fileId);
    if (!file?.result.raw) return;

    // Update state: start interpreting
    setProcessedFiles(prev => prev.map(f => 
      f.id === fileId 
        ? { ...f, isInterpreting: true, interpretError: "", aiInterpretation: "" }
        : f
    ));

    try {
      const response = await fetch("/api/interpret-form", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          analyzeResult: file.result.raw,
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
                // Update state: append content
                setProcessedFiles(prev => prev.map(f => 
                  f.id === fileId 
                    ? { ...f, aiInterpretation: accumulated }
                    : f
                ));
              }
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (error) {
      console.error("[AI Interpretation] Error:", error);
      setProcessedFiles(prev => prev.map(f => 
        f.id === fileId 
          ? { 
              ...f, 
              interpretError: error instanceof Error ? error.message : "Gagal menginterpretasi formulir" 
            }
          : f
      ));
    } finally {
      // Update state: stop interpreting
      setProcessedFiles(prev => prev.map(f => 
        f.id === fileId 
          ? { ...f, isInterpreting: false }
          : f
      ));
    }
  };

  const handleRemoveFile = (fileId: string) => {
    setProcessedFiles(prev => prev.filter(f => f.id !== fileId));
  };

  const handleReset = () => {
    setProcessedFiles([]);
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg dark:bg-gray-800 dark:border-gray-700 p-6">
      {/* Enhanced Header with Progress */}
      <div className="mb-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-1 flex items-center gap-2">
              <span className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-600 text-white text-sm font-bold">
                1
              </span>
              🎯 Analisis Formulir Multi-File (Prioritas Utama)
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
              Upload dan analisis formulir terlebih dahulu. Perbandingan dokumen akan muncul setelah semua interpretasi AI selesai.
            </p>

            {/* Progress Indicator */}
            {totalFiles > 0 && (
              <div className="mt-3">
                <div className="flex items-center gap-3">
                  <div className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Progress: {completedInterpretations}/{totalFiles} interpretasi selesai
                  </div>
                  <div className="flex-1 bg-gray-200 rounded-full h-2 dark:bg-gray-700 max-w-xs">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${totalFiles > 0 ? (completedInterpretations / totalFiles) * 100 : 0}%` }}
                    ></div>
                  </div>
                  {allInterpretationsComplete && (
                    <span className="text-sm bg-green-100 text-green-800 px-2 py-1 rounded dark:bg-green-900/30 dark:text-green-300 flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      ✅ Selesai
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
          
          {processedFiles.length > 0 && (
            <button
              onClick={handleReset}
              className="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/30 rounded-lg transition-colors"
            >
              Reset Semua
            </button>
          )}
        </div>
      </div>

      {/* Completion Message */}
      {allInterpretationsComplete && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg dark:bg-green-900/20 dark:border-green-800">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="text-sm">
              <div className="font-medium text-green-800 dark:text-green-300">
                🎉 Semua analisis formulir selesai!
              </div>
              <div className="text-green-600 dark:text-green-400">
                Scroll ke bawah untuk melihat fitur perbandingan dokumen Excel yang sekarang tersedia.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload area */}
      {!isProcessing && (
        <FileUpload
          id="upload-multi-form-analyzer"
          label="Upload Formulir (Multi-file)"
          onFileSelect={(files) => {
            if (files instanceof File) {
              handleFilesSelect([files]);
            } else if (files instanceof FileList) {
              handleFilesSelect(Array.from(files));
            }
          }}
          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.tiff,.bmp"
          multiple={true}
        />
      )}

      {/* Processing indicator */}
      {isProcessing && (
        <div className="flex flex-col items-center gap-4 py-12 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Memproses: {processingFileName}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Harap tunggu, sedang menganalisis dokumen...
          </p>
        </div>
      )}

      {/* Results */}
      {processedFiles.length > 0 && !isProcessing && (
        <div className="mt-6">
          <h3 className="text-md font-semibold text-gray-800 dark:text-white mb-4">
            Hasil Analisis ({processedFiles.length} file)
          </h3>
          
          {processedFiles.map((processedFile) => (
            <FileAnalysisCard
              key={processedFile.id}
              processedFile={processedFile}
              onInterpret={handleInterpret}
              onRemove={handleRemoveFile}
            />
          ))}
        </div>
      )}
    </div>
  );
}