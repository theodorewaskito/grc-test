"use client";

import type { CompareResult, DataChange, RowData } from "@/app/utils/excelParser";

// ─── AI Interpretation Types ──────────────────────────────────────────────────

export interface AIUser {
  Name: string;
  Email: string;
  Role: string;
}

export interface AIUpdateUser {
  Name: string;
  NewName: string;
  Email: string;
  NewEmail: string;
  Role: string;
  NewRole: string;
}

export interface AIInterpretation {
  CreatedDate: string;
  Type: string;
  Username: string;
  UserDivision: string;
  ApplicationName: string;
  PermissionAccess: string;
  StartActivationDate: string;
  EndActivationDate: string;
  AddUser: AIUser[];
  DeleteUser: AIUser[];
  UpdateUser: AIUpdateUser[];
}

export interface ParsedFormFile {
  fileName: string;
  interpretation: AIInterpretation;
}

// ─── Match types ──────────────────────────────────────────────────────────────

type MatchStatus = "matched" | "partial" | "not_found";

interface FieldDiff {
  field: string;
  aiValue: string;
  excelValue: string;
}

interface AddedRow {
  aiUser: AIUser;
  status: MatchStatus;
  excelRow: RowData | null;
  mismatches: FieldDiff[];
}

interface RemovedRow {
  aiUser: AIUser;
  status: MatchStatus;
  excelRow: RowData | null;
  mismatches: FieldDiff[];
}

interface UpdatedRow {
  aiUser: AIUpdateUser;
  status: MatchStatus;
  /** The matching Excel change entry (roleChanged or dataChanged) */
  matchedChange: { label: string; newRow: RowData } | null;
  mismatches: FieldDiff[];
}

interface CrossResult {
  fileName: string;
  added: AddedRow[];
  removed: RemovedRow[];
  updated: UpdatedRow[];
}

// ─── "Not covered by any form" items ─────────────────────────────────────────

