import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, getToken, setToken, setUnauthorizedHandler, tokenBootId } from "../lib/api";
import { connectSocket, disconnectSocket } from "../lib/socket";
import { formatDate, haversineKm } from "../lib/format";

const AppContext = createContext(null);

const EMPTY_USER = {
  id: null,
  name: "",
  email: "",
  phone: "",
  role: "user",
  avatar: "",
  address: "",
  location: "",
  greenCoins: 0,
  ecoPoints: 0,
  wheelPoints: 0,
  wasteRecycledKg: 0,
  level: "Eco Beginner",
};

// Server history rows -> shape the pages already render ({date, desc, points, type, status}).
const shapeHistory = (rows) =>
  rows.map((r) => ({ ...r, date: formatDate(r.createdAt), desc: r.description }));

export function AppProvider({ children }) {
  const [authReady, setAuthReady] = useState(() => !getToken()); // true immediately when there's no saved session
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(EMPTY_USER);
  const [rawBins, setBins] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [rewardHistory, setRewardHistory] = useState([]);
  const [rewardSummary, setRewardSummary] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [toasts, setToasts] = useState([]);
  const listeners = useRef(new Map()); // tiny event bus so admin pages can react to live events

  // ---------------- live event bus ----------------
  const on = useCallback((event, handler) => {
    if (!listeners.current.has(event)) listeners.current.set(event, new Set());
    listeners.current.get(event).add(handler);
    return () => listeners.current.get(event)?.delete(handler);
  }, []);
  const emitLocal = useCallback((event, payload) => {
    listeners.current.get(event)?.forEach((h) => {
      try {
        h(payload);
      } catch (e) {
        console.error(`[event ${event}]`, e);
      }
    });
  }, []);

  // ---------------- toasts ----------------
  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const pushToast = useCallback(
    (toast) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((t) => [...t.slice(-3), { id, ...toast }]);
      setTimeout(() => dismissToast(id), 6000);
    },
    [dismissToast]
  );

  // ---------------- data loading ----------------
  const loadRewards = useCallback(async () => {
    const [summary, history] = await Promise.all([api.get("/rewards/summary"), api.get("/rewards/history")]);
    setRewardSummary(summary);
    setRewardHistory(shapeHistory(history.history));
  }, []);

  const loadAll = useCallback(
    async (role) => {
      const jobs = [api.get("/notifications").then((r) => setNotifications(r.notifications))];
      if (role !== "admin") {
        jobs.push(
          api.get("/complaints").then((r) => setComplaints(r.complaints)),
          api.get("/bins").then((r) => setBins(r.bins)),
          loadRewards()
        );
      }
      // One failing section must not blank the whole app.
      await Promise.allSettled(jobs);
    },
    [loadRewards]
  );

  const resetState = useCallback(() => {
    setUser(EMPTY_USER);
    setBins([]);
    setComplaints([]);
    setNotifications([]);
    setRewardHistory([]);
    setRewardSummary(null);
    setToasts([]);
    setSocketConnected(false);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    disconnectSocket();
    setIsAuthenticated(false);
    resetState();
  }, [resetState]);

  // Expired / revoked token anywhere in the app -> back to the login page.
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // ---------------- boot: restore session ----------------
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const { user: me } = await api.get("/user/me");
        if (cancelled) return;
        setUser({ ...EMPTY_USER, ...me });
        setIsAuthenticated(true);
        await loadAll(me.role);
      } catch (err) {
        // Any failure on start-up (server restarted, token rejected, server down) -> log in again.
        setToken(null);
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  // ---------------- auto-logout when the server stops / restarts ----------------
  // Every few seconds we ask the backend "are you still the same server run that logged me in?".
  // If it is gone (localhost closed) or has restarted, the user is logged out straight away and
  // has to sign in again when the app is started next time.
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const myBoot = tokenBootId();
    let misses = 0;
    let stopped = false;
    const beat = async () => {
      try {
        const res = await fetch(`${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}/api/health`, { cache: "no-store" });
        const data = await res.json();
        if (stopped) return;
        misses = 0;
        if (myBoot && data.boot && data.boot !== myBoot) logout();
      } catch {
        if (stopped) return;
        misses += 1;
        if (misses >= 2) logout();
      }
    };
    const id = setInterval(beat, 4000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [isAuthenticated, logout]);

  // ---------------- real-time socket ----------------
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const token = getToken();
    if (!token) return undefined;
    const socket = connectSocket(token);

    socket.on("connect", () => setSocketConnected(true));
    socket.on("disconnect", () => setSocketConnected(false));
    // After a reconnect we may have missed events -> quietly re-sync.
    socket.io.on("reconnect", () => loadAll(user.role));

    socket.on("notification:new", (n) => {
      setNotifications((prev) => (prev.some((x) => x.id === n.id) ? prev : [n, ...prev]));
      pushToast({ title: n.title, desc: n.desc, type: n.type });
      emitLocal("notification:new", n);
    });
    socket.on("complaint:update", (c) => {
      setComplaints((prev) => prev.map((x) => (x.id === c.id ? c : x)));
    });
    socket.on("user:update", (u) => {
      setUser((prev) => ({ ...prev, ...u }));
      setRewardSummary((prev) =>
        prev
          ? {
              ...prev,
              greenCoins: u.greenCoins,
              ecoPoints: u.ecoPoints,
              level: u.level,
              levelXP: u.levelXP,
              levelMaxXP: u.levelMaxXP,
              wheel: { ...prev.wheel, points: u.wheelPoints, unlocked: u.wheelPoints >= prev.wheel.threshold, pointsUntilUnlock: Math.max(0, prev.wheel.threshold - u.wheelPoints) },
            }
          : prev
      );
      api.get("/rewards/history").then((h) => setRewardHistory(shapeHistory(h.history))).catch(() => {});
    });
    socket.on("bins:update", (list) => setBins(list));
    // The admin deleted this account -> leave straight away (they can register again later).
    socket.on("account:deleted", (d) => {
      logout();
      try {
        sessionStorage.setItem("swh_notice", `${d?.message || "Your account was removed by the administrator."} You may contact support, or create a new account if it was deleted.`);
      } catch {
        /* storage unavailable */
      }
    });
    // Admin-only events (the server only sends these to admins)
    socket.on("admin:complaint:new", (c) => emitLocal("admin:complaint:new", c));
    socket.on("admin:complaint:updated", (c) => emitLocal("admin:complaint:updated", c));
    socket.on("admin:user:deleted", (d) => emitLocal("admin:user:deleted", d));

    return () => disconnectSocket();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  // ---------------- device location (for bin distances) ----------------
  useEffect(() => {
    if (!isAuthenticated || user.role === "admin" || !("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }, [isAuthenticated, user.role]);

  // Bins with a real, computed distance from the user (when location is available).
  const bins = useMemo(
    () =>
      rawBins.map((b) => {
        if (!userLocation) return { ...b, distance: "--", distanceKm: null };
        const km = haversineKm(userLocation.lat, userLocation.lng, b.lat, b.lng);
        return { ...b, distanceKm: km, distance: km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km` };
      }),
    [rawBins, userLocation]
  );

  // ---------------- actions ----------------
  const startSession = useCallback(
    async ({ token, user: u }) => {
      setToken(token);
      setUser({ ...EMPTY_USER, ...u });
      setIsAuthenticated(true);
      setAuthReady(true);
      await loadAll(u.role);
      return u;
    },
    [loadAll]
  );

  // Admin: email + password (admin accounts only)
  const loginAdmin = useCallback(async (email, password) => startSession(await api.post("/auth/admin/login", { email, password })), [startSession]);
  // Citizen: a 6-digit OTP is e-mailed; purpose = "login" (existing account) or "signup" (new account)
  const sendEmailOtp = useCallback((email, purpose, extra = {}) => api.post("/auth/email/send-otp", { email, purpose, ...extra }), []);
  const verifyEmailOtp = useCallback(async (email, otp, purpose) => startSession(await api.post("/auth/email/verify-otp", { email, otp, purpose })), [startSession]);

  const submitComplaint = useCallback(async (payload) => {
    const data = await api.post("/complaints", payload);
    setComplaints((prev) => (prev.some((c) => c.id === data.complaint.id) ? prev : [data.complaint, ...prev]));
    return data; // { complaint, pointsAwarded }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await api.post("/notifications/mark-all-read");
    } catch {
      /* the next sync restores the real state */
    }
  }, []);

  const markNotificationRead = useCallback(async (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await api.post(`/notifications/${id}/read`);
    } catch {
      /* ignore */
    }
  }, []);

  const updateProfile = useCallback(async (fields) => {
    const data = await api.put("/user/me", fields);
    setUser((prev) => ({ ...prev, ...data.user }));
    return data;
  }, []);

  const value = {
    authReady,
    isAuthenticated,
    isAdmin: user.role === "admin",
    loginAdmin,
    sendEmailOtp,
    verifyEmailOtp,
    logout,
    user,
    setUser,
    updateProfile,
    bins,
    complaints,
    submitComplaint,
    notifications,
    markAllNotificationsRead,
    markNotificationRead,
    rewardHistory,
    rewardSummary,
    refreshRewards: loadRewards,
    userLocation,
    socketConnected,
    toasts,
    dismissToast,
    pushToast,
    on,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
