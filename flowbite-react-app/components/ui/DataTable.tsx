import { RowData, DuplicateResult } from "@/app/utils/excelParser";

interface DataTableProps {
  fileName: string;
  headers: string[];
  data: RowData[];
  duplicates: DuplicateResult;
  onReset: () => void;
  nameField?: string;
  emailField?: string;
}

/**
 * Cek apakah nilai suatu row adalah duplikat
 */
function isDuplicateValue(
  value: string,
  field: "name" | "email",
  duplicates: DuplicateResult,
  nameField: string,
  emailField: string
): boolean {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return false;

  if (field === "name") {
    return duplicates.duplicateNames.some((d) => d.key === normalized);
  }
  if (field === "email") {
    return duplicates.duplicateEmails.some((d) => d.key === normalized);
  }
  return false;
}

export function DataTable({
  fileName,
  headers,
  data,
  duplicates,
  onReset,
  nameField = "name",
  emailField = "email",
}: DataTableProps) {
  const totalDuplicateNames = duplicates.duplicateNames.length;
  const totalDuplicateEmails = duplicates.duplicateEmails.length;

  return (
    <div>
      {/* Header info file + tombol reset */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
            {fileName}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {data.length} baris ditemukan
          </p>
        </div>
        <button
          onClick={onReset}
          className="cursor-pointer px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Ganti File
        </button>
      </div>

      {/* Badge duplikasi */}
      {(totalDuplicateNames > 0 || totalDuplicateEmails > 0) && (
        <div className="flex flex-wrap gap-2 mb-4">
          {totalDuplicateNames > 0 && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300">
              ⚠ {totalDuplicateNames} nama duplikat
            </span>
          )}
          {totalDuplicateEmails > 0 && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300">
              ⚠ {totalDuplicateEmails} email duplikat
            </span>
          )}
        </div>
      )}

      {/* Tabel scrollable */}
      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
          <thead className="bg-gray-100 dark:bg-gray-700">
            <tr>
              {headers.map((h) => (
                <th
                  key={h}
                  className="px-4 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider whitespace-nowrap"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200 dark:bg-gray-800 dark:divide-gray-700">
            {data.map((row, i) => {
              const isNameDupe = isDuplicateValue(
                String(row[nameField] ?? ""),
                "name",
                duplicates,
                nameField,
                emailField
              );
              const isEmailDupe = isDuplicateValue(
                String(row[emailField] ?? ""),
                "email",
                duplicates,
                nameField,
                emailField
              );
              const isRowHighlighted = isNameDupe || isEmailDupe;

              return (
                <tr
                  key={i}
                  className={
                    isRowHighlighted
                      ? "bg-yellow-50 dark:bg-yellow-900/20"
                      : "hover:bg-gray-50 dark:hover:bg-gray-700"
                  }
                >
                  {headers.map((h) => {
                    const cellValue = String(row[h] ?? "");
                    const isCellDupe =
                      (h === nameField && isNameDupe) ||
                      (h === emailField && isEmailDupe);

                    return (
                      <td
                        key={h}
                        className={`px-4 py-3 whitespace-nowrap ${
                          isCellDupe
                            ? "text-red-600 font-medium dark:text-red-400"
                            : "text-gray-700 dark:text-gray-300"
                        }`}
                      >
                        {isCellDupe && (
                          <span className="mr-1" title="Duplikat">
                            ⚠
                          </span>
                        )}
                        {cellValue}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
