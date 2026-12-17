import zlib from "node:zlib";
import { OpStatus, ParsedPcpOpRow, PcpParseResult } from "@/types/pcp";
import {
  detectProgramDateFromFileName,
  getLocalDateKey,
  isValidIsoDate,
} from "@/lib/utils";
import {
  computeTheoreticalWeightKg,
  parseComponenteSpecs,
} from "./componente-parser";

interface ZipEntryRecord {
  fileName: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

const SHEET_MACHINE_MAP: Record<string, { machineId: string; machineCode: string }> = {
  "MAQ 01": { machineId: "m1", machineCode: "CB-01" },
  "MAQ01": { machineId: "m1", machineCode: "CB-01" },
  "CB-01": { machineId: "m1", machineCode: "CB-01" },
  "MAQ 02": { machineId: "m2", machineCode: "CB-02" },
  "MAQ02": { machineId: "m2", machineCode: "CB-02" },
  "CB-02": { machineId: "m2", machineCode: "CB-02" },
  "MAQ 03": { machineId: "m3", machineCode: "CB-03" },
  "MAQ03": { machineId: "m3", machineCode: "CB-03" },
  "CB-03": { machineId: "m3", machineCode: "CB-03" },
};

function normalizeSheetKey(name: string): string {
  return name.trim().toUpperCase().replace(/\s+/g, " ");
}

/**
 * Leitor leve de arquivos ZIP baseado no Central Directory (zero dependencias externas).
 */
function readZipEntries(buffer: Buffer): Map<string, ZipEntryRecord> {
  const entries = new Map<string, ZipEntryRecord>();
  // Localiza assinatura End of Central Directory (0x06054b50) a partir do final do buffer
  const minOffset = Math.max(0, buffer.length - 65558);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error("Arquivo Excel (.xlsx) invalido: estrutura ZIP nao encontrada.");
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);

  let pos = centralDirOffset;
  for (let i = 0; i < totalEntries && pos + 46 <= buffer.length; i++) {
    const sig = buffer.readUInt32LE(pos);
    if (sig !== 0x02014b50) break;

    const compressionMethod = buffer.readUInt16LE(pos + 10);
    const compressedSize = buffer.readUInt32LE(pos + 20);
    const uncompressedSize = buffer.readUInt32LE(pos + 24);
    const fileNameLen = buffer.readUInt16LE(pos + 28);
    const extraLen = buffer.readUInt16LE(pos + 30);
    const commentLen = buffer.readUInt16LE(pos + 32);
    const localHeaderOffset = buffer.readUInt32LE(pos + 42);

    const fileName = buffer.toString("utf8", pos + 46, pos + 46 + fileNameLen);
    entries.set(fileName, {
      fileName,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });

    pos += 46 + fileNameLen + extraLen + commentLen;
  }

  return entries;
}

function extractZipEntryText(buffer: Buffer, entry: ZipEntryRecord | undefined): string | null {
  if (!entry) return null;
  const off = entry.localHeaderOffset;
  if (off + 30 > buffer.length || buffer.readUInt32LE(off) !== 0x04034b50) {
    return null;
  }
  const fileNameLen = buffer.readUInt16LE(off + 26);
  const extraLen = buffer.readUInt16LE(off + 28);
  const dataStart = off + 30 + fileNameLen + extraLen;
  const compressedSlice = buffer.subarray(dataStart, dataStart + entry.compressedSize);

  if (entry.compressionMethod === 0) {
    return compressedSlice.toString("utf8");
  }
  if (entry.compressionMethod === 8) {
    return zlib.inflateRawSync(compressedSlice).toString("utf8");
  }
  return null;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function parseAttributes(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([A-Za-z_:][A-Za-z0-9_.:-]*)\s*=\s*"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(attrStr)) !== null) {
    attrs[m[1]] = decodeXmlEntities(m[2]);
  }
  return attrs;
}

function parseSharedStrings(xml: string | null): string[] {
  if (!xml) return [];
  const list: string[] = [];
  const siRe = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRe.exec(xml)) !== null) {
    const inner = m[1];
    const parts: string[] = [];
    const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tRe.exec(inner)) !== null) {
      parts.push(decodeXmlEntities(tm[1]));
    }
    list.push(parts.join(""));
  }
  return list;
}

