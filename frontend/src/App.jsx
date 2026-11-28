import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import AskAI from "./pages/AskAI";
import AIResult from "./pages/AIResult";
import ReportWaste from "./pages/ReportWaste";
import NearbyBins from "./pages/NearbyBins";
import Complaints from "./pages/Complaints";
import Rewards from "./pages/Rewards";
import RewardsHistory from "./pages/RewardsHistory";
import EcoHub from "./pages/EcoHub";
import Feedback from "./pages/Feedback";
import Notifications from "./pages/Notifications";
import Settings from "./pages/Settings";
import Profile from "./pages/Profile";
import Logout from "./pages/Logout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminComplaints from "./pages/admin/AdminComplaints";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminFeedback from "./pages/admin/AdminFeedback";
import AdminBins from "./pages/admin/AdminBins";
import AdminNotifications from "./pages/admin/AdminNotifications";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/ask-ai" element={<AskAI />} />
      <Route path="/ai-result" element={<AIResult />} />
      <Route path="/report-waste" element={<ReportWaste />} />
      <Route path="/nearby-bins" element={<NearbyBins />} />
      <Route path="/complaints" element={<Complaints />} />
      <Route path="/rewards" element={<Rewards />} />
      <Route path="/rewards-history" element={<RewardsHistory />} />
      <Route path="/eco-hub" element={<EcoHub />} />
      <Route path="/feedback" element={<Feedback />} />
      <Route path="/notifications" element={<Notifications />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/logout" element={<Logout />} />

      {/* Admin panel (AdminLayout redirects non-admins away) */}
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="/admin/complaints" element={<AdminComplaints />} />
      <Route path="/admin/users" element={<AdminUsers />} />
      <Route path="/admin/feedback" element={<AdminFeedback />} />
      <Route path="/admin/bins" element={<AdminBins />} />
      <Route path="/admin/notifications" element={<AdminNotifications />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}