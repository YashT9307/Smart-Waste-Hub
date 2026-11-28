import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Coins,
  Star,
  Trophy,
  Leaf,
  Gift,
  CheckCircle2,
  Medal,
  Recycle,
  Crown,
  Trash2,
  Sprout,
  Ticket,
  ArrowUp,
  ArrowRight,
  User as Lock,
} from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";

/* -------------------------------------------------------------------------- */
/*  Spin wheel config                                                          */
/* -------------------------------------------------------------------------- */
// The slices (labels/values) and their real odds live on the SERVER (/api/rewards/summary).
// Here we only choose colours, alternating green / white.
const SEGMENT_COLORS = [
  { color: "#0f7a3a", text: "#ffffff" },
  { color: "#ffffff", text: "#0f7a3a" },
];
const DEFAULT_SEGMENTS = [
  { label: "₹10", value: 10 }, { label: "₹20", value: 20 }, { label: "₹30", value: 30 },
  { label: "₹50", value: 50 }, { label: "₹75", value: 75 }, { label: "₹100", value: 100 },
];
const RADIUS = 100;
const CENTER = 100;
const WHEEL_SIZE = 168;
const PEG_COUNT = 12;

/* -------------------------------------------------------------------------- */
/*  Geometry helpers                                                           */
/* -------------------------------------------------------------------------- */
function polarToCartesian(cx, cy, r, angleDeg) {
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(angleRad), y: cy + r * Math.sin(angleRad) };
}

