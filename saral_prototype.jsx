import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Package, Warehouse, Wallet, Clock, Truck, CheckCircle2, XCircle,
  AlertTriangle, ShieldCheck, ArrowRight, ArrowLeft, LogOut, Layers,
  TrendingUp, FileText, RotateCcw, Bell, MapPin, Hash, Gauge,
  ClipboardList, Send, Loader2, ChevronRight, IndianRupee, Timer,
  UserCircle2, Boxes, ScrollText, BadgeCheck, CircleDot
} from "lucide-react";

/* ============================================================
   SARAL — Self-Service Metal Buying Prototype
   Design language: industrial ledger / dispatch-chit aesthetic
   Palette: graphite + molten-copper accent + aluminium silver
   ============================================================ */

const FONTS = {
  display: "'Barlow Condensed', 'Oswald', sans-serif",
  body: "'Inter', system-ui, sans-serif",
  mono: "'JetBrains Mono', 'IBM Plex Mono', monospace",
};

/* Vedanta brand palette — corporate blue + green on white/light-grey,
   swapped in place of the earlier dark-industrial token set. Token
   *names* (copper, blue, panelAlt…) are kept so every component below
   keeps working; only the hex values changed to Vedanta's identity. */
const COLORS = {
  bg: "#F3F6FA",
  panel: "#FFFFFF",
  panelAlt: "#F0F4F9",
  line: "#DCE4EE",
  ink: "#0B2545",
  sub: "#5B6B82",
  copper: "#1660AC",       // Vedanta blue — primary accent
  copperDim: "#D9E8F7",    // light blue tint for glows/badges
  aluminium: "#8FA3BB",
  green: "#6EB43F",        // Vedanta green
  amber: "#F0A400",
  red: "#E5484D",
  blue: "#0EA5A5",         // secondary "info" teal, distinct from primary blue
  onAccent: "#FFFFFF",     // text color to use on top of blue/green fills
};

const injectFonts = () => {
  if (document.getElementById("saral-fonts")) return;
  const link = document.createElement("link");
  link.id = "saral-fonts";
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap";
  document.head.appendChild(link);
};

/* ---------------- Seed data ---------------- */

const PRODUCTS = [
  { id: "ingot", name: "P1020 Ingot", code: "ING-P1020", unit: "MT" },
  { id: "lowuts", name: "Wire Rod — Low UTS 9.5mm", code: "WR-LUTS-95", unit: "MT" },
  { id: "highuts", name: "Wire Rod — High UTS 9.5mm", code: "WR-HUTS-95", unit: "MT" },
];

const DEPOTS = [
  { id: "d1", name: "Renukoot", state: "Uttar Pradesh" },
  { id: "d2", name: "Jharsuguda", state: "Odisha" },
  { id: "d3", name: "Korba", state: "Chhattisgarh" },
];

const makeBatches = () => ([
  { id: "B-24417", productId: "ingot", depotId: "d1", available: 42, blocked: 0 },
  { id: "B-24418", productId: "ingot", depotId: "d1", available: 18, blocked: 0 },
  { id: "B-24501", productId: "lowuts", depotId: "d1", available: 26, blocked: 0 },
  { id: "B-24502", productId: "highuts", depotId: "d1", available: 12, blocked: 0 },
  { id: "B-24610", productId: "ingot", depotId: "d2", available: 35, blocked: 0 },
  { id: "B-24611", productId: "lowuts", depotId: "d2", available: 20, blocked: 0 },
  { id: "B-24612", productId: "highuts", depotId: "d2", available: 9, blocked: 0 },
  { id: "B-24710", productId: "ingot", depotId: "d3", available: 15, blocked: 0 },
  { id: "B-24711", productId: "lowuts", depotId: "d3", available: 22, blocked: 0 },
]);

// LME = f(last day CSP, screen price, month average) — simplified illustrative calc
const LME_INPUTS = { lastDayCSP: 231450, screenPrice: 231980, monthAvg: 230700 };
const BENCHMARK = Math.round(
  (LME_INPUTS.lastDayCSP + LME_INPUTS.screenPrice + LME_INPUTS.monthAvg) / 3
);
const FX_RATE = 88.42;
const MULT_FACTOR = 1.00;
const PREMIUM = { ingot: 4200, lowuts: 6800, highuts: 8100 };
const DEPOT_CHARGE = 850;
const CF_CHARGE = 1100;

function priceForProduct(productId) {
  const base = Math.round((BENCHMARK / 1000) * FX_RATE * MULT_FACTOR);
  return base + PREMIUM[productId] + DEPOT_CHARGE + CF_CHARGE;
}

const DEMO_SECONDS_PER_HOUR = 60; // compress real hours into seconds for demo pacing
const DEFAULT_WINDOW_HOURS = 3;
const PAYMENT_WINDOW_SECONDS = DEFAULT_WINDOW_HOURS * DEMO_SECONDS_PER_HOUR;
const WINDOW_HOUR_OPTIONS = [1, 2, 3, 4, 6, 8];

let bookingSeq = 8821;
const nextBookingId = () => `SRL-${++bookingSeq}`;

function fmtINR(n) {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}
function fmtClock(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, "0");
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}
function nowStamp() {
  return new Date().toLocaleTimeString("en-IN", { hour12: false });
}

/* ---------------- Small primitives ---------------- */

const Pill = ({ tone = "neutral", children, icon: Icon }) => {
  const tones = {
    neutral: { bg: "#EEF2F7", fg: COLORS.sub, bd: COLORS.line },
    blocked: { bg: "#E9F1FB", fg: COLORS.copper, bd: "#C7DEF4" },
    paid: { bg: "#EAF6E1", fg: "#4A8A2A", bd: "#CDE9BA" },
    pending: { bg: "#FDF1DA", fg: "#B4790A", bd: "#F3DBA5" },
    danger: { bg: "#FBE7E8", fg: "#C6333A", bd: "#F2C3C5" },
    info: { bg: "#E3F5F5", fg: "#0B7C7C", bd: "#BFE7E7" },
  };
  const t = tones[tone] || tones.neutral;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        background: t.bg,
        color: t.fg,
        border: `1px solid ${t.bd}`,
        borderRadius: 4,
        padding: "3px 9px",
        fontSize: 11.5,
        fontFamily: FONTS.mono,
        letterSpacing: 0.3,
        textTransform: "uppercase",
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {Icon && <Icon size={12} strokeWidth={2.4} />}
      {children}
    </span>
  );
};

const Panel = ({ children, style, ...rest }) => (
  <div
    style={{
      background: COLORS.panel,
      border: `1px solid ${COLORS.line}`,
      borderRadius: 10,
      boxShadow: "0 1px 2px rgba(11,37,69,0.04), 0 8px 20px -12px rgba(11,37,69,0.10)",
      ...style,
    }}
    {...rest}
  >
    {children}
  </div>
);

const Button = ({ children, onClick, variant = "primary", disabled, icon: Icon, style, full }) => {
  const base = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    fontFamily: FONTS.body,
    fontWeight: 600,
    fontSize: 14,
    borderRadius: 7,
    padding: "10px 18px",
    cursor: disabled ? "not-allowed" : "pointer",
    border: "1px solid transparent",
    transition: "filter .15s ease, transform .1s ease",
    width: full ? "100%" : undefined,
    opacity: disabled ? 0.45 : 1,
  };
  const variants = {
    primary: { background: COLORS.copper, color: COLORS.onAccent },
    secondary: { background: COLORS.panel, color: COLORS.ink, border: `1px solid ${COLORS.line}` },
    ghost: { background: "transparent", color: COLORS.sub },
    danger: { background: "transparent", color: COLORS.red, border: `1px solid #F2C3C5` },
    success: { background: COLORS.green, color: COLORS.onAccent },
  };
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      onMouseDown={(e) => !disabled && (e.currentTarget.style.transform = "scale(0.98)")}
      onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
      style={{ ...base, ...variants[variant], ...style }}
    >
      {Icon && <Icon size={16} strokeWidth={2.2} />}
      {children}
    </button>
  );
};

