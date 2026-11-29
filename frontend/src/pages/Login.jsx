import React, { useEffect, useState } from "react";
import { useNavigate, Link, Navigate } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, ShieldCheck, Leaf, Users, Globe, ArrowLeft, User as UserIcon, UserCircle2, KeyRound, Phone, MapPin } from "lucide-react";
import { useApp } from "../context/AppContext";
import logo from "../assets/logo.png";
import loginBg from "../assets/login-bins.png";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emptyOtp = () => ["", "", "", "", "", ""];

export default function Login() {
  const { loginAdmin, sendEmailOtp, verifyEmailOtp, isAuthenticated, isAdmin, authReady } = useApp();
  const navigate = useNavigate();

  // view: "choose" | "admin" | "citizen" | "signup" | "otp"
  const [view, setView] = useState("choose");
  const [notice] = useState(() => {
    try {
      const n = sessionStorage.getItem("swh_notice");
      if (n) sessionStorage.removeItem("swh_notice");
      return n || "";
    } catch {
      return "";
    }
  });
  const [submitting, setSubmitting] = useState(false);

  // Admin form
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [adminError, setAdminError] = useState("");

  // Citizen: existing account -> e-mail OTP
  const [citizenEmail, setCitizenEmail] = useState("");
  const [citizenError, setCitizenError] = useState("");

  // Citizen: new account
  const [signup, setSignup] = useState({ name: "", email: "", phone: "", address: "" });
  const [signupError, setSignupError] = useState("");

  // OTP step (shared by login + signup)
  const [otpPurpose, setOtpPurpose] = useState("login");
  const [otpEmail, setOtpEmail] = useState("");
  const [otp, setOtp] = useState(emptyOtp());
  const [otpError, setOtpError] = useState("");
  const [otpInfo, setOtpInfo] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // Demo mode: when the server cannot send e-mail, it returns the OTP and we show it in a pop-up.
  const [devOtp, setDevOtp] = useState("");
  const [showDevOtp, setShowDevOtp] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  // Already signed in? Go straight to the right place.
  if (authReady && isAuthenticated) {
    return <Navigate to={isAdmin ? "/admin" : "/dashboard"} replace />;
  }

  const goHome = (u) => navigate(u.role === "admin" ? "/admin" : "/dashboard", { replace: true });

  // ---------------- Admin ----------------
  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setAdminError("");
    if (!adminEmail.trim() || !adminPassword) return setAdminError("Please enter your email and password.");
    setSubmitting(true);
    try {
      goHome(await loginAdmin(adminEmail.trim(), adminPassword));
    } catch (err) {
      setAdminError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ---------------- Citizen: send OTP ----------------
  const requestOtp = async (email, purpose, extra) => {
    const data = await sendEmailOtp(email, purpose, extra);
    const code = data && data.devOtp ? String(data.devOtp) : "";
    setDevOtp(code);
    setShowDevOtp(Boolean(code));
    setOtpPurpose(purpose);
    setOtpEmail(email);
    setOtp(emptyOtp());
    setOtpError("");
    setOtpInfo(code ? `E-mail delivery is off, so use the verification code shown on screen for ${email}` : `We have sent a 6-digit code to ${email}`);
    setCooldown(30);
    setView("otp");
    setTimeout(() => document.getElementById("otp-0")?.focus(), 80);
  };

  const handleCitizenSendOtp = async (e) => {
    e.preventDefault();
    setCitizenError("");
    const email = citizenEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return setCitizenError("Please enter a valid email address.");
    setSubmitting(true);
    try {
      await requestOtp(email, "login");
    } catch (err) {
      setCitizenError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSendOtp = async (e) => {
    e.preventDefault();
    setSignupError("");
    const email = signup.email.trim().toLowerCase();
    if (!signup.name.trim()) return setSignupError("Please enter your full name.");
    if (!EMAIL_RE.test(email)) return setSignupError("Please enter a valid email address.");
    if (signup.phone.length !== 10) return setSignupError("Please enter a valid 10-digit phone number.");
    if (!signup.address.trim()) return setSignupError("Please enter your address.");
    setSubmitting(true);
    try {
      await requestOtp(email, "signup", { name: signup.name.trim(), phone: signup.phone, address: signup.address.trim() });
    } catch (err) {
      setSignupError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || submitting) return;
    setOtpError("");
    setSubmitting(true);
    try {
      await requestOtp(otpEmail, otpPurpose, otpPurpose === "signup" ? { name: signup.name.trim(), phone: signup.phone, address: signup.address.trim() } : undefined);
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ---------------- Citizen: verify OTP ----------------
  const handleOtpChange = (index, value) => {
    const digits = value.replace(/\D/g, "");
    if (digits.length > 1) {
      // pasted a whole code
      const next = emptyOtp();
      digits.slice(0, 6).split("").forEach((d, i) => (next[i] = d));
      setOtp(next);
      setOtpError("");
      document.getElementById(`otp-${Math.min(digits.length, 6) - 1}`)?.focus();
      return;
    }
    const next = [...otp];
    next[index] = digits;
    setOtp(next);
    setOtpError("");
    if (digits && index < 5) document.getElementById(`otp-${index + 1}`)?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) document.getElementById(`otp-${index - 1}`)?.focus();
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const code = otp.join("");
    if (code.length !== 6) return setOtpError("Please enter all 6 digits");
    setSubmitting(true);
    try {
      goHome(await verifyEmailOtp(otpEmail, code, otpPurpose));
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDevOtp = () => {
    const next = emptyOtp();
    devOtp.slice(0, 6).split("").forEach((d, i) => (next[i] = d));
    setOtp(next);
    setOtpError("");
    setShowDevOtp(false);
  };

  const inputCls = "w-full border border-gray-200 rounded-lg pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white";
  const BackBtn = ({ to }) => (
    <button type="button" onClick={() => setView(to)} className="flex items-center gap-1 text-xs text-gray-400 hover:text-brand-600 mb-4 transition-colors">
      <ArrowLeft size={14} /> Back
    </button>
  );

  return (
    <div className="login-env min-h-screen flex items-center justify-center p-4 md:p-8">
      {/* Demo-mode OTP pop-up (only when the server could not send an e-mail) */}
      {view === "otp" && devOtp && showDevOtp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-xs bg-white rounded-2xl shadow-2xl px-6 py-6 text-center">
            <p className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 mb-4">
              Demo mode: e-mail delivery is off
            </p>
            <p className="text-sm text-gray-500">Your verification code is</p>
            <p className="text-4xl font-extrabold tracking-[0.3em] text-brand-900 my-3 select-all">{devOtp}</p>
            <p className="text-[11px] text-gray-400 mb-4">Valid for 5 minutes. Do not share it.</p>
            <button type="button" onClick={fillDevOtp} className="btn-primary w-full mb-2">
              Fill code automatically
            </button>
            <button type="button" onClick={() => setShowDevOtp(false)} className="text-xs text-gray-400 hover:text-brand-600">
              Close
            </button>
          </div>
        </div>
      )}

      <div className="relative z-10 w-full max-w-6xl grid md:grid-cols-2 rounded-3xl overflow-hidden shadow-2xl shadow-black/30 bg-brand-50">
        {/* Left panel */}
        <div className="hidden md:flex flex-col relative px-10 pt-10 overflow-hidden">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Smart Waste Hub" className="w-28 h-28 rounded-full object-cover" />
            <div>
              <p className="font-extrabold leading-tight text-3xl tracking-tight">
                <span className="text-[#12294b]">SMART</span> <span className="text-brand-500">WASTE</span>
              </p>
              <div className="flex items-center gap-3 -mt-1">
                <span className="flex-1 h-0.5 bg-[#12294b]" />
                <span className="text-lg font-bold tracking-[0.2em] text-[#12294b]">HUB</span>
                <span className="flex-1 h-0.5 bg-[#12294b]" />
              </div>
              <p className="text-sm text-gray-400 mt-1">Smart Waste. Cleaner Future.</p>
            </div>
          </div>

          <h1 className="text-3xl font-extrabold text-brand-900">
            Welcome <span className="text-brand-500">Back!</span>
          </h1>
          <p className="text-gray-500 mt-2 max-w-sm text-sm">
            Together, let's build a cleaner, greener and sustainable tomorrow.
          </p>

          <div className="h-64 md:h-72 mt-6 -mx-10 relative">
            <img src={loginBg} alt="Organic, Plastic, Paper, Metal recycling bins" className="w-full h-full object-cover object-bottom" />
          </div>

          <div className="grid grid-cols-3 gap-3 bg-white rounded-2xl p-4 shadow-card -mt-10 mb-8 relative z-10 mx-2">
            <div className="text-left">
              <ShieldCheck className="text-brand-600 mb-1" size={18} />
              <p className="text-xs font-semibold">Secure & Safe</p>
              <p className="text-[10px] text-gray-400 leading-tight">Your data is protected with advanced security</p>
            </div>
            <div className="text-left">
              <Leaf className="text-brand-600 mb-1" size={18} />
              <p className="text-xs font-semibold">Eco Friendly</p>
              <p className="text-[10px] text-gray-400 leading-tight">Small actions today, better world tomorrow</p>
            </div>
            <div className="text-left">
              <Users className="text-brand-600 mb-1" size={18} />
              <p className="text-xs font-semibold">Community Driven</p>
              <p className="text-[10px] text-gray-400 leading-tight">Join hands for a cleaner tomorrow</p>
            </div>
          </div>
        </div>

        {/* Right panel */}
        <div className="login-panel flex items-center justify-center px-5 sm:px-10 py-10 relative">
          <button className="hidden md:flex items-center gap-1 absolute top-6 right-6 z-10 text-xs bg-white/80 backdrop-blur border border-white/70 rounded-full px-3 py-1.5 text-gray-600 hover:bg-white active:scale-95 transition-all duration-150 cursor-pointer">
            <Globe size={14} /> English
          </button>

          <div className="relative z-10 w-full max-w-sm bg-white/85 backdrop-blur-md border border-white/70 rounded-3xl shadow-xl shadow-brand-900/15 px-6 sm:px-8 py-8">
            {notice && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-4">{notice}</p>}
            {/* ---------------- CHOOSE: Citizen or Admin ---------------- */}
            {view === "choose" && (
              <>
                <h2 className="text-2xl font-bold text-brand-900">
                  <span className="text-brand-600">Sign In</span> to Your Account
                </h2>
                <p className="text-sm text-gray-400 mb-6">Choose how you want to log in</p>

                <button type="button" className="btn-primary w-full mb-3 gap-2" onClick={() => { setCitizenError(""); setView("citizen"); }}>
                  <UserCircle2 size={20} /> Login as Citizen
                </button>
                <button type="button" className="btn-outline w-full gap-2" onClick={() => { setAdminError(""); setView("admin"); }}>
                  <ShieldCheck size={20} className="text-brand-600" /> Login as Admin
                </button>

                <div className="flex items-center justify-center gap-2 text-[11px] text-gray-300 mt-8">
                  <span>Privacy Policy</span> | <span>Terms & Conditions</span>
                </div>
                <p className="text-center text-[11px] text-gray-300 mt-3">
                  <Link to="/" className="hover:text-brand-600 hover:underline transition-colors">Back to home</Link>
                </p>
              </>
            )}

            {/* ---------------- ADMIN: email + password ---------------- */}
            {view === "admin" && (
              <>
                <BackBtn to="choose" />
                <h2 className="text-2xl font-bold text-brand-900">
                  Admin <span className="text-brand-600">Login</span>
                </h2>
                <p className="text-sm text-gray-400 mb-6">Enter your email and password</p>

                <form onSubmit={handleAdminLogin} className="space-y-3">
                  <div className="relative">
                    <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input type="email" placeholder="Admin Email Address" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} className={inputCls} autoComplete="username" />
                  </div>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input
                      type={showPw ? "text" : "password"}
                      placeholder="Password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      className="w-full border border-gray-200 rounded-lg pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                      autoComplete="current-password"
                    />
                    <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-brand-600 active:scale-90 transition-all duration-150 cursor-pointer">
                      {showPw ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                  </div>
                  {adminError && <p className="text-xs text-red-500">{adminError}</p>}
                  <button type="submit" disabled={submitting} className="btn-primary w-full disabled:opacity-60">{submitting ? "Signing in..." : "Sign In as Admin"}</button>
                </form>
              </>
            )}

            {/* ---------------- CITIZEN: e-mail -> OTP ---------------- */}
            {view === "citizen" && (
              <>
                <BackBtn to="choose" />
                <h2 className="text-2xl font-bold text-brand-900">
                  Citizen <span className="text-brand-600">Login</span>
                </h2>
                <p className="text-sm text-gray-400 mb-6">Enter your registered email — we'll send a 6-digit OTP to it</p>

                <form onSubmit={handleCitizenSendOtp} className="space-y-3">
                  <div className="relative">
                    <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input type="email" placeholder="Enter your email address" value={citizenEmail} onChange={(e) => setCitizenEmail(e.target.value)} className={inputCls} autoComplete="email" />
                  </div>
                  {citizenError && <p className="text-xs text-red-500">{citizenError}</p>}
                  <button type="submit" disabled={submitting} className="btn-primary w-full disabled:opacity-60">{submitting ? "Sending OTP..." : "Send OTP"}</button>
                </form>

                <div className="flex items-center gap-3 text-xs text-gray-400 my-4">
                  <div className="flex-1 h-px bg-gray-100" /> or <div className="flex-1 h-px bg-gray-100" />
                </div>
                <button type="button" className="btn-outline w-full" onClick={() => { setSignupError(""); setView("signup"); }}>
                  Create your account
                </button>
              </>
            )}

            {/* ---------------- CITIZEN: create account ---------------- */}
            {view === "signup" && (
              <>
                <BackBtn to="citizen" />
                <h2 className="text-2xl font-bold text-brand-900">
                  Create Your <span className="text-brand-600">Account</span>
                </h2>
                <p className="text-sm text-gray-400 mb-6">We'll verify your email with a 6-digit OTP</p>

                <form onSubmit={handleSignupSendOtp} className="space-y-3">
                  <div className="relative">
                    <UserIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input type="text" placeholder="Full Name" value={signup.name} onChange={(e) => setSignup({ ...signup, name: e.target.value })} className={inputCls} />
                  </div>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input type="email" placeholder="Email Address" value={signup.email} onChange={(e) => setSignup({ ...signup, email: e.target.value })} className={inputCls} autoComplete="email" />
                  </div>
                  <div className="relative">
                    <Phone size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input type="tel" inputMode="numeric" placeholder="Phone Number (10 digits)" value={signup.phone} onChange={(e) => setSignup({ ...signup, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} className={inputCls} autoComplete="tel" />
                  </div>
                  <div className="relative">
                    <MapPin size={16} className="absolute left-3 top-3 text-gray-400 pointer-events-none" />
                    <textarea rows={2} placeholder="Address (house no., street, area, city)" value={signup.address} onChange={(e) => setSignup({ ...signup, address: e.target.value })} maxLength={255} className={`${inputCls} resize-none`} autoComplete="street-address" />
                  </div>
                  {signupError && <p className="text-xs text-red-500">{signupError}</p>}
                  <button type="submit" disabled={submitting} className="btn-primary w-full disabled:opacity-60">{submitting ? "Sending OTP..." : "Send OTP"}</button>
                </form>
                <p className="text-center text-xs text-gray-400 mt-4">
                  Already have an account?{" "}
                  <button type="button" onClick={() => setView("citizen")} className="text-brand-600 font-medium hover:underline">Log in</button>
                </p>
              </>
            )}

            {/* ---------------- OTP VERIFY ---------------- */}
            {view === "otp" && (
              <>
                <BackBtn to={otpPurpose === "signup" ? "signup" : "citizen"} />
                <h2 className="text-2xl font-bold text-brand-900">
                  Verify <span className="text-brand-600">OTP</span>
                </h2>
                <p className="text-sm text-gray-400 mb-4">{otpInfo}</p>

                {devOtp && !showDevOtp && (
                  <button type="button" onClick={() => setShowDevOtp(true)} className="text-xs font-medium text-brand-600 hover:underline mb-3">
                    Show verification code
                  </button>
                )}

                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="flex justify-between gap-2">
                    {otp.map((digit, i) => (
                      <input
                        key={i}
                        id={`otp-${i}`}
                        type="text"
                        inputMode="numeric"
                        autoComplete={i === 0 ? "one-time-code" : "off"}
                        value={digit}
                        onChange={(e) => handleOtpChange(i, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(i, e)}
                        className="w-11 h-12 text-center text-lg font-semibold border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-400"
                      />
                    ))}
                  </div>
                  {otpError && <p className="text-xs text-red-500">{otpError}</p>}
                  <button type="submit" disabled={submitting} className="btn-primary w-full disabled:opacity-60 gap-2">
                    <KeyRound size={16} /> {submitting ? "Verifying..." : otpPurpose === "signup" ? "Verify & Create Account" : "Verify & Sign In"}
                  </button>
                  <p className="text-center text-xs text-gray-400">
                    Didn't receive the code?{" "}
                    <button type="button" onClick={handleResend} disabled={cooldown > 0 || submitting} className="text-brand-600 font-medium hover:underline disabled:opacity-50 disabled:no-underline">
                      {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                    </button>
                  </p>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}