import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Send, Upload, Lightbulb, HelpCircle, ChevronRight, Recycle, TreePine, Camera, X, SwitchCamera } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { aiFaqs } from "../data/mockData";
import { api } from "../lib/api";
import { useApp } from "../context/AppContext";
import { compressImage } from "../lib/format";
// The head-and-shoulders crop of the robot: the whole face + headphones are visible (the old avatar file was cut off).
import botAvatar from "../assets/ai-bot-head.png";
import robotFull from "../assets/ai-result-robot.png";


// Renders the simple markdown-lite convention above ("• ", "1. ", "**bold**")
// as proper bullet rows / numbered badges / bold text, instead of raw pre-line text.
function MessageBody({ text }) {
  const renderInline = (line) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((chunk, i) =>
      chunk.startsWith("**") && chunk.endsWith("**") ? (
        <strong key={i} className="font-semibold">{chunk.slice(2, -2)}</strong>
      ) : (
        <React.Fragment key={i}>{chunk}</React.Fragment>
      )
    );

  const lines = text.split("\n").filter((l) => l.trim() !== "");
  let numberedCount = 0;

  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const bulletMatch = line.match(/^[•\-]\s+(.*)/);
        const numberedMatch = line.match(/^\d+\.\s+(.*)/);

        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0" />
              <span>{renderInline(bulletMatch[1])}</span>
            </div>
          );
        }
        if (numberedMatch) {
          numberedCount += 1;
          return (
            <div key={i} className="flex items-start gap-2">
              <span className="w-4 h-4 rounded-full bg-brand-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                {numberedCount}
              </span>
              <span>{renderInline(numberedMatch[1])}</span>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

// Live camera: lets the user scan waste directly (laptop webcam or phone camera) without picking a file.
function CameraModal({ onClose, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [facing, setFacing] = useState("environment");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setError("");
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 } }, audio: false });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setReady(true);
      } catch {
        setError("Couldn't open the camera. Allow camera access in your browser, or use Upload Image instead.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [facing]);

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const snap = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d").drawImage(v, 0, 0);
    canvas.toBlob((blob) => blob && onCapture(new File([blob], "waste-scan.jpg", { type: "image/jpeg" })), "image/jpeg", 0.9);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl overflow-hidden w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <p className="text-sm font-semibold">Scan Waste with Camera</p>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close camera"><X size={18} /></button>
        </div>
        {error ? (
          <p className="text-sm text-red-500 text-center px-6 py-12">{error}</p>
        ) : (
          <div className="relative bg-black aspect-[4/3]">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            {!ready && <p className="absolute inset-0 flex items-center justify-center text-xs text-white/80">Starting camera...</p>}
          </div>
        )}
        <div className="p-4">
          <p className="text-[11px] text-gray-500 text-center mb-3">Point at the waste and keep it close — it should fill more than 15% of the frame.</p>
          <div className="flex gap-3">
            <button type="button" onClick={snap} disabled={!ready || !!error} className="btn-primary flex-1 text-sm disabled:opacity-50"><Camera size={16} /> Capture &amp; Scan</button>
            <button type="button" onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))} className="btn-outline text-sm px-4" aria-label="Switch camera" title="Switch camera"><SwitchCamera size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="flex items-end gap-2 justify-start">
      <img src={botAvatar} alt="AI" className="w-8 h-8 rounded-full object-cover shrink-0" />
      <div className="bg-brand-50 rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1 items-center">
        <span className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce [animation-delay:-0.3s]" />
        <span className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce [animation-delay:-0.15s]" />
        <span className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce" />
      </div>
    </div>
  );
}