const SectionLabel = ({ eyebrow, title, right }) => (
  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 14 }}>
    <div>
      {eyebrow && (
        <div style={{ fontFamily: FONTS.mono, fontSize: 11, letterSpacing: 1.5, color: COLORS.copper, textTransform: "uppercase", marginBottom: 3 }}>
          {eyebrow}
        </div>
      )}
      <div style={{ fontFamily: FONTS.display, fontSize: 22, fontWeight: 600, color: COLORS.ink, letterSpacing: 0.2 }}>
        {title}
      </div>
    </div>
    {right}
  </div>
);

/* ---------------- Activity log ledger ---------------- */

const ActivityLog = ({ entries }) => (
  <Panel style={{ padding: 16 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
      <ScrollText size={15} color={COLORS.sub} />
      <span style={{ fontFamily: FONTS.mono, fontSize: 11.5, letterSpacing: 1, color: COLORS.sub, textTransform: "uppercase" }}>
        Audit Trail
      </span>
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: 0, maxHeight: 220, overflowY: "auto" }}>
      {entries.length === 0 && (
        <div style={{ color: COLORS.sub, fontSize: 13, fontFamily: FONTS.body }}>No activity yet.</div>
      )}
      {entries.map((e, i) => (
        <div
          key={i}
          style={{
            display: "grid",
            gridTemplateColumns: "62px 1fr",
            gap: 10,
            padding: "7px 0",
            borderBottom: i < entries.length - 1 ? `1px dashed ${COLORS.line}` : "none",
          }}
        >
          <div style={{ fontFamily: FONTS.mono, fontSize: 11, color: COLORS.sub }}>{e.time}</div>
          <div style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.ink }}>{e.text}</div>
        </div>
      ))}
    </div>
  </Panel>
);

/* ---------------- Batch ticket (signature element) ---------------- */

const BatchTicket = ({ booking, product }) => {
  if (!booking) return null;
  return (
    <div style={{ position: "relative", filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.35))" }}>
      <div
        style={{
          background: `linear-gradient(135deg, #0F4D8C, ${COLORS.copper})`,
          border: `1px solid ${COLORS.line}`,
          borderRadius: 12,
          padding: "18px 20px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div style={{
          position: "absolute", top: -30, right: -30, width: 120, height: 120, borderRadius: "50%",
          background: `radial-gradient(circle, ${COLORS.green} 0%, transparent 70%)`, opacity: 0.25
        }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontFamily: FONTS.mono, fontSize: 10.5, letterSpacing: 1.5, color: "#BFDCF7", textTransform: "uppercase" }}>
              Booking Reference
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 700, color: "#FFFFFF" }}>
              {booking.id}
            </div>
          </div>
          <BatchTicketStatus status={booking.status} />
        </div>
        <div style={{ height: 1, margin: "14px 0", borderTop: `1px dashed rgba(255,255,255,0.3)` }} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, fontFamily: FONTS.body }}>
          <TicketField label="Product" value={product?.name} onDark />
          <TicketField label="Batch No." value={booking.batchId} mono onDark />
          <TicketField label="Depot" value={DEPOTS.find(d => d.id === booking.depotId)?.name} onDark />
          <TicketField label="Quantity" value={`${booking.qty} MT`} onDark />
          <TicketField label="System Price" value={fmtINR(booking.price) + " / MT"} onDark />
          <TicketField label="Total Value" value={fmtINR(booking.price * booking.qty)} onDark />
        </div>
      </div>
      {/* perforation */}
      <div style={{ display: "flex", justifyContent: "space-between", padding: "0 6px" }}>
        {Array.from({ length: 24 }).map((_, i) => (
          <div key={i} style={{ width: 5, height: 5, borderRadius: "50%", background: COLORS.bg, marginTop: -3 }} />
        ))}
      </div>
    </div>
  );
};

const TicketField = ({ label, value, mono, onDark }) => (
  <div>
    <div style={{ fontSize: 10.5, color: onDark ? "#BFDCF7" : COLORS.sub, fontFamily: FONTS.mono, letterSpacing: 0.5, textTransform: "uppercase" }}>{label}</div>
    <div style={{ fontSize: 14.5, color: onDark ? "#FFFFFF" : COLORS.ink, fontFamily: mono ? FONTS.mono : FONTS.body, fontWeight: 600 }}>{value}</div>
  </div>
);

const BatchTicketStatus = ({ status }) => {
  const map = {
    blocked: { tone: "blocked", label: "Inventory Blocked", icon: Layers },
    awaiting_payment: { tone: "pending", label: "Awaiting Payment", icon: Clock },
    cancelled: { tone: "danger", label: "Auto-Cancelled", icon: XCircle },
    parallel: { tone: "info", label: "Processing", icon: Loader2 },
    ready: { tone: "paid", label: "Ready for Dispatch", icon: BadgeCheck },
    dispatched: { tone: "paid", label: "Dispatched", icon: CheckCircle2 },
  };
  const m = map[status] || map.blocked;
  return <Pill tone={m.tone} icon={m.icon}>{m.label}</Pill>;
};

/* ============================================================
   Main App
   ============================================================ */

export default function SaralPrototype() {
  useEffect(() => { injectFonts(); }, []);

  const [role, setRole] = useState(null); // "customer" | "depot" | null
  const [customerName] = useState("Anjali Metals & Alloys Pvt. Ltd.");
  const [wallet, setWallet] = useState(64500);
  const [quarterTarget] = useState(150);
  const [quarterLifted, setQuarterLifted] = useState(94);

  const [batches, setBatches] = useState(makeBatches);
  const [bookings, setBookings] = useState([]); // shared "system" bookings, visible to depot too
  const [log, setLog] = useState([]);

  const pushLog = useCallback((text) => {
    setLog((l) => [{ time: nowStamp(), text }, ...l].slice(0, 60));
  }, []);

  if (!role) {
    return <LoginScreen onLogin={setRole} />;
  }

  return (
    <div style={{
      minHeight: "100%",
      background: COLORS.bg,
      color: COLORS.ink,
      fontFamily: FONTS.body,
    }}>
      <TopBar
        role={role}
        customerName={customerName}
        onSwitch={() => setRole(null)}
      />
      {role === "customer" ? (
        <CustomerPortal
          customerName={customerName}
          wallet={wallet} setWallet={setWallet}
          quarterTarget={quarterTarget}
          quarterLifted={quarterLifted} setQuarterLifted={setQuarterLifted}
          batches={batches} setBatches={setBatches}
          bookings={bookings} setBookings={setBookings}
          log={log} pushLog={pushLog}
        />
      ) : (
        <DepotDashboard
          batches={batches} setBatches={setBatches}
          bookings={bookings} setBookings={setBookings}
          pushLog={pushLog}
        />
      )}
    </div>
  );
}

/* ---------------- Login ---------------- */

