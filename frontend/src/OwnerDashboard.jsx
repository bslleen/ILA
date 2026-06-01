import { useState, useEffect, useCallback } from "react";
import {
  getOwnerStock, getOwnerOrders,
  createProduct, updateProduct, deleteProduct,
  updateStock, updateOrderStatus,
} from "./api.js";

const CATEGORIES = ["PANTS", "DRESSES", "JACKETS", "KNITWEAR", "ACCESSORIES", "TOPS", "SKIRTS"];
const ALL_SIZES  = ["XS", "S", "M", "L", "XL", "ONE SIZE"];
const COLORS     = ["BLACK", "WHITE", "IVORY", "CREAM", "ECRU", "SAND", "CAMEL", "TAN", "BROWN",
                    "OLIVE", "CHARCOAL", "BLUSH", "BURGUNDY"];
const STATUSES   = ["pending", "confirmed", "shipped", "delivered", "cancelled"];

const STATUS_COLOR = {
  pending:   { bg: "#fef3cd", color: "#856404" },
  confirmed: { bg: "#d1edde", color: "#0f5132" },
  shipped:   { bg: "#cfe2ff", color: "#084298" },
  delivered: { bg: "#d1edde", color: "#0f5132" },
  cancelled: { bg: "#f8d7da", color: "#842029" },
};

const emptyForm = {
  name: "", description: "", category: "PANTS", price: "",
  images: ["", ""],
  sizes: ["XS", "S", "M", "L"],
  variants: [{ color: "BLACK", stock_quantity: 0 }],
};

// ── tiny helpers ─────────────────────────────────────────────────────────────
const Sans  = ({ children, style, ...rest }) => <span style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", ...style }} {...rest}>{children}</span>;
const Label = ({ children }) => <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase", color: "#888", marginBottom: 8 }}>{children}</p>;
const Input = ({ style, ...rest }) => (
  <input style={{ border: "0.5px solid #ccc", padding: "10px 12px", fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 12, outline: "none", background: "#fff", width: "100%", boxSizing: "border-box", ...style }} {...rest} />
);
const Select = ({ style, children, ...rest }) => (
  <select style={{ border: "0.5px solid #ccc", padding: "10px 12px", fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 12, outline: "none", background: "#fff", width: "100%", boxSizing: "border-box", cursor: "pointer", ...style }} {...rest}>{children}</select>
);
const Btn = ({ children, variant = "dark", style, ...rest }) => (
  <button style={{
    fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, letterSpacing: "0.15em",
    textTransform: "uppercase", cursor: "pointer", padding: "10px 20px",
    background: variant === "dark" ? "#1a1a1a" : variant === "danger" ? "#c0392b" : variant === "outline" ? "transparent" : "#fff",
    color: variant === "outline" ? "#1a1a1a" : "#fff",
    border: variant === "outline" ? "0.5px solid #ccc" : "none",
    transition: "opacity 0.2s", ...style
  }} {...rest}>{children}</button>
);

