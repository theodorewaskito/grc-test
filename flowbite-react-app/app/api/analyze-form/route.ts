import { NextRequest, NextResponse } from "next/server";

const ENDPOINT = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT?.replace(/\/$/, "");
const API_KEY  = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;
const API_VER  = "2023-07-31";
// const API_VER  = "2024-11-30";

export async function POST(req: NextRequest) {
  if (!ENDPOINT || !API_KEY) {
    return NextResponse.json(
      { error: "Azure Document Intelligence belum dikonfigurasi di server." },
      { status: 500 }
    );
  }

  let file: File | null = null;
  try {
    const formData = await req.formData();
    file = formData.get("file") as File | null;
  } catch {
    return NextResponse.json({ error: "Gagal membaca request." }, { status: 400 });
  }

  if (!file) {
    return NextResponse.json({ error: "File tidak ditemukan dalam request." }, { status: 400 });
  }

  if (file.size > 50 * 1024 * 1024) {
    return NextResponse.json({ error: "Ukuran file melebihi batas 50MB." }, { status: 400 });
  }

  // Convert file to base64
  const fileBuffer = await file.arrayBuffer();
  const base64String = Buffer.from(fileBuffer).toString("base64");

  // Step 1: Submit dokumen ke Azure untuk dianalisis
  const submitUrl =
    `${ENDPOINT}/formrecognizer/documentModels/prebuilt-layout:analyze?api-version=${API_VER}`;

  let apimRequestId: string;
  try {
    const submitRes = await fetch(submitUrl, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        base64Source: base64String,
      }),
    });

    // Log all response headers for debugging
    console.log("[Azure Form Recognizer] POST Response Headers:");
    submitRes.headers.forEach((value, key) => {
      console.log(`  ${key}: ${value}`);
    });

    if (!submitRes.ok) {
      const errText = await submitRes.text();
      console.error("[Azure Form Recognizer] Submit error:", errText);
      return NextResponse.json(
        { error: `Azure menolak dokumen (${submitRes.status}). Detail: ${errText}` },
        { status: submitRes.status }
      );
    }

    const requestId = submitRes.headers.get("apim-request-id");
    console.log("[Azure Form Recognizer] apim-request-id =", requestId);
    
    if (!requestId) {
      console.error("[Azure Form Recognizer] apim-request-id tidak ditemukan di response headers!");
      return NextResponse.json(
        { error: "Tidak mendapat apim-request-id dari Azure." },
        { status: 500 }
      );
    }
    apimRequestId = requestId;
    console.log("[Azure Form Recognizer] ✓ Submit success!");
    console.log("[Azure Form Recognizer] Will poll URL:", `${ENDPOINT}/formrecognizer/documentModels/prebuilt-layout/analyzeResults/${apimRequestId}`);
  } catch (err) {
    console.error("[Azure Form Recognizer] Network error saat submit:", err);
    return NextResponse.json(
      { error: "Gagal menghubungi Azure. Periksa koneksi dan endpoint." },
      { status: 502 }
    );
  }

  // Step 2: Poll hasil sampai selesai (max 60 detik, interval 2 detik)
  const pollUrl = `${ENDPOINT}/formrecognizer/documentModels/prebuilt-layout/analyzeResults/${apimRequestId}?api-version=${API_VER}`;
  console.log("[Azure Form Recognizer] Starting polling...");
  
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    console.log(`[Azure Form Recognizer] Poll attempt ${i + 1}/30...`);

    try {
      const pollRes = await fetch(pollUrl, {
        headers: { "Ocp-Apim-Subscription-Key": API_KEY },
      });

      console.log(`[Azure Form Recognizer] Poll response status: ${pollRes.status}`);

      if (!pollRes.ok) {
        const errText = await pollRes.text();
        console.error("[Azure Form Recognizer] Poll error:", errText);
        return NextResponse.json(
          { error: `Gagal mengambil hasil dari Azure (${pollRes.status}). Detail: ${errText}` },
          { status: pollRes.status }
        );
      }

      const result = await pollRes.json();
      console.log(`[Azure Form Recognizer] Analysis status: ${result.status}`);

      if (result.status === "succeeded") {
        console.log("[Azure Form Recognizer] ✓✓✓ Analysis succeeded! ✓✓✓");
        console.log("[Azure Form Recognizer] Full Result:");
        // console.log(JSON.stringify(result.analyzeResult, null, 2));
        return NextResponse.json({ result: result.analyzeResult });
      }

      if (result.status === "failed") {
        const msg = result.error?.message ?? "Azure gagal menganalisis dokumen.";
        console.error("[Azure Form Recognizer] Analysis failed:", msg);
        return NextResponse.json({ error: msg }, { status: 422 });
      }

      // "running" | "notStarted" → lanjut polling
    } catch (err) {
      console.error("[Azure Form Recognizer] Network error saat polling:", err);
      return NextResponse.json(
        { error: "Gagal mengambil hasil analisis dari Azure." },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(
    { error: "Timeout: Azure tidak merespon dalam 60 detik. Coba lagi." },
    { status: 504 }
  );
}
