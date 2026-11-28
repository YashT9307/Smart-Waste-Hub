import React, { useEffect, useRef, useState } from "react";
import {
  PlayCircle,
  Play,
  Lightbulb,
  X,
  ExternalLink,
  ChevronRight,
  GraduationCap,
  Newspaper,
  Calendar,
  Clock,
  Recycle,
  TreePine,
  Smartphone,
  Trees,
  Waves,
  Sprout,
  MapPin,
  RefreshCw,
  Megaphone,
  Users,
} from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { tutorials } from "../data/mockData";
import { api } from "../lib/api";
import { timeAgo } from "../lib/format";
// Save the banner illustration at src/assets/eco-hub-banner.png
import ecoBanner from "../assets/eco-hub-banner.png";

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

// `image` is optional. Drop a URL / imported file in there and it replaces
// the placeholder tile.
const articles = [
  { title: "10 Everyday Habits for a Cleaner Environment", date: "May 25, 2025", read: "5 min read", icon: Trees, image: null },
  { title: "How Plastic Pollution Affects Our Oceans", date: "May 22, 2025", read: "6 min read", icon: Waves, image: null },
  { title: "Benefits of Composting for Your Garden", date: "May 20, 2025", read: "4 min read", icon: Sprout, image: null },
  { title: "Understanding the 3R's: Reduce, Reuse, Recycle", date: "May 18, 2025", read: "4 min read", icon: Recycle, image: null },
];

// Upcoming community activities are generated from TODAY's date, so the list is always current
// (next occurrences of the city's regular drives). Swap for a real events endpoint when one exists.
const ACTIVITY_TEMPLATES = [
  { title: "Weekend Clean-up Drive", loc: "Futala Lake, Nagpur", daysAhead: 3, hour: 7, icon: Recycle, tone: "green" },
  { title: "Tree Plantation Drive", loc: "Green Park, Block A", daysAhead: 7, hour: 8, icon: TreePine, tone: "green" },
  { title: "E-Waste Collection Camp", loc: "Community Center", daysAhead: 11, hour: 9, icon: Smartphone, tone: "blue" },
  { title: "Plastic-Free Market Awareness", loc: "Sitabuldi Market", daysAhead: 15, hour: 10, icon: Megaphone, tone: "green" },
  { title: "Home Composting Workshop", loc: "Ward Office Hall", daysAhead: 19, hour: 11, icon: Sprout, tone: "green" },
  { title: "Lake & River Cleaning Drive", loc: "Ambazari Lake, Nagpur", daysAhead: 24, hour: 7, icon: Waves, tone: "blue" },
  { title: "Swachhata Rally", loc: "Civil Lines, Nagpur", daysAhead: 30, hour: 8, icon: Users, tone: "green" },
  { title: "Paper & Book Recycling Collection", loc: "City Library Gate", daysAhead: 37, hour: 10, icon: Newspaper, tone: "blue" },
];

function buildActivities() {
  const now = new Date();
  return ACTIVITY_TEMPLATES.map((t) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + t.daysAhead, t.hour, 0, 0);
    const day = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    return { ...t, date: `${day}, ${time}` };
  });
}

const contributors = [
  { name: "Priya Sharma", loc: "Green Park, Block A", points: 1250, avatar: null },
  { name: "Rohit Verma", loc: "Green Park, Block B", points: 980, avatar: null },
  { name: "Sneha Iyer", loc: "Green Park, Block A", points: 850, avatar: null },
  { name: "Arjun Sharma (You)", loc: "Green Park, Block A", points: 650, avatar: null, you: true },
];

const levelStyles = {
  Beginner: "bg-green-50 text-green-700 border-green-200",
  Intermediate: "bg-blue-50 text-blue-700 border-blue-200",
  Advanced: "bg-purple-50 text-purple-700 border-purple-200",
};

const rankStyles = [
  "bg-amber-400 text-white",
  "bg-gray-200 text-gray-600",
  "bg-orange-400 text-white",
  "bg-brand-600 text-white",
];

const avatarTints = ["bg-rose-100 text-rose-700", "bg-sky-100 text-sky-700", "bg-amber-100 text-amber-700", "bg-green-100 text-green-700"];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

