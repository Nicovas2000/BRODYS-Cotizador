export type ShirtReference = {
  id: string;
  name: string;
  cost: number;
  active: boolean;
};

export type QuoteSettings = {
  dtfMeterCost: number;
  dtfWastePercent: number;
  dtfProfitPercent: number;
  shirtProfitPercent: number;
  businessName: string;
  slogan: string;
  whatsapp: string;
  email: string;
  city: string;
  mapsUrl: string;
  sheetsWebhook: string;
};

export type QuoteInput = {
  width: number;
  height: number;
  quantity: number;
  shirt: ShirtReference;
};

export type QuoteTotals = {
  dtfCost: number;
  dtfPrice: number;
  shirtPrice: number;
  subtotal: number;
  roundingAdjustment: number;
  unitPrice: number;
  total: number;
};

export const DEFAULT_SETTINGS: QuoteSettings = {
  dtfMeterCost: 25000,
  dtfWastePercent: 10,
  dtfProfitPercent: 50,
  shirtProfitPercent: 50,
  businessName: "BRODYS Personalizados",
  slogan: "Diseños únicos, hechos para ti.",
  whatsapp: "573123311990",
  email: "",
  city: "Madrid, Cundinamarca",
  mapsUrl: "https://maps.app.goo.gl/6Hvw7QWoRukXZzuz9",
  sheetsWebhook: "",
};

export const DEFAULT_SHIRTS: ShirtReference[] = [
  { id: "polo", name: "Polo", cost: 20000, active: true },
  { id: "oversize", name: "Oversize", cost: 20000, active: true },
  { id: "regular", name: "Regular", cost: 30000, active: true },
  { id: "crop-top", name: "Crop Top", cost: 40000, active: true },
];

export function calculateQuote(input: QuoteInput, settings: QuoteSettings): QuoteTotals {
  const costPerSquareCentimeter = settings.dtfMeterCost / 5800;
  const designArea = input.width * input.height;
  const dtfCost =
    designArea *
    costPerSquareCentimeter *
    (1 + settings.dtfWastePercent / 100);
  const dtfPrice = dtfCost * (1 + settings.dtfProfitPercent / 100);
  const shirtPrice = input.shirt.cost * (1 + settings.shirtProfitPercent / 100);
  const subtotal = shirtPrice + dtfPrice;
  const displayedSubtotal = Math.round(subtotal);
  const unitPrice = Math.ceil(displayedSubtotal / 100) * 100;

  return {
    dtfCost,
    dtfPrice,
    shirtPrice,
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
