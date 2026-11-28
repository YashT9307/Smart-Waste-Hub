import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  MapPin,
  Navigation,
  Share2,
  AlertTriangle,
  ArrowRight,
  Search,
  SlidersHorizontal,
  ChevronDown,
  RefreshCw,
  X,
  Leaf,
  Recycle,
  FlaskConical,
  Monitor,
  Trash2,
  CheckCircle2,
  CalendarCheck,
  CalendarClock,
  Truck,
  Plus,
  Minus,
  LocateFixed,
} from "lucide-react";
import { MapContainer, TileLayer, Marker, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { TILE_URL, TILE_ATTRIBUTION, TILE_SUBDOMAINS } from "../lib/mapTiles";
import DashboardLayout from "../components/DashboardLayout";
import { useApp } from "../context/AppContext";
// Save the tip-banner illustration at src/assets/nearby-tip-art.png
import tipArt from "../assets/nearby-tip-art.png";

/* ------------------------------------------------------------------ */
/* Bin type -> icon / colours                                          */
/* ------------------------------------------------------------------ */
function binVisual(type = "") {
  const t = type.toLowerCase();
  if (t.includes("wet")) return { icon: Leaf, bg: "bg-brand-500", text: "text-brand-600" };
  if (t.includes("dry")) return { icon: Recycle, bg: "bg-blue-500", text: "text-blue-600" };
  if (t.includes("plastic")) return { icon: FlaskConical, bg: "bg-amber-400", text: "text-amber-600" };
  if (t.includes("e-waste") || t.includes("electronic")) return { icon: Monitor, bg: "bg-purple-500", text: "text-purple-600" };
  return { icon: Trash2, bg: "bg-gray-500", text: "text-gray-600" }; // mixed / fallback
}

// Ring colour follows how full the bin is
function fillColor(fill) {
  if (fill >= 90) return "#ef4444"; // red
  if (fill >= 60) return "#f59e0b"; // orange
  return "#16a34a"; // green
}

function statusTextClasses(status) {
  if (status === "Almost Full") return "text-orange-500";
  if (status === "Full") return "text-red-500";
  return "text-brand-600"; // Available
}

const LEGEND_ITEMS = [
  { label: "Wet Waste", color: "#16a34a" },
  { label: "Dry Waste", color: "#3b82f6" },
  { label: "Plastic Waste", color: "#f59e0b" },
  { label: "E-Waste", color: "#a855f7" },
  { label: "Mixed Waste", color: "#6b7280" },
];

// Mocked municipality pickup shift times — swap for a real schedule endpoint later.
const COLLECTION_SCHEDULE = {
  morning: "6:00 AM - 10:00 AM",
  evening: "4:00 PM - 8:00 PM",
};

const card = "bg-white rounded-2xl border border-gray-100 shadow-sm";

/* ------------------------------------------------------------------ */
/* Fill ring                                                           */
/* ------------------------------------------------------------------ */
function FillRing({ value, color, size = 44, stroke = 3.5, big = false }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const offset = c * (1 - pct / 100);
  return (
    <div style={{ width: size, height: size }} className="relative shrink-0">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eef2f0" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className={`font-bold text-gray-900 ${big ? "text-base" : "text-[11px]"}`}>{Math.round(pct)}%</span>
        {big && <span className="text-[10px] text-gray-500 mt-1">Full</span>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Leaflet icons (unchanged from the original)                         */
/* ------------------------------------------------------------------ */
// Instead of a plain pin + click-to-open Popup, each marker carries an
// always-visible callout bubble (name / distance / fill%) with a small
// pointer + pin underneath, matching the reference design.
function buildCalloutIcon(bin, color, isSelected) {
  const minWidth = isSelected ? 108 : 96;
  const pinSize = isSelected ? 30 : 24;
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;">
      <div style="background:#ffffff;border:1px solid rgba(0,0,0,0.06);border-radius:10px;padding:5px 9px;box-shadow:0 2px 8px rgba(0,0,0,0.15);text-align:center;min-width:${minWidth}px;">
        <div style="font-size:10px;font-weight:700;color:#1f2937;white-space:nowrap;">${bin.name}</div>
        <div style="font-size:9px;color:#9ca3af;margin-top:1px;">${bin.distance}</div>
        <div style="font-size:11px;font-weight:800;color:${color};margin-top:1px;">${bin.fill}%</div>
      </div>
      <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #ffffff;margin-top:-1px;"></div>
      <svg width="${pinSize}" height="${pinSize}" viewBox="0 0 24 24" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="2" style="margin-top:-2px;">
        <path d="M12 21s-7-7.2-7-12a7 7 0 0 1 14 0c0 4.8-7 12-7 12z"/>
        <circle cx="12" cy="9" r="2.5" fill="${color}" fill-opacity="0.9" stroke="none"/>
      </svg>
    </div>`;
  const w = minWidth + 20;
  const h = isSelected ? 82 : 74;
  return L.divIcon({ html, className: "", iconSize: [w, h], iconAnchor: [w / 2, h] });
}

const hereIcon = L.divIcon({
  html: `
    <div style="display:flex;flex-direction:column;align-items:center;">
      <div style="background:#111827;color:#fff;font-size:10px;font-weight:600;padding:4px 8px;border-radius:8px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25);">You are here</div>
      <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #111827;margin-top:-1px;"></div>
      <div style="width:16px;height:16px;border-radius:9999px;background:#16a34a;border:3px solid white;box-shadow:0 0 0 6px rgba(22,163,74,0.25);margin-top:4px;"></div>
    </div>`,
  className: "",
  iconSize: [90, 64],
  iconAnchor: [45, 64],
});

// Recenters/pans the map whenever the selected bin changes
function RecenterOnSelect({ position }) {
  const map = useMap();
  React.useEffect(() => {
    if (position) map.flyTo(position, map.getZoom(), { duration: 0.6 });
  }, [position]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// Custom zoom in / zoom out / recenter-on-me controls, rendered as plain
// HTML children inside MapContainer (replaces Leaflet's default control).
function MapControls({ center }) {
  const map = useMap();
  return (
    <div style={{ position: "absolute", right: 10, bottom: 60, zIndex: 500 }} className="flex flex-col gap-1.5">
      <button type="button" onClick={() => map.zoomIn()} className="w-8 h-8 bg-white rounded-lg shadow flex items-center justify-center text-gray-600 hover:bg-gray-50">
        <Plus size={14} />
      </button>
      <button type="button" onClick={() => map.zoomOut()} className="w-8 h-8 bg-white rounded-lg shadow flex items-center justify-center text-gray-600 hover:bg-gray-50">
        <Minus size={14} />
      </button>
      <button
        type="button"
        onClick={() => map.flyTo([center.lat, center.lng], 15, { duration: 0.6 })}
        className="w-8 h-8 bg-white rounded-lg shadow flex items-center justify-center text-brand-600 hover:bg-gray-50 mt-1"
        title="Recenter on my location"
      >
        <LocateFixed size={14} />
      </button>
    </div>
  );
}

function FilterSelect({ value, onChange, children, className = "" }) {
  return (
    <div className={`relative ${className}`}>
      <select
        value={value}
        onChange={onChange}
        className="w-full appearance-none bg-white border border-gray-200 rounded-lg pl-3.5 pr-9 py-3 text-[13px] text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-400"
      >
        {children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-700" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function NearbyBins() {
  const { bins, userLocation } = useApp();
  const navigate = useNavigate();
  // Keep only the selected bin's id and look it up in the live list, so its fill level / status keep
  // updating from the live feed, and the first bin is shown even if bins load after this page opens.
  const [selectedId, setSelectedId] = useState(undefined); // undefined = default (first bin), null = closed
  const selected = selectedId === null ? null : bins.find((b) => b.id === selectedId) ?? bins[0] ?? null;
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All Bin Types");
  const [statusFilter, setStatusFilter] = useState("All Status");

  const available = bins.filter((b) => b.status === "Available").length;
  const almostFull = bins.filter((b) => b.status === "Almost Full").length;
  const full = bins.filter((b) => b.status === "Full").length;

  const binTypes = useMemo(() => Array.from(new Set(bins.map((b) => b.type).filter(Boolean))), [bins]);

  const filteredBins = useMemo(
    () =>
      bins.filter((b) => {
        const q = search.trim().toLowerCase();
        const matchesSearch = !q || b.name.toLowerCase().includes(q) || String(b.id).toLowerCase().includes(q);
        const matchesType = typeFilter === "All Bin Types" || b.type === typeFilter;
        const matchesStatus = statusFilter === "All Status" || b.status === statusFilter;
        return matchesSearch && matchesType && matchesStatus;
      }),
    [bins, search, typeFilter, statusFilter]
  );

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("All Bin Types");
    setStatusFilter("All Status");
  };

  // Fallback center if userLocation isn't wired up yet — replace with your real center
  const center = userLocation || { lat: 21.1458, lng: 79.0882 };

  // Coordinates for ALL bins so Navigate / Report / Share keep working
  // even if a filter hides the selected bin from the list/map.
  const allBinsWithCoords = useMemo(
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

  const visibleIds = useMemo(() => new Set(filteredBins.map((b) => b.id)), [filteredBins]);
  const markersToShow = allBinsWithCoords.filter((b) => visibleIds.has(b.id));
  const selectedCoords = selected ? allBinsWithCoords.find((b) => b.id === selected.id) : null;

  // Sends the user to the Report Complaint page, pre-filled with this bin's details
  const handleReportFullBin = () => {
    if (!selected) return;
    navigate("/report-waste", {
      state: {
        prefill: {
          type: "Broken Bin",
          category: "Waste Collection Issue",
          description: `Bin "${selected.name}" (ID: ${selected.id}) is full and needs urgent collection. Fill level: ${selected.fill}%.`,
        },
      },
    });
  };

  // Opens WhatsApp with a pre-written message about this bin
  const handleShare = () => {
    if (!selected) return;
    const message = `Check this garbage bin status:\n${selected.name} (${selected.type})\nFill Level: ${selected.fill}%\nStatus: ${selected.status}\nDistance: ${selected.distance} from me\nBin ID: ${selected.id}`;
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  // Opens turn-by-turn navigation to the selected bin in Google Maps
  const handleNavigate = () => {
    if (!selectedCoords) return;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${selectedCoords.lat},${selectedCoords.lng}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const selectedVisual = selected ? binVisual(selected.type) : null;

  const detailRows = selected
    ? [
        { icon: selectedVisual.icon, label: "Type", value: selected.type, tone: selectedVisual.text },
        { icon: MapPin, label: "Distance", value: `${selected.distance} from you`, tone: "text-gray-900" },
        { icon: CheckCircle2, label: "Status", value: selected.status, tone: statusTextClasses(selected.status) },
        { icon: CalendarCheck, label: "Last Cleaned", value: selected.lastCleaned || "Today, 8:30 AM", tone: "text-gray-900" },
        { icon: CalendarClock, label: "Next Collection", value: selected.nextCollection || "Today, 6:00 PM", tone: "text-brand-600" },
      ]
    : [];

  const stats = [
    { icon: MapPin, label: "Total Bins Nearby", value: bins.length, sub: "In 2 km radius", iconWrap: "bg-green-50 text-brand-600", num: "text-gray-900", lab: "text-gray-700" },
    { icon: CheckCircle2, label: "Available Bins", value: available, sub: "Ready to use", iconWrap: "bg-brand-500 text-white", num: "text-gray-900", lab: "text-gray-700" },
    { icon: AlertTriangle, label: "Almost Full", value: almostFull, sub: "Needs attention", iconWrap: "bg-amber-50 text-amber-500", num: "text-orange-500", lab: "text-orange-500" },
    { icon: Trash2, label: "Full Bins", value: full, sub: "Require pickup", iconWrap: "bg-red-50 text-red-500", num: "text-gray-900", lab: "text-gray-700" },
  ];

  return (
    <DashboardLayout>
      {/* ================= Header + filters ================= */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
            Nearby <span className="text-brand-600">Garbage Bins</span>
          </h1>
          <p className="text-sm text-gray-700 mt-1.5">
            Find nearby bins, check their fill level and help keep your city clean.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search location or bin ID..."
              className="w-full bg-white border border-gray-200 rounded-lg pl-3.5 pr-10 py-3 text-[13px] placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-400"
            />
            <Search size={17} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-700" />
          </div>
          <FilterSelect value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-40">
            <option>All Bin Types</option>
            {binTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </FilterSelect>
          <FilterSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40">
            <option>All Status</option>
            <option>Available</option>
            <option>Almost Full</option>
            <option>Full</option>
          </FilterSelect>
          <button
            type="button"
            onClick={clearFilters}
            title="Reset filters"
            className="flex items-center gap-2 bg-white border border-brand-600 text-gray-900 text-[13px] font-medium px-5 py-3 rounded-lg hover:bg-green-50 transition-colors"
          >
            <SlidersHorizontal size={16} /> Filter
          </button>
        </div>
      </div>

      {/* ================= Main grid ================= */}
      <div className="grid lg:grid-cols-[2.16fr_1fr] gap-4 items-start">
        {/* ---------- Left: list + map, then stats ---------- */}
        <div className="min-w-0">
          <div className="grid lg:grid-cols-[minmax(240px,0.5fr)_1fr] gap-4">
            {/* Bin list */}
            <div className={`${card} p-4 flex flex-col lg:h-[585px]`}>
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-[15px] font-semibold text-gray-900">
                  Nearby Bins <span className="font-normal text-gray-600">({filteredBins.length})</span>
                </h2>
                <button type="button" onClick={clearFilters} className="text-gray-800 hover:text-brand-600" title="Reset filters">
                  <RefreshCw size={16} />
                </button>
              </div>

              <div className="space-y-2.5 flex-1 min-h-0 max-h-[460px] lg:max-h-none overflow-y-auto pr-0.5">
                {filteredBins.map((b) => {
                  const visual = binVisual(b.type);
                  const Icon = visual.icon;
                  const isSelected = selected?.id === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedId(b.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        isSelected ? "border-brand-500 bg-green-50" : "border-gray-100 hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 text-white ${visual.bg}`}>
                          <Icon size={18} />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-[13px] font-semibold text-gray-900 truncate">{b.name}</span>
                          <span className="block text-xs text-gray-600 mt-0.5">{b.type}</span>
                        </span>
                        <FillRing value={b.fill} color={fillColor(b.fill)} size={44} stroke={3.5} />
                      </div>
                      <div className="flex items-center justify-between mt-2 text-xs">
                        <span className="text-gray-700">{b.distance}</span>
                        <span className={`font-medium ${statusTextClasses(b.status)}`}>{b.status}</span>
                      </div>
                    </button>
                  );
                })}
                {filteredBins.length === 0 && (
                  <p className="text-xs text-gray-400 text-center py-6">No bins match your filters.</p>
                )}
              </div>

              <button
                type="button"
                className="mt-3 w-full flex items-center justify-center gap-2 border border-brand-600 text-gray-900 text-xs font-medium py-2.5 rounded-lg hover:bg-green-50 transition-colors"
              >
                View All Bins <ArrowRight size={14} />
              </button>
            </div>

            {/* Map */}
            <div className="relative rounded-2xl overflow-hidden border border-gray-100 shadow-sm h-[440px] lg:h-[585px] z-0">
              <MapContainer
                center={[center.lat, center.lng]}
                zoom={15}
                scrollWheelZoom
                zoomControl={false}
                style={{ height: "100%", width: "100%" }}
              >
                <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} subdomains={TILE_SUBDOMAINS} maxZoom={19} />

                <Marker position={[center.lat, center.lng]} icon={hereIcon} />

                {markersToShow.map((b) => {
                  const isSel = selected?.id === b.id;
                  return (
                    <Marker
                      key={b.id}
                      position={[b.lat, b.lng]}
                      icon={buildCalloutIcon(b, fillColor(b.fill), isSel)}
                      eventHandlers={{ click: () => setSelectedId(b.id) }}
                    />
                  );
                })}

                {selectedCoords && <RecenterOnSelect position={[selectedCoords.lat, selectedCoords.lng]} />}

                <MapControls center={center} />
              </MapContainer>

              {/* Legend overlay */}
              <div className="absolute bottom-3 left-3 right-3 z-[1000] bg-white rounded-xl shadow-md px-4 py-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[11px] text-gray-700">
                {LEGEND_ITEMS.map((item) => (
                  <span key={item.label} className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: item.color }} />
                    {item.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
            {stats.map(({ icon: Icon, label, value, sub, iconWrap, num, lab }) => (
              <div key={label} className={`${card} p-4 flex items-center gap-3`}>
                <span className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${iconWrap}`}>
                  <Icon size={22} />
                </span>
                <div className="min-w-0">
                  <p className={`text-xs ${lab}`}>{label}</p>
                  <p className={`text-2xl font-bold leading-tight ${num}`}>{value}</p>
                  <p className="text-xs text-gray-500">{sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ---------- Right: detail + schedule ---------- */}
        <div className="space-y-4 min-w-0">
          {selected ? (
            <div className={`${card} p-5`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-11 h-11 rounded-lg flex items-center justify-center text-white shrink-0 ${selectedVisual.bg}`}>
                    {React.createElement(selectedVisual.icon, { size: 20 })}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-gray-900 truncate">{selected.name}</p>
                    <p className="text-xs text-gray-600 mt-0.5">Bin ID: {selected.id}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setSelectedId(null)} className="text-gray-800 hover:text-gray-500 shrink-0" aria-label="Close details">
                  <X size={18} />
                </button>
              </div>

              <div className="flex items-center justify-between mt-3 mb-4">
                <span className="text-xs font-medium bg-green-50 text-brand-700 rounded-md px-3 py-1.5">{selected.status}</span>
                <FillRing value={selected.fill} color={fillColor(selected.fill)} size={72} stroke={6} big />
              </div>

              <div className="border-t border-gray-100 divide-y divide-gray-100">
                {detailRows.map(({ icon: Icon, label, value, tone }) => (
                  <div key={label} className="flex items-center justify-between py-3 text-[13px]">
                    <span className="flex items-center gap-3 text-gray-700">
                      <Icon size={18} className="text-brand-600" /> {label}
                    </span>
                    <span className={`font-semibold text-right ${tone}`}>{value}</span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleNavigate}
                className="w-full mt-4 flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white text-sm font-medium py-3 rounded-lg transition-colors"
              >
                <Navigation size={16} /> Navigate
              </button>
              <div className="grid grid-cols-2 gap-3 mt-3">
                <button
                  type="button"
                  onClick={handleReportFullBin}
                  className="flex items-center justify-center gap-2 border border-red-300 text-red-500 text-[13px] font-medium py-2.5 rounded-lg hover:bg-red-50 transition-colors"
                >
                  <AlertTriangle size={15} /> Report Full Bin
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex items-center justify-center gap-2 border border-brand-600 text-brand-600 text-[13px] font-medium py-2.5 rounded-lg hover:bg-green-50 transition-colors"
                >
                  <Share2 size={15} /> Share Location
                </button>
              </div>
            </div>
          ) : (
            <div className={`${card} text-center text-xs text-gray-400 py-10 px-5`}>
              Select a bin from the list or map to view its details.
            </div>
          )}

          <div className="rounded-2xl border border-green-100 bg-green-50 p-5">
            <div className="flex items-center gap-3 mb-3">
              <Truck size={22} className="text-brand-600 shrink-0" />
              <h2 className="text-[13px] font-semibold text-brand-700">Municipality Collection Schedule</h2>
            </div>
            <div className="border-t border-green-100 divide-y divide-green-100 text-[13px]">
              <div className="flex items-center justify-between py-3">
                <span className="text-gray-800">Morning Shift</span>
                <span className="text-gray-800">{COLLECTION_SCHEDULE.morning}</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-gray-800">Evening Shift</span>
                <span className="text-gray-800">{COLLECTION_SCHEDULE.evening}</span>
              </div>
            </div>
            <p className="text-[11px] text-gray-700 mt-2">* Timings may vary on public holidays.</p>
          </div>
        </div>
      </div>

      {/* ================= Tip banner ================= */}
      <div className="relative overflow-hidden rounded-2xl border border-green-100 bg-gradient-to-r from-green-50 to-green-100 mt-4 px-5 py-4 min-h-[58px] flex items-center">
        <p className="relative z-10 text-[13px] text-gray-800 flex items-center gap-3">
          <Leaf size={20} className="text-brand-600 shrink-0" />
          <span>
            <strong className="text-brand-700">Tip:</strong> Use the right bin for the right waste. Together, we can build a
            cleaner and greener city!
          </span>
        </p>
        <img
          src={tipArt}
          alt=""
          aria-hidden="true"
          className="hidden md:block pointer-events-none absolute right-0 top-0 h-full w-auto max-w-[55%] object-cover object-right [mask-image:linear-gradient(to_right,transparent,black_30%)]"
        />
      </div>
    </DashboardLayout>
  );
}