const LoginScreen = ({ onLogin }) => {
  useEffect(() => { injectFonts(); }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div style={{ minHeight: "100%", background: "#FFFFFF", fontFamily: FONTS.body }}>
      {/* Top nav — mirrors the Vedanta Metalbazaar site header */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "14px 32px", borderBottom: `1px solid ${COLORS.line}`, background: "#FFFFFF",
      }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontFamily: FONTS.display, fontSize: 24, fontWeight: 700, color: COLORS.copper }}>vedanta</span>
          <span style={{ fontSize: 11, color: COLORS.green, fontStyle: "italic" }}>transforming for good</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 22, fontSize: 13, color: COLORS.ink }}>
          <span style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>Price Circular <ChevronRight size={13} style={{ transform: "rotate(90deg)" }} /></span>
          <span style={{ color: COLORS.sub }}>helpdesk.saral@vedanta.com</span>
          <span style={{ color: COLORS.copper, fontWeight: 600, cursor: "pointer" }}>How to Register</span>
        </div>
      </div>

      {/* Hero */}
      <div style={{
        position: "relative", minHeight: 640, overflow: "hidden",
        background: `
          linear-gradient(100deg, rgba(8,20,38,0.94) 0%, rgba(8,20,38,0.80) 38%, rgba(8,20,38,0.35) 62%, rgba(8,20,38,0.15) 100%),
          repeating-linear-gradient(115deg, #37485C 0px, #37485C 2px, #22303F 2px, #22303F 46px),
          linear-gradient(180deg, #16222F, #0E1822)
        `,
      }}>
        {/* rolled-coil motif */}
        <div style={{ position: "absolute", bottom: -60, right: -40, display: "flex", gap: 18, opacity: 0.5 }}>
          {[0,1,2,3].map(i => (
            <div key={i} style={{
              width: 150, height: 150, borderRadius: "50%",
              border: "22px solid #43586E", boxShadow: "inset 0 0 0 26px #2C3D4E",
            }} />
          ))}
        </div>

        <div style={{
          position: "relative", maxWidth: 1180, margin: "0 auto", padding: "64px 32px",
          display: "grid", gridTemplateColumns: "420px 1fr", gap: 40, alignItems: "start",
        }}>
          {/* Sign-in card */}
          <Panel style={{ padding: 26, background: "#FFFFFF" }}>
            <div style={{ fontSize: 13, color: COLORS.copper, fontWeight: 600 }}>
              Sign in to Vedanta <span style={{ color: COLORS.green }}>Metal Bazaar</span>
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 22, fontWeight: 700, color: COLORS.ink, marginTop: 2, marginBottom: 16 }}>
              SarAL Self-Service Portal
            </div>

            <div style={{ ...inputStyle, display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, cursor: "pointer" }}>
              Vedanta Aluminium
              <ChevronRight size={14} style={{ transform: "rotate(90deg)" }} color={COLORS.sub} />
            </div>

            <label style={loginLabel}>Email address</label>
            <input
              value={email} onChange={e => setEmail(e.target.value)}
              placeholder="you@company.com"
              style={{ ...inputStyle, marginBottom: 14 }}
            />
            <label style={loginLabel}>Enter Password</label>
            <input
              type="password" value={password} onChange={e => setPassword(e.target.value)}
              placeholder="••••••••••••"
              style={{ ...inputStyle, marginBottom: 8 }}
            />
            <div style={{ fontSize: 12.5, color: COLORS.copper, fontWeight: 600, marginBottom: 16, cursor: "pointer" }}>
              Forgot Password
            </div>

            <Button full onClick={() => onLogin("customer")} style={{ marginBottom: 16 }}>
              Sign In as Customer
            </Button>

            <div style={{ display: "flex", alignItems: "center", gap: 10, color: COLORS.sub, fontSize: 11.5, marginBottom: 16 }}>
              <div style={{ flex: 1, height: 1, background: COLORS.line }} /> OR <div style={{ flex: 1, height: 1, background: COLORS.line }} />
            </div>

            <Button full variant="success" icon={Warehouse} onClick={() => onLogin("depot")}>
              Login as Supplier
            </Button>

            <div style={{ textAlign: "center", color: COLORS.sub, fontSize: 11, marginTop: 18, fontFamily: FONTS.mono, letterSpacing: 0.4 }}>
              PROTOTYPE — FOR STAKEHOLDER WALKTHROUGH ONLY
            </div>
          </Panel>

          {/* Hero copy */}
          <div style={{ paddingTop: 24 }}>
            <div style={{ fontFamily: FONTS.display, fontSize: 40, fontWeight: 700, color: "#FFFFFF", lineHeight: 1.15 }}>
              Welcome to <span style={{ color: COLORS.green }}>SarAL</span><br />
              Self-Service Buying, Reimagined
            </div>
            <div style={{ color: "#C7D3E0", fontSize: 15, marginTop: 14, maxWidth: 460, lineHeight: 1.6 }}>
              Book Ingots and Wire Rod directly from any Vedanta depot, at a transparent
              system-calculated price — no marketing intervention for standard transactions.
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <Button icon={ArrowRight} onClick={() => onLogin("customer")}>Explore as Customer</Button>
              <Button variant="secondary" style={{ background: "transparent", color: "#FFFFFF", border: "1px solid rgba(255,255,255,0.35)" }} onClick={() => onLogin("depot")}>
                Supplier dashboard
              </Button>
            </div>

            <div style={{
              marginTop: 34, background: COLORS.green, borderRadius: 12, padding: "20px 22px",
              maxWidth: 380, display: "flex", flexDirection: "column", gap: 12,
            }}>
              <FeatureLine icon={Hash} text="Batch-level stock, not just quantity" />
              <FeatureLine icon={Gauge} text="Formula-based, LME-linked pricing" />
              <FeatureLine icon={Layers} text="Parallel DO + vehicle detail capture" />
              <FeatureLine icon={ShieldCheck} text="OTP-verified dispatch, full audit trail" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const loginLabel = { display: "block", fontSize: 12, color: COLORS.ink, fontWeight: 600, marginBottom: 6 };

const FeatureLine = ({ icon: Icon, text }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
    <div style={{
      width: 26, height: 26, borderRadius: "50%", background: "rgba(255,255,255,0.25)",
      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
    }}>
      <Icon size={13} color="#FFFFFF" />
    </div>
    <span style={{ color: "#FFFFFF", fontSize: 13.5, fontWeight: 500 }}>{text}</span>
  </div>
);

/* ---------------- Top bar ---------------- */

