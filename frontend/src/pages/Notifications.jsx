import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  ClipboardCheck,
  Truck,
  Star,
  Gift,
  Leaf,
  Newspaper,
  AlertTriangle,
  Settings,
  Filter,
  Search,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { useApp } from "../context/AppContext";
// Save the header illustration at src/assets/notifications-banner.png
import banner from "../assets/notifications-banner.png";

/* ------------------------------------------------------------------ */
/* Notification type config                                            */
/* ------------------------------------------------------------------ */

const TYPES = {
  complaint: { label: "Complaint", icon: ClipboardCheck, circle: "bg-brand-500", pill: "bg-green-50 text-green-700 border-green-200" },
  pickup: { label: "Pickup", icon: Truck, circle: "bg-blue-500", pill: "bg-blue-50 text-blue-600 border-blue-200" },
  rewards: { label: "Rewards", icon: Star, circle: "bg-amber-400", pill: "bg-amber-50 text-amber-700 border-amber-200" },
  ai: { label: "AI & Tips", icon: Leaf, circle: "bg-lime-500", pill: "bg-green-50 text-green-700 border-green-200" },
  ecohub: { label: "Eco Hub", icon: Newspaper, circle: "bg-teal-400", pill: "bg-teal-50 text-teal-700 border-teal-200" },
  alert: { label: "Alert", icon: AlertTriangle, circle: "bg-red-500", pill: "bg-red-50 text-red-600 border-red-200" },
  system: { label: "System", icon: Settings, circle: "bg-gray-400", pill: "bg-gray-50 text-gray-500 border-gray-200" },
};

// Maps whatever string is stored in `n.type` to one of the keys above
function typeKey(type = "") {
  const s = String(type).toLowerCase();
  if (s.startsWith("complaint")) return "complaint";
  if (s.startsWith("pickup")) return "pickup";
  if (s.startsWith("reward")) return "rewards";
  if (s.startsWith("ai")) return "ai";
  if (s.startsWith("eco")) return "ecohub";
  if (s.startsWith("alert")) return "alert";
  return "system";
}

// Visuals for one notification. Reward claims get the purple gift badge.
function visualFor(n) {
  const key = typeKey(n.type);
  const base = TYPES[key];
  if (key === "rewards" && /claim|redeem/i.test(n.title || "")) {
    return { ...base, icon: Gift, circle: "bg-purple-500", pill: "bg-purple-50 text-purple-700 border-purple-200" };
  }
  return base;
}

const TABS = [
  ["All", null],
  ["Complaints", "complaint"],
  ["Pickup & Collection", "pickup"],
  ["Rewards", "rewards"],
  ["AI & Tips", "ai"],
  ["System", "system"],
  ["Alerts", "alert"],
];

const SUMMARY = [
  ["Complaints", "complaint", ClipboardCheck, "text-brand-600"],
  ["Pickup", "pickup", Truck, "text-blue-500"],
  ["Rewards", "rewards", Star, "text-amber-500"],
  ["AI & Tips", "ai", Leaf, "text-lime-600"],
  ["System", "system", Settings, "text-gray-500"],
  ["Alerts", "alert", AlertTriangle, "text-red-500"],
];

const PAGE_SIZE = 8;

// Splits n.time into the two lines shown on the right of a row
// (time on top, date below). Falls back gracefully for other formats.
function splitWhen(n) {
  const d = new Date(n.time);
  if (Number.isNaN(d.getTime())) return { top: String(n.time ?? ""), bottom: "" };
  return {
    top: d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    bottom: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
  };
}

const fmtDate = (d) =>
  d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const emptyFilters = { q: "", type: "all", status: "all" };

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

const card = "bg-white rounded-2xl border border-gray-100 shadow-sm";

