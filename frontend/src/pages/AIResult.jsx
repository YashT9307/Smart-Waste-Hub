import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Download,
  Maximize2,
  Check,
  X,
  Lightbulb,
  Camera,
  Brain,
  Recycle,
  Trash2,
  Bot,
  Package,
  FlaskConical,
  BadgeCheck,
  Leaf,
  GlassWater,
  Apple,
  CupSoda,
  FileText,
  Wine,
  Smartphone,
  BatteryCharging,
  Boxes,
} from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { api } from "../lib/api";
// Save these two illustrations in src/assets/
import globeArt from "../assets/ai-result-globe.png";
import robotArt from "../assets/ai-result-robot.png";

/* ------------------------------------------------------------------ */
/* Waste catalogue — EVERYTHING shown on the page comes from the       */
/* selected entry: title, icon, summary sentence, facts, bin, tip.     */
/* ------------------------------------------------------------------ */
const DETECTIONS = [
  {
    key: "plastic-bottle",
    type: "Plastic Bottle (PET)",
    icon: GlassWater,
    category: "Plastic",
    recyclable: "Yes",
    material: "PET (Polyethylene Terephthalate)",
    impact: "Low",
    bin: "Blue Bin",
    action: "Rinse and Recycle",
    confidence: 98,
    summary: "This is a Plastic Bottle made of PET material. It is recyclable and should be disposed in the",
    tip: "Recycling one plastic bottle saves enough energy to power a 60W bulb for up to 6 hours.",
  },
  {
    key: "banana-peel",
    type: "Banana Peel",
    icon: Apple,
    category: "Organic",
    recyclable: "Compostable",
    material: "Biodegradable food waste",
    impact: "Low",
    bin: "Green Bin",
    action: "Compost at home",
    confidence: 95,
    summary: "This is a Banana Peel, which is organic food waste. It is compostable and should be disposed in the",
    tip: "Composting kitchen scraps keeps them out of landfills and turns them into rich soil for plants.",
  },
  {
    key: "aluminium-can",
    type: "Aluminium Can",
    icon: CupSoda,
    category: "Metal",
    recyclable: "Yes",
    material: "Aluminium",
    impact: "Medium",
    bin: "Blue Bin",
    action: "Crush and Recycle",
    confidence: 96,
    summary: "This is an Aluminium Can made of metal. It is recyclable and should be disposed in the",
    tip: "Recycling aluminium uses about 95% less energy than making new aluminium from raw ore.",
  },
  {
    key: "newspaper",
    type: "Newspaper",
    icon: FileText,
    category: "Paper",
    recyclable: "Yes",
    material: "Cellulose fibre (paper)",
    impact: "Low",
    bin: "Blue Bin",
    action: "Keep dry and Recycle",
    confidence: 97,
    summary: "This is Newspaper made of paper fibre. It is recyclable when kept dry and should be disposed in the",
    tip: "Recycling 1 ton of paper can save 17 trees, 7,000 gallons of water and 4,100 kWh of electricity.",
  },
  {
    key: "cardboard-box",
    type: "Cardboard Box",
    icon: Boxes,
    category: "Paper",
    recyclable: "Yes",
    material: "Corrugated cardboard",
    impact: "Low",
    bin: "Blue Bin",
    action: "Flatten and Recycle",
    confidence: 96,
    summary: "This is a Cardboard Box made of corrugated paper. It is recyclable and should be disposed in the",
    tip: "Flattening cardboard boxes saves space in your bin and in the collection truck.",
  },
  {
    key: "glass-bottle",
    type: "Glass Bottle",
    icon: Wine,
    category: "Glass",
    recyclable: "Yes",
    material: "Soda-lime glass",
    impact: "Low",
    bin: "Blue Bin",
    action: "Rinse and Recycle",
    confidence: 97,
    summary: "This is a Glass Bottle made of glass. It is recyclable and should be disposed in the",
    tip: "Glass can be recycled again and again without losing its quality.",
  },
  {
    key: "used-battery",
    type: "Used Battery",
    icon: BatteryCharging,
    category: "Hazardous",
    recyclable: "Special disposal",
    material: "Metals and chemical cells",
    impact: "High",
    bin: "Red Bin",
    action: "Drop at a hazardous waste point",
    confidence: 94,
    summary: "This is a Used Battery containing metals and chemicals. It is hazardous and should be disposed in the",
    tip: "Batteries contain metals that can leak into soil and water, so never throw them in regular bins.",
  },
  {
    key: "old-phone",
    type: "Old Smartphone",
    icon: Smartphone,
    category: "E-Waste",
    recyclable: "Yes (e-waste centre)",
    material: "Metals, glass and circuit boards",
    impact: "High",
    bin: "E-Waste Bin",
    action: "Hand over at an e-waste camp",
    confidence: 95,
    summary: "This is an Old Smartphone, which counts as electronic waste. It can be recycled and should be handed over at the",
    tip: "Phones contain small amounts of gold, silver and copper that can be recovered when they are recycled.",
  },
];