export default function OwnerDashboard({ token, onBack }) {
  const [tab, setTab]         = useState("products");
  const [products, setProducts] = useState([]);
  const [orders, setOrders]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");

  // product form
  const [showForm, setShowForm]       = useState(false);
  const [editingId, setEditingId]     = useState(null);
  const [form, setForm]               = useState(emptyForm);
  const [formError, setFormError]     = useState("");
  const [formLoading, setFormLoading] = useState(false);

  // stock inline edit
  const [stockEdits, setStockEdits]   = useState({});   // {variantId: qty}
  const [stockSaving, setStockSaving] = useState({});

  // ── load data ──────────────────────────────────────────────────────────────
  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getOwnerStock(token);
      setProducts(data || []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [token]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getOwnerOrders(token);
      setOrders(data || []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => {
    if (tab === "products" || tab === "stock") loadProducts();
    if (tab === "orders") loadOrders();
  }, [tab, loadProducts, loadOrders]);

  // ── stats ──────────────────────────────────────────────────────────────────
  const totalUnits = products.reduce((s, p) => s + p.variants.reduce((a, v) => a + v.stock_quantity, 0), 0);
  const lowStockCount = products.filter((p) => p.variants.some((v) => v.stock_quantity <= 4)).length;
  const totalValue = products.reduce((s, p) => s + p.variants.reduce((a, v) => a + v.stock_quantity, 0) * p.price, 0);
  const pendingOrders = orders.filter((o) => o.status === "pending").length;

  // ── product form helpers ───────────────────────────────────────────────────
  function openAdd() {
    setForm(emptyForm);
    setEditingId(null);
    setFormError("");
    setShowForm(true);
  }

  function openEdit(p) {
    setForm({
      name: p.name,
      description: p.description,
      category: p.category,
      price: String(p.price),
      images: [p.images[0] || "", p.images[1] || ""],
      sizes: p.sizes || ["XS", "S", "M", "L"],
      variants: p.variants.map((v) => ({ id: v.id, color: v.color, stock_quantity: v.stock_quantity })),
    });
    setEditingId(p.id);
    setFormError("");
    setShowForm(true);
  }

  function toggleSize(size) {
    setForm((f) => ({
      ...f,
      sizes: f.sizes.includes(size) ? f.sizes.filter((s) => s !== size) : [...f.sizes, size],
    }));
  }

  function setVariant(i, field, value) {
    setForm((f) => {
      const variants = [...f.variants];
      variants[i] = { ...variants[i], [field]: field === "stock_quantity" ? Number(value) : value };
      return { ...f, variants };
    });
  }

  function addVariant() {
    setForm((f) => ({ ...f, variants: [...f.variants, { color: "BLACK", stock_quantity: 0 }] }));
  }

  function removeVariant(i) {
    setForm((f) => ({ ...f, variants: f.variants.filter((_, idx) => idx !== i) }));
  }

  async function submitForm(e) {
    e.preventDefault();
    setFormError("");
    if (!form.name.trim()) { setFormError("Name is required"); return; }
    if (!form.price || Number(form.price) <= 0) { setFormError("Price must be greater than 0"); return; }
    if (form.sizes.length === 0) { setFormError("Select at least one size"); return; }
    if (form.variants.length === 0) { setFormError("Add at least one color variant"); return; }

    const payload = {
      name: form.name.trim(),
      description: form.description,
      category: form.category,
      price: Number(form.price),
      images: form.images.filter(Boolean),
      sizes: form.sizes,
      variants: form.variants.map((v) => ({ color: v.color, stock_quantity: Number(v.stock_quantity) })),
    };

    setFormLoading(true);
    try {
      if (editingId) {
        await updateProduct(editingId, payload, token);
      } else {
        await createProduct(payload, token);
      }
      setShowForm(false);
      loadProducts();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete(id, name) {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await deleteProduct(id, token);
      loadProducts();
    } catch (err) { alert(err.message); }
  }

  // ── stock inline save ──────────────────────────────────────────────────────
  async function saveStock(productId, variantId) {
    const qty = stockEdits[variantId];
    if (qty === undefined) return;
    setStockSaving((s) => ({ ...s, [variantId]: true }));
    try {
      await updateStock(productId, variantId, Number(qty), token);
      setStockEdits((s) => { const n = { ...s }; delete n[variantId]; return n; });
      loadProducts();
    } catch (err) { alert(err.message); }
    finally { setStockSaving((s) => ({ ...s, [variantId]: false })); }
  }

  // ── order status ───────────────────────────────────────────────────────────
  async function changeStatus(orderId, status) {
    try {
      await updateOrderStatus(orderId, status, token);
      setOrders((prev) => prev.map((o) => o.id === orderId ? { ...o, status } : o));
    } catch (err) { alert(err.message); }
  }

  // ── shared layout ──────────────────────────────────────────────────────────
  const tabStyle = (t) => ({
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
    fontSize: 11,
    letterSpacing: "0.15em",
    textTransform: "uppercase",
    background: "none",
    border: "none",
    cursor: "pointer",
    padding: "14px 0",
    color: tab === t ? "#1a1a1a" : "#999",
    borderBottom: `1.5px solid ${tab === t ? "#1a1a1a" : "transparent"}`,
    marginRight: 32,
    transition: "all 0.2s",
  });

  return (
    <div className="min-h-screen" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", background: "#f5f4f1", color: "#1a1a1a" }}>

      {/* ── TOP BAR ── */}
      <div className="flex items-center justify-between px-6 md:px-10 h-[52px] border-b" style={{ background: "#1a1a1a", borderColor: "#333" }}>
        <Sans style={{ fontSize: 9, letterSpacing: "0.25em", color: "#888", textTransform: "uppercase" }}>OWNER DASHBOARD</Sans>
        <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 20, fontWeight: 300, letterSpacing: "0.35em", color: "#fff", cursor: "pointer" }} onClick={onBack}>ILA</span>
        <button onClick={onBack} style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, letterSpacing: "0.15em", textTransform: "uppercase", background: "none", border: "0.5px solid #444", color: "#888", padding: "6px 16px", cursor: "pointer" }}>
          ← BACK TO SHOP
        </button>
      </div>

      <div className="px-6 md:px-10 py-8">

        {/* ── STATS ROW ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "PRODUCTS", value: products.length },
            { label: "TOTAL UNITS", value: totalUnits },
            { label: "LOW STOCK", value: lowStockCount, warn: lowStockCount > 0 },
            { label: "PENDING ORDERS", value: pendingOrders, warn: pendingOrders > 0 },
          ].map((s) => (
            <div key={s.label} style={{ background: "#fff", border: "0.5px solid #e0ddd8", padding: "20px 24px" }}>
              <Sans style={{ fontSize: 9, letterSpacing: "0.15em", color: "#999", textTransform: "uppercase", display: "block", marginBottom: 8 }}>{s.label}</Sans>
              <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 36, fontWeight: 400, color: s.warn ? "#c9963a" : "#1a1a1a" }}>{s.value}</span>
            </div>
          ))}
        </div>

        {/* ── TABS ── */}
        <div style={{ borderBottom: "0.5px solid #e0ddd8", marginBottom: 28 }}>
          {[["products", "Products"], ["stock", "Stock"], ["orders", "Orders"]].map(([key, label]) => (
            <button key={key} style={tabStyle(key)} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>

        {error && <Sans style={{ color: "#c0392b", fontSize: 12, display: "block", marginBottom: 16 }}>{error}</Sans>}
        {loading && <Sans style={{ color: "#999", fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase" }}>Loading…</Sans>}

        {/* ════════════════════════════════════════════════════════════════════
            PRODUCTS TAB
        ════════════════════════════════════════════════════════════════════ */}
        {!loading && tab === "products" && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 28, fontWeight: 300, fontStyle: "italic" }}>
                Collection ({products.length})
              </h2>
              <Btn onClick={openAdd}>+ New Product</Btn>
            </div>

            <div style={{ border: "0.5px solid #e0ddd8", background: "#fff" }}>
              {/* header */}
              <div className="hidden md:grid" style={{ gridTemplateColumns: "60px 1fr 100px 120px 140px 120px", gap: 16, padding: "10px 20px", borderBottom: "0.5px solid #e0ddd8", background: "#f5f4f1" }}>
                {["", "PRODUCT", "CATEGORY", "PRICE", "COLORS / STOCK", ""].map((h, i) => (
                  <Sans key={i} style={{ fontSize: 9, letterSpacing: "0.15em", color: "#888", textTransform: "uppercase" }}>{h}</Sans>
                ))}
              </div>

              {products.length === 0 && (
                <div style={{ padding: "40px 20px", textAlign: "center" }}>
                  <Sans style={{ color: "#bbb", fontSize: 11, letterSpacing: "0.1em" }}>No products yet. Add your first one.</Sans>
                </div>
              )}

              {products.map((p) => (
                <div key={p.id} className="flex flex-col md:grid md:items-center gap-4" style={{ gridTemplateColumns: "60px 1fr 100px 120px 140px 120px", padding: "16px 20px", borderBottom: "0.5px solid #eee" }}>
                  {/* thumb */}
                  <div style={{ width: 52, height: 68, overflow: "hidden", flexShrink: 0 }}>
                    {p.images[0]
                      ? <img src={p.images[0]} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : <div style={{ width: "100%", height: "100%", background: "#f0ede8" }} />}
                  </div>
                  {/* name */}
                  <div>
                    <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, fontWeight: 500, letterSpacing: "0.08em", marginBottom: 4 }}>{p.name}</p>
                    <Sans style={{ fontSize: 10, color: "#999" }}>{(p.sizes || []).join(", ")}</Sans>
                  </div>
                  <Sans style={{ fontSize: 11, color: "#555", display: "block" }}>{p.category}</Sans>
                  <Sans style={{ fontSize: 13, display: "block" }}>{p.price.toLocaleString()} DZD</Sans>
                  {/* variants */}
                  <div className="flex flex-wrap gap-1">
                    {p.variants.map((v) => (
                      <span key={v.id} style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.08em", padding: "3px 7px", background: v.stock_quantity <= 4 ? "#fef3cd" : "#f0ede8", color: v.stock_quantity <= 4 ? "#856404" : "#555" }}>
                        {v.color} {v.stock_quantity}
                      </span>
                    ))}
                  </div>
                  {/* actions */}
                  <div className="flex gap-2">
                    <Btn variant="outline" style={{ padding: "7px 14px", fontSize: 9 }} onClick={() => openEdit(p)}>EDIT</Btn>
                    <Btn variant="danger" style={{ padding: "7px 14px", fontSize: 9 }} onClick={() => handleDelete(p.id, p.name)}>DEL</Btn>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            STOCK TAB
        ════════════════════════════════════════════════════════════════════ */}
        {!loading && tab === "stock" && (
          <div>
            <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 28, fontWeight: 300, fontStyle: "italic", marginBottom: 24 }}>
              Stock Levels
            </h2>
            <div className="flex flex-col gap-4">
              {products.map((p) => (
                <div key={p.id} style={{ background: "#fff", border: "0.5px solid #e0ddd8" }}>
                  <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: "0.5px solid #f0ede8", background: "#faf9f7" }}>
                    <div>
                      <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, fontWeight: 500, letterSpacing: "0.08em" }}>{p.name}</p>
                      <Sans style={{ fontSize: 9, color: "#999", letterSpacing: "0.12em" }}>{p.category} · {p.price.toLocaleString()} DZD</Sans>
                    </div>
                    <Sans style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 22, color: "#1a1a1a" }}>
                      {p.variants.reduce((a, v) => a + v.stock_quantity, 0)} units
                    </Sans>
                  </div>
                  <div className="flex flex-col">
                    {p.variants.map((v) => {
                      const editing = stockEdits[v.id] !== undefined;
                      const currentQty = editing ? stockEdits[v.id] : v.stock_quantity;
                      return (
                        <div key={v.id} className="flex items-center justify-between px-5 py-3" style={{ borderBottom: "0.5px solid #f5f4f1" }}>
                          <div className="flex items-center gap-3">
                            <div style={{ width: 14, height: 14, borderRadius: "50%", background: { BLACK:"#1a1a1a",WHITE:"#f0ede8",IVORY:"#f5f0e8",CAMEL:"#c19a6b",SAND:"#c2b280",OLIVE:"#6b7c4f",CREAM:"#f5f0e3",CHARCOAL:"#36454f",BLUSH:"#f4a7b9",ECRU:"#f0ebe0",BROWN:"#7b4f3a",TAN:"#c49a6c",BURGUNDY:"#800020" }[v.color] || "#999", border: "0.5px solid #ddd" }} />
                            <Sans style={{ fontSize: 11, letterSpacing: "0.08em" }}>{v.color}</Sans>
                          </div>
                          <div className="flex items-center gap-2">
                            {v.stock_quantity <= 4 && !editing && (
                              <span style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, padding: "2px 8px", background: "#fef3cd", color: "#856404" }}>LOW</span>
                            )}
                            <input
                              type="number" min="0"
                              value={currentQty}
                              onChange={(e) => setStockEdits((s) => ({ ...s, [v.id]: e.target.value }))}
                              style={{ width: 72, border: editing ? "0.5px solid #1a1a1a" : "0.5px solid #ddd", padding: "6px 10px", fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 12, textAlign: "center", outline: "none", background: editing ? "#fff" : "#f9f9f9" }}
                            />
                            {editing && (
                              <Btn style={{ padding: "7px 14px", fontSize: 9 }} disabled={stockSaving[v.id]}
                                onClick={() => saveStock(p.id, v.id)}>
                                {stockSaving[v.id] ? "…" : "SAVE"}
                              </Btn>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            ORDERS TAB
        ════════════════════════════════════════════════════════════════════ */}
        {!loading && tab === "orders" && (
          <div>
            <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 28, fontWeight: 300, fontStyle: "italic", marginBottom: 24 }}>
              Orders ({orders.length})
            </h2>

            {orders.length === 0 && (
              <Sans style={{ color: "#bbb", fontSize: 11, letterSpacing: "0.1em" }}>No orders yet.</Sans>
            )}

            <div className="flex flex-col gap-3">
              {orders.map((o) => {
                const sc = STATUS_COLOR[o.status] || STATUS_COLOR.pending;
                return (
                  <div key={o.id} style={{ background: "#fff", border: "0.5px solid #e0ddd8" }}>
                    {/* order header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4" style={{ borderBottom: "0.5px solid #f0ede8" }}>
                      <div className="flex items-center gap-6">
                        <div>
                          <Sans style={{ fontSize: 9, color: "#aaa", letterSpacing: "0.1em", display: "block", marginBottom: 3 }}>ORDER #{o.id}</Sans>
                          <Sans style={{ fontSize: 12, fontWeight: 500 }}>{o.user_email}</Sans>
                        </div>
                        <div>
                          <Sans style={{ fontSize: 9, color: "#aaa", letterSpacing: "0.1em", display: "block", marginBottom: 3 }}>DATE</Sans>
                          <Sans style={{ fontSize: 11 }}>{new Date(o.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</Sans>
                        </div>
                        <div>
                          <Sans style={{ fontSize: 9, color: "#aaa", letterSpacing: "0.1em", display: "block", marginBottom: 3 }}>TOTAL</Sans>
                          <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 18 }}>{o.total.toLocaleString()} DZD</span>
                        </div>
                      </div>
                      {/* status selector */}
                      <div className="flex items-center gap-3">
                        <span style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.1em", textTransform: "uppercase", padding: "4px 12px", background: sc.bg, color: sc.color }}>
                          {o.status}
                        </span>
                        <select
                          value={o.status}
                          onChange={(e) => changeStatus(o.id, e.target.value)}
                          style={{ border: "0.5px solid #ccc", padding: "7px 10px", fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", outline: "none", cursor: "pointer", background: "#fff" }}
                        >
                          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>
                    {/* order items */}
                    {(o.items || []).map((item) => (
                      <div key={item.id} className="flex items-center justify-between px-5 py-3" style={{ borderBottom: "0.5px solid #f5f4f1" }}>
                        <div className="flex items-center gap-4">
                          <Sans style={{ fontSize: 9, color: "#bbb", letterSpacing: "0.05em" }}>×{item.quantity}</Sans>
                          <div>
                            <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, letterSpacing: "0.06em", marginBottom: 2 }}>{item.product_name}</p>
                            <Sans style={{ fontSize: 9, color: "#aaa", letterSpacing: "0.1em", textTransform: "uppercase" }}>{item.color}</Sans>
                          </div>
                        </div>
                        <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 16, color: "#555" }}>{(item.price * item.quantity).toLocaleString()} DZD</span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════════════════
          PRODUCT FORM MODAL
      ════════════════════════════════════════════════════════════════════ */}
      {showForm && (
        <div className="fixed inset-0 z-[200] flex items-start justify-center overflow-y-auto py-8 px-4" style={{ background: "rgba(0,0,0,0.6)" }} onClick={() => setShowForm(false)}>
          <div style={{ background: "#faf9f7", width: "100%", maxWidth: 640, padding: "40px" }} onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-baseline mb-8">
              <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 28, fontWeight: 300, fontStyle: "italic" }}>
                {editingId ? "Edit Product" : "New Product"}
              </h2>
              <button onClick={() => setShowForm(false)} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: "#888" }}>✕</button>
            </div>

            {formError && <Sans style={{ color: "#c0392b", fontSize: 11, display: "block", marginBottom: 16 }}>{formError}</Sans>}

            <form onSubmit={submitForm} className="flex flex-col gap-5">
              {/* Name */}
              <div>
                <Label>Product Name *</Label>
                <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. SILK WIDE-LEG TROUSERS" required />
              </div>

              {/* Category + Price */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Category *</Label>
                  <Select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </div>
                <div>
                  <Label>Price (DZD) *</Label>
                  <Input type="number" min="1" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} placeholder="8900" required />
                </div>
              </div>

              {/* Description */}
              <div>
                <Label>Description</Label>
                <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Short product description…"
                  style={{ border: "0.5px solid #ccc", padding: "10px 12px", fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 12, outline: "none", background: "#fff", width: "100%", boxSizing: "border-box", resize: "vertical", minHeight: 72 }} />
              </div>

              {/* Images */}
              <div>
                <Label>Image URLs (max 2)</Label>
                <div className="flex flex-col gap-2">
                  {form.images.map((img, i) => (
                    <Input key={i} value={img} onChange={(e) => setForm((f) => { const imgs = [...f.images]; imgs[i] = e.target.value; return { ...f, images: imgs }; })} placeholder={`Image ${i + 1} URL`} />
                  ))}
                </div>
              </div>

              {/* Sizes */}
              <div>
                <Label>Available Sizes *</Label>
                <div className="flex flex-wrap gap-2">
                  {ALL_SIZES.map((s) => (
                    <button key={s} type="button" onClick={() => toggleSize(s)}
                      style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, letterSpacing: "0.08em", padding: "7px 14px", border: "0.5px solid", cursor: "pointer", background: form.sizes.includes(s) ? "#1a1a1a" : "transparent", color: form.sizes.includes(s) ? "#fff" : "#555", borderColor: form.sizes.includes(s) ? "#1a1a1a" : "#ccc", transition: "all 0.15s" }}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Variants */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <Label>Color Variants *</Label>
                  <button type="button" onClick={addVariant} style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase", background: "none", border: "none", cursor: "pointer", color: "#555" }}>+ Add Color</button>
                </div>
                <div className="flex flex-col gap-2">
                  {form.variants.map((v, i) => (
                    <div key={i} className="flex gap-2 items-center">
                      <Select value={v.color} onChange={(e) => setVariant(i, "color", e.target.value)} style={{ flex: 1 }}>
                        {COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
                      </Select>
                      <Input type="number" min="0" value={v.stock_quantity} onChange={(e) => setVariant(i, "stock_quantity", e.target.value)} placeholder="Stock" style={{ width: 90 }} />
                      {form.variants.length > 1 && (
                        <button type="button" onClick={() => removeVariant(i)} style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 16, color: "#bbb", background: "none", border: "none", cursor: "pointer", lineHeight: 1 }}>×</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 mt-2">
                <Btn type="submit" disabled={formLoading} style={{ flex: 1, padding: "14px" }}>
                  {formLoading ? "Saving…" : editingId ? "Save Changes" : "Create Product"}
                </Btn>
                <Btn type="button" variant="outline" onClick={() => setShowForm(false)} style={{ padding: "14px 24px" }}>Cancel</Btn>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
