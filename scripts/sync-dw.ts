import fs from "node:fs";
import path from "node:path";

// Carrega automaticamente .env.local e .env se existirem no diretorio
for (const envFile of [".env.local", ".env"]) {
  const fullPath = path.resolve(process.cwd(), envFile);
  if (fs.existsSync(fullPath)) {
    try {
      if (typeof process.loadEnvFile === "function") {
        process.loadEnvFile(fullPath);
      } else {
        const content = fs.readFileSync(fullPath, "utf-8");
        for (const line of content.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("#")) continue;
          const [key, ...rest] = trimmed.split("=");
          if (key && rest.length > 0) {
            const val = rest.join("=").replace(/^['"]|['"]$/g, "").trim();
            if (!process.env[key.trim()]) {
              process.env[key.trim()] = val;
            }
          }
        }
      }
    } catch {
      // Ignora erro
    }
  }
}

// Fallback padrao do projeto Supabase F1 caso nao esteja no ambiente local
if (!process.env.SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL) {
  process.env.SUPABASE_URL = "https://cvqotovqlnqrctttpdjx.supabase.co";
}
if (!process.env.SUPABASE_ANON_KEY && !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
  process.env.SUPABASE_ANON_KEY = "sb_publishable_QbtZ2m4OJkXXs3ENFEHKug_IWBkmexK";
}

import { syncDwToSupabase, getDwConfig } from "../lib/dw/dw-service";
import { getSupabaseClient } from "../lib/supabase/client";

async function run() {
  const config = getDwConfig();
  const startTime = new Date();
  console.log(`[${startTime.toLocaleString("pt-BR")}] === Sincronizador Data Warehouse -> Supabase ===`);
  console.log(`Servidor DW : ${config.host}:${config.port}`);
  console.log(`Banco / SGBD: ${config.database} (PostgreSQL)`);
  console.log(`Schema / View: ${config.schema}.${config.view}`);
  console.log(`Usuario DW  : ${config.user ? config.user : "[NAO DEFINIDO]"}`);
  console.log("Conectando ao DW e atualizando espelho no Supabase...");

  if (!config.user || !config.password) {
    console.error("\nERRO: Credenciais de acesso ao DW nao informadas.");
    console.error("Para executar, informe o usuario e senha:");
    console.error('  No PowerShell: $env:usuario="seu_usuario"; $env:senha="sua_senha"; npm run sync:dw');
    console.error("  Ou adicione 'usuario=seu_usuario' e 'senha=sua_senha' no arquivo .env.local\n");
    process.exit(1);
  }

  // Coleta bobinas ja cadastradas nos registros de residuos do sistema
  let knownBobinas: string[] = [];
  try {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.from("waste_records").select("bobina_numero");
      if (!error && data) {
        knownBobinas = data.map((d: { bobina_numero: string }) => d.bobina_numero).filter(Boolean);
        console.log(`Bobinas registradas no sistema local para priorizar: ${knownBobinas.length}`);
      }
    }
  } catch (err) {
    console.warn("Aviso ao ler waste_records do Supabase:", err);
  }

  const result = await syncDwToSupabase({
    specificBobinas: knownBobinas,
    limit: 10000,
  });

  const endTime = new Date();
  const elapsedSec = ((endTime.getTime() - startTime.getTime()) / 1000).toFixed(1);
  console.log(`[${endTime.toLocaleString("pt-BR")}] Tempo total de execucao: ${elapsedSec}s`);
  console.log("Resultado da Sincronizacao:", result);

  if (!result.success) {
    process.exitCode = 1;
  }
}

run();
