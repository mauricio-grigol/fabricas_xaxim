import { NextRequest, NextResponse } from "next/server";
import {
  clearDayPcpLocal,
  clearLocalPcpStore,
  finishOpLocal,
  getLocalPcpStore,
  publishPcpBatchLocal,
  recordBobinaCutLocal,
  selectActiveOpLocal,
  setOpPaleteSimuladoLocal,
} from "@/lib/pcp/local-db";
import { ParsedPcpOpRow, PcpReplaceScope } from "@/types/pcp";
import { fetchDwPaletesByOps, lookupBobinaDwByCode } from "@/lib/dw/dw-service";
import { normalizeManualBobinaInput, validateBobinaCode } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const machineId = req.nextUrl.searchParams.get("machineId");
    const store = getLocalPcpStore();

    const baseOps = machineId
      ? store.ops.filter((o) => o.machineId === machineId)
      : store.ops;
    const bobinaCuts = machineId
      ? store.bobinaCuts.filter((c) => c.machineId === machineId)
      : store.bobinaCuts;
    const localWasteRecords = machineId
      ? store.localWasteRecords.filter((w) => w.machineId === machineId)
      : store.localWasteRecords;

    // Consulta view DW de pesagem de paletes por OP (retorna pending_ti imediato se view ainda nao foi liberada pela TI)
    const dwPaletesLookup = await fetchDwPaletesByOps(baseOps.map((o) => o.numeroOp));
    const ops = baseOps.map((op) => {
      const dwPalete = dwPaletesLookup.paletesByOp[op.numeroOp.trim()];
      if (dwPalete && dwPalete.pesoTotalBalancaKg > 0) {
        return {
          ...op,
          pesoRealPaletesKg: dwPalete.pesoTotalBalancaKg,
          totalPaletesPesados: dwPalete.totalPaletes,
          paletesFonte: "dw" as const,
        };
      }
      return op;
    });

    return NextResponse.json({
      success: true,
      storageMode: "local_api",
      ops: [...ops].sort(
        (a, b) =>
          a.dataProgramacao.localeCompare(b.dataProgramacao) ||
          a.ordemSequencial - b.ordemSequencial
      ),
      bobinaCuts,
      bobinaSaldos: store.bobinaSaldos || {},
      localWasteRecords,
      dwPaletesStatus: {
        source: dwPaletesLookup.source,
        message: dwPaletesLookup.message,
      },
      lastPublishedAt: store.lastPublishedAt,
      lastPublishedProgramDate: store.lastPublishedProgramDate,
      sourceFileName: store.sourceFileName,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Erro ao carregar OPs" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body?.action as string;

    if (action === "publish_batch") {
      const rows = (body.rows || []) as ParsedPcpOpRow[];
      const sourceFileName = String(body.sourceFileName || "programacao-pcp.xlsx");
      const programDate =
        typeof body.programDate === "string" ? body.programDate : undefined;
      const replaceScope: PcpReplaceScope =
        body.replaceScope === "all" || body.replaceScope === "merge"
          ? body.replaceScope
          : body.replaceExisting === true
          ? "all"
          : "same_day";
      const store = publishPcpBatchLocal(
        rows,
        sourceFileName,
        programDate,
        replaceScope
      );
      return NextResponse.json({ success: true, ...store, storageMode: "local_api" });
    }

    if (action === "select_op") {
      const opId = String(body.opId || "");
      const machineId = String(body.machineId || "");
      if (!opId || !machineId) {
        return NextResponse.json({ success: false, error: "opId e machineId obrigatorios" }, { status: 400 });
      }
      const store = selectActiveOpLocal(opId, machineId);
      return NextResponse.json({ success: true, ...store, storageMode: "local_api" });
    }

    if (action === "record_bobina_cut") {
      const {
        opId,
        machineId,
        bobinaNumero,
        quantidadePecasCortadas,
        falhaTecelagem,
        falhaCorte,
        emenda,
        pesoRealBobinaKg,
        metrosBobinaDw,
        codigoTearDw,
        teveSobra,
        pesoRealDevolucaoKg,
      } = body;
      if (!opId || !machineId || !bobinaNumero) {
        return NextResponse.json(
          { success: false, error: "opId, machineId e bobinaNumero sao obrigatorios" },
          { status: 400 }
        );
      }

      const normalizedBobina = normalizeManualBobinaInput(String(bobinaNumero)).normalized;
      const bobinaValidation = validateBobinaCode(normalizedBobina);
      if (!bobinaValidation.isValid) {
        return NextResponse.json(
          {
            success: false,
            error: `Poka-Yoke: ${
              bobinaValidation.errorMessage ||
              "Codigo de bobina invalido (deve iniciar por 1000 e ter 12 digitos)"
            }`,
          },
          { status: 400 }
        );
      }
      const validBobinaNumero = bobinaValidation.cleanFilteredCode;

      let resolvedPesoKg =
        pesoRealBobinaKg !== undefined && pesoRealBobinaKg !== null
          ? Number(pesoRealBobinaKg)
          : null;
      let resolvedMetros =
        metrosBobinaDw !== undefined && metrosBobinaDw !== null
          ? Number(metrosBobinaDw)
          : null;
      let resolvedTear =
        typeof codigoTearDw === "string" && codigoTearDw.trim()
          ? codigoTearDw.trim()
          : null;

      if (resolvedPesoKg === null || resolvedMetros === null || resolvedTear === null) {
        try {
          const dw = await lookupBobinaDwByCode(validBobinaNumero);
          if (dw.exists && dw.record) {
            if (resolvedPesoKg === null && dw.record.pesoKg !== undefined) {
              resolvedPesoKg = dw.record.pesoKg ?? null;
            }
            if (resolvedMetros === null && dw.record.metrosBobina !== undefined) {
              resolvedMetros = dw.record.metrosBobina ?? null;
            }
            if (resolvedTear === null && dw.record.codigoTear) {
              resolvedTear = dw.record.codigoTear;
            }
          }
        } catch {
          // Segue caso consulta unitaria falhe
        }
      }

      const res = recordBobinaCutLocal({
        opId: String(opId),
        machineId: String(machineId),
        bobinaNumero: validBobinaNumero,
        quantidadePecasCortadas: Number(quantidadePecasCortadas) || 0,
        falhaTecelagem: Number(falhaTecelagem) || 0,
        falhaCorte: Number(falhaCorte) || 0,
        emenda: Number(emenda) || 0,
        pesoRealBobinaKg: resolvedPesoKg,
        metrosBobinaDw: resolvedMetros,
        codigoTearDw: resolvedTear,
        teveSobra: Boolean(teveSobra),
        pesoRealDevolucaoKg:
          pesoRealDevolucaoKg !== undefined && pesoRealDevolucaoKg !== null
            ? Number(pesoRealDevolucaoKg)
            : null,
      });
      return NextResponse.json({
        success: true,
        ...res.store,
        updatedOp: res.updatedOp,
        cutRecord: res.cutRecord,
        storageMode: "local_api",
      });
    }

    if (action === "set_op_palete_simulado") {
      const opId = String(body.opId || "");
      if (!opId) {
        return NextResponse.json({ success: false, error: "opId obrigatorio" }, { status: 400 });
      }
      const pesoRealPaletesKg =
        body.pesoRealPaletesKg !== undefined && body.pesoRealPaletesKg !== null
          ? Number(body.pesoRealPaletesKg)
          : null;
      const totalPaletesPesados =
        body.totalPaletesPesados !== undefined && body.totalPaletesPesados !== null
          ? Number(body.totalPaletesPesados)
          : undefined;
      const res = setOpPaleteSimuladoLocal({
        opId,
        pesoRealPaletesKg,
        totalPaletesPesados,
      });
      return NextResponse.json({
        success: true,
        ...res.store,
        updatedOp: res.updatedOp,
        storageMode: "local_api",
      });
    }

    if (action === "finish_op") {
      const opId = String(body.opId || "");
      if (!opId) {
        return NextResponse.json({ success: false, error: "opId obrigatorio" }, { status: 400 });
      }
      const res = finishOpLocal(opId);
      return NextResponse.json({
        success: true,
        ...res.store,
        updatedOp: res.updatedOp,
        storageMode: "local_api",
      });
    }

    if (action === "clear_day") {
      const programDate = String(body.programDate || "");
      if (!programDate) {
        return NextResponse.json(
          { success: false, error: "programDate obrigatorio" },
          { status: 400 }
        );
      }
      const store = clearDayPcpLocal(programDate);
      return NextResponse.json({ success: true, ...store, storageMode: "local_api" });
    }

    if (action === "clear_all") {
      const store = clearLocalPcpStore();
      return NextResponse.json({ success: true, ...store, storageMode: "local_api" });
    }

    return NextResponse.json({ success: false, error: "Acao desconhecida" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Erro na operacao PCP" },
      { status: 500 }
    );
  }
}
