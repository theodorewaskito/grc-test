import { NextRequest, NextResponse } from "next/server";

const ENDPOINT = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT?.replace(/\/$/, "");
const API_KEY  = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;
const API_VER  = "2024-11-30";  // v4.0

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

  // Validate supported file formats (expanded for v4.0)
  const supportedTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/jpg', 
    'image/png',
    'image/tiff',
    'image/bmp'
  ];

  if (!supportedTypes.includes(file.type)) {
    return NextResponse.json({ 
      error: `Format file tidak didukung: ${file.type}. Gunakan PDF, DOC, DOCX, JPG, PNG, TIFF, atau BMP.` 
    }, { status: 400 });
  }

  console.log(`[Azure Document Intelligence v4.0] Processing file: ${file.name} (${file.type}, ${(file.size / 1024).toFixed(1)}KB)`);

  // Convert file to buffer and then base64
  const fileBuffer = await file.arrayBuffer();
  const base64Data = Buffer.from(fileBuffer).toString('base64');

  // Step 1: Submit dokumen ke Azure untuk dianalisis (v4.0) - use base64Source for Word docs
  const submitUrl = `${ENDPOINT}/documentintelligence/documentModels/prebuilt-layout:analyze?api-version=${API_VER}`;

  // For Word documents, use base64Source format to avoid UnsupportedContent error
  const isWordDoc = file.type.includes('word') || file.name.toLowerCase().endsWith('.doc') || file.name.toLowerCase().endsWith('.docx');
  
  let operationLocation: string;
  try {
    let submitRes: Response;
    
    if (isWordDoc) {
      console.log("[Azure Document Intelligence v4.0] Using base64Source format for Word document");
      
      submitRes = await fetch(submitUrl, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          base64Source: base64Data
        }),
      });
    } else {
      console.log("[Azure Document Intelligence v4.0] Using binary upload for non-Word document");
      
      submitRes = await fetch(submitUrl, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": API_KEY,
          "Content-Type": file.type || "application/octet-stream",
        },
        body: fileBuffer,
      });
    }

    // Log all response headers for debugging
    console.log("[Azure Document Intelligence v4.0] POST Response Headers:");
    submitRes.headers.forEach((value, key) => {
      console.log(`  ${key}: ${value}`);
    });

    if (!submitRes.ok) {
      const errText = await submitRes.text();
      console.error("[Azure Document Intelligence v4.0] Submit error:", errText);
      return NextResponse.json(
        { error: `Azure menolak dokumen (${submitRes.status}). Detail: ${errText}` },
        { status: submitRes.status }
      );
    }

    const operationLocationHeader = submitRes.headers.get("Operation-Location");
    console.log("[Azure Document Intelligence v4.0] Operation-Location =", operationLocationHeader);
    
    if (!operationLocationHeader) {
      console.error("[Azure Document Intelligence v4.0] Operation-Location tidak ditemukan di response headers!");
      return NextResponse.json(
        { error: "Tidak mendapat Operation-Location dari Azure." },
        { status: 500 }
      );
    }
    operationLocation = operationLocationHeader;
    console.log("[Azure Document Intelligence v4.0] ✓ Submit success!");
    console.log("[Azure Document Intelligence v4.0] Will poll URL:", operationLocation);
  } catch (err) {
    console.error("[Azure Document Intelligence v4.0] Network error saat submit:", err);
    return NextResponse.json(
      { error: "Gagal menghubungi Azure. Periksa koneksi dan endpoint." },
      { status: 502 }
    );
  }

  // Step 2: Poll hasil sampai selesai (max 120 detik untuk Word docs, interval 3 detik)
  console.log("[Azure Document Intelligence v4.0] Starting polling...");
  
  const maxPolls = file.type.includes('word') || file.name.toLowerCase().includes('.doc') ? 40 : 30;
  const pollInterval = 3000; // 3 seconds
  
  for (let i = 0; i < maxPolls; i++) {
    await new Promise((r) => setTimeout(r, pollInterval));
    console.log(`[Azure Document Intelligence v4.0] Poll attempt ${i + 1}/${maxPolls}...`);

    try {
      const pollRes = await fetch(operationLocation, {
        headers: { "Ocp-Apim-Subscription-Key": API_KEY },
      });

      console.log(`[Azure Document Intelligence v4.0] Poll response status: ${pollRes.status}`);

      if (!pollRes.ok) {
        const errText = await pollRes.text();
        console.error("[Azure Document Intelligence v4.0] Poll error:", errText);
        return NextResponse.json(
          { error: `Gagal mengambil hasil dari Azure (${pollRes.status}). Detail: ${errText}` },
          { status: pollRes.status }
        );
      }

      const result = await pollRes.json();
      console.log(`[Azure Document Intelligence v4.0] Analysis status: ${result.status}`);

      if (result.status === "succeeded") {
        console.log("[Azure Document Intelligence v4.0] ✓✓✓ Analysis succeeded! ✓✓✓");
        console.log("[Azure Document Intelligence v4.0] Document processed successfully");
        
        // Log document stats
        if (result.analyzeResult?.pages) {
          console.log(`[Azure Document Intelligence v4.0] Pages processed: ${result.analyzeResult.pages.length}`);
        }
        if (result.analyzeResult?.tables) {
          console.log(`[Azure Document Intelligence v4.0] Tables found: ${result.analyzeResult.tables.length}`);
        }
        
        return NextResponse.json({ result: result.analyzeResult });
      }

      if (result.status === "failed") {
        const msg = result.error?.message ?? "Azure gagal menganalisis dokumen.";
        console.error("[Azure Document Intelligence v4.0] Analysis failed:", msg);
        return NextResponse.json({ error: msg }, { status: 422 });
      }

      // "running" | "notStarted" → lanjut polling
    } catch (err) {
      console.error("[Azure Document Intelligence v4.0] Network error saat polling:", err);
      return NextResponse.json(
        { error: "Gagal mengambil hasil analisis dari Azure." },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(
    { error: `Timeout: Azure tidak merespon dalam ${maxPolls * pollInterval / 1000} detik. Dokumen Word mungkin membutuhkan waktu lebih lama.` },
    { status: 504 }
  );
}