// Icons per catalogue entry. The server now identifies ANY waste item, so it answers with a
// category key ("cat-plastic", "cat-paper", ...); the older item keys are kept as well.
const ICONS = {
  ...Object.fromEntries(DETECTIONS.map((d) => [d.key, d.icon])),
  "cat-plastic": GlassWater,
  "cat-paper": FileText,
  "cat-metal": CupSoda,
  "cat-glass": Wine,
  "cat-organic": Apple,
  "cat-ewaste": Smartphone,
  "cat-hazardous": BatteryCharging,
  "cat-textile": Boxes,
  "cat-mixed": Boxes,
};

/* ------------------------------------------------------------------ */
/* Colour helpers (value colours change with the result)               */
/* ------------------------------------------------------------------ */
function binTone(bin = "") {
  const b = bin.toLowerCase();
  if (b.includes("blue")) return "text-blue-700";
  if (b.includes("green")) return "text-brand-600";
  if (b.includes("red")) return "text-red-600";
  if (b.includes("yellow")) return "text-amber-600";
  if (b.includes("e-waste")) return "text-purple-600";
  return "text-gray-700";
}

function impactTone(impact = "") {
  const i = impact.toLowerCase();
  if (i === "low") return "text-brand-600";
  if (i === "medium") return "text-amber-600";
  return "text-red-600";
}

function recyclableTone(value = "") {
  const v = value.toLowerCase();
  if (v.startsWith("yes") || v.startsWith("compost")) return "text-brand-600";
  if (v.startsWith("no")) return "text-red-600";
  return "text-amber-600";
}

const STEPS = [
  { icon: Camera, title: "Image Scanned", desc: "Your image was successfully analyzed." },
  { icon: Brain, title: "AI Analysis", desc: "Our AI model identified the waste type." },
  { icon: Recycle, title: "Result Generated", desc: "You received the result with details." },
  { icon: Trash2, title: "Take Action", desc: "Dispose correctly and keep our city clean!" },
];

const card = "bg-white rounded-2xl border border-gray-100 shadow-sm";

