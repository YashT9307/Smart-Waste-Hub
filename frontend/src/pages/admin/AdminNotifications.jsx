import React from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import AdminLayout from "../../components/AdminLayout";
import { useApp } from "../../context/AppContext";
import { timeAgo } from "../../lib/format";

export default function AdminNotifications() {
  const { notifications, markAllNotificationsRead, markNotificationRead } = useApp();
  const navigate = useNavigate();
  const unread = notifications.filter((n) => !n.read).length;

  const openItem = (n) => {
    if (!n.read) markNotificationRead(n.id);
    if (n.refId) navigate(`/admin/complaints?open=${n.refId}`);
    else if (n.type === "System") navigate("/admin/feedback");
  };

  return (
    <AdminLayout
      title="Notifications"
      subtitle={unread ? `${unread} unread` : "You're all caught up"}
      actions={unread > 0 && <button onClick={markAllNotificationsRead} className="btn-outline text-xs py-1.5">Mark all read</button>}
    >
      <div className="card divide-y divide-gray-100">
        {notifications.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-12">No notifications yet. New complaints and feedback will show up here instantly.</p>
        ) : notifications.map((n) => (
          <button key={n.id} onClick={() => openItem(n)} className="w-full text-left flex items-start gap-3 py-3 hover:bg-gray-50 px-1 rounded-lg">
            <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-white ${n.read ? "bg-gray-300" : "bg-brand-500"}`}><Bell size={15} /></span>
            <div className="min-w-0 flex-1">
              <p className={`text-sm ${n.read ? "text-gray-600" : "font-semibold text-gray-900"}`}>{n.title}</p>
              <p className="text-xs text-gray-500 mt-0.5">{n.desc}</p>
            </div>
            <span className="text-[11px] text-gray-400 shrink-0">{timeAgo(n.time)}</span>
          </button>
        ))}
      </div>
    </AdminLayout>
  );
}