const TopBar = ({ role, customerName, onSwitch }) => (
  <div style={{
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "14px 24px", borderBottom: `1px solid ${COLORS.line}`, background: COLORS.panel,
    position: "sticky", top: 0, zIndex: 20,
  }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{
        width: 30, height: 30, borderRadius: 7, background: COLORS.copper,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <Boxes size={16} color="#FFFFFF" />
      </div>
      <span style={{ fontFamily: FONTS.display, fontSize: 20, fontWeight: 700 }}>SarAL</span>
      <Pill tone="info">{role === "customer" ? "Customer Portal" : "Supplier Dashboard"}</Pill>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      {role === "customer" && (
        <span style={{ fontSize: 13, color: COLORS.sub, fontFamily: FONTS.body }}>{customerName}</span>
      )}
      <Button variant="ghost" icon={LogOut} onClick={onSwitch}>Switch role</Button>
    </div>
  </div>
);

/* ============================================================
   Customer Portal
   ============================================================ */

function CustomerPortal({ customerName, wallet, setWallet, quarterTarget, quarterLifted, setQuarterLifted, batches, setBatches, bookings, setBookings, log, pushLog }) {
  const [step, setStep] = useState("browse"); // browse | select | confirm | active
  const [selProduct, setSelProduct] = useState(null);
  const [selDepot, setSelDepot] = useState(null);
  const [selBatch, setSelBatch] = useState(null);
  const [qty, setQty] = useState(1);
  const [activeBookingId, setActiveBookingId] = useState(null);
  const [showRefund, setShowRefund] = useState(false);
  const [toast, setToast] = useState(null);

  const myBookings = bookings.filter(b => b.owner === "customer");
  const activeBooking = myBookings.find(b => b.id === activeBookingId);

  const flashToast = (text, tone = "info") => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 3200);
  };

  const availableBatches = batches.filter(b =>
    (!selProduct || b.productId === selProduct.id) &&
    (!selDepot || b.depotId === selDepot.id) &&
    (b.available - b.blocked) > 0
  );

  const confirmBooking = () => {
    const id = nextBookingId();
    const price = priceForProduct(selProduct.id);
    const createdAt = Date.now();
    const newBooking = {
      id, owner: "customer",
      productId: selProduct.id, depotId: selDepot.id, batchId: selBatch.id,
      qty, price,
      status: "blocked",
      createdAt,
      windowHours: DEFAULT_WINDOW_HOURS,
      paymentDeadline: createdAt + DEFAULT_WINDOW_HOURS * DEMO_SECONDS_PER_HOUR * 1000,
      paid: false,
      vehicleSubmitted: false,
      doGenerated: false,
      depotNotified: false,
      vehicleArrived: false,
      otpSent: false,
      otpVerified: false,
      dispatched: false,
      vehicleDetails: null,
    };
    setBatches(bs => bs.map(b => b.id === selBatch.id ? { ...b, blocked: b.blocked + qty } : b));
    setBookings(bk => [...bk, newBooking]);
    setActiveBookingId(id);
    setStep("active");
    pushLog(`Booking ${id} created — ${selProduct.name}, Batch ${selBatch.id}, ${qty} MT blocked at ${DEPOTS.find(d=>d.id===selDepot.id).name}. Default ${DEFAULT_WINDOW_HOURS}-hr payment window applied.`);
  };

  const cancelExpired = useCallback((id) => {
    setBookings(bk => bk.map(b => {
      if (b.id !== id || b.status !== "blocked" || b.paid) return b;
      pushLog(`Booking ${id} auto-cancelled — payment window lapsed. Blocked inventory released.`);
      return { ...b, status: "cancelled" };
    }));
    setBatches(bs => {
      const bk = bookings.find(x => x.id === id);
      if (!bk || bk.paid) return bs;
      return bs.map(b => b.id === bk.batchId ? { ...b, blocked: Math.max(0, b.blocked - bk.qty) } : b);
    });
  }, [bookings, pushLog, setBookings, setBatches]);

  const payNow = (id) => {
    setBookings(bk => bk.map(b => b.id === id ? { ...b, paid: true, status: "parallel", doGenerated: false, vehicleSubmitted: false } : b));
    pushLog(`Payment received for ${id}. Parallel processing started: DO generation + vehicle detail capture.`);
    flashToast("Payment confirmed. DO generation and vehicle capture now run in parallel.", "paid");
    // simulate system-side DO generation after a short delay
    setTimeout(() => {
      setBookings(bk => bk.map(b => b.id === id ? { ...b, doGenerated: true } : b));
      pushLog(`Delivery Order auto-generated for ${id} by SarAL system.`);
    }, 3500);
  };

  const submitVehicle = (id, details) => {
    setBookings(bk => bk.map(b => b.id === id ? { ...b, vehicleSubmitted: true, vehicleDetails: details } : b));
    pushLog(`Vehicle details captured for ${id} — ${details.vehicleNo}, driver ${details.driverMobile}.`);
  };

  // convergence + depot notification
  useEffect(() => {
    bookings.forEach(b => {
      if (b.doGenerated && b.vehicleSubmitted && !b.depotNotified) {
        setBookings(bk => bk.map(x => x.id === b.id ? { ...x, depotNotified: true, status: "ready" } : x));
        pushLog(`Convergence check passed for ${b.id} — DO + vehicle details both available. Supplier notified.`);
      }
    });
  }, [bookings, pushLog]);

  const vehicleArrive = (id) => {
    setBookings(bk => bk.map(b => b.id === id ? { ...b, vehicleArrived: true, otpSent: true } : b));
    pushLog(`Vehicle reported at depot for ${id}. Dispatch OTP sent to registered driver number.`);
    flashToast("Vehicle marked as arrived. OTP sent to driver's mobile.", "info");
  };

  const verifyOtp = (id, code) => {
    if (code === "4821") {
      setBookings(bk => bk.map(b => b.id === id ? { ...b, otpVerified: true, dispatched: true, status: "dispatched" } : b));
      setBatches(bs => {
        const bk = bookings.find(x => x.id === id);
        if (!bk) return bs;
        return bs.map(b => b.id === bk.batchId ? { ...b, available: b.available - bk.qty, blocked: b.blocked - bk.qty } : b);
      });
      setQuarterLifted(q => {
        const bk = bookings.find(x => x.id === id);
        return bk ? q + bk.qty : q;
      });
      pushLog(`OTP verified for ${id}. Material loaded and dispatched. Inventory updated.`);
      flashToast("Dispatch confirmed. Order closed.", "paid");
      return true;
    }
    pushLog(`OTP verification failed for ${id} — incorrect code entered.`);
    flashToast("Incorrect OTP. Ask driver to re-check the SMS.", "danger");
    return false;
  };

  const requestRefund = (amount) => {
    setWallet(w => w + amount);
    pushLog(`Refund of ${fmtINR(amount)} raised via portal — routed to Finance, 48-hr credit SLA. Amount pre-credited to wallet pending confirmation.`);
    setShowRefund(false);
    flashToast(`Refund request submitted. ${fmtINR(amount)} reflected in wallet.`, "paid");
  };

  const resetToBrowse = () => {
    setStep("browse"); setSelProduct(null); setSelDepot(null); setSelBatch(null); setQty(1); setActiveBookingId(null);
  };

  const remaining = Math.max(0, quarterTarget - quarterLifted);
  const pct = Math.min(100, Math.round((quarterLifted / quarterTarget) * 100));

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 24px 60px" }}>
      {toast && <Toast toast={toast} />}

      {/* Wallet + incentive strip */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.4fr", gap: 14, marginBottom: 26 }}>
        <StatCard icon={Wallet} label="Wallet Balance" value={fmtINR(wallet)} accent={COLORS.green}
          action={<Button variant="ghost" onClick={() => setShowRefund(true)} icon={RotateCcw}>Refund</Button>} />
        <StatCard icon={Gauge} label="Eligibility" value="< 60 MT / month" accent={COLORS.blue} sub="Customer mapped for SarAL access" />
        <Panel style={{ padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <TrendingUp size={15} color={COLORS.copper} />
              <span style={{ fontFamily: FONTS.mono, fontSize: 11, letterSpacing: 1, color: COLORS.sub, textTransform: "uppercase" }}>
                Quarterly Incentive
              </span>
            </div>
            <span style={{ fontSize: 12.5, color: COLORS.sub, fontFamily: FONTS.mono }}>{quarterLifted} / {quarterTarget} MT</span>
          </div>
          <div style={{ height: 8, background: COLORS.line, borderRadius: 5, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${pct}%`, background: `linear-gradient(90deg, ${COLORS.copper}, ${COLORS.amber})`, borderRadius: 5 }} />
          </div>
          <div style={{ fontSize: 12.5, color: COLORS.sub, marginTop: 8 }}>
            {remaining > 0
              ? <>Lift <b style={{ color: COLORS.ink }}>{remaining} MT</b> more this quarter to unlock <b style={{ color: COLORS.copper }}>₹500/MT</b> back on the full volume.</>
              : <span style={{ color: COLORS.green }}>Threshold reached — ₹500/MT incentive applies on quarter close.</span>}
          </div>
        </Panel>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.55fr 1fr", gap: 20, alignItems: "start" }}>
        <div>
          {step === "browse" && (
            <BrowseStep
              onPick={(p, d) => { setSelProduct(p); setSelDepot(d); setStep("select"); }}
              batches={batches}
            />
          )}
          {step === "select" && (
            <SelectBatchStep
              product={selProduct} depot={selDepot}
              batches={availableBatches}
              onBack={() => setStep("browse")}
              onSelect={(batch) => { setSelBatch(batch); setQty(1); setStep("confirm"); }}
            />
          )}
          {step === "confirm" && (
            <ConfirmStep
              product={selProduct} depot={selDepot} batch={selBatch}
              qty={qty} setQty={setQty}
              price={priceForProduct(selProduct.id)}
              onBack={() => setStep("select")}
              onConfirm={confirmBooking}
            />
          )}
          {step === "active" && activeBooking && (
            <ActiveBookingFlow
              booking={activeBooking}
              product={PRODUCTS.find(p => p.id === activeBooking.productId)}
              onExpire={() => cancelExpired(activeBooking.id)}
              onPay={() => payNow(activeBooking.id)}
              onSubmitVehicle={(details) => submitVehicle(activeBooking.id, details)}
              onVehicleArrive={() => vehicleArrive(activeBooking.id)}
              onVerifyOtp={(code) => verifyOtp(activeBooking.id, code)}
              onDone={resetToBrowse}
            />
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <OrderHistory bookings={myBookings} onOpen={(id) => { setActiveBookingId(id); setStep("active"); }} />
          <ActivityLog entries={log} />
        </div>
      </div>

      {showRefund && (
        <RefundModal
          onClose={() => setShowRefund(false)}
          onSubmit={requestRefund}
        />
      )}
    </div>
  );
}

const Toast = ({ toast }) => {
  const toneColor = { info: COLORS.blue, paid: COLORS.green, danger: COLORS.red }[toast.tone] || COLORS.blue;
  return (
    <div style={{
      position: "fixed", top: 74, right: 24, zIndex: 100,
      background: COLORS.panelAlt, border: `1px solid ${toneColor}`, borderLeft: `4px solid ${toneColor}`,
      borderRadius: 8, padding: "12px 16px", maxWidth: 340, boxShadow: "0 10px 30px rgba(0,0,0,0.4)",
      fontSize: 13.5, color: COLORS.ink, fontFamily: FONTS.body,
    }}>
      {toast.text}
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, sub, accent, action }) => (
  <Panel style={{ padding: 16 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Icon size={15} color={accent} />
          <span style={{ fontFamily: FONTS.mono, fontSize: 11, letterSpacing: 1, color: COLORS.sub, textTransform: "uppercase" }}>{label}</span>
        </div>
        <div style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 700 }}>{value}</div>
        {sub && <div style={{ fontSize: 12, color: COLORS.sub, marginTop: 4 }}>{sub}</div>}
      </div>
      {action}
    </div>
  </Panel>
);

/* ---------------- Browse (product + depot) ---------------- */

const BrowseStep = ({ onPick, batches }) => {
  const [depot, setDepot] = useState(DEPOTS[0]);
  return (
    <Panel style={{ padding: 22 }}>
      <SectionLabel eyebrow="Step 1 of 4" title="Select product & depot" />
      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        {DEPOTS.map(d => (
          <button key={d.id} onClick={() => setDepot(d)}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              background: depot.id === d.id ? COLORS.copperDim : "transparent",
              border: `1px solid ${depot.id === d.id ? COLORS.copper : COLORS.line}`,
              color: depot.id === d.id ? COLORS.ink : COLORS.sub,
              borderRadius: 20, padding: "7px 14px", fontSize: 13, cursor: "pointer", fontFamily: FONTS.body,
            }}>
            <MapPin size={13} /> {d.name}
          </button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
        {PRODUCTS.map(p => {
          const avail = batches.filter(b => b.productId === p.id && b.depotId === depot.id)
            .reduce((s, b) => s + (b.available - b.blocked), 0);
          const price = priceForProduct(p.id);
          return (
            <button key={p.id} onClick={() => avail > 0 && onPick(p, depot)}
              disabled={avail <= 0}
              style={{
                textAlign: "left", background: COLORS.panelAlt, border: `1px solid ${COLORS.line}`,
                borderRadius: 10, padding: 16, cursor: avail > 0 ? "pointer" : "not-allowed",
                opacity: avail > 0 ? 1 : 0.5, color: COLORS.ink,
              }}>
              <Package size={18} color={COLORS.copper} />
              <div style={{ fontWeight: 700, fontSize: 15, marginTop: 10 }}>{p.name}</div>
              <div style={{ fontFamily: FONTS.mono, fontSize: 11, color: COLORS.sub, marginTop: 2 }}>{p.code}</div>
              <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                <div>
                  <div style={{ fontSize: 10.5, color: COLORS.sub, textTransform: "uppercase", fontFamily: FONTS.mono }}>System Price</div>
                  <div style={{ fontFamily: FONTS.display, fontSize: 19, fontWeight: 700, color: COLORS.copper }}>{fmtINR(price)}<span style={{fontSize:11, color:COLORS.sub}}>/MT</span></div>
                </div>
                <Pill tone={avail > 0 ? "paid" : "danger"}>{avail > 0 ? `${avail} MT free` : "Sold out"}</Pill>
              </div>
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 16, fontSize: 12, color: COLORS.sub, display: "flex", gap: 6, alignItems: "center" }}>
        <Gauge size={13} /> Price = f(LME benchmark, FX rate, multiplication factor) + premium + depot + C&F charges — recalculated live from Business/Finance formula inputs.
      </div>
    </Panel>
  );
};

/* ---------------- Batch selection ---------------- */

const SelectBatchStep = ({ product, depot, batches, onBack, onSelect }) => (
  <Panel style={{ padding: 22 }}>
    <SectionLabel
      eyebrow="Step 2 of 4"
      title={`Select a batch — ${product.name}`}
      right={<Button variant="ghost" icon={ArrowLeft} onClick={onBack}>Back</Button>}
    />
    <div style={{ fontSize: 12.5, color: COLORS.sub, marginBottom: 14, display: "flex", alignItems: "center", gap: 6 }}>
      <MapPin size={13} /> {depot.name}, {depot.state}
    </div>
    {batches.length === 0 ? (
      <EmptyState text="No free batches left for this product at this depot right now." />
    ) : (
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {batches.map(b => {
          const free = b.available - b.blocked;
          return (
            <button key={b.id} onClick={() => onSelect(b)}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                background: COLORS.panelAlt, border: `1px solid ${COLORS.line}`, borderRadius: 9,
                padding: "13px 16px", cursor: "pointer", color: COLORS.ink, textAlign: "left",
              }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Hash size={16} color={COLORS.copper} />
                <div>
                  <div style={{ fontFamily: FONTS.mono, fontWeight: 700, fontSize: 14.5 }}>{b.id}</div>
                  <div style={{ fontSize: 12, color: COLORS.sub }}>{free} MT free of {b.available} MT lot</div>
                </div>
              </div>
              <ChevronRight size={17} color={COLORS.sub} />
            </button>
          );
        })}
      </div>
    )}
  </Panel>
);

/* ---------------- Confirm / quantity + booking ---------------- */

const ConfirmStep = ({ product, depot, batch, qty, setQty, price, onBack, onConfirm }) => {
  const free = batch.available - batch.blocked;
  return (
    <Panel style={{ padding: 22 }}>
      <SectionLabel
        eyebrow="Step 3 of 4"
        title="Confirm quantity & booking"
        right={<Button variant="ghost" icon={ArrowLeft} onClick={onBack}>Back</Button>}
      />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 18 }}>
        <TicketField label="Product" value={product.name} />
        <TicketField label="Batch" value={batch.id} mono />
        <TicketField label="Depot" value={depot.name} />
        <TicketField label="Free in Batch" value={`${free} MT`} />
      </div>

      <div style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 11, fontFamily: FONTS.mono, letterSpacing: 1, color: COLORS.sub, textTransform: "uppercase", marginBottom: 8 }}>
          Quantity (MT)
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button onClick={() => setQty(q => Math.max(1, q - 1))} style={stepperBtn}>−</button>
          <div style={{ width: 70, textAlign: "center", fontFamily: FONTS.display, fontSize: 24, fontWeight: 700 }}>{qty}</div>
          <button onClick={() => setQty(q => Math.min(free, q + 1))} style={stepperBtn}>+</button>
          <input
            type="range" min={1} max={free} value={qty}
            onChange={(e) => setQty(Number(e.target.value))}
            style={{ flex: 1, accentColor: COLORS.copper }}
          />
        </div>
      </div>

      <Panel style={{ padding: 14, background: COLORS.panelAlt, marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, marginBottom: 6 }}>
          <span style={{ color: COLORS.sub }}>System price / MT</span>
          <span style={{ fontFamily: FONTS.mono }}>{fmtINR(price)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, marginBottom: 6 }}>
          <span style={{ color: COLORS.sub }}>Quantity</span>
          <span style={{ fontFamily: FONTS.mono }}>{qty} MT</span>
        </div>
        <div style={{ height: 1, background: COLORS.line, margin: "8px 0" }} />
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 700 }}>
          <span>Total payable</span>
          <span style={{ color: COLORS.copper, fontFamily: FONTS.mono }}>{fmtINR(price * qty)}</span>
        </div>
      </Panel>

      <div style={{ display: "flex", gap: 8, alignItems: "flex-start", background: COLORS.panelAlt, border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: 12, marginBottom: 18 }}>
        <AlertTriangle size={15} color={COLORS.amber} style={{ marginTop: 1, flexShrink: 0 }} />
        <div style={{ fontSize: 12.5, color: COLORS.sub }}>
          Confirming will block this quantity from Batch {batch.id} for other customers. You'll get a{" "}
          <b style={{ color: COLORS.ink }}>{DEFAULT_WINDOW_HOURS}-hour payment window</b> by default — the supplier can shorten
          or extend this per booking after it's placed. If payment isn't completed in time, the booking auto-cancels and the
          material returns to free stock. A penalty applies if you pay but don't lift the material within the agreed window.
        </div>
      </div>

      <Button full icon={ShieldCheck} onClick={onConfirm}>Confirm booking & block inventory</Button>
    </Panel>
  );
};

const stepperBtn = {
  width: 34, height: 34, borderRadius: 8, border: `1px solid ${COLORS.line}`,
  background: COLORS.panelAlt, color: COLORS.ink, fontSize: 18, cursor: "pointer",
};

/* ---------------- Active booking: payment → parallel → dispatch ---------------- */

function ActiveBookingFlow({ booking, product, onExpire, onPay, onSubmitVehicle, onVehicleArrive, onVerifyOtp, onDone }) {
  const [secondsLeft, setSecondsLeft] = useState(Math.max(0, Math.round((booking.paymentDeadline - Date.now()) / 1000)));
  const expiredRef = useRef(false);

  useEffect(() => {
    if (booking.paid || booking.status === "cancelled") return;
    const tick = () => {
      const s = Math.max(0, Math.round((booking.paymentDeadline - Date.now()) / 1000));
      setSecondsLeft(s);
      if (s <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpire();
      }
    };
    tick(); // recompute immediately — matters when the depot just changed the window
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [booking.paid, booking.status, booking.paymentDeadline, onExpire]);

  if (booking.status === "cancelled") {
    return (
      <Panel style={{ padding: 22 }}>
        <SectionLabel eyebrow="Booking Expired" title={`${booking.id} — Auto-Cancelled`} />
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start", background: "#FBE7E8", border: `1px solid #F2C3C5`, borderRadius: 8, padding: 14, marginBottom: 18 }}>
          <XCircle size={18} color={COLORS.red} style={{ flexShrink: 0 }} />
          <div style={{ fontSize: 13.5 }}>
            Payment window lapsed for <b>{booking.id}</b>. Blocked material was released back to free stock automatically —
            no manual intervention needed. The blocked amount, if any was held, moves to your wallet; you can use it on
            a future booking or request a refund.
          </div>
        </div>
        <Button onClick={onDone} icon={ArrowRight}>Book something else</Button>
      </Panel>
    );
  }

  if (!booking.paid) {
    const totalSeconds = (booking.windowHours || DEFAULT_WINDOW_HOURS) * DEMO_SECONDS_PER_HOUR;
    const pct = Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100));
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <BatchTicket booking={booking} product={product} />
        <Panel style={{ padding: 22 }}>
          <SectionLabel
            eyebrow="Step 4 of 4"
            title="Complete payment"
            right={<Pill tone="info" icon={Timer}>{booking.windowHours || DEFAULT_WINDOW_HOURS}-hr window set by depot</Pill>}
          />
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
            <div style={{
              width: 74, height: 74, borderRadius: "50%", border: `3px solid ${secondsLeft < 30 ? COLORS.red : COLORS.copper}`,
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
            }}>
              <div style={{ textAlign: "center" }}>
                <Timer size={13} color={secondsLeft < 30 ? COLORS.red : COLORS.copper} style={{ marginBottom: 2 }} />
                <div style={{ fontFamily: FONTS.mono, fontSize: 13, fontWeight: 700 }}>{fmtClock(secondsLeft)}</div>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13.5, marginBottom: 6 }}>Payment window active — complete payment before it lapses.</div>
              <div style={{ height: 6, background: COLORS.line, borderRadius: 4, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${pct}%`, background: secondsLeft < 30 ? COLORS.red : COLORS.copper }} />
              </div>
            </div>
          </div>
          <Button full icon={IndianRupee} onClick={onPay} disabled={secondsLeft <= 0}>
            Pay {fmtINR(booking.price * booking.qty)} now
          </Button>
        </Panel>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <BatchTicket booking={booking} product={product} />

      {!booking.depotNotified ? (
        <Panel style={{ padding: 22 }}>
          <SectionLabel eyebrow="Post-Payment" title="Parallel processing" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <ParallelTrack
              icon={FileText}
              title="System: Delivery Order"
              done={booking.doGenerated}
              doneText="DO generated"
              pendingText="Generating DO automatically…"
            />
            <VehicleTrack booking={booking} onSubmit={onSubmitVehicle} />
          </div>
          <div style={{ marginTop: 14, fontSize: 12, color: COLORS.sub, display: "flex", gap: 6, alignItems: "center" }}>
            <ClipboardList size={13} /> Supplier is notified only once both tracks converge — no diversion of your blocked material in the meantime.
          </div>
        </Panel>
      ) : !booking.dispatched ? (
        <DispatchStep booking={booking} onVehicleArrive={onVehicleArrive} onVerifyOtp={onVerifyOtp} />
      ) : (
        <Panel style={{ padding: 22 }}>
          <SectionLabel eyebrow="Order Closed" title={`${booking.id} — Dispatched`} />
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start", background: "#EAF6E1", border: `1px solid #CDE9BA`, borderRadius: 8, padding: 14, marginBottom: 18 }}>
            <CheckCircle2 size={18} color={COLORS.green} style={{ flexShrink: 0 }} />
            <div style={{ fontSize: 13.5 }}>
              Material loaded and dispatched from {DEPOTS.find(d => d.id === booking.depotId)?.name}. Inventory
              updated and full audit trail closed against {booking.id}. Quarterly incentive progress has been updated.
            </div>
          </div>
          <Button onClick={onDone} icon={ArrowRight}>Book more material</Button>
        </Panel>
      )}
    </div>
  );
}

