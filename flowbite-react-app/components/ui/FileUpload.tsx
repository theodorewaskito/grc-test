"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";

interface FileUploadProps {
  id: string;
  label: string;
  onFileSelect: (file: File) => void;
  accept?: string;
  disabled?: boolean;
}

// Ekstensi yang diizinkan untuk validasi saat drop
const ALLOWED_EXTENSIONS = ["xlsx", "xls", "csv"];

function getExtension(fileName: string): string {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

export function FileUpload({
  id,
  label,
  onFileSelect,
  accept = ".xlsx,.xls,.csv",
  disabled = false,
}: FileUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [dragError, setDragError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setDragError("");
      onFileSelect(file);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragOver(true);
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    // Hanya reset jika keluar dari elemen ini (bukan ke child element)
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (disabled) return;

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const ext = getExtension(file.name);
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setDragError(`Format tidak didukung: .${ext}. Gunakan .xlsx, .xls, atau .csv`);
      return;
    }

    setDragError("");
    onFileSelect(file);
  };

  const handleClick = () => {
    if (!disabled) inputRef.current?.click();
  };

  return (
    <div className="w-full">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={`Upload area: ${label}`}
        onClick={handleClick}
        onKeyDown={(e) => e.key === "Enter" && handleClick()}
        onDragOver={handleDragOver}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center w-full h-64 rounded-lg border-2 border-dashed transition-colors select-none
          ${disabled
            ? "cursor-not-allowed opacity-60 border-gray-300 bg-white dark:bg-gray-800 dark:border-gray-600"
            : isDragOver
              ? "cursor-copy border-blue-400 bg-blue-50 dark:border-blue-500 dark:bg-blue-900/20"
              : "cursor-pointer border-gray-300 bg-white hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-600 dark:hover:bg-gray-700"
          }`}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6 pointer-events-none">
          <svg
            className={`w-8 h-8 mb-4 transition-colors ${
              isDragOver ? "text-blue-500" : "text-gray-500 dark:text-gray-400"
            }`}
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            fill="none"
            viewBox="0 0 24 24"
          >
            <path
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M15 17h3a3 3 0 0 0 0-6h-.025a5.56 5.56 0 0 0 .025-.5A5.5 5.5 0 0 0 7.207 9.021C7.137 9.017 7.071 9 7 9a4 4 0 1 0 0 8h2.167M12 19v-9m0 0-2 2m2-2 2 2"
            />
          </svg>
          <p className={`mb-2 text-sm font-semibold transition-colors ${
            isDragOver ? "text-blue-600 dark:text-blue-400" : "text-gray-700 dark:text-gray-300"
          }`}>
            {isDragOver ? "Lepaskan file di sini" : label}
          </p>
          <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
            <span className="font-semibold">Click to upload</span> atau drag and drop
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            .xlsx, .xls, atau .csv
          </p>
        </div>

        {/* Input hidden — dipicu via ref */}
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          className="hidden"
          onChange={handleChange}
          disabled={disabled}
        />
      </div>

      {dragError && (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400">{dragError}</p>
      )}
    </div>
  );
}