export default function AskAI() {
  const navigate = useNavigate();
  const { user } = useApp();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      from: "ai",
      text:
        `Hello ${(user.name || "there").split(" ")[0]}! 👋\nI'm your **SmartWaste AI Assistant**. How can I help you today?\nYou can ask me about:\n• Waste segregation\n• Recycling guidelines\n• Composting at home\n• Disposal of e-waste\n• Any other waste related queries`,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const nowTime = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const send = async (text) => {
    if (!text.trim() || isTyping) return;
    const userMsg = { from: "user", text, time: nowTime() };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput("");
    setIsTyping(true);

    try {
      const data = await api.post("/ai/chat", { message: text });
      setMessages((prev) => [...prev, { from: "ai", text: data.reply, time: nowTime() }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { from: "ai", text: `Sorry, I couldn't answer right now: ${err.message}`, time: nowTime() },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const [uploadError, setUploadError] = useState("");
  const scanFile = async (file) => {
    if (!file) return;
    setUploadError("");
    try {
      const dataUrl = await compressImage(file, { maxSize: 1280, quality: 0.8 });
      sessionStorage.setItem("swh_scan_image", dataUrl);
      navigate("/ai-result");
    } catch (err) {
      setUploadError(err.message);
    }
  };
  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    scanFile(file);
  };
  const openCamera = () => {
    if (navigator.mediaDevices?.getUserMedia) setCameraOpen(true);
    else document.getElementById("scan-capture-input")?.click(); // older browsers: native camera picker
  };

  return (
    <DashboardLayout>
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">
            Ask <span className="text-brand-600">AI Assistant</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">Get instant answers about waste management, recycling and more.</p>
        </div>
        <button className="border border-brand-200 text-brand-700 rounded-full px-4 py-2 text-sm font-medium flex items-center gap-1.5 hover:bg-brand-50">
          <HelpCircle size={16} /> How it works?
        </button>
      </div>

      <div className="grid md:grid-cols-[1.4fr_1fr] gap-4">
        {/* Chat */}
        <div className="card flex flex-col h-[600px]">
          <div className="flex items-center justify-between pb-3 border-b border-gray-50 mb-3">
            <div className="flex items-center gap-2.5">
              <img src={botAvatar} alt="SmartWaste AI" className="w-12 h-12 rounded-full object-cover ring-2 ring-brand-100" />
              <div>
                <p className="text-sm font-semibold">SmartWaste AI</p>
                <p className="text-xs text-gray-400">Your virtual waste management assistant</p>
              </div>
            </div>
            <span className="text-xs bg-brand-50 text-brand-700 rounded-full px-3 py-1 flex items-center gap-1.5 shrink-0">
              Online <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {messages.map((m, i) => (
              <div key={i} className={`flex items-end gap-2 ${m.from === "user" ? "justify-end" : "justify-start"}`}>
                {m.from === "ai" && <img src={botAvatar} alt="AI" className="w-8 h-8 rounded-full object-cover shrink-0" />}
                <div className="flex flex-col max-w-[80%]">
                  <div
                    className={`rounded-2xl px-4 py-2.5 text-sm ${
                      m.from === "user" ? "bg-brand-50 text-gray-800 rounded-br-sm" : "bg-brand-50 text-gray-800 rounded-bl-sm"
                    }`}
                  >
                    <MessageBody text={m.text} />
                  </div>
                  <div className={`text-[11px] text-gray-400 mt-1 flex items-center gap-1 ${m.from === "user" ? "justify-end" : "justify-start ml-1"}`}>
                    {m.time}
                    {m.from === "user" && <span className="text-brand-500">✓✓</span>}
                  </div>
                </div>
              </div>
            ))}
            {isTyping && <TypingBubble />}
            <div ref={endRef} />
          </div>

          <div className="flex gap-2 mt-3 flex-wrap">
            {["What is wet waste?", "How to compost?", "Where to dispose e-waste?", "Recycling tips"].map((q) => (
              <button
                key={q}
                onClick={() => send(q)}
                className="text-xs border border-brand-200 text-brand-700 rounded-full px-3.5 py-1.5 hover:bg-brand-50"
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-center gap-2 mt-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your message here..."
              className="input-field flex-1 rounded-full"
            />
            <button
              type="submit"
              disabled={isTyping}
              className="w-10 h-10 rounded-full bg-brand-600 text-white flex items-center justify-center shrink-0 disabled:opacity-50"
            >
              <Send size={16} />
            </button>
          </form>

          <p className="text-[11px] text-gray-300 text-center mt-2">AI responses are for information purpose only.</p>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <div className="card">
            <p className="text-sm font-semibold mb-1">Scan or Upload Waste Image</p>
            <p className="text-xs text-gray-400 mb-3">Let AI identify the type of waste for you.</p>
            <div className="border-2 border-dashed border-brand-200 rounded-xl flex flex-col items-center justify-center py-6 px-4">
              <div className="w-16 h-16 rounded-full bg-brand-50 flex items-center justify-center mb-3">
                <Recycle className="text-brand-600" size={28} />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 mb-2">
                <label className="bg-brand-600 hover:bg-brand-500 text-white text-xs font-medium rounded-full px-4 py-2 flex items-center gap-1.5 cursor-pointer transition-colors">
                  <Upload size={14} /> Upload Image
                  <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
                </label>
                <button type="button" onClick={openCamera} className="border border-brand-600 text-brand-700 hover:bg-brand-50 text-xs font-medium rounded-full px-4 py-2 flex items-center gap-1.5 transition-colors">
                  <Camera size={14} /> Scan Waste
                </button>
                <input id="scan-capture-input" type="file" accept="image/*" capture="environment" className="hidden" onChange={handleUpload} />
              </div>
              <span className="text-[11px] text-gray-500 text-center">Upload a photo or scan the waste directly with your camera</span>
              <span className="text-[10px] text-gray-400 text-center mt-0.5">JPG, PNG or WEBP · waste should fill more than 15% of the photo</span>
            </div>
            {uploadError && <p className="text-xs text-red-500 mt-2">{uploadError}</p>}
          </div>

          {/* Full robot picture — shown whole (object-contain), never cropped */}
          <div className="card flex items-center gap-4 overflow-hidden bg-gradient-to-br from-sky-50 to-brand-50">
            <img src={robotFull} alt="SmartWaste AI robot assistant" className="w-28 h-44 object-contain shrink-0 rounded-xl" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900">Hi, I'm SmartWaste AI</p>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">Ask me anything about waste, or send a photo and I'll tell you what it is and where it goes.</p>
            </div>
          </div>

          <div className="card">
            <p className="text-sm font-semibold mb-3">Popular Questions</p>
            <div className="space-y-2">
              {aiFaqs.map((q) => (
                <button
                  key={q}
                  onClick={() => send(q)}
                  className="w-full text-left text-xs text-gray-600 hover:text-brand-700 hover:bg-brand-50/50 flex items-center justify-between border border-gray-100 rounded-lg px-3 py-2.5"
                >
                  {q} <ChevronRight size={14} className="text-gray-300 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          <div className="bg-brand-50 rounded-xl p-4 relative overflow-hidden">
            <TreePine size={72} className="absolute -bottom-2 -right-2 text-brand-600/10" />
            <div className="relative z-10 flex items-start gap-2">
              <Lightbulb className="text-brand-600 shrink-0" size={18} />
              <div>
                <p className="text-sm font-semibold text-brand-700 mb-0.5">Did you know?</p>
                <p className="text-xs text-brand-800">
                  Recycling 1 ton of paper can save 17 trees and thousands of liters of water.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
      {cameraOpen && (
        <CameraModal
          onClose={() => setCameraOpen(false)}
          onCapture={(file) => {
            setCameraOpen(false);
            scanFile(file);
          }}
        />
      )}
    </DashboardLayout>
  );
}