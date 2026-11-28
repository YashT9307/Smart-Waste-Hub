import React, { useState, useEffect } from "react";
import {
  Send,
  MessageSquare,
  Send as SendIcon,
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  LayoutGrid,
  Camera,
  AlertTriangle,
  ChevronDown,
  Leaf,
  ClipboardCheck,
  X,
} from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import { formatDateTime, compressImage } from "../lib/format";

const CATEGORIES = ["Select Category", "App Experience", "Waste Collection", "Rewards"];

const FAQS = [
  {
    q: "How long does it take to resolve an issue?",
    a: "Most reported issues are reviewed within 24-48 hours. Complex issues involving on-ground action (like bin repairs) may take 3-5 working days.",
  },
  {
    q: "How can I track my feedback?",
    a: "Every submission appears instantly in the 'Recent Feedback' list on this page with a live status: Under Review, In Progress, or Resolved.",
  },
  {
    q: "Can I edit or update my feedback?",
    a: "Once submitted, feedback can't be edited directly. If you need to add details, submit a new feedback referencing the same subject.",
  },
];

const typeIcon = {
  Suggestion: { icon: Lightbulb, bg: "bg-green-100", fg: "text-green-600" },
  Issue: { icon: AlertTriangle, bg: "bg-orange-100", fg: "text-orange-500" },
  Compliment: { icon: Leaf, bg: "bg-emerald-100", fg: "text-emerald-600" },
};

const statusBadge = {
  Resolved: "bg-brand-50 text-brand-700",
  "In Progress": "bg-yellow-50 text-yellow-600",
  "Under Review": "bg-blue-50 text-blue-600",
};

