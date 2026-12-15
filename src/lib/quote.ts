export const MAX_DESIGN_WIDTH_CM = 58;

export type ShirtReference = {
  id: string;
  name: string;
  cost: number;
  active: boolean;
};

/** Datos del negocio que puede ver cualquier visitante. */
export type BusinessInfo = {
  businessName: string;
  slogan: string;
  whatsapp: string;
  email: string;
  city: string;
  mapsUrl: string;
};

/** Configuración completa: incluye costos y márgenes, solo para el administrador. */
export type QuoteSettings = BusinessInfo & {
  dtfMeterCost: number;
  dtfWastePercent: number;
  dtfProfitPercent: number;
  shirtProfitPercent: number;
  sheetsWebhook: string;
};

export type PublicShirt = {
  id: string;
  name: string;
  price: number;
};

/** Lo único que recibe el navegador del cliente: precios de venta, nunca costos. */
export type PublicConfiguration = {
  business: BusinessInfo;
  shirts: PublicShirt[];
  dtfPricePerCm2: number;
  initialized: boolean;
};

export type QuoteInput = {
  width: number;
  height: number;
  quantity: number;
  shirtPrice: number;
  dtfPricePerCm2: number;
};

export type QuoteTotals = {
  subtotal: number;
  roundingAdjustment: number;
  unitPrice: number;
  total: number;
};

export const DEFAULT_BUSINESS: BusinessInfo = {
  businessName: "BRODYS Personalizados",
  slogan: "Diseños únicos, hechos para ti.",
  whatsapp: "573123311990",
  email: "",
  city: "Madrid, Cundinamarca",
  mapsUrl: "https://maps.app.goo.gl/6Hvw7QWoRukXZzuz9",
};

export function areDimensionsValid(width: number, height: number): boolean {
  return (
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    width <= MAX_DESIGN_WIDTH_CM &&
    height > 0
  );
}

export function isQuantityValid(quantity: number): boolean {
  return Number.isSafeInteger(quantity) && quantity >= 1;
}

export function calculateQuote(input: QuoteInput): QuoteTotals {
  const dtfPrice = input.width * input.height * input.dtfPricePerCm2;
  const subtotal = input.shirtPrice + dtfPrice;
  const displayedSubtotal = Math.round(subtotal);
  const unitPrice = Math.ceil(displayedSubtotal / 100) * 100;

  return {
    subtotal,
    roundingAdjustment: unitPrice - displayedSubtotal,
    unitPrice,
    total: unitPrice * input.quantity,
  };
}

export function formatCop(value: number): string {
  const amount = new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
  return `$ ${amount} COP`;
}
