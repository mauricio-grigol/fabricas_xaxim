import { isToday, isCurrentMonth, getLocalDateKey, isSameDay } from "../lib/utils";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`FALHA: ${message}`);
    process.exit(1);
  }
}

console.log("Iniciando testes de cálculo de datas (Hoje = 00:00 até 23:59)...");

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

// 6. Teste com strings ISO
const todayIso = new Date(2026, 9, 23, 11, 0, 0).toISOString();
assert(isToday(todayIso, refDate) === true, "ISO de hoje deve ser Hoje");

const yesterdayIso = new Date(2026, 9, 22, 22, 0, 0).toISOString();
assert(isToday(yesterdayIso, refDate) === false, "ISO de ontem às 22h NÃO deve ser Hoje");

// 7. Mês corrente
const sameMonthDiffDay = new Date(2026, 9, 5, 10, 0, 0);
assert(isCurrentMonth(sameMonthDiffDay, refDate) === true, "Outro dia de Outubro é do mês corrente");

const prevMonth = new Date(2026, 8, 30, 23, 59, 0);
assert(isCurrentMonth(prevMonth, refDate) === false, "Setembro NÃO é o mês corrente");

// 8. Chave local de data
const localKey = getLocalDateKey(refDate);
assert(localKey === "2026-10-23", `getLocalDateKey deve retornar 2026-10-23, recebeu ${localKey}`);

// 9. isSameDay
assert(isSameDay(startOfDay, endOfDay) === true, "00:00 e 23:59 do mesmo dia devem ser isSameDay");
assert(isSameDay(yesterdayNight, startOfDay) === false, "Ontem e hoje NÃO são o mesmo dia");

console.log("TODOS OS TESTES DE DATAS FORAM APROVADOS COM SUCESSO!");
