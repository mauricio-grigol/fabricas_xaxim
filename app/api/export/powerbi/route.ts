import { NextRequest, NextResponse } from "next/server";
import { fetchWasteRecords } from "@/lib/supabase/waste-service";
import { DEFAULT_MACHINES, WASTE_TYPES, WasteType } from "@/types/waste";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") || "json";

  const rawRecords = await fetchWasteRecords();

  const dayNames = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado",
  ];

  const biRecords = rawRecords.map((r) => {
    const d = new Date(r.loggedAt);
    const machine = DEFAULT_MACHINES.find((m) => m.id === r.machineId);
    const wasteMeta = WASTE_TYPES[r.wasteType as WasteType];

    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const dateFormatted = `${year}-${month}-${day}`;
    const timeFormatted = d.toTimeString().split(" ")[0];

    return {
      id: r.id,
      data_hora: r.loggedAt,
      data: dateFormatted,
      hora: timeFormatted,
      dia_semana: dayNames[d.getDay()],
      mes_ano: `${month}/${year}`,
      ano: year,
      mes: Number(month),
      dia: Number(day),
      maquina_id: r.machineId,
      maquina_nome: machine?.name || r.machineId,
      codigo_maquina: machine?.code || r.machineId,
      tipo_residuo: r.wasteType,
      tipo_residuo_rotulo: wasteMeta?.label || r.wasteType,
      quantidade_pecas: r.quantity,
      bobina_numero: r.bobinaNumero || "",
      observacoes: r.notes || "",
    };
  });

  if (format === "csv") {
    const headers = [
      "ID",
      "DataHora",
      "Data",
      "Hora",
      "DiaSemana",
      "MesAno",
      "Ano",
      "Mes",
      "Dia",
      "MaquinaID",
      "MaquinaNome",
      "CodigoMaquina",
      "TipoResiduo",
      "TipoResiduoRotulo",
      "QuantidadePecas",
      "BobinaNumero",
      "Observacoes",
    ];

    const csvRows = [headers.join(";")];
    for (const item of biRecords) {
      const row = [
        item.id,
        item.data_hora,
        item.data,
        item.hora,
        item.dia_semana,
        item.mes_ano,
        item.ano,
        item.mes,
        item.dia,
        item.maquina_id,
        `"${item.maquina_nome}"`,
        `"${item.codigo_maquina}"`,
        item.tipo_residuo,
        `"${item.tipo_residuo_rotulo}"`,
        item.quantidade_pecas,
        `"${item.bobina_numero}"`,
        `"${(item.observacoes || "").replace(/"/g, '""')}"`,
      ];
      csvRows.push(row.join(";"));
    }

    const csvContent = "\uFEFF" + csvRows.join("\r\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="residuos_f1_powerbi.csv"',
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  return NextResponse.json(
    {
      dataset: "ResiduoBag_F1_Analytics",
      exported_at: new Date().toISOString(),
      total_records: biRecords.length,
      data: biRecords,
    },
    {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}
