import React from "react";
import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { useApp } from "../context/AppContext";

export default function RewardsHistory() {
  const { rewardHistory } = useApp();
  const totalEarned = rewardHistory.filter(r => r.type === "Earned").reduce((s, r) => s + r.points, 0);
  const spinRows = rewardHistory.filter(r => /^Spin Wheel: Won/.test(r.desc));
  const spins = spinRows.length;
  const cashWon = spinRows.reduce((sum, r) => sum + (Number((r.desc.match(/₹(\d+)/) || [])[1]) || 0), 0);

  return (
    <DashboardLayout>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-lg font-bold text-brand-900">Rewards History</h1>
          <p className="text-xs text-gray-400">Track your earned points, redeemed rewards and all your transactions.</p>
        </div>
        <Link to="/rewards" className="text-xs text-brand-600 flex items-center gap-1"><ChevronLeft size={14} /> Back to Rewards</Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <div className="card"><p className="text-lg font-bold">{totalEarned}</p><p className="text-[11px] text-gray-400">Total Points Earned</p></div>
        <div className="card"><p className="text-lg font-bold">{rewardHistory.filter(r => r.type !== "Earned").length}</p><p className="text-[11px] text-gray-400">Total Rewards Redeemed</p></div>
        <div className="card"><p className="text-lg font-bold">₹80</p><p className="text-[11px] text-gray-400">Total Cashback Won</p></div>
        <div className="card"><p className="text-lg font-bold">{spins}</p><p className="text-[11px] text-gray-400">Spins Used</p></div>
      </div>

      <div className="card">
        <p className="text-sm font-semibold mb-3">All Transactions</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-gray-400 border-b border-gray-50">
                <th className="py-2 font-medium">Date</th>
                <th className="py-2 font-medium">Activity / Reward</th>
                <th className="py-2 font-medium">Points</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rewardHistory.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-gray-400">No transactions yet.</td></tr>}
              {rewardHistory.map((r, i) => (
                <tr key={i} className="border-b border-gray-50">
                  <td className="py-2">{r.date}</td>
                  <td className="py-2">{r.desc}</td>
                  <td className={`py-2 font-medium ${r.points < 0 ? "text-red-500" : "text-brand-600"}`}>{r.points > 0 ? `+${r.points}` : r.points === 0 ? "—" : r.points}</td>
                  <td className="py-2"><span className={`rounded-full px-2 py-0.5 ${r.status === "Pending" ? "bg-yellow-50 text-yellow-700" : "bg-brand-50 text-brand-700"}`}>{r.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
