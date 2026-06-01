const BASE = "http://localhost:8080";

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const json = { "Content-Type": "application/json" };

// ── Public ──────────────────────────────────────────────────────────────────
export const getProducts = (category = "") =>
  request(`/products${category ? `?category=${category}` : ""}`);

export const getProduct = (id) => request(`/products/${id}`);

// ── Auth ────────────────────────────────────────────────────────────────────
export const login = (email, password) =>
  request("/auth/login", { method: "POST", headers: json, body: JSON.stringify({ email, password }) });

export const register = (email, password) =>
  request("/auth/register", { method: "POST", headers: json, body: JSON.stringify({ email, password }) });

// ── User ────────────────────────────────────────────────────────────────────
export const placeOrder = (items, token) =>
  request("/orders", { method: "POST", headers: { ...json, ...auth(token) }, body: JSON.stringify({ items }) });

export const getMyOrders = (token) =>
  request("/orders/my", { headers: auth(token) });

// ── Owner: products ─────────────────────────────────────────────────────────
export const getOwnerStock = (token) =>
  request("/owner/stock", { headers: auth(token) });

export const createProduct = (product, token) =>
  request("/products", { method: "POST", headers: { ...json, ...auth(token) }, body: JSON.stringify(product) });

export const updateProduct = (id, product, token) =>
  request(`/products/${id}`, { method: "PUT", headers: { ...json, ...auth(token) }, body: JSON.stringify(product) });

export const deleteProduct = (id, token) =>
  request(`/products/${id}`, { method: "DELETE", headers: auth(token) });

export const updateStock = (productId, variantId, stockQuantity, token) =>
  request(`/products/${productId}/stock`, {
    method: "PATCH",
    headers: { ...json, ...auth(token) },
    body: JSON.stringify({ variant_id: variantId, stock_quantity: stockQuantity }),
  });

// ── Owner: orders ───────────────────────────────────────────────────────────
export const getOwnerOrders = (token) =>
  request("/owner/orders", { headers: auth(token) });

export const updateOrderStatus = (orderId, status, token) =>
  request(`/orders/${orderId}/status`, {
    method: "PATCH",
    headers: { ...json, ...auth(token) },
    body: JSON.stringify({ status }),
  });
