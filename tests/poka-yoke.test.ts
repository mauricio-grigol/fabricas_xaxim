import assert from "node:assert";
import { normalizeManualBobinaInput, validateAndFilterBobinaRaw, validateBobinaCode } from "@/lib/utils";
import { wasteRecordSchema } from "@/lib/validation/waste";
import { createWasteRecord, createBatchWasteRecords } from "@/lib/supabase/waste-service";

console.log("Iniciando testes automatizados do Poka-Yoke de Bobina...");

// 1. Testes de Leitura Bruta da Etiqueta (validateAndFilterBobinaRaw)
{
  // Caso Válido: Exatos 13 dígitos numéricos iniciando por 1000
  const validScan = validateAndFilterBobinaRaw("1000123456789");
  assert.strictEqual(validScan.isValid, true, "Deveria ser válido para 13 dígitos iniciando com 1000");
  assert.strictEqual(validScan.cleanFilteredCode, "100012345678", "Deveria descartar o 13º dígito verificador e restar 12 dígitos");

  // Outro Caso Válido com espaçamento externo acidental
  const validScanWithSpaces = validateAndFilterBobinaRaw("  1000876543210  ");
  assert.strictEqual(validScanWithSpaces.isValid, true);
  assert.strictEqual(validScanWithSpaces.cleanFilteredCode, "100087654321");

  // Rejeição: Não começa com 1000
  const notStartingWith1000 = validateAndFilterBobinaRaw("2000123456789");
  assert.strictEqual(notStartingWith1000.isValid, false);
  assert.strictEqual(notStartingWith1000.errorCode, "NOT_START_WITH_1000");

  const legacyCode = validateAndFilterBobinaRaw("5463109");
  assert.strictEqual(legacyCode.isValid, false);
  assert.strictEqual(legacyCode.errorCode, "NOT_START_WITH_1000");

  // Rejeição: Menos de 13 dígitos
  const tooShort = validateAndFilterBobinaRaw("100012345678"); // 12 dígitos brutos
  assert.strictEqual(tooShort.isValid, false);
  assert.strictEqual(tooShort.errorCode, "TOO_SHORT");

  const partialScan = validateAndFilterBobinaRaw("1000123"); // 7 dígitos
  assert.strictEqual(partialScan.isValid, false);
  assert.strictEqual(partialScan.errorCode, "TOO_SHORT");

  // Rejeição: Mais de 13 dígitos
  const tooLong = validateAndFilterBobinaRaw("10001234567890"); // 14 dígitos
  assert.strictEqual(tooLong.isValid, false);
  assert.strictEqual(tooLong.errorCode, "TOO_LONG");

  // Rejeição: Não numérico
  const nonNumeric = validateAndFilterBobinaRaw("100012345678X");
  assert.strictEqual(nonNumeric.isValid, false);
  assert.strictEqual(nonNumeric.errorCode, "NON_NUMERIC");

  // Rejeição: Vazio
  const empty = validateAndFilterBobinaRaw("   ");
  assert.strictEqual(empty.isValid, false);
  assert.strictEqual(empty.errorCode, "EMPTY");

  console.log("OK: validateAndFilterBobinaRaw passou em todos os cenários.");
}

// 2. Testes de Validação Direta do Código Pós-Filtro / Manual (validateBobinaCode)
{
  // Caso Válido: Exatos 12 dígitos iniciando com 1000
  const validDirect = validateBobinaCode("100012345678");
  assert.strictEqual(validDirect.isValid, true);
  assert.strictEqual(validDirect.cleanFilteredCode, "100012345678");

  // Rejeição: Não começa com 1000
  const not1000 = validateBobinaCode("200012345678");
  assert.strictEqual(not1000.isValid, false);
  assert.strictEqual(not1000.errorCode, "NOT_START_WITH_1000");

  // Rejeição: Menos de 12 dígitos
  const tooShort = validateBobinaCode("10001234567"); // 11 dígitos
  assert.strictEqual(tooShort.isValid, false);
  assert.strictEqual(tooShort.errorCode, "TOO_SHORT");

  // Rejeição: Mais de 12 dígitos
  const tooLong = validateBobinaCode("1000123456789"); // 13 dígitos
  assert.strictEqual(tooLong.isValid, false);
  assert.strictEqual(tooLong.errorCode, "TOO_LONG");

  // Rejeição: Letras
  const withLetters = validateBobinaCode("10001234567A");
  assert.strictEqual(withLetters.isValid, false);
  assert.strictEqual(withLetters.errorCode, "NON_NUMERIC");

  console.log("OK: validateBobinaCode passou em todos os cenários.");
}

