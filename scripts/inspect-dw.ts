import fs from "node:fs";
import path from "node:path";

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

import { Client } from "pg";
import { getDwConfig } from "../lib/dw/dw-service";

async function inspect() {
  const config = getDwConfig();
  const client = new Client({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    connectionTimeoutMillis: 5000,
  });

  await client.connect();

  console.time("query_recent_date");
  const recentDateRes = await client.query(`
    SELECT numero_bobina, codigo_tear, nome_tear, data_tecelagem, artigo_tecido 
    FROM "scr_rafitec"."vw_residuobag_teares_bobinas" 
    WHERE data_tecelagem >= CURRENT_DATE - INTERVAL '60 days'
    ORDER BY data_tecelagem DESC NULLS LAST;
  `);
  console.timeEnd("query_recent_date");
  console.log(`Linhas retornadas (ultimos 60 dias): ${recentDateRes.rowCount}`);
  if (recentDateRes.rows.length > 0) {
    console.log("Primeira linha:", recentDateRes.rows[0]);
    console.log("Ultima linha:", recentDateRes.rows[recentDateRes.rows.length - 1]);
  }

  console.time("query_specific_in");
  const specificInRes = await client.query(`
    SELECT numero_bobina, codigo_tear, nome_tear, data_tecelagem 
    FROM "scr_rafitec"."vw_residuobag_teares_bobinas" 
    WHERE numero_bobina IN ('100015338716', '100015327153');
  `);
  console.timeEnd("query_specific_in");
  console.log("Busca IN exata:", specificInRes.rows);

  await client.end();
}

inspect().catch(console.error);
