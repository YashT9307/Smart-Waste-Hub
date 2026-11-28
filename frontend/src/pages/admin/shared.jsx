import React from "react";

export const STATUS_STYLES = {
  Submitted: "bg-blue-50 text-blue-700",
  Accepted: "bg-indigo-50 text-indigo-700",
  "In Progress": "bg-yellow-50 text-yellow-700",
  Resolved: "bg-brand-100 text-brand-700",
  Rejected: "bg-red-50 text-red-600",
};
export const PRIORITY_STYLES = {
  Low: "bg-gray-100 text-gray-600",
  Medium: "bg-blue-50 text-blue-700",
  High: "bg-orange-50 text-orange-700",
  Critical: "bg-red-100 text-red-700",
};
export const STATUSES = ["Submitted", "Accepted", "In Progress", "Resolved", "Rejected"];
export const PRIORITIES = ["Low", "Medium", "High", "Critical"];

export function Pill({ text, styles }) {
  return <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${styles[text] || "bg-gray-100 text-gray-600"}`}>{text}</span>;
}

export function Spinner({ label = "Loading..." }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm text-gray-400">
      <div className="w-5 h-5 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin" /> {label}
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="card text-center py-10">
      <p className="text-sm text-red-500 mb-3">{message}</p>
      {onRetry && <button onClick={onRetry} className="btn-outline text-xs py-2">Try again</button>}
    </div>
  );
}

// Coloured stat tile with an icon. `accent` picks the colour family.
const ACCENTS = {
  green: { chip: "from-brand-400 to-brand-600", glow: "bg-brand-500/10" },
  amber: { chip: "from-amber-400 to-amber-600", glow: "bg-amber-500/10" },
  red: { chip: "from-red-400 to-red-600", glow: "bg-red-500/10" },
  blue: { chip: "from-sky-400 to-blue-600", glow: "bg-blue-500/10" },
  purple: { chip: "from-violet-400 to-purple-600", glow: "bg-purple-500/10" },
  slate: { chip: "from-slate-400 to-slate-600", glow: "bg-slate-500/10" },
};

export function StatCard({ label, value, tone = "text-gray-900", hint, icon: Icon, accent = "green" }) {
  const a = ACCENTS[accent] || ACCENTS.green;
  return (
    <div className="card relative overflow-hidden rise-in">
      <span className={`absolute -right-6 -top-6 w-24 h-24 rounded-full ${a.glow}`} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-gray-500">{label}</p>
          <p className={`text-3xl font-bold mt-1 leading-none ${tone}`}>{value}</p>
          {hint && <p className="text-[11px] text-gray-400 mt-2">{hint}</p>}
        </div>
        {Icon && (
          <span className={`shrink-0 w-11 h-11 rounded-2xl bg-gradient-to-br ${a.chip} text-white flex items-center justify-center shadow-lg`}>
            <Icon size={20} />
          </span>
        )}
      </div>
    </div>
  );
}
