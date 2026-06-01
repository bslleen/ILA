import { useState, useEffect, useRef } from "react";
import About from "./About.jsx";
import OwnerDashboard from "./OwnerDashboard.jsx";
import { getProducts, login, register, placeOrder } from "./api.js";

// ── Transform API product → shape the UI expects ─────────────────────────────
function adaptProduct(p) {
  return {
    ...p,
    colors: (p.variants || []).map((v) => v.color),
    stock: Object.fromEntries((p.variants || []).map((v) => [v.color, v.stock_quantity])),
    sizes: ["XS", "S", "M", "L"],
    img: (p.images || [])[0] || "",
    imgAlt: (p.images || [])[1] || (p.images || [])[0] || "",
  };
}

const categories = ["ALL", "PANTS", "DRESSES", "JACKETS", "KNITWEAR", "ACCESSORIES"];

const heroSlides = [
  {
    img: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1400&q=90",
    quote: "Dressed for the life you are building",
    sub: "NEW COLLECTION — SS 2026",
  },
  {
    img: "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=1400&q=90",
    quote: "Silence speaks louder than volume",
    sub: "EDITORIAL — THE QUIET ONES",
  },
];

const colorMap = {
  BLACK: "#1a1a1a", IVORY: "#f5f0e8", CAMEL: "#c19a6b", SAND: "#c2b280",
  OLIVE: "#6b7c4f", WHITE: "#f0ede8", CREAM: "#f5f0e3", CHARCOAL: "#36454f",
  BLUSH: "#f4a7b9", ECRU: "#f0ebe0", BROWN: "#7b4f3a", TAN: "#c49a6c", BURGUNDY: "#800020",
};

function loadUser() {
  try { return JSON.parse(localStorage.getItem("ila_user")); } catch { return null; }
}

