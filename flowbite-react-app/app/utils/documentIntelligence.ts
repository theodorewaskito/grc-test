// ─── Types dari Azure Document Intelligence REST API v2024-11-30 ────────────

export interface AzureField {
  type: string;
  content?: string;
  valueString?: string;
  valueNumber?: number;
  valueDate?: string;
  valueTime?: string;
  valueInteger?: number;
  valueObject?: Record<string, AzureField>;
  valueArray?: AzureField[];
  confidence?: number;
}

export interface AzureDocument {
  docType: string;
  confidence: number;
  fields: Record<string, AzureField>;
}

export interface AzureAnalyzeResult {
  content: string;
  documents?: AzureDocument[];
  pages?: unknown[];
  tables?: unknown[];
  keyValuePairs?: { key: { content: string }; value?: { content: string }; confidence: number }[];
}

export interface ExtractedField {
  key: string;
  value: string;
  confidence: number;
}

export interface AnalyzeFormResult {
  success: boolean;
  raw: AzureAnalyzeResult | null;
  fields: ExtractedField[];
  /** Key-value pairs dari prebuilt-document jika tidak ada structured fields */
  keyValuePairs: ExtractedField[];
  error?: string;
}

// ─── Helper: ambil nilai dari AzureField ────────────────────────────────────

function resolveFieldValue(field: AzureField): string {
  if (field.valueString !== undefined) return field.valueString;
  if (field.valueNumber !== undefined) return String(field.valueNumber);
  if (field.valueInteger !== undefined) return String(field.valueInteger);
  if (field.valueDate !== undefined) return field.valueDate;
  if (field.valueTime !== undefined) return field.valueTime;
  if (field.content !== undefined) return field.content;
  return "";
}

// ─── Fungsi utama ────────────────────────────────────────────────────────────

/**
 * Upload file ke API route Next.js yang menjadi proxy ke Azure.
 * API key TIDAK pernah keluar ke browser.
 */
export async function analyzeForm(file: File): Promise<AnalyzeFormResult> {
  const formData = new FormData();
  formData.append("file", file);

  let res: Response;
  try {
    res = await fetch("/api/analyze-form", {
      method: "POST",
      body: formData,
    });
  } catch {
    return {
      success: false,
      raw: null,
      fields: [],
      keyValuePairs: [],
      error: "Gagal menghubungi server. Periksa koneksi internet.",
    };
  }

  let json: { result?: AzureAnalyzeResult; error?: string };
  try {
    json = await res.json();
  } catch {
    return {
      success: false,
      raw: null,
      fields: [],
      keyValuePairs: [],
      error: "Response dari server tidak valid.",
    };
  }

  if (!res.ok) {
    return {
      success: false,
      raw: null,
      fields: [],
      keyValuePairs: [],
      error: json.error ?? `Server error: ${res.status}`,
    };
  }

  const analyzeResult = json.result!;

  // Ekstrak structured fields dari documents (custom model / prebuilt terstruktur)
  const fields: ExtractedField[] = [];
  if (analyzeResult.documents) {
    for (const doc of analyzeResult.documents) {
      for (const [key, field] of Object.entries(doc.fields)) {
        fields.push({
          key,
          value: resolveFieldValue(field).trim(),
          confidence: field.confidence ?? 0,
        });
      }
    }
  }

  // Ekstrak key-value pairs dari prebuilt-document (fallback)
  const keyValuePairs: ExtractedField[] = [];
  if (analyzeResult.keyValuePairs) {
    for (const pair of analyzeResult.keyValuePairs) {
      keyValuePairs.push({
        key: pair.key.content.trim(),
        value: pair.value?.content?.trim() ?? "",
        confidence: pair.confidence ?? 0,
      });
    }
  }

  return {
    success: true,
    raw: analyzeResult,
    fields,
    keyValuePairs,
  };
}

/** Format confidence 0–1 ke persentase */
export function formatConfidence(c: number): string {
  return `${Math.round(c * 100)}%`;
}

/** Warna badge berdasarkan confidence */
export function confidenceBadgeClass(c: number): string {
  if (c >= 0.8) return "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300";
  if (c >= 0.5) return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300";
  return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
}
