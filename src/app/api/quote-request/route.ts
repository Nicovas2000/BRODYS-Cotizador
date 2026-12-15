import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { toPublicConfiguration } from "@/lib/pricing";
import { areDimensionsValid, calculateQuote, isQuantityValid, MAX_QUOTE_ITEMS } from "@/lib/quote";
import { QUOTE_REQUEST_LIMIT, registerAttempt } from "@/lib/rate-limit";
import { readSharedConfiguration } from "@/lib/shared-config";
import { sendToSheets, toSheetText } from "@/lib/sheets";

// Cada producto se registra como una fila y Apps Script puede tardar varios segundos por fila.
export const maxDuration = 60;

type QuoteRequestItem = {
  shirtId: string;
  width: number;
  height: number;
  quantity: number;
};

type QuoteRequest = {
  customerName: string;
  customerPhone: string;
  items: QuoteRequestItem[];
};

function isText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}

function isQuoteRequestItem(value: unknown): value is QuoteRequestItem {
  if (typeof value !== "object" || value === null) return false;
  const { shirtId, width, height, quantity } = value as Record<string, unknown>;
  return (
    isText(shirtId, 100) &&
    typeof width === "number" &&
    typeof height === "number" &&
    areDimensionsValid(width, height) &&
    typeof quantity === "number" &&
    isQuantityValid(quantity)
  );
}

function isQuoteRequest(value: unknown): value is QuoteRequest {
  if (typeof value !== "object" || value === null) return false;
  const { customerName, customerPhone, items } = value as Record<string, unknown>;
  return (
    isText(customerName, 200) &&
    isText(customerPhone, 50) &&
    Array.isArray(items) &&
    items.length > 0 &&
    items.length <= MAX_QUOTE_ITEMS &&
    items.every(isQuoteRequestItem)
  );
}

/** Registra la solicitud en Google Sheets con el precio recalculado en el servidor. */
export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "La solicitud no tiene un formato válido." }, { status: 400 });
  }
  if (!isQuoteRequest(payload)) {
    return NextResponse.json({ error: "Revisa los datos de la cotización." }, { status: 400 });
  }

  const retryAfter = await registerAttempt(request, QUOTE_REQUEST_LIMIT);
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes. Inténtalo más tarde." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  try {
    const { settings, shirts, initialized } = await readSharedConfiguration();
    if (!settings.sheetsWebhook.trim()) return NextResponse.json({ recorded: false });

    const configuration = toPublicConfiguration(settings, shirts, initialized);
    const lines = payload.items.flatMap((item) => {
      const product = configuration.shirts.find((entry) => entry.id === item.shirtId);
      if (!product) return [];
      const totals = calculateQuote({
        width: item.width,
        height: item.height,
        quantity: item.quantity,
        shirtPrice: product.price,
        dtfPricePerCm2: configuration.dtfPricePerCm2,
      });
      return [{ item, product, totals }];
    });
    if (!initialized || lines.length !== payload.items.length) {
      return NextResponse.json({ error: "Una de las referencias ya no está disponible." }, { status: 409 });
    }

    const quoteId = randomUUID().slice(0, 8);
    const quoteTotal = lines.reduce((sum, line) => sum + line.totals.total, 0);
    const date = new Date().toISOString();
    await sendToSheets(
      settings.sheetsWebhook,
      lines.map(({ item, product, totals }, index) => ({
        fecha: date,
        cliente: toSheetText(payload.customerName.trim()),
        telefono: toSheetText(payload.customerPhone.trim()),
        referencia: product.name,
        ancho_cm: item.width,
        alto_cm: item.height,
        cantidad: item.quantity,
        precio_unitario: totals.unitPrice,
        total: totals.total,
        cotizacion: quoteId,
        producto: `${index + 1} de ${lines.length}`,
        total_cotizacion: quoteTotal,
      })),
    );
    return NextResponse.json({ recorded: true });
  } catch (error) {
    console.error("POST /api/quote-request failed:", error);
    return NextResponse.json({ error: "No fue posible registrar la solicitud." }, { status: 502 });
  }
}
