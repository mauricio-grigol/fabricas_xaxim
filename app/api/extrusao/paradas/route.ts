import { NextRequest, NextResponse } from "next/server";
import {
  cancelExtrusaoActiveStoppageLocal,
  deleteExtrusaoStoppageLocal,
  getExtrusaoParadasStore,
  startExtrusaoStoppageLocal,
  stopExtrusaoStoppageLocal,
  toggleExtrusaoStoppageLocal,
} from "@/lib/extrusao/paradas-db";
import { resolveExtrusoraId } from "@/lib/pcp/extrusao-catalog";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const machineParam = req.nextUrl.searchParams.get("machineId");
    const store = getExtrusaoParadasStore();
    if (machineParam) {
      const mId = resolveExtrusoraId(machineParam);
      return NextResponse.json({
        success: true,
        storageMode: "local_api",
        activeStoppages: store.activeStoppages.filter((a) => a.machineId === mId),
        stoppages: store.stoppages.filter((s) => s.machineId === mId),
      });
    }
    return NextResponse.json({
      success: true,
      storageMode: "local_api",
      ...store,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : "Erro ao consultar paradas de extrusão.",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "");

    if (action === "start") {
      const machineId = String(body?.machineId || "");
      const reasonId = String(body?.reasonId || "");
      if (!machineId || !reasonId) {
        return NextResponse.json(
          { success: false, error: "machineId e reasonId são obrigatórios." },
          { status: 400 }
        );
      }
      const res = startExtrusaoStoppageLocal(machineId, reasonId);
      return NextResponse.json({
        success: true,
        storageMode: "local_api",
        activeStoppages: res.store.activeStoppages,
        stoppages: res.store.stoppages,
        active: res.active,
        autoSavedPrevious: res.autoSavedPrevious,
      });
    }

    if (action === "stop") {
      const machineId = String(body?.machineId || "");
      const reasonId = body?.reasonId ? String(body.reasonId) : null;
      if (!machineId) {
        return NextResponse.json(
          { success: false, error: "machineId é obrigatório." },
          { status: 400 }
        );
      }
      const res = stopExtrusaoStoppageLocal(machineId, reasonId);
      return NextResponse.json({
        success: true,
        storageMode: "local_api",
        activeStoppages: res.store.activeStoppages,
        stoppages: res.store.stoppages,
        savedRecord: res.savedRecord,
      });
    }

    if (action === "toggle") {
      const machineId = String(body?.machineId || "");
      const reasonId = String(body?.reasonId || "");
      if (!machineId || !reasonId) {
        return NextResponse.json(
          { success: false, error: "machineId e reasonId são obrigatórios." },
          { status: 400 }
        );
      }
      const res = toggleExtrusaoStoppageLocal(machineId, reasonId);
      return NextResponse.json({
        success: true,
        storageMode: "local_api",
        activeStoppages: res.store.activeStoppages,
        stoppages: res.store.stoppages,
        event: res.event,
        active: res.active,
        savedRecord: res.savedRecord,
      });
    }

    if (action === "cancel_active") {
      const machineId = String(body?.machineId || "");
      if (!machineId) {
        return NextResponse.json(
          { success: false, error: "machineId é obrigatório." },
          { status: 400 }
        );
      }
      const store = cancelExtrusaoActiveStoppageLocal(machineId);
      return NextResponse.json({
        success: true,
        storageMode: "local_api",
        ...store,
      });
    }

    if (action === "delete_record") {
      const id = String(body?.id || "");
      if (!id) {
        return NextResponse.json(
          { success: false, error: "id é obrigatório." },
          { status: 400 }
        );
      }
      const store = deleteExtrusaoStoppageLocal(id);
      return NextResponse.json({
        success: true,
        storageMode: "local_api",
        ...store,
      });
    }

    return NextResponse.json(
      { success: false, error: "Ação desconhecida." },
      { status: 400 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : "Erro ao atualizar parada de extrusão.",
      },
      { status: 500 }
    );
  }
}
