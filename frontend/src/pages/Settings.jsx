import React, { useState } from "react";
import { Link } from "react-router-dom";
import { User, Lock, Globe, Bell, ShieldCheck, HelpCircle, Info, FileText, ChevronRight, X, Moon, Sun, Mail, Phone, MapPin, Pencil } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { useLanguage } from "../context/LanguageContext";
import { useApp } from "../context/AppContext";
import Avatar from "../components/Avatar";

const INFO = {
  security: {
    title: "Login & Security",
    body: "There is no password to remember. Every time you sign in, a fresh 6-digit code is sent to your registered email and it expires in 5 minutes. Never share this code with anyone.",
  },
  privacy: {
    title: "Privacy Settings",
    body: "Your name, photo and eco-points rank are visible to other citizens only on the leaderboard. Your email, phone number and complaints are visible only to you and the municipality office handling them.",
  },
  help: {
    title: "Help & Support",
    body: "Having trouble? Call the municipality support desk at +91 93077 55328, or send us a message from the Feedback page and the admin team will reply to you right here in the app.",
  },
  about: {
    title: "About SmartWaste Hub",
    body: "SmartWaste Hub connects citizens with their municipality: report waste problems, track their resolution live, find nearby bins, learn how to recycle and earn Green Coins for every eco-friendly action.",
  },
  terms: {
    title: "Terms & Conditions",
    body: "Please raise genuine complaints only. Misuse of the complaint system, fake scans or attempts to farm reward points can lead to your account being restricted.",
  },
  policy: {
    title: "Privacy Policy",
    body: "We store only the information needed to run the service (account details, complaints, rewards). Passwords are stored encrypted. We never sell your data.",
  },
};

const rows = [
  { icon: Lock, title: "Login & Security", desc: "You sign in with a one-time code sent to your email.", action: "security" },
  { icon: ShieldCheck, title: "Privacy Settings", desc: "Control your privacy and data sharing preferences.", action: "privacy" },
  { icon: HelpCircle, title: "Help & Support", desc: "Get help and support for using SmartWaste Hub.", action: "help" },
  { icon: Info, title: "About SmartWaste Hub", desc: "Learn more about our mission and platform.", action: "about" },
  { icon: FileText, title: "Terms & Conditions", desc: "Read our terms and conditions of use.", action: "terms" },
  { icon: ShieldCheck, title: "Privacy Policy", desc: "Read our privacy policy and data protection practices.", action: "policy" },
];

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <p className="text-base font-semibold text-brand-900">{title}</p>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function Settings() {
  const { language, setLanguage, darkMode, toggleDarkMode } = useLanguage();
  const { user } = useApp();
  const [open, setOpen] = useState(null);

  return (
    <DashboardLayout>
      <h1 className="text-lg font-bold text-brand-900 mb-1">Settings</h1>
      <p className="text-xs text-gray-400 mb-4">Manage your account, preferences and privacy settings.</p>

      {/* Profile summary: always visible at the top of Settings */}
      <div className="card flex flex-col sm:flex-row sm:items-center gap-4 mb-4">
        <Avatar src={user.avatar} name={user.name} className="w-16 h-16" textClass="text-xl" />
        <div className="flex-1 min-w-0 space-y-1">
          <p className="text-base font-semibold text-gray-800 truncate">{user.name}</p>
          <p className="text-xs text-gray-500 flex items-center gap-1.5 truncate"><Mail size={12} className="text-brand-500 shrink-0" /> {user.email}</p>
          <p className="text-xs text-gray-500 flex items-center gap-1.5"><Phone size={12} className="text-brand-500 shrink-0" /> {user.phone ? `+91 ${user.phone}` : "Phone not added"}</p>
          <p className="text-xs text-gray-500 flex items-start gap-1.5"><MapPin size={12} className="text-brand-500 shrink-0 mt-0.5" /> {user.address || "Address not added"}</p>
        </div>
        <Link to="/profile" className="btn-primary text-sm px-4 py-2 flex items-center justify-center gap-2 w-full sm:w-auto"><Pencil size={14} /> Edit Profile</Link>
      </div>

      <div className="grid md:grid-cols-2 gap-3 mb-4">
        {rows.map((r) => {
          const Content = (
            <div className="card flex items-center justify-between hover:shadow-md transition-shadow cursor-pointer text-left w-full">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center"><r.icon size={16} /></div>
                <div>
                  <p className="text-sm font-medium">{r.title}</p>
                  <p className="text-[11px] text-gray-400">{r.desc}</p>
                </div>
              </div>
              <ChevronRight size={16} className="text-gray-300" />
            </div>
          );
          return r.to ? (
            <Link key={r.title} to={r.to}>{Content}</Link>
          ) : (
            <button key={r.title} type="button" onClick={() => setOpen(r.action)}>{Content}</button>
          );
        })}
      </div>

      <div className="card mb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
              {darkMode ? <Moon size={16} /> : <Sun size={16} />}
            </div>
            <div>
              <p className="text-sm font-medium">Dark Mode</p>
              <p className="text-[11px] text-gray-400">Switch every page between light and dark theme. Stays on until you switch it off.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-gray-500">{darkMode ? "ON" : "OFF"}</span>
            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              aria-label="Dark Mode"
              onClick={toggleDarkMode}
              className="switch"
            />
          </div>
        </div>
      </div>

      <div className="card mb-4">
        <div className="flex items-center gap-2 mb-3"><Globe size={16} className="text-brand-600" /><p className="text-sm font-medium">Language Selection</p></div>
        <div className="flex gap-2 flex-wrap" data-no-translate>
          {[["English", "English"], ["Hindi", "हिन्दी"], ["Marathi", "मराठी"]].map(([l, label]) => (
            <button key={l} onClick={() => setLanguage(l)} className={`text-xs px-3 py-1.5 rounded-lg border ${language === l ? "bg-brand-500 text-white border-brand-500" : "border-gray-200 text-gray-500"}`}>{label}</button>
          ))}
        </div>
        <p className="text-[11px] text-gray-400 mt-2">Your choice is saved on this device.</p>
      </div>

      <div className="card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell size={16} className="text-brand-600" />
            <div>
              <p className="text-sm font-medium">Notification Settings</p>
              <p className="text-[11px] text-gray-400">Live notifications for complaint updates and rewards are always on.</p>
            </div>
          </div>
          <Link to="/notifications" className="text-xs text-brand-600 font-medium">View</Link>
        </div>
        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
          <Mail size={15} className="text-brand-600" />
          <div>
            <p className="text-xs font-medium">Real-time alerts</p>
            <p className="text-[11px] text-gray-400">In-app and e-mail alerts are sent the moment your complaint changes.</p>
          </div>
        </div>
      </div>

      {open && (
        <Modal title={INFO[open].title} onClose={() => setOpen(null)}>
          <p className="text-sm text-gray-600 leading-relaxed">{INFO[open].body}</p>
        </Modal>
      )}
    </DashboardLayout>
  );
}
