import { syncDwToSupabase, getDwConfig } from "../lib/dw/dw-service";

async function run() {
  const config = getDwConfig();
  console.log("=== Sincronizador Data Warehouse -> Supabase ===");
  console.log(`Servidor DW : ${config.host}:${config.port}`);
  console.log(`Banco / SGBD: ${config.database} (PostgreSQL)`);
  console.log(`Schema / View: ${config.schema}.${config.view}`);
  console.log(`Usuario DW  : ${config.user ? config.user : "[NAO DEFINIDO]"}`);
  console.log("Conectando ao DW e atualizando espelho no Supabase...");

  const result = await syncDwToSupabase();
  console.log("Resultado:", result);

  if (!result.success) {
    process.exitCode = 1;
  }
}

run();
