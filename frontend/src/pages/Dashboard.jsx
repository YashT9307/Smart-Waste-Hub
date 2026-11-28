import Avatar from "../components/Avatar";
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Camera,
  AlertTriangle,
  MapPin,
  Calendar,
  Recycle,
  Gift,
  Leaf,
  Bell,
  Check,
  Lightbulb,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { TILE_URL, TILE_ATTRIBUTION, TILE_SUBDOMAINS } from "../lib/mapTiles";
import DashboardLayout from "../components/DashboardLayout";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import { timeAgo, greeting } from "../lib/format";
// Save these two illustrations in src/assets/
import heroArt from "../assets/dashboard-hero-art.png";
import tipBin from "../assets/dashboard-tip-bin.png";

/* ------------------------------------------------------------------ */
/* Leaflet marker setup (unchanged from the original)                  */
/* ------------------------------------------------------------------ */
// Same approach as NearbyBins.jsx: build colored pin icons with plain SVG
// instead of relying on Leaflet's default marker images (which don't
// resolve correctly with Vite/CRA bundlers).
function buildPinIcon(color, isSelected) {
  const size = isSelected ? 26 : 22;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="2">
      <path d="M12 21s-7-7.2-7-12a7 7 0 0 1 14 0c0 4.8-7 12-7 12z"/>
      <circle cx="12" cy="9" r="2.5" fill="${color}" fill-opacity="0.9" stroke="none"/>
    </svg>`;
  return L.divIcon({
    html: svg,
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
}

const youAreHereIcon = L.divIcon({
  html: `<div style="
    width:14px;height:14px;border-radius:9999px;
    background:#16a34a;border:2px solid white;
    box-shadow:0 0 0 2px rgba(22,163,74,0.35);
  "></div>`,
  className: "",
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

/* ------------------------------------------------------------------ */
/* Visual helpers                                                      */
/* ------------------------------------------------------------------ */

// Icon + tint for a Recent Activity row, based on keywords in its text
function getActivityVisual(desc = "") {
  const d = desc.toLowerCase();
  if (d.includes("scan")) return { icon: Camera, bg: "bg-green-100", color: "text-brand-600" };
  if (d.includes("complaint")) return { icon: Trash2, bg: "bg-blue-100", color: "text-blue-600" };
  if (d.includes("reward") || d.includes("challenge") || d.includes("coin"))
    return { icon: Gift, bg: "bg-purple-100", color: "text-purple-600" };
  return { icon: Recycle, bg: "bg-green-100", color: "text-brand-600" };
}

// Icon + tint for a Notification row, based on keywords in its title
function getNotificationVisual(title = "") {
  const t = title.toLowerCase();
  if (t.includes("pickup")) return { icon: Calendar, bg: "bg-blue-100", color: "text-blue-600" };
  if (t.includes("coin") || t.includes("reward")) return { icon: Gift, bg: "bg-purple-100", color: "text-purple-600" };
  return { icon: Bell, bg: "bg-green-100", color: "text-brand-600" };
}

// Tinted square (icon colour) per bin, inferred from its name / fill level
function binTone(bin) {
  const name = (bin.name || "").toLowerCase();
  if (name.includes("red") || name.includes("hazard")) return "bg-red-50 text-red-500";
  if (name.includes("blue") || name.includes("dry")) return "bg-blue-50 text-blue-600";
  if (name.includes("green") || name.includes("wet")) return "bg-green-50 text-brand-600";
  if (bin.fill >= 90) return "bg-red-50 text-red-500";
  if (bin.fill >= 60) return "bg-blue-50 text-blue-600";
  return "bg-green-50 text-brand-600";
}

function fillPill(fill) {
  if (fill >= 90) return "bg-red-50 text-red-600";
  if (fill >= 60) return "bg-orange-50 text-orange-600";
  return "bg-green-50 text-brand-700";
}

const card = "bg-white rounded-2xl border border-gray-100 shadow-sm p-5";
const primaryBtn = "bg-brand-600 hover:bg-brand-500 text-white font-medium transition-colors";

function CardTitle({ title, to, children }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-[15px] font-semibold text-gray-900">{title}</h2>
      {to && (
        <Link to={to} className="text-xs font-medium text-brand-600 hover:underline">
          View All
        </Link>
      )}
      {children}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, note }) {
  return (
    <div className="bg-white rounded-2xl border border-green-100 shadow-sm px-3 md:px-4 py-3.5 md:min-w-[170px] min-w-0">
      <div className="flex items-center gap-3">
        <span className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center shrink-0">
          <span className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center">
            <Icon size={17} strokeWidth={2.5} />
          </span>
        </span>
        <div>
          <p className="text-[11px] text-gray-600">{label}</p>
          <p className="text-2xl font-bold text-gray-900 leading-tight">{value}</p>
        </div>
      </div>
      <p className="text-xs text-gray-700 mt-2">{note}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Dashboard() {
  const { user, bins, notifications, rewardHistory, userLocation } = useApp();
  const recentActivity = rewardHistory.slice(0, 4);

  // Total Recycled Rate + recycled kg are calculated by the server from the user's AI scans.
  // Re-fetched whenever the user's points change (a new scan pushes a live "user:update").
  const [recycle, setRecycle] = useState(null);
  useEffect(() => {
    let alive = true;
    api
      .get("/user/stats")
      .then((r) => alive && setRecycle(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user.ecoPoints, user.wasteRecycledKg]);
  const recycledKg = recycle ? recycle.wasteRecycledKg : Number(user.wasteRecycledKg || 0);
  const recycledRate = recycle ? recycle.recycledRate : 0;

  // The ring fills towards the next target (500 -> 1000 -> 2500 ...), so it never stays "full".
  const eco = user.ecoPoints ?? 0;
  const maxScore = [500, 1000, 2500, 5000, 10000, 20000].find((m) => eco < m) ?? eco;
  const scorePct = Math.max(0, Math.min(1, (user.ecoPoints ?? 0) / maxScore));
  const ringR = 46;
  const circumference = 2 * Math.PI * ringR;
  const dashOffset = circumference * (1 - scorePct);

  // Same fallback center used in NearbyBins.jsx
  const center = userLocation || { lat: 21.1458, lng: 79.0882 };

  // Make sure every bin has coordinates to plot
  const binsWithCoords = useMemo(
    () =>
      bins.map((b, i) => {
        if (typeof b.lat === "number" && typeof b.lng === "number") return b;
        const angle = (i / bins.length) * 2 * Math.PI;
        const radius = 0.006; // ~600m
        return {
          ...b,
          lat: center.lat + radius * Math.cos(angle),
          lng: center.lng + radius * Math.sin(angle),
        };
      }),
    [bins, center.lat, center.lng]
  );

  const topBins = bins.slice(0, 3);

  const quickActions = [
    { to: "/ask-ai", label: "Scan Waste (AI)", icon: Camera, tile: "bg-brand-600 text-white shadow-md" },
    { to: "/report-waste", label: "Quick Complaint", icon: AlertTriangle, tile: "bg-green-50 text-brand-600" },
    { to: "/nearby-bins", label: "Nearby Bins", icon: MapPin, tile: "bg-blue-50 text-blue-600" },
    { to: "/complaints", label: "Pickup Schedule", icon: Calendar, tile: "bg-purple-50 text-purple-600" },
  ];

  return (
    <DashboardLayout>
      {/* ================= Greeting banner ================= */}
      <div className="relative overflow-hidden rounded-2xl border border-green-100 bg-gradient-to-r from-white via-green-50 to-green-100 flex items-stretch min-h-[176px] mb-5">
        <div className="flex-1 min-w-0 p-5 flex flex-col md:flex-row md:items-center gap-5 z-10">
          <div className="flex items-center gap-5 flex-1 min-w-0">
            <Avatar src={user.avatar} name={user.name} className="w-24 h-24 ring-4 ring-white shadow-md hidden sm:flex" textClass="text-3xl" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{greeting()}, {user.name.split(" ")[0]}! 👋</h1>
              <p className="text-sm text-gray-700 mt-2 max-w-[270px] leading-relaxed">
                Together, let's build a cleaner and greener tomorrow.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full md:w-auto md:shrink-0">
            <StatCard icon={Check} label="Green Coins" value={user.greenCoins} note={user.greenCoins > 0 ? "Keep earning!" : "Scan waste to earn"} />
            <StatCard icon={Recycle} label="Waste Recycled" value={`${recycledKg} kg`} note="Total recycled" />
            <div className="col-span-2 sm:col-span-1">
              <StatCard
                icon={TrendingUp}
                label="Total Recycled Rate"
                value={`${recycledRate}%`}
                note={recycle && recycle.scans > 0 ? `${recycle.wasteScannedKg} kg scanned` : "Scan waste to start"}
              />
            </div>
          </div>
        </div>

        {/* Illustration column — a real layout column so it never overlaps the stats */}
        <div className="hidden xl:block relative w-[340px] shrink-0 self-stretch">
          <img
            src={heroArt}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover [mask-image:linear-gradient(to_right,transparent,black_30%)]"
          />
        </div>
      </div>

      {/* ================= Tip / Quick actions / Pickup schedule ================= */}
      <div className="grid lg:grid-cols-[1.05fr_1.3fr_1fr] gap-4 mb-5">
        {/* Waste tip */}
        <div className="relative overflow-hidden rounded-2xl border border-green-100 bg-gradient-to-br from-green-50 to-green-100 p-5 min-h-[220px]">
          <img
            src={tipBin}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bottom-0 h-[82%] w-auto [mask-image:linear-gradient(to_right,transparent,black_35%)]"
          />
          <div className="relative z-10 max-w-[62%]">
            <div className="flex items-center gap-3 mb-4">
              <span className="w-9 h-9 rounded-full bg-green-100 border border-green-200 text-brand-600 flex items-center justify-center shrink-0">
                <Lightbulb size={18} />
              </span>
              <h2 className="text-[15px] font-semibold text-gray-900">Today's Waste Tip</h2>
            </div>
            <p className="text-[13px] leading-6 text-gray-800">
              Segregate your waste at home. It makes recycling easier and reduces pollution.
            </p>
            <Link
              to="/eco-hub"
              className={`${primaryBtn} inline-flex items-center text-[13px] px-7 py-2.5 rounded-lg mt-5`}
            >
              Learn More
            </Link>
          </div>
        </div>

        {/* Quick actions */}
        <div className={card}>
          <h2 className="text-[15px] font-semibold text-gray-900 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-4 gap-2">
            {quickActions.map(({ to, label, icon: Icon, tile }) => (
              <Link key={label} to={to} className="flex flex-col items-center gap-2 group">
                <span
                  className={`w-full max-w-[84px] aspect-square rounded-2xl flex items-center justify-center transition-transform group-hover:scale-[1.03] ${tile}`}
                >
                  <Icon size={32} />
                </span>
                <span className="text-xs text-gray-700 text-center leading-snug">{label}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Pickup schedule */}
        <div className={card}>
          <CardTitle title="Pickup Schedule" to="/complaints" />
          <div className="border border-gray-100 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-green-50 text-brand-600 flex items-center justify-center shrink-0">
                <Calendar size={20} />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-600">Next Pickup</p>
                <p className="text-sm font-semibold text-gray-900">Today, 7:00 PM</p>
              </div>
              <span className="text-xs font-medium bg-green-50 text-brand-700 rounded-md px-2.5 py-1 shrink-0">
                Dry Waste
              </span>
            </div>
            <div className="border-t border-gray-100 my-3" />
            <div className="flex items-center gap-3 pl-[52px]">
              <p className="flex-1 text-sm font-medium text-gray-900">Tomorrow, 7:00 PM</p>
              <span className="text-xs font-medium bg-blue-50 text-blue-700 rounded-md px-2.5 py-1 shrink-0">
                Wet Waste
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ================= Bins / Recent activity / Score + Notifications ================= */}
      <div className="grid lg:grid-cols-[1fr_1fr_1.2fr] gap-4 items-start">
        {/* Nearby bins */}
        <div className={card}>
          <CardTitle title="Nearby Garbage Bins" to="/nearby-bins" />

          <div className="h-32 rounded-lg mb-3 relative overflow-hidden z-0">
            <MapContainer
              center={[center.lat, center.lng]}
              zoom={14}
              scrollWheelZoom={false}
              dragging={false}
              doubleClickZoom={false}
              zoomControl={false}
              attributionControl={false}
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} subdomains={TILE_SUBDOMAINS} maxZoom={19} />
              <Marker position={[center.lat, center.lng]} icon={youAreHereIcon}>
                <Popup>You are here</Popup>
              </Marker>
              {binsWithCoords.map((b) => (
                <Marker key={b.id} position={[b.lat, b.lng]} icon={buildPinIcon(b.fill >= 90 ? "#ef4444" : "#34d399", false)}>
                  <Popup>
                    <strong>{b.name}</strong>
                    <br />
                    {b.type} · {b.fill}% full
                    <br />
                    {b.distance === "--" ? "Enable location for distance" : `${b.distance} away`}
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>

          <div className="divide-y divide-gray-100">
            {topBins.map((b) => (
              <div key={b.id} className="flex items-center gap-3 py-2.5">
                <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${binTone(b)}`}>
                  <Trash2 size={16} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-gray-900 truncate">{b.name}</p>
                  {b.distance && b.distance !== "--" && <p className="text-[11px] text-gray-500">{b.distance} away</p>}
                </div>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-md shrink-0 ${fillPill(b.fill)}`}>
                  {b.fill}% Full
                </span>
              </div>
            ))}
          </div>

          <Link
            to="/nearby-bins"
            className={`${primaryBtn} text-[13px] py-3 mt-3 w-full flex items-center justify-center gap-2 rounded-lg`}
          >
            <MapPin size={16} /> View All Bins on Map
          </Link>
        </div>

        {/* Recent activity */}
        <div className={card}>
          <CardTitle title="Recent Activity" to="/rewards" />
          <div className="border border-gray-100 rounded-xl divide-y divide-gray-100">
            {recentActivity.map((r, i) => {
              const { icon: Icon, bg, color } = getActivityVisual(r.desc);
              return (
                <div key={i} className="flex items-center gap-3 p-3">
                  <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${bg} ${color}`}>
                    <Icon size={18} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-gray-900">{r.desc}</p>
                    {r.subtitle && <p className="text-xs text-gray-500">{r.subtitle}</p>}
                    {r.createdAt && <p className="text-[11px] text-gray-400">{timeAgo(r.createdAt)}</p>}
                  </div>
                  <span className="text-[13px] text-brand-600 font-semibold flex items-center gap-1.5 shrink-0">
                    {r.points > 0 ? `+${r.points}` : r.points}
                    <span className="w-4 h-4 rounded-full bg-brand-600 text-white flex items-center justify-center">
                      <Recycle size={9} />
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Green score + latest notifications */}
        <div className="space-y-4 min-w-0">
          <div className={card}>
            <h2 className="text-[15px] font-semibold text-gray-900 mb-3">Your Green Score</h2>
            <div className="flex items-center gap-5">
              <div className="w-[120px] h-[120px] relative shrink-0">
                <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
                  <circle cx="55" cy="55" r={ringR} fill="none" stroke="#DCFCE7" strokeWidth="9" />
                  <circle
                    cx="55"
                    cy="55"
                    r={ringR}
                    fill="none"
                    stroke="#16A34A"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-bold text-gray-900 text-2xl leading-none">{user.ecoPoints}</span>
                  <span className="text-[11px] text-gray-400 mt-1">/{maxScore}</span>
                  <Leaf size={16} className="text-brand-600 mt-1" />
                </div>
              </div>
              <div>
                <p className="text-sm text-brand-600 font-semibold flex items-center gap-1.5">
                  {eco === 0 ? "Let's get started!" : eco < 250 ? "Good start!" : "Excellent Work!"} <Leaf size={14} />
                </p>
                <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                  {eco === 0
                    ? "Scan your first waste item with Ask AI to earn Green Points."
                    : `${maxScore - eco} more points to reach ${maxScore}. Keep it up!`}
                </p>
                <Link to="/rewards" className={`${primaryBtn} text-[13px] py-2.5 px-5 mt-3 inline-flex rounded-lg`}>
                  View Rewards
                </Link>
              </div>
            </div>
          </div>

          <div className={card}>
            <CardTitle title="Latest Notifications" to="/notifications" />
            <div className="divide-y divide-gray-100">
              {notifications.slice(0, 3).map((n) => {
                const { icon: Icon, bg, color } = getNotificationVisual(n.title);
                const sub = n.subtitle || n.desc;
                return (
                  <div key={n.id} className="flex items-center gap-3 py-3">
                    <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${bg} ${color}`}>
                      <Icon size={16} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-900 truncate">{n.title}</p>
                      {sub && <p className="text-[11px] text-gray-500 truncate">{sub}</p>}
                    </div>
                    <span className="flex items-center gap-2 text-[11px] text-gray-500 shrink-0">
                      {timeAgo(n.time)}
                      <span className="w-2 h-2 rounded-full bg-brand-600" />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}