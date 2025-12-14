import React, { useMemo, useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Receipt,
  Layers,
  BarChart2,
  Plus,
  Trash2,
  Save,
  Factory,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

/**
 * FIFO Inventory Management — React (JavaScript)
 * -------------------------------------------------
 * This is a JS-only version so it runs without TypeScript tooling.
 * I've added clear comments where you'd add TypeScript (marked with [TS]).
 * You can search the file for "[TS]" when you want to migrate later.
 */

// ------------------------- [TS] Suggested Types (commented) -------------------------
// [TS] type Product = { sku: string; name: string; category?: string; reorderPoint?: number };
// [TS] type Batch = { id: string; date: string; qty: number; unitCost: number };
// [TS] type Fulfillment = { batchId: string; qty: number; unitCost: number };
// [TS] type PurchaseTxn = { id: string; kind: "purchase"; date: string; sku: string; qty: number; unitCost: number; note?: string };
// [TS] type SaleTxn = { id: string; kind: "sale"; date: string; sku: string; qty: number; unitPrice: number; cogs: number; grossProfit: number; fulfillments: Fulfillment[]; note?: string };
// [TS] type Txn = PurchaseTxn | SaleTxn;
// [TS] type InventoryMap = Record<string, Batch[]>;
// [TS] interface AppState { products: Product[]; inventory: InventoryMap; txns: Txn[]; settings: { currency: string } }

// ------------------------- Utilities -------------------------
const currency = (v, ccy = "USD") =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: ccy }).format(v);
const formatDate = (iso) => new Date(iso).toLocaleDateString();
const uid = () => Math.random().toString(36).slice(2, 10);
const LS_KEY = "fifo-demo-state-v1-js";

// ------------------------- Demo Seed -------------------------
const demoProducts = [
  { sku: "TEA-100", name: "Green Tea 100g", category: "Beverages", reorderPoint: 20 },
  { sku: "MUG-PLY", name: "Ceramic Mug – Playful", category: "Merch", reorderPoint: 15 },
  { sku: "BN-ALM", name: "Almond Biscotti", category: "Snacks", reorderPoint: 25 },
];

const seedState = {
  products: demoProducts,
  inventory: {
    "TEA-100": [
      { id: uid(), date: new Date().toISOString(), qty: 40, unitCost: 2.1 },
      { id: uid(), date: new Date().toISOString(), qty: 30, unitCost: 2.4 },
    ],
    "MUG-PLY": [{ id: uid(), date: new Date().toISOString(), qty: 50, unitCost: 3.6 }],
    "BN-ALM": [{ id: uid(), date: new Date().toISOString(), qty: 25, unitCost: 1.2 }],
  },
  txns: [],
  settings: { currency: "USD" },
};

// ------------------------- Core FIFO Engine -------------------------
function addPurchase(state, sku, qty, unitCost, dateISO, note) {
  const inv = { ...state.inventory };
  const queue = [...(inv[sku] || [])];
  queue.push({ id: uid(), date: dateISO, qty, unitCost });
  inv[sku] = queue.sort((a, b) => new Date(a.date) - new Date(b.date));

  const txn = { id: uid(), kind: "purchase", date: dateISO, sku, qty, unitCost, note };
  return { ...state, inventory: inv, txns: [txn, ...state.txns] };
}

function addSale(state, sku, qty, unitPrice, dateISO, note) {
  const inv = { ...state.inventory };
  const queue = [...(inv[sku] || [])];

  let remaining = qty;
  const fulfillments = [];
  let cogs = 0;

  while (remaining > 0 && queue.length > 0) {
    const batch = { ...queue[0] };
    const used = Math.min(remaining, batch.qty);
    batch.qty -= used;
    remaining -= used;
    cogs += used * batch.unitCost;
    fulfillments.push({ batchId: batch.id, qty: used, unitCost: batch.unitCost });

    if (batch.qty === 0) queue.shift();
    else queue[0] = batch;
  }

  if (remaining > 0) throw new Error(`Insufficient stock for ${sku}. Short by ${remaining} units.`);

  inv[sku] = queue;
  const revenue = unitPrice * qty;
  const grossProfit = revenue - cogs;
  const txn = { id: uid(), kind: "sale", date: dateISO, sku, qty, unitPrice, cogs, grossProfit, fulfillments, note };

  return { ...state, inventory: inv, txns: [txn, ...state.txns] };
}

