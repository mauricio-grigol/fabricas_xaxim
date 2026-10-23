import { isToday, isCurrentMonth, getLocalDateKey, isSameDay, getShiftInfo } from "../lib/utils";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`FALHA: ${message}`);
    process.exit(1);
  }
}

console.log("Iniciando testes de cálculo de datas e turnos operacionais...");

// Data de referência: 23 de Outubro de 2026, 08:30:00 local
const refDate = new Date(2026, 9, 23, 8, 30, 0, 0);

// 1. Início do dia: 00:00:00
const startOfDay = new Date(2026, 9, 23, 0, 0, 0, 0);
assert(isToday(startOfDay, refDate) === true, "00:00:00 de hoje deve ser considerado Hoje");

// 2. Meio do dia: 14:15:30
const midDay = new Date(2026, 9, 23, 14, 15, 30, 0);
assert(isToday(midDay, refDate) === true, "14:15:30 de hoje deve ser considerado Hoje");

// 3. Fim do dia: 23:59:59.999
const endOfDay = new Date(2026, 9, 23, 23, 59, 59, 999);
assert(isToday(endOfDay, refDate) === true, "23:59:59.999 de hoje deve ser considerado Hoje");

// 4. Ontem às 23:59:59
const yesterdayNight = new Date(2026, 9, 22, 23, 59, 59, 0);
assert(isToday(yesterdayNight, refDate) === false, "23:59:59 de ontem NÃO deve ser Hoje");

// 5. Amanhã às 00:00:01
const tomorrowMorning = new Date(2026, 9, 24, 0, 0, 1, 0);
assert(isToday(tomorrowMorning, refDate) === false, "00:00:01 de amanhã NÃO deve ser Hoje");

// 6. Testes dos Turnos Operacionais (Turno 1: 05:00 - 14:48 | Turno 2: 14:49 - 00:16)
// T1 Início
const t1Start = new Date(2026, 9, 23, 5, 0, 0);
assert(getShiftInfo(t1Start).id === "T1", "05:00 deve ser Turno 1");

// T1 Meio
const t1Mid = new Date(2026, 9, 23, 10, 30, 0);
assert(getShiftInfo(t1Mid).id === "T1", "10:30 deve ser Turno 1");

// T1 Fim exato
const t1End = new Date(2026, 9, 23, 14, 48, 59);
assert(getShiftInfo(t1End).id === "T1", "14:48:59 deve ser Turno 1");

// T2 Início exato
const t2Start = new Date(2026, 9, 23, 14, 49, 0);
assert(getShiftInfo(t2Start).id === "T2", "14:49:00 deve ser Turno 2");

// T2 Noite
const t2Night = new Date(2026, 9, 23, 22, 15, 0);
assert(getShiftInfo(t2Night).id === "T2", "22:15 deve ser Turno 2");

// T2 Meia-noite
const t2Midnight = new Date(2026, 9, 24, 0, 0, 0);
assert(getShiftInfo(t2Midnight).id === "T2", "00:00 deve ser Turno 2");

// T2 Fim exato
const t2End = new Date(2026, 9, 24, 0, 16, 59);
assert(getShiftInfo(t2End).id === "T2", "00:16:59 deve ser Turno 2");

// Fora de turno (00:17 - 04:59)
const out1 = new Date(2026, 9, 24, 0, 17, 0);
assert(getShiftInfo(out1).id === "EXT", "00:17:00 deve ser Fora de Turno");

const out2 = new Date(2026, 9, 24, 4, 59, 59);
assert(getShiftInfo(out2).id === "EXT", "04:59:59 deve ser Fora de Turno");

console.log("TODOS OS TESTES DE DATAS E TURNOS FORAM APROVADOS COM SUCESSO!");
