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

import { getDwBobinasTeares } from "../lib/dw/dw-service";
import { getSupabaseClient } from "../lib/supabase/client";

async function inspect() {
  const sb = getSupabaseClient();
  if (sb) {
    // Remove registros antigos de 2012 inseridos no primeiro teste sem ORDER BY
    const { error: delErr, count } = await sb
      .from("dw_teares_bobinas")
      .delete({ count: "exact" })
      .lt("data_tecelagem", "2025-01-01T00:00:00Z");
    console.log("Registros antigos (<2025) removidos:", count, delErr?.message || "OK");
  }

  const res = await getDwBobinasTeares([
    "100015321930",
    "100015358496",
    "100015360342",
    "100015345835",
  ]);
  console.log("Source:", res.source);
  console.log("Total records returned:", res.records.length);
  for (const b of ["100015321930", "100015358496", "100015360342", "100015345835"]) {
    console.log(`Bobina ${b} ->`, res.map.get(b));
  }
}

inspect().catch(console.error);