// ------------------------- Derived Metrics -------------------------
function stockOnHand(inv, sku) {
  return (inv[sku] || []).reduce((s, b) => s + b.qty, 0);
}

function averageUnitCost(inv, sku) {
  const batches = inv[sku] || [];
  const totalQty = batches.reduce((s, b) => s + b.qty, 0);
  const totalCost = batches.reduce((s, b) => s + b.qty * b.unitCost, 0);
  return totalQty ? totalCost / totalQty : 0;
}

function inventoryValuation(inv) {
  return Object.values(inv).reduce(
    (sum, batches) => sum + batches.reduce((s, b) => s + b.qty * b.unitCost, 0),
    0
  );
}

// ------------------------- Reusable UI -------------------------
const StatCard = ({ title, value, icon: Icon }) => (
  <Card className="rounded-2xl shadow-sm">
    <CardContent className="flex items-center gap-4 p-6">
      <div className="rounded-2xl p-3 bg-muted">
        <Icon className="size-6" />
      </div>
      <div>
        <div className="text-sm text-muted-foreground">{title}</div>
        <div className="text-2xl font-semibold">{value}</div>
      </div>
    </CardContent>
  </Card>
);

const Section = ({ title, children }) => (
  <section className="space-y-4">
    <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
    {children}
  </section>
);