function parseWorkbookSheets(
  workbookXml: string,
  relsXml: string
): Array<{ name: string; target: string; state: string }> {
  const relMap = new Map<string, string>();
  const relRe = /<Relationship\s+([^>]*?)\/>/g;
  let rm: RegExpExecArray | null;
  while ((rm = relRe.exec(relsXml)) !== null) {
    const attrs = parseAttributes(rm[1]);
    if (attrs.Id && attrs.Target) {
      const cleanTarget = attrs.Target.startsWith("/")
        ? attrs.Target.slice(1)
        : attrs.Target.startsWith("xl/")
        ? attrs.Target
        : `xl/${attrs.Target}`;
      relMap.set(attrs.Id, cleanTarget);
    }
  }

  const sheets: Array<{ name: string; target: string; state: string }> = [];
  const sheetRe = /<sheet\s+([^>]*?)\/>/g;
  let sm: RegExpExecArray | null;
  while ((sm = sheetRe.exec(workbookXml)) !== null) {
    const attrs = parseAttributes(sm[1]);
    const rId = attrs["r:id"] || attrs["id"];
    const target = rId ? relMap.get(rId) : undefined;
    if (attrs.name && target) {
      sheets.push({
        name: attrs.name,
        target,
        state: attrs.state || "visible",
      });
    }
  }
  return sheets;
}

function excelSerialToDatePtBr(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{2}\/\d{2}\/\d{2,4}$/.test(trimmed)) return trimmed;
  const num = Number(trimmed);
  if (Number.isFinite(num) && num >= 40000 && num <= 80000) {
    // Base Excel 1900 serial date (ajuste 25569 dias ate Unix Epoch)
    const utcMs = Math.round((num - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    if (!isNaN(d.getTime())) {
      const day = String(d.getUTCDate()).padStart(2, "0");
      const month = String(d.getUTCMonth() + 1).padStart(2, "0");
      const year = d.getUTCFullYear();
      return `${day}/${month}/${year}`;
    }
  }
  return trimmed;
}

function extractSheetRows(
  sheetXml: string,
  sharedStrings: string[]
): Array<{ rowNumber: number; cells: Record<string, string> }> {
  const rows: Array<{ rowNumber: number; cells: Record<string, string> }> = [];
  const rowRe = /<row\s+([^>]*)>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null;

  while ((rm = rowRe.exec(sheetXml)) !== null) {
    const rowAttrs = parseAttributes(rm[1]);
    const rowNumber = Number(rowAttrs.r) || rows.length + 1;
    const rowInner = rm[2];
    const cells: Record<string, string> = {};

    const cellRe = /<c\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm: RegExpExecArray | null;
    while ((cm = cellRe.exec(rowInner)) !== null) {
      const cAttrs = parseAttributes(cm[1]);
      const cellRef = cAttrs.r || "";
      const colMatch = cellRef.match(/^[A-Z]+/);
      if (!colMatch) continue;
      const col = colMatch[0];
      const cellInner = cm[2] || "";
      const cType = cAttrs.t || "";

      let value = "";
      if (cType === "inlineStr") {
        const parts: string[] = [];
        const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
        let tm: RegExpExecArray | null;
        while ((tm = tRe.exec(cellInner)) !== null) {
          parts.push(decodeXmlEntities(tm[1]));
        }
        value = parts.join("");
      } else {
        const vMatch = cellInner.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/);
        if (vMatch) {
          const rawVal = decodeXmlEntities(vMatch[1]);
          if (cType === "s") {
            const idx = Number(rawVal);
            value = sharedStrings[idx] ?? "";
          } else {
            value = rawVal;
          }
        }
      }

      if (value.trim() !== "") {
        cells[col] = value.trim();
      }
    }

    if (Object.keys(cells).length > 0) {
      rows.push({ rowNumber, cells });
    }
  }

  return rows;
}

/**
 * Processa o buffer binario de uma planilha .xlsx no padrao FGR 095 (PCP Rafitec).
 * Extrai dinamicamente as OPs das abas MAQ 01 (CB-01), MAQ 02 (CB-02) e MAQ 03 (CB-03).
 */
