import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { parsePcpXlsxBuffer } from "@/lib/pcp/xlsx-parser";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const rawDate = formData.get("programDate");
      const programDate = typeof rawDate === "string" ? rawDate : undefined;
      if (!(file instanceof File)) {
        return NextResponse.json(
          { success: false, error: "Nenhum arquivo Excel (.xlsx) enviado." },
          { status: 400 }
        );
      }

      const arrayBuf = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const parsed = parsePcpXlsxBuffer(buffer, file.name, programDate);
      return NextResponse.json({ success: true, data: parsed });
    }

    const body = (await req.json().catch(() => ({}))) as {
      useReferenceFile?: boolean;
      programDate?: string;
    };

    if (body.useReferenceFile) {
      const refDir = path.join(process.cwd(), "ref");
      const files = fs.existsSync(refDir)
        ? fs.readdirSync(refDir).filter((f) => f.toLowerCase().endsWith(".xlsx") && !f.startsWith("~$"))
        : [];
      const fallbackDir = path.join(process.cwd(), "planilha");
      const fallbackFiles =
        files.length === 0 && fs.existsSync(fallbackDir)
          ? fs.readdirSync(fallbackDir).filter((f) => f.toLowerCase().endsWith(".xlsx") && !f.startsWith("~$"))
          : [];

      const chosenFile =
        files.length > 0
          ? path.join(refDir, files[0])
          : fallbackFiles.length > 0
          ? path.join(fallbackDir, fallbackFiles[0])
          : null;

      if (!chosenFile) {
        return NextResponse.json(
          { success: false, error: "Planilha de referencia local nao encontrada nas pastas ref/ ou planilha/." },
          { status: 404 }
        );
      }

      const buffer = fs.readFileSync(chosenFile);
      const parsed = parsePcpXlsxBuffer(buffer, path.basename(chosenFile), body.programDate);
      return NextResponse.json({ success: true, data: parsed });
    }

    return NextResponse.json(
      { success: false, error: "Formato de requisicao nao suportado." },
      { status: 400 }
    );
  } catch (err: unknown) {
    console.error("Erro ao processar planilha PCP:", err);
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Falha ao ler arquivo .xlsx",
      },
      { status: 500 }
    );
  }
}