const Sidebar = ({ current, onSelect }) => {
  const items = [
    { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { key: "products", label: "Products", icon: Package },
    { key: "purchases", label: "Purchases", icon: Factory },
    { key: "sales", label: "Sales", icon: ShoppingCart },
    { key: "inventory", label: "Inventory", icon: Layers },
    { key: "reports", label: "Reports", icon: BarChart2 },
  ];
  return (
    <aside className="w-60 border-r bg-background/60 backdrop-blur p-4 hidden md:block">
      <div className="text-lg font-semibold mb-6">FIFO Inventory</div>
      <nav className="space-y-1">
        {items.map((it) => (
          <button
            key={it.key}
            onClick={() => onSelect(it.key)}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-muted ${
              current === it.key ? "bg-muted" : ""
            }`}
          >
            <it.icon className="size-4" />
            <span>{it.label}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
};

const Topbar = ({ onSave, onReset }) => (
  <div className="flex items-center justify-between border-b p-3 sticky top-0 bg-background/80 backdrop-blur z-10">
    <div className="flex items-center gap-2">
      <span className="text-lg font-semibold">Stock Management System</span>
      
    </div>
    <div className="flex items-center gap-2">
      <Button variant="secondary" onClick={onReset}>
        <Trash2 className="mr-2 size-4" /> Reset
      </Button>
      <Button onClick={onSave}>
        <Save className="mr-2 size-4" /> Save
      </Button>
    </div>
  </div>
);

// ------------------------- Views -------------------------
const ProductsView = ({ state, setState }) => {
  const [form, setForm] = useState({ sku: "", name: "", category: "", reorderPoint: 10 });

  const addProduct = () => {
    if (!form.sku || !form.name) return;
    if (state.products.some((p) => p.sku === form.sku)) return alert("SKU already exists");
    const next = {
      sku: form.sku.trim().toUpperCase(),
      name: form.name.trim(),
      category: form.category.trim() || undefined,
      reorderPoint: Number(form.reorderPoint) || undefined,
    };
    setState({ ...state, products: [next, ...state.products] });
    setForm({ sku: "", name: "", category: "", reorderPoint: 10 });
  };

  const remove = (sku) => {
    if (!confirm(`Delete ${sku}? This will not remove inventory or history.`)) return;
    setState({ ...state, products: state.products.filter((p) => p.sku !== sku) });
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>Add Product</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3">
            <Label>SKU</Label>
            <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="TEA-100" />
          </div>
          <div className="grid gap-3">
            <Label>Name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Green Tea 100g" />
          </div>
          <div className="grid gap-3">
            <Label>Category</Label>
            <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Beverages" />
          </div>
          <div className="grid gap-3">
            <Label>Reorder point</Label>
            <Input
              type="number"
              value={form.reorderPoint}
              onChange={(e) => setForm({ ...form, reorderPoint: Number(e.target.value) })}
            />
          </div>
          <Button onClick={addProduct}>
            <Plus className="mr-2 size-4" /> Add
          </Button>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>Catalog</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Reorder</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.products.map((p) => (
                <TableRow key={p.sku}>
                  <TableCell className="font-mono">{p.sku}</TableCell>
                  <TableCell>{p.name}</TableCell>
                  <TableCell>{p.category || "—"}</TableCell>
                  <TableCell>{p.reorderPoint ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="secondary" onClick={() => remove(p.sku)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

const PurchasesView = ({ state, setState }) => {
  const [form, setForm] = useState({
    sku: state.products[0]?.sku || "",
    qty: 0,
    unitCost: 0,
    date: new Date().toISOString().slice(0, 10),
    note: "",
  });

  const onAdd = () => {
    try {
      const iso = new Date(form.date).toISOString();
      const next = addPurchase(state, form.sku, Number(form.qty), Number(form.unitCost), iso, form.note);
      setState(next);
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle>Record Purchase</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-5">
        <div className="grid gap-2 md:col-span-2">
          <Label>Product</Label>
          <select className="h-10 rounded-md border px-3" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })}>
            {state.products.map((p) => (
              <option key={p.sku} value={p.sku}>
                {p.sku} — {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label>Qty</Label>
          <Input type="number" value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} />
        </div>
        <div className="grid gap-2">
          <Label>Unit Cost</Label>
          <Input type="number" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: Number(e.target.value) })} />
        </div>
        <div className="grid gap-2">
          <Label>Date</Label>
          <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </div>
        <div className="grid gap-2 md:col-span-5">
          <Label>Note</Label>
          <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Supplier, PO#, etc." />
        </div>
        <div className="md:col-span-5">
          <Button onClick={onAdd}>
            <Plus className="mr-2 size-4" /> Add Purchase
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

const SalesView = ({ state, setState }) => {
  const [form, setForm] = useState({
    sku: state.products[0]?.sku || "",
    qty: 1,
    unitPrice: 5,
    date: new Date().toISOString().slice(0, 10),
    note: "",
  });
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    try {
      setError(null);
      const queue = [...(state.inventory[form.sku] || [])].map((b) => ({ ...b }));
      let remaining = Number(form.qty);
      const breakdown = [];
      while (remaining > 0 && queue.length > 0) {
        const batch = queue[0];
        const used = Math.min(remaining, batch.qty);
        breakdown.push({ batchId: batch.id, qty: used, unitCost: batch.unitCost });
        remaining -= used;
        batch.qty -= used;
        if (batch.qty === 0) queue.shift();
      }
      if (remaining > 0) throw new Error(`Insufficient stock, short by ${remaining}`);
      setPreview(breakdown);
    } catch (e) {
      setPreview(null);
      setError(e.message);
    }
  }, [form, state.inventory]);

  const onSell = () => {
    try {
      const iso = new Date(form.date).toISOString();
      const next = addSale(state, form.sku, Number(form.qty), Number(form.unitPrice), iso, form.note);
      setState(next);
    } catch (e) {
      alert(e.message);
    }
  };

  const soh = stockOnHand(state.inventory, form.sku);

  return (
    <div className="grid gap-6">
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>Create Sale</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-5">
          <div className="grid gap-2 md:col-span-2">
            <Label>Product</Label>
            <select className="h-10 rounded-md border px-3" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })}>
              {state.products.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.sku} — {p.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">On hand: {soh}</p>
          </div>
          <div className="grid gap-2">
            <Label>Qty</Label>
            <Input type="number" value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} />
          </div>
          <div className="grid gap-2">
            <Label>Unit Price</Label>
            <Input type="number" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })} />
          </div>
          <div className="grid gap-2">
            <Label>Date</Label>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div className="grid gap-2 md:col-span-5">
            <Label>Note</Label>
            <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Invoice #, customer, etc." />
          </div>
          <div className="md:col-span-5">
            <Button onClick={onSell}>
              <Plus className="mr-2 size-4" /> Create Sale
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>FIFO Breakdown Preview</CardTitle>
        </CardHeader>
        <CardContent>
          {error && <p className="text-sm text-destructive">{error}</p>}
          {!error && !preview && <p className="text-sm text-muted-foreground">Adjust quantity to see batch consumption.</p>}
          {!error && preview && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Batch</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit Cost</TableHead>
                  <TableHead className="text-right">Line COGS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.map((f) => (
                  <TableRow key={f.batchId}>
                    <TableCell className="font-mono text-xs">{f.batchId.slice(0, 6)}</TableCell>
                    <TableCell>
                      {formatDate(
                        (state.inventory[form.sku] || []).find((b) => b.id === f.batchId)?.date || new Date().toISOString()
                      )}
                    </TableCell>
                    <TableCell className="text-right">{f.qty}</TableCell>
                    <TableCell className="text-right">{currency(f.unitCost, state.settings.currency)}</TableCell>
                    <TableCell className="text-right">{currency(f.qty * f.unitCost, state.settings.currency)}</TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell colSpan={4} className="text-right font-medium">
                    Estimated COGS
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {currency(
                      preview.reduce((s, f) => s + f.qty * f.unitCost, 0),
                      state.settings.currency
                    )}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

const InventoryView = ({ state }) => (
  <Card className="rounded-2xl">
    <CardHeader>
      <CardTitle>Stock by Product</CardTitle>
    </CardHeader>
    <CardContent>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>SKU</TableHead>
            <TableHead>Product</TableHead>
            <TableHead className="text-right">On Hand</TableHead>
            <TableHead className="text-right">Avg Cost</TableHead>
            <TableHead className="text-right">Value @ Cost</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {state.products.map((p) => {
            const soh = stockOnHand(state.inventory, p.sku);
            const avg = averageUnitCost(state.inventory, p.sku);
            return (
              <TableRow key={p.sku}>
                <TableCell className="font-mono">{p.sku}</TableCell>
                <TableCell>{p.name}</TableCell>
                <TableCell className="text-right">{soh}</TableCell>
                <TableCell className="text-right">{currency(avg, state.settings.currency)}</TableCell>
                <TableCell className="text-right">{currency(soh * avg, state.settings.currency)}</TableCell>
              </TableRow>
            );
          })}
          <TableRow>
            <TableCell colSpan={4} className="text-right font-medium">
              Total Inventory Value
            </TableCell>
            <TableCell className="text-right font-semibold">{currency(inventoryValuation(state.inventory), state.settings.currency)}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </CardContent>
  </Card>
);

const ReportsView = ({ state }) => {
  const periodTxns = state.txns;
  const totals = useMemo(() => {
    let revenue = 0,
      cogs = 0,
      gross = 0;
    for (const t of periodTxns) {
      if (t.kind === "sale") {
        revenue += t.unitPrice * t.qty;
        cogs += t.cogs;
        gross += t.grossProfit;
      }
    }
    return { revenue, cogs, gross };
  }, [periodTxns]);

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard title="Period Revenue" value={currency(totals.revenue, state.settings.currency)} icon={Receipt} />
        <StatCard title="Period COGS" value={currency(totals.cogs, state.settings.currency)} icon={Layers} />
        <StatCard title="Gross Profit" value={currency(totals.gross, state.settings.currency)} icon={BarChart2} />
      </div>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Price/Cost</TableHead>
                <TableHead className="text-right">COGS</TableHead>
                <TableHead className="text-right">Gross Profit</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.txns.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <Badge variant={t.kind === "sale" ? "default" : "secondary"}>{t.kind.toUpperCase()}</Badge>
                  </TableCell>
                  <TableCell>{formatDate(t.date)}</TableCell>
                  <TableCell className="font-mono">{t.sku}</TableCell>
                  {t.kind === "sale" ? (
                    <>
                      <TableCell className="text-right">{t.qty}</TableCell>
                      <TableCell className="text-right">{currency(t.unitPrice, state.settings.currency)}</TableCell>
                      <TableCell className="text-right">{currency(t.cogs, state.settings.currency)}</TableCell>
                      <TableCell className="text-right">{currency(t.grossProfit, state.settings.currency)}</TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell className="text-right">{t.qty}</TableCell>
                      <TableCell className="text-right">{currency(t.unitCost, state.settings.currency)}</TableCell>
                      <TableCell className="text-right">—</TableCell>
                      <TableCell className="text-right">—</TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

const Dashboard = ({ state }) => {
  const totalSKUs = state.products.length;
  const totalValue = inventoryValuation(state.inventory);
  const lowStock = state.products.filter((p) => stockOnHand(state.inventory, p.sku) <= (p.reorderPoint ?? 0));
  const recentSales = state.txns.filter((t) => t.kind === "sale").slice(0, 5);

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard title="Total SKUs" value={`${totalSKUs}`} icon={Package} />
        <StatCard title="Inventory Value" value={currency(totalValue, state.settings.currency)} icon={Layers} />
        <StatCard title="Recent Sales" value={`${recentSales.length}`} icon={ShoppingCart} />
      </div>

      <Section title="Low Stock Alerts">
        {lowStock.length === 0 ? (
          <p className="text-sm text-muted-foreground">All good! No products at or below reorder point.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {lowStock.map((p) => (
              <Card key={p.sku} className="rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-base">
                    {p.name} <span className="font-mono text-xs text-muted-foreground">({p.sku})</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between">
                  <div className="text-sm">On hand</div>
                  <div className="text-lg font-semibold">{stockOnHand(state.inventory, p.sku)}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </Section>

      <Section title="Recent Sales (last 5)">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead className="text-right">COGS</TableHead>
              <TableHead className="text-right">Gross</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recentSales.map((s) => (
              <TableRow key={s.id}>
                <TableCell>{formatDate(s.date)}</TableCell>
                <TableCell className="font-mono">{s.sku}</TableCell>
                <TableCell className="text-right">{s.qty}</TableCell>
                <TableCell className="text-right">{currency(s.unitPrice * s.qty, state.settings.currency)}</TableCell>
                <TableCell className="text-right">{currency(s.cogs, state.settings.currency)}</TableCell>
                <TableCell className="text-right">{currency(s.grossProfit, state.settings.currency)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
    </div>
  );
};

// ------------------------- Main App -------------------------
export default function App() {
  const [active, setActive] = useState("dashboard");
  const [state, setState] = useState(() => {
    const raw = localStorage.getItem(LS_KEY);
    try {
      return raw ? JSON.parse(raw) : seedState;
    } catch {
      return seedState;
    }
  });

  const save = () => localStorage.setItem(LS_KEY, JSON.stringify(state));
  const reset = () => {
    if (confirm("Reset demo data?")) {
      localStorage.removeItem(LS_KEY);
      setState(seedState);
    }
  };

  useEffect(() => {
    /* [TS] you could declare state as AppState here for autos */
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <Topbar onSave={save} onReset={reset} />
      <div className="mx-auto max-w-7xl grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-0">
        <Sidebar current={active} onSelect={setActive} />
        <main className="p-4 md:p-8 space-y-8">
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            {active === "dashboard" && <Dashboard state={state} />}
            {active === "products" && <ProductsView state={state} setState={setState} />}
            {active === "purchases" && <PurchasesView state={state} setState={setState} />}
            {active === "sales" && <SalesView state={state} setState={setState} />}
            {active === "inventory" && <InventoryView state={state} />}
            {active === "reports" && <ReportsView state={state} />}
          </motion.div>

          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle>Settings</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-4">
              <div className="grid gap-2">
                <Label>Currency</Label>
                <select
                  className="h-10 rounded-md border px-3"
                  value={state.settings.currency}
                  onChange={(e) => setState({ ...state, settings: { ...state.settings, currency: e.target.value } })}
                >
                  {["USD", "EUR", "GBP", "PKR", "AED", "CAD", "AUD", "INR"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3 text-sm text-muted-foreground self-end">
                Currency is used for display only; costs and prices are stored as numbers.
              </div>
            </CardContent>
          </Card>

          
        </main>
      </div>
    </div>
  );
}
