import Avatar from "./Avatar";
import React, { useEffect, useState } from "react";
import { Link, Navigate, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, ClipboardList, Users, MessageCircle, Trash2, Bell, LogOut, Menu, X, Moon, Sun, Languages, ShieldCheck } from "lucide-react";
import { useApp } from "./../context/AppContext";
import { useLanguage } from "../context/LanguageContext";
import Toaster from "./Toaster";
import { FullScreenLoader } from "./DashboardLayout";
import logo from "../assets/logo.png";

const links = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/complaints", label: "Complaints", icon: ClipboardList },
  { to: "/admin/users", label: "Citizens", icon: Users },
  { to: "/admin/feedback", label: "Feedback", icon: MessageCircle },
  { to: "/admin/bins", label: "Smart Bins", icon: Trash2 },
  { to: "/admin/notifications", label: "Notifications", icon: Bell },
];

function Nav({ unread, user, socketConnected, onNavigate, onLogout }) {
  return (
    <div className="relative flex flex-col h-full overflow-hidden">
      {/* decorative glow */}
      <span className="pointer-events-none absolute -top-24 -left-20 w-64 h-64 rounded-full bg-brand-400/20 blur-3xl" />
      <span className="pointer-events-none absolute bottom-10 -right-24 w-64 h-64 rounded-full bg-emerald-300/10 blur-3xl" />

      {/* Brand block — identical to the landing page / citizen sidebar */}
      <div className="relative flex items-center gap-3 px-1 mb-2">
        <img src={logo} alt="Smart Waste Hub" className="w-16 h-16 rounded-full object-cover shrink-0 bg-white ring-2 ring-white/40 shadow-lg" />
        <div className="leading-tight min-w-0">
          <p className="font-extrabold text-[19px] tracking-tight whitespace-nowrap text-white">
            SMART <span className="text-brand-300">WASTE</span>
          </p>
          <div className="flex items-center gap-2 -mt-0.5">
            <span className="flex-1 h-0.5 bg-white/70" />
            <span className="text-xs font-bold tracking-[0.2em] text-white">HUB</span>
            <span className="flex-1 h-0.5 bg-white/70" />
          </div>
        </div>
      </div>
      <p className="relative mb-6 ml-1 inline-flex items-center gap-1.5 self-start text-[10px] font-semibold tracking-[0.28em] text-brand-100 bg-white/10 border border-white/10 rounded-full px-3 py-1">
        <ShieldCheck size={11} /> ADMIN PANEL
      </p>

      <nav className="relative flex flex-col gap-1.5 flex-1 overflow-y-auto pr-1">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? "keep-light bg-white text-brand-800 shadow-lg shadow-black/20"
                  : "text-brand-100 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isActive ? "bg-brand-500 text-white" : "bg-white/10 text-brand-100 group-hover:bg-white/20"}`}>
                  <Icon size={16} />
                </span>
                <span>{label}</span>
                {label === "Notifications" && unread > 0 && (
                  <span className="ml-auto bg-red-500 text-white text-[10px] font-semibold rounded-full min-w-5 h-5 px-1.5 flex items-center justify-center">{unread > 99 ? "99+" : unread}</span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="relative mt-4 rounded-2xl bg-white/10 backdrop-blur p-3 border border-white/10">
        <div className="flex items-center gap-3">
          <Avatar src={user.avatar} name={user.name} className="w-10 h-10" textClass="text-sm" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{user.name}</p>
            <p className="text-[11px] text-brand-200 flex items-center gap-1"><ShieldCheck size={11} /> Administrator</p>
          </div>
        </div>
        <div className="flex items-center justify-between mt-3">
          <span className={`inline-flex items-center gap-1.5 text-[11px] ${socketConnected ? "text-brand-100" : "text-brand-300/70"}`}>
            <span className={`w-2 h-2 rounded-full ${socketConnected ? "bg-emerald-300 animate-pulse" : "bg-gray-400"}`} />
            {socketConnected ? "Live" : "Offline"}
          </span>
          <button onClick={onLogout} className="inline-flex items-center gap-1.5 text-xs font-medium text-white bg-white/15 hover:bg-white/25 rounded-lg px-3 py-1.5 transition-colors">
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout({ title, subtitle, actions, children }) {
  const { authReady, isAuthenticated, isAdmin, user, notifications, socketConnected, logout } = useApp();
  const { language, setLanguage, darkMode, toggleDarkMode } = useLanguage();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.title = `${title ? title + " · " : ""}Smart Waste Hub Admin`;
  }, [title]);

  if (!authReady) return <FullScreenLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  const unread = notifications.filter((n) => !n.read).length;
  const doLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };
  const sidebarBg = "bg-gradient-to-b from-brand-900 via-brand-800 to-brand-700";

  return (
    <div className="admin-shell min-h-screen flex">
      <aside className={`hidden md:flex md:w-72 shrink-0 flex-col ${sidebarBg} h-screen sticky top-0 px-4 py-6 shadow-2xl shadow-black/20`}>
        <Nav unread={unread} user={user} socketConnected={socketConnected} onLogout={doLogout} />
      </aside>
      {open && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className={`relative w-80 max-w-[88vw] ${sidebarBg} h-full px-4 py-6 flex flex-col shadow-2xl`}>
            <button onClick={() => setOpen(false)} className="absolute top-3 right-3 p-1 text-white/70 z-10" aria-label="Close menu"><X size={18} /></button>
            <Nav unread={unread} user={user} socketConnected={socketConnected} onNavigate={() => setOpen(false)} onLogout={doLogout} />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0">
        <header className="admin-header sticky top-0 z-10 bg-white/85 backdrop-blur-md border-b border-gray-100 px-4 md:px-8 py-3.5 flex items-center gap-3">
          <button onClick={() => setOpen(true)} className="md:hidden p-2 -ml-2 rounded-lg hover:bg-gray-50" aria-label="Open menu"><Menu size={20} className="text-gray-600" /></button>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-brand-900 leading-tight truncate">{title}</h1>
            {subtitle && <p className="text-xs text-gray-400 truncate">{subtitle}</p>}
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
            {actions}
            <label className="hidden sm:flex items-center gap-1 border border-gray-100 rounded-xl px-2.5 py-1.5" data-no-translate>
              <Languages size={15} className="text-brand-600" />
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="bg-transparent text-xs outline-none cursor-pointer" aria-label="Language">
                <option value="English">English</option>
                <option value="Hindi">हिन्दी</option>
                <option value="Marathi">मराठी</option>
              </select>
            </label>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-xl hover:bg-gray-50 border border-gray-100"
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            >
              {darkMode ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-gray-600" />}
            </button>
            <Link to="/admin/notifications" className="relative p-2 rounded-xl hover:bg-gray-50 border border-gray-100" aria-label="Notifications">
              <Bell size={18} className="text-gray-600" />
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-semibold rounded-full min-w-4 h-4 px-1 flex items-center justify-center">{unread > 99 ? "99+" : unread}</span>
              )}
            </Link>
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-gray-100">
              <Avatar src={user.avatar} name={user.name} className="w-9 h-9 ring-2 ring-brand-100" textClass="text-xs" />
              <div className="leading-tight">
                <p className="text-sm font-semibold">{user.name}</p>
                <p className="text-[11px] text-gray-400">Administrator</p>
              </div>
            </div>
          </div>
        </header>
        <main className="p-4 md:p-8 max-w-7xl mx-auto">{children}</main>
      </div>
      <Toaster />
    </div>
  );
}