// Header illustration — chat bubbles, star rating, city skyline, recycle bin (inline, no external asset needed)
function FeedbackIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 680 200" className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id="fbClip"><rect x="0" y="0" width="680" height="200" /></clipPath>
      </defs>
      <g clipPath="url(#fbClip)">
        <rect x="0" y="0" width="680" height="200" fill="#ffffff" />
        <circle cx="150" cy="90" r="60" fill="#e3f2f6" />
        <circle cx="380" cy="70" r="70" fill="#dceef2" />
        <circle cx="560" cy="85" r="80" fill="#e3f2f6" />

        <rect x="470" y="70" width="26" height="110" fill="#bcd9e0" />
        <rect x="500" y="40" width="30" height="140" fill="#a9cdd6" />
        <rect x="535" y="90" width="24" height="90" fill="#bcd9e0" />
        <rect x="563" y="60" width="34" height="120" fill="#9fc4cf" />
        <rect x="600" y="100" width="22" height="80" fill="#bcd9e0" />
        <rect x="626" y="75" width="30" height="105" fill="#a9cdd6" />

        <g fill="#7fb8c4" opacity="0.7">
          <rect x="504" y="50" width="4" height="6" /><rect x="512" y="50" width="4" height="6" /><rect x="520" y="50" width="4" height="6" />
          <rect x="504" y="65" width="4" height="6" /><rect x="512" y="65" width="4" height="6" /><rect x="520" y="65" width="4" height="6" />
          <rect x="568" y="70" width="4" height="6" /><rect x="578" y="70" width="4" height="6" /><rect x="588" y="70" width="4" height="6" />
          <rect x="568" y="90" width="4" height="6" /><rect x="578" y="90" width="4" height="6" /><rect x="588" y="90" width="4" height="6" />
        </g>

        <g>
          <circle cx="60" cy="175" r="30" fill="#5ba05a" />
          <circle cx="95" cy="185" r="26" fill="#6cb26a" />
          <circle cx="30" cy="185" r="24" fill="#4d8f4c" />
          <circle cx="150" cy="180" r="28" fill="#6cb26a" />
          <circle cx="185" cy="188" r="22" fill="#5ba05a" />
          <circle cx="270" cy="182" r="30" fill="#7ec27c" />
          <circle cx="240" cy="190" r="20" fill="#4d8f4c" />
          <circle cx="330" cy="185" r="26" fill="#5ba05a" />
          <circle cx="410" cy="182" r="28" fill="#6cb26a" />
          <circle cx="450" cy="190" r="22" fill="#4d8f4c" />
          <circle cx="510" cy="185" r="26" fill="#7ec27c" />
          <circle cx="570" cy="188" r="24" fill="#5ba05a" />
          <circle cx="630" cy="182" r="30" fill="#6cb26a" />
          <circle cx="665" cy="190" r="22" fill="#4d8f4c" />
          <rect x="0" y="185" width="680" height="15" fill="#4d8f4c" />
        </g>

        <g stroke="#3a3a3a" strokeWidth="2" fill="none">
          <path d="M45 190 L45 165 M45 175 L35 168 M45 172 L54 166" />
          <path d="M240 192 L240 170 M240 178 L232 173 M240 175 L248 170" />
          <path d="M545 190 L545 168 M545 176 L537 170 M545 173 L553 168" />
        </g>
        <g fill="#5ba05a">
          <ellipse cx="200" cy="175" rx="6" ry="10" />
          <ellipse cx="210" cy="172" rx="6" ry="10" />
        </g>

        <g>
          <path d="M50 65 h150 a14 14 0 0 1 14 14 v70 a14 14 0 0 1 -14 14 h-95 l-25 22 v-22 h-30 a14 14 0 0 1 -14 -14 v-70 a14 14 0 0 1 14 -14 z" fill="#2e7d32" />
          <circle cx="105" cy="115" r="8" fill="#ffffff" />
          <circle cx="135" cy="115" r="8" fill="#ffffff" />
          <circle cx="165" cy="115" r="8" fill="#ffffff" />
        </g>

        <g>
          <path d="M255 30 h95 a12 12 0 0 1 12 12 v34 a12 12 0 0 1 -12 12 h-58 l-16 16 v-16 h-21 a12 12 0 0 1 -12 -12 v-34 a12 12 0 0 1 12 -12 z" fill="#1e88e5" />
          <circle cx="288" cy="59" r="6" fill="#ffffff" />
          <circle cx="305" cy="59" r="6" fill="#ffffff" />
          <circle cx="322" cy="59" r="6" fill="#ffffff" />
          <circle cx="339" cy="59" r="6" fill="#ffffff" />
        </g>

        <g>
          <path d="M235 88 h230 a16 16 0 0 1 16 16 v58 a16 16 0 0 1 -16 16 h-140 l-22 24 v-24 h-68 a16 16 0 0 1 -16 -16 v-58 a16 16 0 0 1 16 -16 z" fill="#ffffff" stroke="#e0e0e0" />
          <g fill="#f5a623">
            <polygon points="280,120 284,131 296,131 286,138 290,150 280,142 270,150 274,138 264,131 276,131" />
            <polygon points="330,120 334,131 346,131 336,138 340,150 330,142 320,150 324,138 314,131 326,131" />
            <polygon points="380,120 384,131 396,131 386,138 390,150 380,142 370,150 374,138 364,131 376,131" />
            <polygon points="430,120 434,131 446,131 436,138 440,150 430,142 420,150 424,138 414,131 426,131" />
            <polygon points="480,120 484,131 496,131 486,138 490,150 480,142 470,150 474,138 464,131 476,131" />
          </g>
        </g>

        <g>
          <rect x="600" y="120" width="60" height="65" rx="6" fill="#2e7d32" />
          <rect x="592" y="112" width="76" height="14" rx="6" fill="#1b5e20" />
          <rect x="620" y="100" width="20" height="14" rx="3" fill="#1b5e20" />
          <g fill="#ffffff">
            <path d="M630 140 l8 -14 l8 14 l-4 0 l-4 -7 l-4 7 z" />
            <path d="M615 158 l14 -8 l0 16 l-3 -2 l-4 7 -7 -4 l4 -7 z" />
            <path d="M645 158 l-14 -8 l0 16 l3 -2 l4 7 7 -4 l-4 -7 z" />
          </g>
          <path d="M630 100 q-4 -14 8 -20 q-2 10 6 14" fill="none" stroke="#4d8f4c" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="642" cy="80" rx="7" ry="10" fill="#5ba05a" />
          <ellipse cx="630" cy="76" rx="6" ry="9" fill="#6cb26a" />
        </g>
      </g>
    </svg>
  );
}