export function parsePcpXlsxBuffer(
  buffer: Buffer,
  fileName = "programacao-pcp.xlsx",
  programDate?: string | null
): PcpParseResult {
  const detectedFileDate = detectProgramDateFromFileName(fileName);
  const resolvedProgramDate = isValidIsoDate(programDate)
    ? programDate
    : getLocalDateKey(new Date());
  const entries = readZipEntries(buffer);
  const workbookXml = extractZipEntryText(buffer, entries.get("xl/workbook.xml"));
  const relsXml = extractZipEntryText(buffer, entries.get("xl/_rels/workbook.xml.rels"));

  if (!workbookXml || !relsXml) {
    throw new Error("Planilha Excel incompleta: xl/workbook.xml nao encontrado.");
  }

  const sharedStrings = parseSharedStrings(
    extractZipEntryText(buffer, entries.get("xl/sharedStrings.xml"))
  );
  const sheets = parseWorkbookSheets(workbookXml, relsXml);

  const allRows: ParsedPcpOpRow[] = [];
  const sheetsProcessed: string[] = [];
  const countsByMachine: Record<string, number> = { m1: 0, m2: 0, m3: 0 };
  const globalWarnings: string[] = [];

  for (const sheet of sheets) {
    if (sheet.state !== "visible") continue;
    const mapped = SHEET_MACHINE_MAP[normalizeSheetKey(sheet.name)];
    if (!mapped) continue;

    const sheetXml = extractZipEntryText(buffer, entries.get(sheet.target));
    if (!sheetXml) continue;

    sheetsProcessed.push(sheet.name);
    const rawRows = extractSheetRows(sheetXml, sharedStrings);

    // Localiza linha do cabecalho (onde coluna C contem "OP")
    let headerRowNum = 9;
    for (const r of rawRows) {
      if ((r.cells.C || "").trim().toUpperCase() === "OP") {
        headerRowNum = r.rowNumber;
        break;
      }
    }

    let seq = 0;
    for (const r of rawRows) {
      if (r.rowNumber <= headerRowNum) continue;

      const opRaw = (r.cells.C || "").trim();
      const compRaw = (r.cells.F || "").trim();
      const qtdRaw = r.cells.J || "";
      const qtdNum = Math.round(Number(String(qtdRaw).replace(",", ".")));

      // Pula linhas vazias, totais ou que nao contem OP valida com quantidade positiva
      if (!opRaw || opRaw.toUpperCase() === "OP") continue;
      if (!/\d/.test(opRaw)) continue;
      if (!Number.isFinite(qtdNum) || qtdNum <= 0) continue;

      seq += 1;
      const tecidoDesc = r.cells.I || null;
      const specs = parseComponenteSpecs(compRaw, tecidoDesc);

      // Toda OP importada da planilha nasce como "aguardando"; apenas o operador inicia ou encerra no tablet
      const statusCol = (r.cells.M || "").toUpperCase();
      let initialStatus: OpStatus = "aguardando";
      if (
        statusCol.includes("CONCLU") ||
        statusCol.includes("FINALIZ")
      ) {
        initialStatus = "concluida";
      }

      countsByMachine[mapped.machineId] = (countsByMachine[mapped.machineId] || 0) + 1;

      const pesoTeoricoUnitarioG = specs.pesoTeoricoUnitarioG;
      const pesoTeoricoTotalKg = computeTheoreticalWeightKg(pesoTeoricoUnitarioG, qtdNum);

      allRows.push({
        machineId: mapped.machineId,
        machineCode: mapped.machineCode,
        sheetName: sheet.name,
        rowNumber: r.rowNumber,
        dataProgramacao: resolvedProgramDate,
        ordemSequencial: seq,
        numeroOp: opRaw,
        dataEnvio: r.cells.A ? excelSerialToDatePtBr(r.cells.A) : null,
        fabrica: r.cells.B || null,
        cliente: r.cells.D || null,
        codigoComponente: r.cells.E || null,
        componenteRaw: compRaw || (tecidoDesc ?? "Componente nao informado"),
        impressao: r.cells.G || null,
        codigoTecido: r.cells.H || null,
        tecidoDescricao: tecidoDesc,
        codigoLiberado: r.cells.K || null,
        observacao: r.cells.L || null,
        comprimentoCm: specs.comprimentoCm,
        larguraCm: specs.larguraCm,
        gramaturaGm2: specs.gramaturaGm2,
        tipoTecido: specs.tipoTecido,
        pesoTeoricoUnitarioG,
        pesoTeoricoTotalKg,
        quantidadeProgramada: qtdNum,
        initialStatus,
        warnings: specs.warnings,
      });
    }
  }

  if (sheetsProcessed.length === 0) {
    globalWarnings.push(
      "Nenhuma aba visivel com nome 'MAQ 01', 'MAQ 02' ou 'MAQ 03' foi encontrada na planilha."
    );
  }

  return {
    fileName,
    parsedAt: new Date().toISOString(),
    programDate: resolvedProgramDate,
    detectedFileDate,
    sheetsProcessed,
    rows: allRows,
    countsByMachine,
    warnings: globalWarnings,
  };
}
