import { CompareResult as CompareResultType, RowData, DataChange } from "@/app/utils/excelParser";

interface CompareResultProps {
  result: CompareResultType;
  headers: string[];
  identifierField?: string;
}

function Badge({ count, type }: { count: number; type: "added" | "removed" | "changed" | "data" }) {
  const styles = {
    added:   "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
    removed: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
    changed: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
    data:    "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  };
  const labels = {
    added:   "bertambah",
    removed: "berkurang",
    changed: "role berubah",
    data:    "data berubah",
  };

  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${styles[type]}`}>
      {count} user {labels[type]}
    </span>
  );
}

function SectionHeader({ title, color }: { title: string; color: string }) {
  return (
    <h3 className={`text-sm font-semibold mb-3 ${color}`}>
      {title}
    </h3>
  );
}

function UserTable({
  data,
  headers,
  highlightColor,
}: {
  data: RowData[];
  headers: string[];
  highlightColor: string;
}) {
  if (data.length === 0) return null;

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
        <thead className="bg-gray-100 dark:bg-gray-700">
          <tr>
            {headers.map((h) => (
              <th
                key={h}
                className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={`divide-y divide-gray-200 dark:divide-gray-700 ${highlightColor}`}>
          {data.map((row, i) => (
            <tr key={i}>
              {headers.map((h) => (
                <td key={h} className="px-4 py-2 whitespace-nowrap text-gray-700 dark:text-gray-300">
                  {String(row[h] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DataChangedTable({ data, identifierField }: { data: DataChange[]; identifierField: string }) {
  if (data.length === 0) return null;

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
        <thead className="bg-gray-100 dark:bg-gray-700">
          <tr>
            <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider whitespace-nowrap">
              Nama
            </th>
            <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider whitespace-nowrap">
              {identifierField} lama
            </th>
            <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider whitespace-nowrap">
              {identifierField} baru
            </th>
            <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">
              Field yang berubah
            </th>
          </tr>
        </thead>
        <tbody className="bg-blue-50 divide-y divide-gray-200 dark:bg-blue-900/10 dark:divide-gray-700">
          {data.map((item, i) => (
            <tr key={i}>
              <td className="px-4 py-2 whitespace-nowrap text-gray-700 dark:text-gray-300">
                {item.name || <span className="italic text-gray-400">—</span>}
              </td>
              <td className="px-4 py-2 whitespace-nowrap text-gray-700 dark:text-gray-300">
                {item.identifierChanged ? (
                  <span className="line-through text-red-500">{item.oldIdentifier}</span>
                ) : (
                  item.oldIdentifier
                )}
              </td>
              <td className="px-4 py-2 whitespace-nowrap text-gray-700 dark:text-gray-300">
                {item.identifierChanged ? (
                  <span className="text-green-600 dark:text-green-400 font-medium">{item.newIdentifier}</span>
                ) : (
                  item.newIdentifier
                )}
              </td>
              <td className="px-4 py-2 text-xs text-gray-500 dark:text-gray-400">
                {item.changes.length === 0 ? (
                  <span className="italic">—</span>
                ) : (
                  <ul className="space-y-0.5">
                    {item.changes.map((c, j) => (
                      <li key={j}>
                        <span className="font-medium text-gray-700 dark:text-gray-300 capitalize">{c.field}:</span>{" "}
                        <span className={c.oldValue ? "line-through text-red-500" : "italic text-gray-400"}>
                          {c.oldValue || "(kosong)"}
                        </span>
                        {" → "}
                        <span className={c.newValue ? "text-green-600 dark:text-green-400 font-medium" : "italic text-gray-400"}>
                          {c.newValue || "(kosong)"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CompareResult({ result, headers, identifierField = "email" }: CompareResultProps) {
  const { added, removed, roleChanged, dataChanged } = result;
  const hasChanges =
    added.length > 0 ||
    removed.length > 0 ||
    roleChanged.length > 0 ||
    dataChanged.length > 0;

  return (
    <div className="mt-8 space-y-6">
      {/* Judul + summary badges */}
      <div>
        <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-3">
          Hasil Perbandingan
        </h2>
        <div className="flex flex-wrap gap-2">
          <Badge count={added.length} type="added" />
          <Badge count={removed.length} type="removed" />
          <Badge count={roleChanged.length} type="changed" />
          <Badge count={dataChanged.length} type="data" />
        </div>
      </div>

      {!hasChanges && (
        <div className="p-4 text-sm text-green-800 bg-green-50 rounded-lg dark:bg-green-900/30 dark:text-green-300">
          ✓ Tidak ada perbedaan antara kedua dokumen.
        </div>
      )}

      {/* User bertambah */}
      {added.length > 0 && (
        <div>
          <SectionHeader
            title={`✦ User Bertambah (${added.length})`}
            color="text-green-700 dark:text-green-400"
          />
          <UserTable
            data={added}
            headers={headers}
            highlightColor="bg-green-50 dark:bg-green-900/10"
          />
        </div>
      )}

      {/* User berkurang */}
      {removed.length > 0 && (
        <div>
          <SectionHeader
            title={`✦ User Berkurang (${removed.length})`}
            color="text-red-700 dark:text-red-400"
          />
          <UserTable
            data={removed}
            headers={headers}
            highlightColor="bg-red-50 dark:bg-red-900/10"
          />
        </div>
      )}

      {/* Role berubah */}
      {roleChanged.length > 0 && (
        <div>
          <SectionHeader
            title={`✦ Role Berubah (${roleChanged.length})`}
            color="text-yellow-700 dark:text-yellow-400"
          />
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
              <thead className="bg-gray-100 dark:bg-gray-700">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">Nama</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">{identifierField}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">Role Lama</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">Role Baru</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">Perubahan Lain</th>
                </tr>
              </thead>
              <tbody className="bg-yellow-50 divide-y divide-gray-200 dark:bg-yellow-900/10 dark:divide-gray-700">
                {roleChanged.map((change, i) => (
                  <tr key={i}>
                    <td className="px-4 py-2 whitespace-nowrap text-gray-700 dark:text-gray-300">
                      {change.name}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap text-gray-700 dark:text-gray-300">
                      {change.email}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300">
                        {change.oldRole}
                      </span>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300">
                        {change.newRole}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-gray-500 dark:text-gray-400 text-xs">
                      {change.otherChanges.length === 0 ? (
                        <span className="italic">—</span>
                      ) : (
                        <ul className="space-y-0.5">
                          {change.otherChanges.map((c, j) => (
                            <li key={j}>
                              <span className="font-medium text-gray-700 dark:text-gray-300 capitalize">{c.field}:</span>{" "}
                              <span className={c.oldValue ? "line-through text-red-500" : "italic text-gray-400"}>
                                {c.oldValue || "(kosong)"}
                              </span>
                              {" → "}
                              <span className={c.newValue ? "text-green-600 dark:text-green-400 font-medium" : "italic text-gray-400"}>
                                {c.newValue || "(kosong)"}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Data berubah (non-role field changes + identifier renames) */}
      {dataChanged.length > 0 && (
        <div>
          <SectionHeader
            title={`✦ Data Berubah (${dataChanged.length})`}
            color="text-blue-700 dark:text-blue-400"
          />
          <DataChangedTable data={dataChanged} identifierField={identifierField} />
        </div>
      )}
    </div>
  );
}
