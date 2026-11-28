import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Pencil, X, LocateFixed, Boxes, CheckCircle2, AlertTriangle, Search } from "lucide-react";
import AdminLayout from "../../components/AdminLayout";
import { useApp } from "../../context/AppContext";
import { api } from "../../lib/api";
import { ErrorBox, Spinner, StatCard } from "./shared";

const FALLBACK_TYPES = ["Wet Waste", "Dry Waste", "Plastic Waste", "E-Waste", "Mixed Waste"];
const emptyForm = { name: "", type: "Wet Waste", quantity: 1, fill: 0, lat: "", lng: "" };

export default function AdminBins() {
  const { pushToast } = useApp();
  const [data, setData] = useState(null); // { bins, total, byType, types }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null); // bin being edited
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");

  const load = useCallback(async () => {
    try {
      setData(await api.get("/admin/bins"));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 15000); // bins change every ~15s
    return () => clearInterval(t);
  }, [load]);

  const types = data?.types || FALLBACK_TYPES;
  const bins = data?.bins || [];
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bins.filter((b) => (typeFilter === "All" || b.type === typeFilter) && (!q || b.name.toLowerCase().includes(q) || b.id.toLowerCase().includes(q)));
  }, [bins, search, typeFilter]);

  const empty = async (b) => {
    setBusy(b.id);
    try {
      await api.post(`/admin/bins/${b.id}/empty`);
      await load();
      pushToast({ title: "Bin emptied", desc: b.name });
    } catch (e) {
      pushToast({ title: "Couldn't update bin", desc: e.message });
    } finally {
      setBusy(null);
    }
  };

  const remove = async (b) => {
    if (!window.confirm(`Remove "${b.name}" (${b.id})? Citizens will no longer see this bin.`)) return;
    setBusy(b.id);
    try {
      await api.delete(`/admin/bins/${b.id}`);
      await load();
      pushToast({ title: "Bin removed", desc: b.name });
    } catch (e) {
      pushToast({ title: "Couldn't remove bin", desc: e.message });
    } finally {
      setBusy(null);
    }
  };

  const useMyLocation = () => {
    if (!("geolocation" in navigator)) return setFormError("Location is not available in this browser.");
    navigator.geolocation.getCurrentPosition(
      (pos) => setForm((f) => ({ ...f, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) })),
      () => setFormError("Couldn't read your location. Allow location access or type the coordinates."),
      { timeout: 10000 }
    );
  };

  const addBins = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!form.name.trim()) return setFormError("Please enter a name / area for the bin.");
    const quantity = Math.floor(Number(form.quantity));
    if (!(quantity >= 1 && quantity <= 50)) return setFormError("Quantity must be between 1 and 50.");
    setSaving(true);
    try {
      const body = { name: form.name.trim(), type: form.type, quantity, fill: Number(form.fill) || 0 };
      if (String(form.lat).trim() !== "" || String(form.lng).trim() !== "") {
        body.lat = Number(form.lat);
        body.lng = Number(form.lng);
      }
      const res = await api.post("/admin/bins", body);
      await load();
      pushToast({ title: res.message, desc: `Total smart bins now: ${res.total}. Citizens see them instantly.` });
      setForm(emptyForm);
      setShowForm(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/admin/bins/${editing.id}`, {
        name: editing.name,
        type: editing.type,
        lat: Number(editing.lat),
        lng: Number(editing.lng),
        fill: Number(editing.fill),
      });
      await load();
      pushToast({ title: "Bin updated", desc: editing.name });
      setEditing(null);
    } catch (err) {
      pushToast({ title: "Couldn't update bin", desc: err.message });
    } finally {
      setSaving(false);
    }
  };

  const fieldCls = "input-field mt-1";

  return (
    <AdminLayout
      title="Smart Bins"
      subtitle="Add, manage and monitor bins — changes show up for citizens instantly"
      actions={
        <button onClick={() => { setShowForm((v) => !v); setFormError(""); }} className="btn-primary text-sm py-2 px-4">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? "Close" : "Add Smart Bins"}
        </button>
      }
    >
      {error && !data ? <ErrorBox message={error} onRetry={load} /> : !data ? <Spinner /> : (
        <>
          {/* summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
            <StatCard icon={Boxes} accent="green" label="Total smart bins" value={data.total} hint="Quantity visible to citizens" />
            <StatCard icon={CheckCircle2} accent="blue" label="Available" value={bins.filter((b) => b.status === "Available").length} />
            <StatCard icon={AlertTriangle} accent="amber" label="Almost full" value={bins.filter((b) => b.status === "Almost Full").length} />
            <StatCard icon={Trash2} accent="red" label="Full" value={bins.filter((b) => b.status === "Full").length} />
          </div>
          <div className="flex flex-wrap gap-2 mb-5">
            {data.byType.map((t) => (
              <span key={t.type} className="text-xs bg-white border border-gray-100 rounded-full px-3 py-1.5 shadow-sm"><strong>{t.count}</strong> <span className="text-gray-500">{t.type}</span></span>
            ))}
          </div>

          {/* add form */}
          {showForm && (
            <form onSubmit={addBins} className="card mb-5">
              <p className="font-semibold text-sm mb-1">Add new smart bins</p>
              <p className="text-xs text-gray-400 mb-4">Set the quantity to add many bins at once (named “Name 1”, “Name 2”…). Leave the location empty to place them at the city centre — you can edit each bin afterwards.</p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="lg:col-span-2">
                  <label className="text-xs text-gray-500">Bin name / area *</label>
                  <input className={fieldCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Bin F - Gandhi Chowk" maxLength={100} />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Bin type *</label>
                  <select className={fieldCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                    {types.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500">Quantity to add *</label>
                  <input type="number" min={1} max={50} className={fieldCls} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Latitude</label>
                  <input className={fieldCls} value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} placeholder="21.1458" inputMode="decimal" />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Longitude</label>
                  <input className={fieldCls} value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} placeholder="79.0882" inputMode="decimal" />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Starting fill level (%)</label>
                  <input type="number" min={0} max={100} className={fieldCls} value={form.fill} onChange={(e) => setForm({ ...form, fill: e.target.value })} />
                </div>
                <div className="flex items-end">
                  <button type="button" onClick={useMyLocation} className="btn-outline w-full text-sm py-2.5"><LocateFixed size={15} /> Use my location</button>
                </div>
              </div>
              {formError && <p className="text-xs text-red-500 mt-3">{formError}</p>}
              <div className="flex gap-3 mt-4">
                <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-60"><Plus size={16} /> {saving ? "Adding..." : `Add ${Number(form.quantity) > 1 ? `${Number(form.quantity)} bins` : "bin"}`}</button>
                <button type="button" onClick={() => { setShowForm(false); setForm(emptyForm); }} className="btn-outline text-sm">Cancel</button>
              </div>
            </form>
          )}

          {/* filters */}
          <div className="card mb-4 flex flex-wrap items-center gap-3">
            <div className="flex items-center bg-gray-50 rounded-lg px-3 py-2 border border-gray-100 flex-1 min-w-[200px] max-w-md">
              <Search size={15} className="text-gray-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or ID..." className="bg-transparent outline-none text-sm ml-2 w-full" />
            </div>
            <select className="input-field !w-auto" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option>All</option>
              {types.map((t) => <option key={t}>{t}</option>)}
            </select>
            <span className="text-xs text-gray-400 ml-auto">{shown.length} of {bins.length} bins</span>
          </div>

          {/* bin cards */}
          {shown.length === 0 ? (
            <div className="card text-center text-sm text-gray-400 py-12">No bins match. Use “Add Smart Bins” to create some.</div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {shown.map((b) => {
                const tone = b.fill >= 95 ? "bg-red-500" : b.fill >= 75 ? "bg-yellow-500" : "bg-brand-500";
                return (
                  <div key={b.id} className="card">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{b.name}</p>
                        <p className="text-[11px] text-gray-400">{b.type} · {b.id}</p>
                      </div>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full shrink-0 ${b.status === "Available" ? "bg-brand-100 text-brand-700" : "bg-red-50 text-red-600"}`}>{b.status}</span>
                    </div>
                    <div className="mt-3 h-2.5 bg-gray-100 rounded-full"><div className={`h-2.5 rounded-full ${tone}`} style={{ width: `${b.fill}%` }} /></div>
                    <div className="flex justify-between items-center mt-2">
                      <span className="text-xs text-gray-500">{b.fill}% full</span>
                      <div className="flex items-center gap-3">
                        <button onClick={() => empty(b)} disabled={busy === b.id || b.fill === 0} className="text-xs font-medium text-brand-600 disabled:opacity-40">Mark emptied</button>
                        <button onClick={() => setEditing({ ...b })} className="text-gray-400 hover:text-brand-600" aria-label={`Edit ${b.name}`} title="Edit"><Pencil size={14} /></button>
                        <button onClick={() => remove(b)} disabled={busy === b.id} className="text-gray-400 hover:text-red-600 disabled:opacity-40" aria-label={`Remove ${b.name}`} title="Remove"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* edit dialog */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setEditing(null)}>
          <form onSubmit={saveEdit} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <p className="font-semibold">Edit {editing.id}</p>
              <button type="button" onClick={() => setEditing(null)} className="text-gray-400 hover:text-gray-600" aria-label="Close"><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-500">Name</label>
                <input className={fieldCls} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={100} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-500">Type</label>
                  <select className={fieldCls} value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value })}>
                    {types.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500">Fill level (%)</label>
                  <input type="number" min={0} max={100} className={fieldCls} value={editing.fill} onChange={(e) => setEditing({ ...editing, fill: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Latitude</label>
                  <input className={fieldCls} value={editing.lat} onChange={(e) => setEditing({ ...editing, lat: e.target.value })} inputMode="decimal" />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Longitude</label>
                  <input className={fieldCls} value={editing.lng} onChange={(e) => setEditing({ ...editing, lng: e.target.value })} inputMode="decimal" />
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button type="submit" disabled={saving} className="btn-primary text-sm flex-1 disabled:opacity-60">{saving ? "Saving..." : "Save changes"}</button>
              <button type="button" onClick={() => setEditing(null)} className="btn-outline text-sm">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}
