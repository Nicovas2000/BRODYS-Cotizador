"use client";

import {
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleHelp,
  FileDown,
  LockKeyhole,
  LogOut,
  MessageCircle,
  Plus,
  RotateCcw,
  Shirt,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import brodysMascots from "@/assets/logo.png";
import brodysMark from "@/assets/favicon.png";
import brodysPattern from "@/assets/patron.png";
import brodysWordmark from "@/assets/logo2.png";
import {
  areDimensionsValid,
  calculateQuote,
  DEFAULT_BUSINESS,
  formatCop,
  isQuantityValid,
  MAX_DESIGN_WIDTH_CM,
  MAX_QUOTE_ITEMS,
  type PublicConfiguration,
  type QuoteSettings,
  type ShirtReference,
} from "@/lib/quote";

type View = "quote" | "admin";
type Notice = { tone: "success" | "error"; message: string } | null;
const STORAGE_KEY = "norte-estudio-dtf-v1";

type QuoteItem = {
  key: number;
  shirtId: string;
  width: number;
  height: number;
  quantity: number;
};

type AdminConfiguration = {
  settings: QuoteSettings;
  shirts: ShirtReference[];
};

function readLegacyConfiguration(defaults: AdminConfiguration): AdminConfiguration | null {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (!saved) return null;

  const parsed = JSON.parse(saved) as {
    settings?: Partial<QuoteSettings>;
    shirts?: ShirtReference[];
  };
  if (!parsed.settings && !Array.isArray(parsed.shirts)) return null;

  const oldSettings = parsed.settings ?? {};
  return {
    settings: {
      ...defaults.settings,
      ...oldSettings,
      businessName:
        oldSettings.businessName === "Norte Estudio"
          ? defaults.settings.businessName
          : oldSettings.businessName ?? defaults.settings.businessName,
      slogan:
        oldSettings.slogan === "Prendas que hablan por ti."
          ? defaults.settings.slogan
          : oldSettings.slogan ?? defaults.settings.slogan,
      email:
        oldSettings.email === "hola@norteestudio.co"
          ? defaults.settings.email
          : oldSettings.email ?? defaults.settings.email,
      whatsapp:
        oldSettings.whatsapp === "573000000000"
          ? defaults.settings.whatsapp
          : oldSettings.whatsapp ?? defaults.settings.whatsapp,
      city:
        oldSettings.city === "Bogotá, Colombia"
          ? defaults.settings.city
          : oldSettings.city ?? defaults.settings.city,
      mapsUrl: oldSettings.mapsUrl ?? defaults.settings.mapsUrl,
    },
    shirts: Array.isArray(parsed.shirts) ? parsed.shirts : defaults.shirts,
  };
}

function createQuoteItem(key: number): QuoteItem {
  return { key, shirtId: "", width: 30, height: 40, quantity: 1 };
}

function formatUnits(quantity: number): string {
  return `${quantity} ${quantity === 1 ? "unidad" : "unidades"}`;
}

function nonNegativeNumber(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

export default function Home() {
  const [view, setView] = useState<View>("quote");
  const [publicConfiguration, setPublicConfiguration] = useState<PublicConfiguration | null>(null);
  const [ready, setReady] = useState(false);
  const [configLoadError, setConfigLoadError] = useState("");
  const [configLoadAttempt, setConfigLoadAttempt] = useState(0);

  // Borrador del administrador: incluye costos y solo se carga con la sesión iniciada.
  const [settings, setSettings] = useState<QuoteSettings | null>(null);
  const [shirts, setShirts] = useState<ShirtReference[]>([]);
  const [defaults, setDefaults] = useState<AdminConfiguration | null>(null);
  const [configInitialized, setConfigInitialized] = useState(false);
  const [adminLoadError, setAdminLoadError] = useState("");
  const [adminLoadAttempt, setAdminLoadAttempt] = useState(0);
  const [legacyConfiguration, setLegacyConfiguration] = useState<AdminConfiguration | null>(null);
  const [configDirty, setConfigDirty] = useState(false);
  const [savingConfiguration, setSavingConfiguration] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [notice, setNotice] = useState<Notice>(null);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [items, setItems] = useState<QuoteItem[]>(() => [createQuoteItem(1)]);
  const nextItemKey = useRef(2);
  const [newShirtName, setNewShirtName] = useState("");
  const [newShirtCost, setNewShirtCost] = useState(0);
  const [quoteDate, setQuoteDate] = useState("");
  const configRevision = useRef(0);

  useEffect(() => {
    setQuoteDate(new Date().toLocaleDateString("es-CO"));
    let active = true;
    setReady(false);
    setConfigLoadError("");

    async function loadConfiguration() {
      try {
        const response = await fetch("/api/config", { cache: "no-store" });
        const payload = (await response.json()) as PublicConfiguration & { error?: string };
        if (!response.ok) throw new Error(payload.error ?? "No fue posible cargar los precios.");
        if (active) setPublicConfiguration(payload);
      } catch (error) {
        const message = error instanceof Error ? error.message : "No fue posible cargar la configuración.";
        if (active) {
          setConfigLoadError(message);
          setNotice({ tone: "error", message });
        }
      } finally {
        if (active) setReady(true);
      }
    }

    void loadConfiguration();
    return () => {
      active = false;
    };
  }, [configLoadAttempt]);

  useEffect(() => {
    if (view !== "admin") return;
    let active = true;
    setAuthReady(false);
    setAuthError("");

    async function checkSession() {
      try {
        const response = await fetch("/api/admin/session", { cache: "no-store" });
        const payload = (await response.json()) as { authenticated?: boolean; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "No fue posible verificar la sesión.");
        if (active) setAuthenticated(payload.authenticated === true);
      } catch (error) {
        if (active) {
          setAuthenticated(false);
          setAuthError(error instanceof Error ? error.message : "No fue posible verificar la sesión.");
        }
      } finally {
        if (active) setAuthReady(true);
      }
    }

    void checkSession();
    return () => {
      active = false;
    };
  }, [view]);

  const adminLoaded = settings !== null;
  useEffect(() => {
    if (view !== "admin" || !authenticated || adminLoaded) return;
    let active = true;
    setAdminLoadError("");

    async function loadAdminConfiguration() {
      try {
        const response = await fetch("/api/admin/config", { cache: "no-store" });
        const payload = (await response.json()) as AdminConfiguration & {
          initialized: boolean;
          defaults: AdminConfiguration;
          error?: string;
        };
        if (!active) return;
        if (response.status === 401) setAuthenticated(false);
        if (!response.ok) throw new Error(payload.error ?? "No fue posible cargar la configuración.");

        setSettings(payload.settings);
        setShirts(payload.shirts);
        setDefaults(payload.defaults);
        setConfigInitialized(payload.initialized);
        setConfigDirty(false);
        if (!payload.initialized) {
          try {
            setLegacyConfiguration(readLegacyConfiguration(payload.defaults));
          } catch {
            setNotice({
              tone: "error",
              message: "No se pudo leer la configuración anterior guardada en este navegador.",
            });
          }
        }
      } catch (error) {
        if (active) setAdminLoadError(error instanceof Error ? error.message : "No fue posible cargar la configuración.");
      }
    }

    void loadAdminConfiguration();
    return () => {
      active = false;
    };
  }, [view, authenticated, adminLoaded, adminLoadAttempt]);

  const business = publicConfiguration?.business ?? DEFAULT_BUSINESS;
  const activeShirts = useMemo(() => publicConfiguration?.shirts ?? [], [publicConfiguration]);
  const quoteLines = items.map((item) => {
    const product = activeShirts.find((shirt) => shirt.id === item.shirtId) ?? activeShirts[0];
    const dimensionsValid = areDimensionsValid(item.width, item.height);
    const quantityValid = isQuantityValid(item.quantity);
    const totals = publicConfiguration?.initialized && product && dimensionsValid && quantityValid
      ? calculateQuote({
          width: item.width,
          height: item.height,
          quantity: item.quantity,
          shirtPrice: product.price,
          dtfPricePerCm2: publicConfiguration.dtfPricePerCm2,
        })
      : null;
    return { item, product, dimensionsValid, quantityValid, totals };
  });
  // Solo hay cotización cuando todos los productos son válidos: nunca se muestra un total parcial.
  const pricedLines = quoteLines.flatMap(({ item, product, totals }) =>
    product && totals ? [{ item, product, totals }] : [],
  );
  const quote = pricedLines.length === items.length
    ? {
        lines: pricedLines,
        units: pricedLines.reduce((sum, line) => sum + line.item.quantity, 0),
        total: pricedLines.reduce((sum, line) => sum + line.totals.total, 0),
      }
    : null;

  function getMissingRequirement(): string | null {
    if (!publicConfiguration) {
      return configLoadError ? "No se pudieron cargar los precios. Pulsa Reintentar arriba." : "Cargando precios…";
    }
    if (!publicConfiguration.initialized) return "Los precios aún no se han publicado.";
    if (!activeShirts.length) return "No hay productos disponibles por ahora.";
    const invalidIndex = quoteLines.findIndex((line) => !line.totals);
    if (invalidIndex >= 0) return `Revisa las medidas y la cantidad del producto ${invalidIndex + 1}.`;
    if (!customerName.trim() && !customerPhone.trim()) return "Escribe tu nombre y tu teléfono para solicitar la cotización.";
    if (!customerName.trim()) return "Escribe tu nombre para solicitar la cotización.";
    if (!customerPhone.trim()) return "Escribe tu teléfono para solicitar la cotización.";
    return null;
  }
  const missingRequirement = getMissingRequirement();

  function updateItem(key: number, updates: Partial<Omit<QuoteItem, "key">>) {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...updates } : item)));
  }

  function addItem() {
    const key = nextItemKey.current;
    nextItemKey.current += 1;
    setItems((current) => (current.length < MAX_QUOTE_ITEMS ? [...current, createQuoteItem(key)] : current));
  }

  function removeItem(key: number) {
    setItems((current) => (current.length > 1 ? current.filter((item) => item.key !== key) : current));
  }

  function updateSettings<K extends keyof QuoteSettings>(key: K, value: QuoteSettings[K]) {
    markConfigurationDirty();
    setSettings((current) => current && { ...current, [key]: value });
  }

  function updateShirt(id: string, updates: Partial<ShirtReference>) {
    markConfigurationDirty();
    setShirts((current) =>
      current.map((shirt) => (shirt.id === id ? { ...shirt, ...updates } : shirt)),
    );
  }

  function markConfigurationDirty() {
    configRevision.current += 1;
    setConfigDirty(true);
  }

  function showNotice(nextNotice: Notice) {
    setNotice(nextNotice);
    if (nextNotice) window.setTimeout(() => setNotice(null), 5000);
  }

  async function saveSharedConfiguration(
    nextSettings: QuoteSettings | null = settings,
    nextShirts: ShirtReference[] = shirts,
  ): Promise<boolean> {
    if (!nextSettings) {
      showNotice({ tone: "error", message: "No se puede guardar hasta cargar la configuración compartida." });
      return false;
    }

    const savedRevision = configRevision.current;
    setSavingConfiguration(true);
    try {
      const response = await fetch("/api/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: nextSettings, shirts: nextShirts }),
      });
      const payload = (await response.json()) as { configuration?: PublicConfiguration; error?: string };
      // El borrador se conserva: al volver a iniciar sesión se puede guardar sin reescribirlo.
      if (response.status === 401) setAuthenticated(false);
      if (!response.ok || !payload.configuration) {
        throw new Error(payload.error ?? "No fue posible guardar los cambios.");
      }

      setPublicConfiguration(payload.configuration);
      setConfigLoadError("");
      setConfigInitialized(true);
      setLegacyConfiguration(null);
      if (configRevision.current === savedRevision) setConfigDirty(false);
      showNotice({ tone: "success", message: "Configuración guardada para todos los clientes." });
      return true;
    } catch (error) {
      showNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "No fue posible guardar los cambios.",
      });
      return false;
    } finally {
      setSavingConfiguration(false);
    }
  }

  function importLegacyConfiguration() {
    if (!legacyConfiguration) return;
    markConfigurationDirty();
    setSettings(legacyConfiguration.settings);
    setShirts(legacyConfiguration.shirts);
    void saveSharedConfiguration(legacyConfiguration.settings, legacyConfiguration.shirts);
  }

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No fue posible iniciar sesión.");
      setAuthenticated(true);
      setPassword("");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "No fue posible iniciar sesión.");
    }
  }

  async function logout() {
    setAuthReady(false);
    try {
      const response = await fetch("/api/admin/session", { method: "DELETE" });
      if (!response.ok) throw new Error("No fue posible cerrar la sesión.");
      setAuthenticated(false);
      setSettings(null);
      setShirts([]);
      setConfigDirty(false);
      setPassword("");
      setView("quote");
    } catch {
      setAuthReady(true);
      showNotice({ tone: "error", message: "No fue posible confirmar el cierre de sesión. Inténtalo de nuevo." });
    }
  }

  async function sendQuote() {
    if (!quote || !customerName.trim() || !customerPhone.trim()) return;

    const whatsappNumber = business.whatsapp.replace(/\D/g, "");
    if (!whatsappNumber) {
      showNotice({ tone: "error", message: "Configura un número de WhatsApp válido en administración." });
      return;
    }

    const message = [
      `Hola, ${business.businessName}. Quiero solicitar esta cotización:`,
      "",
      `Cliente: ${customerName.trim()}`,
      `Teléfono: ${customerPhone.trim()}`,
      "",
      ...quote.lines.flatMap(({ item, product, totals }, index) => [
        quote.lines.length > 1 ? `*Producto ${index + 1}: ${product.name}*` : `Referencia: ${product.name}`,
        `Estampado DTF: ${item.width} x ${item.height} cm`,
        `Cantidad: ${formatUnits(item.quantity)}`,
        `Precio unitario: ${formatCop(totals.unitPrice)}`,
        ...(quote.lines.length > 1 ? [`Subtotal: ${formatCop(totals.total)}`] : []),
        "",
      ]),
      `Total de la cotización: ${formatCop(quote.total)}`,
    ].join("\n");

    window.open(
      `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );

    try {
      const response = await fetch("/api/quote-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // En el celular, abrir WhatsApp puede suspender esta página: keepalive completa el envío.
        keepalive: true,
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          items: quote.lines.map(({ item, product }) => ({
            shirtId: product.id,
            width: item.width,
            height: item.height,
            quantity: item.quantity,
          })),
        }),
      });
      if (!response.ok) throw new Error("No fue posible registrar la solicitud.");
    } catch {
      showNotice({
        tone: "error",
        message: "WhatsApp se abrió, pero no pudimos registrar tu solicitud. Asegúrate de enviar el mensaje.",
      });
      return;
    }
    showNotice({ tone: "success", message: "Tu solicitud está lista en WhatsApp." });
  }

  function addShirt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newShirtName.trim();
    if (!name || newShirtCost < 0) return;
    const id = `${Date.now()}`;
    markConfigurationDirty();
    setShirts((current) => [...current, { id, name, cost: newShirtCost, active: true }]);
    setNewShirtName("");
    setNewShirtCost(0);
  }

  function resetConfiguration() {
    if (!defaults) return;
    if (!window.confirm("¿Cargar los precios, catálogo y datos iniciales en el formulario? No se publican hasta que guardes los cambios.")) return;
    markConfigurationDirty();
    setSettings(defaults.settings);
    setShirts(defaults.shirts);
    showNotice({ tone: "success", message: "Valores iniciales cargados. Revísalos y guarda para publicarlos." });
  }

  return (
    <main className="min-h-screen bg-paper text-ink">
      <header className="site-header no-print">
        <div className="header-inner">
          <a className="brand-lockup" href="#" onClick={() => setView("quote")} aria-label="Ir al cotizador BRODYS">
            <Image className="brand-icon" src={brodysMark} alt="" width={40} height={40} priority />
            <span className="brand-copy">
              <span className="brand-name">{business.businessName}</span>
              <span className="brand-caption">PERSONALIZADOS · COTIZADOR DTF</span>
            </span>
          </a>
          <nav className="top-nav" aria-label="Navegación principal">
            <button
              className={`nav-link ${view === "quote" ? "nav-link-active" : ""}`}
              onClick={() => setView("quote")}
            >
              Cotizador
            </button>
            <button
              className={`nav-link ${view === "admin" ? "nav-link-active" : ""}`}
              onClick={() => setView("admin")}
            >
              <LockKeyhole size={15} /> Administración
            </button>
          </nav>
          <a className="header-contact" href={`https://wa.me/${business.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
            <span className="contact-dot" />
            <span>WhatsApp · {business.whatsapp}</span>
            <ArrowUpRight size={15} />
          </a>
        </div>
      </header>

      {view === "quote" ? (
        <section className="page-shell">
          {configLoadError && (
            <div className="configuration-alert no-print" role="alert">
              <span>No se pudieron cargar los precios compartidos. Las cotizaciones están pausadas hasta recuperar la conexión.</span>
              <button className="button button-quiet" onClick={() => setConfigLoadAttempt((attempt) => attempt + 1)}>Reintentar</button>
            </div>
          )}
          {publicConfiguration && !publicConfiguration.initialized && (
            <div className="configuration-alert no-print" role="status">
              <span>El cotizador está terminando de configurar sus precios. Vuelve a intentarlo más tarde.</span>
            </div>
          )}
          <div className="hero no-print">
            <Image src={brodysPattern} alt="" fill priority sizes="100vw" className="hero-pattern" />
            <div className="hero-copy">
              <div className="eyebrow"><Sparkles size={14} /> PERSONALIZA. COTIZA. ESTRENA.</div>
              <h1>Tu idea, <span>con sello BRODYS.</span></h1>
              <p>{business.slogan} Camisas estampadas en DTF, hechas a tu manera.</p>
            </div>
            <div className="hero-art">
              <Image
                src={brodysMascots}
                alt="Personajes de BRODYS Personalizados"
                priority
                sizes="(max-width: 760px) 150px, 250px"
              />
              <span className="hero-art-tag"><Sparkles size={12} /> HECHO PARA TI</span>
            </div>
          </div>

          <div className="quote-layout">
            <section className="form-card quote-form no-print" aria-labelledby="form-title">
              <div className="section-heading">
                <span className="step-number">01</span>
                <div>
                  <p className="section-kicker">EMPECEMOS</p>
                  <h2 id="form-title">Cuéntanos qué necesitas</h2>
                </div>
              </div>

              <div className="form-section">
                <p className="field-group-label">TUS DATOS</p>
                <div className="field-grid">
                  <label className="field-wrap">
                    <span>Nombre completo</span>
                    <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Ej. Laura Martínez" autoComplete="name" />
                  </label>
                  <label className="field-wrap">
                    <span>Teléfono / WhatsApp</span>
                    <input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} placeholder="Ej. 300 123 4567" inputMode="tel" autoComplete="tel" />
                  </label>
                </div>
              </div>

              {publicConfiguration && !activeShirts.length && <p className="inline-error">No hay referencias disponibles. Escríbenos por WhatsApp.</p>}

              {quoteLines.map(({ item, product, quantityValid }, index) => (
                <fieldset className="quote-item" key={item.key}>
                  <legend className="sr-only">Producto {index + 1}</legend>
                  <div className="quote-item-heading">
                    <p className="field-group-label">PRODUCTO {index + 1}</p>
                    {items.length > 1 && (
                      <button type="button" className="icon-button delete-button" aria-label={`Quitar producto ${index + 1}`} onClick={() => removeItem(item.key)}><Trash2 size={15} /></button>
                    )}
                  </div>
                  <label className="field-wrap">
                    <span>Referencia</span>
                    <span className="select-shell">
                      <select value={product?.id ?? ""} onChange={(event) => updateItem(item.key, { shirtId: event.target.value })} disabled={!activeShirts.length}>
                        {activeShirts.map((shirt) => <option value={shirt.id} key={shirt.id}>{shirt.name}</option>)}
                      </select>
                      <ChevronDown size={16} />
                    </span>
                  </label>

                  <div className="form-section">
                    <div className="field-label-row">
                      <p className="field-group-label">MEDIDAS DEL ESTAMPADO</p>
                      <span className="measurement-hint"><CircleHelp size={13} /> Máximo {MAX_DESIGN_WIDTH_CM} cm de ancho</span>
                    </div>
                    <div className="measure-grid">
                      <label className="field-wrap">
                        <span>Ancho <small>cm</small></span>
                        <input type="number" min="1" max={MAX_DESIGN_WIDTH_CM} step="any" value={item.width} onChange={(event) => updateItem(item.key, { width: Number(event.target.value) })} aria-invalid={item.width <= 0 || item.width > MAX_DESIGN_WIDTH_CM} />
                      </label>
                      <span className="measure-times">×</span>
                      <label className="field-wrap">
                        <span>Alto <small>cm</small></span>
                        <input type="number" min="1" step="any" value={item.height} onChange={(event) => updateItem(item.key, { height: Number(event.target.value) })} aria-invalid={item.height <= 0} />
                      </label>
                    </div>
                    {item.width > MAX_DESIGN_WIDTH_CM && <p className="inline-error">El ancho del diseño no puede superar los {MAX_DESIGN_WIDTH_CM} cm.</p>}
                    {item.width <= 0 && <p className="inline-error">Ingresa un ancho mayor a 0 cm.</p>}
                    {item.height <= 0 && <p className="inline-error">Ingresa un alto mayor a 0 cm.</p>}
                  </div>

                  <div className="form-section quantity-section">
                    <div className="field-wrap quantity-field">
                      <span className="field-group-label">CANTIDAD</span>
                      <span className="quantity-control">
                        <button type="button" aria-label={`Disminuir cantidad del producto ${index + 1}`} onClick={() => updateItem(item.key, { quantity: Math.max(1, item.quantity - 1) })}>−</button>
                        <input type="number" min="1" step="1" aria-label={`Cantidad del producto ${index + 1}`} value={item.quantity} onChange={(event) => updateItem(item.key, { quantity: Number(event.target.value) })} />
                        <button type="button" aria-label={`Aumentar cantidad del producto ${index + 1}`} onClick={() => updateItem(item.key, { quantity: item.quantity + 1 })}>+</button>
                      </span>
                    </div>
                    {!quantityValid && <p className="inline-error">La cantidad debe ser un número entero de al menos 1.</p>}
                  </div>
                </fieldset>
              ))}

              <button type="button" className="button button-add-item" onClick={addItem} disabled={!activeShirts.length || items.length >= MAX_QUOTE_ITEMS}>
                <Plus size={16} /> Agregar otro producto
              </button>
              {items.length >= MAX_QUOTE_ITEMS && <p className="inline-error">Puedes cotizar hasta {MAX_QUOTE_ITEMS} productos a la vez.</p>}
            </section>

            <aside className="summary-card no-print" aria-label="Resumen de la cotización">
              <div className="summary-top">
                <div className="summary-mark"><Sparkles size={17} /></div>
                <p className="section-kicker">TU COTIZACIÓN</p>
                <h2>Un diseño único.<br />Un precio claro.</h2>
                <p className="summary-subtitle">Precios finales en pesos colombianos.</p>
              </div>
              <div className="summary-details">
                {quoteLines.map(({ item, product, totals }) => (
                  <div className="summary-item" key={item.key}>
                    <div>
                      <strong>{product?.name ?? "—"}</strong>
                      <span>{totals ? `Estampado ${item.width} × ${item.height} cm` : product ? "Revisa las medidas y la cantidad" : ""}</span>
                      {totals && <span>{item.quantity} × {formatCop(totals.unitPrice)}</span>}
                    </div>
                    <strong>{totals ? formatCop(totals.total) : "—"}</strong>
                  </div>
                ))}
              </div>
              <div className="total-block">
                <div><span>Total a pagar</span><small>{quote ? formatUnits(quote.units) : ""}</small></div>
                <strong>{quote ? formatCop(quote.total) : "—"}</strong>
              </div>
              <div className="summary-actions no-print">
                {missingRequirement && <p className="missing-requirement" id="missing-requirement" role="status">{missingRequirement}</p>}
                <button
                  className="button button-whatsapp"
                  onClick={sendQuote}
                  disabled={missingRequirement !== null}
                  aria-describedby={missingRequirement ? "missing-requirement" : undefined}
                >
                  <MessageCircle size={17} /> Solicitar por WhatsApp
                </button>
                <button className="button button-print" onClick={() => window.print()} disabled={!quote}>
                  <FileDown size={17} /> Descargar / imprimir
                </button>
              </div>
              <p className="secure-note"><LockKeyhole size={12} /> Tus datos se usan solo para esta cotización.</p>
            </aside>
          </div>

          <section className="trust-strip no-print">
            <div><span className="trust-icon"><Check size={15} /></span><span><strong>Impresión DTF premium</strong><small>Color y detalle que perduran</small></span></div>
            <div><span className="trust-icon"><Check size={15} /></span><span><strong>Hecho a tu medida</strong><small>Diseños personalizados</small></span></div>
            <div><span className="trust-icon"><Check size={15} /></span><span><strong>Atención cercana</strong><small>{business.city}</small></span></div>
          </section>
          <footer className="site-footer no-print">
            <span>© {new Date().getFullYear()} {business.businessName}</span>
            <span>
              <a href={`https://wa.me/${business.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">{business.whatsapp}</a>
              {business.email && <> <i /> <a href={`mailto:${business.email}`}>{business.email}</a></>}
              <i />
              {business.mapsUrl ? (
                <a href={business.mapsUrl} target="_blank" rel="noreferrer">{business.city} <ArrowUpRight size={12} /></a>
              ) : business.city}
            </span>
          </footer>

          {quote && (
            <article className="print-document">
              <div className="print-brand">
                <div className="print-brand-lockup">
                  <Image src={brodysWordmark} alt="BRODYS Personalizados" width={72} height={72} />
                  <div><strong>{business.businessName}</strong><span>{business.slogan}</span></div>
                </div>
                <div className="print-contact">{business.whatsapp}{business.email && <><br />{business.email}</>}<br />{business.city}</div>
              </div>
              <div className="print-title"><span>COTIZACIÓN DE PRODUCTOS ESTAMPADOS</span><small>{quoteDate}</small></div>
              <p className="print-customer"><strong>Cliente:</strong> {customerName || "—"} &nbsp;&nbsp; <strong>Teléfono:</strong> {customerPhone || "—"}</p>
              <table className="print-table">
                <thead><tr><th>Referencia</th><th>Estampado</th><th>Cantidad</th><th>Precio unitario</th><th>Total</th></tr></thead>
                <tbody>
                  {quote.lines.map(({ item, product, totals }) => (
                    <tr key={item.key}><td>{product.name}</td><td>{item.width} × {item.height} cm</td><td>{item.quantity}</td><td>{formatCop(totals.unitPrice)}</td><td>{formatCop(totals.total)}</td></tr>
                  ))}
                </tbody>
              </table>
              <div className="print-total"><span>Total a pagar</span><strong>{formatCop(quote.total)}</strong></div>
              <p className="print-footnote">Gracias por cotizar con {business.businessName}. Precios en pesos colombianos.</p>
            </article>
          )}
        </section>
      ) : (
        <section className="admin-shell no-print">
          {!authReady ? (
            <div className="login-card">
              <div className="login-icon"><LockKeyhole size={21} /></div>
              <p className="section-kicker">ÁREA PRIVADA</p>
              <h1>Verificando acceso</h1>
              <p className="login-description">Estamos comprobando tu sesión de administrador.</p>
            </div>
          ) : !authenticated ? (
            <div className="login-card">
              <div className="login-icon"><LockKeyhole size={21} /></div>
              <p className="section-kicker">ÁREA PRIVADA</p>
              <h1>Panel de administración</h1>
              <p className="login-description">Acceso exclusivo para el administrador de BRODYS.</p>
              <form onSubmit={login}>
                <label className="field-wrap">
                  <span>Contraseña de administrador</span>
                  <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Ingresa tu contraseña" autoComplete="current-password" autoFocus />
                </label>
                {authError && <p className="inline-error" role="alert">{authError}</p>}
                <button className="button button-primary" type="submit" disabled={!password}>Ingresar al panel <ArrowUpRight size={16} /></button>
              </form>
            </div>
          ) : !settings ? (
            <div className="login-card">
              <div className="login-icon"><LockKeyhole size={21} /></div>
              <p className="section-kicker">CONFIGURACIÓN COMPARTIDA</p>
              <h1>{adminLoadError ? "No se pudo conectar" : "Cargando datos"}</h1>
              <p className="login-description">{adminLoadError || "Estamos conectando con la configuración del cotizador."}</p>
              {adminLoadError && (
                <button className="button button-primary" onClick={() => setAdminLoadAttempt((attempt) => attempt + 1)}>Reintentar conexión</button>
              )}
            </div>
          ) : (
            <>
              <div className="admin-heading">
                <div><p className="section-kicker">PANEL DE CONTROL</p><h1>Administración</h1><p>Configura tus precios, prendas y datos del negocio.</p></div>
                <button className="button button-quiet" onClick={logout}><LogOut size={15} /> Cerrar sesión</button>
              </div>
              {!configInitialized && (
                <div className="configuration-banner">
                  <div>
                    <strong>La configuración compartida aún no se ha publicado.</strong>
                    <span>
                      {legacyConfiguration
                        ? "Puedes importar los precios y el catálogo anteriores guardados en este navegador."
                        : "Guarda los valores actuales para que todos los clientes los reciban."}
                    </span>
                  </div>
                  {legacyConfiguration && (
                    <button className="button button-primary" onClick={importLegacyConfiguration} disabled={savingConfiguration}>
                      Importar configuración anterior
                    </button>
                  )}
                </div>
              )}
              <div className="admin-grid">
                <section className="admin-card">
                  <div className="admin-card-title"><span className="admin-card-icon"><Sparkles size={17} /></span><div><h2>Parámetros de producción</h2><p>Costos y márgenes aplicados a cada cotización.</p></div></div>
                  <div className="admin-fields">
                    <label className="field-wrap"><span>Costo por metro DTF <small>COP</small></span><input type="number" min="0" value={settings.dtfMeterCost} onChange={(event) => updateSettings("dtfMeterCost", nonNegativeNumber(event.target.value))} /></label>
                    <label className="field-wrap"><span>Desperdicio DTF <small>%</small></span><input type="number" min="0" step="0.1" value={settings.dtfWastePercent} onChange={(event) => updateSettings("dtfWastePercent", nonNegativeNumber(event.target.value))} /></label>
                    <label className="field-wrap"><span>Ganancia DTF <small>%</small></span><input type="number" min="0" step="0.1" value={settings.dtfProfitPercent} onChange={(event) => updateSettings("dtfProfitPercent", nonNegativeNumber(event.target.value))} /></label>
                    <label className="field-wrap"><span>Margen de productos <small>%</small></span><input type="number" min="0" step="0.1" value={settings.shirtProfitPercent} onChange={(event) => updateSettings("shirtProfitPercent", nonNegativeNumber(event.target.value))} /></label>
                  </div>
                  <div className="calculation-note"><CircleHelp size={14} /><span>El costo DTF se calcula sobre un rollo de <strong>58 × 100 cm (5.800 cm²)</strong>.</span></div>
                </section>

                <section className="admin-card">
                  <div className="admin-card-title"><span className="admin-card-icon"><Shirt size={17} /></span><div><h2>Catálogo de productos</h2><p>Activa las referencias que verán tus clientes.</p></div></div>
                  <div className="catalog-table-wrap">
                    <table className="catalog-table">
                      <thead><tr><th>Referencia</th><th>Costo compra</th><th>Precio venta</th><th>Activa</th><th aria-label="Acciones" /></tr></thead>
                      <tbody>
                        {shirts.map((shirt) => {
                          const salePrice = shirt.cost * (1 + settings.shirtProfitPercent / 100);
                          return (
                            <tr key={shirt.id}>
                              <td><input aria-label={`Nombre de ${shirt.name}`} value={shirt.name} onChange={(event) => updateShirt(shirt.id, { name: event.target.value })} /></td>
                              <td><input aria-label={`Costo de ${shirt.name}`} type="number" min="0" value={shirt.cost} onChange={(event) => updateShirt(shirt.id, { cost: nonNegativeNumber(event.target.value) })} /></td>
                              <td className="sale-price">{formatCop(salePrice)}</td>
                              <td><button className={`toggle ${shirt.active ? "toggle-on" : ""}`} aria-label={`${shirt.active ? "Desactivar" : "Activar"} ${shirt.name}`} aria-pressed={shirt.active} onClick={() => updateShirt(shirt.id, { active: !shirt.active })}><span /></button></td>
                              <td><button className="icon-button delete-button" aria-label={`Eliminar ${shirt.name}`} onClick={() => { markConfigurationDirty(); setShirts((current) => current.filter((entry) => entry.id !== shirt.id)); }}><Trash2 size={15} /></button></td>
                            </tr>
                          );
                        })}
                        {!shirts.length && <tr><td colSpan={5} className="empty-table">Aún no hay referencias. Agrega una nueva abajo.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                  <form className="add-shirt-form" onSubmit={addShirt}>
                    <label className="field-wrap"><span>Nueva referencia</span><input value={newShirtName} onChange={(event) => setNewShirtName(event.target.value)} placeholder="Ej. Hoodie" required /></label>
                    <label className="field-wrap"><span>Costo de compra <small>COP</small></span><input type="number" min="0" value={newShirtCost} onChange={(event) => setNewShirtCost(nonNegativeNumber(event.target.value))} required /></label>
                    <button className="button button-add" type="submit"><Plus size={16} /> Agregar</button>
                  </form>
                </section>

                <section className="admin-card">
                  <div className="admin-card-title"><span className="admin-card-icon"><MessageCircle size={17} /></span><div><h2>Datos del negocio</h2><p>Información visible en la cotización.</p></div></div>
                  <div className="admin-fields">
                    <label className="field-wrap"><span>Nombre de la empresa</span><input value={settings.businessName} onChange={(event) => updateSettings("businessName", event.target.value)} /></label>
                    <label className="field-wrap"><span>Slogan</span><input value={settings.slogan} onChange={(event) => updateSettings("slogan", event.target.value)} /></label>
                    <label className="field-wrap"><span>WhatsApp para pedidos <small>con indicativo</small></span><input value={settings.whatsapp} onChange={(event) => updateSettings("whatsapp", event.target.value)} placeholder="+57 300 1234567" inputMode="tel" /></label>
                    <label className="field-wrap"><span>Correo electrónico</span><input type="email" value={settings.email} onChange={(event) => updateSettings("email", event.target.value)} /></label>
                    <label className="field-wrap"><span>Ciudad y departamento</span><input value={settings.city} onChange={(event) => updateSettings("city", event.target.value)} /></label>
                    <label className="field-wrap"><span>Enlace de Google Maps</span><input type="url" value={settings.mapsUrl} onChange={(event) => updateSettings("mapsUrl", event.target.value)} placeholder="https://maps.app.goo.gl/..." /></label>
                  </div>
                </section>

                <section className="admin-card">
                  <div className="admin-card-title"><span className="admin-card-icon"><FileDown size={17} /></span><div><h2>Google Sheets <span className="optional-tag">OPCIONAL</span></h2><p>Registra cada solicitud enviada desde el cotizador.</p></div></div>
                  <label className="field-wrap"><span>URL del Webhook de Apps Script</span><input type="url" value={settings.sheetsWebhook} onChange={(event) => updateSettings("sheetsWebhook", event.target.value)} placeholder="https://script.google.com/macros/s/..." /></label>
                  <p className="webhook-hint">El servidor registra la solicitud cuando el cliente la envía por WhatsApp. La URL no es visible para los visitantes.</p>
                </section>
              </div>
              <div className="admin-bottom">
                <span>
                  <Check size={15} />
                  {configDirty
                    ? "Hay cambios pendientes de guardar."
                    : configInitialized
                      ? "La configuración compartida está al día."
                      : "La configuración inicial está pendiente de publicar."}
                </span>
                <button
                  className="button button-primary"
                  onClick={() => { void saveSharedConfiguration(); }}
                  disabled={savingConfiguration || (!configDirty && configInitialized)}
                >
                  {savingConfiguration ? "Guardando..." : configInitialized ? "Guardar cambios para todos" : "Publicar configuración"}
                </button>
                <button className="button button-quiet" onClick={resetConfiguration}><RotateCcw size={15} /> Restaurar valores iniciales</button>
              </div>
              <p className="security-note"><LockKeyhole size={13} /> El acceso al panel se valida en el servidor y la sesión es privada.</p>
            </>
          )}
        </section>
      )}

      {notice && (
        <div className={`toast toast-${notice.tone}`} role="status">
          {notice.tone === "success" ? <Check size={16} /> : <X size={16} />}
          <span>{notice.message}</span>
          <button aria-label="Cerrar notificación" onClick={() => setNotice(null)}><X size={15} /></button>
        </div>
      )}
      {!ready && <div className="loading-indicator" aria-hidden="true" />}
    </main>
  );
}
