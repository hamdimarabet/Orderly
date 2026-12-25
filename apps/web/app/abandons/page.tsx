"use client";

import { useState, useEffect, useCallback } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { RouteGuard } from "@/components/auth/route-guard";
import { useStores } from "@/lib/stores-context";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductPicker, useStoreProducts } from "@/components/orders/product-picker";
import { cn } from "@/lib/utils";
import {
  PeriodFilter,
  StatCard,
  getPeriodRange,
  type Period,
} from "@/components/stats/period-filter";
import {
  Search, ChevronLeft, ChevronRight, Phone, ShoppingCart,
  Archive, CheckCircle2, XCircle, MapPin, Package,Plus,Trash2,
  PhoneOff, Clock, Ban,
} from "lucide-react";
import { Order } from "@/types/order";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";
const PAGE_SIZE = 100;

function getToken() {
  return window.localStorage.getItem("orderly_token");
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

function hoursAgo(iso: string) {
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000);
  if (h < 1) return "il y a moins d'1h";
  if (h < 24) return `il y a ${h}h`;
  const d = Math.floor(h / 24);
  return `il y a ${d}j`;
}

function AbandonsContent() {
  const { canAccessStore } = useAuth();
  const { stores } = useStores();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedStoreIds, setSelectedStoreIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [serverTotal, setServerTotal] = useState(0);
  const [period, setPeriod] = useState<Period>(getPeriodRange("7d"));
  const [busy, setBusy] = useState<string | null>(null);
  const [callOrder, setCallOrder] = useState<Order | null>(null);

  const accessibleStores = stores.filter((s) => canAccessStore(s.id));

  useEffect(() => {
    if (stores.length > 0 && selectedStoreIds.length === 0) {
      setSelectedStoreIds(stores.map((s) => s.id));
    }
  }, [stores]);

  const fetchOrders = useCallback(async (silent = false) => {
    if (selectedStoreIds.length === 0) return;
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams({
        storeIds: selectedStoreIds.join(","),
        orderStatus: "PANIER_ABANDONNE",
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (search) params.set("search", search);
      if (period.from) params.set("from", period.from.toISOString());
      if (period.to) params.set("to", period.to.toISOString());

      const res = await fetch(`${API}/orders?${params}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      setOrders(data.orders ?? []);
      setTotalPages(data.totalPages ?? 1);
      setServerTotal(data.total ?? 0);
    } catch {
      setOrders([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [selectedStoreIds, page, search, period]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  async function changeStatus(orderId: string, status: string) {
    setBusy(orderId);
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    try {
      await fetch(`${API}/orders/${orderId}/status`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${getToken()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
    } finally {
      setBusy(null);
      fetchOrders(true);
    }
  }

  const pageValue = orders.reduce((s, o) => s + Number(o.total), 0);
  const avg = orders.length > 0 ? Math.round(pageValue / orders.length) : 0;

  return (
    <div className="flex h-screen bg-background">
      <Sidebar
        stores={accessibleStores}
        selectedStoreIds={selectedStoreIds}
        onChangeSelectedStores={setSelectedStoreIds}
      />

      <div className="flex min-w-0 max-w-full flex-1 flex-col overflow-y-auto overflow-x-hidden pt-14 md:overflow-y-hidden md:pt-0">
        <header className="flex min-h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2 md:h-14 md:px-5 md:py-0">
          <h1 className="text-base font-semibold">Paniers abandonnés</h1>
          <p className="text-xs text-muted">{serverTotal} paniers</p>
        </header>

        <div className="border-b border-border bg-surface px-5 py-3">
          <PeriodFilter period={period} onChange={setPeriod} />
        </div>

        <div className="grid grid-cols-3 gap-1.5 border-b border-border bg-surface p-2 md:gap-3 md:p-4">
          <StatCard className="" label="Paniers abandonnés" value={serverTotal} color="orange" />
          <StatCard className="" label="Valeur (page)" value={Math.round(pageValue)} color="blue" />
          <StatCard className="" label="Panier moyen" value={avg} color="purple" />
        </div>

        <div className="border-b border-border bg-surface px-5 py-3">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-light" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Nom, téléphone, commande..."
              className="pl-8"
            />
          </div>
        </div>

        <div className="flex-1 md:overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <p className="text-sm text-muted">Chargement...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24">
              <ShoppingCart className="h-8 w-8 text-muted-light" />
              <p className="mt-2 text-sm font-medium">Aucun panier abandonné</p>
              <p className="mt-1 text-xs text-muted">
                Les paniers non validés apparaîtront ici environ 15 minutes après.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile */}
              <div className="space-y-3 px-3 pb-24 pt-3 md:hidden">
                {orders.map((o) => {
                  const addr = o.shippingAddress as any;
                  return (
                    <div key={o.id} className="rounded-2xl border border-orange-100 bg-white p-3 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p dir="auto" className="truncate text-base font-bold">{o.customerName ?? "—"}</p>
                          <p className="font-mono text-sm text-muted">{o.customerPhone ?? "—"}</p>
                          <p className="mt-0.5 text-[11px] text-orange-700">{hoursAgo(o.sourceCreatedAt)}</p>
                        </div>
                        <span className="shrink-0 font-mono text-lg font-bold text-primary">
                          {Number(o.total).toFixed(0)} {o.currency}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-muted">
                        {o.lineItems?.map((li) => `${li.title} × ${li.quantity}`).join(", ")}
                      </p>
                      {addr?.city && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                          <MapPin className="h-3 w-3" /> {addr.city}
                        </p>
                      )}
                      <div className="mt-3 flex gap-2">
                      <button
                          onClick={() => setCallOrder(o)}
                          className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary text-xs font-semibold text-white"
                        >
                          <Phone className="h-3.5 w-3.5" /> Appeler
                        </button>
                     
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop */}
              <table className="hidden w-full border-collapse text-sm md:table">
                <thead className="sticky top-0 z-10 bg-surface">
                  <tr className="border-b border-border text-left text-xs font-medium text-muted">
                    <th className="px-4 py-2.5">Panier</th>
                    <th className="px-4 py-2.5">Abandonné</th>
                    <th className="px-4 py-2.5">Client</th>
                    <th className="px-4 py-2.5">Téléphone</th>
                    <th className="px-4 py-2.5">Ville</th>
                    <th className="px-4 py-2.5">Articles</th>
                    <th className="px-4 py-2.5">Montant</th>
                    <th className="px-4 py-2.5">Magasin</th>
                    <th className="px-4 py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => {
                    const addr = o.shippingAddress as any;
                    return (
                      <tr key={o.id} className="border-b border-border transition-colors hover:bg-surface-sunken">
                        <td className="px-4 py-3 font-mono text-[13px] font-semibold">{o.orderNumber}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs">
                          <p className="text-muted">{formatDate(o.sourceCreatedAt)}</p>
                          <p className="text-[11px] font-medium text-orange-700">{hoursAgo(o.sourceCreatedAt)}</p>
                        </td>
                        <td className="max-w-[140px] truncate px-4 py-3 font-medium" dir="auto">
                          {o.customerName ?? "—"}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">{o.customerPhone ?? "—"}</td>
                        <td className="px-4 py-3 text-xs text-muted">{addr?.city ?? "—"}</td>
                        <td className="px-4 py-3 text-xs text-muted">
                          {o.lineItems?.map((li) => (
                            <div key={li.id} className="max-w-[180px] truncate">
                              {li.title} × {li.quantity}
                            </div>
                          ))}
                        </td>
                        <td className="px-4 py-3 font-mono text-sm font-semibold">
                          {Number(o.total).toFixed(3)} {o.currency}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted">{(o as any).storeName ?? "—"}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                          <Button size="sm" onClick={() => setCallOrder(o)}>
                              <Phone className="h-3.5 w-3.5" />
                              Appeler
                            </Button>
                       
                            <button
                              onClick={() => changeStatus(o.id, "ANNULE")}
                              disabled={busy === o.id}
                              className="rounded-md p-1.5 text-muted hover:bg-status-cancelled-bg hover:text-status-cancelled"
                              title="Perdu"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => changeStatus(o.id, "ARCHIVE")}
                              disabled={busy === o.id}
                              className="rounded-md p-1.5 text-muted hover:bg-surface-sunken"
                              title="Archiver"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between border-t border-border bg-surface px-5 py-2.5">
          <p className="text-xs text-muted">{orders.length} affichés sur {serverTotal}</p>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <span className="px-2 text-xs text-muted">Page {page} / {totalPages}</span>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          </footer>
      </div>

      {callOrder && (
        <CallModal
          order={callOrder}
          onClose={() => setCallOrder(null)}
          onDone={() => fetchOrders(true)}
        />
      )}
    </div>
  );
}
const CALL_RESULTS = [
  { key: "ANSWERED_CONFIRMED", label: "Confirmé",       hint: "Le client veut sa commande", icon: CheckCircle2, tone: "text-status-delivered border-status-delivered bg-status-delivered-bg/50" },
  { key: "ANSWERED_REFUSED",   label: "Refusé",         hint: "Le client ne veut plus",     icon: XCircle,      tone: "text-status-cancelled border-status-cancelled bg-status-cancelled-bg/50" },
  { key: "NO_ANSWER",          label: "Pas de réponse", hint: "Personne n'a décroché",      icon: PhoneOff,     tone: "text-foreground border-border bg-surface-sunken" },
  { key: "BUSY",               label: "Occupé",         hint: "Ligne occupée",              icon: Clock,        tone: "text-amber-700 border-amber-300 bg-amber-50" },
  { key: "WRONG_NUMBER",       label: "Mauvais numéro", hint: "Numéro incorrect",           icon: Ban,          tone: "text-foreground border-border bg-surface-sunken" },
] as const;

type Line = {
  title: string;
  sku: string | null;
  quantity: number;
  price: number;
  productId?: string | null;
};

function CallModal({
  order,
  onClose,
  onDone,
}: {
  order: Order;
  onClose: () => void;
  onDone: () => void;
}) {
  const attempts: any[] = ((order as any).callAttempts ?? []) as any[];
  const addr = (order.shippingAddress ?? {}) as any;
  const phones = [order.customerPhone, (order as any).customerPhone2].filter(Boolean) as string[];

  const [phone, setPhone] = useState(phones[0] ?? "");
  const [name, setName] = useState(order.customerName ?? "");
  const [city, setCity] = useState(addr.city ?? "");
  const [address, setAddress] = useState(addr.address1 ?? "");

  const { products: storeProducts, loading: loadingProducts } = useStoreProducts(order.storeId);
  const [lines, setLines] = useState<Line[]>(
    (order.lineItems ?? []).map((li: any) => ({
      title: li.title,
      sku: li.sku ?? null,
      quantity: Number(li.quantity) || 1,
      price: Number(li.price) || 0,
      productId: li.productId ?? null,
    })),
  );

  const [result, setResult] = useState<string>("");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const confirmed = result === "ANSWERED_CONFIRMED";

  function patchLine(i: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  async function save() {
    if (!result) return;
    setSaving(true);
    setError("");
    try {
      const attempt = {
        id: Date.now().toString(),
        date: new Date().toISOString(),
        phone,
        result,
        note: note.trim() || null,
        reason: reason.trim() || null,
        reasonNote: null,
      };

      // Confirmé : la commande part en Confirmation, déjà appelée.
      // L'agent y finit les prix, les offres et le transporteur.
      const status = confirmed ? "CONFIRMATION_EN_COURS" : "PANIER_ABANDONNE";

      const res = await fetch(`${API}/orders/${order.id}/log-call`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${getToken()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          callAttempts: [...attempts, attempt],
          status,
          reason: reason.trim() || undefined,
          note: note.trim() || undefined,
          ...(confirmed && {
            orderUpdates: {
              tags: Array.from(new Set([...((order as any).tags ?? []), "Panier abandonné"])),
              customerName: name.trim(),
              customerPhone: phone.trim(),
              shippingAddress: { ...addr, city: city.trim(), address1: address.trim() },
              lineItems: lines,
            },
          }),
        }),
      });

      if (!res.ok) {
        setError(`Erreur ${res.status} — ${(await res.text()).slice(0, 160)}`);
        return;
      }
      onDone();
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Connexion impossible");
    } finally {
      setSaving(false);
    }
  }

  const field = "mb-1 block text-[11px] text-muted";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center md:p-4">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl bg-surface md:rounded-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold" dir="auto">
              {order.customerName ?? "Client"}
            </p>
            <p className="text-xs text-muted">
              {order.orderNumber} · panier de {Number(order.total).toFixed(3)} {order.currency}
              {attempts.length > 0 && ` · ${attempts.length} tentative${attempts.length > 1 ? "s" : ""}`}
            </p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-muted hover:bg-surface-sunken">
            <XCircle className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
          {/* Gauche : la commande telle que le client la dicte */}
          <div className="space-y-4 px-5 py-4 md:w-1/2 md:overflow-y-auto md:border-r md:border-border">
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2">
                <label className={field}>Nom du client</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} className="h-9 text-sm" />
              </div>
              <div>
                <label className={field}>Ville</label>
                <Input value={city} onChange={(e) => setCity(e.target.value)} className="h-9 text-sm" />
              </div>
              <div>
                <label className={field}>Téléphone</label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="h-9 font-mono text-sm" />
              </div>
              <div className="col-span-2">
                <label className={field}>Adresse</label>
                <Input value={address} onChange={(e) => setAddress(e.target.value)} className="h-9 text-sm" />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                  Produits ({storeProducts.length} au catalogue)
                </p>
                <button
                  onClick={() =>
                    setLines((p) => [...p, { title: "", sku: null, quantity: 1, price: 0, productId: null }])
                  }
                  className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Plus className="h-3 w-3" /> Ajouter
                </button>
              </div>

              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <div className="min-w-0 flex-1">
                      <ProductPicker
                        value={l.title}
                        productId={l.productId}
                        products={storeProducts}
                        loading={loadingProducts}
                        onSelect={(prod, raw) =>
                          patchLine(i, prod
                            ? { title: prod.name, sku: prod.sku, price: prod.price, productId: prod.id }
                            : { title: raw, sku: null, productId: null })
                        }
                        className="w-full"
                      />
                    </div>
                    <Input
                      value={String(l.quantity)}
                      onChange={(e) => patchLine(i, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                      inputMode="numeric"
                      className="h-9 w-12 text-center text-sm"
                    />
                    <button
                      onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))}
                      className="rounded-md p-1.5 text-muted hover:bg-status-cancelled-bg hover:text-status-cancelled"
                      aria-label="Retirer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {lines.length === 0 && (
                  <p className="text-[11px] text-muted">Aucun produit dans ce panier.</p>
                )}
              </div>

              <p className="mt-2 text-[11px] text-muted">
                Prix, offres et frais de livraison sont calculés en Confirmation.
              </p>
            </div>
          </div>

          {/* Droite : l'appel */}
          <div className="space-y-4 border-t border-border px-5 py-4 md:w-1/2 md:overflow-y-auto md:border-t-0">
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                Appel de confirmation
              </p>
              <div className="flex gap-2">
                {phones.length > 1 && (
                  <div className="flex gap-1.5">
                    {phones.map((p, i) => (
                      <button
                        key={p}
                        onClick={() => setPhone(p)}
                        className={cn(
                          "rounded-md px-2 text-[11px] font-medium",
                          phone === p ? "bg-primary text-white" : "bg-surface-sunken text-muted",
                        )}
                      >
                        Tel {i + 1}
                      </button>
                    ))}
                  </div>
                )}
                <a
                  href={`tel:${phone}`}
                  className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md bg-primary text-xs font-semibold text-white"
                >
                  <Phone className="h-3.5 w-3.5" /> Appeler {phone}
                </a>
              </div>
            </div>

            {attempts.length > 0 && (
              <div className="space-y-1.5">
                {attempts.map((a, i) => {
                  const meta = CALL_RESULTS.find((r) => r.key === a.result);
                  return (
                    <div key={a.id ?? i} className="rounded-lg bg-surface-sunken px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium">Tentative {i + 1} — {a.phone}</span>
                        <span className="text-xs font-medium text-muted">{meta?.label ?? a.result}</span>
                      </div>
                      {a.reason && (
                        <p className="text-[11px] font-medium text-status-cancelled">Raison : {a.reason}</p>
                      )}
                      <p className="text-[11px] text-muted">
                        {new Date(a.date).toLocaleString("fr-FR")}
                        {a.note ? ` — ${a.note}` : ""}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Résultat</p>
              <div className="space-y-1.5">
                {CALL_RESULTS.map((r) => {
                  const Icon = r.icon;
                  const on = result === r.key;
                  return (
                    <button
                      key={r.key}
                      onClick={() => setResult(r.key)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
                        on ? r.tone : "border-border text-muted hover:bg-surface-sunken",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{r.label}</span>
                        <span className="block text-[11px] text-muted">{r.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {result === "ANSWERED_REFUSED" && (
              <div>
                <label className={field}>Raison du refus</label>
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Prix trop élevé, délai trop long..."
                  className="h-9 text-sm"
                />
              </div>
            )}

            <div>
              <label className={field}>Note d'appel</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="Rappeler demain matin..."
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm focus-visible:outline-none"
              />
            </div>

            {confirmed && (
              <p className="rounded-lg bg-status-delivered-bg px-3 py-2 text-xs text-status-delivered">
                La commande part en Confirmation, déjà appelée, avec ce que vous avez saisi à gauche.
              </p>
            )}
          </div>
        </div>

        {error && <p className="shrink-0 px-5 pb-1 text-xs text-status-cancelled">{error}</p>}

        <div className="flex shrink-0 gap-2 border-t border-border px-5 py-3.5">
          <Button variant="secondary" className="md:w-32" onClick={onClose}>
            Fermer
          </Button>
          <Button className="flex-1" disabled={!result || saving} onClick={save}>
            {saving
              ? "Enregistrement..."
              : confirmed
              ? "Confirmer et envoyer en Confirmation"
              : "Enregistrer la tentative"}
          </Button>
        </div>
      </div>
    </div>
  );
}
export default function AbandonsPage() {
  return (
    <RouteGuard>
      <AbandonsContent />
    </RouteGuard>
  );
}