interface UncoveredItem {
  type: "added" | "removed" | "roleChanged" | "dataChanged";
  row: RowData;
  changeDetails?: {
    oldRole?: string;
    newRole?: string;
    otherChanges: { field: string; oldValue: string; newValue: string }[];
  };
  dataChange?: DataChange;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function n(v: unknown): string {
  return String(v ?? "").trim().toLowerCase();
}

/** Find a row in a list matching by email first, then name. */
function findRow(rows: RowData[], email: string, name: string): RowData | null {
  if (email) {
    const r = rows.find((x) => n(x["email"]) === n(email));
    if (r) return r;
  }
  if (name) {
    const r = rows.find((x) => n(x["name"]) === n(name));
    if (r) return r;
  }
  return null;
}

/** Check whether an AI user identity matches a DataChange entry. */
function matchesDataChange(dc: DataChange, email: string, name: string): boolean {
  return (
    (!!email && (n(dc.oldIdentifier) === n(email) || n(dc.newIdentifier) === n(email))) ||
    (!!name && n(dc.name) === n(name))
  );
}

/** Check whether an AI user identity matches a roleChanged entry. */
function matchesRoleChange(
  rc: { email: string; name: string },
  email: string,
  name: string
): boolean {
  return (
    (!!email && n(rc.email) === n(email)) ||
    (!!name && n(rc.name) === n(name))
  );
}

/**
 * Resolve a single UpdateUser entry against both roleChanged and dataChanged.
 * Returns the best match found and any field-level mismatches.
 */
function resolveUpdateUser(
  aiUser: AIUpdateUser,
  compareResult: CompareResult,
  doc2Data: RowData[]
): UpdatedRow {
  const { roleChanged, dataChanged } = compareResult;

  // ── 1. Try roleChanged ──
  const rcMatch = roleChanged.find((rc) =>
    matchesRoleChange(rc, aiUser.Email, aiUser.Name)
  );

  if (rcMatch) {
    const newRow: RowData = {
      email: rcMatch.email,
      name: rcMatch.name,
      role: rcMatch.newRole,
    };
    const mismatches: FieldDiff[] = [];
    if (aiUser.NewRole && n(aiUser.NewRole) !== n(rcMatch.newRole)) {
      mismatches.push({ field: "role", aiValue: aiUser.NewRole, excelValue: rcMatch.newRole });
    }
    if (aiUser.NewName && n(aiUser.NewName) !== n(rcMatch.name)) {
      mismatches.push({ field: "name", aiValue: aiUser.NewName, excelValue: rcMatch.name });
    }
    return {
      aiUser,
      status: mismatches.length > 0 ? "partial" : "matched",
      matchedChange: { label: "role berubah", newRow },
      mismatches,
    };
  }

  // ── 2. Try dataChanged ──
  const dcMatch = dataChanged.find((dc) =>
    matchesDataChange(dc, aiUser.Email, aiUser.Name)
  );

  if (dcMatch) {
    const newRow = dcMatch.newRow;
    const mismatches: FieldDiff[] = [];

    // Validate each declared new value the AI specified
    if (aiUser.NewName && n(aiUser.NewName) !== n(newRow["name"])) {
      mismatches.push({ field: "name", aiValue: aiUser.NewName, excelValue: String(newRow["name"] ?? "") });
    }
    if (aiUser.NewEmail && n(aiUser.NewEmail) !== n(newRow["email"])) {
      mismatches.push({ field: "email", aiValue: aiUser.NewEmail, excelValue: String(newRow["email"] ?? "") });
    }
    if (aiUser.NewRole && n(aiUser.NewRole) !== n(newRow["role"])) {
      mismatches.push({ field: "role", aiValue: aiUser.NewRole, excelValue: String(newRow["role"] ?? "") });
    }

    return {
      aiUser,
      status: mismatches.length > 0 ? "partial" : "matched",
      matchedChange: { label: "data berubah", newRow },
      mismatches,
    };
  }

  // ── 3. Last resort: look directly in doc2 by new identity ──
  const doc2Row =
    findRow(doc2Data, aiUser.NewEmail || aiUser.Email, aiUser.NewName || aiUser.Name);

  if (doc2Row) {
    const mismatches: FieldDiff[] = [];
    if (aiUser.NewName && n(aiUser.NewName) !== n(doc2Row["name"])) {
      mismatches.push({ field: "name", aiValue: aiUser.NewName, excelValue: String(doc2Row["name"] ?? "") });
    }
    if (aiUser.NewEmail && n(aiUser.NewEmail) !== n(doc2Row["email"])) {
      mismatches.push({ field: "email", aiValue: aiUser.NewEmail, excelValue: String(doc2Row["email"] ?? "") });
    }
    if (aiUser.NewRole && n(aiUser.NewRole) !== n(doc2Row["role"])) {
      mismatches.push({ field: "role", aiValue: aiUser.NewRole, excelValue: String(doc2Row["role"] ?? "") });
    }
    return {
      aiUser,
      status: mismatches.length > 0 ? "partial" : "matched",
      matchedChange: { label: "ditemukan di doc2", newRow: doc2Row },
      mismatches,
    };
  }

  return { aiUser, status: "not_found", matchedChange: null, mismatches: [] };
}

/** Cross-reference one parsed form against the full compare result. */
function crossReference(
  form: ParsedFormFile,
  compareResult: CompareResult,
  doc2Data: RowData[]
): CrossResult {
  // ── Added ──
  const addedRows: AddedRow[] = form.interpretation.AddUser.map((aiUser) => {
    const excelRow = findRow(compareResult.added, aiUser.Email, aiUser.Name);
    if (!excelRow) {
      return { aiUser, status: "not_found", excelRow: null, mismatches: [] };
    }
    const mismatches: FieldDiff[] = [];
    if (aiUser.Name && n(aiUser.Name) !== n(excelRow["name"])) {
      mismatches.push({ field: "name", aiValue: aiUser.Name, excelValue: String(excelRow["name"] ?? "") });
    }
    if (aiUser.Email && n(aiUser.Email) !== n(excelRow["email"])) {
      mismatches.push({ field: "email", aiValue: aiUser.Email, excelValue: String(excelRow["email"] ?? "") });
    }
    if (aiUser.Role && n(aiUser.Role) !== n(excelRow["role"])) {
      mismatches.push({ field: "role", aiValue: aiUser.Role, excelValue: String(excelRow["role"] ?? "") });
    }
    return { aiUser, status: mismatches.length > 0 ? "partial" : "matched", excelRow, mismatches };
  });

  // ── Removed ──
  const removedRows: RemovedRow[] = form.interpretation.DeleteUser.map((aiUser) => {
    const excelRow = findRow(compareResult.removed, aiUser.Email, aiUser.Name);
    if (!excelRow) {
      return { aiUser, status: "not_found", excelRow: null, mismatches: [] };
    }
    const mismatches: FieldDiff[] = [];
    if (aiUser.Name && n(aiUser.Name) !== n(excelRow["name"])) {
      mismatches.push({ field: "name", aiValue: aiUser.Name, excelValue: String(excelRow["name"] ?? "") });
    }
    if (aiUser.Role && n(aiUser.Role) !== n(excelRow["role"])) {
      mismatches.push({ field: "role", aiValue: aiUser.Role, excelValue: String(excelRow["role"] ?? "") });
    }
    return { aiUser, status: mismatches.length > 0 ? "partial" : "matched", excelRow, mismatches };
  });

  // ── Updated ──
  const updatedRows: UpdatedRow[] = form.interpretation.UpdateUser.map((aiUser) =>
    resolveUpdateUser(aiUser, compareResult, doc2Data)
  );

  return { fileName: form.fileName, added: addedRows, removed: removedRows, updated: updatedRows };
}

/**
 * Find Excel changes that have no matching entry in any uploaded AI form.
 * dataChanged entries are always excluded from "not covered" — because a
 * field-level change may not be mentioned in any form and that is expected.
 * Only clear structural changes (added/removed/roleChanged) are flagged.
 */
function findUncoveredItems(
  forms: ParsedFormFile[],
  compareResult: CompareResult
): UncoveredItem[] {
  const items: UncoveredItem[] = [];

  // ── added not in any form ──
  for (const row of compareResult.added) {
    const email = String(row["email"] ?? "");
    const name = String(row["name"] ?? "");
    const covered = forms.some((f) =>
      f.interpretation.AddUser.some(
        (u) =>
          (email && n(u.Email) === n(email)) ||
          (name && n(u.Name) === n(name))
      )
    );
    if (!covered) items.push({ type: "added", row });
  }

  // ── removed not in any form ──
  for (const row of compareResult.removed) {
    const email = String(row["email"] ?? "");
    const name = String(row["name"] ?? "");
    const covered = forms.some((f) =>
      f.interpretation.DeleteUser.some(
        (u) =>
          (email && n(u.Email) === n(email)) ||
          (name && n(u.Name) === n(name))
      )
    );
    if (!covered) items.push({ type: "removed", row });
  }

  // ── roleChanged not in any form ──
  for (const rc of compareResult.roleChanged) {
    const covered = forms.some((f) =>
      f.interpretation.UpdateUser.some((u) =>
        matchesRoleChange(rc, u.Email, u.Name)
      )
    );
    if (!covered) {
      items.push({
        type: "roleChanged",
        row: { email: rc.email, name: rc.name },
        changeDetails: {
          oldRole: rc.oldRole,
          newRole: rc.newRole,
          otherChanges: rc.otherChanges,
        },
      });
    }
  }

  // ── dataChanged not in any form ──
  for (const dc of compareResult.dataChanged) {
    const covered = forms.some((f) =>
      f.interpretation.UpdateUser.some((u) =>
        matchesDataChange(dc, u.Email, u.Name)
      )
    );
    if (!covered) {
      items.push({ type: "dataChanged", row: dc.newRow, dataChange: dc });
    }
  }

  return items;
}

// ─── Shared UI pieces ─────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: MatchStatus }) {
  if (status === "matched") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300">
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
        </svg>
        Cocok
      </span>
    );
  }
  if (status === "partial") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300">
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v4m0 4h.01" />
        </svg>
        Sebagian
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
      </svg>
      Tidak Ditemukan
    </span>
  );
}

