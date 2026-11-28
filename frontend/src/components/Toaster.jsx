import React from "react";
import { Bell, X } from "lucide-react";
import { useApp } from "../context/AppContext";

// Live pop-up notifications (shown when the server pushes something in real time).
export default function Toaster() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;
  return (
    <div className="fixed top-4 right-4 z-[10000] flex flex-col gap-2 w-[min(92vw,22rem)]" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="bg-white border border-brand-100 shadow-lg rounded-xl p-3 flex gap-3 items-start animate-[fadeIn_.2s_ease-out]">
          <span className="w-8 h-8 rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0">
            <Bell size={14} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900 leading-snug">{t.title}</p>
            {t.desc && <p className="text-xs text-gray-500 mt-0.5 line-clamp-3">{t.desc}</p>}
          </div>
          <button onClick={() => dismissToast(t.id)} className="text-gray-300 hover:text-gray-500" aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
