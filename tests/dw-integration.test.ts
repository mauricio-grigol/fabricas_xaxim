import assert from "node:assert";
import { getDwConfig, generateDeterministicTearFallback } from "@/lib/dw/dw-service";

console.log("Iniciando testes da integração do Data Warehouse (DW)...");

// 1. Testes de configuração e variáveis de ambiente
{
  const config = getDwConfig();
  assert.strictEqual(config.host, "10.127.152.32", "Host padrão deve ser 10.127.152.32");
  assert.strictEqual(config.port, 5432, "Porta padrão deve ser 5432");
  assert.strictEqual(config.database, "dw", "Banco padrão deve ser dw");
  assert.strictEqual(config.schema, "scr_rafitec", "Schema deve ser scr_rafitec");
  assert.strictEqual(config.view, "vw_residuobag_teares_bobinas", "View deve ser vw_residuobag_teares_bobinas");
  console.log("OK: getDwConfig carregou parâmetros corporativos corretamente.");
}

// 2. Testes do algoritmo determinístico de fallback de teares
{
  const tear1 = generateDeterministicTearFallback("100015338716");
  const tear2 = generateDeterministicTearFallback("100015338716");
  assert.strictEqual(tear1, tear2, "O fallback determinístico deve retornar o mesmo tear para a mesma bobina");
  assert.match(tear1, /^Tear \d{2}$/, "O formato do tear deve ser Tear XX");

  const tear3 = generateDeterministicTearFallback("100015327153");
  assert.match(tear3, /^Tear \d{2}$/);
  console.log(`OK: Fallback de teares gerado: ${tear1}, ${tear3}`);
}

console.log("TODOS OS TESTES DE DW FORAM APROVADOS COM SUCESSO!");
