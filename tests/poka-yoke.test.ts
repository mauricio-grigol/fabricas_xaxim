import assert from "node:assert";
import { validateAndFilterBobinaRaw, validateBobinaCode } from "@/lib/utils";
import { wasteRecordSchema } from "@/lib/validation/waste";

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

console.log("TODOS OS TESTES DO POKA-YOKE FORAM APROVADOS COM SUCESSO!");