export default function Feedback() {
  const { user } = useApp();
  const [type, setType] = useState("Suggestion");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState(null); // { name, url }
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [openFaq, setOpenFaq] = useState(null);
  const [showAllRecent, setShowAllRecent] = useState(false);
  const [recent, setRecent] = useState([]);
  const [sending, setSending] = useState(false);

  const loadRecent = () =>
    api.get("/feedback").then((d) => setRecent(d.feedback.map((f) => ({ ...f, title: f.subject, time: formatDateTime(f.createdAt) })))).catch(() => {});
  useEffect(() => {
    loadRecent();
  }, []);

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setPhoto({ name: file.name, url: await compressImage(file, { maxSize: 1000, quality: 0.7 }) });
    } catch (err) {
      setError(err.message);
    }
  };

  const removePhoto = () => setPhoto(null);

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    if (!text.trim()) {
      setError("Please write your feedback before submitting.");
      return;
    }
    setError("");
    setSending(true);
    try {
      await api.post("/feedback", { type, category, subject: subject.trim(), message: text.trim(), attachment: photo?.url || null });
      await loadRecent();
      setSubject("");
      setText("");
      setCategory(CATEGORIES[0]);
      setPhoto(null);
      setSubmitted(true);
      setTimeout(() => setSubmitted(false), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const visibleRecent = showAllRecent ? recent : recent.slice(0, 3);

  return (
    <DashboardLayout>
      {/* Header */}
      <div className="flex items-center justify-between mb-6 bg-white rounded-2xl p-6 border border-gray-100 overflow-hidden gap-6">
        <div className="shrink-0 max-w-md">
          <h1 className="text-2xl font-bold text-brand-900">
            Feedback & <span className="text-brand-600">Suggestions</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            We value your feedback! Share your thoughts, suggestions or report issues to help us improve SmartWaste Hub.
          </p>
        </div>
        <FeedbackIllustration className="hidden lg:block w-96 h-auto shrink-0" />
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="card flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-green-100 text-green-600 flex items-center justify-center shrink-0">
            <MessageSquare size={18} />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-800">{recent.length}</p>
            <p className="text-[11px] text-gray-400">Total Feedback</p>
          </div>
        </div>
        <div className="card flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-blue-100 text-blue-500 flex items-center justify-center shrink-0">
            <SendIcon size={18} />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-800">{recent.filter((r) => r.type === "Suggestion").length}</p>
            <p className="text-[11px] text-gray-400">Suggestions</p>
          </div>
        </div>
        <div className="card flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-orange-100 text-orange-500 flex items-center justify-center shrink-0">
            <AlertCircle size={18} />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-800">{recent.filter((r) => r.status !== "Resolved").length}</p>
            <p className="text-[11px] text-gray-400">Issues Reported</p>
          </div>
        </div>
        <div className="card flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-purple-100 text-purple-500 flex items-center justify-center shrink-0">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-800">{recent.filter((r) => r.status === "Resolved").length}</p>
            <p className="text-[11px] text-gray-400">Resolved</p>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-[1.4fr_1fr] gap-4">
        {/* Form */}
        <form onSubmit={submit} className="card space-y-4">
          <div>
            <p className="text-base font-semibold text-gray-800">Share Your Feedback</p>
            <p className="text-xs text-gray-400 mt-0.5">Your feedback helps us create a cleaner and smarter environment.</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500">Feedback Type</label>
              <div className="relative mt-1">
                <Lightbulb size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300 pointer-events-none" />
                <select className="input-field pl-9" value={type} onChange={(e) => setType(e.target.value)}>
                  <option>Suggestion</option>
                  <option>Issue</option>
                  <option>Compliment</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs text-gray-500">Category</label>
              <div className="relative mt-1">
                <LayoutGrid size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300 pointer-events-none" />
                <select className="input-field pl-9" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-500">Subject</label>
            <input
              className="input-field mt-1"
              placeholder="Enter a short subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs text-gray-500">Your Feedback / Suggestion</label>
            <textarea
              rows={5}
              maxLength={900}
              className="input-field mt-1 resize-none"
              placeholder="Write your feedback or suggestion in detail..."
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError("");
              }}
            />
            <p className="text-[10px] text-gray-300 text-right -mt-1">{text.length}/900</p>
          </div>

          <div>
            <label className="text-xs text-gray-500">Add Photos (Optional)</label>
            {!photo ? (
              <label className="mt-1 flex items-center gap-3 border border-dashed border-gray-200 rounded-xl px-4 py-4 cursor-pointer hover:border-brand-300 transition-colors">
                <div className="w-9 h-9 rounded-lg bg-gray-100 text-gray-400 flex items-center justify-center shrink-0">
                  <Camera size={16} />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Click to upload or drag & drop</p>
                  <p className="text-[10px] text-gray-300">JPG, PNG (Max. 5MB)</p>
                </div>
                <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={handlePhoto} />
              </label>
            ) : (
              <div className="mt-1 flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3">
                <img src={photo.url} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-600 truncate">{photo.name}</p>
                  <p className="text-[10px] text-brand-600">Attached</p>
                </div>
                <button
                  type="button"
                  onClick={removePhoto}
                  className="w-7 h-7 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center hover:bg-gray-200 shrink-0"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs text-red-500 flex items-center gap-1">
              <AlertCircle size={14} /> {error}
            </p>
          )}

          <div className="flex items-center justify-end">
            <button type="submit" disabled={sending} className="btn-primary flex items-center gap-2 disabled:opacity-60">
              <Send size={14} /> {sending ? "Submitting..." : "Submit Feedback"}
            </button>
          </div>

          {submitted && (
            <p className="text-xs text-brand-600 flex items-center gap-1">
              <CheckCircle2 size={14} /> Your feedback has been submitted successfully!
            </p>
          )}

          <div className="flex items-start gap-2 bg-brand-50/60 border border-brand-100 rounded-lg px-3 py-2.5">
            <CheckCircle2 size={14} className="text-brand-600 mt-0.5 shrink-0" />
            <p className="text-[11px] text-brand-700">Your feedback is important and will be reviewed by our team.</p>
          </div>
        </form>

        {/* Right column */}
        <div className="space-y-4">
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-gray-800">Recent Feedback</p>
              {recent.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllRecent((v) => !v)}
                  className="text-xs text-brand-600 font-medium"
                >
                  {showAllRecent ? "Show Less" : "View All"}
                </button>
              )}
            </div>
            <div className="space-y-3">
              {visibleRecent.length === 0 ? <p className="text-xs text-gray-400 text-center py-4">No feedback yet.</p> : visibleRecent.map((r, i) => {
                const meta = typeIcon[r.type] || typeIcon.Suggestion;
                const Icon = meta.icon;
                return (
                  <div key={r.id ?? i} className="flex items-center gap-3 pb-3 border-b border-gray-50 last:border-0 last:pb-0">
                    <div className={`w-9 h-9 rounded-full ${meta.bg} ${meta.fg} flex items-center justify-center shrink-0`}>
                      <Icon size={15} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-800 truncate">{r.title}</p>
                      <p className="text-[11px] text-gray-400">{r.type}</p>
                      {r.adminReply && <p className="text-[11px] text-brand-700 mt-0.5 line-clamp-2">Reply: {r.adminReply}</p>}
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${statusBadge[r.status] || "bg-gray-50 text-gray-500"}`}>
                        {r.status}
                      </span>
                      <p className="text-[10px] text-gray-300 mt-1">{r.time}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card bg-brand-50/40 border-brand-100">
            <p className="text-sm font-semibold text-brand-800 mb-3">Frequently Asked Questions</p>
            <div className="space-y-2">
              {FAQS.map((f, i) => (
                <div key={i} className="bg-white border border-gray-100 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between px-3 py-2.5 text-left"
                  >
                    <span className="text-xs text-gray-600 font-medium">{f.q}</span>
                    <ChevronDown
                      size={14}
                      className={`text-gray-400 shrink-0 ml-2 transition-transform ${openFaq === i ? "rotate-180" : ""}`}
                    />
                  </button>
                  {openFaq === i && (
                    <p className="px-3 pb-3 text-[11px] text-gray-400 leading-relaxed">{f.a}</p>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end mt-3 text-brand-300">
              <ClipboardCheck size={40} />
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}