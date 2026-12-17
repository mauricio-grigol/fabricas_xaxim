import { NextResponse } from "next/server";
import {
  getDwBobinasTeares,
  lookupBobinaDwByCode,
  syncDwToSupabase,
} from "@/lib/dw/dw-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const singleBobina = searchParams.get("bobina");
    if (singleBobina) {
      const lookup = await lookupBobinaDwByCode(singleBobina);
      return NextResponse.json({
        success: true,
        ...lookup,
      });
    }

    const bobinasParam = searchParams.get("bobinas");
    const knownBobinas = bobinasParam ? bobinasParam.split(",").map((b) => b.trim()) : [];

    const result = await getDwBobinasTeares(knownBobinas);

    return NextResponse.json({
      success: true,
      source: result.source,
      message: result.message,
      totalCount: result.records.length,
      records: result.records,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno ao processar requisicao do DW";
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const result = await syncDwToSupabase();
    return NextResponse.json(result, { status: result.success ? 200 : 502 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao executar sincronizacao do DW";
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}
