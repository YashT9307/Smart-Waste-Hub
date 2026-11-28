import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  MapPin,
  X,
  CheckCircle2,
  Building2,
  LocateFixed,
  ShieldCheck,
  Leaf,
  Lock,
  Send,
  Plus,
} from "lucide-react";
import { MapContainer, TileLayer, Marker, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { TILE_URL, TILE_ATTRIBUTION, TILE_SUBDOMAINS } from "../lib/mapTiles";
import DashboardLayout from "../components/DashboardLayout";
import { useApp } from "../context/AppContext";
import { compressImage } from "../lib/format";

// Fix default marker icon (Leaflet's default icon path breaks under bundlers like Vite/Webpack)
const markerIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

// Recenters the map whenever the coords change (keeps marker in view as user moves)
function RecenterMap({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat && lng) {
      map.setView([lat, lng], map.getZoom(), { animate: true });
    }
  }, [lat, lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// Live-location hook: watches the browser's GPS position and exposes
// coords (lat, lng, accuracy) + any error, plus a manual refresh() you can
// wire to a "locate me" button.
function useLiveLocation() {
  const [coords, setCoords] = useState(null);
  const [error, setError] = useState(null);
  const watchIdRef = useRef(null);

  const refresh = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setError(null);
      },
      (err) => setError(err.message),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    refresh();

    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          setCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
          setError(null);
        },
        (err) => setError(err.message),
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );
    }

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return { coords, error, refresh };
}

function LiveLocationMap({ coords, error }) {
  if (error) {
    return (
      <div className="h-40 bg-red-50 rounded-xl mt-3 flex items-center justify-center text-red-400 text-xs text-center px-3">
        {error}
      </div>
    );
  }

  if (!coords) {
    return (
      <div className="h-40 bg-brand-50 rounded-xl mt-3 flex items-center justify-center text-brand-300 text-xs">
        Locating you...
      </div>
    );
  }

  return (
    <div className="h-40 rounded-xl mt-3 overflow-hidden relative z-0">
      <MapContainer
        center={[coords.lat, coords.lng]}
        zoom={17}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} subdomains={TILE_SUBDOMAINS} maxZoom={19} />
        <Marker position={[coords.lat, coords.lng]} icon={markerIcon} />
        <RecenterMap lat={coords.lat} lng={coords.lng} />
      </MapContainer>

      {/* Accuracy badge, bottom-left overlay like the reference design */}
      {typeof coords.accuracy === "number" && (
        <div className="absolute bottom-2 left-2 bg-gray-900/80 text-white text-[10px] px-2 py-1 rounded-md">
          Accuracy: {Math.round(coords.accuracy)} m
        </div>
      )}
    </div>
  );
}

