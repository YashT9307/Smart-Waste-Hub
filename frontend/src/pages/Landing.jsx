import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Recycle, Camera, AlertTriangle, Trash2, Gift, Calendar, ArrowRight, PlayCircle, Menu, X,
  User, Download, GraduationCap, Newspaper, Users, Trophy, Target, Eye, Leaf, ShieldCheck, Mail, Phone, MapPin, Clock, Send, CheckCircle2,
} from "lucide-react";
import logo from "../assets/logo.png";
import heroBg from "../assets/hero-bg.png";
import ecoBanner from "../assets/eco-hub-banner.png";
import truckBanner from "../assets/truck-banner.png";
import binsPhoto from "../assets/login-bins.png";

/* ---- Edit these to change the contact details shown on the page ---- */
const CONTACT = {
  email: "support@smartwastehub.com",
  phone: "+91 98765 43210",
  address: "NMC Zone 2 Office, Sadar, Nagpur, Maharashtra",
  hours: "Mon – Sat, 9:00 AM – 6:00 PM",
};

const NAV = [
  { id: "home", label: "Home" },
  { id: "features", label: "Features" },
  { id: "how", label: "How It Works" },
  { id: "eco", label: "Eco Hub" },
  { id: "about", label: "About Us" },
  { id: "contact", label: "Contact" },
];

const features = [
  { icon: Camera, title: "AI Waste Scan", desc: "Upload or scan a photo and our AI identifies the waste type, the right bin and how to dispose of it." },
  { icon: AlertTriangle, title: "Report Issue", desc: "Report overflowing bins, illegal dumping or missed pickups and send it straight to the municipality." },
  { icon: Trash2, title: "Nearby Bins", desc: "Find the nearest smart bins on a live map and check how full each one is before you go." },
  { icon: Gift, title: "Earn Rewards", desc: "Collect Green Coins for every eco-friendly action and redeem them for exciting rewards." },
  { icon: Calendar, title: "Pickup Schedule", desc: "Track complaints and stay on top of waste-collection timings in your area." },
];

const stripText = {
  "AI Waste Scan": "Identify waste type instantly",
  "Report Issue": "Report waste & send to municipality",
  "Nearby Bins": "Find nearest bins around you",
  "Earn Rewards": "Earn green coins and exciting rewards",
  "Pickup Schedule": "Track and manage pickup schedules",
};

const steps = [
  { n: 1, title: "Upload Waste", desc: "Take a photo of the waste" },
  { n: 2, title: "Add Location", desc: "Select or auto-detect your location" },
  { n: 3, title: "AI Detection", desc: "Our AI detects the type of waste" },
  { n: 4, title: "Send Request", desc: "Request is sent to the municipality" },
];

const ecoHubs = [
  { icon: GraduationCap, title: "Waste Management Tutorials", desc: "Short videos on segregation, composting, e-waste and cutting plastic use.", tone: "bg-emerald-50 text-emerald-700" },
  { icon: Newspaper, title: "News & Community Initiatives", desc: "Fresh waste-management news and clean-up drives happening around you.", tone: "bg-sky-50 text-sky-700" },
  { icon: Users, title: "Upcoming Community Activities", desc: "Join tree plantations, beach clean-ups and e-waste collection camps.", tone: "bg-amber-50 text-amber-700" },
  { icon: Trophy, title: "Top Eco Contributors", desc: "See who is making the biggest difference this month on the leaderboard.", tone: "bg-violet-50 text-violet-700" },
];

const impact = [
  { value: "2,450+", label: "Waste Reported" },
  { value: "1,320+", label: "Issues Resolved" },
  { value: "25,000+", label: "Green Coins Earned" },
  { value: "120+", label: "Communities Joined" },
];

const values = [
  { icon: Target, title: "Our Mission", desc: "Make waste management simple, transparent and rewarding for every citizen and every municipal team." },
  { icon: Eye, title: "Our Vision", desc: "Clean, green cities where every household segregates waste and every bin is collected on time." },
  { icon: ShieldCheck, title: "Our Promise", desc: "Your complaints are tracked end to end, and your data stays protected with secure sign-in." },
];