export default function ILA() {
  // ── page / nav ────────────────────────────────────────────────────────────
  const [page, setPage] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);
  function goTo(p) { setPage(p); setMenuOpen(false); window.scrollTo(0, 0); }

  // ── hero ──────────────────────────────────────────────────────────────────
  const [heroIdx, setHeroIdx] = useState(0);
  const timerRef = useRef();
  useEffect(() => {
    timerRef.current = setInterval(() => setHeroIdx((i) => (i + 1) % heroSlides.length), 6000);
    return () => clearInterval(timerRef.current);
  }, []);

  // ── products (from API) ───────────────────────────────────────────────────
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);

  useEffect(() => {
    setProductsLoading(true);
    getProducts()
      .then((data) => setProducts((data || []).map(adaptProduct)))
      .catch(() => setProducts([]))
      .finally(() => setProductsLoading(false));
  }, []);

  // ── shop filters ──────────────────────────────────────────────────────────
  const [filter, setFilter] = useState("ALL");
  const filtered = filter === "ALL" ? products : products.filter((p) => p.category === filter);

  // ── product modal ─────────────────────────────────────────────────────────
  const [selected, setSelected] = useState(null);
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [sizeError, setSizeError] = useState(false);
  const [addedId, setAddedId] = useState(null);
  const [orderError, setOrderError] = useState("");
  const [hoveredId, setHoveredId] = useState(null);

  function openProduct(p) {
    setSelected(p);
    setSelectedColor(p.colors[0]);
    setSelectedSize(null);
    setSizeError(false);
    setOrderError("");
  }

  // ── bag ───────────────────────────────────────────────────────────────────
  const [bagCount, setBagCount] = useState(0);

  // ── auth ──────────────────────────────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState(loadUser);
  const [authView, setAuthView] = useState(null); // null | "login" | "register"
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  async function handleAuth(e) {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const fn = authView === "login" ? login : register;
      const data = await fn(authEmail, authPassword);
      const user = { ...data.user, token: data.token };
      setCurrentUser(user);
      localStorage.setItem("ila_user", JSON.stringify(user));
      setAuthView(null);
      setAuthEmail("");
      setAuthPassword("");
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function logout() {
    setCurrentUser(null);
    localStorage.removeItem("ila_user");
    setShowStats(false);
  }

  // ── owner dashboard ───────────────────────────────────────────────────────
  const [showStats, setShowStats] = useState(false);
  const [ownerProducts, setOwnerProducts] = useState([]);
  const [stockLoading, setStockLoading] = useState(false);

  useEffect(() => {
    if (!showStats || !currentUser?.token) return;
    setStockLoading(true);
    getOwnerStock(currentUser.token)
      .then((data) => setOwnerProducts((data || []).map(adaptProduct)))
      .catch(() => setOwnerProducts([]))
      .finally(() => setStockLoading(false));
  }, [showStats, currentUser]);

  const dashProducts = ownerProducts.length > 0 ? ownerProducts : [];
  const totalStock = dashProducts.reduce((s, p) => s + Object.values(p.stock).reduce((a, b) => a + b, 0), 0);
  const lowStock = dashProducts.filter((p) => Object.values(p.stock).some((v) => v <= 4));
  const totalValue = dashProducts.reduce((s, p) => s + Object.values(p.stock).reduce((a, b) => a + b, 0) * p.price, 0);

  // ── place order ───────────────────────────────────────────────────────────
  async function addToBag() {
    if (!selectedSize) { setSizeError(true); return; }
    setSizeError(false);

    if (!currentUser) { setAuthView("login"); return; }

    const variant = selected.variants?.find((v) => v.color === selectedColor);
    if (!variant) { setOrderError("Variant not available"); return; }

    try {
      await placeOrder([{ product_id: selected.id, variant_id: variant.id, quantity: 1 }], currentUser.token);
      setBagCount((c) => c + 1);
      setAddedId(selected.id);
      setOrderError("");
      setTimeout(() => { setAddedId(null); setSelected(null); }, 1400);
    } catch (err) {
      setOrderError(err.message);
    }
  }

  const slide = heroSlides[heroIdx];
  const isOwner = currentUser?.role === "owner";

  return (
    <div
      className="min-h-screen overflow-x-hidden"
      style={{ fontFamily: "'Cormorant Garamond', 'Georgia', serif", background: "#faf9f7", color: "#1a1a1a" }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&display=swap');
        .nav-link { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; letter-spacing: 0.15em; text-transform: uppercase; cursor: pointer; color: #fff; background: none; border: none; padding: 0; }
        .nav-link:hover { opacity: 0.6; }
        .cat-btn { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; background: none; border: none; cursor: pointer; padding: 8px 16px; color: #555; border-bottom: 1.5px solid transparent; transition: all 0.2s; white-space: nowrap; }
        .cat-btn.active { color: #1a1a1a; border-bottom-color: #1a1a1a; }
        .cat-btn:hover { color: #1a1a1a; }
        .color-dot { width: 20px; height: 20px; border-radius: 50%; cursor: pointer; border: 1.5px solid transparent; transition: border-color 0.15s; flex-shrink: 0; }
        .color-dot.active { border-color: #1a1a1a; outline: 2px solid #1a1a1a; outline-offset: 2px; }
        .size-btn { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; letter-spacing: 0.1em; border: 0.5px solid #ccc; background: none; padding: 8px 14px; cursor: pointer; color: #1a1a1a; transition: all 0.15s; }
        .size-btn:hover, .size-btn.active { background: #1a1a1a; color: #fff; border-color: #1a1a1a; }
        .size-btn.error { border-color: #c0392b; }
        .cta-btn { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; background: #1a1a1a; color: #fff; border: none; padding: 16px 32px; cursor: pointer; width: 100%; transition: opacity 0.2s; }
        .cta-btn:hover { opacity: 0.8; }
        .cta-btn:disabled { opacity: 0.5; cursor: default; }
        .cta-btn.success { background: #2d6a4f; }
        .hero-btn { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; border: 0.5px solid rgba(255,255,255,0.7); color: #fff; background: none; padding: 13px 32px; cursor: pointer; transition: all 0.2s; margin-top: 32px; display: inline-block; }
        .hero-btn:hover { background: rgba(255,255,255,0.15); }
        .badge { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 9px; letter-spacing: 0.1em; text-transform: uppercase; padding: 3px 8px; }
        .badge.low { background: #fef3cd; color: #856404; }
        .badge.ok { background: #d1edde; color: #0f5132; }
        .auth-input { width: 100%; border: 0.5px solid #ccc; padding: 13px 16px; font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 12px; outline: none; background: #fff; box-sizing: border-box; transition: border-color 0.15s; }
        .auth-input:focus { border-color: #1a1a1a; }
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
      `}</style>

      {/* ── NAV ── */}
      <nav
        className={`fixed top-0 left-0 right-0 z-50 h-[52px] flex items-center justify-between px-4 md:px-6 ${page === "about" ? "border-b" : ""}`}
        style={{ background: page === "about" ? "#faf9f7" : "transparent", borderColor: "#e8e5e0" }}
      >
        <button className="nav-link" onClick={() => setMenuOpen((v) => !v)} style={{ fontSize: 13, letterSpacing: "0.05em", color: page === "about" ? "#1a1a1a" : "#fff" }}>
          {menuOpen ? "✕" : "——"}
        </button>
        <span onClick={() => goTo("home")} style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 22, fontWeight: 400, letterSpacing: "0.35em", color: page === "about" ? "#1a1a1a" : "#fff", textTransform: "uppercase", position: "absolute", left: "50%", transform: "translateX(-50%)", cursor: "pointer" }}>
          ILA
        </span>
        <div className="flex items-center gap-4 md:gap-6">
          <button
            className="nav-link hidden md:block"
            style={{ color: page === "about" ? "#1a1a1a" : "#fff" }}
            onClick={() => { goTo("home"); setTimeout(() => document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" }), 50); }}
          >
            Search
          </button>
          <button className="nav-link" style={{ color: page === "about" ? "#1a1a1a" : "#fff" }}
            onClick={() => { if (!currentUser) setAuthView("login"); }}>
            BAG [{bagCount}]
          </button>
          {isOwner && (
            <button className="nav-link" onClick={() => goTo("owner")}
              style={{ color: page === "about" ? "#1a1a1a" : page === "owner" ? "#f0c040" : "#fff" }}>
              OWNER ↗
            </button>
          )}
          {currentUser ? (
            <button className="nav-link" onClick={logout} title={`Signed in as ${currentUser.email}`}
              style={{ color: page === "about" ? "#1a1a1a" : "#fff" }}>
              SIGN OUT
            </button>
          ) : (
            <button className="nav-link" onClick={() => setAuthView("login")}
              style={{ color: page === "about" ? "#1a1a1a" : "#fff" }}>
              SIGN IN
            </button>
          )}
        </div>
      </nav>

      {/* ── SIDE MENU ── */}
      {menuOpen && (
        <div className="fixed top-0 left-0 bottom-0 w-[280px] z-[200] flex flex-col gap-2 pt-20 px-10 pb-10" style={{ background: "#faf9f7" }}>
          <button className="absolute top-5 right-5 bg-transparent border-none text-xl cursor-pointer" onClick={() => setMenuOpen(false)}>✕</button>
          {["WOMAN", "MAN", "NEW IN", "SALE"].map((item) => (
            <span key={item} style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 28, fontWeight: 300, cursor: "pointer", padding: "6px 0", borderBottom: "0.5px solid #e8e5e0", letterSpacing: "0.05em" }}>
              {item}
            </span>
          ))}
          <div className="mt-auto" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, color: "#888", letterSpacing: "0.1em", lineHeight: 2 }}>
            {["ABOUT ILA", "STORES", "SUSTAINABILITY", "INSTAGRAM"].map((l) => (
              <div key={l} style={{ cursor: "pointer" }} onClick={l === "ABOUT ILA" ? () => goTo("about") : undefined}>{l}</div>
            ))}
          </div>
        </div>
      )}

      {page === "owner" ? (
        <OwnerDashboard token={currentUser?.token} onBack={() => goTo("home")} />
      ) : page === "about" ? <About onBack={() => goTo("home")} /> : <>

      {/* ── HERO ── */}
      <div className="relative h-screen overflow-hidden">
        <img key={heroIdx} src={slide.img} alt="ILA editorial" className="absolute inset-0 w-full h-full object-cover object-top" style={{ animation: "fadeIn 1.2s ease" }} />
        <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.45) 100%)" }} />
        <div className="absolute bottom-16 md:bottom-20 left-4 right-4 md:left-[60px] md:right-[60px]">
          <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, letterSpacing: "0.25em", color: "rgba(255,255,255,0.75)", marginBottom: 16, textTransform: "uppercase" }}>{slide.sub}</p>
          <h1 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "clamp(36px, 6vw, 80px)", fontWeight: 300, color: "#fff", lineHeight: 1.1, maxWidth: 700, fontStyle: "italic" }}>{slide.quote}</h1>
          <button className="hero-btn" onClick={() => document.getElementById("shop").scrollIntoView({ behavior: "smooth" })}>SHOP NOW</button>
        </div>
        <div className="absolute bottom-6 right-8 flex gap-2">
          {heroSlides.map((_, i) => (
            <div key={i} onClick={() => setHeroIdx(i)} style={{ width: i === heroIdx ? 24 : 8, height: 2, background: i === heroIdx ? "#fff" : "rgba(255,255,255,0.4)", cursor: "pointer", transition: "all 0.3s" }} />
          ))}
        </div>
        <div className="absolute bottom-7 left-1/2 -translate-x-1/2" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, color: "rgba(255,255,255,0.5)", letterSpacing: "0.2em", textTransform: "uppercase" }}>SCROLL</div>
      </div>

      {/* ── OWNER DASHBOARD ── */}
      {showStats && isOwner && (
        <div className="border-b px-4 py-12 md:px-[60px]" style={{ background: "#fff", borderColor: "#e0ddd8" }}>
          <div className="flex items-baseline justify-between mb-8">
            <div>
              <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.2em", color: "#888", textTransform: "uppercase", marginBottom: 6 }}>OWNER DASHBOARD</p>
              <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 28, fontWeight: 300, letterSpacing: "0.05em" }}>Stock Overview</h2>
            </div>
            <button style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, letterSpacing: "0.15em", background: "none", border: "0.5px solid #ccc", padding: "8px 20px", cursor: "pointer" }}>EXPORT</button>
          </div>

          {stockLoading ? (
            <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, color: "#999", letterSpacing: "0.15em", textTransform: "uppercase" }}>Loading stock data…</p>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
                {[
                  { label: "TOTAL UNITS", value: totalStock, accent: "#1a1a1a" },
                  { label: "INVENTORY VALUE", value: `${(totalValue / 1000).toFixed(0)}K DZD`, accent: "#2d6a4f" },
                  { label: "LOW STOCK ITEMS", value: lowStock.length, accent: "#c9963a" },
                  { label: "CATEGORIES", value: categories.length - 1, accent: "#1a1a1a" },
                ].map((k) => (
                  <div key={k.label} className="bg-white p-5 md:p-6" style={{ border: "0.5px solid #e0ddd8" }}>
                    <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.15em", color: "#999", textTransform: "uppercase", marginBottom: 10 }}>{k.label}</p>
                    <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 32, fontWeight: 400, color: k.accent }}>{k.value}</p>
                  </div>
                ))}
              </div>

              <div style={{ border: "0.5px solid #e0ddd8" }}>
                <div className="px-5 py-3 border-b" style={{ background: "#f5f4f1", borderColor: "#e0ddd8" }}>
                  <span style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, letterSpacing: "0.15em", textTransform: "uppercase", color: "#555" }}>Product Inventory</span>
                </div>
                {dashProducts.map((p) => {
                  const total = Object.values(p.stock).reduce((a, b) => a + b, 0);
                  const isLow = Object.values(p.stock).some((v) => v <= 4);
                  return (
                    <div key={p.id} className="px-4 md:px-5 py-3 border-b last:border-b-0" style={{ borderColor: "#eee" }}>
                      <div className="flex justify-between items-start gap-3 md:hidden">
                        <div className="flex-1 min-w-0">
                          <p style={{ fontWeight: 500, fontSize: 11, letterSpacing: "0.1em", marginBottom: 3, fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>{p.name}</p>
                          <p style={{ color: "#888", fontSize: 10, fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>{p.category}</p>
                          <p className="mt-1" style={{ color: "#aaa", fontSize: 9, fontFamily: "'Helvetica Neue', Arial, sans-serif", lineHeight: 1.6 }}>
                            {Object.entries(p.stock).map(([c, n]) => `${c}: ${n}`).join(" · ")}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 20 }}>{total}</span>
                          <span className={`badge ${isLow ? "low" : "ok"}`}>{isLow ? "LOW" : "OK"}</span>
                        </div>
                      </div>
                      <div className="hidden md:grid md:grid-cols-[1fr_auto_auto] gap-4 items-center">
                        <div>
                          <p style={{ fontWeight: 500, fontSize: 11, letterSpacing: "0.1em", marginBottom: 3, fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>{p.name}</p>
                          <p style={{ color: "#888", fontSize: 10, fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
                            {p.category} · {Object.entries(p.stock).map(([c, n]) => `${c}: ${n}`).join(" · ")}
                          </p>
                        </div>
                        <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 20 }}>{total}</span>
                        <span className={`badge ${isLow ? "low" : "ok"}`}>{isLow ? "LOW" : "OK"}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── SHOP ── */}
      <div id="shop" className="w-full px-6 py-16 md:px-12 md:pb-20 lg:px-16">
        <div className="flex items-baseline justify-between mb-10">
          <div>
            <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.2em", color: "#999", textTransform: "uppercase", marginBottom: 4 }}>SS 2026</p>
            <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 36, fontWeight: 300, letterSpacing: "0.03em", fontStyle: "italic" }}>The Collection</h2>
          </div>
          <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, color: "#888", letterSpacing: "0.08em" }}>{filtered.length} PIECES</p>
        </div>

        <div className="flex border-b mb-12 overflow-x-auto" style={{ borderColor: "#e0ddd8" }}>
          {categories.map((c) => (
            <button key={c} className={`cat-btn ${filter === c ? "active" : ""}`} onClick={() => setFilter(c)}>{c}</button>
          ))}
        </div>

        {productsLoading ? (
          <div className="flex justify-center py-24">
            <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.2em", color: "#bbb", textTransform: "uppercase" }}>Loading collection…</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-y-10 gap-x-6">
            {filtered.map((p) => (
              <div key={p.id} className="group cursor-pointer" onClick={() => openProduct(p)}
                onMouseEnter={() => setHoveredId(p.id)} onMouseLeave={() => setHoveredId(null)}>
                <div className="relative overflow-hidden">
                  <img
                    className="w-full aspect-[3/4] object-cover block transition-transform duration-[600ms] ease-in-out group-hover:scale-[1.03]"
                    src={hoveredId === p.id ? p.imgAlt : p.img}
                    alt={p.name}
                  />
                  <button
                    className="absolute bottom-0 left-0 right-0 translate-y-full group-hover:translate-y-0 transition-transform duration-[250ms] ease-in-out py-[13px] border-none cursor-pointer"
                    style={{ background: "rgba(26,26,26,0.88)", color: "#fff", fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, letterSpacing: "0.15em", textTransform: "uppercase" }}
                    onClick={(e) => { e.stopPropagation(); openProduct(p); }}
                  >
                    + SELECT OPTIONS
                  </button>
                  {Object.values(p.stock).some((v) => v <= 4) && (
                    <span className="absolute top-3 left-3" style={{ background: "#fff", fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.12em", padding: "4px 10px", color: "#c9963a" }}>
                      LOW STOCK
                    </span>
                  )}
                </div>
                <div className="pt-[14px]">
                  <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 4, color: "#1a1a1a" }}>{p.name}</p>
                  <div className="flex justify-between items-center">
                    <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 17, color: "#444" }}>{p.price.toLocaleString()} DZD</p>
                    <div className="flex gap-[5px]">
                      {p.colors.map((c) => (
                        <div key={c} title={c} style={{ width: 10, height: 10, borderRadius: "50%", background: colorMap[c] || "#999" }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── EDITORIAL STRIP ── */}
      <div className="grid grid-cols-1 md:grid-cols-2">
        <div className="relative overflow-hidden h-[300px] md:h-[480px]">
          <img src="https://images.unsplash.com/photo-1554412933-514a83d2f3c8?w=800&q=80" alt="editorial" className="w-full h-full object-cover object-top" />
          <div className="absolute inset-0 flex items-end p-8 md:p-10" style={{ background: "rgba(0,0,0,0.3)" }}>
            <div>
              <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.2em", color: "rgba(255,255,255,0.7)", marginBottom: 10 }}>THE EDIT</p>
              <h3 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 36, fontWeight: 300, color: "#fff", fontStyle: "italic", lineHeight: 1.2 }}>Minimal<br />Wardrobe</h3>
            </div>
          </div>
        </div>
        <div className="relative overflow-hidden h-[300px] md:h-[480px]">
          <img src="https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?w=800&q=80" alt="editorial 2" className="w-full h-full object-cover object-top" />
          <div className="absolute inset-0 flex items-end p-8 md:p-10" style={{ background: "rgba(0,0,0,0.25)" }}>
            <div>
              <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.2em", color: "rgba(255,255,255,0.7)", marginBottom: 10 }}>COLLECTION</p>
              <h3 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 36, fontWeight: 300, color: "#fff", fontStyle: "italic", lineHeight: 1.2 }}>The Art<br />of Dressing</h3>
            </div>
          </div>
        </div>
      </div>

      {/* ── FOOTER ── */}
      <footer className="px-4 pt-12 pb-10 md:px-[60px] md:pt-[60px]" style={{ background: "#1a1a1a", color: "#fff" }}>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-[2fr_1fr_1fr_1fr] gap-8 md:gap-10 mb-12">
          <div className="sm:col-span-2 md:col-span-1">
            <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 40, fontWeight: 300, letterSpacing: "0.3em", marginBottom: 16 }}>ILA</h2>
            <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, color: "#888", lineHeight: 1.8, maxWidth: 240 }}>Refined clothing for the considered wardrobe. Based in Algiers.</p>
          </div>
          {[
            { title: "HELP", links: ["My Account", "Shipping", "Returns", "Contact"] },
            { title: "FOLLOW", links: ["Instagram", "TikTok", "Pinterest", "Newsletter"] },
            { title: "COMPANY", links: ["About ILA", "Sustainability", "Careers", "Stores"] },
          ].map((col) => (
            <div key={col.title}>
              <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.2em", color: "#666", marginBottom: 16 }}>{col.title}</p>
              {col.links.map((l) => (
                <p key={l} onClick={l === "About ILA" ? () => goTo("about") : undefined}
                  style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, color: "#aaa", marginBottom: 10, cursor: "pointer" }}>{l}</p>
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center pt-6 border-t" style={{ borderColor: "#333" }}>
          <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, color: "#555" }}>© 2026 ILA — ALGERIA</p>
          <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, color: "#555" }}>ENGLISH | FRANÇAIS | عربي</p>
        </div>
      </footer>

      {/* ── PRODUCT MODAL ── */}
      {selected && (
        <div className="fixed inset-0 z-[100] flex overflow-y-auto py-4" style={{ background: "rgba(0,0,0,0.5)" }} onClick={() => setSelected(null)}>
          <div className="bg-[#faf9f7] w-full max-w-[960px] mx-auto my-auto grid grid-cols-1 md:grid-cols-2 max-h-[95vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="relative overflow-hidden">
              <img src={selected.img} alt={selected.name} className="w-full aspect-[3/4] md:h-full md:w-full object-cover object-top" />
            </div>
            <div className="flex flex-col gap-6 p-6 md:p-12">
              <button onClick={() => setSelected(null)} className="self-end bg-transparent border-none cursor-pointer text-xl" style={{ color: "#888" }}>✕</button>
              <div>
                <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, letterSpacing: "0.15em", color: "#999", marginBottom: 8, textTransform: "uppercase" }}>{selected.category}</p>
                <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 26, fontWeight: 400, letterSpacing: "0.05em", marginBottom: 8 }}>{selected.name}</h2>
                <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 22, color: "#444" }}>{selected.price.toLocaleString()} DZD</p>
              </div>

              <div>
                <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.15em", color: "#888", marginBottom: 12, textTransform: "uppercase" }}>COLOR — {selectedColor}</p>
                <div className="flex gap-[10px] flex-wrap">
                  {selected.colors.map((c) => (
                    <div key={c} title={c} className={`color-dot ${selectedColor === c ? "active" : ""}`}
                      style={{ background: colorMap[c] || "#999" }} onClick={() => setSelectedColor(c)} />
                  ))}
                </div>
                <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, color: "#999", marginTop: 8 }}>
                  Stock: {selectedColor ? selected.stock[selectedColor] : "—"} units available
                </p>
              </div>

              <div>
                <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.15em", color: sizeError ? "#c0392b" : "#888", marginBottom: 12, textTransform: "uppercase" }}>
                  SIZE {sizeError && "— please select a size"}
                </p>
                <div className="flex gap-2 flex-wrap">
                  {selected.sizes.map((s) => (
                    <button key={s} className={`size-btn ${selectedSize === s ? "active" : ""} ${sizeError && !selectedSize ? "error" : ""}`}
                      onClick={() => { setSelectedSize(s); setSizeError(false); }}>{s}</button>
                  ))}
                </div>
              </div>

              <div className="border-t pt-5" style={{ borderColor: "#e8e5e0" }}>
                <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, lineHeight: 1.8, color: "#555" }}>{selected.description}</p>
              </div>

              {orderError && (
                <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, color: "#c0392b" }}>{orderError}</p>
              )}

              <button className={`cta-btn ${addedId === selected.id ? "success" : ""}`} onClick={addToBag}>
                {addedId === selected.id ? "✓ ORDER PLACED" : currentUser ? "ADD TO BAG" : "SIGN IN TO ORDER"}
              </button>

              <div className="flex flex-col">
                {["PRODUCT MEASUREMENTS", "COMPOSITION & CARE", "SHIPPING & RETURNS"].map((item) => (
                  <div key={item} className="flex justify-between items-center py-[10px] border-b cursor-pointer" style={{ borderColor: "#eee" }}>
                    <span style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, letterSpacing: "0.1em", color: "#555", textTransform: "uppercase" }}>{item}</span>
                    <span style={{ color: "#888" }}>+</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      </>}

      {/* ── AUTH MODAL ── */}
      {authView && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center px-4" style={{ background: "rgba(0,0,0,0.6)" }} onClick={() => setAuthView(null)}>
          <div className="bg-[#faf9f7] w-full max-w-[400px] p-10 relative" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setAuthView(null)} className="absolute top-5 right-5 bg-transparent border-none text-xl cursor-pointer" style={{ color: "#888" }}>✕</button>

            <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 36, fontWeight: 300, letterSpacing: "0.25em", marginBottom: 6 }}>ILA</h2>
            <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.2em", color: "#999", textTransform: "uppercase", marginBottom: 32 }}>
              {authView === "login" ? "SIGN IN TO YOUR ACCOUNT" : "CREATE AN ACCOUNT"}
            </p>

            {authError && (
              <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, color: "#c0392b", marginBottom: 16 }}>{authError}</p>
            )}

            <form onSubmit={handleAuth} className="flex flex-col gap-3">
              <input className="auth-input" type="email" placeholder="Email address" value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)} required />
              <input className="auth-input" type="password" placeholder="Password (min. 8 characters)" value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)} required />
              <button type="submit" className="cta-btn" disabled={authLoading} style={{ marginTop: 8 }}>
                {authLoading ? "…" : authView === "login" ? "SIGN IN" : "CREATE ACCOUNT"}
              </button>
            </form>

            <p
              onClick={() => { setAuthView(authView === "login" ? "register" : "login"); setAuthError(""); }}
              style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, color: "#888", marginTop: 20, textAlign: "center", cursor: "pointer", letterSpacing: "0.05em" }}
            >
              {authView === "login" ? "New to ILA? Create an account →" : "Already have an account? Sign in →"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