function MismatchList({ mismatches }: { mismatches: FieldDiff[] }) {
  if (mismatches.length === 0) return <em className="text-gray-400">—</em>;
  return (
    <ul className="space-y-0.5">
      {mismatches.map((m, i) => (
        <li key={i}>
          <span className="font-medium capitalize text-gray-600 dark:text-gray-300">{m.field}:</span>{" "}
          AI: <span className="text-orange-600 dark:text-orange-400 font-medium">{m.aiValue || "(kosong)"}</span>
          {" → "}
          Excel: <span className="text-blue-600 dark:text-blue-400 font-medium">{m.excelValue || "(kosong)"}</span>
        </li>
      ))}
    </ul>
  );
}

function FieldChangeList({ changes }: { changes: { field: string; oldValue: string; newValue: string }[] }) {
  if (changes.length === 0) return <em className="text-gray-400">—</em>;
  return (
    <ul className="space-y-0.5">
      {changes.map((c, i) => (
        <li key={i}>
          <span className="font-medium capitalize text-gray-600 dark:text-gray-300">{c.field}:</span>{" "}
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
  );
}

function SectionHeader({ title, colorClass, count }: { title: string; colorClass: string; count: number }) {
  return (
    <h4 className={`text-sm font-semibold mb-3 flex items-center gap-2 ${colorClass}`}>
      {title}
      <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 text-xs font-medium">
        {count}
      </span>
    </h4>
  );
}

function SummaryBadges({ matched, partial, notFound }: { matched: number; partial: number; notFound: number }) {
  const total = matched + partial + notFound;
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300">
        {matched}/{total} cocok
      </span>
      {partial > 0 && (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300">
          {partial} sebagian
        </span>
      )}
      {notFound > 0 && (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300">
          {notFound} tidak ditemukan
        </span>
      )}
    </div>
  );
}

const TH = ({ children }: { children: React.ReactNode }) => (
  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider whitespace-nowrap">
    {children}
  </th>
);
const TD = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <td className={`px-4 py-2 text-gray-700 dark:text-gray-300 ${className}`}>{children}</td>
);

// ─── Per-form section tables ──────────────────────────────────────────────────

function AddedSection({ rows }: { rows: AddedRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="mb-6">
      <SectionHeader title="✦ User Ditambahkan" colorClass="text-green-700 dark:text-green-400" count={rows.length} />
      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
          <thead className="bg-gray-100 dark:bg-gray-700">
            <tr><TH>Nama (AI)</TH><TH>Email (AI)</TH><TH>Role (AI)</TH><TH>Status</TH><TH>Perbedaan</TH></tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {rows.map((row, i) => (
              <tr key={i} className={
                row.status === "matched" ? "bg-green-50 dark:bg-green-900/10"
                : row.status === "partial" ? "bg-yellow-50 dark:bg-yellow-900/10"
                : "bg-red-50 dark:bg-red-900/10"
              }>
                <TD className="whitespace-nowrap">{row.aiUser.Name || <em className="text-gray-400">—</em>}</TD>
                <TD className="whitespace-nowrap">{row.aiUser.Email || <em className="text-gray-400">—</em>}</TD>
                <TD className="whitespace-nowrap">{row.aiUser.Role || <em className="text-gray-400">—</em>}</TD>
                <TD className="whitespace-nowrap"><StatusBadge status={row.status} /></TD>
                <TD className="text-xs min-w-[200px]">
                  {row.status === "not_found" && <span className="text-red-600 dark:text-red-400">Tidak ditemukan di data Excel yang bertambah</span>}
                  {row.status === "matched" && <span className="text-green-600 dark:text-green-400">Sesuai dengan data Excel</span>}
                  {row.status === "partial" && <MismatchList mismatches={row.mismatches} />}
                </TD>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RemovedSection({ rows }: { rows: RemovedRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="mb-6">
      <SectionHeader title="✦ User Dihapus" colorClass="text-red-700 dark:text-red-400" count={rows.length} />
      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
          <thead className="bg-gray-100 dark:bg-gray-700">
            <tr><TH>Nama (AI)</TH><TH>Email (AI)</TH><TH>Role (AI)</TH><TH>Status</TH><TH>Perbedaan</TH></tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {rows.map((row, i) => (
              <tr key={i} className={
                row.status === "matched" ? "bg-green-50 dark:bg-green-900/10"
                : row.status === "partial" ? "bg-yellow-50 dark:bg-yellow-900/10"
                : "bg-red-50 dark:bg-red-900/10"
              }>
                <TD className="whitespace-nowrap">{row.aiUser.Name || <em className="text-gray-400">—</em>}</TD>
                <TD className="whitespace-nowrap">{row.aiUser.Email || <em className="text-gray-400">—</em>}</TD>
                <TD className="whitespace-nowrap">{row.aiUser.Role || <em className="text-gray-400">—</em>}</TD>
                <TD className="whitespace-nowrap"><StatusBadge status={row.status} /></TD>
                <TD className="text-xs min-w-[200px]">
                  {row.status === "not_found" && <span className="text-red-600 dark:text-red-400">Tidak ditemukan di data Excel yang berkurang</span>}
                  {row.status === "matched" && <span className="text-green-600 dark:text-green-400">Sesuai dengan data Excel</span>}
                  {row.status === "partial" && <MismatchList mismatches={row.mismatches} />}
                </TD>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function UpdatedSection({ rows }: { rows: UpdatedRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="mb-6">
      <SectionHeader title="✦ User Diperbarui" colorClass="text-yellow-700 dark:text-yellow-400" count={rows.length} />
      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
          <thead className="bg-gray-100 dark:bg-gray-700">
            <tr>
              <TH>Nama (AI)</TH>
              <TH>Email (AI)</TH>
              <TH>Perubahan yang Diminta</TH>
              <TH>Cocok dengan</TH>
              <TH>Status</TH>
              <TH>Perbedaan</TH>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {rows.map((row, i) => {
              const requestedChanges: { field: string; oldVal: string; newVal: string }[] = [];
              if (row.aiUser.NewName && n(row.aiUser.NewName) !== n(row.aiUser.Name))
                requestedChanges.push({ field: "name",  oldVal: row.aiUser.Name,  newVal: row.aiUser.NewName });
              if (row.aiUser.NewEmail && n(row.aiUser.NewEmail) !== n(row.aiUser.Email))
                requestedChanges.push({ field: "email", oldVal: row.aiUser.Email, newVal: row.aiUser.NewEmail });
              if (row.aiUser.NewRole && n(row.aiUser.NewRole) !== n(row.aiUser.Role))
                requestedChanges.push({ field: "role",  oldVal: row.aiUser.Role,  newVal: row.aiUser.NewRole });

              return (
                <tr key={i} className={
                  row.status === "matched" ? "bg-green-50 dark:bg-green-900/10"
                  : row.status === "partial" ? "bg-yellow-50 dark:bg-yellow-900/10"
                  : "bg-red-50 dark:bg-red-900/10"
                }>
                  <TD className="whitespace-nowrap">{row.aiUser.Name || <em className="text-gray-400">—</em>}</TD>
                  <TD className="whitespace-nowrap">{row.aiUser.Email || <em className="text-gray-400">—</em>}</TD>
                  <TD className="text-xs min-w-[180px]">
                    {requestedChanges.length === 0
                      ? <em className="text-gray-400">Tidak ada perubahan spesifik</em>
                      : <ul className="space-y-0.5">
                          {requestedChanges.map((c, j) => (
                            <li key={j}>
                              <span className="font-medium capitalize">{c.field}:</span>{" "}
                              <span className={c.oldVal ? "line-through text-red-500" : "italic text-gray-400"}>{c.oldVal || "(kosong)"}</span>
                              {" → "}
                              <span className={c.newVal ? "text-green-600 dark:text-green-400 font-medium" : "italic text-gray-400"}>{c.newVal || "(kosong)"}</span>
                            </li>
                          ))}
                        </ul>
                    }
                  </TD>
                  <TD className="whitespace-nowrap text-xs">
                    {row.matchedChange
                      ? <span className="inline-block px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 font-medium">{row.matchedChange.label}</span>
                      : <em className="text-gray-400">—</em>
                    }
                  </TD>
                  <TD className="whitespace-nowrap"><StatusBadge status={row.status} /></TD>
                  <TD className="text-xs min-w-[200px]">
                    {row.status === "not_found" && <span className="text-red-600 dark:text-red-400">User tidak ditemukan di perubahan Excel</span>}
                    {row.status === "matched" && <span className="text-green-600 dark:text-green-400">Semua perubahan sesuai</span>}
                    {row.status === "partial" && <MismatchList mismatches={row.mismatches} />}
                  </TD>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Uncovered items section ──────────────────────────────────────────────────

function UncoveredSection({ items }: { items: UncoveredItem[] }) {
  if (items.length === 0) return null;

  const addedItems       = items.filter((x) => x.type === "added");
  const removedItems     = items.filter((x) => x.type === "removed");
  const roleChangedItems = items.filter((x) => x.type === "roleChanged");
  const dataChangedItems = items.filter((x) => x.type === "dataChanged");

  return (
    <div className="mt-8 border border-orange-200 dark:border-orange-800 rounded-lg overflow-hidden">
      <div className="px-5 py-4 bg-orange-50 dark:bg-orange-900/20 border-b border-orange-200 dark:border-orange-800">
        <h3 className="text-sm font-bold text-orange-800 dark:text-orange-300 flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          ⚠ Perubahan di Excel Belum Ada di Formulir ({items.length})
        </h3>
        <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
          Perubahan ini terdeteksi di dokumen Excel tetapi tidak ditemukan di formulir manapun yang sudah dianalisis.
        </p>
      </div>

      <div className="p-5 bg-white dark:bg-gray-900 space-y-6">

        {addedItems.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-green-700 dark:text-green-400 uppercase tracking-wider mb-2">
              User Bertambah — belum ada formulir ({addedItems.length})
            </h4>
            <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr><TH>Nama</TH><TH>Email</TH><TH>Role</TH><TH>Division</TH></tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-orange-50 dark:bg-orange-900/10">
                  {addedItems.map((item, i) => (
                    <tr key={i}>
                      <TD>{String(item.row["name"] ?? "—")}</TD>
                      <TD>{String(item.row["email"] ?? "—")}</TD>
                      <TD>{String(item.row["role"] ?? "—")}</TD>
                      <TD>{String(item.row["division_name"] ?? item.row["division"] ?? "—")}</TD>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {removedItems.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-red-700 dark:text-red-400 uppercase tracking-wider mb-2">
              User Berkurang — belum ada formulir ({removedItems.length})
            </h4>
            <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr><TH>Nama</TH><TH>Email</TH><TH>Role</TH><TH>Division</TH></tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-orange-50 dark:bg-orange-900/10">
                  {removedItems.map((item, i) => (
                    <tr key={i}>
                      <TD>{String(item.row["name"] ?? "—")}</TD>
                      <TD>{String(item.row["email"] ?? "—")}</TD>
                      <TD>{String(item.row["role"] ?? "—")}</TD>
                      <TD>{String(item.row["division_name"] ?? item.row["division"] ?? "—")}</TD>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {roleChangedItems.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-yellow-700 dark:text-yellow-400 uppercase tracking-wider mb-2">
              Role Berubah — belum ada formulir ({roleChangedItems.length})
            </h4>
            <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr><TH>Nama</TH><TH>Email</TH><TH>Role Lama</TH><TH>Role Baru</TH><TH>Perubahan Lain</TH></tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-orange-50 dark:bg-orange-900/10">
                  {roleChangedItems.map((item, i) => (
                    <tr key={i}>
                      <TD>{String(item.row["name"] ?? "—")}</TD>
                      <TD>{String(item.row["email"] ?? "—")}</TD>
                      <TD>
                        <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300">
                          {item.changeDetails?.oldRole || "—"}
                        </span>
                      </TD>
                      <TD>
                        <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300">
                          {item.changeDetails?.newRole || "—"}
                        </span>
                      </TD>
                      <TD className="text-xs">
                        <FieldChangeList changes={item.changeDetails?.otherChanges ?? []} />
                      </TD>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {dataChangedItems.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wider mb-2">
              Data Berubah — belum ada formulir ({dataChangedItems.length})
            </h4>
            <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr><TH>Nama</TH><TH>Identifier Lama</TH><TH>Identifier Baru</TH><TH>Field yang Berubah</TH></tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-orange-50 dark:bg-orange-900/10">
                  {dataChangedItems.map((item, i) => {
                    const dc = item.dataChange!;
                    return (
                      <tr key={i}>
                        <TD>{dc.name || "—"}</TD>
                        <TD className="whitespace-nowrap">
                          {dc.identifierChanged
                            ? <span className="line-through text-red-500">{dc.oldIdentifier}</span>
                            : dc.oldIdentifier}
                        </TD>
                        <TD className="whitespace-nowrap">
                          {dc.identifierChanged
                            ? <span className="text-green-600 dark:text-green-400 font-medium">{dc.newIdentifier}</span>
                            : dc.newIdentifier}
                        </TD>
                        <TD className="text-xs min-w-[220px]">
                          <FieldChangeList changes={dc.changes} />
                        </TD>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

// ─── Public helper ────────────────────────────────────────────────────────────

export function parseAIInterpretation(text: string): AIInterpretation | null {
  try {
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    const jsonStr = fenceMatch ? fenceMatch[1] : text;
    const stripped = jsonStr.replace(/\/\/[^\n]*/g, "");
    const parsed = JSON.parse(stripped);
    return {
      CreatedDate: parsed.CreatedDate ?? "",
      Type: parsed.Type ?? "",
      Username: parsed.Username ?? "",
      UserDivision: parsed.UserDivision ?? "",
      ApplicationName: parsed.ApplicationName ?? "",
      PermissionAccess: parsed.PermissionAccess ?? "",
      StartActivationDate: parsed.StartActivationDate ?? "",
      EndActivationDate: parsed.EndActivationDate ?? "",
      AddUser: Array.isArray(parsed.AddUser) ? parsed.AddUser : [],
      DeleteUser: Array.isArray(parsed.DeleteUser) ? parsed.DeleteUser : [],
      UpdateUser: Array.isArray(parsed.UpdateUser) ? parsed.UpdateUser : [],
    };
  } catch {
    return null;
  }
}

// ─── Main component ───────────────────────────────────────────────────────────

interface AIvsExcelComparisonProps {
  parsedForms: ParsedFormFile[];
  compareResult: CompareResult;
  doc2Data: RowData[];
}

export function AIvsExcelComparison({ parsedForms, compareResult, doc2Data }: AIvsExcelComparisonProps) {
  const crossResults = parsedForms.map((form) =>
    crossReference(form, compareResult, doc2Data)
  );
  const uncoveredItems = findUncoveredItems(parsedForms, compareResult);

  // Global counts
  const totalItems = crossResults.reduce(
    (s, r) => s + r.added.length + r.removed.length + r.updated.length, 0
  );
  const matchedCount = crossResults.reduce(
    (s, r) =>
      s +
      r.added.filter((x) => x.status === "matched").length +
      r.removed.filter((x) => x.status === "matched").length +
      r.updated.filter((x) => x.status === "matched").length,
    0
  );
  const partialCount = crossResults.reduce(
    (s, r) =>
      s +
      r.added.filter((x) => x.status === "partial").length +
      r.removed.filter((x) => x.status === "partial").length +
      r.updated.filter((x) => x.status === "partial").length,
    0
  );
  const notFoundCount = crossResults.reduce(
    (s, r) =>
      s +
      r.added.filter((x) => x.status === "not_found").length +
      r.removed.filter((x) => x.status === "not_found").length +
      r.updated.filter((x) => x.status === "not_found").length,
    0
  );

  const totalAdded   = crossResults.reduce((s, r) => s + r.added.length, 0);
  const totalRemoved = crossResults.reduce((s, r) => s + r.removed.length, 0);
  const totalUpdated = crossResults.reduce((s, r) => s + r.updated.length, 0);

  return (
    <div className="mt-10 space-y-8">
      {/* Header + global summary */}
      <div>
        <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-1">
          🔍 Validasi AI vs Excel
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
          Membandingkan hasil interpretasi AI dari formulir dengan perubahan yang terdeteksi di dokumen Excel.
        </p>

        <div className="p-4 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
          <div className="text-sm text-gray-500 dark:text-gray-400">
            Total perubahan dari formulir:{" "}
            <span className="font-semibold text-gray-800 dark:text-white">{totalItems}</span>
            <span className="ml-2 text-xs text-gray-400">
              ({totalAdded} tambah · {totalRemoved} hapus · {totalUpdated} update)
            </span>
            {uncoveredItems.length > 0 && (
              <span className="ml-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300">
                ⚠ {uncoveredItems.length} perubahan Excel belum ada di formulir
              </span>
            )}
          </div>
          <SummaryBadges matched={matchedCount} partial={partialCount} notFound={notFoundCount} />
        </div>
      </div>

      {totalItems === 0 && (
        <div className="p-4 text-sm text-blue-800 bg-blue-50 rounded-lg dark:bg-blue-900/30 dark:text-blue-300">
          ℹ️ Tidak ada perubahan yang terdeteksi dari hasil interpretasi AI formulir.
        </div>
      )}

      {/* Per-file results */}
      {crossResults.map((res, idx) => {
        const fileTotal = res.added.length + res.removed.length + res.updated.length;
        if (fileTotal === 0) return null;

        const fm = res.added.filter((x) => x.status === "matched").length
          + res.removed.filter((x) => x.status === "matched").length
          + res.updated.filter((x) => x.status === "matched").length;
        const fp = res.added.filter((x) => x.status === "partial").length
          + res.removed.filter((x) => x.status === "partial").length
          + res.updated.filter((x) => x.status === "partial").length;
        const fn = res.added.filter((x) => x.status === "not_found").length
          + res.removed.filter((x) => x.status === "not_found").length
          + res.updated.filter((x) => x.status === "not_found").length;

        const meta = parsedForms[idx].interpretation;

        return (
          <div key={idx} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
            <div className="px-5 py-4 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <svg className="w-5 h-5 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span className="font-semibold text-gray-800 dark:text-white text-sm">{res.fileName}</span>
                  </div>
                  {meta.Type && (
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
                      <span>Jenis: <strong className="text-gray-700 dark:text-gray-300">{meta.Type}</strong></span>
                      {meta.ApplicationName && <span>· Aplikasi: <strong className="text-gray-700 dark:text-gray-300">{meta.ApplicationName}</strong></span>}
                      {meta.CreatedDate && <span>· Tanggal: <strong className="text-gray-700 dark:text-gray-300">{meta.CreatedDate}</strong></span>}
                    </div>
                  )}
                </div>
                <SummaryBadges matched={fm} partial={fp} notFound={fn} />
              </div>
            </div>

            <div className="p-5 space-y-2">
              <AddedSection rows={res.added} />
              <RemovedSection rows={res.removed} />
              <UpdatedSection rows={res.updated} />
            </div>
          </div>
        );
      })}

      {/* Uncovered Excel changes */}
      <UncoveredSection items={uncoveredItems} />
    </div>
  );
}
