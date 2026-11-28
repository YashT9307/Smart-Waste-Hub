import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, Clock3, CheckCircle2, AlertTriangle, Users, Trash2, MessageSquare, XCircle, ArrowRight, Sparkles } from "lucide-react";
import AdminLayout from "../../components/AdminLayout";
import { useApp } from "../../context/AppContext";
import { api } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import heroArt from "../../assets/dashboard-hero-art.png";
import { ErrorBox, Pill, PRIORITY_STYLES, Spinner, STATUS_STYLES, StatCard } from "./shared";

const STATUS_BAR = {
  Submitted: "bg-blue-500",
  Accepted: "bg-indigo-500",
  "In Progress": "bg-yellow-500",
  Resolved: "bg-brand-500",
  Rejected: "bg-red-500",
};

export default function AdminDashboard() {
  const { on, user } = useApp();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([api.get("/admin/stats"), api.get("/admin/complaints?limit=6")]);
      setStats(s);
      setRecent(c.complaints);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Live: any new / changed complaint refreshes the numbers.
  useEffect(() => {
    const offs = [on("admin:complaint:new", load), on("admin:complaint:updated", load)];
    return () => offs.forEach((off) => off());
  }, [on, load]);

  if (error && !stats) return <AdminLayout title="Dashboard"><ErrorBox message={error} onRetry={load} /></AdminLayout>;
  if (!stats) return <AdminLayout title="Dashboard"><Spinner /></AdminLayout>;

  const max = Math.max(1, ...stats.last7Days.map((d) => d.count));
  const typeMax = Math.max(1, ...stats.byType.map((t) => t.count));
  const statusTotal = Math.max(1, Object.values(stats.byStatus).reduce((a, b) => a + b, 0));
  const resolvedPct = stats.total ? Math.round((stats.byStatus.Resolved / stats.total) * 100) : 0;
  const R = 44;
  const C = 2 * Math.PI * R;

  return (
    <AdminLayout title="Dashboard" subtitle="Live overview of complaints and city activity">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 via-brand-700 to-brand-500 text-white p-6 md:p-8 mb-6 shadow-xl shadow-brand-900/20 rise-in">
        <span className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/10" />
        <span className="absolute right-24 -bottom-24 w-56 h-56 rounded-full bg-white/5" />
        <div className="relative grid md:grid-cols-[1fr_auto] gap-6 items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-white/15 rounded-full px-3 py-1 mb-3"><Sparkles size={12} /> Municipality Command Center</span>
            <h2 className="text-2xl md:text-3xl font-bold leading-tight">Welcome back, {(user.name || "Admin").split(" ")[0]}</h2>
            <p className="text-sm text-brand-100 mt-1">Here is what is happening in your city right now.</p>
            <div className="flex flex-wrap gap-2.5 mt-5">
              <Link to="/admin/complaints" className="keep-light inline-flex items-center gap-2 bg-white text-brand-800 text-sm font-semibold rounded-full px-5 py-2.5 shadow-lg hover:shadow-xl transition-shadow">Review complaints <ArrowRight size={15} /></Link>
              <Link to="/admin/bins" className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 text-white text-sm font-semibold rounded-full px-5 py-2.5 transition-colors">Check smart bins</Link>
            </div>
          </div>
          <img src={heroArt} alt="" className="hidden md:block w-64 rounded-2xl shadow-2xl ring-4 ring-white/20 object-cover" />
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={ClipboardList} accent="green" label="Total complaints" value={stats.total} hint={`${stats.today} received today`} />
        <StatCard icon={Clock3} accent="amber" label="Open complaints" value={stats.open} tone="text-yellow-600" hint="Submitted, accepted or in progress" />
        <StatCard icon={CheckCircle2} accent="green" label="Resolved" value={stats.byStatus.Resolved} tone="text-brand-600" />
        <StatCard icon={AlertTriangle} accent="red" label="High priority open" value={stats.highPriorityOpen} tone={stats.highPriorityOpen ? "text-red-600" : "text-gray-900"} />
        <StatCard icon={Users} accent="blue" label="Citizens" value={stats.users} />
        <StatCard icon={Trash2} accent="purple" label="Bins almost full / full" value={stats.fullBins} tone={stats.fullBins ? "text-red-600" : "text-gray-900"} hint={`${stats.totalBins ?? 0} smart bins in total`} />
        <StatCard icon={MessageSquare} accent="slate" label="Feedback awaiting review" value={stats.pendingFeedback} />
        <StatCard icon={XCircle} accent="red" label="Rejected" value={stats.byStatus.Rejected} />
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-3 gap-4 mb-6">
        <div className="card lg:col-span-2">
          <p className="text-sm font-semibold mb-4">Complaints — last 7 days</p>
          <div className="flex items-end gap-3 h-48">
            {stats.last7Days.map((d) => (
              <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full group">
                <span className="text-[11px] font-semibold text-gray-500 mb-1">{d.count}</span>
                <div
                  className="w-full rounded-t-xl bg-gradient-to-t from-brand-600 to-brand-300 group-hover:from-brand-700 group-hover:to-brand-400 transition-all"
                  style={{ height: `${(d.count / max) * 100}%`, minHeight: d.count ? 6 : 3, opacity: d.count ? 1 : 0.25 }}
                />
                <span className="text-[10px] text-gray-400 mt-2">{new Date(d.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short" })}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card flex flex-col items-center justify-center text-center">
          <p className="text-sm font-semibold mb-3 self-start">Complaint status</p>
          <div className="relative w-36 h-36">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle cx="50" cy="50" r={R} fill="none" strokeWidth="10" className="stroke-gray-100" />
              <circle cx="50" cy="50" r={R} fill="none" strokeWidth="10" strokeLinecap="round" className="stroke-brand-500" strokeDasharray={C} strokeDashoffset={C * (1 - resolvedPct / 100)} style={{ transition: "stroke-dashoffset .8s ease" }} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-brand-700">{resolvedPct}%</span>
              <span className="text-[11px] text-gray-400">Resolved</span>
            </div>
          </div>
          <div className="w-full mt-4 space-y-1.5">
            {Object.entries(stats.byStatus).map(([name, count]) => (
              <div key={name} className="flex items-center gap-2 text-xs">
                <span className={`w-2.5 h-2.5 rounded-full ${STATUS_BAR[name] || "bg-gray-400"}`} />
                <span className="text-gray-600">{name}</span>
                <span className="ml-auto font-semibold">{count}</span>
                <span className="text-gray-400 w-9 text-right">{Math.round((count / statusTotal) * 100)}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="card">
          <p className="text-sm font-semibold mb-4">By complaint type</p>
          {stats.byType.length === 0 ? (
            <p className="text-xs text-gray-400 py-8 text-center">No complaints yet.</p>
          ) : (
            <div className="space-y-3.5">
              {stats.byType.map((t) => (
                <div key={t.type}>
                  <div className="flex justify-between text-xs mb-1.5"><span className="font-medium">{t.type}</span><span className="text-gray-500">{t.count}</span></div>
                  <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden"><div className="h-2.5 bg-gradient-to-r from-brand-400 to-brand-600 rounded-full" style={{ width: `${(t.count / typeMax) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold">Latest complaints</p>
            <Link to="/admin/complaints" className="text-xs text-brand-600 font-semibold inline-flex items-center gap-1">View all <ArrowRight size={12} /></Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-xs text-gray-400 py-8 text-center">No complaints yet — new ones will appear here instantly.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left">
                    <th>ID</th><th>Citizen</th><th>Type</th><th>Priority</th><th>Status</th><th>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((c) => (
                    <tr key={c.id} className="border-b border-gray-50">
                      <td className="py-2.5 font-semibold"><Link to={`/admin/complaints?open=${c.id}`} className="text-brand-700 hover:underline">{c.id}</Link></td>
                      <td className="py-2.5">{c.user.name}</td>
                      <td className="py-2.5">{c.type}</td>
                      <td className="py-2.5"><Pill text={c.priority} styles={PRIORITY_STYLES} /></td>
                      <td className="py-2.5"><Pill text={c.status} styles={STATUS_STYLES} /></td>
                      <td className="py-2.5 text-gray-500 whitespace-nowrap">{formatDateTime(c.submittedOn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