function Brand({ size = "md" }) {
  const big = size === "lg";
  return (
    <div className="flex items-center gap-3">
      <img src={logo} alt="Smart Waste Hub" className={`${big ? "w-20 h-20" : "w-14 h-14"} rounded-full object-cover shrink-0`} />
      <div className="leading-tight">
        <p className={`font-extrabold tracking-tight ${big ? "text-3xl" : "text-xl"}`}>
          <span className="text-[#12294b]">SMART</span> <span className="text-brand-500">WASTE</span>
        </p>
        <div className="flex items-center gap-2 -mt-0.5">
          <span className="flex-1 h-0.5 bg-[#12294b]" />
          <span className={`font-bold tracking-[0.2em] text-[#12294b] ${big ? "text-base" : "text-xs"}`}>HUB</span>
          <span className="flex-1 h-0.5 bg-[#12294b]" />
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ eyebrow, title, subtitle }) {
  return (
    <div className="text-center max-w-2xl mx-auto mb-10">
      {eyebrow && <p className="text-sm font-semibold text-brand-600 mb-2">{eyebrow}</p>}
      <h2 className="text-3xl md:text-4xl font-extrabold text-brand-900 tracking-tight">{title}</h2>
      {subtitle && <p className="text-gray-500 mt-3 leading-relaxed">{subtitle}</p>}
    </div>
  );
}

