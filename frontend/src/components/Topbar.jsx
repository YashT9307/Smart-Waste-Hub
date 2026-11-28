import Avatar from "./Avatar";
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, MapPin, Bell, ChevronDown, Menu, Moon, Sun, Languages } from "lucide-react";
import { useApp } from "../context/AppContext";
import { useLanguage } from "../context/LanguageContext";

// Quick-jump search: type a page name (e.g. "bins", "rewards") and press Enter.
const PAGES = [
  ["/dashboard", ["home", "dashboard"]],
  ["/ask-ai", ["ask", "ai", "assistant", "scan"]],
  ["/report-waste", ["register", "report", "complaint"]],
  ["/nearby-bins", ["bin", "bins", "nearby", "map"]],
  ["/complaints", ["track", "status", "complaints"]],
  ["/rewards", ["reward", "coins", "points", "spin"]],
  ["/eco-hub", ["eco", "hub", "video", "tutorial", "learn"]],
  ["/feedback", ["feedback", "suggestion"]],
  ["/notifications", ["notification", "alert"]],
  ["/settings", ["settings", "password", "language"]],
  ["/profile", ["profile", "account"]],
];

export default function Topbar({ onMenuClick }) {
  const { user, notifications, socketConnected } = useApp();
  const { language, setLanguage, darkMode, toggleDarkMode } = useLanguage();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const unread = notifications.filter((n) => !n.read).length;

  const onSearch = (e) => {
    e.preventDefault();
    const q = query.trim().toLowerCase();
    if (!q) return;
    const hit = PAGES.find(([, keys]) => keys.some((k) => k.includes(q) || q.includes(k)));
    if (hit) {
      navigate(hit[0]);
      setQuery("");
    }
  };

  return (
    <header className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-gray-100 px-4 md:px-6 py-3 flex items-center gap-3">
      <button onClick={onMenuClick} className="md:hidden p-2 -ml-2 rounded-lg hover:bg-gray-50" aria-label="Open menu">
        <Menu size={20} className="text-gray-600" />
      </button>

      <form onSubmit={onSearch} className="hidden sm:flex items-center flex-1 max-w-md bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
        <Search size={16} className="text-gray-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="bg-transparent outline-none text-sm ml-2 w-full"
          placeholder="Go to a page... (e.g. bins, rewards)"
        />
      </form>

      <span
        title={socketConnected ? "Live updates connected" : "Reconnecting to live updates..."}
        className={`hidden md:inline-flex items-center gap-1 text-[11px] ml-auto ${socketConnected ? "text-brand-600" : "text-gray-400"}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${socketConnected ? "bg-brand-500" : "bg-gray-300"}`} />
        {socketConnected ? "Live" : "Offline"}
      </span>

      {user.location && (
        <div className="hidden lg:flex items-center gap-1 text-sm text-gray-600 border border-gray-100 rounded-lg px-3 py-2">
          <MapPin size={16} className="text-brand-600" />
          {user.location}
          <ChevronDown size={14} />
        </div>
      )}

      <label className="hidden sm:flex items-center gap-1 border border-gray-100 rounded-lg px-2 py-1.5 ml-auto md:ml-0" data-no-translate>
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
        className="p-2 rounded-full hover:bg-gray-50 max-sm:ml-auto"
        aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
        title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
      >
        {darkMode ? <Sun size={20} className="text-amber-400" /> : <Moon size={20} className="text-gray-600" />}
      </button>

      <Link to="/notifications" className="relative p-2 rounded-full hover:bg-gray-50" aria-label="Notifications">
        <Bell size={20} className="text-gray-600" />
        {unread > 0 && (
          <span className="absolute top-0 right-0 bg-red-500 text-white text-[10px] rounded-full min-w-4 h-4 px-1 flex items-center justify-center">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>

      <Link to="/profile" className="flex items-center gap-2 ml-1">
        <Avatar src={user.avatar} name={user.name} className="w-9 h-9" textClass="text-xs" />
        <div className="hidden sm:block leading-tight">
          <p className="text-sm font-medium">Hi, {user.name.split(" ")[0]}</p>
          <p className="text-xs text-gray-400">Welcome Back!</p>
        </div>
      </Link>
    </header>
  );
}
