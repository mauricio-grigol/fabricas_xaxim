import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveBuildId(): string {
  if (process.env.NODE_ENV !== "production") {
    return "dev-local";
  }

  const fromEnv =
    process.env.VERCEL_DEPLOYMENT_ID ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA;
  if (fromEnv && fromEnv.trim()) {
    return fromEnv.trim();
  }

  try {
    const buildIdPath = path.join(process.cwd(), ".next", "BUILD_ID");
    if (fs.existsSync(buildIdPath)) {
      return fs.readFileSync(buildIdPath, "utf8").trim() || "prod-unknown";
    }
  } catch {
    // Fallback seguro caso filesystem nao esteja acessivel
  }

  return "prod-poka-yoke-v2";
}

export async function GET() {
  return NextResponse.json(
    {
      buildId: resolveBuildId(),
      env: process.env.NODE_ENV,
      pokaYokeVersion: "1000-12d-db-guard",
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
      },
    }
  );
}
