import React, { useCallback, useEffect, useState } from "react";
import AdminLayout from "../../components/AdminLayout";
import { useApp } from "../../context/AppContext";
import { api } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import { ErrorBox, Pill, Spinner } from "./shared";

const FB_STATUSES = ["Under Review", "In Progress", "Resolved", "Dismissed"];
const FB_STYLES = {
  "Under Review": "bg-yellow-50 text-yellow-700",
  "In Progress": "bg-blue-50 text-blue-700",
  Resolved: "bg-brand-100 text-brand-700",
  Dismissed: "bg-gray-100 text-gray-500",
};

function Row({ f, onSaved }) {
  const { pushToast } = useApp();
  const [status, setStatus] = useState(f.status);
  const [reply, setReply] = useState(f.adminReply);
  const [saving, setSaving] = useState(false);
  const [showImg, setShowImg] = useState(false);

  const save = async () => {
    const body = {};
    if (status !== f.status) body.status = status;
    if (reply.trim() !== f.adminReply) body.reply = reply.trim();
    if (!Object.keys(body).length) return;
    setSaving(true);
    try {
      await api.patch(`/admin/feedback/${f.id}`, body);
      onSaved();
      pushToast({ title: "Feedback updated", desc: "The citizen has been notified." });
    } catch (e) {
      pushToast({ title: "Couldn't save", desc: e.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <div className="flex flex-wrap items-center gap-2 mb-1">
        <p className="font-semibold text-sm">{f.subject}</p>
        <Pill text={f.status} styles={FB_STYLES} />
        <span className="text-[11px] bg-gray-100 text-gray-600 rounded-full px-2 py-0.5">{f.type}</span>
      </div>
      <p className="text-[11px] text-gray-400 mb-2">{f.user.name} · {f.user.email} · {formatDateTime(f.createdAt)}</p>
      <p className="text-sm text-gray-700 whitespace-pre-line">{f.message}</p>
      {f.attachment && (
        <>
          <button onClick={() => setShowImg(true)} className="mt-2"><img src={f.attachment} alt="" className="w-20 h-20 object-cover rounded-lg border border-gray-100" /></button>
          {showImg && (
            <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setShowImg(false)}>
              <img src={f.attachment} alt="" className="max-h-full max-w-full rounded-lg" />
            </div>
          )}
        </>
      )}
      <div className="grid sm:grid-cols-[1fr_auto] gap-3 mt-3 items-end">
        <label className="text-xs text-gray-500">Reply to citizen
          <textarea rows={2} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} className="input-field mt-1 resize-none" placeholder="Write a reply..." />
        </label>
        <div className="flex gap-2 items-center">
          <select className="input-field w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>{FB_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          <button onClick={save} disabled={saving} className="btn-primary text-xs py-2 disabled:opacity-60">{saving ? "Saving..." : "Save"}</button>
        </div>
      </div>
    </div>
  );
}

export default function AdminFeedback() {
  const { on } = useApp();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setList((await api.get("/admin/feedback")).feedback);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  // A new feedback creates an admin notification -> refresh the list live.
  useEffect(() => on("notification:new", (n) => { if (n.type === "System") load(); }), [on, load]);

  return (
    <AdminLayout title="Feedback" subtitle="Suggestions and issues sent by citizens">
      {error && !list ? <ErrorBox message={error} onRetry={load} /> : !list ? <Spinner /> : list.length === 0 ? (
        <div className="card text-center text-sm text-gray-400 py-12">No feedback yet.</div>
      ) : (
        <div className="space-y-3">{list.map((f) => <Row key={`${f.id}-${f.status}-${f.adminReply}`} f={f} onSaved={load} />)}</div>
      )}
    </AdminLayout>
  );
}