export default function Landing() {
  const [active, setActive] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [sent, setSent] = useState(false);

  // highlight the nav link of the section currently on screen
  useEffect(() => {
    const els = NAV.map((n) => document.getElementById(n.id)).filter(Boolean);
    if (!("IntersectionObserver" in window) || !els.length) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.25, 0.5, 1] }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const goTo = (id) => (e) => {
    e.preventDefault();
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setActive(id);
  };

  const submitContact = (e) => {
    e.preventDefault();
    const body = `${form.message}\n\n— ${form.name} (${form.email})`;
    window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(`Message from ${form.name} — Smart Waste Hub`)}&body=${encodeURIComponent(body)}`;
    setSent(true);
    setForm({ name: "", email: "", message: "" });
    setTimeout(() => setSent(false), 6000);
  };

  const linkCls = (id) =>
    `px-1 py-1 text-[15px] font-medium border-b-2 transition-colors ${active === id ? "text-brand-600 border-brand-500" : "text-gray-600 border-transparent hover:text-brand-600"}`;

  return (
    <div className="min-h-screen bg-white text-base">
      {/* ================= Navbar ================= */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-gray-100">
        <nav className="max-w-7xl mx-auto flex items-center justify-between px-5 md:px-8 py-2.5">
          <a href="#home" onClick={goTo("home")} aria-label="Smart Waste Hub home"><Brand /></a>

          <div className="hidden lg:flex items-center gap-9">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} onClick={goTo(n.id)} className={linkCls(n.id)}>{n.label}</a>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <Link to="/login" className="btn-outline whitespace-nowrap text-sm py-2 px-4 sm:py-2.5 sm:px-6 rounded-full"><User size={16} /> Sign In</Link>
            <Link to="/login" className="max-sm:!hidden whitespace-nowrap btn-primary text-sm py-2.5 px-6 rounded-full">Download App <Download size={16} /></Link>
            <button type="button" onClick={() => setMenuOpen((v) => !v)} className="lg:hidden p-2 rounded-lg hover:bg-gray-50" aria-label={menuOpen ? "Close menu" : "Open menu"}>
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </nav>
        {menuOpen && (
          <div className="lg:hidden border-t border-gray-100 bg-white px-5 py-3 flex flex-col">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} onClick={goTo(n.id)} className={`py-3 text-[15px] font-medium border-b border-gray-50 ${active === n.id ? "text-brand-600" : "text-gray-700"}`}>{n.label}</a>
            ))}
            <Link to="/login" className="btn-primary text-sm py-2.5 mt-3 sm:hidden">Download App</Link>
          </div>
        )}
      </header>

      {/* ================= Hero ================= */}
      <section id="home" className="landing-hero scroll-mt-20 relative overflow-x-clip">
        <div className="landing-hero-bgwrap" aria-hidden="true"><img src={heroBg} alt="" className="landing-hero-bg" /></div>
        <div className="landing-hero-inner relative max-w-7xl mx-auto px-5 md:px-8 flex items-center">
          <div className="relative z-10 max-w-xl">
            <h1 className="text-4xl sm:text-5xl xl:text-[3.6rem] font-extrabold leading-[1.1] text-brand-900 tracking-tight">
              Smart Waste. <br />
              <span className="text-brand-500">Cleaner Future.</span>
            </h1>
            <p className="text-gray-700 mt-5 max-w-sm text-lg leading-relaxed">
              Together, we can build cleaner communities and a greener tomorrow.
            </p>
            <div className="flex flex-wrap gap-4 mt-8">
              <Link to="/login" className="btn-primary text-base px-7 py-3 rounded-full">Get Started <ArrowRight size={18} /></Link>
              <a href="#features" onClick={goTo("features")} className="btn-outline bg-white/80 text-base px-7 py-3 rounded-full"><PlayCircle size={18} /> Learn More</a>
            </div>
          </div>
        </div>

        {/* feature strip that overlaps the bottom edge of the hero */}
        <div className="relative z-10 max-w-6xl mx-auto px-5 md:px-8 -mt-28 md:-mt-32 lg:-mt-36 translate-y-1/2">
          <div className="bg-white rounded-3xl shadow-card border border-gray-100 px-4 py-5 grid grid-cols-2 md:grid-cols-5 gap-y-5 md:divide-x md:divide-gray-100">
            {features.map(({ icon: Icon, title }) => (
              <div key={title} className="flex items-center gap-3 px-3 lg:px-5">
                <span className="w-12 h-12 shrink-0 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center"><Icon size={24} /></span>
                <div className="min-w-0">
                  <p className="font-bold text-gray-900 text-[15px] leading-tight">{title}</p>
                  <p className="text-xs text-gray-500 mt-1 leading-snug">{stripText[title]}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= Features ================= */}
      <section id="features" className="scroll-mt-20 pt-32 md:pt-28 pb-16 md:pb-20 px-5 md:px-8">
        <div className="max-w-7xl mx-auto">
          <SectionTitle eyebrow="Features" title="Everything you need for cleaner surroundings" subtitle="Five simple tools that connect citizens and the municipality." />
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {features.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="group bg-white rounded-2xl border border-gray-100 shadow-card p-6 hover:-translate-y-1 hover:shadow-lg transition-all">
                <span className="w-12 h-12 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mb-4 group-hover:bg-brand-500 group-hover:text-white transition-colors">
                  <Icon size={24} />
                </span>
                <h3 className="font-bold text-gray-900 text-lg leading-snug">{title}</h3>
                <p className="text-sm text-gray-500 mt-2 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= How it works + impact ================= */}
      <section id="how" className="scroll-mt-20 bg-brand-50/60 py-16 md:py-20 px-5 md:px-8">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.4fr_1fr] gap-12">
          <div>
            <h2 className="font-extrabold text-brand-900 mb-8 text-3xl">Report Waste in 4 Easy Steps</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {steps.map((s) => (
                <div key={s.n} className="flex items-start gap-4 bg-white rounded-2xl border border-gray-100 p-5 shadow-card">
                  <span className="w-11 h-11 rounded-full bg-brand-500 text-white flex items-center justify-center font-bold text-lg shrink-0">{s.n}</span>
                  <div>
                    <p className="font-semibold text-gray-900">{s.title}</p>
                    <p className="text-sm text-gray-500 mt-1">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="font-extrabold text-brand-900 mb-8 text-3xl">Our Impact</h2>
            <div className="grid grid-cols-2 gap-4">
              {impact.map((s) => (
                <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-card p-5 text-center">
                  <span className="w-10 h-10 mx-auto rounded-full bg-brand-50 flex items-center justify-center text-brand-600 mb-2"><Recycle size={18} /></span>
                  <p className="font-extrabold text-brand-800 text-2xl">{s.value}</p>
                  <p className="text-sm text-gray-500">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================= Eco Hub ================= */}
      <section id="eco" className="scroll-mt-20 py-16 md:py-20 px-5 md:px-8">
        <div className="max-w-7xl mx-auto">
          <SectionTitle eyebrow="Eco Hub" title="Learn, explore and stay informed" subtitle="Your one-stop corner for waste-management knowledge, news and community action." />
          <div className="grid lg:grid-cols-[1.1fr_1fr] gap-8 items-center">
            <div className="landing-sky rounded-3xl overflow-hidden border border-brand-100">
              <img src={ecoBanner} alt="Eco Hub – a green city with recycling truck and wind turbines" className="w-full h-auto object-contain" />
              <img src={truckBanner} alt="Waste collection truck driving through a green city" className="w-full h-auto object-contain border-t border-white/60" />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {ecoHubs.map(({ icon: Icon, title, desc, tone }) => (
                <div key={title} className="bg-white rounded-2xl border border-gray-100 shadow-card p-5">
                  <span className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 ${tone}`}><Icon size={22} /></span>
                  <h3 className="font-bold text-gray-900 leading-snug">{title}</h3>
                  <p className="text-sm text-gray-500 mt-1.5 leading-relaxed">{desc}</p>
                </div>
              ))}
              <Link to="/login" className="sm:col-span-2 btn-primary justify-between px-6 py-3.5 text-sm">
                Explore the Eco Hub <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ================= About Us ================= */}
      <section id="about" className="scroll-mt-20 bg-brand-50/60 py-16 md:py-20 px-5 md:px-8">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
          <div className="landing-sky rounded-3xl overflow-hidden border border-brand-100 shadow-card">
            <img src={binsPhoto} alt="Organic, plastic, paper and metal recycling bins in a green park" className="w-full h-auto object-contain" />
          </div>
          <div>
            <p className="text-sm font-semibold text-brand-600 mb-2">About Us</p>
            <h2 className="text-3xl md:text-4xl font-extrabold text-brand-900 tracking-tight">Smart Waste Hub: citizens and cities, working together</h2>
            <p className="text-gray-600 mt-4 leading-relaxed">
              Smart Waste Hub is a digital platform that helps people segregate waste correctly, report civic problems in seconds and find nearby smart bins. Municipal teams get clear, organised complaints and live bin data, so action is faster and the city stays cleaner.
            </p>
            <div className="mt-6 space-y-4">
              {values.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="flex gap-4">
                  <span className="w-11 h-11 rounded-xl bg-white border border-brand-100 text-brand-600 flex items-center justify-center shrink-0"><Icon size={20} /></span>
                  <div>
                    <p className="font-semibold text-gray-900">{title}</p>
                    <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================= Contact ================= */}
      <section id="contact" className="scroll-mt-20 py-16 md:py-20 px-5 md:px-8">
        <div className="max-w-7xl mx-auto">
          <SectionTitle eyebrow="Contact" title="We'd love to hear from you" subtitle="Questions, suggestions or partnership ideas? Send us a message." />
          <div className="grid lg:grid-cols-[1fr_1.1fr] gap-8">
            <div className="grid gap-4 content-start">
              {[
                { icon: Mail, label: "Email", value: CONTACT.email, href: `mailto:${CONTACT.email}` },
                { icon: Phone, label: "Phone", value: CONTACT.phone, href: `tel:${CONTACT.phone.replace(/\s/g, "")}` },
                { icon: MapPin, label: "Address", value: CONTACT.address },
                { icon: Clock, label: "Working hours", value: CONTACT.hours },
              ].map(({ icon: Icon, label, value, href }) => (
                <div key={label} className="flex items-center gap-4 bg-white rounded-2xl border border-gray-100 shadow-card p-5">
                  <span className="w-12 h-12 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0"><Icon size={22} /></span>
                  <div className="min-w-0">
                    <p className="text-xs text-gray-400">{label}</p>
                    {href ? <a href={href} className="font-semibold text-gray-900 hover:text-brand-600 break-words">{value}</a> : <p className="font-semibold text-gray-900">{value}</p>}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={submitContact} className="bg-white rounded-2xl border border-gray-100 shadow-card p-6 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500" htmlFor="c-name">Your name</label>
                  <input id="c-name" required className="input-field mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" />
                </div>
                <div>
                  <label className="text-xs text-gray-500" htmlFor="c-email">Email</label>
                  <input id="c-email" required type="email" className="input-field mt-1" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-500" htmlFor="c-msg">Message</label>
                <textarea id="c-msg" required rows={5} className="input-field mt-1 resize-none" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="How can we help?" />
              </div>
              <button type="submit" className="btn-primary w-full py-3"><Send size={16} /> Send Message</button>
              {sent && (
                <p className="flex items-center justify-center gap-2 text-sm text-brand-700"><CheckCircle2 size={16} /> Your email app has opened with the message — just press send.</p>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* ================= Footer ================= */}
      <footer className="bg-brand-900 text-brand-100">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-10 grid md:grid-cols-[1.3fr_1fr_1fr] gap-8">
          <div>
            <div className="flex items-center gap-3">
              <img src={logo} alt="" className="w-14 h-14 rounded-full object-cover bg-white" />
              <div>
                <p className="font-extrabold text-white text-lg leading-tight">SMART WASTE HUB</p>
                <p className="text-sm text-brand-200">Smart Waste. Cleaner Future.</p>
              </div>
            </div>
            <p className="text-sm text-brand-200 mt-4 max-w-sm leading-relaxed">Helping citizens and municipalities keep every neighbourhood clean, green and sustainable.</p>
          </div>
          <div>
            <p className="font-semibold text-white mb-3">Quick Links</p>
            <div className="grid gap-2 text-sm">
              {NAV.map((n) => <a key={n.id} href={`#${n.id}`} onClick={goTo(n.id)} className="hover:text-white">{n.label}</a>)}
            </div>
          </div>
          <div>
            <p className="font-semibold text-white mb-3">Get in touch</p>
            <div className="grid gap-2 text-sm">
              <a href={`mailto:${CONTACT.email}`} className="hover:text-white">{CONTACT.email}</a>
              <span>{CONTACT.phone}</span>
              <Link to="/login" className="hover:text-white">Sign In / Create Account</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 text-center text-sm py-4 text-brand-200">
          © {new Date().getFullYear()} Smart Waste Hub — Smart Waste. Cleaner Future.
        </div>
      </footer>
    </div>
  );
}
