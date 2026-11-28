import React, { useCallback, useEffect, useState } from "react";
import { Search, Trash2, Ban, CheckCircle2 } from "lucide-react";
import AdminLayout from "../../components/AdminLayout";
import { useApp } from "../../context/AppContext";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { ErrorBox, Spinner } from "./shared";

export default function AdminUsers() {
  const { pushToast } = useApp();
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async (query = "") => {
    try {
      const d = await api.get(`/admin/users${query ? `?q=${encodeURIComponent(query)}` : ""}`);
      setUsers(d.users);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q, load]);

  const toggle = async (u) => {
    if (u.isActive && !window.confirm(`Block ${u.name}? They will be logged out and unable to sign in.`)) return;
    setBusyId(u.id);
    try {
      await api.patch(`/admin/users/${u.id}`, { isActive: !u.isActive });
      setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, isActive: !u.isActive } : x)));
      pushToast({ title: u.isActive ? "User blocked" : "User unblocked", desc: u.name });
    } catch (e) {
      pushToast({ title: "Couldn't update user", desc: e.message });
    } finally {
      setBusyId(null);
    }
  };

  // Permanent delete: the account and everything under it is removed. The person can register again later.
  const remove = async (u) => {
    const ok = window.confirm(
      `Permanently delete ${u.name} (${u.email})?\n\nTheir account, complaints, rewards and notifications will be removed. This cannot be undone. They can create a new account later if they want to use the app again.`
    );
    if (!ok) return;
    setBusyId(u.id);
    try {
      await api.delete(`/admin/users/${u.id}`);
      setUsers((list) => list.filter((x) => x.id !== u.id));
      pushToast({ title: "User deleted", desc: `${u.name} was removed permanently.` });
    } catch (e) {
      pushToast({ title: "Couldn't delete user", desc: e.message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout title="Citizens" subtitle="Registered users of the app">
      <div className="card mb-4">
        <div className="flex items-center bg-gray-50 rounded-lg px-3 py-2 border border-gray-100 max-w-md">
          <Search size={15} className="text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or phone..." className="bg-transparent outline-none text-sm ml-2 w-full" />
        </div>
      </div>
      {error && !users ? <ErrorBox message={error} onRetry={() => load()} /> : !users ? <Spinner /> : (
        <div className="card overflow-x-auto">
          {users.length === 0 ? <p className="text-sm text-gray-400 text-center py-12">No users found.</p> : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-gray-400 border-b border-gray-50">
                  <th className="py-2 font-medium">Citizen</th><th className="py-2 font-medium">Contact</th><th className="py-2 font-medium">Level</th>
                  <th className="py-2 font-medium">Eco points</th><th className="py-2 font-medium">Complaints</th><th className="py-2 font-medium">Joined</th><th className="py-2 font-medium">Status</th><th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-gray-50">
                    <td className="py-2.5"><div className="flex items-center gap-2"><img src={u.avatar} alt="" className="w-8 h-8 rounded-full bg-brand-50 object-cover" /><span className="font-medium">{u.name}</span></div></td>
                    <td className="py-2.5 text-gray-500"><p>{u.email}</p><p>{u.phone || ""}</p></td>
                    <td className="py-2.5">{u.level}</td>
                    <td className="py-2.5">{u.ecoPoints}</td>
                    <td className="py-2.5">{u.complaints}</td>
                    <td className="py-2.5 text-gray-500 whitespace-nowrap">{formatDate(u.joinedOn)}</td>
                    <td className="py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${u.isActive ? "bg-brand-100 text-brand-700" : "bg-red-50 text-red-600"}`}>{u.isActive ? "Active" : "Blocked"}</span></td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button onClick={() => toggle(u)} disabled={busyId === u.id} className={`inline-flex items-center gap-1 text-xs font-medium rounded-lg border px-2.5 py-1.5 disabled:opacity-50 ${u.isActive ? "text-amber-700 border-amber-200 hover:bg-amber-50" : "text-brand-700 border-brand-200 hover:bg-brand-50"}`}>
                          {u.isActive ? <Ban size={13} /> : <CheckCircle2 size={13} />} {u.isActive ? "Block" : "Unblock"}
                        </button>
                        <button onClick={() => remove(u)} disabled={busyId === u.id} className="inline-flex items-center gap-1 text-xs font-medium rounded-lg border border-red-200 text-red-600 hover:bg-red-50 px-2.5 py-1.5 disabled:opacity-50">
                          <Trash2 size={13} /> Delete User
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </AdminLayout>
  );
}
