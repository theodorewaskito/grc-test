import { ChangeEvent } from "react";

interface FileUploadProps {
  id: string;
  label: string;
  onFileSelect: (file: File) => void;
  accept?: string;
  disabled?: boolean;
}

export function FileUpload({
  id,
  label,
  onFileSelect,
  accept = ".xlsx,.xls,.csv",
  disabled = false,
}: FileUploadProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
  };

  return (
    <div className="flex items-center justify-center w-full">
      <label
        htmlFor={id}
        className={`flex flex-col items-center justify-center w-full h-64 bg-white border-2 border-dashed border-gray-300 rounded-lg ${
          disabled
            ? "cursor-not-allowed opacity-60"
            : "cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700"
        } dark:bg-gray-800 dark:border-gray-600`}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <svg
            className="w-8 h-8 mb-4 text-gray-500 dark:text-gray-400"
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
          <p className="mb-2 text-sm text-gray-700 dark:text-gray-300 font-semibold">
            {label}
          </p>
          <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
            <span className="font-semibold">Click to upload</span> atau drag and drop
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            .xlsx, .xls, atau .csv
          </p>
        </div>
        <input
          id={id}
          type="file"
          accept={accept}
          className="hidden"
          onChange={handleChange}
          disabled={disabled}
        />
      </label>
    </div>
  );
}
