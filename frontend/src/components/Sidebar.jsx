import React from "react";
import { NavLink } from "react-router-dom";
import {
  Home, Sparkles, FileText, MapPin, MessageSquare, Gift,
  BookOpen, MessageCircle, Bell, Settings, User, LogOut, X
} from "lucide-react";
import logo from "../assets/logo.png";
import sidebarIllustration from "../assets/sidebar-illustration.png";

const links = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/ask-ai", label: "Ask AI Assistant", icon: Sparkles },
  { to: "/report-waste", label: "Register Complaint", icon: FileText },
  { to: "/nearby-bins", label: "Nearby Bins", icon: MapPin },
  { to: "/complaints", label: "Complaint System", icon: MessageSquare },
  { to: "/rewards", label: "Rewards", icon: Gift },
  { to: "/eco-hub", label: "Eco Hub", icon: BookOpen },
  { to: "/feedback", label: "Feedback", icon: MessageCircle },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/profile", label: "Profile", icon: User },
];

function SidebarBody({ notifCount, onLogoutClick, onNavigate }) {
  return (
    <>
      {/* Brand block — same look as the landing page, sized up for clear branding */}
      <div className="flex items-center gap-3 px-1 mb-6">
        <img src={logo} alt="Smart Waste Hub" className="w-16 h-16 rounded-full object-cover shrink-0" />
        <div className="leading-tight min-w-0">
          <p className="font-extrabold text-[19px] tracking-tight whitespace-nowrap">
            <span className="text-[#12294b] dark:text-white">SMART</span> <span className="text-brand-500">WASTE</span>
          </p>
          <div className="flex items-center gap-2 -mt-0.5">
            <span className="flex-1 h-0.5 bg-[#12294b] dark:bg-white/70" />
            <span className="text-xs font-bold tracking-[0.2em] text-[#12294b] dark:text-white">HUB</span>
            <span className="flex-1 h-0.5 bg-[#12294b] dark:bg-white/70" />
          </div>
        </div>
      </div>

      <nav className="flex flex-col gap-1 overflow-y-auto flex-1">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""} relative`}
          >
            <Icon size={18} />
            <span>{label}</span>
            {label === "Notifications" && notifCount > 0 && (
              <span className="ml-auto bg-red-500 text-white text-[10px] rounded-full min-w-4 h-4 px-1 flex items-center justify-center">
                {notifCount > 99 ? "99+" : notifCount}
              </span>
            )}
          </NavLink>
        ))}
        <button onClick={onLogoutClick} className="sidebar-link text-left mt-1">
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </nav>

      <div className="mt-4 bg-brand-50 rounded-xl p-4 text-center overflow-hidden">
        <p className="text-sm font-semibold text-brand-800">Let's make our city</p>
        <p className="text-sm font-bold text-brand-600 mb-2">Cleaner & Greener</p>
        <img src={sidebarIllustration} alt="Cleaner & Greener" className="w-full rounded-lg" />
      </div>
    </>
  );
}

// Desktop: fixed sidebar. Mobile: slide-in drawer opened from the top bar's menu button
// (previously phones had no navigation at all).
export default function Sidebar({ notifCount = 0, onLogoutClick, mobileOpen = false, onClose = () => {} }) {
  return (
    <>
      <aside className="hidden md:flex md:w-64 shrink-0 flex-col bg-white border-r border-gray-100 h-screen sticky top-0 px-4 py-5">
        <SidebarBody notifCount={notifCount} onLogoutClick={onLogoutClick} />
      </aside>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40" onClick={onClose} />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full px-4 py-5 flex flex-col shadow-xl">
            <button onClick={onClose} className="absolute top-3 right-3 p-1 text-gray-400" aria-label="Close menu">
              <X size={18} />
            </button>
            <SidebarBody notifCount={notifCount} onLogoutClick={onLogoutClick} onNavigate={onClose} />
          </aside>
        </div>
      )}
    </>
  );
}
