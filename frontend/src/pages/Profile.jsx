import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  Camera,
  Save,
  RefreshCw,
  CheckCircle2,
  User,
  Mail,
  Phone,
  Calendar,
  Users,
  Globe,
  MapPin,
  PenLine,
  ShieldCheck,
  Trash2,
  Coins,
  Recycle,
} from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import Avatar from "../components/Avatar";
import { useApp } from "../context/AppContext";
import { useLanguage } from "../context/LanguageContext";
import { compressImage } from "../lib/format";

const pickForm = (u) => ({
  name: u.name || "",
  email: u.email || "",
  phone: u.phone || "",
  dob: /^\d{4}-\d{2}-\d{2}$/.test(u.dob || "") ? u.dob : "",
  gender: u.gender || "",
  address: u.address || "",
  bio: u.bio || "",
  location: u.location || "",
  avatar: u.avatar || "",
});

const memberSince = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

function Field({ label, required, icon: Icon, children, hint }) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-500">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="relative mt-1">
        {Icon && <Icon size={15} className="absolute left-3 top-3 text-gray-300 pointer-events-none" />}
        {children}
      </div>
      {hint && <p className="text-[10px] text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}

export default function Profile() {
  const { user, updateProfile } = useApp();
  const { language, setLanguage, languages } = useLanguage();
  const [form, setForm] = useState(() => pickForm(user));
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // The profile is loaded from the server after sign-in: fill the form once it is there.
  useEffect(() => {
    setForm(pickForm(user));
  }, [user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const completion = useMemo(() => {
    const checks = [form.name, form.email, form.phone, form.address, form.dob, form.gender, form.avatar && !/dicebear/i.test(form.avatar)];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [form]);

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      set("avatar", await compressImage(file, { maxSize: 400, quality: 0.85 }));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    if (!form.name.trim()) return setError("Full name is required.");
    if (form.phone && form.phone.length !== 10) return setError("Phone number must be 10 digits.");
    if (!form.phone) return setError("Phone number is required.");
    if (!form.address.trim()) return setError("Address is required.");
    setSaving(true);
    try {
      await updateProfile({
        name: form.name,
        phone: form.phone,
        dob: form.dob,
        gender: form.gender,
        address: form.address,
        bio: form.bio,
        location: form.location,
        avatar: form.avatar,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const since = memberSince(user.createdAt);

  return (
    <DashboardLayout>
      <Link to="/settings" className="text-xs text-brand-600 flex items-center gap-1 mb-3 w-fit">
        <ChevronLeft size={14} /> Back to Settings
      </Link>

      {/* Header card */}
      <div className="card flex flex-col sm:flex-row sm:items-center gap-4 mb-4 bg-gradient-to-r from-brand-50 to-white">
        <div className="relative shrink-0 w-fit">
          <Avatar src={form.avatar} name={form.name} className="w-20 h-20 border-4 border-white shadow-sm" textClass="text-2xl" />
          <label className="absolute -bottom-1 -right-1 w-7 h-7 bg-brand-600 hover:bg-brand-700 rounded-full flex items-center justify-center cursor-pointer shadow" title="Change photo">
            <Camera size={14} className="text-white" />
            <input type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
          </label>
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-brand-900 truncate" data-no-translate>{form.name || "Your name"}</h1>
          <p className="text-xs text-gray-500 truncate" data-no-translate>{form.email}</p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className="text-[10px] bg-brand-100 text-brand-700 rounded-full px-2 py-0.5 font-medium" data-no-translate>{user.level}</span>
            <span className="text-[10px] bg-brand-50 text-brand-700 rounded-full px-2 py-0.5 flex items-center gap-1"><ShieldCheck size={10} /> Email verified</span>
            {since && <span className="text-[10px] text-gray-400">Member since {since}</span>}
          </div>
        </div>
        <div className="sm:w-44">
          <div className="flex justify-between text-[11px] text-gray-500 mb-1">
            <span>Profile completion</span>
            <span className="font-semibold text-brand-700">{completion}%</span>
          </div>
          <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full bg-brand-500 rounded-full transition-all" style={{ width: `${completion}%` }} />
          </div>
        </div>
      </div>

      <form onSubmit={save} className="grid lg:grid-cols-[1.5fr_1fr] gap-4 items-start">
        <div className="card space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-50">
            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center"><User size={16} /></div>
            <div>
              <p className="text-sm font-semibold text-gray-800">Personal Information</p>
              <p className="text-[11px] text-gray-400">Update your personal information and profile details.</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Full Name" required icon={User}>
              <input className="input-field pl-9" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={100} />
            </Field>
            <Field label="Email Address" icon={Mail} hint="Your login email can't be changed.">
              <input className="input-field pl-9 bg-gray-50 text-gray-500 cursor-not-allowed" value={form.email} readOnly />
            </Field>
            <Field label="Phone Number" required icon={Phone}>
              <input
                className="input-field pl-9"
                type="tel"
                inputMode="numeric"
                placeholder="10-digit mobile number"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
              />
            </Field>
            <Field label="Date of Birth" icon={Calendar}>
              <input className="input-field pl-9" type="date" max={new Date().toISOString().slice(0, 10)} value={form.dob} onChange={(e) => set("dob", e.target.value)} />
            </Field>
            <Field label="Gender" icon={Users}>
              <select className="input-field pl-9" value={form.gender} onChange={(e) => set("gender", e.target.value)}>
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </Field>
            <Field label="Preferred Language" icon={Globe} hint="Applies to your citizen panel.">
              <select className="input-field pl-9" value={language} onChange={(e) => setLanguage(e.target.value)} data-no-translate>
                {languages.map((l) => (
                  <option key={l} value={l}>{l === "Hindi" ? "हिन्दी (Hindi)" : l === "Marathi" ? "मराठी (Marathi)" : "English"}</option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Address" required icon={MapPin}>
            <textarea rows={2} className="input-field pl-9 resize-none" placeholder="House no., street, area, city" value={form.address} onChange={(e) => set("address", e.target.value)} maxLength={255} />
          </Field>

          <Field label="Bio (Optional)" icon={PenLine}>
            <textarea rows={2} maxLength={200} className="input-field pl-9 resize-none" placeholder="Tell us a little about yourself" value={form.bio} onChange={(e) => set("bio", e.target.value)} />
            <p className="text-[10px] text-gray-300 text-right mt-0.5">{form.bio.length}/200</p>
          </Field>

          <div className="flex items-center gap-3 pt-1">
            <Avatar src={form.avatar} name={form.name} className="w-12 h-12" textClass="text-base" />
            <div className="flex-1">
              <p className="text-xs font-medium text-gray-600">Profile Photo</p>
              <p className="text-[11px] text-gray-400">JPG or PNG. It is resized automatically.</p>
            </div>
            <label className="btn-outline text-xs px-3 py-1.5 cursor-pointer flex items-center gap-1.5">
              <Camera size={13} /> Upload
              <input type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
            </label>
            {form.avatar && (
              <button type="button" onClick={() => set("avatar", "")} className="text-gray-400 hover:text-red-500 p-1.5" aria-label="Remove photo" title="Remove photo">
                <Trash2 size={15} />
              </button>
            )}
          </div>

          {error && <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          {saved && (
            <p className="text-xs text-brand-700 bg-brand-50 rounded-lg px-3 py-2 flex items-center gap-1.5">
              <CheckCircle2 size={14} /> Profile updated successfully!
            </p>
          )}

          <div className="flex gap-3 pt-3 border-t border-gray-50">
            <button type="button" onClick={() => { setForm(pickForm(user)); setError(""); }} className="btn-outline flex-1 flex items-center justify-center gap-2">
              <RefreshCw size={14} /> Reset
            </button>
            <button type="submit" disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-60">
              <Save size={14} /> {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>

        {/* Right column: live preview + stats */}
        <div className="space-y-4">
          <div className="card overflow-hidden p-0">
            <div className="bg-gradient-to-br from-brand-500 to-emerald-600 h-16" />
            <div className="px-4 pb-4 -mt-9 text-center">
              <div className="flex justify-center">
                <Avatar src={form.avatar} name={form.name} className="w-[72px] h-[72px] border-4 border-white shadow" textClass="text-xl" />
              </div>
              <p className="font-semibold text-gray-800 mt-2" data-no-translate>{form.name || "—"}</p>
              {form.bio && <p className="text-[11px] text-gray-400 mt-0.5" data-no-translate>{form.bio}</p>}
              <div className="text-xs text-gray-600 text-left mt-4 space-y-2.5 border-t border-gray-100 pt-3">
                <p className="flex items-center gap-2"><Mail size={13} className="text-brand-500 shrink-0" /> <span className="truncate">{form.email}</span></p>
                <p className="flex items-center gap-2"><Phone size={13} className="text-brand-500 shrink-0" /> {form.phone ? `+91 ${form.phone}` : <span className="text-gray-300">Not added</span>}</p>
                <p className="flex items-start gap-2"><MapPin size={13} className="text-brand-500 shrink-0 mt-0.5" /> {form.address || <span className="text-gray-300">Not added</span>}</p>
                <p className="flex items-center gap-2"><Calendar size={13} className="text-brand-500 shrink-0" /> {form.dob || <span className="text-gray-300">Not added</span>}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="card text-center">
              <Coins size={18} className="text-amber-500 mx-auto" />
              <p className="text-lg font-bold text-gray-800 mt-1" data-no-translate>{user.greenCoins ?? 0}</p>
              <p className="text-[11px] text-gray-400">Green Coins</p>
            </div>
            <div className="card text-center">
              <Recycle size={18} className="text-brand-500 mx-auto" />
              <p className="text-lg font-bold text-gray-800 mt-1" data-no-translate>{Number(user.wasteRecycledKg || 0)} kg</p>
              <p className="text-[11px] text-gray-400">Waste Recycled</p>
            </div>
          </div>
        </div>
      </form>
    </DashboardLayout>
  );
}
