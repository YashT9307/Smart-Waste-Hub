import React, { useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  CheckCircle2,
  Circle,
  Phone,
  Copy,
  MapPin,
  ClipboardList,
  Flag,
  Calendar,
  Building2,
  Star,
  Bell,
  ArrowLeft,
  Trash2,
  Truck,
  Headphones,
  Image as ImageIcon,
  Maximize2,
} from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { TILE_URL, TILE_ATTRIBUTION, TILE_SUBDOMAINS } from "../lib/mapTiles";
import DashboardLayout from "../components/DashboardLayout";
import { useApp } from "../context/AppContext";
import truckBanner from "../assets/truck-banner.png";
import { formatDateTime, haversineKm } from "../lib/format";

// ---- Leaflet marker icon setup ------------------------------------------
// Custom colored pins built from plain SVG so we don't depend on Leaflet's
// default marker image paths (which break under Vite/CRA bundling).
function buildPinIcon(color, size = 30) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="2">
      <path d="M12 21s-7-7.2-7-12a7 7 0 0 1 14 0c0 4.8-7 12-7 12z"/>
      <circle cx="12" cy="9" r="2.5" fill="${color}" fill-opacity="0.9" stroke="none"/>
    </svg>`;
  return L.divIcon({
    html: svg,
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
}

const complaintIcon = buildPinIcon("#dc2626"); // red — the reported issue
const officeIcon = buildPinIcon("#0f766e"); // brand teal — assigned office

export default function Complaints() {
  const { complaints } = useApp();
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const preselect = routerLocation.state?.newId;
  const [activeId, setActiveId] = useState(preselect || null);
  const active = complaints.find((c) => c.id === activeId) || complaints[0];

  // Fallback center (Nagpur) used only if geolocation isn't available/allowed.
  const fallbackCenter = { lat: 21.1458, lng: 79.0882 };

  const [deviceCoords] = useState(null);

  const { complaintPos, officePos } = useMemo(() => {
    if (!active) return { complaintPos: null, officePos: null };
    const cLat = typeof active.lat === "number" ? active.lat : deviceCoords?.lat ?? fallbackCenter.lat;
    const cLng = typeof active.lng === "number" ? active.lng : deviceCoords?.lng ?? fallbackCenter.lng;
    // The office location isn't stored anywhere yet, so we don't invent one.
    const hasOffice = typeof active.officeLat === "number" && typeof active.officeLng === "number";
    return { complaintPos: [cLat, cLng], officePos: hasOffice ? [active.officeLat, active.officeLng] : null };
  }, [active, deviceCoords]);

  // The location the complaint was filed from (saved with the complaint).
  const displayLocation = active?.location || "Location not provided";

  const SUPPORT_PHONE = "+919307755328";

  const distanceKm = useMemo(() => {
    if (!complaintPos || !officePos) return null;
    return haversineKm(complaintPos[0], complaintPos[1], officePos[0], officePos[1]).toFixed(1);
  }, [complaintPos, officePos]);

  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useState(0);

  const handleCopyId = () => {
    if (!active) return;
    navigator.clipboard?.writeText(active.id).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const openFullMap = () => {
    if (!complaintPos) return;
    window.open(
      `https://www.openstreetmap.org/?mlat=${complaintPos[0]}&mlon=${complaintPos[1]}#map=15/${complaintPos[0]}/${complaintPos[1]}`,
      "_blank"
    );
  };

  if (!active) {
    return (
      <DashboardLayout>
        <div className="card text-center py-16 text-gray-400 text-sm">No complaints yet. Register one from "Register Complaint".</div>
      </DashboardLayout>
    );
  }

  const resolvedCount = active.steps.filter((s) => s.done).length;
  const currentStepIndex = Math.min(resolvedCount, active.steps.length - 1);
  

  const stepDescription = (step) => {
    if (step.done) {
      if (/submit/i.test(step.label)) return "We have received your complaint.";
      if (/accept/i.test(step.label)) return `Accepted by ${active.office}.`;
      if (/progress/i.test(step.label)) return "Our team is working on it.";
      return "Issue resolved. Thank you!";
    }
    if (active.status === "Rejected") return "Not applicable.";
    return "Waiting for the office to update.";
  };

  return (
    <DashboardLayout>
      {/* ---------------- Header (title + illustration + back button, all in one row) ---------------- */}
      <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
        <div className="shrink-0 max-w-xs">
          <h1 className="text-lg font-bold text-brand-900 mb-1">Complaint Tracking</h1>
          <p className="text-xs text-gray-400">Track the status of your complaint in real-time.</p>
          <p className="text-xs text-gray-400">Your complaint is being handled by the nearest municipality office.</p>
        </div>
        <div className="flex-1 min-w-[220px] max-w-md h-50 hidden sm:block">
          <img src={truckBanner} alt="Garbage collection truck" className="w-full h-full object-contain" />
        </div>
        <button onClick={() => navigate(-1)} className="btn-outline text-xs py-1.5 inline-flex items-center gap-1 shrink-0">
          <ArrowLeft size={14} /> Back to Dashboard
        </button>
      </div>

      {/* ---------------- Complaint switcher (kept — needed to switch complaints) ---------------- */}
      {complaints.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 mb-4">
          {complaints.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveId(c.id)}
              className={`shrink-0 px-3 py-2 rounded-xl border text-xs text-left ${
                c.id === active.id ? "border-brand-400 bg-brand-50" : "border-gray-100"
              }`}
            >
              <div className="flex items-center gap-2 font-medium">
                <span>{c.id}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] ${
                    c.status === "Resolved" ? "bg-brand-100 text-brand-700" : c.status === "Rejected" ? "bg-red-50 text-red-600" : "bg-yellow-50 text-yellow-600"
                  }`}
                >
                  {c.status}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-[1fr_320px] gap-4 items-start">
        <div>
          <div className="card mb-4">
            <div className="flex flex-wrap gap-4 justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0">
                  <Trash2 size={18} />
                </div>
                <div className="text-xs">
                  <p className="text-gray-400">Complaint ID</p>
                  <p className="font-medium flex items-center gap-1">
                    {active.id}
                    <button onClick={handleCopyId} className="text-gray-400 hover:text-brand-600">
                      <Copy size={12} />
                    </button>
                    {copied && <span className="text-[10px] text-brand-600">Copied</span>}
                  </p>
                </div>
              </div>
              <div className="text-xs">
                <p className="text-gray-400">Complaint Type</p>
                <p className="font-medium text-brand-700">{active.type}</p>
              </div>
              <div className="text-xs">
                <p className="text-gray-400">Category</p>
                <p className="font-medium">{active.category}</p>
              </div>
              <div className="text-xs">
                <p className="text-gray-400 flex items-center gap-1"><Calendar size={11} /> Submitted On</p>
                <p className="font-medium">{formatDateTime(active.submittedOn)}</p>
              </div>
              <div className="text-xs">
                <p className="text-gray-400">Current Status</p>
                <span className={`px-2 py-1 rounded-full font-medium ${active.status === "Rejected" ? "bg-red-50 text-red-600" : "bg-brand-100 text-brand-700"}`}>{active.status}</span>
              </div>
            </div>
          </div>

          <div className="card mb-4">
            <p className="text-sm font-semibold mb-4">Tracking Progress</p>
            <div className="flex items-center">
              {active.steps.map((s, i) => (
                <React.Fragment key={s.label}>
                  <div className="flex flex-col items-center text-center w-20">
                    {s.done ? (
                      <div className="w-8 h-8 rounded-full bg-brand-500 text-white flex items-center justify-center">
                        <CheckCircle2 size={18} />
                      </div>
                    ) : i === currentStepIndex ? (
                      <div className="w-8 h-8 rounded-full bg-brand-500 text-white flex items-center justify-center text-xs font-semibold">
                        {i + 1}
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-gray-200 text-gray-400 flex items-center justify-center text-xs font-semibold">
                        {i + 1}
                      </div>
                    )}
                    <p className="text-[11px] font-medium mt-2">{i + 1}. {s.label}</p>
                    <p className="text-[10px] text-gray-400">{s.done ? formatDateTime(s.time) : "Pending"}</p>
                  </div>
                  {i < active.steps.length - 1 && (
                    <div className={`flex-1 h-0.5 ${active.steps[i + 1].done || s.done ? "bg-brand-400" : "bg-gray-200 border-t border-dashed border-gray-300"}`} />
                  )}
                </React.Fragment>
              ))}
            </div>
            {active.status === "Rejected" ? (
              <p className="text-xs text-red-600 bg-red-50 rounded-lg p-2 mt-4">This complaint could not be accepted by the office.</p>
            ) : active.status === "Resolved" ? (
              <p className="text-xs text-brand-700 bg-brand-50 rounded-lg p-2 mt-4">This complaint has been resolved. Thank you!</p>
            ) : (
              <p className="text-xs text-brand-700 bg-brand-50 rounded-lg p-2 mt-4 flex items-center gap-2">
                <Building2 size={14} className="shrink-0" />
                {active.status === "Submitted"
                  ? "Your complaint is waiting to be reviewed by the municipality office."
                  : "Your complaint is being handled by the municipality office."}
              </p>
            )}
            {active.adminNote && (
              <p className="text-xs text-gray-700 bg-yellow-50 border border-yellow-100 rounded-lg p-2 mt-2">
                <strong>Note from office:</strong> {active.adminNote}
              </p>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="card text-xs space-y-3">
              <p className="text-sm font-semibold mb-1">Complaint Details</p>
              <p className="flex gap-2"><MapPin size={13} className="text-brand-600 mt-0.5 shrink-0" /> <span><strong className="text-gray-700 block">Location</strong>{displayLocation}</span></p>
              <p className="flex gap-2"><ClipboardList size={13} className="text-brand-600 mt-0.5 shrink-0" /> <span><strong className="text-gray-700 block">Description</strong>{active.description}</span></p>
              <p className="flex gap-2"><Flag size={13} className="text-brand-600 mt-0.5 shrink-0" /> <span><strong className="text-gray-700 block">Priority</strong>{active.priority}</span></p>

              <div>
                <p className="flex items-center gap-2 text-gray-700 font-semibold mb-2"><ImageIcon size={13} className="text-brand-600" /> Attached Photos</p>
                {active.photos && active.photos.length > 0 ? (
                  <div className="flex gap-2 flex-wrap">
                    {active.photos.slice(0, 3).map((p, i) => (
                      <img key={i} src={p} alt="" className="w-14 h-14 object-cover rounded-lg" />
                    ))}
                    {active.photos.length > 3 && (
                      <div className="w-14 h-14 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center text-[11px] font-semibold">
                        +{active.photos.length - 3}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-gray-300">No photos attached.</p>
                )}
              </div>

            </div>

            <div className="card text-xs space-y-2">
              <p className="text-sm font-semibold mb-1">Assigned & Nearest Office</p>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                    <Building2 size={16} />
                  </div>
                  <div>
                    <p className="font-medium">{active.office}</p>
                    {distanceKm && <p className="text-[10px] text-gray-400">Distance: {distanceKm} km</p>}
                  </div>
                </div>
                <a href={`tel:${SUPPORT_PHONE}`} className="btn-outline text-xs py-1.5 inline-flex items-center gap-1"><Phone size={12} /> Call Office</a>
              </div>

              <div className="flex items-center justify-between pt-1">
                <p className="font-medium">Complaint location &amp; office</p>
                <span className="text-[10px] text-brand-600 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-500 inline-block" /> Live status
                </span>
              </div>

              <div className="rounded-lg overflow-hidden mt-1 border border-gray-100 relative z-0">
                <div className="h-44 relative">
                  <MapContainer
                    key={active.id}
                    center={complaintPos}
                    zoom={14}
                    scrollWheelZoom={false}
                    dragging
                    style={{ height: "100%", width: "100%" }}
                  >
                    <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} subdomains={TILE_SUBDOMAINS} maxZoom={19} />
                    <Marker position={complaintPos} icon={complaintIcon}>
                      <Popup>
                        <strong>{active.type}</strong>
                        <br />
                        {displayLocation}
                      </Popup>
                    </Marker>
                    {officePos && (
                      <Marker position={officePos} icon={officeIcon}>
                        <Popup>{active.office}</Popup>
                      </Marker>
                    )}
                  </MapContainer>

                  <div className="absolute top-2 left-2 z-[400] bg-white/95 rounded-lg shadow px-2.5 py-2 text-[10px] space-y-1 max-w-[45%]">
                    <p className="text-gray-400">Assigned office</p>
                    <p className="font-medium leading-tight">{active.office}</p>
                    <div className="flex justify-between pt-1">
                      <div>
                        <p className="text-gray-400">Priority</p>
                        <p className="font-semibold text-brand-700">{active.priority}</p>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={openFullMap}
                    className="absolute bottom-2 right-2 z-[400] bg-white/95 text-brand-700 text-[10px] font-medium rounded-lg shadow px-2 py-1.5 inline-flex items-center gap-1"
                  >
                    <Maximize2 size={11} /> View Full Map
                  </button>
                </div>
              </div>

              <p className="text-[10px] text-gray-400 flex items-center gap-1.5 pt-1">
                <Truck size={12} className="text-brand-600 shrink-0" /> You will be notified here the moment the office updates your complaint.
              </p>
            </div>
          </div>

          <div className="card mt-4 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Bell size={16} className="text-brand-600" />
              <span>
                You will be notified live whenever the office updates this complaint.
                <br />
                Thank you for helping us keep the city clean!
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold">Latest Updates</p>
              <button onClick={() => navigate("/notifications")} className="text-[11px] text-brand-600 font-medium">View All</button>
            </div>
            <div className="relative space-y-4">
              {active.steps.map((s, i) => {
                const isLast = i === active.steps.length - 1;
                const inProgress = !s.done && active.status === "In Progress" && /progress/i.test(s.label);
                return (
                  <div key={s.label} className="flex gap-3 relative">
                    <div className="flex flex-col items-center">
                      {s.done ? (
                        <CheckCircle2 size={18} className="text-brand-500 shrink-0" />
                      ) : inProgress ? (
                        <div className="w-[18px] h-[18px] rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0">
                          <Truck size={11} />
                        </div>
                      ) : (
                        <Circle size={18} className="text-gray-300 shrink-0" />
                      )}
                      {!isLast && <div className={`w-0.5 flex-1 mt-1 ${s.done ? "bg-brand-300" : "bg-gray-200"}`} style={{ minHeight: 28 }} />}
                    </div>
                    <div className="text-xs pb-1">
                      <p className="font-medium">{s.label}</p>
                      <p className="text-[10px] text-gray-400 mb-0.5">{s.done ? formatDateTime(s.time) : "Pending"}</p>
                      <p className="text-[11px] text-gray-500">{stepDescription(s)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                <Headphones size={18} />
              </div>
              <div>
                <p className="text-sm font-semibold">Need Help?</p>
                <p className="text-[11px] text-gray-400">If you have any questions or want to follow up, contact the assigned office.</p>
              </div>
            </div>
            <a href={`tel:${SUPPORT_PHONE}`} className="btn-primary text-xs py-2 w-full inline-flex items-center justify-center gap-1 mt-3">
              <Phone size={12} /> Contact Support
            </a>
          </div>

          <div className="card">
            <p className="text-sm font-semibold mb-2">Rate Your Experience</p>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setRating(n)}>
                  <Star size={22} className={n <= rating ? "text-yellow-400 fill-yellow-400" : "text-gray-300"} />
                </button>
              ))}
            </div>
            <p className="text-[10px] text-gray-400 mt-2">Your feedback helps us improve our services.</p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}