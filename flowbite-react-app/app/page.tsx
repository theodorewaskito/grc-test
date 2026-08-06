"use client"

import { AppNavbar } from "@/components/ui/Navbar";
import { AppSidebar } from "@/components/ui/Sidebar";
import { useState } from "react";
import * as XLSX from "xlsx";

// Tipe data sesuai struktur Excel
interface RowData {
  No: number;
  name: string;
  email: string;
  type: string;
  division_name: string;
  role: string;
  position: string;
  [key: string]: unknown;
}

export default function Home() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tableData, setTableData] = useState<RowData[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [duplicateName, setDuplicateName] = useState<number>(0);
  const [duplicateEmail, setDuplicateEmail] = useState<number>(0);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validasi ekstensi file
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "xlsx" && ext !== "xls" && ext !== "csv") {
      setError("Format file tidak didukung. Gunakan .xlsx, .xls, atau .csv");
      return;
    }

    setError("");
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = event.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });

        // Ambil sheet pertama
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        // Baca sebagai array of arrays agar bisa deteksi letak header
        const raw: unknown[][] = XLSX.utils.sheet_to_json(worksheet, {
          header: 1,
          defval: "",
        });

        // Buang baris yang seluruhnya kosong
        const nonEmptyRows = raw.filter((row) =>
          row.some((cell) => String(cell).trim() !== "")
        );

        if (nonEmptyRows.length === 0) {
          setError("Sheet kosong atau format tidak sesuai.");
          setTableData([]);
          setHeaders([]);
          return;
        }

        // Deteksi baris header: cari baris pertama yang:
        //   1. Punya >= 3 sel non-kosong
        //   2. Semua sel non-kosong bertipe string dan bukan angka murni
        //      (artinya bukan baris data biasa)
        const headerRowIndex = nonEmptyRows.findIndex((row) => {
          const nonEmptyCells = row.filter((c) => String(c).trim() !== "");
          if (nonEmptyCells.length < 3) return false;
          return nonEmptyCells.every(
            (c) => typeof c === "string" && isNaN(Number(c))
          );
        });

        if (headerRowIndex === -1) {
          setError("Tidak ditemukan baris header yang valid di file ini.");
          setTableData([]);
          setHeaders([]);
          return;
        }

        const headerRow = nonEmptyRows[headerRowIndex] as string[];
        const dataRows = nonEmptyRows.slice(headerRowIndex + 1);

        // Hanya pakai kolom yang punya nama header
        const validCols = headerRow
          .map((h, i) => ({ name: String(h).trim(), index: i }))
          .filter((c) => c.name !== "");

        // Konversi baris data → array of objects
        const jsonData: RowData[] = dataRows.map((row) => {
          const obj: RowData = {} as RowData;
          validCols.forEach(({ name, index }) => {
            obj[name] = row[index] ?? "";
          });
          return obj;
        });

        const cols = validCols.map((c) => c.name);
        setHeaders(cols);
        setTableData(jsonData);
      } catch {
        setError("Gagal membaca file. Pastikan file tidak rusak.");
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleReset = () => {
    setTableData([]);
    setHeaders([]);
    setFileName("");
    setError("");
  };

  const findDuplicates = (data: RowData[]) => {
    const nameMap = new Map<string, RowData[]>();
    const emailMap = new Map<string, RowData[]>();

    for (const person of data) {
      const nameKey = person.name.trim().toLowerCase();
      const emailKey = person.email.trim().toLowerCase();

      if (!nameMap.has(nameKey)) nameMap.set(nameKey, []);
      nameMap.get(nameKey)!.push(person);

      if (!emailMap.has(emailKey)) emailMap.set(emailKey, []);
      emailMap.get(emailKey)!.push(person);
    }

    const duplicateNames = [...nameMap.entries()]
      .filter(([, people]) => people.length > 1)
      .map(([name, people]) => ({ name, people }));

    const duplicateEmails = [...emailMap.entries()]
      .filter(([, people]) => people.length > 1)
      .map(([email, people]) => ({ email, people }));

    return { duplicateNames, duplicateEmails };
  }

  console.log(findDuplicates(tableData));

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-900">
      {/* Top navbar */}
      <AppNavbar onMenuClick={() => setSidebarOpen(true)} />

      {/* Main content area */}
      <div className="flex flex-1">
        {/* Left sidebar */}
        <aside className="hidden w-64 border-r border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800 lg:block">
          <AppSidebar activeItem="document-comparison" />
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-auto">
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

            {/* Upload area — sembunyikan jika data sudah ada */}
            {tableData.length === 0 && (
              <div className="flex items-center justify-center w-full">
                <label
                  htmlFor="dropzone-file"
                  className="flex flex-col items-center justify-center w-full h-64 bg-white border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-600 dark:hover:bg-gray-700"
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
                    <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                      <span className="font-semibold">Click to upload</span> atau drag and drop
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      .xlsx, .xls, atau .csv
                    </p>
                  </div>
                  <input
                    id="dropzone-file"
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                </label>
              </div>
            )}

            {/* Pesan error */}
            {error && (
              <div className="mt-4 p-4 text-sm text-red-800 bg-red-50 rounded-lg dark:bg-red-900 dark:text-red-300">
                {error}
              </div>
            )}

            {/* Tabel hasil parsing */}
            {tableData.length > 0 && (
              <div>
                {/* Header info file + tombol reset */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                      {fileName}
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {tableData.length} baris ditemukan
                    </p>
                  </div>
                  <button
                    onClick={handleReset}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    Upload Ulang
                  </button>
                </div>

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
                      {tableData.map((row, i) => (
                        <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                          {headers.map((h) => (
                            <td
                              key={h}
                              className="px-4 py-3 text-gray-700 dark:text-gray-300 whitespace-nowrap"
                            >
                              {String(row[h] ?? "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          </div>
        </main>
      </div>
    </div>
  );
}