const ParallelTrack = ({ icon: Icon, title, done, doneText, pendingText }) => (
  <div style={{ background: COLORS.panelAlt, border: `1px solid ${COLORS.line}`, borderRadius: 9, padding: 14 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
      <Icon size={15} color={done ? COLORS.green : COLORS.amber} />
      <span style={{ fontSize: 12.5, fontWeight: 600 }}>{title}</span>
    </div>
    {done ? (
      <Pill tone="paid" icon={CheckCircle2}>{doneText}</Pill>
    ) : (
      <div style={{ display: "flex", alignItems: "center", gap: 6, color: COLORS.sub, fontSize: 12.5 }}>
        <Loader2 size={13} className="spin" style={{ animation: "spin 1s linear infinite" }} />
        {pendingText}
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )}
  </div>
);

const VehicleTrack = ({ booking, onSubmit }) => {
  const [vehicleNo, setVehicleNo] = useState("");
  const [driverMobile, setDriverMobile] = useState("");
  const [liftWindow, setLiftWindow] = useState("Today, evening slot");

  if (booking.vehicleSubmitted) {
    return (
      <div style={{ background: COLORS.panelAlt, border: `1px solid ${COLORS.line}`, borderRadius: 9, padding: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <Truck size={15} color={COLORS.green} />
          <span style={{ fontSize: 12.5, fontWeight: 600 }}>Vehicle & lifting details</span>
        </div>
        <Pill tone="paid" icon={CheckCircle2}>Submitted</Pill>
        <div style={{ fontSize: 12, color: COLORS.sub, marginTop: 8, fontFamily: FONTS.mono }}>
          {booking.vehicleDetails.vehicleNo} · {booking.vehicleDetails.driverMobile}
        </div>
      </div>
    );
  }

  const valid = vehicleNo.trim().length >= 6 && driverMobile.trim().length === 10;

  return (
    <div style={{ background: COLORS.panelAlt, border: `1px solid ${COLORS.line}`, borderRadius: 9, padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <Truck size={15} color={COLORS.amber} />
        <span style={{ fontSize: 12.5, fontWeight: 600 }}>Vehicle & lifting details</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <input placeholder="Vehicle number (e.g. UP16 AB 4021)" value={vehicleNo}
          onChange={e => setVehicleNo(e.target.value.toUpperCase())} style={inputStyle} />
        <input placeholder="Driver mobile (10 digits)" value={driverMobile}
          onChange={e => setDriverMobile(e.target.value.replace(/\D/g, "").slice(0, 10))} style={inputStyle} />
        <select value={liftWindow} onChange={e => setLiftWindow(e.target.value)} style={inputStyle}>
          <option>Today, evening slot</option>
          <option>Tomorrow, morning slot</option>
          <option>Tomorrow, evening slot</option>
        </select>
        <Button
          disabled={!valid}
          onClick={() => onSubmit({ vehicleNo, driverMobile, liftWindow })}
          icon={Send}
        >
          Submit vehicle details
        </Button>
      </div>
    </div>
  );
};

const inputStyle = {
  background: COLORS.bg, border: `1px solid ${COLORS.line}`, borderRadius: 6,
  padding: "9px 10px", fontSize: 13, color: COLORS.ink, fontFamily: FONTS.body, outline: "none",
};

const DispatchStep = ({ booking, onVehicleArrive, onVerifyOtp }) => {
  const [otp, setOtp] = useState("");
  const [error, setError] = useState(false);

  return (
    <Panel style={{ padding: 22 }}>
      <SectionLabel eyebrow="Supplier Notified" title="Vehicle reporting & dispatch verification" />
      {!booking.vehicleArrived ? (
        <>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start", background: "#E3F5F5", border: `1px solid #BFE7E7`, borderRadius: 8, padding: 14, marginBottom: 16 }}>
            <Bell size={17} color={COLORS.blue} style={{ flexShrink: 0 }} />
            <div style={{ fontSize: 13.5 }}>
              {DEPOTS.find(d => d.id === booking.depotId)?.name} supplier has been notified with your DO and vehicle details.
              Mark below once your vehicle reaches the gate.
            </div>
          </div>
          <Button full icon={Truck} onClick={onVehicleArrive}>Vehicle has arrived at depot</Button>
        </>
      ) : !booking.dispatched ? (
        <>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start", background: "#FDF1DA", border: `1px solid #F3DBA5`, borderRadius: 8, padding: 14, marginBottom: 16 }}>
            <ShieldCheck size={17} color={COLORS.amber} style={{ flexShrink: 0 }} />
            <div style={{ fontSize: 13.5 }}>
              A 4-digit dispatch OTP was sent to <b>{booking.vehicleDetails?.driverMobile}</b>. Material worth{" "}
              {fmtINR(booking.price * booking.qty)} is only released once this is verified —
              same principle as delivery OTPs on Flipkart/Amazon, sized for high-value bulk dispatch.
            </div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <input
              placeholder="Enter OTP (demo: 4821)"
              value={otp}
              onChange={e => { setOtp(e.target.value.replace(/\D/g, "").slice(0, 4)); setError(false); }}
              style={{ ...inputStyle, flex: 1, letterSpacing: 4, fontFamily: FONTS.mono, fontSize: 16, textAlign: "center" }}
            />
            <Button
              icon={ShieldCheck}
              disabled={otp.length !== 4}
              onClick={() => { const ok = onVerifyOtp(otp); setError(!ok); if(!ok) setOtp(""); }}
            >
              Verify & dispatch
            </Button>
          </div>
          {error && <div style={{ color: COLORS.red, fontSize: 12.5, marginTop: 8 }}>Incorrect OTP — please re-check and try again.</div>}
        </>
      ) : null}
    </Panel>
  );
};

/* ---------------- Order history ---------------- */

const OrderHistory = ({ bookings, onOpen }) => (
  <Panel style={{ padding: 16 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
      <ClipboardList size={15} color={COLORS.sub} />
      <span style={{ fontFamily: FONTS.mono, fontSize: 11.5, letterSpacing: 1, color: COLORS.sub, textTransform: "uppercase" }}>
        My Bookings
      </span>
    </div>
    {bookings.length === 0 ? (
      <div style={{ color: COLORS.sub, fontSize: 13 }}>No bookings yet this session.</div>
    ) : (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {[...bookings].reverse().map(b => (
          <button key={b.id} onClick={() => onOpen(b.id)}
            style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              background: COLORS.panelAlt, border: `1px solid ${COLORS.line}`, borderRadius: 7,
              padding: "9px 12px", cursor: "pointer", textAlign: "left",
            }}>
            <div>
              <div style={{ fontFamily: FONTS.mono, fontSize: 12.5, fontWeight: 700, color: COLORS.ink }}>{b.id}</div>
              <div style={{ fontSize: 11, color: COLORS.sub }}>{b.batchId} · {b.qty} MT</div>
            </div>
            <BatchTicketStatus status={b.status} />
          </button>
        ))}
      </div>
    )}
  </Panel>
);

/* ---------------- Refund modal ---------------- */

const RefundModal = ({ onClose, onSubmit }) => {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("Excess payment");
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex",
      alignItems: "center", justifyContent: "center", zIndex: 200, padding: 20,
    }}>
      <Panel style={{ width: "100%", maxWidth: 420, padding: 22 }}>
        <SectionLabel eyebrow="Wallet" title="Raise a refund request" />
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
          <label style={labelStyle}>Reason</label>
          <select value={reason} onChange={e => setReason(e.target.value)} style={inputStyle}>
            <option>Excess payment</option>
            <option>Cancelled booking after payment</option>
            <option>Partial lifting adjustment</option>
            <option>System error</option>
          </select>
          <label style={labelStyle}>Amount (₹)</label>
          <input placeholder="e.g. 12500" value={amount}
            onChange={e => setAmount(e.target.value.replace(/\D/g, ""))} style={inputStyle} />
        </div>
        <div style={{ fontSize: 12, color: COLORS.sub, marginBottom: 16 }}>
          Routed straight to Finance for approval — credited within 48 hours. No offline process needed.
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Button variant="secondary" onClick={onClose} full>Cancel</Button>
          <Button onClick={() => amount && onSubmit(Number(amount))} disabled={!amount} full icon={Send}>Submit</Button>
        </div>
      </Panel>
    </div>
  );
};

const labelStyle = { fontSize: 11, color: COLORS.sub, fontFamily: FONTS.mono, textTransform: "uppercase", letterSpacing: 0.5 };

const EmptyState = ({ text }) => (
  <div style={{ textAlign: "center", padding: "40px 20px", color: COLORS.sub }}>
    <Boxes size={28} style={{ marginBottom: 10, opacity: 0.5 }} />
    <div style={{ fontSize: 13.5 }}>{text}</div>
  </div>
);

/* ============================================================
   Supplier Dashboard
   ============================================================ */

function DepotDashboard({ batches, bookings, setBookings, pushLog }) {
  const [depotId, setDepotId] = useState("d1");
  const depot = DEPOTS.find(d => d.id === depotId);
  const relevant = bookings.filter(b => b.depotId === depotId && b.status !== "cancelled");

  const statusMeta = {
    blocked: { tone: "blocked", label: "Blocked — awaiting payment" },
    parallel: { tone: "info", label: "Paid — processing" },
    ready: { tone: "pending", label: "Ready — awaiting vehicle" },
    dispatched: { tone: "paid", label: "Dispatched" },
  };

  const updateWindow = (booking, hours) => {
    setBookings(bk => bk.map(x => x.id === booking.id
      ? { ...x, windowHours: hours, paymentDeadline: x.createdAt + hours * DEMO_SECONDS_PER_HOUR * 1000 }
      : x));
    pushLog(`Payment window for ${booking.id} changed to ${hours} hr by the supplier at ${depot.name}.`);
  };

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 24px 60px" }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {DEPOTS.map(d => (
          <button key={d.id} onClick={() => setDepotId(d.id)}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              background: depotId === d.id ? COLORS.copperDim : "transparent",
              border: `1px solid ${depotId === d.id ? COLORS.copper : COLORS.line}`,
              color: depotId === d.id ? COLORS.ink : COLORS.sub,
              borderRadius: 20, padding: "7px 14px", fontSize: 13, cursor: "pointer", fontFamily: FONTS.body,
            }}>
            <Warehouse size={13} /> {d.name}
          </button>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 22 }}>
        <StatCard icon={Layers} label="Blocked" value={relevant.filter(b => b.status === "blocked").length} accent={COLORS.copper} />
        <StatCard icon={Loader2} label="Processing" value={relevant.filter(b => b.status === "parallel").length} accent={COLORS.blue} />
        <StatCard icon={Truck} label="Awaiting vehicle" value={relevant.filter(b => b.status === "ready").length} accent={COLORS.amber} />
        <StatCard icon={CheckCircle2} label="Dispatched" value={relevant.filter(b => b.status === "dispatched").length} accent={COLORS.green} />
      </div>

      <Panel style={{ padding: 20 }}>
        <SectionLabel eyebrow={`${depot.name}, ${depot.state}`} title="Incoming bookings" />
        {relevant.length === 0 ? (
          <EmptyState text="No customer bookings for this depot yet. They'll appear here the moment a customer books, before payment even completes." />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[...relevant].reverse().map(b => {
              const product = PRODUCTS.find(p => p.id === b.productId);
              const meta = statusMeta[b.status] || statusMeta.blocked;
              return (
                <div key={b.id} style={{
                  display: "flex", flexDirection: "column", gap: 10,
                  background: COLORS.panelAlt, border: `1px solid ${COLORS.line}`, borderRadius: 9, padding: 14,
                }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10 }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6, flexWrap: "wrap" }}>
                        <span style={{ fontFamily: FONTS.mono, fontWeight: 700 }}>{b.id}</span>
                        <Pill tone={meta.tone}>{meta.label}</Pill>
                        {b.otpSent && !b.otpVerified && <Pill tone="pending" icon={ShieldCheck}>OTP sent</Pill>}
                      </div>
                      <div style={{ fontSize: 12.5, color: COLORS.sub }}>
                        {product?.name} · Batch <b style={{ color: COLORS.ink, fontFamily: FONTS.mono }}>{b.batchId}</b> · {b.qty} MT
                      </div>
                      {b.vehicleDetails && (
                        <div style={{ fontSize: 12, color: COLORS.sub, marginTop: 4, display: "flex", gap: 6, alignItems: "center" }}>
                          <Truck size={12} /> {b.vehicleDetails.vehicleNo} · {b.vehicleDetails.driverMobile} · {b.vehicleDetails.liftWindow}
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center" }}>
                      {b.status === "dispatched" ? (
                        <CheckCircle2 size={20} color={COLORS.green} />
                      ) : b.vehicleArrived ? (
                        <Pill tone="pending" icon={Timer}>Awaiting OTP entry by customer</Pill>
                      ) : b.status === "ready" ? (
                        <Pill tone="info" icon={Clock}>Vehicle not yet reported</Pill>
                      ) : (
                        <CircleDot size={16} color={COLORS.sub} />
                      )}
                    </div>
                  </div>
                  {b.status === "blocked" && (
                    <WindowEditor booking={b} onUpdate={(hours) => updateWindow(b, hours)} />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}

const WindowEditor = ({ booking, onUpdate }) => {
  const [hours, setHours] = useState(booking.windowHours || DEFAULT_WINDOW_HOURS);
  const dirty = hours !== (booking.windowHours || DEFAULT_WINDOW_HOURS);
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
      background: COLORS.panel, border: `1px solid ${COLORS.line}`, borderRadius: 7, padding: "9px 12px",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, color: COLORS.sub, fontSize: 12.5 }}>
        <Timer size={13} /> Payment window
      </div>
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
        {WINDOW_HOUR_OPTIONS.map(h => (
          <button key={h} onClick={() => setHours(h)}
            style={{
              padding: "5px 10px", borderRadius: 15, fontSize: 12, cursor: "pointer",
              fontFamily: FONTS.mono, fontWeight: 600,
              background: hours === h ? COLORS.copper : "transparent",
              color: hours === h ? COLORS.onAccent : COLORS.sub,
              border: `1px solid ${hours === h ? COLORS.copper : COLORS.line}`,
            }}>
            {h} hr
          </button>
        ))}
      </div>
      <div style={{ flex: 1 }} />
      <span style={{ fontSize: 11.5, color: COLORS.sub }}>
        Currently {booking.windowHours || DEFAULT_WINDOW_HOURS} hr from booking time
      </span>
      <Button
        variant={dirty ? "primary" : "secondary"}
        disabled={!dirty}
        onClick={() => onUpdate(hours)}
        style={{ padding: "6px 12px", fontSize: 12.5 }}
      >
        Apply
      </Button>
    </div>
  );
};
