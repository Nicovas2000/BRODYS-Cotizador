import "server-only";

const WEBHOOK_HOST = "script.google.com";
const WEBHOOK_TIMEOUT_MS = 50_000;

export function isSheetsWebhookValid(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" && url.hostname === WEBHOOK_HOST;
  } catch {
    return false;
  }
}

/** Evita que un texto escrito por el visitante se interprete como fórmula en la hoja. */
export function toSheetText(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

/** Envía una fila por producto, en orden, para conservar el formato que ya recibe Apps Script. */
export async function sendToSheets(webhook: string, rows: Record<string, string | number>[]): Promise<void> {
  if (!isSheetsWebhookValid(webhook)) {
    throw new Error(`El webhook debe ser una URL https de ${WEBHOOK_HOST}.`);
  }

  // El plazo es para la cotización completa, no para cada fila.
  const signal = AbortSignal.timeout(WEBHOOK_TIMEOUT_MS);
  for (const [index, row] of rows.entries()) {
    try {
      await sendRow(webhook.trim(), row, signal);
    } catch (error) {
      throw new Error(`Se registraron ${index} de ${rows.length} productos en Google Sheets.`, { cause: error });
    }
  }
}

async function sendRow(webhook: string, row: Record<string, string | number>, signal: AbortSignal): Promise<void> {
  const response = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(row),
    cache: "no-store",
    signal,
  });

  if (!response.ok) throw new Error(`Apps Script respondió con estado ${response.status}.`);
  // Un script sin acceso público redirige al inicio de sesión de Google con estado 200.
  if (response.url && new URL(response.url).hostname === "accounts.google.com") {
    throw new Error("Apps Script pide iniciar sesión: publícalo con acceso para cualquier persona.");
  }
  // Apps Script también responde 200 con una página HTML cuando el script falla o no devuelve nada.
  if (response.headers.get("content-type")?.includes("text/html")) {
    console.warn("Apps Script respondió HTML; revisa en Google que la fila se haya registrado.");
  }
}
