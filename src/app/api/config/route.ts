import { NextResponse } from "next/server";
import { readSharedConfiguration } from "@/lib/shared-config";

export async function GET() {
  try {
    const configuration = await readSharedConfiguration();
    return NextResponse.json(configuration, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No fue posible leer la configuración.";
    console.error("GET /api/config failed:", error);
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
