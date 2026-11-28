import Avatar from "../../components/Avatar";
import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { TILE_URL, TILE_ATTRIBUTION, TILE_SUBDOMAINS } from "../../lib/mapTiles";
import { Search, X, MapPin, Phone, Mail } from "lucide-react";
import AdminLayout from "../../components/AdminLayout";
import { useApp } from "../../context/AppContext";
import { api } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import { ErrorBox, Pill, PRIORITIES, PRIORITY_STYLES, Spinner, STATUSES, STATUS_STYLES } from "./shared";

import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

// Bundled with the app (no dependency on an external CDN).
const pin = new L.Icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function Detail({ id, onClose, onChanged }) {
  const { pushToast } = useApp();
  const [c, setC] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get(`/admin/complaints/${id}`)
      .then((d) => {
        if (!alive) return;
        setC(d.complaint); setStatus(d.complaint.status); setPriority(d.complaint.priority); setNote(d.complaint.adminNote || "");
      })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [id]);

  const save = async () => {
    setSaving(true);
    try {
      const body = {};
      if (status !== c.status) body.status = status;
      if (priority !== c.priority) body.priority = priority;
      if (note !== (c.adminNote || "")) body.adminNote = note;
      if (!Object.keys(body).length) { pushToast({ title: "Nothing to save", desc: "You haven't changed anything." }); return; }
      const d = await api.patch(`/admin/complaints/${id}`, body);
      setC(d.complaint);
      onChanged(d.complaint);
      pushToast({ title: "Complaint updated", desc: body.status ? `The citizen has been notified (${body.status}).` : "Saved." });
    } catch (e) {
      pushToast({ title: "Couldn't save", desc: e.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white w-full max-w-xl h-full overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-3 flex items-center justify-between z-10">
          <p className="font-semibold">Complaint {id}</p>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>
        {error ? <div className="p-5"><ErrorBox message={error} /></div> : !c ? <Spinner /> : (
          <div className="p-5 space-y-5 text-sm">
            <div className="flex flex-wrap gap-2 items-center">
              <Pill text={c.status} styles={STATUS_STYLES} /> <Pill text={c.priority} styles={PRIORITY_STYLES} />
              <span className="text-xs text-gray-400">Submitted {formatDateTime(c.submittedOn)}</span>
            </div>

            <div>
              <p className="text-xs text-gray-400 mb-1">Type · Category</p>
              <p className="font-medium">{c.type} · {c.category}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-1">Description</p>
              <p className="whitespace-pre-line text-gray-700">{c.description}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-1">Location</p>
              <p className="flex gap-1.5 text-gray-700"><MapPin size={14} className="text-brand-600 mt-0.5 shrink-0" />{c.location || "Not provided"}</p>
              {typeof c.lat === "number" && (
                <div className="h-44 rounded-lg overflow-hidden mt-2 relative z-0">
                  <MapContainer center={[c.lat, c.lng]} zoom={16} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
                    <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} subdomains={TILE_SUBDOMAINS} maxZoom={19} />
                    <Marker position={[c.lat, c.lng]} icon={pin} />
                  </MapContainer>
                </div>
              )}
            </div>

            {c.photos.length > 0 && (
              <div>
                <p className="text-xs text-gray-400 mb-1">Photos ({c.photos.length})</p>
                <div className="flex gap-2 flex-wrap">
                  {c.photos.map((p, i) => (
                    <button key={i} onClick={() => setPhoto(p)}><img src={p} alt="" className="w-20 h-20 object-cover rounded-lg border border-gray-100" /></button>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-xs text-gray-400 mb-2">Reported by</p>
              <div className="flex items-center gap-3">
                <Avatar src={c.user.avatar} name={c.user.name} className="w-10 h-10" textClass="text-sm" />
                <div className="text-xs space-y-0.5">
                  <p className="font-medium text-sm">{c.user.name}</p>
                  <p className="flex items-center gap-1 text-gray-500"><Mail size={11} />{c.user.email}</p>
                  {c.user.phone && <p className="flex items-center gap-1 text-gray-500"><Phone size={11} />{c.user.phone}</p>}
                </div>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-4 space-y-3">
              <p className="font-semibold">Take action</p>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-gray-500">Status
                  <select className="input-field mt-1" value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
                </label>
                <label className="text-xs text-gray-500">Priority
                  <select className="input-field mt-1" value={priority} onChange={(e) => setPriority(e.target.value)}>{PRIORITIES.map((s) => <option key={s}>{s}</option>)}</select>
                </label>
              </div>
              <label className="text-xs text-gray-500 block">Note for the citizen (they will see it)
                <textarea rows={3} maxLength={1000} className="input-field mt-1 resize-none" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Team will visit between 4-6 PM today." />
              </label>
              <button onClick={save} disabled={saving} className="btn-primary w-full disabled:opacity-60">{saving ? "Saving..." : "Save & notify citizen"}</button>
            </div>

            <div>
              <p className="text-xs text-gray-400 mb-2">Timeline</p>
              <ul className="space-y-1.5 text-xs">
                {c.steps.map((s) => (
                  <li key={s.label} className="flex justify-between"><span className={s.done ? "text-gray-800" : "text-gray-300"}>{s.label}</span><span className="text-gray-400">{s.done ? formatDateTime(s.time) : "Pending"}</span></li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
      {photo && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setPhoto(null)}>
          <img src={photo} alt="" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
    </div>
  );
}

export default function AdminComplaints() {
  const { on } = useApp();
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState({ status: "All", priority: "All", q: "" });
  const [qInput, setQInput] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const openId = params.get("open");

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ page: String(page), limit: "15" });
      if (filters.status !== "All") qs.set("status", filters.status);
      if (filters.priority !== "All") qs.set("priority", filters.priority);
      if (filters.q) qs.set("q", filters.q);
      setData(await api.get(`/admin/complaints?${qs}`));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [filters, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const offs = [on("admin:complaint:new", load), on("admin:complaint:updated", load)];
    return () => offs.forEach((o) => o());
  }, [on, load]);
  // debounce the search box
  useEffect(() => {
    const t = setTimeout(() => { setFilters((f) => (f.q === qInput.trim() ? f : { ...f, q: qInput.trim() })); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [qInput]);

  const setFilter = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };
  const open = (id) => setParams(id ? { open: id } : {});

  return (
    <AdminLayout title="Complaints" subtitle="Review, prioritise and resolve citizen complaints">
      <div className="card mb-4 flex flex-wrap gap-3 items-center">
        <div className="flex items-center flex-1 min-w-[220px] bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
          <Search size={15} className="text-gray-400" />
          <input value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Search ID, citizen, location, description..." className="bg-transparent outline-none text-sm ml-2 w-full" />
        </div>
        <select className="input-field" style={{ width: "auto" }} value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
          <option>All</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="input-field" style={{ width: "auto" }} value={filters.priority} onChange={(e) => setFilter("priority", e.target.value)}>
          <option>All</option>{PRIORITIES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {error && !data ? <ErrorBox message={error} onRetry={load} /> : !data ? <Spinner /> : (
        <div className="card">
          {data.complaints.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-12">No complaints match these filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-gray-400 border-b border-gray-50">
                    <th className="py-2 font-medium">ID</th><th className="py-2 font-medium">Citizen</th><th className="py-2 font-medium">Type</th>
                    <th className="py-2 font-medium">Location</th><th className="py-2 font-medium">Priority</th><th className="py-2 font-medium">Status</th><th className="py-2 font-medium">Submitted</th><th />
                  </tr>
                </thead>
                <tbody>
                  {data.complaints.map((c) => (
                    <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer" onClick={() => open(c.id)}>
                      <td className="py-2.5 font-medium text-brand-700">{c.id}</td>
                      <td className="py-2.5">{c.user.name}</td>
                      <td className="py-2.5">{c.type}</td>
                      <td className="py-2.5 max-w-[200px] truncate text-gray-500">{c.location || "—"}</td>
                      <td className="py-2.5"><Pill text={c.priority} styles={PRIORITY_STYLES} /></td>
                      <td className="py-2.5"><Pill text={c.status} styles={STATUS_STYLES} /></td>
                      <td className="py-2.5 text-gray-500 whitespace-nowrap">{formatDateTime(c.submittedOn)}</td>
                      <td className="py-2.5 text-brand-600 font-medium">Open</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex items-center justify-between mt-3 text-xs text-gray-500">
            <span>{data.total} complaint{data.total === 1 ? "" : "s"}</span>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-outline text-xs py-1 px-3 disabled:opacity-40">Prev</button>
              <span>Page {data.page} of {data.pages}</span>
              <button disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} className="btn-outline text-xs py-1 px-3 disabled:opacity-40">Next</button>
            </div>
          </div>
        </div>
      )}

      {openId && <Detail key={openId} id={openId} onClose={() => open(null)} onChanged={load} />}
    </AdminLayout>
  );
}
