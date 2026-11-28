import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import Toaster from "./Toaster";
import { useApp } from "../context/AppContext";

export function FullScreenLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f6f9f6]">
      <div className="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
    </div>
  );
}

export default function DashboardLayout({ children }) {
  const { authReady, isAuthenticated, isAdmin, notifications } = useApp();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!authReady) return <FullScreenLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (isAdmin) return <Navigate to="/admin" replace />;

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen flex bg-[#f6f9f6]">
      <Sidebar
        notifCount={unread}
        onLogoutClick={() => navigate("/logout")}
        mobileOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
      />
      <div className="flex-1 min-w-0">
        <Topbar onMenuClick={() => setMenuOpen(true)} />
        <main className="p-4 md:p-6 max-w-7xl mx-auto">{children}</main>
      </div>
      <Toaster />
    </div>
  );
}
