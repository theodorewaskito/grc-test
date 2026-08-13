import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { DefaultAzureCredential, getBearerTokenProvider } from "@azure/identity";

const ENDPOINT = process.env.AZURE_OPENAI_ENDPOINT;
const DEPLOYMENT = process.env.AZURE_OPENAI_DEPLOYMENT;
const APIKEY = process.env.AZURE_OPENAI_APIKEY;

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!ENDPOINT || !DEPLOYMENT) {
    throw new Error("Azure OpenAI belum dikonfigurasi. Periksa .env.local");
  }

  if (!openaiClient) {

    openaiClient = new OpenAI({
      baseURL: ENDPOINT,
      apiKey: APIKEY,
    });
  }

  return openaiClient;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { analyzeResult } = body;

    if (!analyzeResult) {
      return NextResponse.json(
        { error: "analyzeResult tidak ditemukan dalam request." },
        { status: 400 }
      );
    }

    const client = getOpenAIClient();

    // Build prompt dari hasil analisis Azure Form Recognizer
    const formContent = JSON.stringify(analyzeResult, null, 2);
    const prompt = `Kamu adalah asisten yang ahli dalam membaca dan menginterpretasi hasil analisis formulir dari Azure Form Recognizer.

Berikut adalah hasil analisis formulir dalam format JSON:

${formContent}

Tugas kamu:
kembalikan dalam bentuk JSON:
{
    CreatedDate: "",
    Type (berisi jenis permohonan): "",
    Username: "",
    UserDivision: "",
    ApplicationName: "",
    PermissionAccess: "",
    StartActivationDate: "",
    EndActivationDate (jika tidak ada isi string kosong saja): "",
    AddUser (jika tidak ada nama siapapun di keterangan, pakai nama Username, tetapi jika ada nama untuk penambahan, pengurangan, atau penrubahan data, jangan pakai nama username): [
      {
        Name (kalau tidak ada, isi string kosong saja): "",
        Email (kalau tidak ada, isi string kosong saja): "", 
        Role (kalau tidak ada, isi string kosong saja): ""
      }, ...
    ],
    DeleteUser (jika tidak ada nama di keterangan, pakai nama Username): [
      {
        Name (kalau tidak ada, isi string kosong saja): "",
        Email (kalau tidak ada, isi string kosong saja): "", 
        Role (kalau tidak ada, isi string kosong saja): ""
      }, ...
    ]
    UpdateUser (ini untuk jika ada perubahan nama, email, atau role): [
      {
        Name (kalau tidak ada, isi string kosong saja): "",
        NewName (isi nama barunya, kalau tidak ada, isi string kosong saja): "",
        Email (kalau tidak ada, isi string kosong saja): "", 
        NewEmail (isi email barunya, kalau tidak ada, isi string kosong saja): "", 
        Role (kalau tidak ada, isi string kosong saja): ""
        NewRole (isi role barunya, kalau tidak ada, isi string kosong saja): ""
      }, ...
    ]
}
`;

    console.log("[Azure OpenAI] Mengirim request ke GPT...");
    console.log("[Azure OpenAI] Deployment:", DEPLOYMENT);

    // Streaming response
    const stream = await client.chat.completions.create({
      model: DEPLOYMENT!,
      messages: [
        {
          role: "system",
          content: "Kamu adalah asisten yang ahli dalam membaca formulir dan dokumen.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      stream: true,
      temperature: 1,
      max_completion_tokens: 2000,
    });

    // Convert OpenAI stream to ReadableStream
    const encoder = new TextEncoder();
    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const content = chunk.choices[0]?.delta?.content;
            if (content) {
              const data = `data: ${JSON.stringify({ content })}\n\n`;
              controller.enqueue(encoder.encode(data));
            }
          }
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        } catch (error) {
          console.error("[Azure OpenAI] Streaming error:", error);
          controller.error(error);
        }
      },
    });

    return new Response(readableStream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("[Azure OpenAI] Error:", error);
    
    if (error instanceof Error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }
    
    return NextResponse.json(
      { error: "Gagal menganalisis formulir dengan Azure OpenAI." },
      { status: 500 }
    );
  }
}
