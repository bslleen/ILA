export default function About({ onBack }) {
  return (
    <div
      className="min-h-screen overflow-x-hidden"
      style={{ fontFamily: "'Cormorant Garamond', 'Georgia', serif", background: "#faf9f7", color: "#1a1a1a" }}
    >
      {/* ── INTRO HEADER ── */}
      <div className="pt-[52px]">
        <div className="px-6 md:px-12 lg:px-16 pt-16 pb-12 md:pt-24 md:pb-16">
          <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.22em", color: "#999", textTransform: "uppercase", marginBottom: 20 }}>
            THE BRAND
          </p>
          <h1 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "clamp(52px, 9vw, 110px)", fontWeight: 300, fontStyle: "italic", lineHeight: 0.95, color: "#1a1a1a", marginBottom: 36 }}>
            About
          </h1>
          <div style={{ width: 48, height: "0.5px", background: "#c8c4bc" }} />
        </div>
      </div>

      {/* ── STORY — image left, text right ── */}
      <div className="grid grid-cols-1 md:grid-cols-2">
        {/* Image */}
        <div className="overflow-hidden h-[75vw] md:h-auto" style={{ minHeight: 420 }}>
          <img
            src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=900&q=85"
            alt="ILA woman"
            className="w-full h-full object-cover object-top"
          />
        </div>

        {/* Text */}
        <div className="px-6 py-14 md:px-12 md:py-20 lg:px-16 flex flex-col justify-center">
          <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.22em", color: "#999", textTransform: "uppercase", marginBottom: 28 }}>
            OUR STORY
          </p>

          <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "clamp(20px, 2.2vw, 24px)", fontWeight: 300, lineHeight: 1.65, color: "#1a1a1a", marginBottom: 24 }}>
            ILA is a small brand built on one belief — that what you wear should feel as good as it looks.
          </p>

          <div style={{ width: 32, height: "0.5px", background: "#c8c4bc", marginBottom: 24 }} />

          <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 12, lineHeight: 1.95, color: "#666", marginBottom: 16 }}>
            We make pieces for women who move through life with intention. Clean lines, quality fabric, nothing unnecessary.
          </p>
          <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 12, lineHeight: 1.95, color: "#666", marginBottom: 16 }}>
            The name ILA means <em>toward</em> in Arabic — toward ease, toward something that actually fits your life.
          </p>
          <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 12, lineHeight: 1.95, color: "#666" }}>
            Every piece is designed to be worn, lived in, and kept. Not for a season. For years.
          </p>
        </div>
      </div>

      {/* ── PULL QUOTE ── */}
      <div
        className="px-6 py-20 md:py-28 text-center"
        style={{ borderTop: "0.5px solid #e8e5e0", borderBottom: "0.5px solid #e8e5e0", background: "#f3f1ee" }}
      >
        <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.22em", color: "#aaa", textTransform: "uppercase", marginBottom: 24 }}>
          THE NAME
        </p>
        <blockquote style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "clamp(24px, 3.8vw, 46px)", fontWeight: 300, fontStyle: "italic", lineHeight: 1.35, color: "#1a1a1a", maxWidth: 760, margin: "0 auto" }}>
          "Toward ease, toward something that actually fits your life."
        </blockquote>
      </div>

      {/* ── SECOND IMAGE STRIP ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 h-[55vw] md:h-[420px]">
        <div className="overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1554412933-514a83d2f3c8?w=800&q=85"
            alt="ILA editorial"
            className="w-full h-full object-cover object-top"
          />
        </div>
        <div
          className="flex flex-col justify-center px-8 md:px-14 lg:px-20 py-14"
          style={{ background: "#1a1a1a" }}
        >
          <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.22em", color: "#666", textTransform: "uppercase", marginBottom: 20 }}>
            MADE TO LAST
          </p>
          <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "clamp(22px, 2.6vw, 32px)", fontWeight: 300, fontStyle: "italic", lineHeight: 1.5, color: "#faf9f7" }}>
            Not for a season.<br />For years.
          </p>
          <div style={{ width: 32, height: "0.5px", background: "#555", marginTop: 28 }} />
        </div>
      </div>

      {/* ── CLOSING ── */}
      <div className="flex flex-col items-center px-6 py-24 md:py-32 gap-6 text-center">
        <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, letterSpacing: "0.22em", color: "#999", textTransform: "uppercase" }}>
          ALGIERS — SS 2026
        </p>
        <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 56, fontWeight: 300, letterSpacing: "0.4em", color: "#1a1a1a" }}>
          ILA
        </h2>
        <p style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 11, color: "#999", lineHeight: 1.9, maxWidth: 300 }}>
          Refined clothing for the considered wardrobe.
        </p>
        <button
          onClick={onBack}
          style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase", background: "#1a1a1a", color: "#fff", border: "none", padding: "15px 40px", cursor: "pointer", marginTop: 12 }}
        >
          SHOP THE COLLECTION
        </button>
      </div>
    </div>
  );
}
