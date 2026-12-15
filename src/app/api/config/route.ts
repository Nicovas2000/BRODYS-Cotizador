import { NextResponse } from "next/server";
import { toPublicConfiguration } from "@/lib/pricing";
import { readSharedConfiguration } from "@/lib/shared-config";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  try {
    const { settings, shirts, initialized } = await readSharedConfiguration();
    return NextResponse.json(toPublicConfiguration(settings, shirts, initialized), { headers: NO_STORE });
  } catch (error) {
    console.error("GET /api/config failed:", error);
    return NextResponse.json(
      { error: "No fue posible cargar los precios." },
      { status: 503, headers: NO_STORE },
    );
  }
}