function describeSlice(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

/* -------------------------------------------------------------------------- */
/*  Confetti burst (fires after the wheel lands)                               */
/* -------------------------------------------------------------------------- */
const CONFETTI_COLORS = ["#1fb262", "#facc15", "#ef4444", "#3b82f6", "#f472b6", "#fb923c"];

function ConfettiBurst({ active }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 0.4,
        duration: 2.2 + Math.random() * 1.2,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 6 + Math.random() * 6,
        drift: (Math.random() - 0.5) * 200,
      })),
    []
  );

  if (!active) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden">
      <style>{`
        @keyframes confetti-fall {
          0% { transform: translate(0, -10vh) rotate(0deg); opacity: 1; }
          100% { transform: translate(var(--drift), 110vh) rotate(720deg); opacity: 0.9; }
        }
      `}</style>
      {pieces.map((p) => (
        <span
          key={p.id}
          style={{
            position: "absolute",
            left: `${p.left}%`,
            top: 0,
            width: p.size,
            height: p.size * 0.4,
            backgroundColor: p.color,
            borderRadius: 2,
            animation: `confetti-fall ${p.duration}s ease-in ${p.delay}s forwards`,
            "--drift": `${p.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Spin wheel                                                                 */
/* -------------------------------------------------------------------------- */
function SpinWheel({ segments, wheel, onSpun }) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState(null);
  const [celebrating, setCelebrating] = useState(false);
  const [error, setError] = useState("");
  const WHEEL_SEGMENTS = segments?.length ? segments : DEFAULT_SEGMENTS;
  const SEG_ANGLE = 360 / WHEEL_SEGMENTS.length;
  const unlocked = Boolean(wheel?.unlocked);

  // The SERVER decides the prize (and checks the 500-point gate); we only animate to it.
  const spin = async () => {
    if (spinning || !unlocked) return;
    setError("");
    setResult(null);
    setSpinning(true);
    let data;
    try {
      data = await api.post("/rewards/spin");
    } catch (err) {
      setSpinning(false);
      setError(err.message);
      onSpun?.();
      return;
    }
    const winnerCenterAngle = data.index * SEG_ANGLE + SEG_ANGLE / 2;
    const desiredMod = (360 - winnerCenterAngle) % 360;
    const delta = (((desiredMod - (rotation % 360)) % 360) + 360) % 360;
    setRotation(rotation + 360 * 6 + delta);
    setTimeout(() => {
      setSpinning(false);
      setResult(data.prize);
      onSpun?.(data);
      setCelebrating(true);
      setTimeout(() => setCelebrating(false), 3200);
    }, 4200);
  };
  const c = WHEEL_SIZE / 2;

  return (
    <div className="flex flex-col items-center">
      <ConfettiBurst active={celebrating} />

      <div
        className="relative mb-3"
        style={{
          width: WHEEL_SIZE,
          height: WHEEL_SIZE,
          filter: "drop-shadow(0 8px 12px rgba(0,0,0,0.22))",
        }}
      >
        {/* pointer */}
        <div className="absolute left-1/2 -top-3 z-30 -translate-x-1/2">
          <svg width="22" height="26" viewBox="0 0 24 28">
            <path d="M12 28 L1 5 Q12 -4 23 5 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
            <circle cx="12" cy="7" r="2.5" fill="#7f1d1d" />
          </svg>
        </div>

        {/* outer gold rim */}
        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-amber-200 via-amber-500 to-amber-700" />
        <div className="absolute inset-[6px] rounded-full bg-amber-50" />

        {/* rim pegs */}
        {Array.from({ length: PEG_COUNT }, (_, i) => {
          const pos = polarToCartesian(c, c, c - 4, (360 / PEG_COUNT) * i);
          return (
            <span
              key={i}
              className="absolute z-20 h-2 w-2 rounded-full bg-gradient-to-br from-yellow-100 to-amber-600 shadow"
              style={{ left: pos.x - 4, top: pos.y - 4 }}
            />
          );
        })}

        {/* rotating slice disc */}
        <div
          className="absolute inset-[10px] overflow-hidden rounded-full shadow-[inset_0_0_14px_rgba(0,0,0,0.35)]"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? "transform 4.2s cubic-bezier(0.15, 0.65, 0.2, 1)" : "none",
          }}
        >
          <svg viewBox="0 0 200 200" className="h-full w-full">
            {WHEEL_SEGMENTS.map((s, i) => {
              const startAngle = i * SEG_ANGLE;
              const endAngle = (i + 1) * SEG_ANGLE;
              const midAngle = startAngle + SEG_ANGLE / 2;
              const textPos = polarToCartesian(CENTER, CENTER, RADIUS * 0.66, midAngle);
              return (
                <g key={i}>
                  <path
                    d={describeSlice(CENTER, CENTER, RADIUS, startAngle, endAngle)}
                    fill={SEGMENT_COLORS[i % 2].color}
                    stroke="#fde68a"
                    strokeWidth="2"
                  />
                  <text
                    x={textPos.x}
                    y={textPos.y}
                    fill={SEGMENT_COLORS[i % 2].text}
                    fontSize="17"
                    fontWeight="800"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${midAngle}, ${textPos.x}, ${textPos.y})`}
                  >
                    {s.label}
                  </text>
                </g>
              );
            })}
          </svg>
          <div
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background:
                "radial-gradient(circle at 35% 25%, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.1) 30%, rgba(255,255,255,0) 55%)",
            }}
          />
        </div>

        {/* centre hub */}
        <div className="absolute left-1/2 top-1/2 z-20 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-br from-amber-200 via-amber-500 to-amber-700 shadow-lg ring-2 ring-amber-100">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-amber-700 ring-1 ring-amber-200">
            <Coins size={14} className="text-amber-50" />
          </div>
        </div>
      </div>

      <p className="mb-3 text-[11px] leading-snug text-gray-500">
        Amount will be credited as
        <br />
        voucher / cashback after verification.
      </p>

      {result && (
        <p className="mb-2 text-xs font-semibold text-brand-600">🎉 You won {result.label}!</p>
      )}
      <button
        onClick={spin}
        disabled={spinning || !unlocked}
        className="btn-primary w-full py-2 text-xs disabled:opacity-60"
      >
        {!unlocked && !spinning ? <Lock size={14} /> : <Gift size={14} />}{" "}
        {spinning ? "Spinning..." : unlocked ? "Spin the Wheel" : "Locked"}
      </button>
      {!unlocked && (
        <p className="mt-1.5 text-[10px] text-gray-500">
          Earn {wheel?.pointsUntilUnlock ?? 500} more points to unlock ({wheel?.points ?? 0}/{wheel?.threshold ?? 500}).
        </p>
      )}
      {unlocked && !spinning && (
        <p className="mt-1.5 text-[10px] text-gray-400">Each spin uses {wheel?.threshold ?? 500} wheel points.</p>
      )}
      {error && <p className="mt-1.5 text-[10px] text-red-500">{error}</p>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Small illustrations (SVG stand-ins — swap for your own art if you have it) */
/* -------------------------------------------------------------------------- */
function SmartBinArt() {
  return (
    <svg viewBox="0 0 120 130" className="h-[118px] w-[104px]">
      <ellipse cx="60" cy="124" rx="40" ry="5" fill="#000" opacity="0.12" />
      <path d="M22 30 L98 30 L91 116 Q90 122 84 122 L36 122 Q30 122 29 116 Z" fill="#2f3532" />
      <path d="M22 30 L38 30 L36 122 L30 122 Q29 122 29 116 Z" fill="#000" opacity="0.15" />
      <rect x="14" y="14" width="92" height="18" rx="6" fill="#17803d" />
      <rect x="14" y="14" width="92" height="7" rx="4" fill="#fff" opacity="0.18" />
      <rect x="44" y="6" width="32" height="9" rx="4" fill="#1f2421" />
      <rect x="44" y="52" width="32" height="34" rx="6" fill="#fff" opacity="0.08" />
      <text x="60" y="80" textAnchor="middle" fontSize="30" fill="#4ade80">
        ♻
      </text>
    </svg>
  );
}

function GiftArt() {
  return (
    <svg viewBox="0 0 200 130" className="h-[120px] w-[190px]">
      <ellipse cx="100" cy="122" rx="80" ry="6" fill="#000" opacity="0.1" />
      <rect x="52" y="52" width="96" height="66" rx="6" fill="#16a34a" />
      <rect x="52" y="52" width="96" height="14" fill="#fff" opacity="0.12" />
      <rect x="44" y="38" width="112" height="20" rx="5" fill="#22c55e" />
      <rect x="94" y="38" width="12" height="80" fill="#bbf7d0" />
      <path d="M100 38 C78 12 52 22 72 38 Z" fill="#4ade80" />
      <path d="M100 38 C122 12 148 22 128 38 Z" fill="#4ade80" />
      <path d="M100 86 l5 -12 5 12 12 1 -9 8 3 12 -11 -7 -11 7 3 -12 -9 -8 z" transform="translate(-5 -4) scale(1.15)" fill="#fff" />
      <circle cx="162" cy="108" r="9" fill="#fbbf24" stroke="#d97706" strokeWidth="2" />
      <circle cx="176" cy="114" r="8" fill="#fbbf24" stroke="#d97706" strokeWidth="2" />
      <circle cx="30" cy="112" r="8" fill="#fbbf24" stroke="#d97706" strokeWidth="2" />
    </svg>
  );
}

function ShieldBadge({ id, from, to, icon: Icon }) {
  return (
    <div className="relative mx-auto h-[52px] w-11">
      <svg viewBox="0 0 48 56" className="h-full w-full drop-shadow">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <path
          d="M24 2 L44 9 V28 C44 40 35 49 24 54 C13 49 4 40 4 28 V9 Z"
          fill={`url(#${id})`}
          stroke={to}
          strokeWidth="1.5"
        />
        <path
          d="M24 7 L39 12.5 V28 C39 37 32 44 24 48 C16 44 9 37 9 28 V12.5 Z"
          fill="#fff"
          opacity="0.16"
        />
      </svg>
      <Icon size={18} className="absolute left-1/2 top-[45%] -translate-x-1/2 -translate-y-1/2 text-white" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Monthly progress chart (dependency-free SVG)                               */
/* -------------------------------------------------------------------------- */
const CHART = { w: 420, h: 170, left: 34, right: 10, top: 14, bottom: 24 };

function niceMax(v) {
  if (v <= 100) return 100;
  const step = Math.pow(10, Math.floor(Math.log10(v)));
  return Math.ceil(v / step) * step;
}

// `data` = [[dayOfMonth, cumulativePointsEarnedThisMonth], ...] built from the real ledger.
function ProgressChart({ data, daysInMonth, monthLabel }) {
  const plotW = CHART.w - CHART.left - CHART.right;
  const plotH = CHART.h - CHART.top - CHART.bottom;
  const maxV = niceMax(Math.max(0, ...data.map(([, v]) => v)));
  const x = (d) => CHART.left + ((d - 1) / Math.max(1, daysInMonth - 1)) * plotW;
  const y = (v) => CHART.top + plotH - (v / maxV) * plotH;
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => Math.round(maxV * f));

  const pts = data.map(([d, v]) => [x(d), y(v)]);
  let line = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    line += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
  }
  const area = `${line} L ${pts[pts.length - 1][0]} ${y(0)} L ${pts[0][0]} ${y(0)} Z`;
  const focus = data[data.length - 1];
  const fx = x(focus[0]);
  const fy = y(focus[1]);
  const labelDays = [1, Math.round(daysInMonth / 4), Math.round(daysInMonth / 2), Math.round((daysInMonth * 3) / 4), daysInMonth];

  return (
    <svg viewBox={`0 0 ${CHART.w} ${CHART.h}`} className="w-full">
      <defs>
        <linearGradient id="prog-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#22c55e" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {ticks.map((v) => (
        <g key={v}>
          <line x1={CHART.left} x2={CHART.w - CHART.right} y1={y(v)} y2={y(v)} stroke="#eef2ef" />
          <text x={CHART.left - 6} y={y(v) + 3} textAnchor="end" fontSize="8" fill="#6b7280">
            {v}
          </text>
        </g>
      ))}

      {labelDays.map((d) => (
        <text key={d} x={x(d)} y={CHART.h - 6} textAnchor="middle" fontSize="8" fill="#6b7280">
          {d} {monthLabel}
        </text>
      ))}

      <path d={area} fill="url(#prog-area)" />
      <path d={line} fill="none" stroke="#15803d" strokeWidth="1.8" strokeLinecap="round" />
      {data.map(([d, v]) => (
        <circle key={d} cx={x(d)} cy={y(v)} r="2" fill="#15803d" />
      ))}

      <line x1={fx} x2={fx} y1={fy} y2={y(0)} stroke="#15803d" strokeDasharray="3 3" />
      <circle cx={fx} cy={fy} r="4.5" fill="#fff" stroke="#15803d" strokeWidth="2" />
      <rect x={Math.min(fx - 15, CHART.w - 34)} y={Math.max(0, fy - 26)} width="30" height="17" rx="5" fill="#15803d" />
      <text x={Math.min(fx, CHART.w - 19)} y={Math.max(0, fy - 26) + 11.5} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">
        {focus[1]}
      </text>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function ProgressBar({ value, max }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
      <div
        className="h-full rounded-full bg-brand-600"
        style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
      />
    </div>
  );
}

function CoinChip({ children }) {
  return (
    <span className="flex items-center gap-1 text-xs font-bold text-brand-600">
      {children}
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] text-white shadow-sm">
        ●
      </span>
    </span>
  );
}

const STATIC_CONFETTI = [
  { l: "5%", t: "6%", c: "#f59e0b", r: 30 },
  { l: "12%", t: "20%", c: "#3b82f6", r: -25 },
  { l: "22%", t: "4%", c: "#ef4444", r: 60 },
  { l: "30%", t: "14%", c: "#10b981", r: 10 },
  { l: "41%", t: "3%", c: "#f472b6", r: -50 },
  { l: "56%", t: "9%", c: "#3b82f6", r: 40 },
  { l: "66%", t: "4%", c: "#f59e0b", r: -15 },
  { l: "78%", t: "16%", c: "#ef4444", r: 70 },
  { l: "87%", t: "6%", c: "#10b981", r: -40 },
  { l: "94%", t: "18%", c: "#3b82f6", r: 20 },
  { l: "3%", t: "34%", c: "#10b981", r: 50 },
  { l: "96%", t: "38%", c: "#f472b6", r: -30 },
];

const REDEEM_ITEMS = [
  { id: "smartbin-20", title: "SmartBin 20% OFF", sub: "Get 20% discount on SmartBin", points: "500 Points", icon: Trash2, tint: "bg-gray-100 text-gray-700" },
  { id: "plant-tree", title: "Plant a Tree", sub: "Contribute to a greener planet", points: "300 Points", icon: Sprout, tint: "bg-green-100 text-green-700" },
  { id: "voucher-50", title: "₹50 Gift Voucher", sub: "Shopping voucher worth ₹50", points: "250 Points", icon: Ticket, tint: "bg-amber-100 text-amber-700" },
];

const MEDAL_COLORS = ["#f59e0b", "#94a3b8", "#ea580c"];

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */
export default function Rewards() {
  const { user, rewardHistory, rewardSummary, refreshRewards, pushToast } = useApp();
  const [leaders, setLeaders] = useState([]);
  const [redeeming, setRedeeming] = useState(null);

  useEffect(() => {
    refreshRewards().catch(() => {});
    api.get("/leaderboard").then((d) => setLeaders(d.leaderboard)).catch(() => {});
  }, [refreshRewards]);

  const wheel = rewardSummary?.wheel;
  const firstName = user.name?.split(" ")[0] ?? "there";

  const stats = [
    {
      icon: Coins,
      label: "Green Coins Balance",
      value: user.greenCoins,
      note: "1 Coin = 1 Point",
      bg: "from-emerald-50 to-violet-50 border-violet-100",
      iconBox: "bg-amber-100 text-amber-600",
      art: <Coins size={38} className="text-amber-400" />,
    },
    {
      icon: Star,
      label: "Total Eco Points",
      value: user.ecoPoints,
      note: "Great job! Keep it up!",
      bg: "from-violet-50 to-white border-violet-100",
      iconBox: "bg-green-100 text-green-600",
      art: <Leaf size={20} className="text-brand-600" />,
    },
    {
      icon: Trophy,
      label: "Current Rank (City)",
      value: rewardSummary ? rewardSummary.cityRank : "--",
      note: rewardSummary ? `out of ${Number(rewardSummary.cityTotalUsers).toLocaleString("en-IN")} users` : "",
      bg: "from-orange-50 to-amber-50 border-orange-100",
      iconBox: "bg-amber-100 text-amber-600",
    },
    {
      icon: Leaf,
      label: "Your Level",
      value: user.level,
      note: `${user.levelXP ?? 0} / ${user.levelMaxXP ?? 500} XP to next level`,
      bg: "from-sky-50 to-blue-50 border-sky-100",
      iconBox: "bg-green-100 text-green-600",
    },
  ];

  const handleRedeem = async (item) => {
    if (redeeming) return;
    setRedeeming(item.id);
    try {
      const res = await api.post("/rewards/redeem", { itemId: item.id });
      pushToast({ title: "Reward claimed!", desc: res.code ? `${item.title} — your code: ${res.code}` : `${item.title} will be processed within 48 hrs.` });
    } catch (err) {
      pushToast({ title: "Couldn't redeem", desc: err.message });
    } finally {
      setRedeeming(null);
    }
  };

  const historyRows = rewardHistory.slice(0, 4).map((h) => ({
    date: h.date ?? "--",
    description: h.description ?? "--",
    points: `${h.points >= 0 ? "+" : ""}${h.points}`,
    type: h.type ?? "Earned",
    status: h.status ?? "Completed",
  }));

  // ---- this month's real numbers, from the ledger ----
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const monthLabel = now.toLocaleString("en-IN", { month: "short" });
  const earnedThisMonth = rewardHistory.filter(
    (h) => h.type === "Earned" && h.points > 0 && new Date(h.createdAt).getMonth() === now.getMonth() && new Date(h.createdAt).getFullYear() === now.getFullYear()
  );
  const monthTotal = earnedThisMonth.reduce((sum, h) => sum + h.points, 0);
  const chartData = useMemo(() => {
    const perDay = new Map();
    earnedThisMonth.forEach((h) => {
      const d = new Date(h.createdAt).getDate();
      perDay.set(d, (perDay.get(d) || 0) + h.points);
    });
    let running = 0;
    const out = [[1, 0]];
    [...perDay.keys()].sort((a, b) => a - b).forEach((d) => {
      running += perDay.get(d);
      if (d === 1) out[0] = [1, running];
      else out.push([d, running]);
    });
    if (out[out.length - 1][0] !== now.getDate() && now.getDate() > 1) out.push([now.getDate(), running]);
    return out.length > 1 ? out : [[1, 0], [Math.max(2, now.getDate()), monthTotal]];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rewardHistory]);

  // Prices come from the server catalogue; the local table only supplies icons/colours.
  const redeemList = (rewardSummary?.catalog || []).map((c) => ({
    ...c,
    icon: REDEEM_ITEMS.find((r) => r.id === c.id)?.icon || Gift,
    tint: REDEEM_ITEMS.find((r) => r.id === c.id)?.tint || "bg-gray-100 text-gray-700",
  }));
  const smartbinItem = redeemList.find((r) => r.id === "smartbin-20");

  // Next milestone from the user's lifetime eco points (real data).
  const MILESTONES = [500, 750, 1000, 1500, 2500, 5000, 10000]; // first milestone is 500 (250 removed)
  const nextMilestone = MILESTONES.find((m) => user.ecoPoints < m) || null;
  const prevMilestone = [...MILESTONES].reverse().find((m) => user.ecoPoints >= m) || 0;
  const pct = nextMilestone ? Math.min(100, ((user.ecoPoints - prevMilestone) / (nextMilestone - prevMilestone)) * 100) : 100;
  const marks = nextMilestone ? [prevMilestone, Math.round((prevMilestone + nextMilestone) / 2), nextMilestone] : [prevMilestone];

  const actionsThisMonth = earnedThisMonth.length;
  const leaderboard = leaders;
  const myRank = rewardSummary?.cityRank;

  return (
    <DashboardLayout>
      {/* ------------------------------- Header ------------------------------ */}
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-900">
            Rewards <span className="text-brand-600">Dashboard</span>
          </h1>
          <p className="mt-1 text-xs text-gray-500">
            Earn Green Points by taking action and redeem exciting rewards!
          </p>
        </div>
      </div>

      {/* -------------------------------- Stats ------------------------------ */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ icon: Icon, label, value, unit, note, noteAfter, bg, iconBox, art }) => (
          <div key={label} className={`rounded-xl border bg-gradient-to-br p-4 ${bg}`}>
            <div className="mb-2 flex items-center gap-2">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full ${iconBox}`}>
                <Icon size={13} />
              </span>
              <span className="text-[11px] text-gray-600">{label}</span>
            </div>
            <div className="flex items-center justify-between">
              <p className="text-3xl font-bold text-gray-900">
                {value}
                {unit && <span className="ml-1 text-base font-semibold">{unit}</span>}
              </p>
              {art}
            </div>
            <p className="mt-1 text-[11px] text-gray-500">
              {note} {noteAfter}
            </p>
          </div>
        ))}
      </div>

      {/* ---------------------------- Milestone bar -------------------------- */}
      <div className="card mb-4 flex flex-col gap-4 md:flex-row md:items-center">
        <div className="flex flex-1 items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-green-100 to-emerald-200 ring-4 ring-green-50">
            <Trophy size={30} className="text-amber-500" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-brand-600">You have reached {user.ecoPoints} Green Points! 🎉</p>
            <p className="mb-3 text-xs text-gray-500">{nextMilestone ? `Keep going! Next milestone is ${nextMilestone} points.` : "You have reached every milestone. Legendary!"}</p>

            <div className="relative h-2 w-full rounded-full bg-gray-200">
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
              <span
                className="absolute top-1/2 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-amber-400 shadow"
                style={{ left: `${pct}%` }}
              >
                <Star size={10} className="fill-white text-white" />
              </span>
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-gray-500">
              {marks.map((m) => (
                <span key={m}>{m}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-gray-100 pt-3 md:w-56 md:justify-start md:border-l md:border-t-0 md:pl-5 md:pt-0">
          <div>
            <p className="text-[11px] text-gray-500">Next Milestone</p>
            <p className="text-2xl font-bold text-gray-900">
              {nextMilestone ?? "--"} <span className="text-[11px] font-normal text-gray-500">Points</span>
            </p>
            <p className="text-[11px] text-gray-500">{nextMilestone ? `${nextMilestone - user.ecoPoints} points to go` : "All done"}</p>
          </div>
          <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-brand-600 text-brand-600">
            <Gift size={22} />
          </div>
        </div>
      </div>

      {/* --------------------------- Main two-column ------------------------- */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        {/* ------------------------------ Left ------------------------------ */}
        <div className="space-y-4">
          {/* Spin wheel + SmartBin coupon (both validated by the server) */}
          <div className="card relative overflow-hidden bg-gradient-to-b from-orange-50/50 to-white">
            {STATIC_CONFETTI.map((p, i) => (
              <span
                key={i}
                className="pointer-events-none absolute h-2.5 w-1 rounded-sm"
                style={{ left: p.l, top: p.t, backgroundColor: p.c, transform: `rotate(${p.r}deg)` }}
              />
            ))}

            <div className="relative mb-5 text-center">
              <p className="text-lg font-bold text-gray-900">Congratulations, {firstName}!</p>
              <p className="mt-1 text-sm font-medium text-gray-800">You have {user.greenCoins} Green Coins to spend.</p>
              <p className="mt-2 text-xs text-gray-600">Spin the wheel when it unlocks, or redeem your coins for a reward.</p>
            </div>

            <div className="relative grid gap-5 sm:grid-cols-2">
              <div className="relative rounded-xl border border-brand-600/30 bg-white px-4 pb-4 pt-6 text-center">
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-600 px-3 py-1 text-[11px] font-medium text-white">Lucky Wheel</span>
                <p className="mb-1 text-lg font-bold text-brand-600">Win up to ₹100</p>
                <p className="mb-4 text-[11px] text-gray-600">Unlocks at {wheel?.threshold ?? 500} wheel points.<br />Prize is credited within 48 hrs.</p>
                <SpinWheel segments={wheel?.segments} wheel={wheel} onSpun={() => refreshRewards().catch(() => {})} />
              </div>

              <div className="relative flex flex-col rounded-xl border border-brand-600/30 bg-white px-4 pb-4 pt-6 text-center">
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-600 px-3 py-1 text-[11px] font-medium text-white">Shop SmartBin</span>
                <p className="mb-1 text-lg font-bold text-brand-600">20% OFF a SmartBin</p>
                <p className="mb-4 text-[11px] text-gray-600">Costs {smartbinItem?.cost ?? 500} Green Coins.</p>
                <div className="relative mx-auto mb-4 flex h-[150px] w-full items-center justify-center">
                  <SmartBinArt />
                  <div className="absolute right-0 top-1 flex h-[84px] w-[84px] flex-col items-center justify-center rounded-full bg-brand-600 text-white shadow-lg ring-2 ring-white">
                    <span className="absolute inset-1 rounded-full border border-dashed border-white/60" />
                    <span className="text-2xl font-extrabold leading-none">20%</span>
                    <span className="text-lg font-extrabold leading-none">OFF</span>
                  </div>
                </div>
                <p className="mb-3 mt-auto text-[11px] leading-snug text-gray-500">Coupon is generated instantly. Valid for one purchase.</p>
                <button
                  onClick={() => smartbinItem && handleRedeem(smartbinItem)}
                  disabled={!smartbinItem || redeeming !== null || user.greenCoins < (smartbinItem?.cost ?? 0)}
                  className="btn-primary w-full py-2 text-xs disabled:opacity-60"
                >
                  <Ticket size={14} /> {user.greenCoins < (smartbinItem?.cost ?? 0) ? `Need ${(smartbinItem?.cost ?? 0) - user.greenCoins} more coins` : "Get 20% Discount Coupon"}
                </button>
              </div>
            </div>
          </div>

          {/* Monthly progress + Redeem */}
          <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
            <div className="card">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold">Monthly Progress</p>
                <span className="text-[11px] text-brand-600">This Month</span>
              </div>
              <ProgressChart data={chartData} daysInMonth={daysInMonth} monthLabel={monthLabel} />
              <div className="mt-3 grid grid-cols-4 gap-2">
                {[
                  { l: "Earned This Month", v: String(monthTotal), s: "Points" },
                  { l: "Actions Completed", v: String(actionsThisMonth), s: "Activities" },
                  { l: "Waste Recycled", v: String(user.wasteRecycledKg ?? 0), u: "kg", s: "Total" },
                  { l: "City Rank", v: myRank ? `#${myRank}` : "--", s: "Right now" },
                ].map((m) => (
                  <div key={m.l} className="rounded-lg border border-gray-100 p-2 text-center">
                    <p className="text-[9px] text-gray-500">{m.l}</p>
                    <p className="flex items-center justify-center text-base font-bold text-gray-900">
                      {m.up && <ArrowUp size={12} className="mr-0.5 text-brand-600" />}
                      {m.v}
                      {m.u && <span className="ml-0.5 text-[10px]">{m.u}</span>}
                    </p>
                    <p className="text-[9px] text-gray-500">{m.s}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="card flex flex-col">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold">Redeem Rewards</p>
              </div>
              <div className="flex-1 divide-y divide-gray-100">
                {redeemList.map(({ id, title, cost, icon: Icon, tint }) => (
                  <div key={id} className="flex items-center gap-2 py-2.5">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tint}`}>
                      <Icon size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-gray-900">{title}</p>
                      <p className="text-[9px] font-semibold text-brand-600">{cost} Green Coins</p>
                    </div>
                    <button
                      onClick={() => handleRedeem({ id, title })}
                      disabled={redeeming !== null || user.greenCoins < cost}
                      className="rounded-md border border-brand-600 px-2.5 py-1 text-[11px] font-medium text-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {redeeming === id ? "..." : "Redeem"}
                    </button>
                  </div>
                ))}
                {redeemList.length === 0 && <p className="py-6 text-center text-[11px] text-gray-400">Loading rewards...</p>}
              </div>
              <Link to="/rewards-history" className="btn-primary mt-3 w-full py-2 text-xs">
                <Gift size={14} /> View Reward History
              </Link>
            </div>
          </div>
        </div>

        {/* ------------------------------ Right ----------------------------- */}
        <div className="space-y-4">
          {/* Achievement badges (earned from real totals) */}
          <div className="card">
            <p className="mb-3 text-sm font-semibold">Achievement Badges</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { id: "b1", name: "Waste Warrior", from: "#22c55e", to: "#15803d", icon: Recycle, earned: user.ecoPoints >= 250 },
                { id: "b2", name: "Eco Collector", from: "#60a5fa", to: "#2563eb", icon: Star, earned: user.ecoPoints >= 750 },
                { id: "b3", name: "Green Champion", from: "#fbbf24", to: "#d97706", icon: Crown, earned: user.ecoPoints >= 1500 },
              ].map((b) => (
                <div key={b.id} className={b.earned ? "" : "opacity-30 grayscale"}>
                  <ShieldBadge id={b.id} from={b.from} to={b.to} icon={b.icon} />
                  <p className="mt-1 text-[10px] leading-tight text-gray-600">{b.name}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-[10px] text-gray-400">Unlocked at 250 / 750 / 1500 eco points</p>
          </div>

          {/* Wheel progress */}
          <div className="card">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">Wheel Progress</p>
            </div>
            <p className="mb-1 text-[11px] text-gray-500">{wheel?.points ?? 0} / {wheel?.threshold ?? 500} points to unlock the next spin</p>
            <ProgressBar value={Math.min(wheel?.points ?? 0, wheel?.threshold ?? 500)} max={wheel?.threshold ?? 500} />
            <p className="mt-2 text-[10px] text-gray-400">Scan waste with the AI assistant or register complaints to earn points.</p>
          </div>

          {/* Leaderboard */}
          <div className="card">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold">Leaderboard (City)</p>
            </div>
            <div className="space-y-1">
              {leaderboard.length === 0 && <p className="py-4 text-center text-[11px] text-gray-400">No ranking yet.</p>}
              {leaderboard.map((l, i) => (
                <div
                  key={`${l.name}-${i}`}
                  className={`flex items-center gap-2 rounded-lg p-2 text-xs ${l.isYou ? "bg-brand-50" : ""}`}
                >
                  <span className="flex w-5 justify-center text-gray-500">
                    {l.isYou ? (
                      <span className="font-semibold text-brand-600">{myRank}</span>
                    ) : i < 3 ? (
                      <Medal size={16} style={{ color: MEDAL_COLORS[i] }} />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <img src={l.avatar} className="h-7 w-7 rounded-full object-cover" alt="" />
                  <span className={`flex-1 ${l.isYou ? "font-semibold" : ""}`}>{l.name}</span>
                  <span className={`font-semibold ${l.isYou ? "text-brand-600" : ""}`}>
                    {Number(l.points).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ----------------------- Reward history + banner --------------------- */}
      <div className="mt-4 grid gap-4 md:grid-cols-[1.6fr_1fr]">
        <div className="card">
          <p className="mb-3 text-sm font-semibold">Reward History</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-[10px]">
              <thead>
                <tr className="border-b border-gray-100 text-gray-500">
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Description</th>
                  <th className="pb-2 font-medium">Points</th>
                  <th className="pb-2 font-medium">Type</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {historyRows.length === 0 && (
                  <tr><td colSpan={5} className="py-4 text-center text-gray-400">No activity yet — scan some waste to earn your first coins!</td></tr>
                )}
                {historyRows.map((h, i) => (
                  <tr key={i} className="border-b border-gray-50 text-gray-600">
                    <td className="py-2">{h.date}</td>
                    <td className="py-2">{h.description}</td>
                    <td className={`py-2 font-semibold ${String(h.points).startsWith("-") ? "text-red-500" : "text-brand-600"}`}>{h.points}</td>
                    <td className="py-2">{h.type}</td>
                    <td className="py-2">
                      <span className={`flex items-center gap-1 ${h.status === "Pending" ? "text-yellow-600" : "text-brand-600"}`}>
                        <CheckCircle2 size={11} /> {h.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 text-center">
            <Link to="/rewards-history" className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600">
              View All History <ArrowRight size={12} />
            </Link>
          </div>
        </div>

        <div className="card relative flex items-center justify-between overflow-hidden bg-gradient-to-br from-green-50 to-white">
          <div className="relative z-10 max-w-[55%]">
            <p className="text-base font-bold leading-snug text-brand-900">
              Collect more points, earn more rewards!
            </p>
            <p className="mb-3 mt-1 text-[11px] text-gray-500">Small actions today create a better tomorrow.</p>
            <Link to="/ask-ai" className="btn-primary px-4 py-2 text-xs">Start Contributing</Link>
          </div>
          <div className="absolute -bottom-2 right-0">
            <GiftArt />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}