function Select({ value, onChange, children }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none bg-white border border-gray-200 rounded-lg px-3 py-2.5 pr-9 text-[13px] text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-400"
      >
        {children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Notifications() {
  const { notifications, markAllNotificationsRead, markNotificationRead } = useApp();

  const [tab, setTab] = useState("All");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState(emptyFilters); // what's typed in the filter panel
  const [applied, setApplied] = useState(emptyFilters); // what's actually filtering the list

  const activeTabKey = TABS.find(([label]) => label === tab)?.[1] ?? null;

  const filtered = notifications.filter((n) => {
    const key = typeKey(n.type);
    if (activeTabKey && key !== activeTabKey) return false;
    if (applied.type !== "all" && key !== applied.type) return false;
    if (applied.status === "unread" && n.read) return false;
    if (applied.status === "read" && !n.read) return false;
    if (applied.q.trim()) {
      const hay = `${n.title ?? ""} ${n.desc ?? ""}`.toLowerCase();
      if (!hay.includes(applied.q.trim().toLowerCase())) return false;
    }
    return true;
  });

  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, pages);
  const startIdx = (current - 1) * PAGE_SIZE;
  const visible = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  const winStart = Math.max(1, Math.min(current - 2, pages - 4));
  const winEnd = Math.min(pages, winStart + 4);
  const pageNumbers = Array.from({ length: winEnd - winStart + 1 }, (_, i) => winStart + i);

  const unreadBy = (key) => notifications.filter((n) => !n.read && typeKey(n.type) === key).length;

  const applyFilters = () => {
    setApplied(draft);
    setPage(1);
  };
  const clearFilters = () => {
    setDraft(emptyFilters);
    setApplied(emptyFilters);
    setTab("All");
    setPage(1);
  };

  const today = new Date();
  const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

  return (
    <DashboardLayout>
      {/* ---------- Header with banner ---------- */}
      <div className="relative overflow-hidden min-h-[130px] mb-4">
        <div className="relative z-10 pt-3">
          <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
            Notifi<span className="text-brand-600">cations</span>
          </h1>
          <p className="text-sm text-gray-700 mt-3">
            Stay informed about your activities, updates and important alerts.
          </p>
        </div>
        <img
          src={banner}
          alt=""
          aria-hidden="true"
          className="hidden md:block pointer-events-none select-none absolute right-0 bottom-0 w-[52%] max-w-[650px] h-auto mix-blend-multiply"
        />
      </div>

      <div className="grid lg:grid-cols-[2fr_1fr] gap-4 items-start">
        {/* ================= LEFT: list ================= */}
        <div className={`${card} min-w-0`}>
          {/* Tabs */}
          <div className="flex overflow-x-auto border-b border-gray-100 px-2">
            {TABS.map(([label]) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setTab(label);
                  setPage(1);
                }}
                className={`px-4 py-4 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
                  tab === label
                    ? "border-brand-600 text-brand-600"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Rows */}
          <div className="px-5">
            {visible.length === 0 ? (
              <div className="text-center py-14">
                <Bell size={28} className="mx-auto text-gray-300 mb-2" />
                <p className="text-sm text-gray-500">No notifications match your filters.</p>
                <button type="button" onClick={clearFilters} className="mt-2 text-xs font-medium text-brand-600 hover:underline">
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {visible.map((n) => {
                  const v = visualFor(n);
                  const Icon = v.icon;
                  const when = splitWhen(n);
                  return (
                    <div key={n.id} onClick={() => !n.read && markNotificationRead(n.id)} className={`flex items-center gap-4 py-4 ${n.read ? "" : "cursor-pointer"}`}>
                      <span className={`w-12 h-12 rounded-full shrink-0 flex items-center justify-center text-white ${v.circle}`}>
                        <Icon size={22} />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[15px] font-semibold text-gray-900">{n.title}</p>
                          <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${v.pill}`}>{v.label}</span>
                        </div>
                        <p className="text-[13px] text-gray-600 mt-1 whitespace-pre-line">{n.desc}</p>
                      </div>

                      <div className="text-right text-xs text-gray-500 leading-6 shrink-0 min-w-[72px]">
                        <p>{when.top}</p>
                        {when.bottom && <p>{when.bottom}</p>}
                      </div>

                      <span
                        aria-label={n.read ? "Read" : "Unread"}
                        className={`w-2 h-2 rounded-full shrink-0 ${n.read ? "bg-gray-200" : "bg-brand-600"}`}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer / pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <p className="text-xs text-gray-500">
              {total === 0
                ? "Showing 0 notifications"
                : `Showing ${startIdx + 1} to ${startIdx + visible.length} of ${total} notifications`}
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous page"
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
                className="w-8 h-8 rounded-md border border-gray-200 flex items-center justify-center text-gray-600 disabled:opacity-40"
              >
                <ChevronLeft size={16} />
              </button>
              {pageNumbers.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`w-8 h-8 rounded-md text-xs font-medium border ${
                    p === current ? "bg-brand-600 border-brand-600 text-white" : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                aria-label="Next page"
                disabled={current === pages}
                onClick={() => setPage(current + 1)}
                className="w-8 h-8 rounded-md border border-gray-200 flex items-center justify-center text-gray-600 disabled:opacity-40"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* ================= RIGHT: panels ================= */}
        <div className="space-y-4 min-w-0">
          {/* Filter */}
          <div className={`${card} p-5`}>
            <div className="flex items-center gap-3 mb-5">
              <Filter size={20} className="text-gray-700" />
              <h2 className="text-base font-semibold text-gray-900">Filter Notifications</h2>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Search Notifications</label>
                <div className="relative">
                  <input
                    type="text"
                    value={draft.q}
                    onChange={(e) => setDraft({ ...draft, q: e.target.value })}
                    onKeyDown={(e) => e.key === "Enter" && applyFilters()}
                    placeholder="Search by title or keyword..."
                    className="w-full border border-gray-200 rounded-lg px-3 py-2.5 pr-9 text-[13px] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-400"
                  />
                  <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Filter by Type</label>
                <Select value={draft.type} onChange={(v) => setDraft({ ...draft, type: v })}>
                  <option value="all">All Types</option>
                  {Object.entries(TYPES).map(([key, t]) => (
                    <option key={key} value={key}>{t.label}</option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Filter by Status</label>
                <Select value={draft.status} onChange={(v) => setDraft({ ...draft, status: v })}>
                  <option value="all">All Status</option>
                  <option value="unread">Unread</option>
                  <option value="read">Read</option>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Date Range</label>
                <div className="flex items-center gap-2.5 border border-gray-200 rounded-lg px-3 py-2.5 text-[13px] text-gray-700">
                  <Calendar size={16} className="text-gray-600" />
                  {fmtDate(weekAgo)} - {fmtDate(today)}
                </div>
              </div>

              <button
                type="button"
                onClick={applyFilters}
                className="w-full flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white text-sm font-medium py-2.5 rounded-lg transition-colors"
              >
                <Filter size={16} /> Apply Filters
              </button>
            </div>
          </div>

          {/* Unread summary */}
          <div className={`${card} p-5`}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-semibold text-gray-900">Unread Summary</h2>
              <button type="button" onClick={markAllNotificationsRead} className="text-xs font-medium text-brand-600 hover:underline">
                Mark all as read
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {SUMMARY.map(([label, key, Icon, tone]) => (
                <div key={label} className="border border-gray-100 rounded-xl p-2.5 flex items-center gap-2">
                  <Icon size={22} className={`${tone} shrink-0`} />
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-500 truncate">{label}</p>
                    <p className="text-lg font-semibold text-gray-900 leading-tight">{unreadBy(key)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Settings */}
          <div className="rounded-2xl border border-gray-100 bg-gray-50 p-5">
            <h2 className="text-[15px] font-semibold text-gray-900">Notification Settings</h2>
            <p className="text-xs text-gray-500 mt-1 mb-4">Manage how you receive notifications</p>
            <Link
              to="/settings"
              className="flex items-center gap-3 bg-white border border-gray-100 rounded-xl px-4 py-3 text-[13px] text-gray-800 hover:shadow-sm transition-shadow"
            >
              <Settings size={18} />
              <span className="flex-1">Manage Preferences</span>
              <ChevronRight size={16} className="text-gray-600" />
            </Link>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}