// 3. Testes do Zod Schema (wasteRecordSchema)
{
  const validRecord = wasteRecordSchema.safeParse({
    machineId: "m1",
    wasteType: "falha_tecelagem",
    quantity: 5,
    bobinaNumero: "100012345678",
  });
  assert.strictEqual(validRecord.success, true, "Zod deve aceitar bobina de 12 dígitos iniciando com 1000");

  const invalidBobinaPrefix = wasteRecordSchema.safeParse({
    machineId: "m1",
    wasteType: "falha_tecelagem",
    quantity: 5,
    bobinaNumero: "999912345678",
  });
  assert.strictEqual(invalidBobinaPrefix.success, false, "Zod deve rejeitar bobina que não inicia com 1000");

  const invalidBobinaLength = wasteRecordSchema.safeParse({
    machineId: "m1",
    wasteType: "falha_tecelagem",
    quantity: 5,
    bobinaNumero: "10001234567", // 11 dígitos
  });
  assert.strictEqual(invalidBobinaLength.success, false, "Zod deve rejeitar bobina com tamanho diferente de 12");

  console.log("OK: wasteRecordSchema Zod passou em todos os testes.");
}

// 4. Testes de Filtro Poka-Yoke na Digitação Manual (normalizeManualBobinaInput)
{
  // Entrada manual de 13 dígitos brutos da etiqueta: deve auto-descartar o 13º número
  const manual13 = normalizeManualBobinaInput("1000153387163");
  assert.strictEqual(manual13.wasAutoTrimmed, true, "Deve sinalizar que descartou o 13º dígito");
  assert.strictEqual(manual13.normalized, "100015338716", "Deve salvar estritamente os 12 dígitos padrão");
  assert.strictEqual(manual13.isValid12, true);

  const manual13Second = normalizeManualBobinaInput("1000153271530");
  assert.strictEqual(manual13Second.wasAutoTrimmed, true);
  assert.strictEqual(manual13Second.normalized, "100015327153");

  // Entrada manual direta de 12 dígitos válidos: preserva sem alteração
  const manual12 = normalizeManualBobinaInput("100015327153");
  assert.strictEqual(manual12.wasAutoTrimmed, false, "Não deve alterar código de 12 dígitos");
  assert.strictEqual(manual12.normalized, "100015327153");
  assert.strictEqual(manual12.isValid12, true);

  // Entrada incompleta (em digitação): não corta prematuramente
  const typing = normalizeManualBobinaInput("1000153");
  assert.strictEqual(typing.wasAutoTrimmed, false);
  assert.strictEqual(typing.normalized, "1000153");
  assert.strictEqual(typing.isValid12, false);

  // Entrada com espaços nas bordas
  const withSpaces = normalizeManualBobinaInput("  1000153387163  ");
  assert.strictEqual(withSpaces.wasAutoTrimmed, true);
  assert.strictEqual(withSpaces.normalized, "100015338716");

  console.log("OK: normalizeManualBobinaInput passou em todos os testes de digitação manual.");
}

// 5. Barreira de Serviço (bloqueio antes de qualquer escrita local ou Supabase)
(async () => {
  await assert.rejects(
    () =>
      createWasteRecord({
        machineId: "m1",
        wasteType: "falha_tecelagem",
        quantity: 2,
        bobinaNumero: "024150157896",
      }),
    /começar obrigatoriamente por 1000/i,
    "createWasteRecord deve rejeitar código real anômalo 024150157896 antes do banco"
  );

  await assert.rejects(
    () =>
      createBatchWasteRecords([
        {
          machineId: "m1",
          wasteType: "falha_corte",
          quantity: 1,
          bobinaNumero: "024150157896",
        },
      ]),
    /começar obrigatoriamente por 1000/i,
    "createBatchWasteRecords deve rejeitar código real anômalo 024150157896 antes do banco"
  );

  console.log("OK: barreira de serviço bloqueou 024150157896 em createWasteRecord e createBatchWasteRecords.");
  console.log("TODOS OS TESTES DO POKA-YOKE FORAM APROVADOS COM SUCESSO!");
})();
