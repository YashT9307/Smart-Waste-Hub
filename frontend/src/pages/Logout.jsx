import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogOut, X, ShieldCheck, Headphones, ArrowRight, Leaf } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { useApp } from "../context/AppContext";
// Save the header illustration at src/assets/logout-banner.png
import banner from "../assets/logout-banner.png";

export default function Logout() {
  const navigate = useNavigate();
  const app = useApp();

  // Uses your context's logout() if it has one; otherwise just clears the
  // session data. Then sends the user to the login page.
  const handleLogout = () => {
    if (app && typeof app.logout === "function") {
      app.logout();
    } else {
      try {
        sessionStorage.clear();
      } catch (e) {
        /* storage unavailable */
      }
    }
    navigate("/login", { replace: true });
  };

  // Go back to where the user came from (or home if there is no history)
  const handleCancel = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/");
  };

  return (
    <DashboardLayout>
      {/* ---------- Header with banner ---------- */}
      <div className="relative overflow-hidden min-h-[140px] mb-3">
        <div className="relative z-10 pt-2">
          <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
            Log<span className="text-brand-600">out</span>
          </h1>
          <p className="text-sm text-gray-700 mt-3">You are about to log out from your account.</p>
        </div>
        <img
          src={banner}
          alt=""
          aria-hidden="true"
          className="hidden md:block pointer-events-none select-none absolute right-0 bottom-0 w-[52%] max-w-[520px] h-auto mix-blend-multiply"
        />
      </div>

      {/* ---------- Confirmation card ---------- */}
      <div className="max-w-[690px] mx-auto bg-white rounded-2xl border border-gray-100 shadow-sm px-6 sm:px-10 pt-8 pb-10">
        {/* Icon with soft decoration */}
        <div className="relative w-full max-w-[360px] mx-auto h-[140px] flex items-center justify-center">
          <span className="absolute left-[10%] top-[30%] w-2 h-2 rounded-full bg-green-200" />
          <span className="absolute left-[18%] top-[62%] w-1.5 h-1.5 rounded-full bg-green-200" />
          <Leaf size={16} className="absolute left-[24%] top-[58%] text-green-300 rotate-[35deg]" />
          <span className="absolute right-[22%] top-[6%] w-2 h-2 rounded-full bg-green-200" />
          <Leaf size={18} className="absolute right-[16%] top-[16%] text-green-300 -rotate-12" />
          <span className="absolute right-[12%] top-[52%] w-1.5 h-1.5 rounded-full bg-green-200" />
          <span className="absolute right-[24%] top-[62%] w-2 h-2 rounded-full bg-green-200" />

          <span className="w-[136px] h-[136px] rounded-full bg-green-50 border border-green-100 flex items-center justify-center">
            <LogOut size={62} strokeWidth={1.7} className="text-brand-600" />
          </span>
        </div>

        <h2 className="text-2xl font-bold text-gray-900 text-center mt-4">Are you sure you want to logout?</h2>
        <p className="text-[15px] leading-7 text-gray-600 text-center mt-3 max-w-[400px] mx-auto">
          You will be logged out of your account and need to login again to access your dashboard.
        </p>

        {/* Data-safe note */}
        <div className="mt-6 rounded-xl border border-green-100 bg-green-50 px-5 py-4 flex items-center gap-4">
          <span className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center shrink-0">
            <ShieldCheck size={28} strokeWidth={1.7} className="text-brand-600" />
          </span>
          <div>
            <p className="text-[15px] font-semibold text-brand-600">Your data is safe with us!</p>
            <p className="text-[13px] leading-6 text-gray-700 mt-1">
              We ensure the security and privacy of your information. Thank you for using SmartWaste Hub.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="max-w-[360px] mx-auto mt-6 space-y-3">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-3 bg-brand-600 hover:bg-brand-500 text-white text-[15px] font-medium py-3.5 rounded-lg transition-colors"
          >
            <LogOut size={20} /> Yes, Logout
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="w-full flex items-center justify-center gap-3 bg-white border border-brand-600 text-brand-700 text-[15px] font-medium py-3.5 rounded-lg hover:bg-green-50 transition-colors"
          >
            <X size={20} /> Cancel
          </button>
        </div>
      </div>

      {/* ---------- Need help ---------- */}
      <div className="max-w-[800px] mx-auto mt-5 rounded-xl border border-green-100 bg-green-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-4">
        <span className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center shrink-0">
          <Headphones size={24} strokeWidth={1.7} className="text-brand-600" />
        </span>
        <div className="flex-1">
          <p className="text-[15px] font-semibold text-brand-600">Need help?</p>
          <p className="text-[13px] text-gray-700 mt-0.5">
            If you're facing any issues, our support team is here to help you.
          </p>
        </div>
        <Link
          to="/feedback"
          className="inline-flex items-center justify-center gap-2 bg-white border border-brand-600 text-brand-700 text-[13px] font-medium px-5 py-2.5 rounded-lg hover:bg-green-50 transition-colors shrink-0"
        >
          Contact Support <ArrowRight size={16} />
        </Link>
      </div>
    </DashboardLayout>
  );
}