// Extracts the video ID from any common YouTube URL format
// (watch?v=, youtu.be/, embed/, with or without extra query params)
function getYouTubeId(url) {
  if (!url) return null;
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

// mqdefault = 16:9 with no black bars (best for the square-ish cards)
// hqdefault = larger, used in the modal
function getYouTubeThumbnail(url, quality = "mqdefault") {
  const id = getYouTubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/${quality}.jpg` : null;
}

// True for a local/self-hosted video file (anything that isn't a YouTube link).
// Used to decide whether to render a native <video> player or link out to YouTube.
function isLocalVideo(url) {
  return !!url && !getYouTubeId(url);
}

const initials = (name) =>
  name
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const card = "bg-white rounded-2xl border border-gray-100 shadow-sm p-5";

function CardHeader({ title, subtitle, onViewAll }) {
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-gray-900">{title}</h2>
        <button type="button" onClick={onViewAll} className="text-xs font-medium text-brand-600 hover:underline">
          View All
        </button>
      </div>
      {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function EcoHub() {
  const [tab, setTab] = useState("tutorials");
  const [activeVideo, setActiveVideo] = useState(null); // holds the selected tutorial object
  const [activities] = useState(buildActivities);
  const [showAllActivities, setShowAllActivities] = useState(false);
  const [feed, setFeed] = useState(null); // { live, news, initiatives }
  const [feedError, setFeedError] = useState("");
  const [feedLoading, setFeedLoading] = useState(true);

  const loadFeed = () => {
    setFeedLoading(true);
    api
      .get("/news")
      .then((d) => {
        setFeed(d);
        setFeedError("");
      })
      .catch((e) => setFeedError(e.message))
      .finally(() => setFeedLoading(false));
  };
  useEffect(() => {
    loadFeed();
  }, []);
  const scrollerRef = useRef(null);

  const scrollNext = () => {
    const el = scrollerRef.current;
    if (el) el.scrollBy({ left: el.clientWidth * 0.8, behavior: "smooth" });
  };

  const tabs = [
    ["tutorials", "Waste Management Tutorials", GraduationCap],
    ["news", "News & Community Initiatives", Newspaper],
  ];

  return (
    <DashboardLayout>
      {/* ---------- Header with banner ---------- */}
      <div className="relative overflow-hidden min-h-[150px] mb-4">
        <div className="relative z-10 pt-3">
          <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
            Eco <span className="text-brand-600">Hub</span>
          </h1>
          <p className="text-sm text-gray-700 mt-2">
            Learn, Explore and Stay Informed for a Greener Tomorrow.
          </p>
        </div>
        <img
          src={ecoBanner}
          alt=""
          aria-hidden="true"
          className="hidden sm:block pointer-events-none select-none absolute right-0 -bottom-8 w-[58%] max-w-[820px] h-auto"
        />
      </div>

      <div className="grid lg:grid-cols-[2fr_1fr] gap-4 items-start">
        {/* ================= LEFT COLUMN ================= */}
        <div className="space-y-4 min-w-0">
          {/* Tabs */}
          <div className="bg-white border border-gray-100 rounded-xl flex overflow-x-auto">
            {tabs.map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex items-center gap-2 px-6 py-4 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  tab === id
                    ? "border-brand-600 text-brand-600"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </div>

          {/* Tutorials */}
          {tab === "tutorials" && (
            <div className={card}>
              <CardHeader title="Waste Management Tutorials" subtitle="Learn how to manage waste the right way." />

              <div className="relative">
                <div
                  ref={scrollerRef}
                  className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {tutorials.map((t) => {
                    // Local videos can carry their own `poster` image; YouTube
                    // links fall back to the auto-generated YouTube thumbnail.
                    const poster = t.poster || getYouTubeThumbnail(t.videoUrl);
                    return (
                      <button
                        key={t.title}
                        type="button"
                        onClick={() => setActiveVideo(t)}
                        className="snap-start shrink-0 basis-[46%] lg:basis-[calc((100%-2.25rem)/4)] bg-white border border-gray-100 rounded-xl p-2 text-left hover:shadow-md transition-shadow"
                      >
                        <div
                          className="relative aspect-square rounded-lg bg-brand-50 bg-cover bg-center flex items-center justify-center overflow-hidden"
                          style={poster ? { backgroundImage: `url(${poster})` } : undefined}
                        >
                          <span className="absolute top-1.5 left-1.5 bg-brand-600 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded">
                            {t.duration}
                          </span>
                          <span className="w-9 h-9 rounded-full bg-white/95 shadow flex items-center justify-center">
                            <Play size={14} className="text-gray-900 ml-0.5" fill="currentColor" />
                          </span>
                        </div>

                        <div className="px-1 pt-2.5 pb-1">
                          <p className="text-[13px] font-semibold text-gray-900 leading-snug">{t.title}</p>
                          <p className="text-xs text-gray-500 mt-1 leading-snug">{t.desc}</p>
                          <span
                            className={`inline-block mt-2.5 text-[11px] font-medium px-2 py-0.5 rounded border ${
                              levelStyles[t.level] || levelStyles.Beginner
                            }`}
                          >
                            {t.level}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={scrollNext}
                  aria-label="Next tutorials"
                  className="absolute right-1 top-[38%] -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white border border-gray-100 shadow-md flex items-center justify-center text-gray-700 hover:bg-gray-50"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          )}

          {/* News & Community Initiatives (live headlines) */}
          {tab === "news" && (
            <div className={card}>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-gray-900">News &amp; Community Initiatives</h2>
                  <p className="text-xs text-gray-500 mt-1">
                    {feed?.live ? "Latest waste-management news and clean-up initiatives from across India." : "Live headlines are unavailable right now — showing helpful reads instead."}
                  </p>
                </div>
                <button type="button" onClick={loadFeed} className="text-xs font-medium text-brand-600 hover:underline inline-flex items-center gap-1">
                  <RefreshCw size={12} className={feedLoading ? "animate-spin" : ""} /> Refresh
                </button>
              </div>
              {feedLoading && !feed && <p className="text-sm text-gray-400 py-8 text-center">Loading the latest news...</p>}
              {feedError && !feed && <p className="text-sm text-red-500 py-8 text-center">{feedError}</p>}
              {feed && (
                <div className="grid md:grid-cols-2 gap-6">
                  {[["Waste Management News", Newspaper, feed.news], ["Community Initiatives", Users, feed.initiatives]].map(([label, Icon, items]) => (
                    <div key={label}>
                      <p className="flex items-center gap-2 text-sm font-semibold text-brand-700 mb-2"><Icon size={16} /> {label}</p>
                      <div className="divide-y divide-gray-100">
                        {items.map((n, i) => {
                          const Wrap = n.link ? "a" : "div";
                          return (
                            <Wrap key={i} {...(n.link ? { href: n.link, target: "_blank", rel: "noopener noreferrer" } : {})} className="block py-3 group">
                              <p className="text-[13px] font-medium text-gray-900 leading-snug group-hover:text-brand-600">{n.title}</p>
                              <p className="text-[11px] text-gray-400 mt-1 flex items-center gap-2">
                                <span>{n.source}</span>
                                {n.publishedAt && <span>· {timeAgo(n.publishedAt)}</span>}
                                {n.link && <ExternalLink size={11} />}
                              </p>
                            </Wrap>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Articles */}
          <div className={card}>
            <CardHeader title="Recent Articles & Guides" subtitle="Stay updated with latest tips and information." />
            <div className="grid sm:grid-cols-2 gap-x-6">
              {articles.map((a, i) => {
                const Icon = a.icon;
                return (
                  <div
                    key={a.title}
                    className={`flex gap-3 py-3 ${i < 2 ? "sm:border-b sm:border-gray-100" : ""}`}
                  >
                    {a.image ? (
                      <img src={a.image} alt="" className="w-[88px] h-[76px] rounded-lg object-cover shrink-0" />
                    ) : (
                      <div className="w-[88px] h-[76px] rounded-lg shrink-0 bg-gradient-to-br from-brand-50 to-green-100 flex items-center justify-center">
                        <Icon size={28} className="text-brand-600" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-gray-900 leading-snug">{a.title}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-gray-400">
                        <span className="flex items-center gap-1">
                          <Calendar size={12} /> {a.date}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock size={12} /> {a.read}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ================= RIGHT COLUMN ================= */}
        <div className="space-y-4 min-w-0">
          {/* Did you know */}
          <div className={card}>
            <h2 className="text-[15px] font-semibold text-gray-900 mb-3">Did You Know?</h2>
            <div className="bg-gray-50 border border-gray-100 rounded-xl p-4 flex items-center gap-4">
              <Lightbulb size={44} strokeWidth={1.5} className="text-brand-600 shrink-0" />
              <p className="text-[13px] leading-6 text-gray-700">
                Recycling 1 ton of paper saves 17 trees, 7,000 gallons of water and 4,100 kWh of electricity.
              </p>
            </div>
          </div>

          {/* Activities */}
          <div className={card}>
            <CardHeader title="Upcoming Community Activities" subtitle="Join and make a difference!" onViewAll={() => setShowAllActivities(true)} />
            <div>
              {activities.slice(0, 3).map((a, i) => {
                const Icon = a.icon;
                const [day, time] = a.date.split(", ");
                return (
                  <div
                    key={a.title}
                    className={`flex items-center gap-3 py-3 ${i < 2 ? "border-b border-gray-100" : ""}`}
                  >
                    <span
                      className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${
                        a.tone === "blue" ? "bg-blue-50 text-blue-600" : "bg-green-50 text-brand-600"
                      }`}
                    >
                      <Icon size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-gray-900">{a.title}</p>
                      <p className="text-xs text-gray-500">{a.loc}</p>
                    </div>
                    <div className="flex items-start gap-1.5 text-[11px] text-gray-500 shrink-0">
                      <Calendar size={12} className="mt-0.5" />
                      <div className="leading-snug">
                        <p>{day}</p>
                        <p>{time}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Leaderboard */}
          <div className={card}>
            <CardHeader title="Top Eco Contributors" subtitle="This Month Leaderboard" />
            <div className="space-y-1.5">
              {contributors.map((c, i) => (
                <div
                  key={c.name}
                  className={`flex items-center gap-3 p-2 rounded-xl ${
                    c.you ? "bg-brand-50 border border-green-200" : ""
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold ${rankStyles[i]}`}
                  >
                    {i + 1}
                  </span>
                  {c.avatar ? (
                    <img src={c.avatar} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
                  ) : (
                    <span
                      className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-xs font-semibold ${avatarTints[i]}`}
                    >
                      {initials(c.name)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className={`text-[13px] font-medium truncate ${c.you ? "text-brand-600" : "text-gray-900"}`}>
                      {c.name}
                    </p>
                    <p className="text-[11px] text-gray-400 truncate">{c.loc}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[15px] font-bold text-gray-900 leading-tight">{c.points.toLocaleString("en-US")}</p>
                    <p className="text-[10px] text-gray-400">Points</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* All upcoming activities */}
      {showAllActivities && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowAllActivities(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <p className="text-[15px] font-semibold text-gray-900">Upcoming Community Activities</p>
                <p className="text-xs text-gray-500">{activities.length} activities coming up</p>
              </div>
              <button onClick={() => setShowAllActivities(false)} className="text-gray-400 hover:text-gray-600" aria-label="Close"><X size={18} /></button>
            </div>
            <div className="overflow-y-auto px-5 divide-y divide-gray-100">
              {activities.map((a) => {
                const Icon = a.icon;
                return (
                  <div key={a.title} className="flex items-center gap-3 py-3.5">
                    <span className={`w-11 h-11 rounded-xl shrink-0 flex items-center justify-center ${a.tone === "blue" ? "bg-blue-50 text-blue-600" : "bg-green-50 text-brand-600"}`}><Icon size={20} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-gray-900">{a.title}</p>
                      <p className="text-xs text-gray-500 flex items-center gap-1"><MapPin size={11} /> {a.loc}</p>
                    </div>
                    <p className="text-[11px] text-gray-500 text-right leading-snug shrink-0 flex items-start gap-1"><Calendar size={12} className="mt-0.5" />{a.date}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Video Info Modal — local/self-hosted videos play inline with a native
          <video> player. YouTube links still open in a new tab (via a
          thumbnail link) rather than embedding an <iframe> here, since some
          app-preview sandboxes intercept iframes and route them through a
          broken internal video proxy. */}
      {activeVideo && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="bg-white rounded-xl overflow-hidden max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-3 border-b border-gray-100">
              <p className="text-sm font-semibold">{activeVideo.title}</p>
              <button onClick={() => setActiveVideo(null)} className="text-gray-400 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>

            {isLocalVideo(activeVideo.videoUrl) ? (
              <video
                src={activeVideo.videoUrl}
                poster={activeVideo.poster}
                controls
                autoPlay
                className="block w-full aspect-video bg-black"
              />
            ) : (
              <a
                href={activeVideo.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block aspect-video bg-cover bg-center relative group"
                style={
                  getYouTubeThumbnail(activeVideo.videoUrl, "hqdefault")
                    ? { backgroundImage: `url(${getYouTubeThumbnail(activeVideo.videoUrl, "hqdefault")})` }
                    : { backgroundColor: "#111" }
                }
              >
                <div className="absolute inset-0 bg-black/30 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                  <div className="bg-white/90 rounded-full p-4">
                    <PlayCircle size={36} className="text-brand-600" />
                  </div>
                </div>
              </a>
            )}

            <div className="p-4">
              <p className="text-xs text-gray-500">{activeVideo.desc}</p>
              <div className="flex items-center gap-3 mt-2">
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                    levelStyles[activeVideo.level] || levelStyles.Beginner
                  }`}
                >
                  {activeVideo.level}
                </span>
                <span className="text-[10px] text-gray-400">{activeVideo.duration}</span>
              </div>

              {!isLocalVideo(activeVideo.videoUrl) && (
                <a
                  href={activeVideo.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-xs font-medium py-2.5 rounded-lg transition-colors"
                >
                  Watch on YouTube <ExternalLink size={14} />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}