export default function ReportWaste() {
  const { submitComplaint, user } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const { coords, error, refresh } = useLiveLocation();

  // Nearest municipality office — mocked for now (same "in-app simulation"
  // approach as the rest of the complaint flow). Swap for a real lookup
  // (e.g. nearest office from your Bin/Office collection via Haversine)
  // once that's wired up on the backend.
  const nearestOffice = {
    name: "NMC - Zone 2 Office, Sadar",
    distanceKm: 1.2,
  };

  // If we arrived here via "Report Full Bin" (or any other flow that passes
  // navigate("/report-waste", { state: { prefill: {...} } })), use that to
  // pre-populate the form.
  const prefill = location.state?.prefill;

  const [form, setForm] = useState({
    type: prefill?.type || "Overflowing Bin",
    category: prefill?.category || "Waste Collection Issue",
    description: prefill?.description || "",
  });
  const [photos, setPhotos] = useState([]);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [address, setAddress] = useState(user.address || "");

  // Turn the GPS position into a readable address (free OpenStreetMap lookup).
  useEffect(() => {
    if (!coords) return undefined;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lng}`,
          { signal: ctrl.signal }
        );
        const data = await res.json();
        if (data?.display_name) setAddress(data.display_name);
      } catch {
        /* keep whatever address we already have */
      }
    }, 600);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [coords?.lat, coords?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePhoto = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 5 - photos.length);
    e.target.value = "";
    setFormError("");
    for (const f of files) {
      if (f.size > 15 * 1024 * 1024) {
        setFormError("Each photo must be under 15 MB.");
        continue;
      }
      try {
        const dataUrl = await compressImage(f);
        setPhotos((prev) => (prev.length >= 5 ? prev : [...prev, dataUrl]));
      } catch (err) {
        setFormError(err.message);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!confirmed || submitting) return;
    setFormError("");
    if (form.description.trim().length < 10) {
      setFormError("Please describe the issue in at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const { complaint, pointsAwarded } = await submitComplaint({
        type: form.type,
        category: form.category,
        description: form.description.trim(),
        location: address || user.address || "Location not available",
        lat: coords?.lat,
        lng: coords?.lng,
        photos,
      });
      navigate("/complaints", { state: { newId: complaint.id, pointsAwarded } });
    } catch (err) {
      setFormError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <h1 className="text-lg font-bold text-brand-900 mb-1">
        Register <span className="text-brand-600">Complaint</span>
      </h1>
      <p className="text-xs text-gray-400 mb-4">Report waste related issues in your area. Your complaint will be sent to the nearest municipality office for quick action.</p>

      {prefill && (
        <div className="bg-brand-50 border border-brand-200 rounded-xl px-3 py-2 mb-4 text-xs text-brand-800">
          Details pre-filled from the bin you selected on the Nearby Bins page. Feel free to edit anything before submitting.
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid md:grid-cols-[1.2fr_1fr_0.9fr] gap-4">
        {/* Complaint Details */}
        <div className="card space-y-3">
          <p className="text-sm font-semibold mb-1">Complaint Details</p>
          <div>
            <label className="text-xs text-gray-500">Complaint Type *</label>
            <select className="input-field mt-1" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option>Overflowing Bin</option>
              <option>Missed Pickup</option>
              <option>Illegal Dumping</option>
              <option>Broken Bin</option>
              <option>Garbage Burning</option>
              <option>Dead Animal Removal</option>
              <option>Blocked Drain / Sewage Overflow</option>
              <option>Public Toilet Cleanliness</option>
              <option>Construction Debris Dumping</option>
              <option>Medical / Biohazard Waste</option>
              <option>Street Not Swept</option>
              <option>Bad Odour / Pollution</option>
              <option>Missing / Damaged Dustbin Lid</option>
              <option>Request for New Bin</option>
              <option>Other</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500">Category *</label>
            <select className="input-field mt-1" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option>Waste Collection Issue</option>
              <option>Sanitation Issue</option>
              <option>Infrastructure Issue</option>
              <option>Illegal Dumping / Littering</option>
              <option>Public Health Hazard</option>
              <option>Environmental Pollution</option>
              <option>Hazardous / Medical Waste</option>
              <option>Drainage &amp; Water Logging</option>
              <option>Animal Related Issue</option>
              <option>Other</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500">Description *</label>
            <textarea
              maxLength={500}
              rows={4}
              placeholder="Describe the issue in detail..."
              className="input-field mt-1 resize-none"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <p className="text-[10px] text-gray-300 text-right">{form.description.length}/500</p>
          </div>
          <div>
            <label className="text-xs text-gray-500">Upload Photos (Max 5 Images)</label>
            <div className="flex gap-2 flex-wrap mt-2">
              {photos.map((p, i) => (
                <div key={i} className="relative w-16 h-16">
                  <img src={p} alt="" className="w-16 h-16 object-cover rounded-lg" />
                  <button type="button" onClick={() => setPhotos(photos.filter((_, idx) => idx !== i))} className="absolute -top-1 -right-1 bg-white rounded-full shadow p-0.5">
                    <X size={10} />
                  </button>
                </div>
              ))}
              {photos.length < 5 && (
                <label className="w-16 h-16 border-2 border-dashed border-brand-200 rounded-lg flex flex-col items-center justify-center gap-1 cursor-pointer text-brand-500">
                  <span className="w-6 h-6 rounded-full bg-brand-500 text-white flex items-center justify-center">
                    <Plus size={14} />
                  </span>
                  <span className="text-[9px] font-medium">Add More</span>
                  <input type="file" accept="image/*" multiple className="hidden" onChange={handlePhoto} />
                </label>
              )}
            </div>
            <p className="text-[10px] text-gray-300 mt-1">Photos are compressed automatically before upload</p>
          </div>
          {formError && <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">{formError}</p>}
          <label className="flex items-center gap-2 text-xs text-gray-500">
            <input type="checkbox" className="accent-brand-500" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            I confirm that the above information is correct.
          </label>
          {formError && <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">{formError}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={() => navigate(-1)} className="btn-outline flex-1"><X size={14} /> Cancel</button>
            <button type="submit" disabled={!confirmed || submitting} className="btn-primary flex-1 disabled:opacity-50">
              <Send size={14} /> {submitting ? "Submitting..." : "Submit Complaint"}
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-[10px] text-gray-400">
            <Lock size={11} /> Your complaint will be securely sent to the nearest municipality office.
          </p>
        </div>

        {/* Location */}
        <div className="space-y-4">
          <div className="card">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold">Location (Auto-detected)</p>
              <span className={`text-[10px] rounded-full px-2 py-0.5 ${coords ? "bg-brand-50 text-brand-700" : "bg-gray-100 text-gray-500"}`}>{coords ? "GPS Active" : "GPS Off"}</span>
            </div>

            {!error && coords && (
              <div className="bg-brand-50 rounded-lg px-3 py-2 flex items-start gap-2 mb-3">
                <CheckCircle2 size={16} className="text-brand-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-brand-800">Location detected successfully</p>
                  <p className="text-[11px] text-brand-600">Using GPS to get your current location</p>
                </div>
              </div>
            )}

            <p className="text-xs text-gray-500 mb-1">Address</p>
            <div className="bg-gray-50 rounded-lg px-3 py-2 flex items-center gap-2">
              <MapPin size={14} className="text-brand-600 shrink-0" />
              <span className="flex-1 text-xs text-gray-700">{address || "Detecting address..."}</span>
              <button
                type="button"
                onClick={refresh}
                className="text-brand-600 shrink-0"
                title="Refresh my location"
              >
                <LocateFixed size={14} />
              </button>
            </div>

            <LiveLocationMap coords={coords} error={error} />

            <div className="bg-brand-50 rounded-lg px-3 py-2.5 mt-3">
              <p className="text-xs font-medium text-brand-800 mb-2">Complaint will be sent to the nearest Municipality Office</p>
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-white text-brand-600 flex items-center justify-center shrink-0">
                  <Building2 size={16} />
                </span>
                <div className="text-xs">
                  <p className="text-gray-700">{nearestOffice.name}</p>
                  <p className="text-[11px] text-gray-400">Distance: {nearestOffice.distanceKm} km</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* How it works / Why report / Important note */}
        <div className="space-y-4">
          <div className="card">
            <p className="text-sm font-semibold mb-3">How It Works</p>
            <div className="space-y-3 text-xs">
              {[
                ["Submit Complaint", "Fill the form with issue details and location."],
                ["Sent to Nearest Office", "Your complaint is forwarded to the nearest municipality office."],
                ["Action Taken", "The team will review and take necessary action."],
                ["You Get Notified", "You will receive updates about your complaint status."],
              ].map(([t, d], i) => (
                <div key={t} className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-brand-500 text-white flex items-center justify-center text-[10px] font-semibold shrink-0">{i + 1}</div>
                  <div>
                    <p className="font-medium">{t}</p>
                    <p className="text-gray-400">{d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <p className="text-sm font-semibold mb-3">Why Report?</p>
            <div className="space-y-2.5 text-xs text-gray-600">
              {["Cleaner surroundings", "Faster resolution", "Better waste management", "Healthier community"].map((t) => (
                <div key={t} className="flex items-center gap-2">
                  <Leaf size={14} className="text-brand-600 shrink-0" />
                  <span>{t}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-brand-50 rounded-xl p-3 flex items-start gap-2">
            <ShieldCheck className="text-brand-600 shrink-0" size={16} />
            <div>
              <p className="text-xs font-semibold text-brand-800">Important Note</p>
              <p className="text-xs text-brand-800">Please raise genuine complaints only. Misuse may lead to restriction.</p>
            </div>
          </div>
        </div>
      </form>
    </DashboardLayout>
  );
}