function Fact({ icon: Icon, label, value, tone = "text-gray-500", iconTone = "text-gray-800" }) {
  return (
    <div className="flex items-start gap-3">
      <Icon size={26} strokeWidth={1.6} className={`${iconTone} shrink-0 mt-0.5`} />
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-gray-900">{label}</p>
        <p className={`text-[13px] mt-1 leading-snug ${tone}`}>{value}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function AIResult() {
  const navigate = useNavigate();
  const [image, setImage] = useState(null);
  const [data, setData] = useState(null); // { result, pointsAwarded }
  const [error, setError] = useState("");
  const [viewer, setViewer] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // React StrictMode runs effects twice in dev — scan only once
    started.current = true;
    const stored = sessionStorage.getItem("swh_scan_image");
    setImage(stored);
    if (!stored) {
      setError("No image to scan. Please upload a photo first.");
      return;
    }
    // The scan is saved once; clear the stored image so a page refresh can't scan (and earn) again.
    sessionStorage.removeItem("swh_scan_image");
    api
      .post("/ai/scan", { image: stored })
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error || !data) {
    return (
      <DashboardLayout>
        <div className="card text-center py-16">
          {error ? (
            <>
              <span className="w-14 h-14 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3"><X size={26} /></span>
              <p className="text-base font-semibold text-gray-900 mb-1">This photo couldn't be scanned</p>
              <p className="text-sm text-gray-600 mb-5 max-w-md mx-auto leading-relaxed">{error}</p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link to="/ask-ai" className="btn-primary inline-flex"><RefreshCw size={15} /> Try another photo</Link>
              </div>
            </>
          ) : (
            <>
              <div className="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-gray-500">Analysing your image...</p>
            </>
          )}
        </div>
      </DashboardLayout>
    );
  }

  const result = { ...data.result, icon: ICONS[data.result.key] || Boxes };

  const downloadResult = () => {
    const lines = [
      "Smart Waste Hub - AI Detection Result",
      `Item: ${result.type}`,
      `Category: ${result.category}`,
      `Recyclable: ${result.recyclable}`,
      `Material: ${result.material}`,
      `Environmental impact: ${result.impact}`,
      `Suggested bin: ${result.bin}`,
      `Recommended action: ${result.action}`,
      `Waste covers ${result.coverage}% of the photo`,
      `Green Coins earned: +${data.pointsAwarded}`,
      `Scanned on: ${new Date().toLocaleString("en-IN")}`,
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `scan-result-${String(result.type).toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const HeaderIcon = result.icon;

  return (
    <DashboardLayout>
      {/* ---------- Header ---------- */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
            AI Detection <span className="text-brand-600">Result</span>
          </h1>
          <p className="text-sm text-gray-700 mt-2">Here is what our AI found in your uploaded image.</p>
        </div>
        <Link
          to="/ask-ai"
          className="flex items-center gap-2 bg-white border border-brand-600 text-brand-700 text-[13px] font-medium px-5 py-3 rounded-lg hover:bg-green-50 transition-colors shrink-0"
        >
          <ArrowLeft size={16} /> Back to Ask AI
        </Link>
      </div>

      <div className="grid lg:grid-cols-[0.72fr_1fr] gap-4 items-stretch">
        {/* ---------- Uploaded image ---------- */}
        <div className={`${card} p-5 flex flex-col`}>
          <h2 className="text-[15px] font-semibold text-gray-900 mb-3">Uploaded Image</h2>
          <div className="relative rounded-xl overflow-hidden h-72 sm:h-[370px]">
            {image ? (
              <img src={image} alt="Uploaded waste" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-green-50 flex items-center justify-center text-brand-400 text-sm">
                No image uploaded
              </div>
            )}
            {image && (
              <button
                type="button"
                onClick={() => setViewer(true)}
                className="absolute top-3 right-3 flex items-center gap-1.5 bg-white/95 text-gray-800 text-xs font-medium px-3 py-1.5 rounded-full shadow hover:bg-white"
              >
                <Maximize2 size={13} /> View Larger
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 mt-auto pt-4">
            <button
              type="button"
              onClick={() => navigate("/ask-ai")}
              className="flex items-center justify-center gap-2 bg-white border border-brand-600 text-brand-700 text-[13px] font-medium py-3 rounded-lg hover:bg-green-50 transition-colors"
            >
              <RefreshCw size={16} /> Scan Another
            </button>
            <button
              type="button"
              onClick={downloadResult}
              className="flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white text-[13px] font-medium py-3 rounded-lg transition-colors"
            >
              <Download size={16} /> Download Result
            </button>
          </div>
        </div>

        {/* ---------- Detection details ---------- */}
        <div className={`${card} overflow-hidden flex flex-col`}>
          {/* Title band */}
          <div className="bg-green-50 px-6 py-5 flex flex-wrap items-center gap-4">
            <span className="relative w-16 h-16 rounded-full bg-brand-600 text-white flex items-center justify-center shrink-0">
              <HeaderIcon size={30} strokeWidth={1.6} />
              <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-brand-500 border-2 border-white flex items-center justify-center">
                <Check size={13} strokeWidth={3} />
              </span>
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-gray-800">Detected Waste Type</p>
              <p className="text-2xl font-bold text-gray-900 leading-tight">{result.type}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              <div className="bg-green-100 rounded-lg px-4 py-2 text-center">
                <p className="text-2xl font-bold text-brand-700 leading-none">{result.confidence}%</p>
                <p className="text-[11px] text-gray-700 mt-1">Confidence</p>
              </div>
              {result.coverage != null && (
                <div className="bg-green-100 rounded-lg px-4 py-2 text-center">
                  <p className="text-2xl font-bold text-brand-700 leading-none">{result.coverage}%</p>
                  <p className="text-[11px] text-gray-700 mt-1">Waste in photo</p>
                </div>
              )}
            </div>
          </div>

          <div className="px-6 pt-4">
            <p className="text-[14px] leading-7 text-gray-800">
              {result.summary} <strong className={binTone(result.bin)}>{result.bin}</strong>.
            </p>

            <div className="border-t border-gray-200 mt-4 pt-5 grid md:grid-cols-2 gap-y-5">
              <div className="space-y-5 md:pr-6">
                <Fact icon={Package} label="Category" value={result.category} />
                <Fact
                  icon={BadgeCheck}
                  iconTone="text-brand-600"
                  label="Recyclable"
                  value={result.recyclable}
                  tone={recyclableTone(result.recyclable)}
                />
                <Fact icon={Trash2} iconTone="text-blue-700" label="Suggested Bin" value={result.bin} tone={`${binTone(result.bin)} font-medium`} />
              </div>
              <div className="space-y-5 md:border-l md:border-gray-200 md:pl-6">
                <Fact icon={FlaskConical} label="Material" value={result.material} />
                <Fact
                  icon={Leaf}
                  iconTone="text-brand-600"
                  label="Impact on Environment"
                  value={result.impact}
                  tone={impactTone(result.impact)}
                />
                <Fact
                  icon={Recycle}
                  iconTone="text-brand-600"
                  label="Recommended Action"
                  value={result.action}
                  tone="text-brand-600 font-medium"
                />
              </div>
            </div>
          </div>

          {/* Did you know */}
          <div className="relative overflow-hidden rounded-xl border border-green-100 bg-gradient-to-r from-green-50 to-green-100 mx-5 mb-5 mt-auto p-4 min-h-[100px]">
            <img
              src={globeArt}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-0 h-full w-auto [mask-image:linear-gradient(to_right,transparent,black_35%)]"
            />
            <div className="relative z-10 max-w-[75%]">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-brand-700">
                <Lightbulb size={16} /> Did you know?
              </p>
              <p className="text-[13px] text-gray-800 leading-6 mt-2">{result.tip}</p>
              <p className="text-xs text-brand-700 mt-2">
                You earned <strong>+{data.pointsAwarded} Green Coins</strong> for this scan.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ---------- What happens next + help ---------- */}
      <div className={`${card} p-5 mt-4 grid lg:grid-cols-[1fr_320px] gap-5`}>
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold text-gray-900 mb-4">What Happens Next?</h2>
          <div className="flex items-start justify-between gap-1">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              return (
                <React.Fragment key={s.title}>
                  <div className="flex flex-col items-center text-center flex-1 min-w-0">
                    <div className="relative">
                      <span className="w-[72px] h-[72px] rounded-full bg-green-50 border border-green-100 text-brand-600 flex items-center justify-center">
                        <Icon size={32} strokeWidth={1.7} />
                      </span>
                      <span className="absolute -top-1 -left-1 w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-semibold flex items-center justify-center">
                        {i + 1}
                      </span>
                    </div>
                    <p className="text-[13px] font-semibold text-gray-900 mt-3">{s.title}</p>
                    <p className="text-xs text-gray-500 mt-1.5 leading-relaxed max-w-[150px]">{s.desc}</p>
                  </div>
                  {i < STEPS.length - 1 && (
                    <ArrowRight size={22} strokeWidth={1.5} className="text-gray-500 shrink-0 mt-6 hidden sm:block" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-blue-50 to-sky-100 p-5 min-h-[190px]">
          <img
            src={robotArt}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bottom-0 h-[92%] w-auto"
          />
          <div className="relative z-10 max-w-[62%]">
            <h3 className="text-[15px] font-semibold text-gray-900">Need Help?</h3>
            <p className="text-xs text-gray-700 leading-6 mt-2">
              Not sure about the result? Ask our AI Assistant for more information.
            </p>
            <Link
              to="/ask-ai"
              className="inline-flex items-center gap-2 bg-white border border-blue-600 text-blue-700 text-[13px] font-medium px-4 py-2.5 rounded-lg mt-4 hover:bg-blue-50 transition-colors"
            >
              <Bot size={16} /> Ask AI Again
            </Link>
          </div>
        </div>
      </div>

      {/* ---------- Image lightbox ---------- */}
      {viewer && image && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setViewer(false)}
        >
          <button
            type="button"
            onClick={() => setViewer(false)}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/90 text-gray-800 flex items-center justify-center"
            aria-label="Close"
          >
            <X size={18} />
          </button>
          <img
            src={image}
            alt="Uploaded waste"
            className="max-w-full max-h-full rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </DashboardLayout>
  );
}